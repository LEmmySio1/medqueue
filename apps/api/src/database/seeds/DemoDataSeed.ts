import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { eq, inArray } from 'drizzle-orm';
import { NameHelper, PasswordHelper } from '@medqueue/utils';
import { dbConnection } from '../database.ts';
import {
    doctorFacilities,
    doctors,
    facilities,
    facilityTypes,
    organizations,
    person,
    roles,
    specializations,
    staffFacilities,
    userRoles,
    users,
} from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';
import { createDemoUserEmailAddress, createDemoUserPlan, type DemoRoleCode } from './DemoUserPlan.ts';
import { standardFacilityTypeNames } from './FacilityTypesSeed.ts';

const demoEmailDomain = 'seed.medqueue.local';
const demoMarkerEmail = 'patient.seed.marker.1@medueue.dev';
const legacyDemoMarkerEmail = `seed-marker@${demoEmailDomain}`;
const demoOrganizations = [
    {
        name: 'MetroCare Health Network',
        email: 'contact@metrocare-health.test',
        facilities: [
            { code: 'MFC', name: 'Makati Family Care Center', email: 'care@makatifamily.test' },
            { code: 'QCM', name: 'Quezon City Medical Clinic', email: 'care@quezoncitymedical.test' },
            { code: 'PCH', name: 'Pasig Community Health Hub', email: 'care@pasigcommunity.test' },
        ],
    },
    {
        name: 'Island Health Partners',
        email: 'contact@islandhealthpartners.test',
        facilities: [
            { code: 'CWW', name: 'Cebu City Wellness Clinic', email: 'care@cebuwellness.test' },
            { code: 'DPC', name: 'Davao Primary Care Center', email: 'care@davaoprimarycare.test' },
        ],
    },
] as const;
interface ProvinceRecord {
    province_id: number;
    province_name: string;
}

interface MunicipalityRecord {
    municipality_id: number;
    province_id: number;
    municipality_name: string;
}

interface PhilippineLocation {
    city: string;
    province: string;
}

function pick<T>(items: readonly T[]): T {
    return items[randomInt(items.length)];
}

function randomBetween(minimum: number, maximum: number): number {
    return randomInt(minimum, maximum + 1);
}

function randomPhone(): string {
    return `09${randomInt(100000000, 1000000000)}`;
}

async function loadPhilippineLocations(): Promise<PhilippineLocation[]> {
    const [provinceSource, municipalitySource] = await Promise.all([
        readFile(fileURLToPath(new URL('./json/ph_province.json', import.meta.url)), 'utf8'),
        readFile(fileURLToPath(new URL('./json/ph_municipality.json', import.meta.url)), 'utf8'),
    ]);
    const provinces = JSON.parse(provinceSource) as ProvinceRecord[];
    const municipalities = JSON.parse(municipalitySource) as MunicipalityRecord[];
    const provinceNames = new Map(provinces.map(({ province_id, province_name }) => [province_id, province_name]));
    const locations = municipalities.flatMap(({ municipality_name, province_id }) => {
        const province = provinceNames.get(province_id);
        return province ? [{ city: municipality_name, province }] : [];
    });

    if (locations.length !== municipalities.length) {
        throw new Error('Municipality seed data references a missing province.');
    }

    return locations;
}

/**
 * Creates a transactional, development-only sample workforce and patient directory.
 *
 * @remarks Creates two named organizations, five named facilities, and a fixed role-specific development directory with valid assignments.
 * The marker account makes the seed idempotent; it never replaces existing sample or production rows.
 * @returns {Promise<boolean>} `true` when sample data is created and `false` when it already exists.
 * @example
 * await DemoDataSeed();
 */
