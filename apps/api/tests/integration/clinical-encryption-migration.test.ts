import 'dotenv/config';
import { rejects } from 'node:assert/strict';
import { assert, test } from 'vitest';
import { Pool } from 'pg';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clinicalFields, createClinicalCipher } from '../../src/app/services/ClinicalEncryption.ts';

test(
    'backfill dry runs, encrypts multiple batches, resumes, and rotates in an isolated synthetic schema',
    {
        skip: process.env.MEDQUEUE_DB_TESTS !== '1',
        timeout: 30_000,
    },
    async () => {
        assert.notEqual(process.env.NODE_ENV, 'production');
        const schema = `crypto_test_${randomBytes(8).toString('hex')}`;
        const directory = mkdtempSync(join(tmpdir(), 'medqueue-migration-'));
        const keyFile = join(directory, 'crypto.txt');
        const key = randomBytes(32);
        writeFileSync(keyFile, key.toString('hex'), { mode: 0o600 });
        const pool = new Pool({ connectionString: process.env.DATABASE_URL });
        const url = new URL(process.env.DATABASE_URL!);
        url.searchParams.set('options', `-c search_path=${schema}`);
        const environment = {
            ...process.env,
            DATABASE_URL: url.toString(),
            DATA_ENCRYPTION_KEY_FILE: keyFile,
            DATA_ENCRYPTION_KEY_ID: 'fixture-v1',
            DATA_ENCRYPTION_PREVIOUS_KEY_FILES: '{}',
        };
        const run = (...args: string[]) =>
            spawnSync(
                process.execPath,
                [
                    '--experimental-strip-types',
                    fileURLToPath(new URL('../../src/database/encrypt-clinical-data.ts', import.meta.url)),
                    ...args,
                    ...(args.includes('--apply') ? ['--maintenance-confirmed', '--backup-confirmed'] : []),
                ],
                { cwd: fileURLToPath(new URL('../../', import.meta.url)), env: environment, encoding: 'utf8' },
            );
        try {
            await pool.query(`CREATE SCHEMA "${schema}"`);
            for (const [table, fields] of Object.entries(clinicalFields)) {
                await pool.query(
                    `CREATE TABLE "${schema}"."${table}" (id bigint primary key, ${fields.map((field) => `"${field}" text`).join(', ')})`,
                );
                await pool.query(
                    `INSERT INTO "${schema}"."${table}" (id, "${fields[0]}") SELECT id, 'Synthetic note' FROM generate_series(1,101) id`,
                );
            }
            const dryRun = run();
            assert.equal(dryRun.status, 0, dryRun.stderr);
            assert.match(dryRun.stdout, /303 would be encrypted/);
            const applied = run('--apply');
            assert.equal(applied.status, 0, applied.stderr);
            assert.match(applied.stdout, /303 encrypted/);
            const stored = await pool.query(`SELECT patient_complaints FROM "${schema}".appointments WHERE id=1`);
            assert.equal(
                createClinicalCipher(key, 'fixture-v1').decrypt(
                    stored.rows[0].patient_complaints,
                    'appointments.patient_complaints',
                ),
                'Synthetic note',
            );
            assert.match(run('--apply').stdout, /0 encrypted/);
            const holder = await pool.connect();
            try {
                await holder.query('SELECT pg_advisory_lock(731502, 136)');
                const blocked = run('--apply');
                assert.equal(blocked.status, 1);
                assert.match(blocked.stderr, /Another clinical encryption backfill/);
            } finally {
                await holder.query('SELECT pg_advisory_unlock(731502, 136)');
                holder.release();
            }
            const nextFile = join(directory, 'next.txt');
            const nextKey = randomBytes(32);
            writeFileSync(nextFile, nextKey.toString('hex'), { mode: 0o600 });
            environment.DATA_ENCRYPTION_KEY_FILE = nextFile;
            environment.DATA_ENCRYPTION_KEY_ID = 'fixture-v2';
            environment.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = JSON.stringify({ 'fixture-v1': keyFile });
            const rotated = run('--apply', '--rotate');
            assert.equal(rotated.status, 0, rotated.stderr);
            assert.match(rotated.stdout, /303 encrypted/);
            const updated = await pool.query(`SELECT patient_complaints FROM "${schema}".appointments WHERE id=1`);
            assert.equal(
                createClinicalCipher(nextKey, 'fixture-v2').decrypt(
                    updated.rows[0].patient_complaints,
                    'appointments.patient_complaints',
                ),
                'Synthetic note',
            );
            assert.match(run('--apply', '--rotate').stdout, /0 encrypted/);
            // A corrupt value in the last table must prevent writes even to earlier legacy rows.
            await pool.query(
                `INSERT INTO "${schema}".appointments (id,patient_complaints) VALUES (-1,'Legacy negative ID'), (0,'')`,
            );
            await pool.query(`UPDATE "${schema}".appointment_patient_vitals SET alergies='mqenc:invalid' WHERE id=101`);
            assert.equal(run('--apply').status, 1);
            const unchanged = await pool.query(`SELECT patient_complaints FROM "${schema}".appointments WHERE id=-1`);
            assert.equal(unchanged.rows[0].patient_complaints, 'Legacy negative ID');
            await pool.query(`UPDATE "${schema}".appointment_patient_vitals SET alergies=NULL WHERE id=101`);
            // Stop after one committed batch and prove that a rerun resumes without re-encryption.
            const { backfillClinicalData } = await import('../../src/database/clinical-backfill.ts');
            const isolatedPool = new Pool({ connectionString: url.toString() });
            const isolatedClient = await isolatedPool.connect();
            try {
                const abort = new AbortController();
                await rejects(
                    backfillClinicalData(
                        isolatedClient,
                        createClinicalCipher(nextKey, 'fixture-v2', { 'fixture-v1': key }),
                        { apply: true, rotate: false, batchSize: 1, signal: abort.signal },
                        (message) => {
                            if (message.startsWith('Committed')) abort.abort();
                        },
                    ),
                    /interrupted between batches/,
                );
            } finally {
                isolatedClient.release();
                await isolatedPool.end();
            }
            const resumed = run('--apply');
            assert.equal(resumed.status, 0, resumed.stderr);
            assert.match(resumed.stdout, /1 encrypted/);
            assert.match(resumed.stdout, /Final verification passed/);
            assert.match(run().stdout, /0 would be encrypted/);
            await pool.query(`ALTER TABLE "${schema}".appointments DROP CONSTRAINT appointments_pkey`);
            const invalidLayout = run('--apply');
            assert.equal(invalidLayout.status, 1);
            assert.match(invalidLayout.stderr, /integer primary-key IDs/);
        } finally {
            await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
            await pool.end();
            rmSync(directory, { recursive: true });
        }
    },
);
