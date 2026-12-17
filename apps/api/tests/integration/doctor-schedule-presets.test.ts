import { sql } from 'drizzle-orm';
import { doctorScheduleVisibility } from '../../src/app/services/DoctorScheduleVisibility.ts';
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
        execute: (query: unknown) => state.execute!(query),
    },
}));
import {
    affectedScheduleAppointments,
    adjustDoctorSchedulePreset,
    closeDoctorSchedule,
    reopenDoctorSchedule,
    createDoctorSchedule,
    ensureDoctorSchedules,
    stopDoctorSchedulePreset,
    removeDoctorSchedule,
    lockDoctorSchedule,
} from '../../src/app/models/DoctorSchedulePresetModel.ts';
import { schedulePlan } from '../../src/app/services/DoctorSchedulePlan.ts';
const plan = () =>
    schedulePlan({
        scheduledDate: '2099-01-01',
        weekly: true,
        weekdays: [1, 3, 5],
        blocks: [
            { timeIn: '09:00', timeOut: '12:00' },
            { timeIn: '13:30', timeOut: '16:00' },
        ],
    })!;
describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)(
    'weekly duty publication using rolled-back temporary tables',
    () => {
        let client: pg.Client;
        beforeAll(async () => {
            client = new pg.Client({ connectionString: process.env.REFERRAL_TEST_DATABASE_URL });
            await client.connect();
            state.execute = async (q) => {
                if (typeof q === 'string') return client.query(q);
                const query = new PgDialect().sqlToQuery(q as never);
                return client.query(query.sql, query.params);
            };
        });
        afterAll(async () => {
            await client?.end();
        });
        beforeEach(async () => {
            await client.query('begin');
            await client.query(
                `create temp table users(id bigint primary key,is_active boolean default true,deleted_at timestamptz);create temp table facilities(id integer primary key,is_active boolean default true);create temp table doctors(id integer primary key,user_id bigint,is_active boolean default true,deleted_at timestamptz);create temp table doctor_facilities(doctor_id integer,facility_id integer,is_active boolean default true);create temp table doctor_schedules(closed_at timestamptz,paired_nurse_user_id bigint,id integer primary key,facility_id integer,doctor_id integer,scheduled_date date,time_in time,time_out time,max_slot smallint,appointment_minutes integer,created_at timestamptz);create temp table appointments(patient_user_id bigint,attended_doctor_id integer,duration_minutes integer default 30,id bigint,facility_id integer,appointed_doctor_id integer,appointment_date date,appointment_time time,status text,deleted_at timestamptz);insert into users(id)values(1);insert into facilities(id)values(1),(2);insert into doctors(id,user_id)values(1,1);insert into doctor_facilities(doctor_id,facility_id)values(1,1),(1,2);`,
            );
            const migration = await readFile(
                new URL(
                    '../../src/database/migrations/20261101100000_weekly_doctor_schedules/migration.sql',
                    import.meta.url,
                ),
                'utf8',
            );
            await client.query(migration.replace('CREATE TABLE IF NOT EXISTS', 'CREATE TEMP TABLE'));
            await client.query(
                await readFile(
                    new URL(
                        '../../src/database/migrations/20261109120000_weekly_schedule_nurse_pairing/migration.sql',
                        import.meta.url,
                    ),
                    'utf8',
                ),
            );
        });
        afterEach(async () => {
            await client.query('rollback');
        });
        test('patient previews respect block boundaries, facility, status, and doctor ownership', async () => {
            await client.query(`
                alter table users add column person_id bigint;
                create temp table person(id bigint primary key, first_name text, last_name text);
                insert into person values(100,'QA','Patient');
                insert into users(id,person_id) values(100,100);
                alter table appointments add column reference_code text;
                insert into doctor_schedules(id,facility_id,doctor_id,scheduled_date,time_in,time_out,max_slot)
                    values(10,1,1,'2099-01-01','09:00','10:00',2);
                insert into appointments(id,patient_user_id,facility_id,appointed_doctor_id,appointment_date,appointment_time,status)
                    values(1,100,1,1,'2099-01-01','09:00','pending'),
                          (2,100,1,1,'2099-01-01','09:30','confirmed'),
                          (3,100,1,1,'2099-01-01','10:00','confirmed'),
                          (4,100,2,1,'2099-01-01','09:15','confirmed'),
                          (5,100,1,1,'2099-01-01','09:15','cancelled');
            `);
            const visits = await affectedScheduleAppointments(1, 10, 1);
            expect(visits.rows.map((visit) => [String(visit.id), visit.patientName])).toEqual([
                ['1', 'QA Patient'],
                ['2', 'QA Patient'],
            ]);
            expect((await affectedScheduleAppointments(1, 10, 999)).rows).toEqual([]);
            expect((await affectedScheduleAppointments(2, 10, 1)).rows).toEqual([]);
        });
        test('weekly adjustment preserves bookings and replaces unbooked future sessions', async () => {
            await client.query('alter table doctor_schedules add column updated_at timestamptz');
            const id = await createDoctorSchedule(1, 1, 5, plan(), 1);
            const original = (
                await client.query(
                    "select * from doctor_schedules where scheduled_date>='2099-01-05' order by scheduled_date,time_in limit 1",
                )
            ).rows[0];
            await client.query(
                "insert into appointments(id,facility_id,appointed_doctor_id,appointment_date,appointment_time,status) values(1,1,1,$1,$2,'confirmed')",
                [original.scheduled_date, original.time_in],
            );
            const replacement = await adjustDoctorSchedulePreset(
                1,
                id!,
                1,
                8,
                {
                    startsOn: '2099-01-05',
                    weekly: true,
                    weekdays: [1, 3, 5],
                    blocks: [{ timeIn: '13:00', timeOut: '17:00' }],
                },
                1,
                null,
            );
            expect(
                (await client.query('select is_active from doctor_schedule_presets where id=$1', [id])).rows[0]
                    .is_active,
            ).toBe(false);
            expect(
                (await client.query('select closed_at from doctor_schedules where id=$1', [original.id])).rows[0]
                    .closed_at,
            ).toBeTruthy();
            expect((await client.query('select status from appointments where id=1')).rows[0].status).toBe('confirmed');
            const sessions = await client.query(
                'select time_in::text,time_out::text from doctor_schedules where preset_id=$1',
                [replacement],
            );
            expect(sessions.rows.length).toBeGreaterThan(0);
            expect(sessions.rows.every((row) => row.time_in === '13:00:00' && row.time_out === '17:00:00')).toBe(true);
        });
        test('conflicting weekly adjustment rolls back the original preset', async () => {
            await client.query('alter table doctor_schedules add column updated_at timestamptz');
            const id = await createDoctorSchedule(1, 1, 5, plan(), 1);
            await client.query(
                "insert into doctor_schedules(id,facility_id,doctor_id,scheduled_date,time_in,time_out,max_slot) values(99999,2,1,'2099-01-05','13:00','17:00',8)",
            );
            await expect(
                adjustDoctorSchedulePreset(
                    1,
                    id!,
                    1,
                    8,
                    {
                        startsOn: '2099-01-05',
                        weekly: true,
                        weekdays: [0, 1, 2, 3, 4, 5, 6],
                        blocks: [{ timeIn: '13:00', timeOut: '17:00' }],
                    },
                    1,
                    null,
                ),
            ).rejects.toMatchObject({ status: 409 });
            expect(
                (await client.query('select is_active from doctor_schedule_presets where id=$1', [id])).rows[0]
                    .is_active,
            ).toBe(true);
            expect(
                (await client.query('select 1 from doctor_schedules where preset_id=$1', [id])).rows.length,
            ).toBeGreaterThan(1);
        });
        test('publishes MWF split shifts as ordinary calendar sessions', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1, 1);
            const r = await client.query(
                `select distinct extract(dow from scheduled_date)::integer as day,time_in::text,time_out::text,max_slot,paired_nurse_user_id from doctor_schedules order by day,time_in`,
            );
            expect(r.rows).toHaveLength(6);
            expect(r.rows.map((r) => r.day)).toEqual([1, 1, 3, 3, 5, 5]);
            expect(r.rows[1]).toMatchObject({
                time_in: '13:30:00',
                time_out: '16:00:00',
                max_slot: 5,
                paired_nurse_user_id: '1',
            });
        });
        test('allows a shortened replacement for only the closed weekly occurrence', async () => {
            const presetId = await createDoctorSchedule(1, 1, 5, plan(), 1);
            const { id, date } = (
                await client.query(
                    `select id,scheduled_date::text as date from doctor_schedules where preset_id=$1 and time_in='09:00' order by scheduled_date limit 1`,
                    [presetId],
                )
            ).rows[0];
            const replacement = schedulePlan({ scheduledDate: date, blocks: [{ timeIn: '10:00', timeOut: '11:00' }] })!;
            await expect(createDoctorSchedule(1, 1, 3, replacement, 1)).rejects.toMatchObject({ status: 409 });
            await closeDoctorSchedule(1, id);
            await createDoctorSchedule(1, 1, 3, replacement, 1);
            expect((await reopenDoctorSchedule(1, id)).rows).toEqual([]);
            const result = await client.query(
                `select time_in::text as time,closed_at is not null as closed from doctor_schedules where scheduled_date=$1 order by time_in`,
                [date],
            );
            expect(result.rows).toEqual([
                { time: '09:00:00', closed: true },
                { time: '10:00:00', closed: false },
                { time: '13:30:00', closed: false },
            ]);
        });
        test('repeated reads are idempotent and future reads extend an active preset', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            await ensureDoctorSchedules(1, '2100-06-01');
            const n = Number((await client.query('select count(*) as count from doctor_schedules')).rows[0].count);
            await ensureDoctorSchedules(1, '2100-06-01');
            expect(Number((await client.query('select count(*) as count from doctor_schedules')).rows[0].count)).toBe(
                n,
            );
            expect(n).toBeGreaterThan(400);
        });
        test('removing one occurrence does not regenerate the off day', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            const first = (
                await client.query(
                    'delete from doctor_schedules where id=(select min(id) from doctor_schedules) returning scheduled_date,time_in',
                )
            ).rows[0];
            await ensureDoctorSchedules(1, '2101-01-01');
            expect(
                (
                    await client.query('select 1 from doctor_schedules where scheduled_date=$1 and time_in=$2', [
                        first.scheduled_date,
                        first.time_in,
                    ])
                ).rowCount,
            ).toBe(0);
        });
        test('rejects overlaps even at another facility and rolls back the preset', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            await expect(createDoctorSchedule(2, 1, 5, plan(), 1)).rejects.toMatchObject({ status: 409 });
            expect((await client.query('select 1 from doctor_schedule_presets where facility_id=2')).rowCount).toBe(0);
        });
        test('stopping preserves booked sessions and prevents later publication', async () => {
            await client.query('alter table doctor_schedules add column updated_at timestamptz');
            const id = await createDoctorSchedule(1, 1, 5, plan(), 1);
            await client.query(
                `insert into appointments(id,facility_id,appointed_doctor_id,appointment_date,appointment_time,status,deleted_at) select 1,facility_id,doctor_id,scheduled_date,time_in,'pending',null from doctor_schedules order by id limit 1`,
            );
            await stopDoctorSchedulePreset(1, id!);
            expect(
                (await client.query('select closed_at from doctor_schedules')).rows.every((row) => row.closed_at),
            ).toBe(true);
            expect((await client.query('select 1 from doctor_schedules')).rowCount).toBe(1);
            await ensureDoctorSchedules(1, '2101-01-01');
            expect((await client.query('select 1 from doctor_schedules')).rowCount).toBe(1);
        });
        test('DB-04: stopping keeps a session whose visit was taken over by this doctor', async () => {
            await client.query('alter table doctor_schedules add column updated_at timestamptz');
            const id = await createDoctorSchedule(1, 1, 5, plan(), 1);
            await client.query(
                `insert into appointments(id,facility_id,appointed_doctor_id,attended_doctor_id,appointment_date,appointment_time,status,deleted_at) select 1,facility_id,2,doctor_id,scheduled_date,time_in,'confirmed',null from doctor_schedules order by id limit 1`,
            );
            await stopDoctorSchedulePreset(1, id!);
            expect((await client.query('select 1 from doctor_schedules')).rowCount).toBe(1);
        });
        test('DB-04: removing a session keeps it while this doctor attends a visit appointed to another', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            const row = (
                await client.query(
                    'select id,scheduled_date::text as date,time_in::text as time from doctor_schedules order by id limit 1',
                )
            ).rows[0];
            await client.query(
                "insert into appointments(id,facility_id,appointed_doctor_id,attended_doctor_id,appointment_date,appointment_time,status,deleted_at) values(1,1,2,1,$1,$2,'ongoing',null)",
                [row.date, row.time],
            );
            expect((await removeDoctorSchedule(1, row.id)).rows).toHaveLength(0);
            await client.query("update appointments set status='referred'");
            expect((await removeDoctorSchedule(1, row.id)).rows).toHaveLength(1);
        });
        test('does not stop another facility preset', async () => {
            const id = await createDoctorSchedule(1, 1, 5, plan(), 1);
            await expect(stopDoctorSchedulePreset(2, id!)).rejects.toMatchObject({ status: 404 });
            expect((await client.query('select is_active from doctor_schedule_presets')).rows[0].is_active).toBe(true);
        });
        test('inactive assignments cannot create or extend duty', async () => {
            await client.query('update doctor_facilities set is_active=false');
            await expect(createDoctorSchedule(1, 1, 5, plan(), 1)).rejects.toMatchObject({ status: 422 });
        });
        test('an ongoing preset blocks a conflicting pattern even beyond published dates', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            await expect(createDoctorSchedule(2, 1, 5, { ...plan(), startsOn: '2102-01-01' }, 1)).rejects.toMatchObject(
                { status: 409 },
            );
        });
        test('individual removal preserves booked slots and stale availability cannot be booked', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            const row = (
                await client.query(
                    'select id,scheduled_date::text as date,time_in::text as time from doctor_schedules order by id limit 1',
                )
            ).rows[0];
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, row.date, row.time),
            ).resolves.toEqual({ durationMinutes: 36 });
            await client.query(
                "insert into appointments(id,facility_id,appointed_doctor_id,appointment_date,appointment_time,status,deleted_at) values(1,1,1,$1,$2,'pending',null)",
                [row.date, row.time],
            );
            expect((await removeDoctorSchedule(1, row.id)).rows).toHaveLength(0);
            await client.query("update appointments set status='cancelled'");
            expect((await removeDoctorSchedule(1, row.id)).rows).toHaveLength(1);
            await expect(
                lockDoctorSchedule({ execute: state.execute } as never, 1, 1, row.date, row.time),
            ).rejects.toMatchObject({ status: 422 });
        });
        test('revoked doctor assignments prevent later publication', async () => {
            await createDoctorSchedule(1, 1, 5, plan(), 1);
            const before = (await client.query('select count(*) as count from doctor_schedules')).rows[0].count;
            await client.query('update doctor_facilities set is_active=false where facility_id=1');
            await ensureDoctorSchedules(1, '2101-01-01');
            expect((await client.query('select count(*) as count from doctor_schedules')).rows[0].count).toBe(before);
        });
        test('single-date split sessions are saved together at one facility', async () => {
            const split = schedulePlan({
                scheduledDate: '2099-01-01',
                blocks: [
                    { timeIn: '09:00', timeOut: '12:00' },
                    { timeIn: '13:30', timeOut: '16:00' },
                ],
            })!;
            await createDoctorSchedule(1, 1, 5, split, 1);
            const rows = (
                await client.query(
                    'select facility_id,doctor_id,scheduled_date::text as date,time_in::text,time_out::text,preset_id from doctor_schedules order by time_in',
                )
            ).rows;
            expect(rows).toEqual([
                {
                    facility_id: 1,
                    doctor_id: 1,
                    date: '2099-01-01',
                    time_in: '09:00:00',
                    time_out: '12:00:00',
                    preset_id: null,
                },
                {
                    facility_id: 1,
                    doctor_id: 1,
                    date: '2099-01-01',
                    time_in: '13:30:00',
                    time_out: '16:00:00',
                    preset_id: null,
                },
            ]);
        });
        test('a conflict in a later session prevents the whole single-date batch', async () => {
            await createDoctorSchedule(
                1,
                1,
                5,
                schedulePlan({ scheduledDate: '2099-01-01', timeIn: '14:00', timeOut: '17:00' })!,
                1,
            );
            const split = schedulePlan({
                scheduledDate: '2099-01-01',
                blocks: [
                    { timeIn: '09:00', timeOut: '12:00' },
                    { timeIn: '13:30', timeOut: '16:00' },
                ],
            })!;
            await expect(createDoctorSchedule(1, 1, 5, split, 1)).rejects.toMatchObject({ status: 409 });
            expect((await client.query('select count(*)::int as count from doctor_schedules')).rows[0].count).toBe(1);
        });
        test('doctor schedule visibility uses token identity and cannot expose another doctor', async () => {
            await client.query(
                'insert into users(id)values(2);insert into doctors(id,user_id)values(2,2);insert into doctor_facilities(doctor_id,facility_id)values(2,1)',
            );
            const single = schedulePlan({ scheduledDate: '2099-01-01', timeIn: '09:00', timeOut: '12:00' })!;
            await createDoctorSchedule(1, 1, 5, single, 1);
            await createDoctorSchedule(1, 2, 5, single, 1);
            const visible = async (
                role: string,
                userId: number,
                facilityId: number,
                doctorFilter: number | null = null,
            ) => {
                const q = new PgDialect().sqlToQuery(
                    sql`select ds.doctor_id from doctor_schedules ds join doctors d on d.id=ds.doctor_id join users du on du.id=d.user_id where ds.facility_id=${facilityId} and ${doctorScheduleVisibility({ role, userId })} and (${doctorFilter}::integer is null or ds.doctor_id=${doctorFilter})`,
                );
                return (await client.query(q.sql, q.params)).rows;
            };
            expect(await visible('doctor', 1, 1)).toEqual([{ doctor_id: 1 }]);
            expect(await visible('doctor', 1, 1, 2)).toEqual([]);
            expect(await visible('doctor', 2, 1)).toEqual([{ doctor_id: 2 }]);
            expect(await visible('doctor', 1, 2)).toEqual([]);
            expect(await visible('admin', 1, 1)).toHaveLength(2);
        });
        test('one-off sessions permit early and late times without a preset', async () => {
            await createDoctorSchedule(
                1,
                1,
                5,
                schedulePlan({ scheduledDate: '2099-01-01', timeIn: '05:15', timeOut: '23:59' })!,
                1,
            );
            expect(
                (await client.query('select time_in::text,time_out::text,preset_id from doctor_schedules')).rows[0],
            ).toEqual({ time_in: '05:15:00', time_out: '23:59:00', preset_id: null });
        });
    },
);
