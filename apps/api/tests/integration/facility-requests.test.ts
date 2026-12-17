import { beforeAll, afterAll, beforeEach, afterEach, describe, test, expect, vi } from 'vitest';
import pg from 'pg';
import { PgDialect } from 'drizzle-orm/pg-core';
import { readFile } from 'node:fs/promises';
const state = vi.hoisted(() => ({ execute: undefined as undefined | ((query: unknown) => Promise<unknown>) }));
vi.mock('../../src/database/database.ts', () => ({
    dbConnection: {
        transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
            await state.execute!('savepoint operation');
            try {
                const result = await fn({ execute: state.execute });
                await state.execute!('release savepoint operation');
                return result;
            } catch (error) {
                await state.execute!('rollback to savepoint operation');
                throw error;
            }
        },
    },
}));
vi.mock('../../src/app/services/NotificationService.ts', () => ({ createNotification: vi.fn(async () => {}) }));
import Model from '../../src/app/models/FacilityRequestModel.ts';
import { createNotification } from '../../src/app/services/NotificationService.ts';
import { facilityRequestInput } from '../../src/app/controllers/FacilityRequestController.ts';
const doctor = { userId: 1, role: 'doctor' },
    nurse = { userId: 2, role: 'nurse' },
    admin = { userId: 3, role: 'admin' },
    other = { userId: 4, role: 'doctor' };