export async function DemoDataSeed(): Promise<boolean> {
    if (process.env.NODE_ENV === 'production') {
        SeedLogger.warning('Demo data', 'production environment detected; skipping.');
        return false;
    }

    const marker = await dbConnection
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.emailAddress, [demoMarkerEmail, legacyDemoMarkerEmail]))
        .limit(1);
    if (marker.length > 0) {
        SeedLogger.warning('Demo data', 'seed marker already exists; skipping.');
        return false;
    }

    const demoPassword = process.env.DEMO_SEED_PASSWORD;
    if (!demoPassword || demoPassword.trim().length < 12) {
        throw new Error('Set DEMO_SEED_PASSWORD to at least 12 characters to create demo accounts.');
    }

    const [roleRows, specializationRows, facilityTypeRows, locations] = await Promise.all([
        dbConnection.select({ id: roles.id, code: roles.code }).from(roles),
        dbConnection.select({ id: specializations.id }).from(specializations).where(eq(specializations.isActive, true)),
        dbConnection
            .select({ id: facilityTypes.id, name: facilityTypes.name })
            .from(facilityTypes)
            .where(inArray(facilityTypes.name, standardFacilityTypeNames)),
        loadPhilippineLocations(),
    ]);
    const roleIds = new Map(roleRows.map(({ code, id }) => [code, id]));
    const facilityTypeIds = new Map(facilityTypeRows.flatMap(({ id, name }) => (name ? [[name, id] as const] : [])));
    const requiredRoles = ['admin', 'doctor', 'nurse', 'staff', 'patient'];
    if (
        requiredRoles.some((role) => !roleIds.has(role)) ||
        specializationRows.length === 0 ||
        standardFacilityTypeNames.some((name) => !facilityTypeIds.has(name)) ||
        locations.length === 0
    ) {
        throw new Error('Roles, facility types, and common specializations must be seeded before demo data.');
    }

    const passwordHash = await PasswordHelper.hash(demoPassword);
    const timestamp = new Date();
    const demoUserPlan = createDemoUserPlan();
    let emailSequence = 0;

    await dbConnection.transaction(async (tx) => {
        async function createUser(
            roleCode: DemoRoleCode,
            label: string,
            options: { emailAddress?: string; name?: { firstName: string; lastName: string } } = {},
        ) {
            emailSequence += 1;
            const firstName = options.name?.firstName ?? NameHelper.RandomFirstName();
            const lastName = options.name?.lastName ?? NameHelper.RandomLastName();
            const location = pick(locations);
            const [personRow] = await tx
                .insert(person)
                .values({
                    firstName,
                    lastName,
                    dateOfBirth:
                        `19${randomBetween(70, 99)}-${String(randomBetween(1, 12)).padStart(2, '0')}-` +
                        String(randomBetween(1, 28)).padStart(2, '0'),
                    gender: randomInt(2) === 0 ? 'male' : 'female',
                    nationality: 'Filipino',
                    country: 'PH',
                    address: `${randomBetween(10, 999)} Sample Street`,
                    cityMunicipality: location.city,
                    province: location.province,
                    mobileNumber: randomPhone(),
                    createdAt: timestamp,
                    updatedAt: timestamp,
                })
                .returning({ id: person.id });
            const [userRow] = await tx
                .insert(users)
                .values({
                    emailAddress:
                        options.emailAddress ??
                        createDemoUserEmailAddress(roleCode, firstName, lastName, emailSequence),
                    passwordHash,
                    avatarUrl: `/api/avatars/initials?seed=${encodeURIComponent(`${firstName} ${lastName}`)}`,
                    isActive: true,
                    displayName: `${firstName} ${lastName}`,
                    createdAt: timestamp,
                    updatedAt: timestamp,
                    personId: personRow.id,
                })
                .returning({ id: users.id });

            await tx.insert(userRoles).values({
                userId: userRow.id,
                roleId: roleIds.get(roleCode)!,
                createdAt: timestamp,
                updatedAt: timestamp,
            });

            return userRow.id;
        }

        await createUser('patient', 'seed-marker', { name: { firstName: 'Seed', lastName: 'Marker' } });

        const allFacilities: Array<{ id: number }> = [];
        for (const organizationFixture of demoOrganizations) {
            const organizationLocation = pick(locations);
            const [organization] = await tx
                .insert(organizations)
                .values({
                    organizationType: pick(['public', 'private', 'non-profit'] as const),
                    name: organizationFixture.name,
                    contactEmail: organizationFixture.email,
                    contactNumber: randomPhone(),
                    contactProvince: organizationLocation.province,
                    contactMunicipalityOrCity: organizationLocation.city,
                    contactBarangay: 'Central Barangay',
                    contactAddress1: `${randomBetween(10, 999)} Healthcare Avenue`,
                    contactAddress2: null,
                    isActive: true,
                    createdAt: timestamp,
                    updatedAt: timestamp,
                })
                .returning({ id: organizations.id });
            for (const facilityFixture of organizationFixture.facilities) {
                const facilityLocation = pick(locations);
                const [facility] = await tx
                    .insert(facilities)
                    .values({
                        organizationId: organization.id,
                        code: facilityFixture.code,
                        facilityTypeId: facilityTypeIds.get(pick(standardFacilityTypeNames))!,
                        name: facilityFixture.name,
                        address: `${randomBetween(10, 999)} Care Lane, ${facilityLocation.city}`,
                        cityMunicipality: facilityLocation.city,
                        province: facilityLocation.province,
                        mobileNumber: randomPhone(),
                        landlineNumber: `02${randomInt(10000000, 100000000)}`,
                        emailAddress: facilityFixture.email,
                        openTime: '08:00:00',
                        closingTime: '17:00:00',
                        isActive: true,
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    })
                    .returning({ id: facilities.id });
                allFacilities.push(facility);
            }
        }

        for (const [index, roleCode] of demoUserPlan.roles.entries()) {
            const userId = await createUser(roleCode, `${roleCode}-${index + 1}`);
            if (roleCode === 'admin' || roleCode === 'nurse' || roleCode === 'staff') {
                await tx.insert(staffFacilities).values({
                    userId,
                    facilityId: pick(allFacilities).id,
                    isActive: true,
                    createdAt: timestamp,
                    updatedAt: timestamp,
                });
                continue;
            }
            if (roleCode === 'doctor') {
                const [doctor] = await tx
                    .insert(doctors)
                    .values({
                        userId,
                        specializationId: pick(specializationRows).id,
                        isActive: true,
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    })
                    .returning({ id: doctors.id });
                const assignedFacilityIds = [pick(allFacilities).id];
                if (allFacilities.length > 1 && randomInt(3) === 0) {
                    const additionalFacility = pick(allFacilities.filter(({ id }) => id !== assignedFacilityIds[0]));
                    assignedFacilityIds.push(additionalFacility.id);
                }

                await tx.insert(doctorFacilities).values(
                    assignedFacilityIds.map((facilityId) => ({
                        doctorId: doctor.id,
                        facilityId,
                        isActive: true,
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    })),
                );
            }
        }
    });

    SeedLogger.success(
        'Demo data',
        `created two organizations, five facilities, and ${demoUserPlan.userCount} development users.`,
    );
    return true;
}
