import 'dotenv/config';
import { Pool } from 'pg';
import { clinicalCipher, clinicalFields, encryptClinical } from '../app/services/ClinicalEncryption.ts';

/**
 * Local-only audit for clinical values that the configured keys cannot decrypt.
 *
 * Read-only by default: prints table, column, and row IDs only (never ciphertext or patient values).
 * `--clear-unreadable --local-data-confirmed` replaces those values in a disposable local database:
 * nullable columns become NULL, and required outcome columns receive an encrypted "unavailable" note.
 * It refuses to write in production or against a non-local database host.
 */
const fields: Record<string, readonly string[]> = {
    ...clinicalFields,
    appointments: [...clinicalFields.appointments, 'consultation_timing_reason'],
};
const requiredColumns = new Set(['appointment_outcomes.diagnosis', 'appointment_outcomes.prescription']);
const unavailableNote = 'Unavailable: this text was encrypted with a key that is no longer configured.';

const args = process.argv.slice(2);
const clear = args.includes('--clear-unreadable');
const databaseUrl = process.env.DATABASE_URL ?? '';
let pool: Pool | undefined;

try {
    if (!databaseUrl) throw new Error('Set DATABASE_URL before running the clinical key audit.');
    if (clear) {
        const host = new URL(databaseUrl).hostname;
        if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '::1'].includes(host)) {
            throw new Error('Clearing unreadable values is limited to a local, non-production database.');
        }
        if (!args.includes('--local-data-confirmed')) {
            throw new Error(
                'Add --local-data-confirmed to confirm this is disposable local data. Values cannot be restored.',
            );
        }
    }
    const cipher = clinicalCipher();
    pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 10_000 });
    const client = await pool.connect();
    let unreadableTotal = 0;
    try {
        await client.query(clear ? 'BEGIN' : 'BEGIN READ ONLY');
        for (const [table, columns] of Object.entries(fields)) {
            for (const column of columns) {
                const context = `${table}.${column}`;
                const rows = await client.query<{ id: string; value: string }>(
                    `SELECT id, "${column}" AS value FROM "${table}" WHERE "${column}" LIKE 'mqenc:%' ORDER BY id`,
                );
                const unreadable = rows.rows.filter((row) => {
                    try {
                        cipher.decrypt(row.value, context);
                        return false;
                    } catch {
                        return true;
                    }
                });
                if (!unreadable.length) continue;
                unreadableTotal += unreadable.length;
                console.info(
                    `${context}: ${unreadable.length} unreadable (ids ${unreadable.map((row) => row.id).join(', ')})`,
                );
                if (clear) {
                    const replacement = requiredColumns.has(context) ? encryptClinical(unavailableNote, context) : null;
                    await client.query(`UPDATE "${table}" SET "${column}" = $1 WHERE id = ANY($2::bigint[])`, [
                        replacement,
                        unreadable.map((row) => row.id),
                    ]);
                }
            }
        }
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
    console.info(
        unreadableTotal === 0
            ? 'Every encrypted clinical value authenticates with the configured keys.'
            : clear
              ? `Cleared ${unreadableTotal} unreadable values.`
              : `${unreadableTotal} values cannot be decrypted. Restore the original key file, or clear them locally with --clear-unreadable --local-data-confirmed.`,
    );
} catch (error) {
    // Never print driver errors, SQL parameters, keys, ciphertext, or patient values.
    console.error(
        error instanceof Error && /^(Set |Clearing |Add )/.test(error.message)
            ? error.message
            : 'Clinical key audit failed. Check database access and key configuration.',
    );
    process.exitCode = 1;
} finally {
    await pool?.end();
}
