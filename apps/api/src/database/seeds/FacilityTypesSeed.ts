import { inArray } from 'drizzle-orm';
import { dbConnection } from '../database.ts';
import { facilityTypes } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

export const standardFacilityTypes = [
    { name: 'Clinic', description: 'Provides outpatient primary, preventive, and routine care.' },
    { name: 'Hospital', description: 'Provides inpatient, emergency, surgical, and specialist care.' },
    {
        name: 'Hospice Home',
        description: 'Provides comfort-focused palliative care for people with life-limiting illnesses.',
    },
    { name: 'Nursing home', description: 'Provides residential nursing, medical, and daily-living support.' },
    { name: 'Birth Center', description: 'Provides midwife-led care and support for planned low-risk births.' },
    {
        name: 'Rehabilitation Center',
        description: 'Provides therapy and recovery services that restore functional independence.',
    },
] as const;

export const standardFacilityTypeNames = standardFacilityTypes.map(({ name }) => name);

/**
 * Adds the standard facility-type directory without replacing existing entries.
 *
 * @remarks Related database table: `facility_types`. Existing names are preserved so the seed is safe to rerun.
 * @returns {Promise<number>} The number of facility-type rows added during this run.
 * @example
 * await FacilityTypesSeed();
 */
export async function FacilityTypesSeed(): Promise<number> {
    const existing = await dbConnection
        .select({ name: facilityTypes.name })
        .from(facilityTypes)
        .where(inArray(facilityTypes.name, standardFacilityTypeNames));
    const existingNames = new Set(existing.flatMap(({ name }) => (name ? [name] : [])));
    const missing = standardFacilityTypes.filter(({ name }) => !existingNames.has(name));

    if (missing.length === 0) {
        SeedLogger.warning('Facility types', 'all standard records already exist; skipping.');
        return 0;
    }

    await dbConnection.insert(facilityTypes).values(missing);
    SeedLogger.success('Facility types', `created ${missing.length} standard facility types.`);

    return missing.length;
}
