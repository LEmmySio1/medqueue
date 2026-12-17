import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dbConnection } from '../database.ts';
import type { CountryEntity } from '../entities.ts';
import { countries } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

interface CountrySeedRecord {
    id: string;
    num_code: string;
    alpha_2_code: string;
    alpha_3_code: string;
    country_name: string;
    nationality: string;
}

/**
 * Inserts countries from the bundled country directory without changing existing rows.
 *
 * @remarks Related database table: `countries`. Existing primary keys are skipped so the seed is safe to rerun.
 * @returns {Promise<number>} The number of country records submitted for insertion.
 * @example
 * await CountriesSeed();
 */
export async function CountriesSeed(): Promise<number> {
    const sourcePath = fileURLToPath(new URL('./json/countries.json', import.meta.url));
    const source = await readFile(sourcePath, 'utf8');
    const records = JSON.parse(source) as CountrySeedRecord[];
    const countryList: CountryEntity[] = records.map((record) => ({
        id: Number(record.id),
        numCode: Number(record.num_code),
        alpha2Code: record.alpha_2_code,
        alpha3Code: record.alpha_3_code,
        countryName: record.country_name,
        nationality: record.nationality,
    }));

    await dbConnection.insert(countries).values(countryList).onConflictDoNothing({ target: countries.id });
    SeedLogger.success('Countries', `processed ${countryList.length} records; existing IDs skipped.`);

    return countryList.length;
}
