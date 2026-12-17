import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

// Synthetic secrets for this process only; set before any module reads them (dotenv never overrides them).
const fixture = vi.hoisted(() => {
    process.env.JWT_SECRET = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    process.env.REALTIME_ENABLED = 'false';
    return { runId: Math.random().toString(36).slice(2, 10) };
});

// Every query goes to the disposable database, never DATABASE_URL.
vi.mock('../../src/database/database.ts', async () => {
    const pg = (await import('pg')).default;
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const pool = new pg.Pool({ connectionString: process.env.REFERRAL_TEST_DATABASE_URL, max: 4 });
    return { pgPool: pool, dbConnection: drizzle({ client: pool }) };
});
vi.mock('../../src/app/services/EmailService.ts', async (importOriginal) => {
    const original = await importOriginal<Record<string, unknown>>();
    return Object.fromEntries(Object.keys(original).map((name) => [name, vi.fn(async () => true)]));
});

const keyDirectory = mkdtempSync(join(tmpdir(), 'medqueue-facility-http-'));
writeFileSync(join(keyDirectory, 'key.txt'), randomBytes(32).toString('hex'));
process.env.DATA_ENCRYPTION_KEY_FILE = join(keyDirectory, 'key.txt');
process.env.DATA_ENCRYPTION_KEY_ID = 'qa-facility-http';
process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = '{}';

type Reply = { status: number; body: Record<string, unknown> };
type Pool = {
    query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
    end(): Promise<void>;
};
const roleIds = { root: 1, admin: 2, doctor: 3, nurse: 4, staff: 5, patient: 6 } as const;

describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)('facility-scoped access over HTTP', () => {
    let server: Server;
    let base = '';
    let pool: Pool;
    const password = 'Fixture-pass-123';
    const ids: Record<string, number> = {};
    const tokens: Record<string, string> = {};
    const facilities = { f1: 0, f2: 0 };

    async function send(method: string, path: string, actor?: string, body?: unknown): Promise<Reply> {
        const response = await fetch(`${base}/api${path}`, {
            method,
            headers: {
                'content-type': 'application/json',
                ...(actor ? { authorization: `Bearer ${tokens[actor]}` } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        return { status: response.status, body: text ? JSON.parse(text) : {} };
    }

    /** Creates an active synthetic account with one role, assigned to the given facilities. */
    async function account(name: string, role: keyof typeof roleIds, facilityIds: number[] = []) {
        const { PasswordHelper } = await import('@medqueue/utils');
        const [{ id: personId }] = (
            await pool.query(
                `insert into person(first_name,last_name,date_of_birth,country) values('Fixture',$1,'1990-01-01','PH') returning id`,
                [name],
            )
        ).rows;
        const [{ id }] = (
            await pool.query(
                `insert into users(email_address,password_hash,is_active,display_name,created_at,person_id) values($1,$2,true,'Fixture',now(),$3) returning id`,
                [`qa-${fixture.runId}-${name}@example.test`, await PasswordHelper.hash(password), personId],
            )
        ).rows;
        await pool.query('insert into user_roles(user_id,role_id) values($1,$2)', [id, roleIds[role]]);
        for (const facilityId of facilityIds)
            await pool.query('insert into staff_facilities(user_id,facility_id) values($1,$2)', [id, facilityId]);
        ids[name] = Number(id);
        const login = await send('POST', '/auth/login', undefined, {
            email: `qa-${fixture.runId}-${name}@example.test`,
            password,
        });
        expect(login.status).toBe(200);
        const data = login.body.data as { accessToken?: string } | string;
        tokens[name] = typeof data === 'string' ? data : String(data.accessToken);
    }

    beforeAll(async () => {
        const { pgPool } = await import('../../src/database/database.ts');
        pool = pgPool as never;
        await pool.query(
            `insert into roles(id,code,name) values(1,'root','Root'),(2,'admin','Admin'),(3,'doctor','Doctor'),(4,'nurse','Nurse'),(5,'staff','Staff'),(6,'patient','Patient') on conflict do nothing`,
        );
        const [{ id: organizationId }] = (
            await pool.query(
                `insert into organizations(organization_type,name,contact_email,contact_number) values('private',$1,'org@example.test','0000') returning id`,
                [`QA org ${fixture.runId}`],
            )
        ).rows;
        const [{ id: typeId }] = (
            await pool.query(`insert into facility_types(name) values($1) returning id`, [`QA type ${fixture.runId}`])
        ).rows;
        for (const key of ['f1', 'f2'] as const)
            facilities[key] = Number(
                (
                    await pool.query(
                        `insert into facilities(organization_id,facility_type_id,name,address,mobile_number,landline_number,email_address,open_time,closing_time) values($1,$2,$3,'Fixture address','0000','0000','facility@example.test','08:00','17:00') returning id`,
                        [organizationId, typeId, `QA ${key} ${fixture.runId}`],
                    )
                ).rows[0].id,
            );
        const express = (await import('express')).default;
        const cookieParser = (await import('cookie-parser')).default;
        const { default: Router } = await import('../../src/lib/Router.ts');
        const { default: ResourceRoutes } = await import('../../src/routes/ResourceRoutes.ts');
        const { default: ErrorHandler } = await import('../../src/app/middleware/ErrorHandler.ts');
        const app = express();
        app.use(cookieParser());
        app.use(express.json({ limit: '100kb' }));
        ResourceRoutes();
        app.use('/api', Router.makeRouter());
        app.use(ErrorHandler);
        server = app.listen(0);
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

        await account('admin1', 'admin', [facilities.f1]);
        await account('admin2', 'admin', [facilities.f2]);
        await account('staffboth', 'staff', [facilities.f1, facilities.f2]);
        await account('staff1', 'staff', [facilities.f1]);
        await account('nurse1', 'nurse', [facilities.f1]);
        await account('nurse2', 'nurse', [facilities.f1]);
        await account('patient1', 'patient');
        await account('root1', 'root');

        const [{ id: specializationId }] = (
            await pool.query('insert into specializations(name) values($1) returning id', [`QA spec ${fixture.runId}`])
        ).rows;
        await account('doctor1', 'doctor');
        const [{ id: doctorId }] = (
            await pool.query(
                'insert into doctors(user_id,specialization_id,created_at) values($1,$2,now()) returning id',
                [ids.doctor1, specializationId],
            )
        ).rows;
        ids.doctorRow = Number(doctorId);
        for (const facilityId of [facilities.f1, facilities.f2])
            await pool.query(
                `insert into doctor_schedules(id,facility_id,doctor_id,scheduled_date,time_in,time_out,max_slot,paired_nurse_user_id) values((select coalesce(max(id),0)+1 from doctor_schedules),$1,$2,(now() at time zone 'Asia/Manila')::date + 1,'09:00','12:00',6,$3)`,
                [facilityId, doctorId, ids.nurse1],
            );
    });

    afterAll(async () => {
        server?.close();
        if (pool) {
            const users = Object.entries(ids)
                .filter(([name]) => name !== 'doctorRow')
                .map(([, id]) => id);
            const facilityIds = [facilities.f1, facilities.f2];
            await pool.query('delete from doctor_schedules where facility_id = any($1::int[])', [facilityIds]);
            await pool.query('delete from doctor_facilities where doctor_id=$1', [ids.doctorRow]);
            await pool.query('delete from doctors where id=$1', [ids.doctorRow]);
            await pool.query(
                'delete from notifications where facility_id = any($1::int[]) or recipient_user_id = any($2::bigint[])',
                [facilityIds, users],
            );
            await pool.query('delete from staff_facilities where user_id = any($1::bigint[])', [users]);
            await pool.query('delete from user_roles where user_id = any($1::bigint[])', [users]);
            await pool
                .query('delete from user_activity where user_id = any($1::bigint[])', [users])
                .catch(() => undefined);
            const people = await pool.query('delete from users where id = any($1::bigint[]) returning person_id', [
                users,
            ]);
            await pool.query('delete from person where id = any($1::bigint[])', [
                people.rows.map((row) => row.person_id),
            ]);
            await pool.query('delete from facilities where id = any($1::int[])', [facilityIds]).catch(() => undefined);
            await pool.end();
        }
        rmSync(keyDirectory, { recursive: true, force: true });
    });

    test('X-AUTH: member list is allowed only to admins of that facility', async () => {
        expect((await send('GET', `/admin/members?facilityId=${facilities.f1}`, 'admin1')).status).toBe(200);
        expect((await send('GET', `/admin/members?facilityId=${facilities.f1}`, 'admin2')).status).toBe(403);
        for (const actor of ['staff1', 'nurse1', 'doctor1', 'patient1'])
            expect((await send('GET', `/admin/members?facilityId=${facilities.f1}`, actor)).status).toBe(403);
        expect((await send('GET', `/admin/members?facilityId=${facilities.f1}`)).status).toBe(401);
    });

    test('X-ROOT: every non-root role is denied the root overview', async () => {
        for (const actor of ['admin1', 'staff1', 'nurse1', 'doctor1', 'patient1'])
            expect((await send('GET', '/root/overview', actor)).status).toBe(403);
    });

    test('SEC-05: an admin cannot rename a member who also works at another facility; own-only member is allowed', async () => {
        const rename = (userId: number) =>
            send('PUT', `/admin/members/${userId}`, 'admin1', {
                facilityId: facilities.f1,
                firstName: 'Renamed',
                lastName: 'Fixture',
            });
        expect((await rename(ids.staffboth)).status).toBe(403);
        expect(
            (
                await pool.query('select first_name from person p join users u on u.person_id=p.id where u.id=$1', [
                    ids.staffboth,
                ])
            ).rows[0].first_name,
        ).toBe('Fixture');
        expect((await rename(ids.staff1)).status).toBe(200);
        expect((await rename(ids.admin2)).status).toBe(404);
        expect(
            (
                await send('PUT', `/admin/members/${ids.staff1}`, 'admin2', {
                    facilityId: facilities.f1,
                    firstName: 'X',
                    lastName: 'Y',
                })
            ).status,
        ).toBe(403);
    });

    test('SEC-10 / BE-17: the last active admin of a facility cannot be removed, singly or in bulk', async () => {
        expect(
            (await send('DELETE', `/admin/members/${ids.admin1}?facilityId=${facilities.f1}`, 'admin1')).status,
        ).toBe(409);
        expect(
            (await send('DELETE', '/admin/members', 'admin1', { facilityId: facilities.f1, userIds: [ids.admin1] }))
                .status,
        ).toBe(409);
        await account('admin1b', 'admin', [facilities.f1]);
        expect(
            (
                await send('DELETE', '/admin/members', 'admin1', {
                    facilityId: facilities.f1,
                    userIds: [ids.admin1, ids.admin1b],
                })
            ).status,
        ).toBe(409);
        expect(
            (
                await pool.query(
                    'select count(*)::int as count from staff_facilities where facility_id=$1 and user_id = any($2::bigint[])',
                    [facilities.f1, [ids.admin1, ids.admin1b]],
                )
            ).rows[0].count,
        ).toBe(2);
        expect(
            (await send('DELETE', '/admin/members', 'admin1', { facilityId: facilities.f1, userIds: [ids.admin1b] }))
                .status,
        ).toBe(200);
        expect(
            (await send('DELETE', `/admin/members/${ids.staff1}?facilityId=${facilities.f1}`, 'admin2')).status,
        ).toBe(403);
    });

    test('FE-06 / backend: a nurse sees only her own paired schedules at facilities where she is active', async () => {
        const own = await send('GET', '/dashboard/nurse/schedules', 'nurse1');
        expect(own.status).toBe(200);
        const rows = own.body.data as { facilityId: number; doctorName: string }[];
        expect(rows.map((row) => row.facilityId)).toEqual([facilities.f1]);
        expect(JSON.stringify(rows)).not.toMatch(/patient/i);
        const unpaired = await send('GET', '/dashboard/nurse/schedules', 'nurse2');
        expect(unpaired.status).toBe(200);
        expect(unpaired.body.data).toEqual([]);
        for (const actor of ['doctor1', 'admin1', 'patient1'])
            expect((await send('GET', '/dashboard/nurse/schedules', actor)).status).toBe(403);
        expect((await send('GET', '/dashboard/nurse/schedules?from=2099-01-01&to=2099-04-01', 'nurse1')).status).toBe(
            400,
        );
    });

    test('SEC-15: root changing an account email needs the confirmed root password; same email needs none', async () => {
        const email = `qa-${fixture.runId}-renamed@example.test`;
        const edit = (extra: Record<string, unknown>) =>
            send('PUT', `/root/users/${ids.patient1}`, 'root1', { displayName: 'Fixture', email, ...extra });
        expect((await edit({})).status).toBe(400);
        expect((await edit({ emailChangeConfirmed: 'true', emailEditPassword: 'Wrong-pass-123' })).status).toBe(400);
        expect(
            (await pool.query('select email_address from users where id=$1', [ids.patient1])).rows[0].email_address,
        ).toBe(`qa-${fixture.runId}-patient1@example.test`);
        expect((await edit({ emailChangeConfirmed: 'true', emailEditPassword: password })).status).toBe(200);
        expect(
            (await pool.query('select email_address from users where id=$1', [ids.patient1])).rows[0].email_address,
        ).toBe(email);
        expect((await edit({})).status).toBe(200);
        expect((await send('PUT', `/root/users/${ids.patient1}`, 'admin1', { displayName: 'X', email })).status).toBe(
            403,
        );
    });

    test('FE-05 / backend: root facility edit updates only the given fields and rejects closing before opening', async () => {
        const facility = () =>
            pool.query(
                'select name,address,mobile_number,email_address,open_time::text,closing_time::text from facilities where id=$1',
                [facilities.f2],
            );
        const before = (await facility()).rows[0];
        const edit = (body: Record<string, unknown>) => send('PUT', `/root/facilities/${facilities.f2}`, 'root1', body);
        expect((await edit({ streetAddress: 'New fixture address', openTime: '07:30' })).status).toBe(200);
        const after = (await facility()).rows[0];
        expect(after).toEqual({ ...before, address: 'New fixture address', open_time: '07:30:00' });
        expect((await edit({ closingTime: '07:00' })).status).toBe(409);
        expect((await facility()).rows[0].closing_time).toBe(before.closing_time);
        expect((await edit({ emailAddress: 'not-an-email' })).status).toBe(400);
        expect((await edit({})).status).toBe(400);
        expect((await send('PUT', `/root/facilities/999999999`, 'root1', { name: 'Missing' })).status).toBe(409);
        expect(
            (await send('PUT', `/root/facilities/${facilities.f2}`, 'admin2', { name: 'Admin rename' })).status,
        ).toBe(403);
    });

    test('BE-06: a doctor with an open visit at the facility cannot be removed until the visit is closed', async () => {
        await pool.query('insert into doctor_facilities(doctor_id,facility_id,is_active) values($1,$2,true)', [
            ids.doctorRow,
            facilities.f1,
        ]);
        const [{ id: visitId }] = (
            await pool.query(
                `insert into appointments(facility_id,patient_user_id,appointed_doctor_id,appointment_date,appointment_time,status) values($1,$2,$3,(now() at time zone 'Asia/Manila')::date + 1,'09:00','confirmed') returning id`,
                [facilities.f1, ids.patient1, ids.doctorRow],
            )
        ).rows;
        const remove = () => send('DELETE', `/admin/members/${ids.doctor1}?facilityId=${facilities.f1}`, 'admin1');
        const removed = await remove();
        expect(removed.status).toBe(409);
        expect(JSON.stringify(removed.body)).not.toMatch(/Fixture|qa-/);
        expect(
            (
                await pool.query(
                    'select count(*)::int as count from doctor_facilities where doctor_id=$1 and facility_id=$2',
                    [ids.doctorRow, facilities.f1],
                )
            ).rows[0].count,
        ).toBe(1);
        await pool.query("update appointments set status='cancelled' where id=$1", [visitId]);
        expect((await remove()).status).toBe(200);
        await pool.query('delete from appointments where id=$1', [visitId]);
    });
});
