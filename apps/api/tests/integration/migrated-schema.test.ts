import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

// Reads the real migrated schema of the disposable database only; nothing is written.
describe.runIf(!!process.env.REFERRAL_TEST_DATABASE_URL)('migrated schema invariants (run 2 and 3 migrations)', () => {
    let client: pg.Client;
    beforeAll(async () => {
        client = new pg.Client({ connectionString: process.env.REFERRAL_TEST_DATABASE_URL });
        await client.connect();
    });
    afterAll(async () => {
        await client?.end();
    });
    const indexDefinition = async (name: string) =>
        (await client.query('select indexdef from pg_indexes where indexname=$1', [name])).rows[0]?.indexdef as
            string | undefined;

    test('DB-13 unique index on lower(email_address) exists', async () => {
        const rows = await client.query(
            "select indexdef from pg_indexes where tablename='users' and indexdef ilike '%unique%' and indexdef ilike '%lower(%email_address%'",
        );
        expect(rows.rowCount).toBeGreaterThan(0);
    });

    test('DB-07 appointment reference codes are unique', async () => {
        expect(await indexDefinition('appointments_reference_code_unique')).toMatch(/UNIQUE.*reference_code/i);
    });

    test('DB-09 relocation notes are unbounded text so encrypted values fit', async () => {
        const column = await client.query(
            "select data_type from information_schema.columns where table_name='appointment_relocations' and column_name='note'",
        );
        expect(column.rows[0]?.data_type).toBe('text');
    });

    test('SEC-04 realtime events have a unique identity seq', async () => {
        const column = await client.query(
            "select is_identity from information_schema.columns where table_name='realtime_events' and column_name='seq'",
        );
        expect(column.rows[0]?.is_identity).toBe('YES');
        const unique = await client.query(
            "select 1 from pg_indexes where tablename='realtime_events' and indexdef ilike '%unique%' and indexdef ilike '%(seq)%'",
        );
        expect(unique.rowCount).toBeGreaterThan(0);
    });

    test('vitals integrity checks exist on the vitals table', async () => {
        const checks = await client.query(
            "select conname from pg_constraint where conrelid='appointment_patient_vitals'::regclass and contype='c'",
        );
        expect(checks.rowCount).toBeGreaterThan(0);
    });

    test('referral events accept a null actor for system closures (expiry worker)', async () => {
        const column = await client.query(
            "select is_nullable from information_schema.columns where table_name='care_referral_events' and column_name='actor_user_id'",
        );
        expect(column.rows[0]?.is_nullable).toBe('YES');
    });
});
