import { RootAdminSeed } from './seeds/RootAdminSeed.ts';
import { AnnouncementTypesSeed } from './seeds/AnnouncementTypesSeed.ts';
import { AnnouncementSeed } from './seeds/AnnouncementSeed.ts';
import { AppointmentSeed } from './seeds/AppointmentSeed.ts';
import { CountriesSeed } from './seeds/CountriesSeed.ts';
import { DemoDataSeed } from './seeds/DemoDataSeed.ts';
import { DoctorScheduleSeed } from './seeds/DoctorScheduleSeed.ts';
import { FacilityTypesSeed } from './seeds/FacilityTypesSeed.ts';
import { NotificationSeed } from './seeds/NotificationSeed.ts';
import { PhilippinesSeed } from './seeds/PhilippinesSeed.ts';
import { RolesSeed } from './seeds/RolesSeed.ts';
import { SpecializationsSeed } from './seeds/SpecializationsSeed.ts';
import { TemplateDefinitionsSeed } from './seeds/TemplateDefinitionsSeed.ts';
import { FacilityTemplatesSeed } from './seeds/FacilityTemplatesSeed.ts';
import { RootTemplatesSeed } from './seeds/RootTemplatesSeed.ts';
import { SeedLogger } from '../lib/SeedLogger.ts';

interface SeedErrorDetails {
    code?: unknown;
    constraint?: unknown;
    column?: unknown;
    cause?: unknown;
}

function getSeedErrorDetails(error: unknown): Pick<SeedErrorDetails, 'code' | 'constraint' | 'column'> {
    let currentError = error;
    for (let depth = 0; depth < 3; depth += 1) {
        if (typeof currentError !== 'object' || currentError === null) {
            break;
        }
        const details = currentError as SeedErrorDetails;
        if (
            typeof details.code === 'string' ||
            typeof details.constraint === 'string' ||
            typeof details.column === 'string'
        ) {
            return details;
        }
        currentError = details.cause;
    }
    return {};
}

async function runSeed(name: string, seed: () => Promise<unknown>): Promise<void> {
    const startedAt = Date.now();
    SeedLogger.warning(name, 'starting');
    try {
        await seed();
        SeedLogger.success(name, `completed (${Date.now() - startedAt}ms)`);
    } catch (error: unknown) {
        const details = getSeedErrorDetails(error);
        const code = typeof details.code === 'string' ? ` [${details.code}]` : '';
        const constraint = typeof details.constraint === 'string' ? ` constraint=${details.constraint}` : '';
        const column = typeof details.column === 'string' ? ` column=${details.column}` : '';
        SeedLogger.failure(name, `failed${code}${constraint}${column}.`);
        throw new Error(`${name} seeder failed.`);
    }
}

async function seedDatabase(): Promise<void> {
    await runSeed('Roles', RolesSeed);
    await runSeed('Countries', CountriesSeed);
    await runSeed('Philippine directory', PhilippinesSeed);
    await runSeed('Facility types', FacilityTypesSeed);
    await runSeed('Specializations', SpecializationsSeed);
    await runSeed('Announcement types', AnnouncementTypesSeed);
    await runSeed('Facility template definitions', TemplateDefinitionsSeed);
    await runSeed('Root templates', RootTemplatesSeed);
    await runSeed('Administrator', RootAdminSeed);
    await runSeed('Demo data', DemoDataSeed);
    await runSeed('Demo announcements', AnnouncementSeed);
    await runSeed('Facility template assignments', FacilityTemplatesSeed);
    await runSeed('Demo doctor schedules', DoctorScheduleSeed);
    await runSeed('Demo appointments', AppointmentSeed);
    await runSeed('Demo notifications', NotificationSeed);
}

void seedDatabase().catch(() => {
    SeedLogger.failure('Database', 'seeding failed. Check local database configuration and seed prerequisites.');
    process.exitCode = 1;
});
