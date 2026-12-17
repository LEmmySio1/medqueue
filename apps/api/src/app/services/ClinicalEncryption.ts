import 'dotenv/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';

const prefix = 'mqenc:';
export const clinicalFields = {
    appointments: ['patient_complaints', 'notes', 'cancel_reason', 'reschedule_reason', 'consultation_timing_reason'],
    appointment_outcomes: ['diagnosis', 'prescription'],
    appointment_patient_vitals: ['alergies'],
} as const;

/** File paths are resolved from the API process working directory, including in deployments. */
export function loadClinicalKey(path = process.env.DATA_ENCRYPTION_KEY_FILE): Buffer {
    if (!path?.trim()) throw new Error('DATA_ENCRYPTION_KEY_FILE is required.');
    let encoded: string;
    try {
        encoded = readFileSync(isAbsolute(path) ? path : resolve(path), 'utf8').trim();
    } catch {
        throw new Error('The clinical encryption key file cannot be read.');
    }
    if (!/^[a-fA-F0-9]{64}$/.test(encoded)) {
        throw new Error('The clinical encryption key must contain exactly 64 hexadecimal characters.');
    }
    return Buffer.from(encoded, 'hex');
}

/** An authenticated, versioned envelope; the column context prevents cross-column substitution. */
export function createClinicalCipher(key: Buffer, keyId: string, previousKeys: Record<string, Buffer> = {}) {
    if (key.length !== 32 || !/^[a-zA-Z0-9_-]{1,64}$/.test(keyId)) {
        throw new Error('Invalid clinical encryption key or key ID.');
    }
    const secret = Buffer.from(key);
    const keys = new Map<string, Buffer>();
    for (const [id, previous] of Object.entries(previousKeys)) {
        if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id) || previous.length !== 32 || id === keyId) {
            throw new Error('Invalid previous clinical encryption key configuration.');
        }
        keys.set(id, Buffer.from(previous));
    }
    keys.set(keyId, secret);
    function encrypt(value: string, context: string): string {
        const nonce = randomBytes(12);
        const header = `${prefix}1:${keyId}`;
        const cipher = createCipheriv('aes-256-gcm', secret, nonce);
        cipher.setAAD(Buffer.from(`${header}:${context}`));
        const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
        return `${header}:${nonce.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${ciphertext.toString('hex')}`;
    }
    function decrypt(value: string, context: string): string {
        if (!value.startsWith(prefix)) return value; // Legacy rows remain readable until backfilled.
        try {
            const parts = value.split(':');
            if (
                parts.length !== 6 ||
                parts[1] !== '1' ||
                !keys.has(parts[2]) ||
                !/^[a-f0-9]{24}$/.test(parts[3]) ||
                !/^[a-f0-9]{32}$/.test(parts[4]) ||
                !/^(?:[a-f0-9]{2})*$/.test(parts[5])
            ) {
                throw new Error();
            }
            const decipher = createDecipheriv('aes-256-gcm', keys.get(parts[2])!, Buffer.from(parts[3], 'hex'));
            decipher.setAAD(Buffer.from(`${prefix}1:${parts[2]}:${context}`));
            decipher.setAuthTag(Buffer.from(parts[4], 'hex'));
            return Buffer.concat([decipher.update(Buffer.from(parts[5], 'hex')), decipher.final()]).toString('utf8');
        } catch {
            const error = new Error('Clinical data could not be decrypted.');
            error.name = 'ClinicalDecryptionError';
            throw error;
        }
    }
    return { encrypt, decrypt, keyId };
}

let cachedCipher: ReturnType<typeof createClinicalCipher> | undefined;
export function clinicalCipher() {
    if (cachedCipher) return cachedCipher;
    let previous: unknown;
    try {
        previous = JSON.parse(process.env.DATA_ENCRYPTION_PREVIOUS_KEY_FILES || '{}');
    } catch {
        throw new Error('DATA_ENCRYPTION_PREVIOUS_KEY_FILES must be a JSON object of key IDs and file paths.');
    }
    if (
        !previous ||
        typeof previous !== 'object' ||
        Array.isArray(previous) ||
        Object.values(previous).some((path) => typeof path !== 'string')
    ) {
        throw new Error('DATA_ENCRYPTION_PREVIOUS_KEY_FILES must be a JSON object of key IDs and file paths.');
    }
    const previousKeys = Object.fromEntries(
        Object.entries(previous).map(([id, path]) => [id, loadClinicalKey(path as string)]),
    );
    return (cachedCipher = createClinicalCipher(
        loadClinicalKey(),
        process.env.DATA_ENCRYPTION_KEY_ID || 'local-v1',
        previousKeys,
    ));
}

export function encryptClinical(value: string | null, context: string): string | null {
    return value === null ? null : clinicalCipher().encrypt(value, context);
}

const readContexts: Record<string, string> = {
    complaint: 'appointments.patient_complaints',
    patientComplaints: 'appointments.patient_complaints',
    patient_complaints: 'appointments.patient_complaints',
    notes: 'appointments.notes',
    note: 'appointment_relocations.note',
    cancelReason: 'appointments.cancel_reason',
    consultationTimingReason: 'appointments.consultation_timing_reason',
    consultation_timing_reason: 'appointments.consultation_timing_reason',
    medications: 'care_referrals.medications',
    symptoms: 'care_referrals.symptoms',
    historySummary: 'care_referrals.history_summary',
    history_summary: 'care_referrals.history_summary',
    cancel_reason: 'appointments.cancel_reason',
    rescheduleReason: 'appointments.reschedule_reason',
    reschedule_reason: 'appointments.reschedule_reason',
    diagnosis: 'appointment_outcomes.diagnosis',
    prescription: 'appointment_outcomes.prescription',
    allergies: 'appointment_patient_vitals.alergies',
    alergies: 'appointment_patient_vitals.alergies',
};

/** Decode raw SQL results, including clinical fields inside JSON report aggregates. */
export function decryptClinicalResult<T extends { rows: unknown[] }>(result: T): T {
    function visit(value: unknown): void {
        if (Array.isArray(value)) {
            value.forEach(visit);
            return;
        }
        if (!value || typeof value !== 'object' || value instanceof Date) return;
        for (const [name, field] of Object.entries(value)) {
            const context = readContexts[name];
            if (context && typeof field === 'string') {
                (value as Record<string, unknown>)[name] = clinicalCipher().decrypt(field, context);
            } else visit(field);
        }
    }
    visit(result.rows);
    return result;
}
