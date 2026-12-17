import { inArray } from 'drizzle-orm';
import { dbConnection } from '../database.ts';
import { specializations } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

const specializationList = [
    ['Allergy and Immunology', 'Diagnoses and treats allergies and immune-system disorders.'],
    ['Anesthesiology', 'Provides anesthesia and perioperative care.'],
    ['Cardiology', 'Diagnoses and treats heart and blood-vessel conditions.'],
    ['Dermatology', 'Diagnoses and treats skin, hair, and nail conditions.'],
    ['Emergency Medicine', 'Provides immediate care for acute illness and injury.'],
    ['Endocrinology', 'Diagnoses and treats hormone and metabolic conditions.'],
    ['Family Medicine', 'Provides comprehensive primary care for all ages.'],
    ['Gastroenterology', 'Diagnoses and treats digestive-system conditions.'],
    ['General Surgery', 'Provides surgical care for common conditions.'],
    ['Internal Medicine', 'Provides adult primary and complex medical care.'],
    ['Neurology', 'Diagnoses and treats nervous-system conditions.'],
    ['Obstetrics and Gynecology', 'Provides reproductive, pregnancy, and gynecologic care.'],
    ['Oncology', 'Diagnoses and treats cancer.'],
    ['Ophthalmology', 'Provides medical and surgical eye care.'],
    ['Orthopedics', 'Diagnoses and treats musculoskeletal conditions.'],
    ['Pediatrics', 'Provides medical care for infants, children, and adolescents.'],
    ['Psychiatry', 'Diagnoses and treats mental-health conditions.'],
    ['Pulmonology', 'Diagnoses and treats respiratory conditions.'],
    ['Radiology', 'Interprets medical imaging and provides image-guided care.'],
] as const;

/**
 * Adds the common medical-specialization directory when names are not already present.
 *
 * @remarks Related database table: `specializations`. Existing names are preserved.
 * @returns {Promise<number>} The number of specialization rows added during this run.
 * @example
 * await SpecializationsSeed();
 */
export async function SpecializationsSeed(): Promise<number> {
    const names = specializationList.map(([name]) => name);
    const existing = await dbConnection
        .select({ name: specializations.name })
        .from(specializations)
        .where(inArray(specializations.name, names));
    const existingNames = new Set(existing.map(({ name }) => name));
    const missing = specializationList
        .filter(([name]) => !existingNames.has(name))
        .map(([name, description]) => ({ name, description, isActive: true }));

    if (missing.length === 0) {
        SeedLogger.warning('Specializations', 'all common records already exist; skipping.');
        return 0;
    }

    await dbConnection.insert(specializations).values(missing);
    SeedLogger.success('Specializations', `created ${missing.length} common doctor specializations.`);

    return missing.length;
}
