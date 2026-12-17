import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const state = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/database/database.ts', () => ({
    pgPool: { connect: async () => ({ query: state.query, release() {} }) },
}));
import ReferralModel from '../../src/app/models/ReferralModel.ts';
import { clinicalCipher, clinicalFields, decryptClinicalResult } from '../../src/app/services/ClinicalEncryption.ts';

const directory = mkdtempSync(join(tmpdir(), 'medqueue-clinical-fields-'));
const previousEnvironment = { ...process.env };
beforeAll(() => {
    const keyPath = join(directory, 'key.txt');
    writeFileSync(keyPath, randomBytes(32).toString('hex'));
    process.env.DATA_ENCRYPTION_KEY_FILE = keyPath;
    process.env.DATA_ENCRYPTION_KEY_ID = 'clinical-fields-test';
    process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = '{}';
});
afterAll(() => {
    process.env = previousEnvironment;
    rmSync(directory, { recursive: true, force: true });
});

test('DB-01: consultation_timing_reason is a registered clinical field and decrypts under both spellings', () => {
    expect(clinicalFields.appointments).toContain('consultation_timing_reason');
    const cipher = clinicalCipher();
    const stored = cipher.encrypt('Fixture timing reason', 'appointments.consultation_timing_reason');
    const result = decryptClinicalResult({
        rows: [{ consultationTimingReason: stored, consultation_timing_reason: stored }],
    });
    expect(result.rows[0]).toEqual({
        consultationTimingReason: 'Fixture timing reason',
        consultation_timing_reason: 'Fixture timing reason',
    });
});

test('DB-02: referral detail returns medications, symptoms and history summary decrypted, never as ciphertext', async () => {
    const cipher = clinicalCipher();
    state.query.mockImplementation(async (query: string) => {
        if (query.startsWith('select * from care_referrals'))
            return {
                rows: [
                    {
                        patient_user_id: 3,
                        appointment_id: 1,
                        medications: cipher.encrypt('Fixture medication', 'care_referrals.medications'),
                        symptoms: cipher.encrypt('Fixture symptom', 'care_referrals.symptoms'),
                        history_summary: cipher.encrypt('Fixture history', 'care_referrals.history_summary'),
                    },
                ],
            };
        return { rows: [] };
    });
    const detail = await ReferralModel.detail({ userId: 3, role: 'patient' }, 'fixture-referral');
    expect(detail.medications).toBe('Fixture medication');
    expect(detail.symptoms).toBe('Fixture symptom');
    expect(detail.history_summary).toBe('Fixture history');
    expect(JSON.stringify(detail)).not.toContain('mqenc:');
});

test('DB-02: legacy plaintext referral rows stay readable (not backfilled, NEEDS-DECISION)', async () => {
    state.query.mockImplementation(async (query: string) => {
        if (query.startsWith('select * from care_referrals'))
            return { rows: [{ patient_user_id: 3, appointment_id: 1, medications: 'Legacy medication' }] };
        return { rows: [] };
    });
    const detail = await ReferralModel.detail({ userId: 3, role: 'patient' }, 'fixture-referral');
    expect(detail.medications).toBe('Legacy medication');
});

test('DB-02: a referral read with a ciphertext bound to another column fails closed', () => {
    const cipher = clinicalCipher();
    const wrongContext = cipher.encrypt('Fixture medication', 'care_referrals.symptoms');
    expect(() => decryptClinicalResult({ rows: [{ medications: wrongContext }] })).toThrow(
        'Clinical data could not be decrypted.',
    );
});
