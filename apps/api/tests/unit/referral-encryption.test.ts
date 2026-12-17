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
import { clinicalCipher } from '../../src/app/services/ClinicalEncryption.ts';

const directory = mkdtempSync(join(tmpdir(), 'medqueue-referral-test-'));
const previousEnvironment = { ...process.env };
beforeAll(() => {
    const keyPath = join(directory, 'key.txt');
    writeFileSync(keyPath, randomBytes(32).toString('hex'));
    process.env.DATA_ENCRYPTION_KEY_FILE = keyPath;
    process.env.DATA_ENCRYPTION_KEY_ID = 'referral-test';
    process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES = '{}';
});
afterAll(() => {
    process.env = previousEnvironment;
    rmSync(directory, { recursive: true, force: true });
});

test('participant detail decodes encrypted snapshot and archived clinical fields', async () => {
    const cipher = clinicalCipher();
    state.query.mockImplementation(async (query: string) => {
        if (query.startsWith('select * from care_referrals'))
            return {
                rows: [
                    {
                        patient_user_id: 3,
                        snapshot: {
                            currentOutcome: {
                                diagnosis: cipher.encrypt('Fixture diagnosis', 'appointment_outcomes.diagnosis'),
                                prescription: 'Legacy prescription',
                            },
                            vitals: [
                                { alergies: cipher.encrypt('Fixture allergy', 'appointment_patient_vitals.alergies') },
                            ],
                            previousVitals: [
                                { alergies: cipher.encrypt('Previous allergy', 'appointment_patient_vitals.alergies') },
                            ],
                        },
                    },
                ],
            };
        if (query.startsWith('select author_doctor_id'))
            return {
                rows: [
                    {
                        outcome: {
                            diagnosis: cipher.encrypt('Archived diagnosis', 'appointment_outcomes.diagnosis'),
                            prescription: cipher.encrypt('Archived prescription', 'appointment_outcomes.prescription'),
                        },
                    },
                ],
            };
        return { rows: [] };
    });
    const detail = await ReferralModel.detail({ userId: 3, role: 'patient' }, 'fixture-referral');
    expect(detail.snapshot.currentOutcome).toEqual({
        diagnosis: 'Fixture diagnosis',
        prescription: 'Legacy prescription',
    });
    expect(detail.snapshot.vitals[0].alergies).toBe('Fixture allergy');
    expect(detail.snapshot.previousVitals[0].alergies).toBe('Previous allergy');
    expect(detail.archivedOutcomes[0].outcome).toEqual({
        diagnosis: 'Archived diagnosis',
        prescription: 'Archived prescription',
    });
});

test('participant detail fails closed for a damaged encrypted archive', async () => {
    state.query.mockImplementation(async (query: string) => {
        if (query.startsWith('select * from care_referrals')) return { rows: [{ patient_user_id: 3 }] };
        if (query.startsWith('select author_doctor_id')) return { rows: [{ outcome: { diagnosis: 'mqenc:damaged' } }] };
        return { rows: [] };
    });
    await expect(ReferralModel.detail({ userId: 3, role: 'patient' }, 'fixture-referral')).rejects.toThrow(
        'Clinical data could not be decrypted.',
    );
    expect(state.query).toHaveBeenLastCalledWith('rollback');
});

test('same-facility takeover preserves the encrypted archive and encrypts cleared working notes', async () => {
    state.query.mockClear();
    const cipher = clinicalCipher();
    const outcome = {
        diagnosis: cipher.encrypt('Outgoing diagnosis', 'appointment_outcomes.diagnosis'),
        prescription: cipher.encrypt('Outgoing prescription', 'appointment_outcomes.prescription'),
    };
    state.query.mockImplementation(async (input: string | { text: string }, values: unknown[] = []) => {
        const query = typeof input === 'string' ? input : input.text;
        if (query.startsWith('select * from care_referrals'))
            return {
                rows: [
                    {
                        patient_user_id: 3,
                        sender_doctor_id: 1,
                        receiver_doctor_id: 2,
                        facility_id: 1,
                        destination_facility_id: 1,
                        appointment_id: 1,
                        status: 'pending',
                        doctor_accepted_at: new Date(),
                    },
                ],
            };
        if (query.startsWith('select * from appointments'))
            return {
                rows: [
                    {
                        id: 1,
                        patient_user_id: 3,
                        facility_id: 1,
                        appointed_doctor_id: 1,
                        attended_doctor_id: 1,
                        status: 'ongoing',
                        appointment_date: '2099-01-01',
                        appointment_time: '09:00',
                        duration_minutes: 30,
                    },
                ],
            };
        if (query.startsWith('select user_id from doctors')) return { rows: [{ user_id: values[0] }] };
        if (query.startsWith('select d.id from doctors')) return { rows: [{ id: values[0] }] };
        if (query.startsWith('select * from appointment_outcomes')) return { rows: [outcome] };
        return { rows: [] };
    });
    expect(await ReferralModel.respond({ userId: 3, role: 'patient' }, 'fixture-referral', 'accept')).toEqual({
        transferred: true,
    });
    const archive = state.query.mock.calls.find(
        ([query]) => typeof query === 'string' && query.startsWith('insert into care_referral_outcomes'),
    )!;
    expect(JSON.parse(archive[1][2])).toEqual(outcome);
    const reset = state.query.mock.calls.find(
        ([query]) => typeof query === 'string' && query.startsWith('update appointment_outcomes'),
    )!;
    expect(reset[1][1]).toMatch(/^mqenc:/);
    expect(reset[1][2]).toMatch(/^mqenc:/);
    expect(cipher.decrypt(reset[1][1], 'appointment_outcomes.diagnosis')).toBe('');
    expect(cipher.decrypt(reset[1][2], 'appointment_outcomes.prescription')).toBe('');
});
