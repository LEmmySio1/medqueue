import { randomInt } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { dbConnection } from '../database.ts';
import { appointmentOutcomes, appointmentPatientVitals, appointments } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

const appointmentSeedPrefix = 'APPT';
const clinicalIntakeRepairPrefix = 'APPTI';
const appointmentTimes = [
    '08:00:00',
    '08:30:00',
    '09:00:00',
    '09:30:00',
    '10:00:00',
    '10:30:00',
    '13:00:00',
    '13:30:00',
    '14:00:00',
    '14:30:00',
    '15:00:00',
];
export const appointmentStatuses = ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled'] as const;
const clinicalStatuses = new Set(['confirmed', 'ongoing', 'completed']);
const cancellationReasons = [
    'The patient requested cancellation after arranging a more suitable appointment time.',
    'The visit was cancelled because the patient reported that the concern had improved and no longer required assessment.',
    'The appointment was cancelled after the patient confirmed they would be unavailable on the scheduled date.',
] as const;
const rescheduleReasons = [
    'Rescheduled at the patient’s request to accommodate a work commitment.',
    'Rescheduled after the patient requested a later appointment time for transport arrangements.',
    'Rescheduled to a new available slot after the patient reported a scheduling conflict.',
] as const;
const patientComplaints = [
    'Persistent dry cough for the past week with throat irritation, worse at night. No shortness of breath, chest pain, or fever reported.',
    'Intermittent headaches for three days, mostly in the afternoon, with eye strain after screen use. Requesting assessment and advice for relief.',
    'Lower back pain after lifting heavy items two days ago. Pain increases with bending and prolonged standing; no numbness, weakness, or bowel or bladder changes reported.',
    'Recurring abdominal discomfort and bloating after meals for about two weeks. Symptoms are more noticeable after spicy or oily food; no vomiting or blood in stool reported.',
    'Itchy, red skin patches on both forearms that started four days ago after using a new personal-care product. No facial swelling or difficulty breathing reported.',
    'Follow-up for elevated blood pressure readings at home over the past week. Patient reports occasional mild dizziness but no chest pain, severe headache, or fainting.',
    'Nasal congestion, sneezing, and watery eyes for five days, especially in the morning and around dust. Requesting evaluation for possible allergies.',
    'Knee pain that gradually started after increased walking over the last two weeks. Mild swelling after activity; pain improves with rest and no recent fall reported.',
    'Difficulty sleeping for several weeks due to frequent waking and daytime fatigue. Patient would like to discuss possible causes and safe sleep-support strategies.',
    'Sore throat with painful swallowing for two days and a low-grade fever at home. No breathing difficulty or inability to keep fluids down reported.',
] as const;

