import type { Request, Response } from 'express';
import { PgDialect } from 'drizzle-orm/pg-core';
import pg from 'pg';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';

const state = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock('../../src/database/database.ts', () => ({ dbConnection: { execute: state.execute }, pgPool: {} }));
import RealtimeController from '../../src/app/controllers/RealtimeController.ts';

let client: pg.Client;
const connectionString = process.env.REFERRAL_TEST_DATABASE_URL;
beforeAll(async () => {
    if (!connectionString) return;
    client = new pg.Client({ connectionString });
    await client.connect();
    const dialect = new PgDialect();
    state.execute.mockImplementation((query) => {
        const { sql, params } = dialect.sqlToQuery(query);
        return client.query(sql, params);
    });
    await client.query(`
        create temp table notifications(
            id uuid primary key, recipient_user_id bigint, type text, title text, body text,
            resource_type text, resource_id text, facility_id integer, read_at timestamptz, created_at timestamptz
        );
        insert into notifications
        select ('00000000-0000-0000-0000-' || lpad(n::text,12,'0'))::uuid,
            case when n=34 then 2 else 1 end,'appointment.created','Fixture','Generic update',
            'appointment','1',null,case when n=33 then now() end,now()
        from generate_series(1,34) n;
    `);
});
afterAll(async () => {
    await client?.end();
});

const id = (n: number) => '00000000-0000-0000-0000-' + String(n).padStart(12, '0');
function response() {
    const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
    return res;
}
async function list(query: Request['query']) {
    const res = response();
    const req = { query, authenticatedUser: { userId: 1 } };
    await RealtimeController.listNotifications(req as unknown as Request, res as unknown as Response);
    return { res, data: res.json.mock.calls[0][0].data };
}

test('rejects a malformed history cursor before querying the database', async () => {
    const { res } = await list({ view: 'all', beforeId: 'invalid' });
    expect(res.status).toHaveBeenCalledWith(400);
});

test.runIf(!!connectionString)('history preserves read items and pages consistently within the recipient', async () => {
    const unread = await list({});
    expect(unread.data.unread).toBe(32);
    expect(unread.data.items[0].id).toBe(id(32));
    const first = await list({ view: 'all' });
    expect(first.res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    expect(first.data.items.map(({ id: value }: { id: string }) => value)).toEqual(
        Array.from({ length: 30 }, (_, i) => id(33 - i)),
    );
    expect(first.data.items[0].readAt).toBeTruthy();
    const next = await list({ view: 'all', beforeId: first.data.nextBeforeId });
    expect(next.data.items.map(({ id: value }: { id: string }) => value)).toEqual([id(3), id(2), id(1)]);
    expect(next.data.nextBeforeId).toBeNull();
    const foreign = await list({ view: 'all', beforeId: id(34) });
    expect(foreign.data.items).toEqual([]);

    await RealtimeController.markAllRead(
        { authenticatedUser: { userId: 1 } } as unknown as Request,
        response() as unknown as Response,
    );
    expect((await list({})).data).toEqual({ items: [], unread: 0 });
    expect((await list({ view: 'all' })).data.items[0].readAt).toBeTruthy();
    expect(
        (await client.query('select read_at from notifications where recipient_user_id=2')).rows[0].read_at,
    ).toBeNull();
});
