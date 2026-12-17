import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { clinicalCipher } from '../../src/app/services/ClinicalEncryption.ts';
import {
    validateReferralBooking,
    linkReferralBooking,
    validateReferralReschedule,
} from '../../src/app/services/ReferralBooking.ts';
import { sql } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { referralVisitAccess, referralAttributionJoin } from '../../src/app/services/ReferralPolicy.ts';

const state = vi.hoisted(() => ({
    query: undefined as undefined | ((sql: string, values?: unknown[]) => Promise<unknown>),
}));
vi.mock('../../src/database/database.ts', () => ({
    pgPool: {
        connect: async () => ({ query: (sql: string, values?: unknown[]) => state.query!(sql, values), release() {} }),
    },
}));
import ReferralModel from '../../src/app/models/ReferralModel.ts';

// Opt-in PostgreSQL tests use only session-local temporary tables and roll back every fixture.
describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)('same-facility referral authorization and takeover', () => {
    let client: pg.Client;
    let keyDirectory: string;
    const previousEnvironment = { ...process.env };
    const sender = { userId: 1, role: 'doctor' };
    const receiver = { userId: 2, role: 'doctor' };
    const patient = { userId: 3, role: 'patient' };
    const input = {
        appointmentId: 1,
        receiverDoctorId: 2,
        medications: 'Fixture medication',
        symptoms: 'Fixture concern',
        historySummary: 'Relevant fixture history',
        includePreviousVitals: false,
        fileIds: [] as string[],
    };
    beforeAll(async () => {
        keyDirectory = mkdtempSync(join(tmpdir(), 'medqueue-referral-integration-'));
        const keyPath = join(keyDirectory, 'key.txt');
        writeFileSync(keyPath, randomBytes(32).toString('hex'));
        process.env.DATA_ENCRYPTION_KEY_FILE = keyPath;
        process.env.DATA_ENCRYPTION_KEY_ID = 'referral-integration';
        process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = '{}';
        client = new pg.Client({ connectionString: process.env.REFERRAL_TEST_DATABASE_URL });
        await client.connect();
    });
    afterAll(async () => {
        await client?.end();
        process.env = previousEnvironment;
        if (keyDirectory) rmSync(keyDirectory, { recursive: true, force: true });
    });
    beforeEach(async () => {
        await client.query('begin');
        state.query = async (sql, values) => {
            if (sql === 'begin') return client.query('savepoint model_operation');
            if (sql === 'commit') return client.query('release savepoint model_operation');
            if (sql === 'rollback') return client.query('rollback to savepoint model_operation');
            return client.query(sql, values);
        };
        await client.query(`
          create temp table appointment_relocations(appointment_id bigint,replacement_appointment_id bigint,status text,decided_at timestamptz,id uuid default gen_random_uuid());
          create temp table users(id bigint primary key,person_id bigint,is_active boolean default true,deleted_at timestamptz,email_address text);
          create temp table person(id bigint primary key,first_name text,last_name text,gender text,date_of_birth date,mobile_number text);
          create temp table roles(id integer primary key,code text);
          create temp table user_roles(user_id bigint,role_id integer,deleted_at timestamptz);
          create temp table facilities(id integer primary key,is_active boolean default true,name text default 'Fixture facility');
          create temp table doctors(id integer primary key,user_id bigint,is_active boolean default true,deleted_at timestamptz,specialization_id integer);
          create temp table doctor_facilities(doctor_id integer,facility_id integer,is_active boolean default true);
          create temp table specializations(id integer primary key,name text);
          create temp table appointments(id bigint primary key,facility_id integer,patient_user_id bigint,appointed_doctor_id integer,attended_doctor_id integer,status text,appointment_date date,appointment_time time,duration_minutes integer default 30,reference_code text,deleted_at timestamptz,updated_at timestamptz,consultation_completed_at timestamptz);
          create temp table appointment_outcomes(id bigint,appointment_id bigint,diagnosis text,prescription text,created_at timestamptz,updated_at timestamptz);
          create temp table appointment_patient_vitals(appointment_id bigint,heart_rate integer,blood_oxygen_level integer,temperature integer,weight real,blood_glucose text,blood_pressure text,alergies text,updated_at timestamptz,created_at timestamptz);
          create temp table uploaded_files(id uuid primary key,uploaded_by_user_id bigint,access_type text,deleted_at timestamptz,storage_key text,original_filename text);
          create temp table realtime_events(id uuid,event_type text,version integer,action text,scope text,facility_id integer,subject_user_id bigint,resource_type text,resource_id text,invalidates jsonb,actor_user_id bigint,expires_at timestamptz);
          create temp table notifications(recipient_user_id bigint,actor_user_id bigint,facility_id integer,scope text,type text,title text,body text,resource_type text,resource_id text);
          insert into roles values(1,'doctor'),(2,'patient');
          insert into users(id,person_id,email_address) values(1,1,'sender@example.test'),(2,2,'receiver@example.test'),(3,3,'patient@example.test'),(4,4,'other@example.test');
          insert into person(id,first_name,last_name,gender,date_of_birth) values(1,'Sender','Fixture','not-specified','1990-01-01'),(2,'Receiver','Fixture','not-specified','1990-01-01'),(3,'Patient','Fixture','not-specified','1990-01-01'),(4,'Other','Fixture','not-specified','1990-01-01');
          insert into user_roles(user_id,role_id) values(1,1),(2,1),(3,2),(4,1);
          insert into facilities(id,is_active) values(1,true),(2,true);
          insert into doctors(id,user_id,specialization_id) values(1,1,1),(2,2,1),(4,4,1);
          insert into specializations values(1,'Fixture specialty');
          insert into doctor_facilities values(1,1,true),(2,1,true),(4,2,true);
          insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,attended_doctor_id,status,appointment_date,appointment_time) values(1,1,3,1,1,'ongoing','2099-01-01','09:00');
          insert into appointment_outcomes values(1,1,'Original diagnosis','Original prescription',now(),now());
        `);
        const migration = await readFile(
            new URL(
                '../../src/database/migrations/20261030120000_same_facility_referrals/migration.sql',
                import.meta.url,
            ),
            'utf8',
        );
        await client.query(migration.replace(/CREATE TABLE /g, 'CREATE TEMP TABLE '));
        const crossMigration = await readFile(
            new URL(
                '../../src/database/migrations/20261030180000_cross_facility_referrals/migration.sql',
                import.meta.url,
            ),
            'utf8',
        );
        await client.query(crossMigration.replace(/ALTER TYPE appointment_status[^;]*;/g, ''));
    });
    afterEach(async () => {
        await client.query('rollback');
    });
    const create = () => ReferralModel.create(sender, 1, input);
    test.each(['pending', 'confirmed', 'ongoing', 'completed'])(
        'same-facility handoff respects a receiver reservation with status %s',
        async (status) => {
            await client.query(
                "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,status,appointment_date,appointment_time)values(2,1,4,2,$1,'2099-01-01','09:15')",
                [status],
            );
            const { id } = await create();
            await ReferralModel.respond(patient, id, 'accept');
            await expect(ReferralModel.respond(receiver, id, 'accept')).rejects.toMatchObject({ status: 409 });
            expect(
                (await client.query('select appointed_doctor_id from appointments where id=1')).rows[0]
                    .appointed_doctor_id,
            ).toBe(1);
        },
    );
    test.each([
        ['2098-12-31', '23:50', '2099-01-01', '00:00'],
        ['2099-01-02', '00:00', '2099-01-01', '23:50'],
    ])(
        'handoff detects overlapping reservations across midnight (%s %s)',
        async (otherDate, otherTime, sourceDate, sourceTime) => {
            await client.query('update appointments set appointment_date=$1,appointment_time=$2 where id=1', [
                sourceDate,
                sourceTime,
            ]);
            await client.query(
                "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,status,appointment_date,appointment_time)values(2,1,4,2,'pending',$1,$2)",
                [otherDate, otherTime],
            );
            const { id } = await create();
            await ReferralModel.respond(patient, id, 'accept');
            await expect(ReferralModel.respond(receiver, id, 'accept')).rejects.toMatchObject({ status: 409 });
        },
    );
    test('rejects a recipient outside the current facility', async () => {
        await expect(ReferralModel.create(sender, 1, { ...input, receiverDoctorId: 4 })).rejects.toMatchObject({
            status: 403,
        });
    });
    test('rejects self-referral and unrelated appointments', async () => {
        await expect(ReferralModel.create(sender, 1, { ...input, receiverDoctorId: 1 })).rejects.toMatchObject({
            status: 409,
        });
        await expect(ReferralModel.create(receiver, 1, input)).rejects.toMatchObject({ status: 404 });
    });
    test('allows receiver review before patient approval but rejects unrelated users', async () => {
        const { id } = await create();
        expect((await ReferralModel.detail(receiver, id)).snapshot.patient.name).toBe('Patient Fixture');
        await expect(ReferralModel.detail({ userId: 4, role: 'doctor' }, id)).rejects.toMatchObject({ status: 404 });
        await expect(ReferralModel.detail({ userId: 4, role: 'patient' }, id)).rejects.toMatchObject({ status: 404 });
    });
    test.each(['patient', 'doctor'])('requires both approvals when %s accepts first', async (first) => {
        const { id } = await create();
        const firstActor = first === 'patient' ? patient : receiver;
        const secondActor = first === 'patient' ? receiver : patient;
        expect(await ReferralModel.respond(firstActor, id, 'accept')).toEqual({ transferred: false });
        expect(
            (await client.query('select attended_doctor_id from appointments where id=1')).rows[0].attended_doctor_id,
        ).toBe(1);
        expect(await ReferralModel.respond(secondActor, id, 'accept')).toEqual({ transferred: true });
        const a = (await client.query('select * from appointments where id=1')).rows[0];
        expect(a.attended_doctor_id).toBe(2);
        expect(a.appointed_doctor_id).toBe(2);
        const archive = (await client.query('select * from care_referral_outcomes')).rows[0];
        expect(archive.author_doctor_id).toBe(1);
        expect(archive.outcome.diagnosis).toBe('Original diagnosis');
        const workingDiagnosis = (await client.query('select diagnosis from appointment_outcomes')).rows[0].diagnosis;
        expect(workingDiagnosis).toMatch(/^mqenc:/);
        expect(clinicalCipher().decrypt(workingDiagnosis, 'appointment_outcomes.diagnosis')).toBe('');
        await expect(ReferralModel.respond(secondActor, id, 'accept')).rejects.toMatchObject({ status: 409 });
    });
    test('rejects duplicate pending requests', async () => {
        await create();
        await expect(create()).rejects.toMatchObject({ status: 409 });
    });
    test('does not transfer a completed visit', async () => {
        const { id } = await create();
        await client.query("update appointments set status='completed' where id=1");
        await expect(ReferralModel.respond(patient, id, 'accept')).rejects.toMatchObject({ status: 409 });
    });
    test('prevents takeover when receiving doctor is already handling another patient', async () => {
        const { id } = await create();
        await ReferralModel.respond(patient, id, 'accept');
        await client.query(
            "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,attended_doctor_id,status,appointment_date,appointment_time) values(2,1,3,2,2,'ongoing','2099-01-01','12:00')",
        );
        await expect(ReferralModel.respond(receiver, id, 'accept')).rejects.toMatchObject({ status: 409 });
        expect(
            (await client.query('select attended_doctor_id from appointments where id=1')).rows[0].attended_doctor_id,
        ).toBe(1);
    });
    test('declining cancels handoff and removes receiving-doctor disclosure access', async () => {
        const { id } = await create();
        await ReferralModel.respond(patient, id, 'decline');
        await expect(ReferralModel.detail(receiver, id)).rejects.toMatchObject({ status: 404 });
        expect(
            (await client.query('select attended_doctor_id from appointments where id=1')).rows[0].attended_doctor_id,
        ).toBe(1);
    });
    test("does not attach another user's file", async () => {
        const id = '11111111-1111-4111-8111-111111111111';
        await client.query("insert into uploaded_files values($1,2,'private',null,'files/fixture','fixture.pdf')", [
            id,
        ]);
        await expect(ReferralModel.create(sender, 1, { ...input, fileIds: [id] })).rejects.toMatchObject({
            status: 400,
        });
    });
    test('accepts an owned private document stored with Windows path separators', async () => {
        const fileId = '22222222-2222-4222-8222-222222222222';
        await client.query("insert into uploaded_files values($1,1,'private',null,$2,'fixture.pdf')", [
            fileId,
            'files\\fixture.pdf',
        ]);
        const { id } = await ReferralModel.create(sender, 1, { ...input, fileIds: [fileId] });
        expect((await ReferralModel.detail(receiver, id)).files).toEqual([{ id: fileId, name: 'fixture.pdf' }]);
    });
    test.each(['templates/fixture.pdf', 'templates\\fixture.pdf'])(
        'rejects template assets with storage key %s',
        async (storageKey) => {
            const fileId = '22222222-2222-4222-8222-222222222222';
            await client.query("insert into uploaded_files values($1,1,'private',null,$2,'fixture.pdf')", [
                fileId,
                storageKey,
            ]);
            await expect(ReferralModel.create(sender, 1, { ...input, fileIds: [fileId] })).rejects.toMatchObject({
                status: 400,
            });
        },
    );
    test('limits documents to linked participants and records private decisions without clinical notification text', async () => {
        const fileId = '11111111-1111-4111-8111-111111111111';
        await client.query("insert into uploaded_files values($1,1,'private',null,'files/fixture','fixture.pdf')", [
            fileId,
        ]);
        const { id } = await ReferralModel.create(sender, 1, { ...input, fileIds: [fileId] });
        await expect(ReferralModel.canDownload(receiver, id, fileId)).resolves.toBeUndefined();
        await expect(ReferralModel.canDownload({ userId: 4, role: 'patient' }, id, fileId)).rejects.toMatchObject({
            status: 404,
        });
        expect(
            (await client.query('select body from notifications')).rows.every(
                (r) => r.body === 'Sign in to review your referral.',
            ),
        ).toBe(true);
    });
    test('confirmed takeover changes assignment without starting or duplicating the appointment', async () => {
        await client.query("update appointments set status='confirmed',attended_doctor_id=null where id=1");
        const { id } = await create();
        await ReferralModel.respond(receiver, id, 'accept');
        await ReferralModel.respond(patient, id, 'accept');
        const visits = (await client.query('select * from appointments')).rows;
        expect(visits).toHaveLength(1);
        expect(visits[0]).toMatchObject({ appointed_doctor_id: 2, attended_doctor_id: null, status: 'confirmed' });
        expect((await ReferralModel.options(sender, 1)).visits).toHaveLength(0);
    });
    test('rejects the original doctor accepting on behalf of the recipient', async () => {
        const { id } = await create();
        await expect(ReferralModel.respond(sender, id, 'accept')).rejects.toMatchObject({ status: 403 });
    });
    test('prevents takeover if the receiving assignment is revoked after review', async () => {
        const { id } = await create();
        await ReferralModel.respond(patient, id, 'accept');
        await client.query('update doctor_facilities set is_active=false where doctor_id=2');
        await expect(ReferralModel.respond(receiver, id, 'accept')).rejects.toMatchObject({ status: 403 });
    });
    test('does not transfer a different patient after appointment reassignment', async () => {
        const { id } = await create();
        await client.query('update appointments set patient_user_id=4 where id=1');
        await expect(ReferralModel.respond(patient, id, 'accept')).rejects.toMatchObject({ status: 409 });
    });
    test('blocks overlapping appointments even when the recipient is booked at another facility', async () => {
        const { id } = await create();
        await ReferralModel.respond(patient, id, 'accept');
        await client.query(
            "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,status,appointment_date,appointment_time) values(2,2,3,2,'confirmed','2099-01-01','09:15')",
        );
        await expect(ReferralModel.respond(receiver, id, 'accept')).rejects.toMatchObject({ status: 409 });
    });
    test('sender cancellation keeps care with the sender and revokes receiver review', async () => {
        const { id } = await create();
        await ReferralModel.respond(sender, id, 'cancel');
        await expect(ReferralModel.detail(receiver, id)).rejects.toMatchObject({ status: 404 });
        expect(
            (await client.query('select attended_doctor_id from appointments where id=1')).rows[0].attended_doctor_id,
        ).toBe(1);
    });
    test('a reviewed migration can replay without deleting referral records', async () => {
        const { id } = await create();
        const migration = await readFile(
            new URL(
                '../../src/database/migrations/20261030120000_same_facility_referrals/migration.sql',
                import.meta.url,
            ),
            'utf8',
        );
        await client.query(migration.replace(/CREATE TABLE /g, 'CREATE TEMP TABLE '));
        expect((await ReferralModel.detail(patient, id)).id).toBe(id);
    });
    test('moves live access to the receiver while preserving sender referral history', async () => {
        const visible = async (actor: { userId: number; role: string }) => {
            const query = new PgDialect().sqlToQuery(
                sql`select a.id from appointments a where a.id=1 and ${referralVisitAccess(actor)}`,
            );
            return (await client.query(query.sql, query.params)).rows;
        };
        const { id } = await create();
        expect(await visible(sender)).toHaveLength(1);
        await ReferralModel.respond(receiver, id, 'accept');
        expect(await visible(sender)).toHaveLength(1);
        await ReferralModel.respond(patient, id, 'accept');
        expect(await visible(sender)).toHaveLength(0);
        expect(await visible(receiver)).toHaveLength(1);
        expect(await visible({ userId: 4, role: 'doctor' })).toHaveLength(0);
        expect(await visible({ userId: 4, role: 'admin' })).toHaveLength(1);
        const archived = await ReferralModel.detail(sender, id);
        expect(archived.archivedOutcomes[0].outcome.diagnosis).toBe('Original diagnosis');
    });
    test('shows the accepted receiving doctor without replacing the booking confirmer', async () => {
        await client.query('alter table appointments add column confirmed_by_id bigint');
        await client.query('update appointments set confirmed_by_id=1 where id=1');
        const attribution = async () => {
            const query = new PgDialect().sqlToQuery(
                sql`select a.confirmed_by_id,referral.* from appointments a ${referralAttributionJoin} where a.id=1`,
            );
            return (await client.query(query.sql, query.params)).rows[0];
        };
        const { id } = await create();
        await ReferralModel.respond(receiver, id, 'accept');
        expect((await attribution()).referralConfirmedBy).toBeNull();
        await ReferralModel.respond(patient, id, 'accept');
        expect(await attribution()).toMatchObject({
            confirmed_by_id: '1',
            referralConfirmedBy: 'Receiver Fixture',
            referringDoctor: 'Sender Fixture',
        });
        expect((await attribution()).referralTransferredAt).toBeInstanceOf(Date);
    });
    const crossInput = { ...input, receiverDoctorId: 4, destinationFacilityId: 2 };
    const crossReceiver = { userId: 4, role: 'doctor' };
    const executor = () => ({
        execute: async (query: ReturnType<typeof sql>) => {
            const compiled = new PgDialect().sqlToQuery(query);
            return client.query(compiled.sql, compiled.params);
        },
    });
    test('shows destination doctors without requiring source-facility assignment at the destination', async () => {
        const choices = await ReferralModel.options(sender, 1, 2);
        expect(choices.doctors.map((d) => d.id)).toEqual([4]);
        expect(choices.visits.map((v) => v.id)).toEqual(['1']);
        expect(choices.facilities.map((f) => f.id)).toContain(2);
    });
    test('routes a cross-facility referral into the named destination doctor inbox', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        expect((await ReferralModel.list(crossReceiver, 2))[0]).toMatchObject({
            id,
            facility_id: 1,
            destination_facility_id: 2,
            isReceiver: true,
        });
        expect((await ReferralModel.detail(crossReceiver, id)).snapshot.patient.name).toBe('Patient Fixture');
        await expect(ReferralModel.detail(receiver, id)).rejects.toMatchObject({ status: 404 });
        expect((await ReferralModel.list(sender, 1))[0].id).toBe(id);
    });
    test.each(['patient', 'doctor'])(
        'cross-facility acceptance with %s first preserves source history and requires separate booking',
        async (first) => {
            const { id } = await ReferralModel.create(sender, 1, crossInput);
            await ReferralModel.respond(first === 'patient' ? patient : crossReceiver, id, 'accept');
            expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('ongoing');
            await ReferralModel.respond(first === 'patient' ? crossReceiver : patient, id, 'accept');
            const rows = (await client.query('select * from appointments')).rows;
            expect(rows).toHaveLength(1);
            expect(rows[0]).toMatchObject({
                facility_id: 1,
                appointed_doctor_id: 1,
                attended_doctor_id: 1,
                status: 'referred',
            });
            // DB-05: taking an ongoing visit across facilities closes its consultation clock.
            expect(rows[0].consultation_completed_at).toBeInstanceOf(Date);
            // DB-02: referral narrative is stored as ciphertext, never plaintext.
            const stored = (await client.query('select medications,symptoms,history_summary from care_referrals'))
                .rows[0];
            for (const value of Object.values(stored)) expect(String(value)).toMatch(/^mqenc:/);
            expect((await client.query('select diagnosis from appointment_outcomes')).rows[0].diagnosis).toBe(
                'Original diagnosis',
            );
            const ref = await ReferralModel.detail(crossReceiver, id);
            expect(ref.status).toBe('accepted');
            expect(ref.destination_appointment_id).toBeNull();
            expect(ref.archivedOutcomes[0].author_doctor_id).toBe(1);
        },
    );
    test('cross-facility approval does not start a second ongoing consultation for a busy receiving doctor', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        await client.query(
            "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,attended_doctor_id,status,appointment_date,appointment_time) values(2,2,3,4,4,'ongoing','2099-01-01','09:00')",
        );
        await ReferralModel.respond(patient, id, 'accept');
        await expect(ReferralModel.respond(crossReceiver, id, 'accept')).resolves.toEqual({ transferred: true });
        expect(
            (
                await client.query(
                    "select count(*)::int as count from appointments where status='ongoing' and attended_doctor_id=4",
                )
            ).rows[0].count,
        ).toBe(1);
    });
    test('revoked destination assignment blocks approval without closing the source', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        await ReferralModel.respond(patient, id, 'accept');
        await client.query('update doctor_facilities set is_active=false where doctor_id=4');
        await expect(ReferralModel.respond(crossReceiver, id, 'accept')).rejects.toMatchObject({ status: 403 });
        expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('ongoing');
    });
    test('separate booking requires both approvals, patient ownership, and the exact destination', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        await expect(validateReferralBooking(executor(), id, 3, 2, 4)).rejects.toMatchObject({ status: 409 });
        await ReferralModel.respond(patient, id, 'accept');
        await ReferralModel.respond(crossReceiver, id, 'accept');
        await expect(validateReferralBooking(executor(), id, 99, 2, 4)).rejects.toMatchObject({ status: 404 });
        await expect(validateReferralBooking(executor(), id, 3, 1, 4)).rejects.toMatchObject({ status: 400 });
        await expect(validateReferralBooking(executor(), id, 3, 2, 2)).rejects.toMatchObject({ status: 400 });
        await expect(validateReferralBooking(executor(), id, 3, 2, 4)).resolves.toBeUndefined();
        await client.query(
            "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,status,appointment_date,appointment_time) values(2,2,3,4,'pending','2099-01-02','10:00')",
        );
        await linkReferralBooking(executor(), id, 2, 3);
        expect((await ReferralModel.detail(patient, id)).destination_appointment_id).toBe('2');
        await expect(validateReferralBooking(executor(), id, 3, 2, 4)).rejects.toMatchObject({ status: 409 });
        expect((await ReferralModel.list(crossReceiver, 2, 2))[0].id).toBe(id);
        await expect(validateReferralReschedule(executor(), 2, 3, 2, 4)).resolves.toBeUndefined();
        await expect(validateReferralReschedule(executor(), 2, 3, 1, 4)).rejects.toMatchObject({ status: 400 });
        await expect(validateReferralReschedule(executor(), 2, 3, 2, 2)).rejects.toMatchObject({ status: 400 });
    });
    test('an inactive destination cannot be booked even after both approvals', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        await ReferralModel.respond(patient, id, 'accept');
        await ReferralModel.respond(crossReceiver, id, 'accept');
        await client.query('update facilities set is_active=false where id=2');
        await expect(validateReferralBooking(executor(), id, 3, 2, 4)).rejects.toMatchObject({ status: 422 });
    });
    test('cross-facility referrals grant document access only to their named participants', async () => {
        const fileId = '33333333-3333-4333-8333-333333333333';
        await client.query("insert into uploaded_files values($1,1,'private',null,'files/fixture','fixture.pdf')", [
            fileId,
        ]);
        const { id } = await ReferralModel.create(sender, 1, { ...crossInput, fileIds: [fileId] });
        await expect(ReferralModel.canDownload(crossReceiver, id, fileId)).resolves.toBeUndefined();
        await expect(ReferralModel.canDownload(receiver, id, fileId)).rejects.toMatchObject({ status: 404 });
    });
    test('destination booking never grants the originating doctor access to destination clinical records', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        await ReferralModel.respond(patient, id, 'accept');
        await ReferralModel.respond(crossReceiver, id, 'accept');
        await client.query(
            "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,status,appointment_date,appointment_time) values(2,2,3,4,'pending','2099-01-02','10:00')",
        );
        await linkReferralBooking(executor(), id, 2, 3);
        const visible = async (actor: { userId: number; role: string }, visitId: number) => {
            const q = new PgDialect().sqlToQuery(
                sql`select a.id from appointments a where a.id=${visitId} and ${referralVisitAccess(actor)}`,
            );
            return (await client.query(q.sql, q.params)).rows;
        };
        expect(await visible(sender, 1)).toHaveLength(1);
        expect(await visible(sender, 2)).toHaveLength(0);
        expect(await visible(crossReceiver, 1)).toHaveLength(0);
        expect(await visible(crossReceiver, 2)).toHaveLength(1);
        const q = new PgDialect().sqlToQuery(
            sql`select referral.* from appointments a ${referralAttributionJoin} where a.id=2`,
        );
        expect((await client.query(q.sql, q.params)).rows[0]).toMatchObject({
            referralConfirmedBy: null,
            referralAcceptedBy: 'Other Fixture',
        });
    });
    test('relocation chains retain referral attribution and protect receiving records', async () => {
        const { id } = await ReferralModel.create(sender, 1, crossInput);
        await ReferralModel.respond(patient, id, 'accept');
        await ReferralModel.respond(crossReceiver, id, 'accept');
        await client.query(
            "insert into appointments(id,facility_id,patient_user_id,appointed_doctor_id,status,appointment_date,appointment_time)values(2,2,3,4,'cancelled','2099-01-02','09:00'),(3,2,3,4,'cancelled','2099-01-02','10:00'),(4,2,3,4,'confirmed','2099-01-03','09:00')",
        );
        await linkReferralBooking(executor(), id, 2, 3);
        await client.query(
            "insert into appointment_relocations(appointment_id,replacement_appointment_id,status)values(2,3,'accepted'),(3,4,'accepted')",
        );
        const attr = new PgDialect().sqlToQuery(
            sql`select referral.* from appointments a ${referralAttributionJoin} where a.id=4`,
        );
        expect((await client.query(attr.sql, attr.params)).rows[0].referralAcceptedBy).toBe('Other Fixture');
        expect((await ReferralModel.list(crossReceiver, 2, 4))[0].id).toBe(id);
        const access = new PgDialect().sqlToQuery(
            sql`select a.id from appointments a where a.id=4 and ${referralVisitAccess(sender)}`,
        );
        expect((await client.query(access.sql, access.params)).rows).toHaveLength(0);
    });
});
