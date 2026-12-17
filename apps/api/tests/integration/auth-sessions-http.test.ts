import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

// Synthetic secrets for this process only; set before any module reads them (dotenv never overrides them).
const fixture = vi.hoisted(() => {
    process.env.JWT_SECRET = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    process.env.CAPTCHA_SECRET = process.env.JWT_SECRET;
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

const keyDirectory = mkdtempSync(join(tmpdir(), 'medqueue-auth-http-'));
const keyFile = join(keyDirectory, 'key.txt');
writeFileSync(keyFile, randomBytes(32).toString('hex'));
process.env.DATA_ENCRYPTION_KEY_FILE = keyFile;
process.env.DATA_ENCRYPTION_KEY_ID = 'qa-auth-http';
process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = '{}';

type Reply = { status: number; body: Record<string, unknown>; headers: Headers };

describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)('sign-in, sessions and registration over HTTP', () => {
    let server: Server;
    let base = '';
    let pool: {
        query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
        end(): Promise<void>;
    };
    const emailFor = (name: string) => `qa-${fixture.runId}-${name}@example.test`;
    const password = 'Fixture-pass-123';

    async function send(
        method: string,
        path: string,
        body?: unknown,
        headers: Record<string, string> = {},
    ): Promise<Reply> {
        const response = await fetch(`${base}/api${path}`, {
            method,
            headers: { 'content-type': 'application/json', ...headers },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        return { status: response.status, body: text ? JSON.parse(text) : {}, headers: response.headers };
    }
    const refreshCookie = (reply: Reply) =>
        /medqueue_refresh=([^;]+)/.exec(reply.headers.get('set-cookie') ?? '')?.[1] ?? '';
    const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
    const cookie = (value: string) => ({ cookie: `medqueue_refresh=${value}` });
    const accessToken = (reply: Reply) =>
        String((reply.body.data as { accessToken?: string } | null)?.accessToken ?? reply.body.data);

    async function captcha() {
        const reply = await send('GET', '/auth/captcha');
        const data = (reply.body.data ?? reply.body) as { prompt: string; token: string };
        const [, left, right] = /(\d+) \+ (\d+)/.exec(data.prompt)!;
        return { captchaToken: data.token, captchaAnswer: String(Number(left) + Number(right)) };
    }
    async function register(email: string, overrides: Record<string, unknown> = {}) {
        return send('POST', '/auth/register', {
            firstName: 'Fixture',
            lastName: 'Patient',
            email,
            password,
            dateOfBirth: '1990-01-01',
            agreement: true,
            ...(await captcha()),
            ...overrides,
        });
    }
    const login = (email: string, secret = password) => send('POST', '/auth/login', { email, password: secret });

    beforeAll(async () => {
        const { pgPool } = await import('../../src/database/database.ts');
        pool = pgPool as never;
        await pool.query(
            `insert into roles(id,code,name) values(1,'root','Root'),(2,'admin','Admin'),(3,'doctor','Doctor'),(4,'nurse','Nurse'),(5,'staff','Staff'),(6,'patient','Patient') on conflict do nothing`,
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
        expect((await register(emailFor('main'))).status).toBe(201);
    });
    afterAll(async () => {
        server?.close();
        if (pool) {
            const pattern = [`qa-${fixture.runId}-%`];
            const owned = 'select id from users where email_address like $1';
            await pool.query(`delete from user_roles where user_id in (${owned})`, pattern);
            await pool.query(
                `delete from notifications where resource_type='user' and resource_id in (select id::text from users where email_address like $1)`,
                pattern,
            );
            await pool.query(`delete from user_activity where user_id in (${owned})`, pattern).catch(() => undefined);
            const people = await pool.query(`delete from users where email_address like $1 returning person_id`, [
                `qa-${fixture.runId}-%`,
            ]);
            await pool.query('delete from person where id = any($1::bigint[])', [
                people.rows.map((row) => row.person_id),
            ]);
            await pool.end();
        }
        rmSync(keyDirectory, { recursive: true, force: true });
    });

    test('SEC-F2: unknown email and wrong password get the same 400 body', async () => {
        const unknown = await login(emailFor('nobody'), 'Wrong-pass-123');
        const wrong = await login(emailFor('main'), 'Wrong-pass-123');
        expect(unknown.status).toBe(400);
        expect(wrong.status).toBe(400);
        expect(unknown.body).toEqual(wrong.body);
    });

    test('SEC-F2: non-string, oversized email or password is rejected with 400', async () => {
        expect((await send('POST', '/auth/login', { email: 5, password })).status).toBe(400);
        expect((await send('POST', '/auth/login', { email: emailFor('main'), password: ['x'] })).status).toBe(400);
        expect((await login(`${'a'.repeat(250)}@example.test`)).status).toBe(400);
        expect((await login(emailFor('main'), 'p'.repeat(257))).status).toBe(400);
    });

    test('SEC-F1: five failures lock the normalized email (429 + Retry-After) even with the right password; other emails unaffected', async () => {
        const email = emailFor('locked');
        expect((await register(email)).status).toBe(201);
        for (let attempt = 0; attempt < 5; attempt += 1) {
            const variant = attempt % 2 ? `  ${email.toUpperCase()}  ` : email;
            expect((await login(variant, 'Wrong-pass-123')).status).toBe(400);
        }
        const locked = await login(email);
        expect(locked.status).toBe(429);
        expect(Number(locked.headers.get('retry-after'))).toBeGreaterThan(0);
        expect((await login(email.toUpperCase())).status).toBe(429);
        expect((await login(emailFor('main'))).status).toBe(200);
    });

    test('ADR 0119: refresh rotates, a reused pre-rotation cookie is rejected', async () => {
        const signedIn = await login(emailFor('main'));
        expect(signedIn.status).toBe(200);
        const first = refreshCookie(signedIn);
        expect(first).not.toBe('');
        const rotated = await send('POST', '/auth/refresh', undefined, cookie(first));
        expect(rotated.status).toBe(200);
        const second = refreshCookie(rotated);
        expect(second).not.toBe(first);
        expect((await send('POST', '/auth/refresh', undefined, cookie(first))).status).toBe(401);
        expect((await send('POST', '/auth/refresh', undefined, cookie(second))).status).toBe(200);
    });

    test('logout revokes the access token and the refresh cookie', async () => {
        const signedIn = await login(emailFor('main'));
        const token = accessToken(signedIn);
        const refresh = refreshCookie(signedIn);
        expect((await send('GET', '/notifications', undefined, bearer(token))).status).toBe(200);
        expect((await send('POST', '/auth/logout', undefined, { ...bearer(token), ...cookie(refresh) })).status).toBe(
            200,
        );
        expect((await send('GET', '/notifications', undefined, bearer(token))).status).toBe(401);
        expect((await send('POST', '/auth/refresh', undefined, cookie(refresh))).status).toBe(401);
    });

    test('SEC-F3: change-password enforces 8-256, limits wrong attempts and revokes old sessions on success', async () => {
        const email = emailFor('changer');
        expect((await register(email)).status).toBe(201);
        const signedIn = await login(email);
        const token = accessToken(signedIn);
        const refresh = refreshCookie(signedIn);
        const change = (currentPassword: string, newPassword: string) =>
            send('POST', '/auth/change-password', { currentPassword, newPassword }, bearer(token));
        expect((await change(password, 'short12')).status).toBe(400);
        expect((await change(password, 'n'.repeat(257))).status).toBe(400);
        expect((await change(password, 'Another-pass-456')).status).toBe(200);
        expect((await send('GET', '/notifications', undefined, bearer(token))).status).toBe(401);
        expect((await send('POST', '/auth/refresh', undefined, cookie(refresh))).status).toBe(401);

        const again = accessToken(await login(email, 'Another-pass-456'));
        for (let attempt = 0; attempt < 5; attempt += 1)
            expect(
                (
                    await send(
                        'POST',
                        '/auth/change-password',
                        { currentPassword: 'Wrong-pass-123', newPassword: 'Third-pass-789' },
                        bearer(again),
                    )
                ).status,
            ).toBe(400);
        const limited = await send(
            'POST',
            '/auth/change-password',
            { currentPassword: 'Another-pass-456', newPassword: 'Third-pass-789' },
            bearer(again),
        );
        expect(limited.status).toBe(429);
        expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    });

    test('a deactivated user loses access and refresh', async () => {
        const email = emailFor('deactivated');
        expect((await register(email)).status).toBe(201);
        const signedIn = await login(email);
        await pool.query('update users set is_active=false where email_address=$1', [email]);
        expect((await send('GET', '/notifications', undefined, bearer(accessToken(signedIn)))).status).toBe(401);
        expect((await send('POST', '/auth/refresh', undefined, cookie(refreshCookie(signedIn)))).status).toBe(401);
    });

    test('SEC-F4/SEC-14/SEC-17/SEC-24: registration validates captcha replay, case-variant duplicates, password and birth date', async () => {
        const solved = await captcha();
        expect((await register(emailFor('captcha'), solved)).status).toBe(201);
        expect((await register(emailFor('captcha-replay'), solved)).status).toBe(400);
        expect((await register(emailFor('main').toUpperCase())).status).toBe(409);
        expect((await register(emailFor('long-password'), { password: 'p'.repeat(257) })).status).toBe(400);
        expect((await register(emailFor('bad-birth'), { dateOfBirth: '1990-02-31' })).status).toBe(400);
        expect((await register(emailFor('no-captcha'), { captchaAnswer: '0' })).status).toBe(400);
    });

    test('DB-13: the database itself rejects a case-variant duplicate email', async () => {
        const [{ person_id: personId }] = (
            await pool.query('select person_id from users where email_address=$1', [emailFor('main')])
        ).rows;
        await expect(
            pool.query(
                `insert into users(email_address,password_hash,is_active,display_name,created_at,person_id) values($1,'x',true,'Fixture',now(),$2)`,
                [emailFor('main').toUpperCase(), personId],
            ),
        ).rejects.toMatchObject({ code: '23505' });
    });

    test('SEC-08: a non-UUID notification id returns 404, not 500', async () => {
        const token = accessToken(await login(emailFor('main')));
        expect((await send('POST', '/notifications/not-a-uuid/read', undefined, bearer(token))).status).toBe(404);
        expect((await send('POST', `/notifications/${randomUUID()}/read`, undefined, bearer(token))).status).toBe(200);
    });

    test('X-ROOT and nurse-only routes deny a patient token; no token is 401', async () => {
        const token = accessToken(await login(emailFor('main')));
        expect((await send('GET', '/root/overview')).status).toBe(401);
        expect((await send('GET', '/root/overview', undefined, bearer(token))).status).toBe(403);
        expect((await send('GET', '/dashboard/nurse/schedules', undefined, bearer(token))).status).toBe(403);
    });
});
