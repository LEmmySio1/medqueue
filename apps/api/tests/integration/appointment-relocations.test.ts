import { dbConnection } from '../../src/database/database.ts';
import { createNotification } from '../../src/app/services/NotificationService.ts';
import { beforeAll, afterAll, beforeEach, afterEach, describe, test, expect, vi } from 'vitest';
import pg from 'pg';
import { PgDialect } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
const state = vi.hoisted(() => ({ execute: undefined as undefined | ((query: unknown) => Promise<unknown>) }));
vi.mock('../../src/database/database.ts', () => ({
    dbConnection: {
        transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
            await state.execute!('savepoint operation');
            try {
                // Nested transaction (savepoint) support, as drizzle's tx.transaction provides.
                const nested = {
                    execute: state.execute,
                    transaction: (inner: (tx: unknown) => Promise<unknown>) => inner(nested),
                };
                const r = await fn(nested);
                await state.execute!('release savepoint operation');
                return r;
            } catch (error) {
                await state.execute!('rollback to savepoint operation');
                throw error;
            }
        },
        execute: (query: unknown) => state.execute!(query),
    },
}));
vi.mock('../../src/app/services/RealtimeEventService.ts', () => ({ recordRealtimeEvent: vi.fn(async () => {}) }));
vi.mock('../../src/app/services/NotificationService.ts', () => ({ createNotification: vi.fn(async () => {}) }));
import Model from '../../src/app/models/AppointmentRelocationModel.ts';
import {
    affectedScheduleAppointments,
    closeDoctorSchedule,
    createDoctorSchedule,
    reopenDoctorSchedule,
} from '../../src/app/models/DoctorSchedulePresetModel.ts';
import { schedulePlan } from '../../src/app/services/DoctorSchedulePlan.ts';
import {
    bookableAppointments,
    lockDoctorSchedule,
    cancelAppointmentReservation,
} from '../../src/app/services/AppointmentSlots.ts';
// Relocation notes are encrypted on write, so the model needs a synthetic key for this process only.
const keyDirectory = mkdtempSync(join(tmpdir(), 'medqueue-relocation-key-'));
writeFileSync(join(keyDirectory, 'key.txt'), randomBytes(32).toString('hex'));
process.env.DATA_ENCRYPTION_KEY_FILE = join(keyDirectory, 'key.txt');
process.env.DATA_ENCRYPTION_KEY_ID = 'relocation-test';
process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = '{}';
const patient = { userId: 3, role: 'patient' },
    doctor = { userId: 1, role: 'doctor' },
    staff = { userId: 4, role: 'admin' };
