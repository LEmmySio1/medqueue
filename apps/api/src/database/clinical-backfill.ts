import type { PoolClient, QueryResult } from 'pg';
import { clinicalFields, type createClinicalCipher } from '../app/services/ClinicalEncryption.ts';

type Cipher = ReturnType<typeof createClinicalCipher>;
export type BackfillOptions = { apply: boolean; rotate: boolean; batchSize: number; signal?: AbortSignal };
type Scan = { values: number; pending: number };
const lock = [731502, 136] as const;

function fail(message: string): never {
    const error = new Error(message);
    error.name = 'ClinicalBackfillError';
    throw error;
}

/** Acknowledgements describe prerequisites; they do not create a backup or stop writers. */
export function parseBackfillArguments(args: string[]): BackfillOptions {
    const known = new Set(['--apply', '--rotate', '--maintenance-confirmed', '--backup-confirmed']);
    let batchSize = 100;
    for (const arg of args) {
        if (arg.startsWith('--batch-size=')) {
            const value = arg.slice('--batch-size='.length);
            if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 500)
                fail('Batch size must be an integer from 1 to 500.');
            batchSize = Number(value);
        } else if (!known.has(arg))
            fail(
                'Unknown backfill argument. Supported flags: --apply, --rotate, --maintenance-confirmed, --backup-confirmed, --batch-size=1..500.',
            );
    }
    const apply = args.includes('--apply');
    if (apply && (!args.includes('--maintenance-confirmed') || !args.includes('--backup-confirmed'))) {
        fail(
            'Writes require --apply --maintenance-confirmed --backup-confirmed. First stop all database writers and verify a protected database backup plus recoverable key copies.',
        );
    }
    return { apply, rotate: args.includes('--rotate'), batchSize };
}

/** Authenticate the dataset before writes, backfill bounded transactions, and verify again. */
export async function backfillClinicalData(
    client: PoolClient,
    cipher: Cipher,
    options: BackfillOptions,
    progress: (message: string) => void = () => {},
): Promise<{ values: number; changed: number }> {
    const acquired = await client.query('SELECT pg_try_advisory_lock($1, $2) AS acquired', lock.slice());
    if (!acquired.rows[0]?.acquired)
        fail('Another clinical encryption backfill is running. No changes were made by this run.');
    const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;
    const checkInterrupted = () => {
        if (options.signal?.aborted)
            fail(
                'Backfill interrupted between batches. Completed batches remain committed; rerun with the same keys to resume.',
            );
    };
    let changed = 0;
    try {
        const current = await client.query('SELECT current_schema() AS schema');
        const schema = current.rows[0]?.schema as string | undefined;
        if (!schema) fail('The configured database search path has no usable schema.');
        for (const [table, fields] of Object.entries(clinicalFields)) {
            const columns = await client.query(
                'SELECT column_name, data_type FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2',
                [schema, table],
            );
            const types = new Map(columns.rows.map((row) => [row.column_name, row.data_type]));
            const primaryKey = await client.query(
                `SELECT k.column_name FROM information_schema.table_constraints c
                 JOIN information_schema.key_column_usage k
                   ON k.constraint_name=c.constraint_name AND k.constraint_schema=c.constraint_schema
                  AND k.table_name=c.table_name AND k.table_schema=c.table_schema
                 WHERE c.table_schema=$1 AND c.table_name=$2 AND c.constraint_type='PRIMARY KEY'
                 ORDER BY k.ordinal_position`,
                [schema, table],
            );
            if (
                !['bigint', 'integer', 'smallint'].includes(String(types.get('id'))) ||
                fields.some((field) => types.get(field) !== 'text') ||
                primaryKey.rows.length !== 1 ||
                primaryKey.rows[0].column_name !== 'id'
            ) {
                fail(
                    'Clinical table layout does not match the expected integer primary-key IDs and text columns. Apply schema migrations and verify the target database first.',
                );
            }
        }
        async function scan(write: boolean): Promise<Scan> {
            const summary = { values: 0, pending: 0 };
            for (const [table, fields] of Object.entries(clinicalFields)) {
                let cursor: string | null = null;
                while (true) {
                    checkInterrupted();
                    await client.query(write ? 'BEGIN' : 'BEGIN READ ONLY');
                    try {
                        await client.query("SET LOCAL lock_timeout = '5s'");
                        await client.query("SET LOCAL statement_timeout = '30s'");
                        const qualified = `${quote(schema!)}.${quote(table)}`;
                        const rows: QueryResult<Record<string, string | null>> = await client.query(
                            `SELECT id, ${fields.map(quote).join(', ')} FROM ${qualified} WHERE ($1::bigint IS NULL OR id > $1::bigint) ORDER BY id LIMIT $2${write ? ' FOR UPDATE' : ''}`,
                            [cursor, options.batchSize],
                        );
                        let batchChanged = 0;
                        for (const row of rows.rows) {
                            const values: unknown[] = [];
                            const updates: string[] = [];
                            for (const field of fields) {
                                const stored = row[field] as string | null;
                                if (stored === null) continue;
                                summary.values++;
                                const context = `${table}.${field}`;
                                let plaintext: string;
                                try {
                                    plaintext = cipher.decrypt(stored, context);
                                } catch {
                                    fail(
                                        'Preflight or batch authentication failed. Verify all key IDs/files and investigate corrupted envelopes. No plaintext fallback was used for encrypted values. Completed batches may be safely resumed.',
                                    );
                                }
                                const encrypted = stored.startsWith('mqenc:');
                                const pending = !encrypted || (options.rotate && stored.split(':')[2] !== cipher.keyId);
                                if (!pending) continue;
                                summary.pending++;
                                if (write) {
                                    values.push(cipher.encrypt(plaintext, context));
                                    updates.push(`${quote(field)} = $${values.length}`);
                                }
                            }
                            if (write && updates.length) {
                                batchChanged += values.length;
                                values.push(row.id);
                                await client.query(
                                    `UPDATE ${qualified} SET ${updates.join(', ')} WHERE id = $${values.length}`,
                                    values,
                                );
                            }
                            cursor = String(row.id);
                        }
                        await client.query('COMMIT');
                        changed += batchChanged;
                        if (write && batchChanged)
                            progress(`Committed clinical batch: ${batchChanged} values; ${changed} total.`);
                        if (rows.rows.length < options.batchSize) break;
                    } catch (error) {
                        await client.query('ROLLBACK');
                        throw error;
                    }
                }
            }
            return summary;
        }
        const before = await scan(false);
        progress(
            `Preflight complete: ${before.values} values authenticated or recognized as legacy; ${before.pending} require encryption.`,
        );
        if (!options.apply) return { values: before.values, changed: before.pending };
        await scan(true);
        const after = await scan(false);
        if (after.pending)
            fail(
                'Final verification found values still requiring encryption. Keep writers stopped and rerun with the same keys.',
            );
        progress(
            'Final verification passed: every scoped value is encrypted and authenticates with the configured keys.',
        );
        return { values: after.values, changed };
    } finally {
        await client.query('SELECT pg_advisory_unlock($1, $2)', lock.slice());
    }
}