type PatientRow = { patientUserId: number };
type DoctorAssignment = { facilityId: number; doctorId: number };
type OperationalAssignment = { facilityId: number; userId: number };
type AppointmentStatus = (typeof appointmentStatuses)[number];
type SeedRecord = {
    facilityId: number;
    patientUserId: number;
    appointedDoctorId: number;
    attendedDoctorId: number | null;
    confirmedById: number | null;
    status: AppointmentStatus;
    appointmentDate: string;
    appointmentTime: string;
    durationMinutes: number;
    referenceCode: string;
    patientComplaints: string;
    notes: string;
    isFollowup: boolean;
    rescheduleReason: string | null;
    cancelReason: string | null;
    cancelledAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

function pick<T>(items: readonly T[]): T {
    return items[randomInt(items.length)];
}

function dateValue(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayFrom(today: Date, offset: number): Date {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    return date;
}

export function clinicalIntakeFixtureIsToday(status: AppointmentStatus, isFirstAppointment: boolean): boolean {
    return status === 'ongoing' || (status === 'completed' && isFirstAppointment);
}

function appointmentDateFor(status: AppointmentStatus, today: Date, isFirstAppointment: boolean): Date {
    switch (status) {
        case 'completed':
            return clinicalIntakeFixtureIsToday(status, isFirstAppointment) ? today : dayFrom(today, -randomInt(2, 22));
        case 'cancelled':
            return dayFrom(today, -randomInt(1, 15));
        case 'ongoing':
            return today;
        case 'confirmed':
            return dayFrom(today, randomInt(0, 15));
        case 'pending':
            return dayFrom(today, randomInt(2, 31));
    }
}

function clinicalNote(status: AppointmentStatus): string {
    if (status === 'completed')
        return 'Completed development consultation with documented assessment and care instructions.';
    if (status === 'ongoing') return 'Development consultation is in progress; initial vital signs are recorded.';
    if (status === 'confirmed')
        return 'Confirmed development appointment; intake vital signs are available for the care team.';
    return 'Development demo appointment.';
}

function vitalValues(appointmentId: number, userId: number, recordedAt: Date) {
    return {
        appointmentId,
        userId,
        heartRate: randomInt(60, 101),
        bloodOxygenLevel: randomInt(95, 101),
        temperature: randomInt(36, 39),
        weight: randomInt(45, 101),
        bloodGlucose: `${randomInt(80, 141)} mg/dL`,
        bloodPressure: `${randomInt(100, 141)}/${randomInt(65, 91)} mmHg`,
        alergies: pick(['None reported.', 'Seasonal pollen allergy.', 'Penicillin allergy.']),
        createdAt: recordedAt,
        updatedAt: recordedAt,
    };
}

function outcomeValues(appointmentId: number, recordedAt: Date) {
    return {
        appointmentId,
        diagnosis:
            'Development follow-up assessment: symptoms were reviewed and no urgent warning signs were reported during this demonstration consultation.',
        prescription:
            'Continue supportive care as advised. Monitor symptoms and arrange follow-up if symptoms persist, worsen, or new concerns develop.',
        createdAt: recordedAt,
        updatedAt: recordedAt,
    };
}

async function repairClinicalIntakeFixtures(today: Date): Promise<number> {
    return dbConnection.transaction(async (tx) => {
        const repairExists = await tx.execute(
            sql`select 1 from appointments where reference_code like ${`${clinicalIntakeRepairPrefix}%`} limit 1`,
        );
        if (repairExists.rows[0]) return 0;
        const [patientsResult, assignmentsResult, operationalAssignmentsResult] = await Promise.all([
            tx.execute(
                sql`select u.id as "patientUserId" from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where (u.email_address like ${`patient.%@medueue.dev`} or u.email_address like ${`%@seed.medqueue.local`}) and u.email_address not in (${`patient.seed.marker.1@medueue.dev`}, ${'seed-marker@seed.medqueue.local'}) and u.is_active = true and u.deleted_at is null and r.code = 'patient' order by u.id`,
            ),
            tx.execute(
                sql`select df.facility_id as "facilityId", df.doctor_id as "doctorId" from doctor_facilities df join facilities f on f.id = df.facility_id and f.is_active = true join doctors d on d.id = df.doctor_id join users u on u.id = d.user_id where df.is_active = true and d.is_active = true and u.is_active = true and u.deleted_at is null order by df.facility_id, df.doctor_id`,
            ),
            tx.execute(
                sql`select sf.facility_id as "facilityId", sf.user_id as "userId" from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code in ('nurse', 'staff') where sf.is_active = true order by sf.facility_id, sf.user_id`,
            ),
        ]);
        const patients = patientsResult.rows as PatientRow[];
        const assignments = assignmentsResult.rows as DoctorAssignment[];
        const operationalAssignments = operationalAssignmentsResult.rows as OperationalAssignment[];
        const facilityAssignments = new Map<number, DoctorAssignment[]>();
        for (const assignment of assignments)
            facilityAssignments.set(assignment.facilityId, [
                ...(facilityAssignments.get(assignment.facilityId) ?? []),
                assignment,
            ]);
        const facilityOperators = new Map<number, OperationalAssignment[]>();
        for (const assignment of operationalAssignments)
            facilityOperators.set(assignment.facilityId, [
                ...(facilityOperators.get(assignment.facilityId) ?? []),
                assignment,
            ]);
        const facilityIds = [...facilityAssignments.keys()]
            .filter((facilityId) => facilityOperators.has(facilityId))
            .sort((left, right) => left - right);
        if (patients.length < facilityIds.length * 2 || facilityIds.length === 0)
            throw new Error(
                'Demo patients and active doctor-facility assignments are required for clinical-intake repair.',
            );
        const records = facilityIds.flatMap((facilityId, facilityIndex) =>
            (['ongoing', 'completed'] as const).map((status, statusIndex) => {
                const assignment = pick(facilityAssignments.get(facilityId)!);
                const operator = pick(facilityOperators.get(facilityId)!);
                return {
                    facilityId,
                    patientUserId: patients[facilityIndex * 2 + statusIndex].patientUserId,
                    appointedDoctorId: assignment.doctorId,
                    attendedDoctorId: assignment.doctorId,
                    confirmedById: operator.userId,
                    status,
                    appointmentDate: dateValue(today),
                    appointmentTime: appointmentTimes[statusIndex],
                    durationMinutes: 30,
                    referenceCode: `${clinicalIntakeRepairPrefix}${String(facilityIndex * 2 + statusIndex + 1).padStart(5, '0')}`,
                    patientComplaints: pick(patientComplaints),
                    notes: clinicalNote(status),
                    isFollowup: false,
                    rescheduleReason: null,
                    cancelReason: null,
                    cancelledAt: null,
                    createdAt: dayFrom(today, 0),
                    updatedAt: today,
                };
            }),
        );
        const created = await tx.insert(appointments).values(records).returning({ id: appointments.id });
        await tx
            .insert(appointmentPatientVitals)
            .values(created.map(({ id }, index) => vitalValues(id, records[index].confirmedById!, today)));
        await tx
            .insert(appointmentOutcomes)
            .values(
                created
                    .filter((_, index) => records[index].status === 'completed')
                    .map(({ id }) => outcomeValues(id, today)),
            );
        return records.length;
    });
}

/**
 * Creates idempotent, development-only patient appointment histories with complete clinical fixture data.
 *
 * @remarks Every demo patient receives one to five appointments with non-repeating statuses. The complete fixture set includes all workflow states, clinical vitals for confirmed/ongoing/completed visits, outcomes for every completed visit, explicit cancellation reasons, and one to five pending appointments with a reschedule reason.
 */
export async function AppointmentSeed(): Promise<number> {
    if (process.env.NODE_ENV === 'production') {
        SeedLogger.warning('Demo appointments', 'production environment detected; skipping.');
        return 0;
    }
    const existing = await dbConnection.execute(
        sql`select 1 from appointments where reference_code like ${`${appointmentSeedPrefix}%`} limit 1`,
    );
    if (existing.rows[0]) {
        const repaired = await repairClinicalIntakeFixtures(new Date());
        SeedLogger.success(
            'Demo appointments',
            repaired
                ? `added ${repaired} current-day clinical-intake fixtures for existing demo appointments.`
                : 'seed records and clinical-intake fixtures already exist; skipping.',
        );
        return repaired;
    }
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    return dbConnection.transaction(async (tx) => {
        const [patientsResult, assignmentsResult, operationalAssignmentsResult] = await Promise.all([
            tx.execute(
                sql`select u.id as "patientUserId" from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where (u.email_address like ${`patient.%@medueue.dev`} or u.email_address like ${`%@seed.medqueue.local`}) and u.email_address not in (${`patient.seed.marker.1@medueue.dev`}, ${'seed-marker@seed.medqueue.local'}) and u.is_active = true and u.deleted_at is null and r.code = 'patient' order by u.id`,
            ),
            tx.execute(
                sql`select df.facility_id as "facilityId", df.doctor_id as "doctorId" from doctor_facilities df join facilities f on f.id = df.facility_id and f.is_active = true join doctors d on d.id = df.doctor_id join users u on u.id = d.user_id where df.is_active = true and d.is_active = true and u.is_active = true and u.deleted_at is null order by df.facility_id, df.doctor_id`,
            ),
            tx.execute(
                sql`select sf.facility_id as "facilityId", sf.user_id as "userId" from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code in ('nurse', 'staff') where sf.is_active = true order by sf.facility_id, sf.user_id`,
            ),
        ]);
        const patients = patientsResult.rows as PatientRow[];
        const assignments = assignmentsResult.rows as DoctorAssignment[];
        const operationalAssignments = operationalAssignmentsResult.rows as OperationalAssignment[];
        if (patients.length === 0 || assignments.length === 0 || operationalAssignments.length === 0)
            throw new Error(
                'Demo patients plus active doctor, nurse, or staff facility assignments are required before appointment seeding.',
            );
        const facilityAssignments = new Map<number, DoctorAssignment[]>();
        for (const assignment of assignments)
            facilityAssignments.set(assignment.facilityId, [
                ...(facilityAssignments.get(assignment.facilityId) ?? []),
                assignment,
            ]);
        const facilityOperators = new Map<number, OperationalAssignment[]>();
        for (const assignment of operationalAssignments)
            facilityOperators.set(assignment.facilityId, [
                ...(facilityOperators.get(assignment.facilityId) ?? []),
                assignment,
            ]);
        const facilityIds = [...facilityAssignments.keys()]
            .filter((facilityId) => facilityOperators.has(facilityId))
            .sort((left, right) => left - right);
        if (facilityIds.length === 0)
            throw new Error(
                'A facility needs both an active doctor and an active nurse or staff member before appointment seeding.',
            );
        const records: SeedRecord[] = [];
        for (const [patientIndex, patient] of patients.entries()) {
            const appointmentCount = randomInt(1, appointmentStatuses.length + 1);
            const startStatusIndex = patientIndex % appointmentStatuses.length;
            for (let appointmentIndex = 0; appointmentIndex < appointmentCount; appointmentIndex += 1) {
                const status = appointmentStatuses[(startStatusIndex + appointmentIndex) % appointmentStatuses.length];
                const facilityId =
                    facilityIds[Math.floor(patientIndex / appointmentStatuses.length) % facilityIds.length];
                const assignment = pick(facilityAssignments.get(facilityId)!);
                const operator = pick(facilityOperators.get(facilityId)!);
                const appointmentDate = appointmentDateFor(status, today, appointmentIndex === 0);
                const cancelledAt = status === 'cancelled' ? dayFrom(appointmentDate, -randomInt(1, 8)) : null;
                records.push({
                    facilityId,
                    patientUserId: patient.patientUserId,
                    appointedDoctorId: assignment.doctorId,
                    attendedDoctorId: clinicalStatuses.has(status) ? assignment.doctorId : null,
                    confirmedById: status === 'pending' || status === 'cancelled' ? null : operator.userId,
                    status,
                    appointmentDate: dateValue(appointmentDate),
                    appointmentTime: pick(appointmentTimes),
                    durationMinutes: pick([20, 30, 45, 60]),
                    referenceCode: `${appointmentSeedPrefix}${String(records.length + 1).padStart(6, '0')}`,
                    patientComplaints: pick(patientComplaints),
                    notes: clinicalNote(status),
                    isFollowup: appointmentIndex > 0,
                    rescheduleReason: null,
                    cancelReason: status === 'cancelled' ? pick(cancellationReasons) : null,
                    cancelledAt,
                    createdAt: cancelledAt
                        ? dayFrom(cancelledAt, -randomInt(1, 8))
                        : dayFrom(appointmentDate, -randomInt(1, 8)),
                    updatedAt: cancelledAt ?? appointmentDate,
                });
            }
        }
        const pendingRecords = records.filter((record) => record.status === 'pending');
        if (pendingRecords.length === 0)
            throw new Error('Development appointment histories must include pending appointments.');
        const rescheduledCount = Math.min(randomInt(1, 6), pendingRecords.length);
        for (const record of pendingRecords.slice(0, rescheduledCount))
            record.rescheduleReason = pick(rescheduleReasons);
        const created = await tx.insert(appointments).values(records).returning({ id: appointments.id });
        const inserted = records.map((record, index) => ({ ...record, appointmentId: created[index].id }));
        const completed = inserted.filter((record) => record.status === 'completed');
        const clinical = inserted.filter((record) => clinicalStatuses.has(record.status));
        if (completed.length > 0)
            await tx
                .insert(appointmentOutcomes)
                .values(completed.map((record) => outcomeValues(record.appointmentId, record.updatedAt)));
        if (clinical.length > 0)
            await tx
                .insert(appointmentPatientVitals)
                .values(
                    clinical.map((record) =>
                        vitalValues(record.appointmentId, record.confirmedById!, record.updatedAt),
                    ),
                );
        SeedLogger.success(
            'Demo appointments',
            `created ${records.length} appointments for ${patients.length} patients, including ${completed.length} completed visits, ${clinical.length} vital-sign records, and ${rescheduledCount} rescheduled visits.`,
        );
        return records.length;
    });
}