const input = {
    appointmentId: 1,
    date: '2099-01-01',
    time: '09:30',
    reason: 'overtime',
    note: 'Scheduling adjustment',
};
describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)(
    'calculated reservations and two-party appointment relocations',
    () => {
        let client: pg.Client;
        beforeAll(async () => {
            client = new pg.Client({ connectionString: process.env.REFERRAL_TEST_DATABASE_URL });
            await client.connect();
            state.execute = async (query) => {
                if (typeof query === 'string') return client.query(query);
                const q = new PgDialect().sqlToQuery(query as never);
                return client.query(q.sql, q.params);
            };
        });
        afterAll(async () => {
            await client?.end();
        });
        beforeEach(async () => {
            vi.clearAllMocks();
            await client.query('begin');
            await client.query(
                `create temp table care_referrals(id uuid primary key default gen_random_uuid(),appointment_id bigint,receiver_doctor_id integer,destination_facility_id integer,status text);create temp table care_referral_events(referral_id uuid,actor_user_id bigint,action text);create temp table person(id bigint primary key,first_name text,last_name text);create temp table users(id bigint primary key,person_id bigint,is_active boolean default true,deleted_at timestamptz);create temp table facilities(id integer primary key,name text,is_active boolean default true);create temp table specializations(id integer primary key,name text);create temp table doctors(id integer primary key,user_id bigint,specialization_id integer,is_active boolean default true,deleted_at timestamptz);create temp table doctor_facilities(doctor_id integer,facility_id integer,is_active boolean default true);create temp table staff_facilities(user_id bigint,facility_id integer,is_active boolean default true);create temp table doctor_schedules(closed_at timestamptz,paired_nurse_user_id bigint,id integer primary key,facility_id integer,doctor_id integer,scheduled_date date,time_in time,time_out time,max_slot smallint,created_at timestamptz);create temp table appointments(id bigint generated by default as identity primary key,facility_id integer,patient_user_id bigint,appointed_doctor_id integer,attended_doctor_id integer,appointment_date date,appointment_time time,duration_minutes integer default 30,status text,deleted_at timestamptz,reference_code text,confirmed_by_id bigint,patient_complaints text,is_followup boolean default false,reschedule_reason text,cancel_reason text,cancelled_at timestamptz,notes text,created_at timestamptz default now(),updated_at timestamptz default now());insert into person values(1,'Doctor','Fixture'),(2,'Other','Fixture'),(3,'Patient','Fixture'),(4,'Admin','Fixture');insert into users(id,person_id)values(1,1),(2,2),(3,3),(4,4);insert into facilities(id,name)values(1,'Fixture clinic'),(2,'Other clinic');insert into specializations values(1,'Fixture specialty');insert into doctors(id,user_id,specialization_id)values(1,1,1),(2,2,1);insert into doctor_facilities(doctor_id,facility_id)values(1,1),(2,1);insert into staff_facilities(user_id,facility_id)values(4,1);`,
            );
            const weekly = await readFile(
                new URL(
                    '../../src/database/migrations/20261101100000_weekly_doctor_schedules/migration.sql',
                    import.meta.url,
                ),
                'utf8',
            );
            await client.query(weekly.replace('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'));
            const slots = await readFile(
                new URL(
                    '../../src/database/migrations/20261101140000_appointment_slots_and_relocations/migration.sql',
                    import.meta.url,
                ),
                'utf8',
            );
            await client.query(slots.replace('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'));
            await createDoctorSchedule(
                1,
                1,
                6,
                schedulePlan({
                    scheduledDate: '2099-01-01',
                    bookingMode: 'duration',
                    blocks: [{ timeIn: '09:00', timeOut: '12:00', value: 30 }],
                })!,
                4,
            );
            await client.query(
                "insert into appointments(facility_id,patient_user_id,appointed_doctor_id,appointment_date,appointment_time,status,reference_code,notes)values(1,3,1,'2099-01-01','09:00','confirmed','FIXTURE','Original notes')",
            );
        });
        afterEach(async () => {
            await client.query('rollback');
        });
        test('migration splits only unbooked future duty and preserves booked visits', async () => {
            await client.query('update doctor_schedules set appointment_minutes=null');
            await client.query(
                "insert into doctor_schedules(id,facility_id,doctor_id,scheduled_date,time_in,time_out,max_slot)values(2,1,2,'2099-01-01','10:00','13:00',3)",
            );
            const migration = await readFile(
                new URL(
                    '../../src/database/migrations/20261101140000_appointment_slots_and_relocations/migration.sql',
                    import.meta.url,
                ),
                'utf8',
            );
            await client.query(migration.replace('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE IF NOT EXISTS'));
            const rows = (await client.query('select appointment_minutes from doctor_schedules order by id')).rows;
            expect(rows).toEqual([{ appointment_minutes: null }, { appointment_minutes: 60 }]);
            expect(
                (
                    await client.query(
                        'select appointment_time::text as time,duration_minutes from appointments where id=1',
                    )
                ).rows[0],
            ).toEqual({ time: '09:00:00', duration_minutes: 30 });
        });
        test('closing and reopening one occurrence preserves its visit and restores unused booking times', async () => {
            expect((await affectedScheduleAppointments(2, 1)).rows).toEqual([]);
            expect((await affectedScheduleAppointments(1, 1, 2)).rows).toEqual([]);
            expect((await closeDoctorSchedule(2, 1)).rows).toEqual([]);
            expect((await affectedScheduleAppointments(1, 1, 1)).rows).toEqual([
                {
                    id: '1',
                    reference: 'FIXTURE',
                    time: '09:00:00',
                    status: 'confirmed',
                    patientName: 'Patient Fixture',
                },
            ]);
            expect((await closeDoctorSchedule(1, 1)).rows).toHaveLength(1);
            expect(await bookableAppointments(1, '2099-01-01', '2099-01-01')).toEqual([]);
            await expect(
                dbConnection.transaction((tx) => lockDoctorSchedule(tx, 1, 1, '2099-01-01', '09:30', 3)),
            ).rejects.toMatchObject({ status: 422 });
            expect((await reopenDoctorSchedule(2, 1)).rows).toEqual([]);
            expect((await reopenDoctorSchedule(1, 1)).rows).toHaveLength(1);
            const availability = await bookableAppointments(1, '2099-01-01', '2099-01-01');
            expect(availability.map((slot) => slot.timeIn)).toEqual(['09:30', '10:00', '10:30', '11:00', '11:30']);
            expect((await client.query('select status from appointments where id=1')).rows).toEqual([
                { status: 'confirmed' },
            ]);
        });
        test('inactive doctors cannot receive new reservations', async () => {
            await client.query('update doctors set is_active=false where id=1');
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, '2099-01-01', '09:30', 3),
            ).rejects.toMatchObject({ status: 422 });
        });
        test('notification failures roll back the proposal instead of partially saving it', async () => {
            vi.mocked(createNotification).mockRejectedValueOnce(new Error('Fixture notification failure'));
            await expect(Model.create(patient, input)).rejects.toThrow('Fixture notification failure');
            expect(
                (await client.query('select count(*)::int as count from appointment_relocations')).rows[0].count,
            ).toBe(0);
        });
        test('a staff creator cannot cancel another patient proposal while acting as a patient', async () => {
            const id = String(await Model.create(staff, input));
            await expect(Model.respond({ userId: 4, role: 'patient' }, id, 'cancel')).rejects.toMatchObject({
                status: 403,
            });
        });
        test('past appointment times cannot be reserved', async () => {
            await createDoctorSchedule(
                1,
                1,
                2,
                schedulePlan({
                    scheduledDate: '2000-01-01',
                    bookingMode: 'duration',
                    blocks: [{ timeIn: '09:00', timeOut: '10:00', value: 30 }],
                })!,
                4,
            );
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, '2000-01-01', '09:30', 3),
            ).rejects.toMatchObject({ status: 422 });
        });
        test('a detail link prioritizes its authorized source without broadening visibility', async () => {
            await client.query(
                "insert into appointments(facility_id,patient_user_id,appointed_doctor_id,appointment_date,appointment_time,status,reference_code,updated_at)values(1,3,1,'2099-01-01','10:00','confirmed','OTHER',now()+interval '1 day')",
            );
            expect(Number((await Model.options(patient, undefined, 1))[0].id)).toBe(1);
            expect(await Model.options({ userId: 2, role: 'patient' }, undefined, 1)).toHaveLength(0);
        });
        test('older block-based clients do not receive duplicate schedule identifiers', async () => {
            expect(await bookableAppointments(1, '2099-01-01', '2099-01-01', undefined, undefined, false)).toHaveLength(
                0,
            );
            await client.query("update appointments set status='cancelled'");
            const result = await bookableAppointments(1, '2099-01-01', '2099-01-01', undefined, undefined, false);
            expect(result).toHaveLength(1);
            expect(result[0].timeIn).toBe('09:00');
        });
        test('pending referrals must be resolved before relocation and are revoked on explicit cancellation', async () => {
            await client.query(
                "insert into care_referrals(appointment_id,receiver_doctor_id,destination_facility_id,status)values(1,2,1,'pending')",
            );
            expect((await Model.options(patient))[0].hasPendingReferral).toBe(true);
            await expect(Model.create(patient, input)).rejects.toMatchObject({ status: 409 });
            await cancelAppointmentReservation(
                sql`update appointments set status='cancelled' where id=1 returning id`,
                1,
                3,
            );
            expect((await client.query('select status from care_referrals')).rows[0].status).toBe('cancelled');
            expect((await client.query('select actor_user_id,action from care_referral_events')).rows[0]).toEqual({
                actor_user_id: '3',
                action: 'source-cancelled',
            });
            expect(vi.mocked(createNotification).mock.calls.some((call) => call[0].recipientUserId === 2)).toBe(true);
        });
        test('a notification failure during final acceptance rolls back the replacement and source cancellation', async () => {
            const id = String(await Model.create(patient, input));
            vi.mocked(createNotification).mockRejectedValueOnce(new Error('Fixture final notification failure'));
            await expect(Model.respond(doctor, id, 'accept')).rejects.toThrow('Fixture final notification failure');
            expect((await client.query('select count(*)::int as count from appointments')).rows[0].count).toBe(1);
            expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('confirmed');
            expect(
                (await client.query('select status,doctor_accepted_at from appointment_relocations')).rows[0],
            ).toEqual({ status: 'pending', doctor_accepted_at: null });
            await expect(Model.respond(doctor, id, 'accept')).resolves.toMatchObject({ status: 'accepted' });
            expect((await Model.list(patient))[0]).toMatchObject({
                status: 'accepted',
                sourceDate: '2099-01-01',
                replacementReference: expect.any(String),
            });
        });
        test('staff view cannot offer doctor approval just because that account is also a doctor', async () => {
            await client.query('insert into staff_facilities(user_id,facility_id)values(1,1)');
            await Model.create(patient, input);
            expect((await Model.list({ userId: 1, role: 'admin' }, 1))[0]).toMatchObject({
                isPatient: false,
                isDoctor: false,
            });
        });
        test('available appointment times exclude reservations and are uniquely keyed', async () => {
            const choices = await bookableAppointments(1, '2099-01-01', '2099-01-01');
            expect(choices.map((row) => row.timeIn)).toEqual(['09:30', '10:00', '10:30', '11:00', '11:30']);
            expect(new Set(choices.map((row) => row.slotKey)).size).toBe(5);
        });
        test.each(['cancelled', 'referred'])('%s visits release capacity', async (status) => {
            await client.query('update appointments set status=$1', [status]);
            expect(await bookableAppointments(1, '2099-01-01', '2099-01-01')).toHaveLength(6);
        });
        test.each(['pending', 'confirmed'])('one %s visit hides and reserves a legacy block start', async (status) => {
            await client.query('update doctor_schedules set appointment_minutes=null, max_slot=1 where doctor_id=1');
            await client.query('update appointments set status=$1 where id=1', [status]);
            expect(await bookableAppointments(1, '2099-01-01', '2099-01-01')).toEqual([]);
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, '2099-01-01', '09:00', 2),
            ).rejects.toMatchObject({ status: 409 });
            expect((await bookableAppointments(1, '2099-01-01', '2099-01-01', 1)).map((slot) => slot.timeIn)).toEqual([
                '09:00',
            ]);
        });
        test('pending visits reserve time; overlapping or misaligned bookings reject', async () => {
            await client.query("update appointments set status='pending'");
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, '2099-01-01', '09:00', 2),
            ).rejects.toMatchObject({ status: 409 });
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, '2099-01-01', '09:15', 2),
            ).rejects.toMatchObject({ status: 422 });
        });
        test.each(['patient', 'doctor'])('both approvals are necessary when %s proposes', async (first) => {
            const actor = first === 'patient' ? patient : doctor,
                other = first === 'patient' ? doctor : patient;
            const id = String(await Model.create(actor, input));
            expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('confirmed');
            await Model.respond(other, id, 'accept');
            const rows = (
                await client.query(
                    'select id,status,appointment_time::text as time,duration_minutes,notes,confirmed_by_id from appointments order by id',
                )
            ).rows;
            expect(rows).toHaveLength(2);
            expect(rows[0]).toMatchObject({ status: 'cancelled', time: '09:00:00', notes: 'Original notes' });
            expect(rows[1]).toMatchObject({
                status: 'confirmed',
                time: '09:30:00',
                duration_minutes: 30,
                notes: null,
                confirmed_by_id: '1',
            });
        });
        test('admin proposals require separate patient and doctor approvals', async () => {
            const id = String(await Model.create(staff, input));
            await expect(Model.respond(staff, id, 'accept')).rejects.toMatchObject({ status: 403 });
            await Model.respond(patient, id, 'accept');
            expect((await client.query('select count(*)::int as count from appointments')).rows[0].count).toBe(1);
            await Model.respond(doctor, id, 'accept');
            expect((await client.query('select count(*)::int as count from appointments')).rows[0].count).toBe(2);
        });
        test('another user cannot propose, list, or approve someone else’s relocation', async () => {
            await expect(Model.create({ userId: 2, role: 'patient' }, input)).rejects.toMatchObject({ status: 404 });
            const id = String(await Model.create(patient, input));
            expect(await Model.list({ userId: 2, role: 'patient' })).toHaveLength(0);
            await expect(Model.respond({ userId: 2, role: 'doctor' }, id, 'accept')).rejects.toMatchObject({
                status: 403,
            });
            await expect(Model.options({ userId: 4, role: 'admin' }, 2)).rejects.toMatchObject({ status: 403 });
        });
        test('a reserved target rejects final acceptance without moving the original', async () => {
            const id = String(await Model.create(patient, input));
            await client.query(
                "insert into appointments(facility_id,patient_user_id,appointed_doctor_id,appointment_date,appointment_time,status)values(1,2,1,'2099-01-01','09:30','pending')",
            );
            await expect(Model.respond(doctor, id, 'accept')).rejects.toMatchObject({ status: 409 });
            expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('confirmed');
        });
        test('decline and cancelled proposals preserve the original booking', async () => {
            const id = String(await Model.create(patient, input));
            await Model.respond(doctor, id, 'decline');
            expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('confirmed');
            await expect(Model.respond(patient, id, 'accept')).rejects.toMatchObject({ status: 409 });
        });
        test('cancelling the original revokes outstanding relocation consent', async () => {
            const id = String(await Model.create(patient, input));
            await cancelAppointmentReservation(
                sql`update appointments set status='cancelled' where id=1 returning id`,
                1,
            );
            await expect(Model.respond(doctor, id, 'accept')).rejects.toMatchObject({ status: 409 });
            expect((await client.query('select status from appointment_relocations')).rows[0].status).toBe('cancelled');
            expect(
                vi
                    .mocked(createNotification)
                    .mock.calls.slice(-2)
                    .map((call) => call[0].recipientUserId)
                    .sort(),
            ).toEqual([1, 3]);
        });
        test('a cancelled visit can be rebooked with fresh two-party consent', async () => {
            await client.query("update appointments set status='cancelled',cancel_reason='Fixture cancellation'");
            const id = String(await Model.create(patient, input));
            await Model.respond(doctor, id, 'accept');
            expect(
                (await client.query('select cancel_reason from appointments where id=1')).rows[0].cancel_reason,
            ).toBe('Fixture cancellation');
            expect((await client.query('select status from appointments where id=2')).rows[0].status).toBe('confirmed');
        });
        test('ongoing and referred visits cannot be silently relocated', async () => {
            for (const status of ['ongoing', 'referred']) {
                await client.query('update appointments set status=$1 where id=1', [status]);
                await expect(Model.create(patient, input)).rejects.toMatchObject({ status: 409 });
            }
        });
        test('stale time changes and revoked assignments block completion', async () => {
            const id = String(await Model.create(patient, input));
            await client.query("update appointments set appointment_time='10:00' where id=1");
            await expect(Model.respond(doctor, id, 'accept')).rejects.toMatchObject({ status: 409 });
        });
        test('duplicate proposals and duplicate final acceptance do not create extra visits', async () => {
            const id = String(await Model.create(patient, input));
            await expect(Model.create(patient, input)).rejects.toMatchObject({ status: 409 });
            await Model.respond(doctor, id, 'accept');
            await expect(Model.respond(doctor, id, 'accept')).rejects.toMatchObject({ status: 409 });
            expect((await client.query('select count(*)::int as count from appointments')).rows[0].count).toBe(2);
        });
    },
);