const input = {
    facilityId: 1,
    category: 'off_day',
    subject: 'Duty adjustment',
    message: 'Please review my duty dates.',
    startsOn: '2026-12-01',
    endsOn: '2026-12-02',
};
test('request boundary rejects empty, excessive, unknown and incomplete date input', () => {
    expect(facilityRequestInput.safeParse(input).success).toBe(true);
    for (const change of [
        { subject: ' ' },
        { message: 'x'.repeat(2001) },
        { category: 'unknown' },
        { endsOn: undefined },
        { startsOn: '2026-02-30' },
        { endsOn: '2026-11-01' },
        { requesterUserId: 9 },
    ])
        expect(facilityRequestInput.safeParse({ ...input, ...change }).success).toBe(false);
});
describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)('private facility requests', () => {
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
        vi.resetAllMocks();
        await client.query('begin');
        await client.query(`create temp table person(id bigint primary key,first_name text,last_name text);
            create temp table users(id bigint primary key,person_id bigint,is_active boolean default true,deleted_at timestamptz);
            create temp table facilities(id integer primary key,is_active boolean default true);
            create temp table doctors(id integer primary key,user_id bigint,is_active boolean default true,deleted_at timestamptz);
            create temp table doctor_facilities(doctor_id integer,facility_id integer,is_active boolean default true);
            create temp table staff_facilities(user_id bigint,facility_id integer,is_active boolean default true);
            create temp table roles(id integer primary key,code text);
            create temp table user_roles(user_id bigint,role_id integer,deleted_at timestamptz);
            insert into person values(1,'Doctor','Fixture'),(2,'Nurse','Fixture'),(3,'Admin','Fixture'),(4,'Other','Fixture');
            insert into users(id,person_id) values(1,1),(2,2),(3,3),(4,4);
            insert into facilities(id) values(1),(2);
            insert into doctors(id,user_id) values(1,1),(4,4);
            insert into doctor_facilities(doctor_id,facility_id) values(1,1),(4,1);
            insert into staff_facilities(user_id,facility_id) values(2,1),(3,1);
            insert into roles values(1,'admin');insert into user_roles values(3,1,null);`);
        const migration = await readFile(
            new URL('../../src/database/migrations/20261101160000_facility_requests/migration.sql', import.meta.url),
            'utf8',
        );
        await client.query(migration.replaceAll('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'));
    });
    afterEach(async () => {
        await client.query('rollback');
    });
    test('doctor creates own thread and only active admins receive privacy-safe notifications', async () => {
        const { id } = await Model.create(doctor, input);
        expect((await Model.detail(doctor, 1, id)).message).toBe(input.message);
        expect((await Model.list(admin, 1)).items).toHaveLength(1);
        expect(createNotification).toHaveBeenCalledTimes(1);
        const notification = vi.mocked(createNotification).mock.calls[0][0];
        expect(notification.recipientUserId).toBe(3);
        expect(notification.scope).toBe('user');
        expect(notification.body).not.toContain(input.message);
    });
    test('nurse and support staff can submit using active staff assignment', async () => {
        await Model.create(nurse, input);
        await Model.create({ ...nurse, role: 'staff' }, input);
        expect((await Model.list(nurse, 1)).items).toHaveLength(2);
    });
    test('filters the full queue before pagination without widening sender access', async () => {
        const { id } = await Model.create(doctor, input);
        await Model.reply(admin, 1, id, 'Coverage arranged.', 'resolved');
        for (let i = 0; i < 21; i++) await Model.create(other, { ...input, category: 'leave' });

        expect(await Model.list(admin, 1, 1, { status: 'active' })).toMatchObject({ hasMore: true });
        expect(await Model.list(admin, 1, 1, { status: 'active', category: 'off_day' })).toEqual({
            items: [],
            hasMore: false,
        });
        expect((await Model.list(admin, 1, 1, { status: 'resolved', category: 'off_day' })).items).toMatchObject([
            { id, latestAdminReply: null },
        ]);
        expect((await Model.list(doctor, 1, 1, { category: 'off_day' })).items).toMatchObject([
            { id, latestAdminReply: 'Coverage arranged.' },
        ]);
        expect((await Model.list(other, 1, 1, { status: 'resolved' })).items).toEqual([]);
        expect(await Model.detail(admin, 1, id)).toMatchObject({ requesterDoctorId: 1 });
        expect(await Model.detail(doctor, 1, id)).toMatchObject({ requesterDoctorId: null });
    });
    test('colleagues cannot list, read, or reply to another sender request', async () => {
        const { id } = await Model.create(doctor, input);
        expect((await Model.list(other, 1)).items).toHaveLength(0);
        await expect(Model.detail(other, 1, id)).rejects.toMatchObject({ status: 404 });
        await expect(Model.reply(other, 1, id, 'Not allowed')).rejects.toMatchObject({ status: 404 });
    });
    test('facility isolation and revoked assignments apply to reads and writes', async () => {
        const { id } = await Model.create(doctor, input);
        await expect(Model.detail(admin, 2, id)).rejects.toMatchObject({ status: 403 });
        await expect(Model.create(doctor, { ...input, facilityId: 2 })).rejects.toMatchObject({ status: 403 });
        await client.query('update doctor_facilities set is_active=false where doctor_id=1');
        await expect(Model.detail(doctor, 1, id)).rejects.toMatchObject({ status: 403 });
        await expect(Model.reply(doctor, 1, id, 'Follow-up')).rejects.toMatchObject({ status: 403 });
    });
    test('inactive facilities and doctor profiles cannot use requests', async () => {
        await client.query('update facilities set is_active=false where id=1');
        await expect(Model.list(admin, 1)).rejects.toMatchObject({ status: 403 });
        await client.query('update facilities set is_active=true;update doctors set is_active=false');
        await expect(Model.create(doctor, input)).rejects.toMatchObject({ status: 403 });
    });
    test.each(['root', 'patient'])('%s has no access even when user has a staff assignment', async (role) => {
        await expect(Model.list({ userId: 3, role }, 1)).rejects.toMatchObject({ status: 403 });
        await expect(Model.create({ userId: 3, role }, input)).rejects.toMatchObject({ status: 403 });
    });
    test('admins respond with status and sender can follow up without altering it', async () => {
        const { id } = await Model.create(doctor, input);
        await Model.reply(admin, 1, id, 'Checking coverage.', 'in_review');
        await Model.reply(doctor, 1, id, 'Thank you.');
        const thread = await Model.detail(doctor, 1, id);
        expect(thread.status).toBe('in_review');
        expect(thread.replies).toHaveLength(2);
        expect(thread.replies[0]).toMatchObject({ role: 'admin', message: 'Checking coverage.', status: 'in_review' });
        expect(vi.mocked(createNotification).mock.calls[1][0].recipientUserId).toBe(1);
        await expect(Model.reply(doctor, 1, id, 'Unauthorized', 'resolved')).rejects.toMatchObject({ status: 403 });
    });
    test('closed requests require a new request or explicit admin reopening', async () => {
        const { id } = await Model.create(doctor, input);
        await Model.reply(admin, 1, id, 'Coverage arranged.', 'resolved');
        await expect(Model.reply(doctor, 1, id, 'Follow-up')).rejects.toMatchObject({ status: 409 });
        await Model.reply(admin, 1, id, 'Reopened for discussion.', 'open');
        await Model.reply(doctor, 1, id, 'Follow-up');
        expect((await Model.detail(admin, 1, id)).replies).toHaveLength(3);
    });
    test('missing administrator fails without saving an undeliverable request', async () => {
        await client.query('update user_roles set deleted_at=now()');
        await expect(Model.create(doctor, input)).rejects.toMatchObject({ status: 409 });
        expect((await client.query('select count(*)::int as n from facility_requests')).rows[0].n).toBe(0);
    });
    test('notification failure rolls back both the request and the reply/status', async () => {
        vi.mocked(createNotification).mockRejectedValueOnce(new Error('Fixture delivery error'));
        await expect(Model.create(doctor, input)).rejects.toThrow('Fixture delivery error');
        expect((await client.query('select count(*)::int as n from facility_requests')).rows[0].n).toBe(0);
        const { id } = await Model.create(doctor, input);
        vi.mocked(createNotification).mockRejectedValueOnce(new Error('Fixture delivery error'));
        await expect(Model.reply(admin, 1, id, 'Done', 'resolved')).rejects.toThrow('Fixture delivery error');
        const detail = await Model.detail(admin, 1, id);
        expect(detail.status).toBe('open');
        expect(detail.replies).toHaveLength(0);
    });
    test('pagination remains sender-scoped with a bounded next page', async () => {
        for (let i = 0; i < 21; i++) await Model.create(doctor, { ...input, subject: `Duty ${i}` });
        const first = await Model.list(admin, 1),
            second = await Model.list(admin, 1, 2);
        expect(first.items).toHaveLength(20);
        expect(first.hasMore).toBe(true);
        expect(second.items).toHaveLength(1);
        expect(second.hasMore).toBe(false);
        expect((await Model.list(other, 1)).items).toHaveLength(0);
    });
});
