import 'dotenv/config';
import { Pool } from 'pg';
import { clinicalCipher } from '../app/services/ClinicalEncryption.ts';
import { backfillClinicalData, parseBackfillArguments } from './clinical-backfill.ts';

const abort = new AbortController();
const stop = () => abort.abort();
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
let pool: Pool | undefined;

try {
    const options = parseBackfillArguments(process.argv.slice(2));
    if (!process.env.DATABASE_URL) throw new Error('Database configuration missing.');
    const cipher = clinicalCipher();
    pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000, max: 1 });
    const client = await pool.connect();
    try {
        const report = await backfillClinicalData(client, cipher, { ...options, signal: abort.signal }, (message) =>
            console.info(message),
        );
        console.info(
            `${options.apply ? 'Applied' : 'Dry run'}: examined ${report.values} values; ${report.changed} ${options.apply ? 'encrypted' : 'would be encrypted'}.`,
        );
    } finally {
        client.release();
    }
} catch (error) {
    // Do not print driver errors, SQL parameters, keys, ciphertext, or patient values.
    console.error(
        error instanceof Error && error.name === 'ClinicalBackfillError'
            ? error.message
            : 'Clinical encryption migration failed. Check database access and key configuration. Completed batches may be safely resumed.',
    );
    process.exitCode = 1;
} finally {
    await pool?.end();
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
}
