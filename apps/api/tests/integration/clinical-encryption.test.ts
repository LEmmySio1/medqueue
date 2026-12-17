import { assert, test } from 'vitest';
import { sql } from 'drizzle-orm';
import { pgTable, integer } from 'drizzle-orm/pg-core';
import { clinicalText } from '../../src/database/clinicalColumn.ts';
import { decryptClinicalResult } from '../../src/app/services/ClinicalEncryption.ts';

test(
    'ORM writes encrypt storage and authorized read paths decode SQL and JSON results',
    {
        skip: process.env.MEDQUEUE_DB_TESTS !== '1',
    },
    async () => {
        assert.notEqual(process.env.NODE_ENV, 'production');
        const { dbConnection, pgPool } = await import('../../src/database/database.ts');
        const probe = pgTable('clinical_encryption_probe', {
            id: integer().primaryKey(),
            notes: clinicalText('notes', 'appointments.notes'),
            complaint: clinicalText('patient_complaints', 'appointments.patient_complaints'),
        });
        try {
            await dbConnection.transaction(async (tx) => {
                await tx.execute(
                    sql`create temporary table clinical_encryption_probe (id integer primary key, notes text, patient_complaints text) on commit drop`,
                );
                const [created] = await tx
                    .insert(probe)
                    .values({ id: 1, notes: 'Synthetic clinical note', complaint: 'Synthetic complaint' })
                    .returning();
                assert.equal(created.notes, 'Synthetic clinical note');
                const stored = await tx.execute(sql`select notes from clinical_encryption_probe where id=1`);
                assert.match(String(stored.rows[0].notes), /^mqenc:1:/);
                assert.ok(!String(stored.rows[0].notes).includes('Synthetic'));
                assert.equal(decryptClinicalResult(stored).rows[0].notes, 'Synthetic clinical note');
                const sensitive = await tx.execute(
                    sql`select patient_complaints as complaint from clinical_encryption_probe`,
                );
                assert.equal(decryptClinicalResult(sensitive).rows[0].complaint, 'Synthetic complaint');
                const nested = await tx.execute(
                    sql`select json_build_object('recentAppointments', json_build_array(json_build_object('notes', notes))) as detail from clinical_encryption_probe`,
                );
                const decoded = decryptClinicalResult(nested).rows[0].detail as {
                    recentAppointments: { notes: string }[];
                };
                assert.equal(decoded.recentAppointments[0].notes, 'Synthetic clinical note');
                await tx.update(probe).set({ notes: 'Updated note' });
                assert.equal((await tx.select().from(probe))[0].notes, 'Updated note');
                await tx.execute(sql`update clinical_encryption_probe set notes='Legacy note'`);
                assert.equal((await tx.select().from(probe))[0].notes, 'Legacy note');
                await tx.update(probe).set({ notes: null });
                assert.equal((await tx.select().from(probe))[0].notes, null);
            });
        } finally {
            await pgPool.end();
        }
    },
);
