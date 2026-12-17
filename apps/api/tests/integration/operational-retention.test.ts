import { expect, it, vi } from 'vitest';
import { Client } from 'pg';
import { PgDialect } from 'drizzle-orm/pg-core';

const mocked = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock('../../src/database/database.ts', () => ({ dbConnection: mocked, pgPool: {} }));
import { cleanupExpiredOperationalData } from '../../src/app/services/RealtimeEventService.ts';

// Uses only transaction-local temporary tables, never the application's stored records.
it.skipIf(!process.env.RETENTION_TEST_DATABASE_URL)(
    'bounds cleanup and preserves active sessions and unexpired events',
    async () => {
        const client = new Client({ connectionString: process.env.RETENTION_TEST_DATABASE_URL });
        await client.connect();
        try {
            await client.query('begin');
            await client.query(`
            create temporary table realtime_events (id bigint primary key, expires_at timestamptz) on commit drop;
            create temporary table users (id bigint primary key, remember_token text, remember_token_expires_at timestamptz, remember_token_persistent boolean) on commit drop;
            insert into realtime_events select n, now() - interval '1 day' from generate_series(1, 5001) n;
            insert into realtime_events values (6000, now() + interval '1 day');
            insert into users select n, 'expired-test-hash', now() - interval '1 day', true from generate_series(1, 5001) n;
            insert into users values (6000, 'active-test-hash', now() + interval '1 day', true), (6001, null, null, false);
        `);
            mocked.execute.mockImplementation((query) => {
                const rendered = new PgDialect().sqlToQuery(query);
                return client.query(rendered.sql, rendered.params);
            });
            await cleanupExpiredOperationalData();
            expect((await client.query('select count(*)::int as count from realtime_events')).rows[0].count).toBe(2);
            expect(
                (await client.query('select count(*)::int as count from users where remember_token is not null'))
                    .rows[0].count,
            ).toBe(2);
            await cleanupExpiredOperationalData();
            expect((await client.query('select id::int from realtime_events')).rows).toEqual([{ id: 6000 }]);
            expect(
                (await client.query('select id::int, remember_token from users where remember_token is not null')).rows,
            ).toEqual([{ id: 6000, remember_token: 'active-test-hash' }]);
            expect((await client.query('select count(*)::int as count from users')).rows[0].count).toBe(5003);
            expect(
                (
                    await client.query(
                        'select count(*)::int as count from users where id < 6000 and remember_token_persistent',
                    )
                ).rows[0].count,
            ).toBe(0);
        } finally {
            await client.query('rollback');
            await client.end();
        }
    },
);
