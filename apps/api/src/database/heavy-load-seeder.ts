import { clinicalCipher } from '../app/services/ClinicalEncryption.ts';
import { randomInt } from 'node:crypto';
import { NameHelper, PasswordHelper, StringHelper } from '@medqueue/utils';
import { eq, sql } from 'drizzle-orm';
import { dbConnection } from './database.ts';
import { facilityIdForOperator, shouldSeedVitals, type HeavyLoadAppointmentStatus } from './heavy-load-seed-plan.ts';
import { AnnouncementTypesSeed } from './seeds/AnnouncementTypesSeed.ts';
import { CountriesSeed } from './seeds/CountriesSeed.ts';
import { FacilityTypesSeed } from './seeds/FacilityTypesSeed.ts';
import { FacilityTemplatesSeed } from './seeds/FacilityTemplatesSeed.ts';
import { PhilippinesSeed } from './seeds/PhilippinesSeed.ts';
import { RolesSeed } from './seeds/RolesSeed.ts';
import { RootAdminSeed } from './seeds/RootAdminSeed.ts';
import { RootTemplatesSeed } from './seeds/RootTemplatesSeed.ts';
import { SpecializationsSeed } from './seeds/SpecializationsSeed.ts';
import { TemplateDefinitionsSeed } from './seeds/TemplateDefinitionsSeed.ts';
import { SeedLogger } from '../lib/SeedLogger.ts';
import {
    announcements,
    announcementTypes,
    appointmentPatientVitals,
    appointments,
    doctorFacilities,
    doctors,
    facilities,
    facilityTypes,
    organizations,
    phBarangays,
    phMunicipalities,
    phProvinces,
    person,
    roles,
    specializations,
    staffFacilities,
    userRoles,
    users,
} from './migrations/schema.ts';

const prefix = 'HL';
const batchSize = 500;
const firstDate = new Date(2020, 0, 1, 12);
const lastDate = new Date(2027, 11, 31, 12);
const lorem = [
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere lectus sed metus malesuada, vitae consequat augue dapibus.',
    'Praesent vitae sem at velit suscipit feugiat. Donec cursus, justo eget luctus tincidunt, nibh quam tincidunt mi, at porta nisl sapien ut arcu.',
    'Curabitur lacinia, sapien non varius vulputate, dolor lorem dictum augue, in porttitor neque erat vitae nulla.',
];

type RoleCode = 'admin' | 'doctor' | 'nurse' | 'staff' | 'patient';
type CreatedUser = { id: number; role: RoleCode };
type DoctorAssignment = { facilityId: number; doctorId: number };
type PhilippineAddress = { province: string; municipality: string; barangay: string };

const pick = <T>(values: readonly T[]): T => values[randomInt(values.length)];
const randomBetween = (minimum: number, maximum: number) => randomInt(minimum, maximum + 1);
const dateValue = (date: Date) => date.toISOString().slice(0, 10);
const appointmentTime = () => `${String(randomBetween(8, 16)).padStart(2, '0')}:${pick(['00', '15', '30', '45'])}:00`;
const randomDate = () => new Date(randomInt(firstDate.getTime(), lastDate.getTime() + 1));
const futureDate = (now: Date) => new Date(now.getTime() + randomBetween(1, 730) * 24 * 60 * 60 * 1_000);

function announcementHtml(index: number): string {
    return `<p><strong>Load-test fixture ${index}.</strong> ${lorem[0]}</p><h2>Community care update</h2><p>${lorem[1]}</p><p>${lorem[2]}</p>`;
}

async function insertInBatches<T>(records: T[], insert: (batch: T[]) => Promise<unknown>): Promise<void> {
    for (let start = 0; start < records.length; start += batchSize)
        await insert(records.slice(start, start + batchSize));
}

