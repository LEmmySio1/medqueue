import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { decryptClinicalResult } from '../services/ClinicalEncryption.ts';

export type PreviousAllergies = { text: string; recordedAt: string };
const CANDIDATE_LIMIT = 10;

/**
 * Display-only carry-forward: the most recent non-blank allergy text recorded for the same patient at the same
 * facility on an earlier visit than the given appointment. The caller must already have authorized access to the
 * appointment; this function derives patient and facility from it and never copies the text into a new record.
 * Returns null when there is no earlier record.
 * @example previousAllergies(42)
 */
export async function previousAllergies(appointmentId: number): Promise<PreviousAllergies | null> {
    const result = await dbConnection.execute(sql`
        select v.alergies as allergies, coalesce(v.updated_at, v.created_at) as "recordedAt"
        from appointments current
        join appointments earlier on earlier.patient_user_id = current.patient_user_id
            and earlier.facility_id = current.facility_id and earlier.deleted_at is null and earlier.id <> current.id
            and (earlier.appointment_date, coalesce(earlier.appointment_time, time '00:00'), earlier.id)
                < (current.appointment_date, coalesce(current.appointment_time, time '00:00'), current.id)
        join appointment_patient_vitals v on v.appointment_id = earlier.id and v.alergies is not null
        where current.id = ${appointmentId} and current.deleted_at is null
        order by earlier.appointment_date desc, earlier.appointment_time desc nulls last, earlier.id desc
        limit ${CANDIDATE_LIMIT}`);
    // Blank values are encrypted too, so they can only be skipped after decryption.
    const rows = decryptClinicalResult(result).rows as { allergies: string; recordedAt: Date | string | null }[];
    const found = rows.find((row) => row.allergies.trim() !== '' && row.recordedAt);
    return found
        ? { text: found.allergies, recordedAt: new Date(found.recordedAt as Date | string).toISOString() }
        : null;
}
