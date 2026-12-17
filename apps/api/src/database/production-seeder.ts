import { AnnouncementTypesSeed } from './seeds/AnnouncementTypesSeed.ts';
import { CountriesSeed } from './seeds/CountriesSeed.ts';
import { FacilityTypesSeed } from './seeds/FacilityTypesSeed.ts';
import { PhilippinesSeed } from './seeds/PhilippinesSeed.ts';
import { RolesSeed } from './seeds/RolesSeed.ts';
import { RootAdminSeed } from './seeds/RootAdminSeed.ts';
import { RootTemplatesSeed } from './seeds/RootTemplatesSeed.ts';
import { SpecializationsSeed } from './seeds/SpecializationsSeed.ts';
import { TemplateDefinitionsSeed } from './seeds/TemplateDefinitionsSeed.ts';
import { SeedLogger } from '../lib/SeedLogger.ts';

const productionSeeds = [
    ['Roles', RolesSeed],
    ['Countries', CountriesSeed],
    ['Philippine directory', PhilippinesSeed],
    ['Facility types', FacilityTypesSeed],
    ['Announcement types', AnnouncementTypesSeed],
    ['Specializations', SpecializationsSeed],
    ['Template definitions', TemplateDefinitionsSeed],
    ['Root templates', RootTemplatesSeed],
    ['Root administrator', RootAdminSeed],
] as const;

/** Seeds only the required reference definitions and root administrator; it never creates synthetic operational data. */
async function seedProductionBaseline(): Promise<void> {
    for (const [name, seed] of productionSeeds) {
        SeedLogger.warning(name, 'starting');
        await seed();
        SeedLogger.success(name, 'completed');
    }
}

void seedProductionBaseline().catch((error: unknown) => {
    SeedLogger.failure('Production baseline', error instanceof Error ? error.message : 'seeding failed.');
    process.exitCode = 1;
});
