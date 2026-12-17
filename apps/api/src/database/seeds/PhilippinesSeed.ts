import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dbConnection } from '../database.ts';
import { phBarangays, phMunicipalities, phProvinces, phRegions } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

interface RegionRecord {
    region_id: number;
    region_name: string;
    region_description: string;
    region_abbr: string | null;
}

interface ProvinceRecord {
    province_id: number;
    region_id: number;
    province_name: string;
}

interface MunicipalityRecord {
    municipality_id: number;
    province_id: number;
    municipality_name: string;
}

interface BarangayRecord {
    barangay_id: number;
    municipality_id: number;
    barangay_name: string;
}

const batchSize = 1_000;

async function readSeedData<T>(fileName: string): Promise<T[]> {
    const sourcePath = fileURLToPath(new URL(`./json/${fileName}`, import.meta.url));
    return JSON.parse(await readFile(sourcePath, 'utf8')) as T[];
}

function batches<T>(records: T[]): T[][] {
    const result: T[][] = [];
    for (let index = 0; index < records.length; index += batchSize) {
        result.push(records.slice(index, index + batchSize));
    }
    return result;
}

function assertRelationships(
    regions: RegionRecord[],
    provinces: ProvinceRecord[],
    municipalities: MunicipalityRecord[],
    barangays: BarangayRecord[],
): void {
    const regionIds = new Set(regions.map(({ region_id: id }) => id));
    const provinceIds = new Set(provinces.map(({ province_id: id }) => id));
    const municipalityIds = new Set(municipalities.map(({ municipality_id: id }) => id));

    if (provinces.some(({ region_id: regionId }) => !regionIds.has(regionId))) {
        throw new Error('Province seed data references a missing region.');
    }
    if (municipalities.some(({ province_id: provinceId }) => !provinceIds.has(provinceId))) {
        throw new Error('Municipality seed data references a missing province.');
    }
    if (barangays.some(({ municipality_id: municipalityId }) => !municipalityIds.has(municipalityId))) {
        throw new Error('Barangay seed data references a missing municipality.');
    }
}

/**
 * Inserts the bundled Philippine administrative directory in foreign-key dependency order.
 *
 * @remarks Related tables: `ph_regions`, `ph_provinces`, `ph_municipalities`, and `ph_barangays`.
 * Data is validated in memory, inserted in batches inside one transaction, and existing primary keys are preserved.
 * @returns {Promise<number>} The total number of Philippine directory rows submitted for insertion.
 * @example
 * await PhilippinesSeed();
 */
export async function PhilippinesSeed(): Promise<number> {
    const [regions, provinces, municipalities, barangays] = await Promise.all([
        readSeedData<RegionRecord>('ph_region.json'),
        readSeedData<ProvinceRecord>('ph_province.json'),
        readSeedData<MunicipalityRecord>('ph_municipality.json'),
        readSeedData<BarangayRecord>('ph_barangay.json'),
    ]);
    assertRelationships(regions, provinces, municipalities, barangays);

    await dbConnection.transaction(async (tx) => {
        for (const batch of batches(regions)) {
            await tx
                .insert(phRegions)
                .values(
                    batch.map(({ region_id, region_name, region_description, region_abbr }) => ({
                        regionId: region_id,
                        regionName: region_name,
                        regionDescription: region_description,
                        regionAbbr: region_abbr,
                    })),
                )
                .onConflictDoNothing({ target: phRegions.regionId });
        }
        for (const batch of batches(provinces)) {
            await tx
                .insert(phProvinces)
                .values(
                    batch.map(({ province_id, region_id, province_name }) => ({
                        provinceId: province_id,
                        regionId: region_id,
                        provinceName: province_name,
                    })),
                )
                .onConflictDoNothing({ target: phProvinces.provinceId });
        }
        for (const batch of batches(municipalities)) {
            await tx
                .insert(phMunicipalities)
                .values(
                    batch.map(({ municipality_id, province_id, municipality_name }) => ({
                        municipalityId: municipality_id,
                        provinceId: province_id,
                        municipalityName: municipality_name,
                    })),
                )
                .onConflictDoNothing({ target: phMunicipalities.municipalityId });
        }
        for (const batch of batches(barangays)) {
            await tx
                .insert(phBarangays)
                .values(
                    batch.map(({ barangay_id, municipality_id, barangay_name }) => ({
                        barangayId: barangay_id,
                        municipalityId: municipality_id,
                        barangayName: barangay_name,
                    })),
                )
                .onConflictDoNothing({ target: phBarangays.barangayId });
        }
    });

    const recordCount = regions.length + provinces.length + municipalities.length + barangays.length;
    SeedLogger.success('Philippine directory', `processed ${recordCount} records; existing IDs skipped.`);
    return recordCount;
}