/** Creates a disposable, development-only dataset for pagination and operational load testing. */
async function seedHeavyLoad(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
        throw new Error('Heavy-load seeding is development-only and cannot run with NODE_ENV=production.');
    }
    clinicalCipher();

    const summary = await dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918422)`);
        const existing = await tx.execute(
            sql`select 1 from users where email_address = 'marker@medqueue.local' limit 1`,
        );
        if (existing.rows[0]) {
            const completed = await tx.execute(sql`select 1 from appointments where reference_code like 'HL%' limit 1`);
            if (!completed.rows[0])
                throw new Error(
                    'A previous heavy-load seed is incomplete. Preserve this database and run the seeder against a separate disposable database.',
                );
            return;
        }
        for (const seed of [
            RolesSeed,
            CountriesSeed,
            PhilippinesSeed,
            FacilityTypesSeed,
            AnnouncementTypesSeed,
            SpecializationsSeed,
            TemplateDefinitionsSeed,
            RootTemplatesSeed,
            RootAdminSeed,
        ])
            await seed();

        return writeHeavyLoadFixtures(tx);
    });
    if (summary) SeedLogger.success('Heavy load', summary);
    else SeedLogger.warning('Heavy load', 'seed marker already exists; skipping.');
}

type SeedTransaction = Parameters<Parameters<typeof dbConnection.transaction>[0]>[0];

async function writeHeavyLoadFixtures(tx: SeedTransaction): Promise<string> {
    const organizationCount = randomBetween(20, 30);
    const facilityCount = randomBetween(1_000, 1_599);
    const patientCount = randomBetween(10_000, 20_000);
    const doctorCount = randomBetween(3_000, 3_500);
    const staffCount = randomBetween(2_000, 3_000);
    const appointmentCount = randomBetween(100_000, 199_999);
    const now = new Date();
    const [roleRows, facilityTypeRows, specializationRows, announcementTypeRows, addressRows] = await Promise.all([
        tx.select({ id: roles.id, code: roles.code }).from(roles),
        tx.select({ id: facilityTypes.id }).from(facilityTypes),
        tx.select({ id: specializations.id }).from(specializations).where(eq(specializations.isActive, true)),
        tx.select({ id: announcementTypes.id }).from(announcementTypes),
        tx
            .select({
                province: phProvinces.provinceName,
                municipality: phMunicipalities.municipalityName,
                barangay: phBarangays.barangayName,
            })
            .from(phBarangays)
            .innerJoin(phMunicipalities, eq(phBarangays.municipalityId, phMunicipalities.municipalityId))
            .innerJoin(phProvinces, eq(phMunicipalities.provinceId, phProvinces.provinceId)),
    ]);
    const roleIds = new Map(roleRows.map((row) => [row.code, row.id]));
    if (
        facilityTypeRows.length === 0 ||
        specializationRows.length === 0 ||
        announcementTypeRows.length === 0 ||
        addressRows.length === 0
    ) {
        throw new Error('Reference definitions are required before heavy-load seeding.');
    }
    const addressFor = (): PhilippineAddress => pick(addressRows);
    const demoPassword = process.env.DEMO_SEED_PASSWORD;
    if (!demoPassword || demoPassword.trim().length < 12) {
        throw new Error('Set DEMO_SEED_PASSWORD to at least 12 characters to create load-test accounts.');
    }
    const passwordHash = await PasswordHelper.hash(demoPassword);
    const createdOrganizations = await tx
        .insert(organizations)
        .values(
            Array.from({ length: organizationCount }, (_, index) => {
                const sequence = String(index + 1).padStart(3, '0');
                const address = addressFor();
                return {
                    organizationType: 'private' as const,
                    name: `Heavy Load Test Network ${sequence}`,
                    contactEmail: `load-${sequence}@medqueue.local`,
                    contactNumber: `09000000${sequence}`,
                    contactProvince: address.province,
                    contactMunicipalityOrCity: address.municipality,
                    contactBarangay: address.barangay,
                    contactAddress1: `${randomBetween(1, 999)} Load Test Avenue`,
                    contactAddress2: null,
                    isActive: true,
                    createdAt: now,
                    updatedAt: now,
                };
            }),
        )
        .returning({ id: organizations.id });
    const facilityRows = Array.from({ length: facilityCount }, (_, index) => {
        const address = addressFor();
        return {
            organizationId: createdOrganizations[index % createdOrganizations.length].id,
            facilityTypeId: pick(facilityTypeRows).id,
            code: `H${String(index + 1)
                .padStart(3, '0')
                .slice(-3)}`,
            name: `Load Test Facility ${String(index + 1).padStart(4, '0')}`,
            address: `${randomBetween(1, 999)} Load Test Avenue, Barangay ${address.barangay}`,
            cityMunicipality: address.municipality,
            province: address.province,
            mobileNumber: `09${randomInt(100000000, 1000000000)}`,
            landlineNumber: `02${randomInt(10000000, 100000000)}`,
            emailAddress: `facility-${index + 1}@load.medqueue.local`,
            openTime: '08:00:00',
            closingTime: '17:00:00',
            isActive: true,
            createdAt: now,
            updatedAt: now,
        };
    });
    const createdFacilities: Array<{ id: number }> = [];
    for (let start = 0; start < facilityRows.length; start += batchSize)
        createdFacilities.push(
            ...(await tx
                .insert(facilities)
                .values(facilityRows.slice(start, start + batchSize))
                .returning({ id: facilities.id })),
        );
    await FacilityTemplatesSeed(tx);

    const usersByRole: Record<RoleCode, CreatedUser[]> = {
        admin: [],
        doctor: [],
        nurse: [],
        staff: [],
        patient: [],
    };
    const createUsers = async (role: RoleCode, count: number) => {
        for (let start = 0; start < count; start += batchSize) {
            const rows = Array.from({ length: Math.min(batchSize, count - start) }, (_, offset) => {
                const index = start + offset + 1;
                const firstName = NameHelper.RandomFirstName();
                const lastName = NameHelper.RandomLastName();
                const address = addressFor();
                return {
                    firstName,
                    lastName,
                    dateOfBirth: `19${randomBetween(70, 99)}-${String(randomBetween(1, 12)).padStart(2, '0')}-${String(randomBetween(1, 28)).padStart(2, '0')}`,
                    gender: pick(['male', 'female'] as const),
                    nationality: 'Filipino',
                    country: 'PH',
                    address: `${randomBetween(1, 999)} Load Test Street, Barangay ${address.barangay}`,
                    cityMunicipality: address.municipality,
                    province: address.province,
                    mobileNumber: `09${randomInt(100000000, 1000000000)}`,
                    createdAt: now,
                    updatedAt: now,
                };
            });
            const people = await tx
                .insert(person)
                .values(rows)
                .returning({ id: person.id, firstName: person.firstName, lastName: person.lastName });
            const created = await tx
                .insert(users)
                .values(
                    people.map((entry, offset) => ({
                        personId: entry.id,
                        emailAddress: `${role}.${start + offset + 1}${StringHelper.randomLetters(5)}@medqueue.local`,
                        passwordHash,
                        displayName: `${entry.firstName} ${entry.lastName}`,
                        avatarUrl: `/api/avatars/initials?seed=${entry.id}`,
                        isActive: true,
                        createdAt: now,
                        updatedAt: now,
                    })),
                )
                .returning({ id: users.id });
            await tx.insert(userRoles).values(
                created.map((entry) => ({
                    userId: entry.id,
                    roleId: roleIds.get(role)!,
                    createdAt: now,
                    updatedAt: now,
                })),
            );
            usersByRole[role].push(...created.map((entry) => ({ ...entry, role })));
        }
    };
    await createUsers('patient', patientCount);
    await createUsers('doctor', doctorCount);
    await createUsers('nurse', Math.floor(staffCount / 2));
    await createUsers('staff', staffCount - Math.floor(staffCount / 2));
    await createUsers('admin', Math.max(50, Math.ceil(facilityCount / 50)));
    await createUsers('patient', 1);
    const marker = usersByRole.patient.pop()!;

    const createdDoctors: Array<{ id: number }> = [];
    for (let start = 0; start < usersByRole.doctor.length; start += batchSize)
        createdDoctors.push(
            ...(await tx
                .insert(doctors)
                .values(
                    usersByRole.doctor.slice(start, start + batchSize).map((entry) => ({
                        userId: entry.id,
                        specializationId: pick(specializationRows).id,
                        isActive: true,
                        createdAt: now,
                        updatedAt: now,
                    })),
                )
                .returning({ id: doctors.id })),
        );
    const assignments: DoctorAssignment[] = createdDoctors.map((doctor, index) => ({
        facilityId: createdFacilities[index % createdFacilities.length].id,
        doctorId: doctor.id,
    }));
    await insertInBatches(assignments, (batch) =>
        tx
            .insert(doctorFacilities)
            .values(batch.map((entry) => ({ ...entry, isActive: true, createdAt: now, updatedAt: now }))),
    );
    const operationalUsers = [...usersByRole.admin, ...usersByRole.nurse, ...usersByRole.staff];
    const facilityIds = createdFacilities.map((facility) => facility.id);
    const staffFacilityAssignments = operationalUsers.map((entry, index) => ({
        userId: entry.id,
        facilityId: facilityIdForOperator(facilityIds, index),
    }));
    await insertInBatches(staffFacilityAssignments, (batch) =>
        tx.insert(staffFacilities).values(
            batch.map((entry) => ({
                ...entry,
                isActive: true,
                createdAt: now,
                updatedAt: now,
            })),
        ),
    );

    const operationalAssignments = await tx.execute(
        sql`select sf.facility_id as "facilityId", sf.user_id as "userId" from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code in ('nurse', 'staff') where sf.is_active = true`,
    );
    const facilityOperators = new Map<number, number[]>();
    for (const assignment of operationalAssignments.rows as { facilityId: number; userId: number }[])
        facilityOperators.set(assignment.facilityId, [
            ...(facilityOperators.get(assignment.facilityId) ?? []),
            assignment.userId,
        ]);

    for (let start = 0; start < appointmentCount; start += batchSize) {
        const rows = Array.from({ length: Math.min(batchSize, appointmentCount - start) }, (_, offset) => {
            const isConfirmed = (start + offset) % 4 === 0;
            const date = isConfirmed ? futureDate(now) : randomDate();
            const isToday = dateValue(date) === dateValue(now);
            const status: HeavyLoadAppointmentStatus = isConfirmed
                ? 'confirmed'
                : isToday
                  ? pick(['ongoing', 'ongoing', 'pending'] as const)
                  : date < now
                    ? pick(['completed', 'cancelled', 'completed'] as const)
                    : 'pending';
            const assignment = pick(assignments);
            const operatorIds = facilityOperators.get(assignment.facilityId);
            if (!operatorIds?.length)
                throw new Error(
                    `Facility ${assignment.facilityId} has no active nurse or staff member for appointment attribution.`,
                );
            const operatorId = pick(operatorIds);
            const time = appointmentTime();
            return {
                facilityId: assignment.facilityId,
                patientUserId: pick(usersByRole.patient).id,
                appointedDoctorId: assignment.doctorId,
                attendedDoctorId: status === 'ongoing' || status === 'completed' ? assignment.doctorId : null,
                confirmedById: status === 'pending' || status === 'cancelled' ? null : operatorId,
                status,
                appointmentDate: dateValue(date),
                appointmentTime: time,
                durationMinutes: pick([20, 30, 45, 60]),
                referenceCode: `${prefix}${String(start + offset + 1).padStart(8, '0')}`,
                patientComplaints: 'Synthetic load-test appointment.',
                notes: status === 'completed' ? 'Synthetic completed appointment.' : null,
                isFollowup: randomInt(4) === 0,
                rescheduleReason:
                    status === 'confirmed' && randomInt(8) === 0
                        ? 'Patient requested a different appointment time.'
                        : null,
                cancelReason: status === 'cancelled' ? 'Synthetic patient scheduling conflict.' : null,
                cancelledAt: status === 'cancelled' ? date : null,
                createdAt: date,
                updatedAt: date,
            };
        });
        const created = await tx
            .insert(appointments)
            .values(rows)
            .returning({ id: appointments.id, status: appointments.status });
        const appointmentsWithVitals = created
            .map((entry, index) => ({ ...entry, confirmedById: rows[index].confirmedById }))
            .filter((entry) => shouldSeedVitals(entry.status));
        if (appointmentsWithVitals.length)
            await tx.insert(appointmentPatientVitals).values(
                appointmentsWithVitals.map((entry) => ({
                    appointmentId: entry.id,
                    userId: entry.confirmedById,
                    heartRate: randomBetween(60, 100),
                    bloodOxygenLevel: randomBetween(95, 100),
                    temperature: randomBetween(36, 38),
                    weight: randomBetween(45, 100),
                    bloodGlucose: `${randomBetween(80, 140)} mg/dL`,
                    bloodPressure: `${randomBetween(100, 140)}/${randomBetween(65, 90)} mmHg`,
                    alergies: 'None reported.',
                    createdAt: now,
                    updatedAt: now,
                })),
            );
    }
    const root = await tx.execute(
        sql`select u.id from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id where r.code = 'root' limit 1`,
    );
    const rootUserId = Number((root.rows[0] as { id?: number } | undefined)?.id);
    const announcementCount = randomBetween(50, 100);
    await insertInBatches(
        Array.from({ length: announcementCount }, (_, index) => ({
            announcementTypeId: pick(announcementTypeRows).id,
            facilityId: randomInt(3) === 0 ? null : pick(createdFacilities).id,
            createdByUserId: rootUserId,
            title: `Load-test community health update ${index + 1}`,
            htmlContent: announcementHtml(index + 1),
            publishedAt: now,
            createdAt: now,
            updatedAt: now,
        })),
        (batch) => tx.insert(announcements).values(batch),
    );
    await tx.update(users).set({ emailAddress: 'marker@medqueue.local' }).where(eq(users.id, marker.id));
    return `created ${organizationCount} organizations, ${facilityCount} facilities, ${patientCount} patients, ${doctorCount} doctors, ${staffCount} nurses and staff, ${appointmentCount} appointments, and ${announcementCount} announcements.`;
}

void seedHeavyLoad().catch((error: unknown) => {
    SeedLogger.failure('Heavy load', error instanceof Error ? error.message : 'seeding failed.');
    process.exitCode = 1;
});
