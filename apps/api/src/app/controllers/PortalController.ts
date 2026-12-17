import { recordRealtimeEvent } from '../services/RealtimeEventService.ts';
import { recordAppointmentArrival } from '../models/AppointmentArrivalModel.ts';
import {
    bookableAppointments,
    scheduleContainsTime,
    reschedulePendingAppointment,
    cancelAppointmentReservation,
} from '../services/AppointmentSlots.ts';
import { doctorScheduleVisibility } from '../services/DoctorScheduleVisibility.ts';
import { schedulePlan, scheduleDate } from '../services/DoctorSchedulePlan.ts';
import {
    affectedScheduleAppointments,
    closeDoctorSchedule,
    reopenDoctorSchedule,
    createDoctorScheduleWithReport,
    ensureDoctorSchedules,
    stopDoctorSchedulePreset,
    adjustDoctorSchedulePresetWithReport,
    removeDoctorSchedule,
    lockDoctorSchedule,
    ScheduleError,
} from '../models/DoctorSchedulePresetModel.ts';
import {
    validateReferralBooking,
    linkReferralBooking,
    validateReferralReschedule,
} from '../services/ReferralBooking.ts';
import { ReferralError } from '../models/ReferralModel.ts';
import { referralVisitAccess, referralAttributionJoin } from '../services/ReferralPolicy.ts';
import { encryptClinical, decryptClinicalResult } from '../services/ClinicalEncryption.ts';
import type { Request, Response } from 'express';
import { and, asc, desc, eq, gte, inArray, isNull, lte, max, sql } from 'drizzle-orm';
import { MakeHttpResponse, PasswordHelper, appointmentBookingWindow } from '@medqueue/utils';
import { isUniqueViolation } from '../../lib/DatabaseErrors.ts';
import { consumeCaptcha } from '../services/CaptchaService.ts';
import { dbConnection } from '../../database/database.ts';
import { validatePatientProfile } from '../services/PatientProfile.ts';
import { doctorCancellationReason } from '../services/DoctorAppointmentCancellation.ts';
import { canSearchCategory } from '../services/OperationalSearch.ts';
import { doctorDashboardDecisions, facilityDashboardMetrics } from '../services/FacilityDashboardMetrics.ts';
import { appointmentComplaint } from '../services/AppointmentComplaint.ts';
import { appointmentOutcomeInput } from '../services/AppointmentOutcome.ts';
import { renderHtmlPdf } from '../services/HtmlPdf.ts';
import {
    sendAppointmentNotificationEmail,
    sendFacilityMemberWelcomeEmail,
    sendFacilityScheduleEmail,
    sendRegistrationWelcomeEmail,
} from '../services/EmailService.ts';
import { createNotification } from '../services/NotificationService.ts';
import { previousAllergies } from '../models/AppointmentVitalsModel.ts';
import { insertWithReferenceCode } from '../models/AppointmentReferenceCode.ts';
import { assertNoOpenDoctorVisits } from '../services/DoctorRemovalGuard.ts';
import { validateVitals } from '../services/VitalsValidation.ts';
import { renderTemplate } from '../services/TemplateRenderer.ts';
import { careTimelineReport } from '../../templates/reports/careTimelineReport.ts';
import RootPortalController from './RootPortalController.ts';
import {
    appointments,
    appointmentOutcomes,
    appointmentPatientVitals,
    doctorFacilities,
    doctorSchedules,
    doctors,
    facilities,
    facilityTypes,
    person,
    recurringAppointments,
    roles,
    specializations,
    staffFacilities,
    userRoles,
    users,
} from '../../database/migrations/schema.ts';

const today = () => new Date().toISOString().slice(0, 10);

const bookableFacilities = () =>
    dbConnection
        .selectDistinct({
            id: facilities.id,
            name: facilities.name,
            cityMunicipality: facilities.cityMunicipality,
            address: facilities.address,
            type: sql<string>`${facilityTypes.name}`.as('type'),
        })
        .from(facilities)
        .innerJoin(facilityTypes, eq(facilities.facilityTypeId, facilityTypes.id))
        .innerJoin(
            doctorFacilities,
            and(eq(doctorFacilities.facilityId, facilities.id), eq(doctorFacilities.isActive, true)),
        )
        .innerJoin(doctors, and(eq(doctors.id, doctorFacilities.doctorId), eq(doctors.isActive, true)))
        .innerJoin(users, and(eq(users.id, doctors.userId), eq(users.isActive, true), isNull(users.deletedAt)))
        .innerJoin(
            specializations,
            and(eq(specializations.id, doctors.specializationId), eq(specializations.isActive, true)),
        )
        .where(eq(facilities.isActive, true));

function positiveId(value: unknown): number | undefined {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function calendarDate(value: unknown): string | undefined {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

function pageValue(value: unknown, fallback: number, maximum: number): number | undefined {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : undefined;
}

function directorySearch(value: unknown): string | undefined {
    if (value === undefined) return '';
    if (typeof value !== 'string' || value.length > 100) return undefined;
    return value.trim();
}

function memberRoleFilter(value: unknown): string | undefined {
    if (value === undefined || value === '') return '';
    return typeof value === 'string' && ['admin', 'doctor', 'nurse', 'staff'].includes(value) ? value : undefined;
}

function optionalBoolean(value: unknown): boolean | undefined {
    if (value === undefined) return false;
    return typeof value === 'boolean' ? value : undefined;
}

type FacilityReportKind =
    'appointments' | 'patients' | 'metrics' | 'directory' | 'medical-record' | 'medical-certificate';
type FacilityReportRole = 'root' | 'admin' | 'doctor' | 'nurse' | 'staff';

const reportRoles: Record<FacilityReportKind, readonly FacilityReportRole[]> = {
    appointments: ['root', 'admin', 'doctor', 'nurse', 'staff'],
    patients: ['root', 'admin', 'doctor'],
    metrics: ['root', 'admin'],
    directory: ['root', 'admin'],
    'medical-record': ['root', 'admin', 'doctor', 'nurse', 'staff'],
    'medical-certificate': ['root', 'admin', 'doctor', 'nurse', 'staff'],
};

function isFacilityReportKind(value: string): value is FacilityReportKind {
    return value in reportRoles;
}

function isFacilityReportRole(value: string): value is FacilityReportRole {
    return ['root', 'admin', 'doctor', 'nurse', 'staff'].includes(value);
}

function paginatedRows(
    source: unknown[],
    page: number,
    pageSize: number,
): { rows: Record<string, unknown>[]; page: number; pageSize: number; total: number; totalPages: number } {
    const total = source.length > 0 ? Number((source[0] as Record<string, unknown>).totalCount) : 0;
    const rows = source.map((item) => {
        const { totalCount: _totalCount, ...row } = item as Record<string, unknown>;
        return row;
    });
    return { rows, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

async function canManageFacility(request: Request, facilityId: number): Promise<boolean> {
    if (request.authenticatedUser!.role === 'root') return true;
    if (request.authenticatedUser!.role === 'doctor') {
        const access = await dbConnection.execute(
            sql`select 1 from doctor_facilities df join doctors d on d.id = df.doctor_id where d.user_id = ${request.authenticatedUser!.userId} and df.facility_id = ${facilityId} and df.is_active = true limit 1`,
        );
        return !!access.rows[0];
    }
    const access = await dbConnection.execute(
        sql`select 1 from staff_facilities where user_id = ${request.authenticatedUser!.userId} and facility_id = ${facilityId} and is_active = true limit 1`,
    );
    return !!access.rows[0];
}

type FacilityTransaction = Parameters<Parameters<typeof dbConnection.transaction>[0]>[0];

/** Refuses a non-root removal that would leave the facility with no active administrator. */
async function assertFacilityKeepsAdministrator(
    tx: FacilityTransaction,
    facilityId: number,
    removedUserIds: number[],
    actorRole: string,
): Promise<void> {
    if (actorRole === 'root') return;
    const admins = await tx.execute(
        sql`select sf.user_id as "userId" from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'admin' where sf.facility_id = ${facilityId} and sf.is_active = true for update of sf`,
    );
    const adminIds = (admins.rows as Array<{ userId: number }>).map((row) => Number(row.userId));
    const removesAdmin = adminIds.some((id) => removedUserIds.includes(id));
    if (removesAdmin && adminIds.every((id) => removedUserIds.includes(id)))
        throw new ScheduleError(409, 'A facility must keep at least one active administrator.');
}

const manilaDateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

/** Display-only previous allergies with `recordedAt` as a Manila calendar date (YYYY-MM-DD). */
async function previousAllergiesForDisplay(
    appointmentId: number,
): Promise<{ text: string; recordedAt: string } | null> {
    const found = await previousAllergies(appointmentId);
    return found ? { text: found.text, recordedAt: manilaDateFormat.format(new Date(found.recordedAt)) } : null;
}

/** Adds the display-only previous allergies (same patient and facility, earlier visit) to each queue row. */
async function withPreviousAllergies(rows: Record<string, unknown>[]): Promise<Record<string, unknown>[]> {
    return Promise.all(
        rows.map(async (row) => {
            const id = Number(row.id);
            return {
                ...row,
                previousAllergies: Number.isSafeInteger(id) ? await previousAllergiesForDisplay(id) : null,
            };
        }),
    );
}

/** Portal-facing workflows with ownership and facility access checks. */
export default class PortalController {
    /** Returns the canonical province and dependent city/municipality options for an address form. */
    static async profileAddressOptions(request: Request, response: Response): Promise<void> {
        const province = typeof request.query.province === 'string' ? request.query.province.trim() : '';
        const [provinces, municipalities] = await Promise.all([
            dbConnection.execute(sql`select province_name as name from ph_provinces order by province_name`),
            province
                ? dbConnection.execute(
                      sql`select m.municipality_name as name from ph_municipalities m join ph_provinces p on p.province_id=m.province_id where p.province_name=${province} order by m.municipality_name`,
                  )
                : Promise.resolve({ rows: [] }),
        ]);
        MakeHttpResponse(
            response,
            'Address options retrieved.',
            false,
            { provinces: provinces.rows, municipalities: municipalities.rows },
            200,
        );
    }

    /** Returns an assigned facility's operational snapshot without widening facility access. */
    static async facilityDetails(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.params.id);
        if (!facilityId) {
            MakeHttpResponse(response, 'Provide a valid facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        await RootPortalController.facilityDetails(request, response);
    }

    /** Generates a facility-scoped PDF export for authorized operational roles. */
    static async downloadReport(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const patientId = positiveId(request.query.patientId);
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const status = typeof request.query.status === 'string' ? request.query.status : '';
        const from = request.query.from === undefined ? '' : calendarDate(request.query.from);
        const to = request.query.to === undefined ? '' : calendarDate(request.query.to);
        const role = request.authenticatedUser!.role;
        const clinicalReport = kind === 'medical-record' || kind === 'medical-certificate';
        if (!facilityId || !isFacilityReportKind(kind)) {
            MakeHttpResponse(response, 'Provide a valid report and facility.', true, null, 400);
            return;
        }
        if (
            (status && !['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'].includes(status)) ||
            from === undefined ||
            to === undefined ||
            (from && to && from > to)
        ) {
            MakeHttpResponse(response, 'Provide valid report filters.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        if (!isFacilityReportRole(role) || !reportRoles[kind].includes(role)) {
            response.status(403).json({ message: 'You do not have access to this report.' });
            return;
        }
        if (role === 'nurse' && kind === 'appointments' && !['confirmed', 'completed'].includes(status)) {
            response
                .status(403)
                .json({ message: 'Nurses may download only confirmed or completed appointment reports.' });
            return;
        }
        if (role === 'nurse' && kind === 'appointments' && !['confirmed', 'completed'].includes(status)) {
            response
                .status(403)
                .json({ message: 'Nurses may download only confirmed or completed appointment reports.' });
            return;
        }
        if (clinicalReport && !patientId) {
            MakeHttpResponse(response, 'Select a patient for this medical report.', true, null, 400);
            return;
        }
        const facilityResult = await dbConnection.execute(
            sql`select name from facilities where id = ${facilityId} and is_active = true limit 1`,
        );
        const facility = facilityResult.rows[0] as { name: string } | undefined;
        if (!facility) {
            MakeHttpResponse(response, 'Facility was not found.', true, null, 404);
            return;
        }
        let title = `${facility.name} report`;
        let reportRows: Record<string, unknown>[] = [];
        if (kind === 'metrics') {
            const result = await dbConnection.execute(
                sql`select count(*)::int as appointments, count(*) filter (where status = 'completed')::int as completed, count(*) filter (where status in ('pending', 'confirmed', 'ongoing'))::int as active, count(distinct patient_user_id)::int as patients from appointments where facility_id = ${facilityId} and deleted_at is null and (${from ?? ''} = '' or appointment_date >= ${from ?? ''}::date) and (${to ?? ''} = '' or appointment_date <= ${to ?? ''}::date)`,
            );
            const metrics = result.rows[0] as Record<string, unknown> | undefined;
            title = `${facility.name} operational metrics`;
            reportRows = [
                {
                    appointments: metrics?.appointments ?? 0,
                    completed: metrics?.completed ?? 0,
                    active: metrics?.active ?? 0,
                    patients: metrics?.patients ?? 0,
                    line: `Appointments: ${metrics?.appointments ?? 0} | Completed: ${metrics?.completed ?? 0} | Active queue: ${metrics?.active ?? 0} | Patients served: ${metrics?.patients ?? 0}`,
                },
            ];
        } else if (kind === 'appointments') {
            const result = await dbConnection.execute(
                sql`select a.reference_code as "referenceCode", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, concat(p.first_name, ' ', p.last_name) as patient, concat(dp.first_name, ' ', dp.last_name) as doctor from appointments a join users pu on pu.id = a.patient_user_id join person p on p.id = pu.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id where ${referralVisitAccess(request.authenticatedUser!)} and a.facility_id = ${facilityId} and a.deleted_at is null and (${status} = '' or a.status = ${status}) order by a.appointment_date desc, a.appointment_time desc nulls last limit 45`,
            );
            const rows = result.rows as Record<string, unknown>[];
            title = `${facility.name} appointment register`;
            reportRows = rows.length
                ? rows.map((row) => ({
                      ...row,
                      appointmentTime: row.appointmentTime ?? '',
                      line: `${row.appointmentDate} ${row.appointmentTime ?? ''} | ${row.patient} | Dr. ${row.doctor} | ${row.status} | ${row.referenceCode}`,
                  }))
                : [{ line: 'No appointments are available for this facility.' }];
        } else if (kind === 'directory') {
            const result = await dbConnection.execute(
                sql`select role, full_name as "fullName", email from (select 'Doctor' as role, concat(p.first_name, ' ', p.last_name) as full_name, u.email_address as email from doctor_facilities df join doctors d on d.id = df.doctor_id join users u on u.id = d.user_id join person p on p.id = u.person_id where df.facility_id = ${facilityId} and df.is_active = true union all select initcap(r.code), concat(p.first_name, ' ', p.last_name), u.email_address from staff_facilities sf join users u on u.id = sf.user_id join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where sf.facility_id = ${facilityId} and sf.is_active = true union all select 'Patient', concat(p.first_name, ' ', p.last_name), u.email_address from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id where ${referralVisitAccess(request.authenticatedUser!)} and a.facility_id = ${facilityId} and a.deleted_at is null group by u.id, p.first_name, p.last_name, u.email_address) directory order by role, "fullName" limit 45`,
            );
            const rows = result.rows as Record<string, unknown>[];
            title = `${facility.name} care directory`;
            reportRows = rows.length
                ? rows.map((row) => ({ ...row, line: `${row.role}: ${row.fullName} | ${row.email}` }))
                : [{ line: 'No directory entries are available for this facility.' }];
        } else if (kind === 'patients') {
            const result = await dbConnection.execute(
                sql`select concat(p.first_name, ' ', p.last_name) as "fullName", u.email_address as email, count(a.id)::int as visits from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'patient' where ${referralVisitAccess(request.authenticatedUser!)} and a.facility_id = ${facilityId} and a.deleted_at is null group by u.id, p.first_name, p.last_name, u.email_address order by "fullName" limit 45`,
            );
            const rows = result.rows as Record<string, unknown>[];
            title = `${facility.name} patient register`;
            reportRows = rows.length
                ? rows.map((row) => ({ ...row, line: `${row.fullName} | ${row.email} | Visits: ${row.visits}` }))
                : [{ line: 'No patients are available for this facility.' }];
        } else {
            const result = await dbConnection
                .execute(
                    sql`select concat(p.first_name, ' ', p.last_name) as patient, a.appointment_date as "appointmentDate", a.status, concat(dp.first_name, ' ', dp.last_name) as doctor, ao.diagnosis, ao.prescription from appointments a join users pu on pu.id = a.patient_user_id join person p on p.id = pu.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id left join appointment_outcomes ao on ao.appointment_id = a.id where ${referralVisitAccess(request.authenticatedUser!)} and a.facility_id = ${facilityId} and a.patient_user_id = ${patientId} and a.deleted_at is null order by a.appointment_date desc limit 25`,
                )
                .then(decryptClinicalResult);
            const rows = result.rows as Record<string, unknown>[];
            if (!rows.length) {
                MakeHttpResponse(response, 'No facility visits were found for this patient.', true, null, 404);
                return;
            }
            title =
                kind === 'medical-certificate'
                    ? `${facility.name} medical certificate`
                    : `${facility.name} medical record`;
            reportRows =
                kind === 'medical-certificate'
                    ? [
                          {
                              ...rows[0],
                              diagnosis: rows[0].diagnosis ?? '',
                              prescription: rows[0].prescription ?? '',
                              line: `Patient: ${rows[0].patient} | Attending doctor: Dr. ${rows[0].doctor} | Most recent visit: ${rows[0].appointmentDate} | Clinical note: ${rows[0].diagnosis ?? 'No diagnosis recorded.'}`,
                          },
                      ]
                    : rows.map((row) => ({
                          ...row,
                          diagnosis: row.diagnosis ?? '',
                          prescription: row.prescription ?? '',
                          line: `${row.appointmentDate} | Dr. ${row.doctor} | ${row.status} | Diagnosis: ${row.diagnosis ?? 'Not recorded'} | Prescription: ${row.prescription ?? 'Not recorded'}`,
                      }));
        }
        const filename = `${kind}-${facility.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'facility'}.pdf`;
        const templateResult = await dbConnection.execute(
            sql`select d.data_contract_key as "contractKey",t.html_template as html from facility_templates t join template_definitions d on d.id=t.template_definition_id where t.facility_id=${facilityId} and d.slug=${`facility-report-${kind}`} and d.kind='report' and d.is_active=true limit 1`,
        );
        const template = templateResult.rows[0] as { contractKey: string; html: string } | undefined;
        if (!template) {
            MakeHttpResponse(
                response,
                'The selected facility report template is unavailable. Run the template seed and try again.',
                true,
                null,
                503,
            );
            return;
        }
        response.setHeader('Content-Type', 'application/pdf');
        response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        response.setHeader('Cache-Control', 'no-store, private');
        try {
            response.status(200).send(
                await renderHtmlPdf(
                    renderTemplate(
                        template.html,
                        {
                            title,
                            summary: `Authorized facility report for ${facility.name}.`,
                            rows: reportRows,
                        },
                        template.contractKey,
                        'facility',
                        `facility-report-${kind}`,
                    ),
                ),
            );
        } catch {
            MakeHttpResponse(response, 'The PDF renderer is unavailable. Please try again shortly.', true, null, 503);
        }
    }

    /** Returns only the authenticated patient's editable person fields. */
    static async myProfile(request: Request, response: Response): Promise<void> {
        const [profile] = await dbConnection
            .select({
                firstName: person.firstName,
                middleName: person.middleName,
                lastName: person.lastName,
                dateOfBirth: person.dateOfBirth,
                gender: person.gender,
                nationality: person.nationality,
                country: person.country,
                religion: person.religion,
                address: person.address,
                cityMunicipality: person.cityMunicipality,
                province: person.province,
                mobileNumber: person.mobileNumber,
                avatarUrl: users.avatarUrl,
            })
            .from(users)
            .innerJoin(person, eq(users.personId, person.id))
            .where(eq(users.id, request.authenticatedUser!.userId))
            .limit(1);
        if (!profile) {
            MakeHttpResponse(response, 'Patient profile not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'Patient profile retrieved.', false, profile, 200);
    }

    /** Updates the authenticated patient's own person row and display name. */
    static async updateMyProfile(request: Request, response: Response): Promise<void> {
        const result = validatePatientProfile(request.body);
        if (result.errors) {
            MakeHttpResponse(response, 'Please correct the highlighted fields.', true, result.errors, 400);
            return;
        }
        const data = result.data;
        if (Boolean(data.province) !== Boolean(data.cityMunicipality)) {
            MakeHttpResponse(
                response,
                'Select both a province and city or municipality.',
                true,
                { cityMunicipality: 'Choose a matching province and city or municipality.' },
                400,
            );
            return;
        }
        if (data.province && data.cityMunicipality) {
            const location = await dbConnection.execute(
                sql`select 1 from ph_municipalities m join ph_provinces p on p.province_id=m.province_id where p.province_name=${data.province} and m.municipality_name=${data.cityMunicipality} limit 1`,
            );
            if (!location.rows[0]) {
                MakeHttpResponse(
                    response,
                    'Select a matching province and city or municipality.',
                    true,
                    { cityMunicipality: 'Choose a city or municipality in the selected province.' },
                    400,
                );
                return;
            }
        }
        const updated = await dbConnection.transaction(async (transaction) => {
            const [account] = await transaction
                .select({ personId: users.personId })
                .from(users)
                .where(eq(users.id, request.authenticatedUser!.userId))
                .limit(1);
            if (!account?.personId) return false;
            const [savedPerson] = await transaction
                .update(person)
                .set({
                    ...data,
                    firstName: data.firstName!,
                    lastName: data.lastName!,
                    dateOfBirth: data.dateOfBirth!,
                    country: data.country!,
                    gender: data.gender as 'male' | 'female' | 'not-specified' | null,
                    updatedAt: new Date(),
                })
                .where(eq(person.id, account.personId))
                .returning({ id: person.id });
            if (!savedPerson) return false;
            await transaction
                .update(users)
                .set({
                    displayName: `${data.firstName} ${data.lastName}`,
                    updatedAt: new Date(),
                })
                .where(eq(users.id, request.authenticatedUser!.userId));
            await transaction.execute(
                sql`update users set profile_completed=true where id=${request.authenticatedUser!.userId}`,
            );
            return true;
        });
        if (!updated) {
            MakeHttpResponse(response, 'Patient profile not found.', true, null, 404);
            return;
        }
        await PortalController.myProfile(request, response);
    }
    static async memberLookup(request: Request, response: Response): Promise<void> {
        const email = typeof request.query.email === 'string' ? request.query.email.trim().toLowerCase() : '';
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            MakeHttpResponse(response, 'Provide a valid email address.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select u.email_address as "email", p.first_name as "firstName", p.last_name as "lastName", r.code as role from users u join person p on p.id = u.person_id left join user_roles ur on ur.user_id = u.id and ur.deleted_at is null left join roles r on r.id = ur.role_id where lower(u.email_address) = ${email} and u.is_active = true and u.deleted_at is null limit 1`,
        );
        MakeHttpResponse(response, 'Member lookup completed.', false, result.rows[0] ?? null, 200);
    }

    /** Lists the selected facility's doctors, nurses, staff, receptionists, and administrators. */
    static async members(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const page = pageValue(request.query.page, 1, Number.MAX_SAFE_INTEGER);
        const pageSize = pageValue(request.query.pageSize, 10, 100);
        const search = directorySearch(request.query.search);
        const role = memberRoleFilter(request.query.role);
        if (!facilityId) {
            MakeHttpResponse(response, 'A facility is required.', true, null, 400);
            return;
        }
        if (!page || !pageSize || search === undefined || role === undefined) {
            MakeHttpResponse(
                response,
                'page and pageSize must be positive integers, search must be at most 100 characters, and role must be valid.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const pattern = `%${search.toLowerCase()}%`;
        const offset = (page - 1) * pageSize;
        const result = await dbConnection.execute(
            sql`with directory as (select u.id, u.avatar_url as "avatarUrl", u.email_address as email, u.display_name as "displayName", p.first_name as "firstName", p.last_name as "lastName", r.code as role, d.specialization_id as "specializationId", coalesce(sf.created_at, df.created_at) as "addedAt" from users u join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id left join staff_facilities sf on sf.user_id = u.id and sf.facility_id = ${facilityId} and sf.is_active = true left join doctors d on d.user_id = u.id left join doctor_facilities df on df.doctor_id = d.id and df.facility_id = ${facilityId} and df.is_active = true where u.deleted_at is null and u.is_active = true and r.code in ('admin', 'nurse', 'staff', 'doctor') and (sf.id is not null or df.id is not null)) select *, count(*) over()::int as "totalCount" from directory where lower(concat_ws(' ', "firstName", "lastName", email, role)) like ${pattern} and (${role === ''} or role = ${role}) order by "lastName", "firstName" limit ${pageSize} offset ${offset}`,
        );
        MakeHttpResponse(
            response,
            'Facility members retrieved.',
            false,
            paginatedRows(result.rows, page, pageSize),
            200,
        );
    }

    /** Creates a facility member account and assignment for an administrator. */
    static async createMember(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const specializationId = positiveId(body.specializationId);
        const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
        const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const role = typeof body.role === 'string' ? body.role : '';
        if (
            !facilityId ||
            !firstName ||
            !lastName ||
            !/^\S+@\S+\.\S+$/.test(email) ||
            password.length < 8 ||
            !['admin', 'doctor', 'nurse', 'staff'].includes(role) ||
            (role === 'doctor' && !specializationId)
        ) {
            MakeHttpResponse(
                response,
                'Provide valid member details, role, and a specialization for doctors.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const [existing] = await dbConnection
            .select({ id: users.id, isActive: users.isActive, deletedAt: users.deletedAt })
            .from(users)
            .where(sql`lower(${users.emailAddress}) = ${email}`)
            .limit(1);
        if (existing && (!existing.isActive || existing.deletedAt)) {
            MakeHttpResponse(response, 'The email belongs to an unavailable account.', true, null, 409);
            return;
        }
        const [roleRecord] = await dbConnection
            .select({ id: roles.id })
            .from(roles)
            .where(eq(roles.code, role))
            .limit(1);
        if (!roleRecord) throw new Error('Requested role has not been seeded.');
        const existingRoles = existing
            ? await dbConnection
                  .select({ roleId: userRoles.roleId, code: roles.code })
                  .from(userRoles)
                  .innerJoin(roles, eq(userRoles.roleId, roles.id))
                  .where(and(eq(userRoles.userId, existing.id), isNull(userRoles.deletedAt)))
            : [];
        const hasRole = existingRoles.some((entry) => entry.roleId === roleRecord.id);
        if (existing && existingRoles.length > 0 && !hasRole) {
            MakeHttpResponse(
                response,
                `This email is already registered with the ${existingRoles[0].code} role. A user can have only one role.`,
                true,
                null,
                409,
            );
            return;
        }
        const saved = await dbConnection.transaction(async (transaction) => {
            let userId = existing?.id;
            if (!userId) {
                const [savedPerson] = await transaction
                    .insert(person)
                    .values({
                        firstName,
                        lastName,
                        dateOfBirth: '1900-01-01',
                        country: 'PH',
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    })
                    .returning({ id: person.id });
                const [savedUser] = await transaction
                    .insert(users)
                    .values({
                        emailAddress: email,
                        passwordHash: await PasswordHelper.hash(password),
                        isActive: true,
                        displayName: `${firstName} ${lastName}`,
                        personId: savedPerson.id,
                        createdAt: new Date(),
                    })
                    .returning({ id: users.id });
                userId = savedUser.id;
            }
            if (!existing || !hasRole)
                await transaction.insert(userRoles).values({ userId, roleId: roleRecord.id, createdAt: new Date() });
            if (role === 'doctor') {
                let [doctor] = await transaction
                    .select({ id: doctors.id })
                    .from(doctors)
                    .where(eq(doctors.userId, userId!))
                    .limit(1);
                if (!doctor)
                    [doctor] = await transaction
                        .insert(doctors)
                        .values({ userId, specializationId: specializationId!, isActive: true, createdAt: new Date() })
                        .returning({ id: doctors.id });
                await transaction
                    .insert(doctorFacilities)
                    .values({
                        doctorId: doctor.id,
                        facilityId,
                        isActive: true,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    })
                    .onConflictDoNothing();
            } else
                await transaction
                    .insert(staffFacilities)
                    .values({ userId, facilityId, isActive: true, createdAt: new Date(), updatedAt: new Date() })
                    .onConflictDoNothing();
            await createNotification(
                {
                    scope: 'facility',
                    facilityId,
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'facility-member.created',
                    title: 'A team member was added',
                    body: `A ${role} joined this facility.`,
                    resourceType: 'member',
                    resourceId: String(userId),
                    invalidates: ['admin.members', 'admin.directory', 'root.directory'],
                },
                transaction,
            );
            return userId!;
        });
        if (!existing)
            void sendFacilityMemberWelcomeEmail(email, `${firstName} ${lastName}`, facilityId).catch(() => undefined);
        MakeHttpResponse(
            response,
            existing
                ? 'Existing account found; its facility assignment was added.'
                : 'Member created and assigned to this facility.',
            false,
            { id: String(saved), existingAccount: !!existing },
            existing ? 200 : 201,
        );
    }

    /** Updates basic details for a member who is assigned to the selected facility. */
    static async updateMember(request: Request, response: Response): Promise<void> {
        const userId = positiveId(request.params.userId);
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
        const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
        if (!userId || !facilityId || !firstName || !lastName) {
            MakeHttpResponse(response, 'Provide a member, facility, first name, and last name.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const membership = await dbConnection.execute(
            sql`select 1 from staff_facilities where user_id = ${userId} and facility_id = ${facilityId} and is_active = true union all select 1 from doctor_facilities df join doctors d on d.id = df.doctor_id where d.user_id = ${userId} and df.facility_id = ${facilityId} and df.is_active = true limit 1`,
        );
        if (!membership.rows[0]) {
            MakeHttpResponse(response, 'Member is not assigned to this facility.', true, null, 404);
            return;
        }
        // Names are global to the person: refuse when the member also works at a facility this actor cannot manage.
        const assignments = await dbConnection.execute(
            sql`select sf.facility_id as "facilityId" from staff_facilities sf where sf.user_id = ${userId} and sf.is_active = true union select df.facility_id from doctor_facilities df join doctors d on d.id = df.doctor_id where d.user_id = ${userId} and df.is_active = true`,
        );
        for (const assignment of assignments.rows as Array<{ facilityId: number }>) {
            if (
                Number(assignment.facilityId) !== facilityId &&
                !(await canManageFacility(request, Number(assignment.facilityId)))
            ) {
                MakeHttpResponse(
                    response,
                    'This member also works at another facility. Ask root to rename them.',
                    true,
                    null,
                    403,
                );
                return;
            }
        }
        const [account] = await dbConnection
            .select({ personId: users.personId })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1);
        const personId = account?.personId;
        if (!personId) {
            MakeHttpResponse(response, 'Member was not found.', true, null, 404);
            return;
        }
        await dbConnection.transaction(async (transaction) => {
            await transaction
                .update(person)
                .set({ firstName, lastName, updatedAt: new Date() })
                .where(eq(person.id, personId));
            await transaction
                .update(users)
                .set({ displayName: `${firstName} ${lastName}`, updatedAt: new Date() })
                .where(eq(users.id, userId));
            await createNotification(
                {
                    scope: 'facility',
                    facilityId,
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'facility-member.updated',
                    title: 'A team member was updated',
                    body: 'Member details changed.',
                    resourceType: 'member',
                    resourceId: String(userId),
                    invalidates: ['admin.members', 'admin.directory', 'root.directory'],
                },
                transaction,
            );
        });
        MakeHttpResponse(response, 'Member updated.', false, null, 200);
    }

    /** Removes one facility assignment without deleting the member account. */
    static async removeMember(request: Request, response: Response): Promise<void> {
        const userId = positiveId(request.params.userId);
        const facilityId = positiveId(request.query.facilityId);
        if (!userId || !facilityId) {
            MakeHttpResponse(response, 'Provide a valid member and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const membership = await dbConnection.execute(
            sql`select r.code as role from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where u.id = ${userId} and u.deleted_at is null and u.is_active = true limit 1`,
        );
        const member = membership.rows[0] as { role: string } | undefined;
        if (!member || !['admin', 'doctor', 'nurse', 'staff'].includes(String(member.role))) {
            MakeHttpResponse(response, 'Member was not found.', true, null, 404);
            return;
        }
        let removed;
        try {
            removed = await dbConnection.transaction(async (tx) => {
                let result;
                await assertFacilityKeepsAdministrator(tx, facilityId, [userId], request.authenticatedUser!.role);
                if (member.role !== 'doctor')
                    result = await tx.execute(
                        sql`delete from staff_facilities where user_id = ${userId} and facility_id = ${facilityId}`,
                    );
                else {
                    await assertNoOpenDoctorVisits(tx, [userId], facilityId);
                    result = await tx.execute(
                        sql`delete from doctor_facilities where facility_id = ${facilityId} and doctor_id in (select id from doctors where user_id = ${userId})`,
                    );
                }
                if (result.rowCount)
                    await createNotification(
                        {
                            scope: 'facility',
                            facilityId,
                            actorUserId: request.authenticatedUser!.userId,
                            type: 'facility-member.removed',
                            title: 'A team member was removed',
                            body: 'Facility access changed.',
                            resourceType: 'member',
                            resourceId: String(userId),
                            invalidates: ['admin.members', 'admin.directory', 'root.directory'],
                        },
                        tx,
                    );
                return result;
            });
        } catch (error) {
            if (error instanceof ScheduleError) {
                MakeHttpResponse(response, error.message, true, null, error.status);
                return;
            }
            throw error;
        }
        if (removed.rowCount === 0) {
            MakeHttpResponse(response, 'Member is not assigned to this facility.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'Member removed from this facility.', false, null, 200);
    }

    /** Removes up to 100 selected member assignments from one authorized facility without deleting accounts. */
    static async removeMembers(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const userIds = Array.isArray(body.userIds) ? body.userIds.map(positiveId) : [];
        if (!facilityId || userIds.length === 0 || userIds.length > 100 || userIds.some((id) => !id)) {
            MakeHttpResponse(
                response,
                'Provide an authorized facility and between 1 and 100 members.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const ids = userIds as number[];
        try {
            await dbConnection.transaction(async (transaction) => {
                await assertFacilityKeepsAdministrator(transaction, facilityId, ids, request.authenticatedUser!.role);
                await assertNoOpenDoctorVisits(transaction, ids, facilityId);
                await transaction
                    .delete(staffFacilities)
                    .where(and(eq(staffFacilities.facilityId, facilityId), inArray(staffFacilities.userId, ids)));
                const doctorIds = await transaction
                    .select({ id: doctors.id })
                    .from(doctors)
                    .where(inArray(doctors.userId, ids));
                if (doctorIds.length > 0)
                    await transaction.delete(doctorFacilities).where(
                        and(
                            eq(doctorFacilities.facilityId, facilityId),
                            inArray(
                                doctorFacilities.doctorId,
                                doctorIds.map((doctor) => doctor.id),
                            ),
                        ),
                    );
                await createNotification(
                    {
                        scope: 'facility',
                        facilityId,
                        actorUserId: request.authenticatedUser!.userId,
                        type: 'facility-member.removed',
                        title: 'Team members were removed',
                        body: 'Facility access changed.',
                        resourceType: 'member',
                        resourceId: String(ids[0]),
                        invalidates: ['admin.members', 'admin.directory', 'root.directory'],
                    },
                    transaction,
                );
            });
        } catch (error) {
            if (error instanceof ScheduleError) {
                MakeHttpResponse(response, error.message, true, null, error.status);
                return;
            }
            throw error;
        }
        MakeHttpResponse(response, 'Selected member assignments removed from this facility.', false, null, 200);
    }

    /** Lists active facilities explicitly assigned to the current administrator or doctor. */
    static async myFacilities(request: Request, response: Response): Promise<void> {
        const user = request.authenticatedUser!;
        if (user.role === 'root') {
            const result = await dbConnection
                .select({
                    id: facilities.id,
                    name: facilities.name,
                    address: facilities.address,
                    cityMunicipality: facilities.cityMunicipality,
                    province: facilities.province,
                    organizationId: facilities.organizationId,
                })
                .from(facilities)
                .where(eq(facilities.isActive, true))
                .orderBy(asc(facilities.name));
            MakeHttpResponse(response, 'All active facilities retrieved.', false, result, 200);
            return;
        }
        if (user.role === 'admin' || user.role === 'staff' || user.role === 'nurse') {
            const result = await dbConnection
                .select({
                    id: facilities.id,
                    name: facilities.name,
                    address: facilities.address,
                    cityMunicipality: facilities.cityMunicipality,
                    province: facilities.province,
                    organizationId: facilities.organizationId,
                })
                .from(staffFacilities)
                .innerJoin(facilities, eq(staffFacilities.facilityId, facilities.id))
                .where(
                    and(
                        eq(staffFacilities.userId, user.userId),
                        eq(staffFacilities.isActive, true),
                        eq(facilities.isActive, true),
                    ),
                )
                .orderBy(asc(facilities.name));
            MakeHttpResponse(response, 'Assigned facilities retrieved.', false, result, 200);
            return;
        }
        if (user.role === 'doctor') {
            const result = await dbConnection
                .select({
                    id: facilities.id,
                    name: facilities.name,
                    address: facilities.address,
                    cityMunicipality: facilities.cityMunicipality,
                    province: facilities.province,
                    organizationId: facilities.organizationId,
                })
                .from(doctorFacilities)
                .innerJoin(doctors, eq(doctorFacilities.doctorId, doctors.id))
                .innerJoin(facilities, eq(doctorFacilities.facilityId, facilities.id))
                .where(
                    and(
                        eq(doctors.userId, user.userId),
                        eq(doctorFacilities.isActive, true),
                        eq(facilities.isActive, true),
                    ),
                )
                .orderBy(asc(facilities.name));
            MakeHttpResponse(response, 'Assigned facilities retrieved.', false, result, 200);
            return;
        }
        response.status(403).json({ message: 'This role does not have facility switching access.' });
    }

    /** Registers a patient without exposing privileged user provisioning. */
    static async registerPatient(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
        const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const agreement = body.agreement === 'on' || body.agreement === true;
        if (!agreement || !consumeCaptcha(body.captchaToken, body.captchaAnswer)) {
            MakeHttpResponse(
                response,
                'Accept the User Agreement and Privacy Policy and complete human verification.',
                true,
                null,
                400,
            );
            return;
        }
        const dateOfBirth = calendarDate(body.dateOfBirth) ?? '';
        if (
            !firstName ||
            !lastName ||
            !dateOfBirth ||
            !/^\S+@\S+\.\S+$/.test(email) ||
            password.length < 8 ||
            password.length > 256
        ) {
            MakeHttpResponse(
                response,
                'Provide a name, date of birth, valid email, and password of at least 8 characters.',
                true,
                null,
                400,
            );
            return;
        }
        const [existing] = await dbConnection
            .select({ id: users.id })
            .from(users)
            .where(sql`lower(${users.emailAddress}) = ${email}`)
            .limit(1);
        if (existing) {
            MakeHttpResponse(
                response,
                'This email is already registered. Please sign in with the existing account.',
                true,
                null,
                409,
            );
            return;
        }
        const [patientRole] = await dbConnection
            .select({ id: roles.id })
            .from(roles)
            .where(eq(roles.code, 'patient'))
            .limit(1);
        if (!patientRole) throw new Error('Patient role has not been seeded.');
        const accountId = await dbConnection
            .transaction(async (transaction) => {
                const [savedPerson] = await transaction
                    .insert(person)
                    .values({
                        firstName,
                        lastName,
                        dateOfBirth,
                        country: 'PH',
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    })
                    .returning({ id: person.id });
                const [savedUser] = await transaction
                    .insert(users)
                    .values({
                        emailAddress: email,
                        passwordHash: await PasswordHelper.hash(password),
                        isActive: true,
                        displayName: `${firstName} ${lastName}`,
                        personId: savedPerson.id,
                        createdAt: new Date(),
                    })
                    .returning({ id: users.id });
                await transaction.execute(sql`update users set profile_completed=false where id=${savedUser.id}`);
                await transaction
                    .insert(userRoles)
                    .values({ userId: Number(savedUser.id), roleId: patientRole.id, createdAt: new Date() });
                await createNotification(
                    {
                        scope: 'root',
                        type: 'patient.registered',
                        title: 'A user was added',
                        body: 'A new patient account was created.',
                        resourceType: 'user',
                        resourceId: String(savedUser.id),
                        invalidates: ['root.directory', 'root.overview'],
                    },
                    transaction,
                );
                return savedUser.id;
            })
            .catch((error: unknown) => {
                if (isUniqueViolation(error)) return null;
                throw error;
            });
        if (accountId === null) {
            MakeHttpResponse(
                response,
                'This email is already registered. Please sign in with the existing account.',
                true,
                null,
                409,
            );
            return;
        }
        void sendRegistrationWelcomeEmail(email, `${firstName} ${lastName}`).catch(() => undefined);
        MakeHttpResponse(
            response,
            'Patient account created. You can now sign in.',
            false,
            { id: String(accountId), email },
            201,
        );
    }

    /** Provides privacy-safe active specialization suggestions for Find Care. */
    static async publicSpecializationSuggestions(request: Request, response: Response): Promise<void> {
        const query = directorySearch(request.query.q);
        if (query === undefined) {
            MakeHttpResponse(response, 'Provide a search term of at most 100 characters.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select name from specializations where is_active=true and lower(name) like ${`%${query.toLowerCase()}%`} order by name limit 100`,
        );
        MakeHttpResponse(response, 'Specialization suggestions retrieved.', false, result.rows, 200);
    }

    /** Provides active specializations represented by doctors at one authorized facility. */
    static async facilitySpecializationSuggestions(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const query = directorySearch(request.query.q);
        if (!facilityId || query === undefined) {
            MakeHttpResponse(
                response,
                'Provide an authorized facility and a search term of at most 100 characters.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(
            sql`select distinct s.name from specializations s join doctors d on d.specialization_id = s.id and d.is_active = true join users u on u.id = d.user_id and u.deleted_at is null join doctor_facilities df on df.doctor_id = d.id and df.facility_id = ${facilityId} and df.is_active = true where s.is_active = true and lower(s.name) like ${`%${query.toLowerCase()}%`} order by s.name limit 100`,
        );
        MakeHttpResponse(response, 'Facility specialization suggestions retrieved.', false, result.rows, 200);
    }

    /** Lists active facilities for the authenticated booking journey. */
    static async listFacilities(_request: Request, response: Response): Promise<void> {
        const result = await bookableFacilities().orderBy(asc(facilities.name));
        MakeHttpResponse(response, 'Facilities retrieved.', false, result, 200);
    }

    /** Returns the patient's most recently visited facilities that still accept appointment requests. */
    static async listPreviouslyVisitedFacilities(request: Request, response: Response): Promise<void> {
        const visits = dbConnection
            .select({
                facilityId: appointments.facilityId,
                lastVisit: max(appointments.appointmentDate).as('last_visit'),
            })
            .from(appointments)
            .where(
                and(
                    eq(appointments.patientUserId, request.authenticatedUser!.userId),
                    eq(appointments.status, 'completed'),
                    isNull(appointments.deletedAt),
                ),
            )
            .groupBy(appointments.facilityId)
            .as('visits');
        const eligible = bookableFacilities().as('bookable_facilities');
        const result = await dbConnection
            .select({ id: eligible.id, name: eligible.name })
            .from(visits)
            .innerJoin(eligible, eq(eligible.id, visits.facilityId))
            .orderBy(desc(visits.lastVisit), asc(eligible.name), asc(eligible.id))
            .limit(5);
        response.setHeader('Cache-Control', 'no-store');
        MakeHttpResponse(response, 'Previously visited facilities retrieved.', false, result, 200);
    }

    /** Lists active doctors assigned to one facility for the patient booking journey. */
    static async listFacilityDoctors(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.params.facilityId);
        if (!facilityId) {
            MakeHttpResponse(response, 'Provide a valid facility.', true, null, 400);
            return;
        }
        const result = await dbConnection
            .select({
                id: doctors.id,
                firstName: person.firstName,
                lastName: person.lastName,
                specialization: specializations.name,
            })
            .from(doctorFacilities)
            .innerJoin(facilities, and(eq(facilities.id, doctorFacilities.facilityId), eq(facilities.isActive, true)))
            .innerJoin(doctors, and(eq(doctors.id, doctorFacilities.doctorId), eq(doctors.isActive, true)))
            .innerJoin(users, and(eq(users.id, doctors.userId), eq(users.isActive, true), isNull(users.deletedAt)))
            .innerJoin(person, eq(person.id, users.personId))
            .innerJoin(
                specializations,
                and(eq(specializations.id, doctors.specializationId), eq(specializations.isActive, true)),
            )
            .where(and(eq(doctorFacilities.facilityId, facilityId), eq(doctorFacilities.isActive, true)))
            .orderBy(asc(person.lastName), asc(person.firstName));
        MakeHttpResponse(response, 'Facility doctors retrieved.', false, result, 200);
    }

    /** Lists privacy-safe summaries for every active facility in the connected care network. */
    static async networkFacilities(request: Request, response: Response): Promise<void> {
        const requestedPage = Number(request.query.page);
        const requestedPageSize = Number(request.query.pageSize);
        const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
        const pageSize =
            Number.isInteger(requestedPageSize) && requestedPageSize > 0 && requestedPageSize <= 100
                ? requestedPageSize
                : 24;
        const patientCity = typeof request.query.prioritizeCity === 'string' ? request.query.prioritizeCity.trim() : '';
        const cityPriority = patientCity.length <= 255 ? patientCity : '';
        const requestedSearch = typeof request.query.search === 'string' ? request.query.search.trim() : '';
        const search = requestedSearch.slice(0, 100);
        const searchPattern = `%${search}%`;
        const facilityType = typeof request.query.type === 'string' ? request.query.type.trim().slice(0, 255) : '';
        const cityValue = typeof request.query.city === 'string' ? request.query.city.trim().slice(0, 511) : '';
        const [cityMunicipality = '', province = ''] = cityValue.split('|', 2);
        const requestedSpecializations =
            typeof request.query.specializations === 'string' ? request.query.specializations : '';
        const selectedSpecializations = requestedSpecializations
            .split('|')
            .map((value) => value.trim())
            .filter(
                (value, index, values) => value.length > 0 && value.length <= 255 && values.indexOf(value) === index,
            )
            .slice(0, 20);
        const specializationFilter = selectedSpecializations.length
            ? sql`and exists (
                select 1
                from doctor_facilities filtered_df
                join doctors filtered_d on filtered_d.id = filtered_df.doctor_id and filtered_d.is_active = true
                join users filtered_u on filtered_u.id = filtered_d.user_id and filtered_u.is_active = true and filtered_u.deleted_at is null
                join specializations filtered_s on filtered_s.id = filtered_d.specialization_id and filtered_s.is_active = true
                where filtered_df.facility_id = f.id and filtered_df.is_active = true
                    and (${sql.join(
                        selectedSpecializations.map((value) => sql`filtered_s.name = ${value}`),
                        sql` or `,
                    )})
            )`
            : sql``;
        const offset = (page - 1) * pageSize;
        const [result, countResult] = await Promise.all([
            dbConnection.execute(
                sql`select f.id, f.name, ft.name as "facilityType", f.address, f.city_municipality as "cityMunicipality", f.province,
                    count(distinct d.id) filter (where du.id is not null)::int as "doctorCount",
                    coalesce(array_agg(distinct s.name) filter (where s.id is not null), array[]::text[]) as specializations
                from facilities f
                join facility_types ft on ft.id = f.facility_type_id
                left join doctor_facilities df on df.facility_id = f.id and df.is_active = true
                left join doctors d on d.id = df.doctor_id and d.is_active = true
                left join users du on du.id = d.user_id and du.is_active = true and du.deleted_at is null
                left join specializations s on s.id = d.specialization_id and s.is_active = true
                where f.is_active = true
                    and (${facilityType} = '' or ft.name = ${facilityType})
                    and (${cityMunicipality} = '' or (f.city_municipality = ${cityMunicipality} and f.province = ${province}))
                    ${specializationFilter}
                    and (${search} = '' or f.name ilike ${searchPattern} or f.address ilike ${searchPattern}
                        or f.city_municipality ilike ${searchPattern} or f.province ilike ${searchPattern}
                        or s.name ilike ${searchPattern})
                group by f.id, ft.id, ft.name
                having count(distinct d.id) filter (where du.id is not null and s.id is not null) > 0
                order by case when ${cityPriority} <> '' and lower(f.city_municipality) = lower(${cityPriority}) then 0 else 1 end, f.name, f.id
                limit ${pageSize} offset ${offset}`,
            ),
            dbConnection.execute(sql`
                select count(distinct f.id)::int as total
                from facilities f
                join facility_types ft on ft.id = f.facility_type_id
                left join doctor_facilities df on df.facility_id = f.id and df.is_active = true
                left join doctors d on d.id = df.doctor_id and d.is_active = true
                left join users du on du.id = d.user_id and du.is_active = true and du.deleted_at is null
                left join specializations s on s.id = d.specialization_id and s.is_active = true
                where f.is_active = true
                    and exists (
                        select 1
                        from doctor_facilities eligible_df
                        join doctors eligible_d on eligible_d.id = eligible_df.doctor_id and eligible_d.is_active = true
                        join users eligible_u on eligible_u.id = eligible_d.user_id and eligible_u.is_active = true and eligible_u.deleted_at is null
                        join specializations eligible_s on eligible_s.id = eligible_d.specialization_id and eligible_s.is_active = true
                        where eligible_df.facility_id = f.id and eligible_df.is_active = true
                    )
                    and (${facilityType} = '' or ft.name = ${facilityType})
                    and (${cityMunicipality} = '' or (f.city_municipality = ${cityMunicipality} and f.province = ${province}))
                    ${specializationFilter}
                    and (${search} = '' or f.name ilike ${searchPattern} or f.address ilike ${searchPattern}
                        or f.city_municipality ilike ${searchPattern} or f.province ilike ${searchPattern}
                        or s.name ilike ${searchPattern})
            `),
        ]);
        const total = Number((countResult.rows[0] as { total?: number } | undefined)?.total ?? 0);
        MakeHttpResponse(
            response,
            'Network facilities retrieved.',
            false,
            { items: result.rows, page, pageSize, total, hasMore: offset + result.rows.length < total },
            200,
        );
    }

    /** Returns privacy-safe filter options for the active public facility network. */
    static async networkFacilityFilters(_request: Request, response: Response): Promise<void> {
        const [types, specialties, cities] = await Promise.all([
            dbConnection.execute(
                sql`select distinct ft.name from facilities f join facility_types ft on ft.id = f.facility_type_id where f.is_active = true order by ft.name`,
            ),
            dbConnection.execute(
                sql`select distinct s.name from facilities f join doctor_facilities df on df.facility_id = f.id and df.is_active = true join doctors d on d.id = df.doctor_id and d.is_active = true join users u on u.id = d.user_id and u.is_active = true and u.deleted_at is null join specializations s on s.id = d.specialization_id and s.is_active = true where f.is_active = true order by s.name`,
            ),
            dbConnection.execute(
                sql`select distinct city_municipality as "cityMunicipality", province from facilities where is_active = true and city_municipality is not null and province is not null order by province, city_municipality`,
            ),
        ]);
        MakeHttpResponse(
            response,
            'Network filter options retrieved.',
            false,
            { types: types.rows, specialties: specialties.rows, cities: cities.rows },
            200,
        );
    }

    /** Returns one active facility's privacy-safe information and active doctor directory. */
    private static async networkFacilityDetails(
        request: Request,
        response: Response,
        audience: 'Public' | 'Patient',
    ): Promise<void> {
        const facilityId = positiveId(request.params.id);
        if (!facilityId) {
            MakeHttpResponse(response, 'Provide a valid facility.', true, null, 400);
            return;
        }
        const facility = await dbConnection.execute(sql`
            select f.id, f.name, ft.name as "facilityType", f.address,
                f.city_municipality as "cityMunicipality", f.province,
                f.mobile_number as "mobileNumber", f.landline_number as "landlineNumber",
                f.email_address as "emailAddress", f.open_time as "openTime", f.closing_time as "closingTime"
            from facilities f
            join facility_types ft on ft.id = f.facility_type_id
            where f.id = ${facilityId} and f.is_active = true
            limit 1
        `);
        if (!facility.rows[0]) {
            MakeHttpResponse(response, 'The facility is not available.', true, null, 404);
            return;
        }
        const doctors = await dbConnection.execute(sql`
            select d.id, concat_ws(' ', p.first_name, p.last_name) as name, s.name as specialization
            from doctor_facilities df
            join doctors d on d.id = df.doctor_id and d.is_active = true
            join users u on u.id = d.user_id and u.is_active = true and u.deleted_at is null
            join person p on p.id = u.person_id
            join specializations s on s.id = d.specialization_id and s.is_active = true
            where df.facility_id = ${facilityId} and df.is_active = true
            order by p.last_name, p.first_name, d.id
        `);
        MakeHttpResponse(
            response,
            `${audience} facility details retrieved.`,
            false,
            { ...facility.rows[0], doctors: doctors.rows },
            200,
        );
    }

    /** Returns one active facility's privacy-safe information for public network visitors. */
    static async publicFacilityDetails(request: Request, response: Response): Promise<void> {
        await PortalController.networkFacilityDetails(request, response, 'Public');
    }

    /** Returns one active facility's privacy-safe information and active doctor directory for patients. */
    static async patientFacilityDetails(request: Request, response: Response): Promise<void> {
        await PortalController.networkFacilityDetails(request, response, 'Patient');
    }

    /** Searches only the selected active facility in categories authorized for the operational role. */
    static async searchOperational(request: Request, response: Response): Promise<void> {
        const user = request.authenticatedUser!;
        const category = typeof request.query.type === 'string' ? request.query.type : '';
        const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
        const facilityId = positiveId(request.query.facilityId);
        if (!canSearchCategory(user.role, category)) {
            MakeHttpResponse(response, 'This search category is not available to your role.', true, null, 403);
            return;
        }
        if (!facilityId || query.length < 3 || query.length > 100) {
            MakeHttpResponse(
                response,
                'Provide an active facility and a search of 3 to 100 characters.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const [activeFacility] = await dbConnection
            .select({ id: facilities.id })
            .from(facilities)
            .where(and(eq(facilities.id, facilityId), eq(facilities.isActive, true)))
            .limit(1);
        if (!activeFacility) {
            MakeHttpResponse(response, 'The selected facility is not active.', true, null, 404);
            return;
        }
        const pattern = `%${query.toLowerCase()}%`;
        const queries: Record<string, ReturnType<typeof sql>> = {
            appointment: sql`select a.id, a.reference_code as "referenceCode", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, concat_ws(' ', pp.first_name, pp.last_name) as "patientName", concat_ws(' ', dp.first_name, dp.last_name) as "doctorName" from appointments a join users pu on pu.id = a.patient_user_id join person pp on pp.id = pu.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id where a.facility_id = ${facilityId} and a.deleted_at is null and lower(concat_ws(' ', a.reference_code, a.status, pp.first_name, pp.last_name, dp.first_name, dp.last_name, a.appointment_date::text)) like ${pattern} order by a.appointment_date desc, a.appointment_time desc limit 50`,
            patient: sql`select u.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", count(a.id)::int as "appointmentCount", max(a.appointment_date) as "lastAppointmentDate" from appointments a join users u on u.id = a.patient_user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'patient' where a.facility_id = ${facilityId} and a.deleted_at is null group by u.id, u.avatar_url, p.first_name, p.last_name having lower(concat_ws(' ', p.first_name, p.last_name)) like ${pattern} order by p.last_name, p.first_name limit 50`,
            doctor: sql`select d.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", s.name as specialization from doctor_facilities df join doctors d on d.id = df.doctor_id and d.is_active = true join users u on u.id = d.user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join specializations s on s.id = d.specialization_id where df.facility_id = ${facilityId} and df.is_active = true and lower(concat_ws(' ', p.first_name, p.last_name, s.name)) like ${pattern} order by p.last_name, p.first_name limit 50`,
            specialization: sql`select d.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", s.name as specialization from doctor_facilities df join doctors d on d.id = df.doctor_id and d.is_active = true join users u on u.id = d.user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join specializations s on s.id = d.specialization_id where df.facility_id = ${facilityId} and df.is_active = true and lower(s.name) like ${pattern} order by s.name, p.last_name, p.first_name limit 50`,
            nurse: sql`select u.id, p.first_name as "firstName", p.last_name as "lastName" from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'nurse' where sf.facility_id = ${facilityId} and sf.is_active = true and lower(concat_ws(' ', p.first_name, p.last_name)) like ${pattern} order by p.last_name, p.first_name limit 50`,
            staff: sql`select u.id, p.first_name as "firstName", p.last_name as "lastName" from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'staff' where sf.facility_id = ${facilityId} and sf.is_active = true and lower(concat_ws(' ', p.first_name, p.last_name)) like ${pattern} order by p.last_name, p.first_name limit 50`,
        };
        const result = await dbConnection.execute(queries[category]!);
        MakeHttpResponse(response, 'Facility search completed.', false, result.rows, 200);
    }

    /** Searches doctors or facilities for the patient-side search. */
    static async searchDirectory(request: Request, response: Response): Promise<void> {
        const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
        const type =
            request.query.type === 'facility' ? 'facility' : request.query.type === 'doctor' ? 'doctor' : undefined;
        if (!type || (query.length > 0 && query.length < 3)) {
            MakeHttpResponse(
                response,
                'Provide a valid search type and either an empty search or at least three characters.',
                true,
                null,
                400,
            );
            return;
        }
        const pattern = `%${query}%`;
        const specializationOnly = request.query.specializationOnly === 'true';
        const keywordIsDoctor = query.toLowerCase() === 'doctor';
        const keywordIsFacility = query.toLowerCase() === 'facility';
        const result =
            type === 'doctor'
                ? await dbConnection.execute(
                      sql`select d.id, f.id as "facilityId", concat_ws(' ', p.first_name, p.last_name) as "doctorName", s.name as specialization, f.name as facilities from doctors d join specializations s on s.id = d.specialization_id and s.is_active = true join users u on u.id = d.user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join doctor_facilities df on df.doctor_id = d.id and coalesce(df.is_active, true) = true join facilities f on f.id = df.facility_id and coalesce(f.is_active, true) = true where coalesce(d.is_active, true) = true and (${specializationOnly} or concat_ws(' ', p.first_name, p.last_name) ilike ${pattern} or p.first_name ilike ${pattern} or p.last_name ilike ${pattern} or s.name ilike ${pattern} or ${keywordIsDoctor}) and (not ${specializationOnly} or s.name ilike ${pattern}) order by p.last_name, p.first_name, f.name limit 50`,
                  )
                : await dbConnection.execute(
                      sql`select f.id, f.name as "facilityName", ft.name as "facilityType", concat_ws(', ', f.address, f.city_municipality) as address, f.mobile_number as "mobileNumber", f.landline_number as "landlineNumber", f.email_address as "emailAddress", f.open_time as "openTime", f.closing_time as "closingTime", coalesce(string_agg(distinct concat_ws(' ', p.first_name, p.last_name), ', ') filter (where p.id is not null), '') as doctors, coalesce(string_agg(distinct s.name, ', '), '') as specializations from facilities f join facility_types ft on ft.id = f.facility_type_id left join (doctor_facilities df join doctors d on d.id = df.doctor_id and d.is_active = true join users u2 on u2.id = d.user_id and u2.is_active = true and u2.deleted_at is null join specializations s on s.id = d.specialization_id and s.is_active = true join person p on p.id = u2.person_id) on df.facility_id = f.id and df.is_active = true where f.is_active = true and (f.name ilike ${pattern} or f.address ilike ${pattern} or f.city_municipality ilike ${pattern} or ${keywordIsFacility}) group by f.id, ft.id, ft.name, f.name, f.address, f.city_municipality, f.mobile_number, f.landline_number, f.email_address, f.open_time, f.closing_time order by f.name limit 50`,
                  );
        MakeHttpResponse(response, 'Search results retrieved.', false, result.rows, 200);
    }

    /** Searches active doctors or facilities using the public directory's explicit privacy-safe field allowlist. */
    static async searchPublicDirectory(request: Request, response: Response): Promise<void> {
        const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
        const type =
            request.query.type === 'facility' ? 'facility' : request.query.type === 'doctor' ? 'doctor' : undefined;
        if (!type || (query.length > 0 && query.length < 3)) {
            MakeHttpResponse(
                response,
                'Provide a valid search type and either an empty search or at least three characters.',
                true,
                null,
                400,
            );
            return;
        }
        const pattern = `%${query}%`;
        const specializationOnly = request.query.specializationOnly === 'true';
        const keywordIsDoctor = query.toLowerCase() === 'doctor';
        const keywordIsFacility = query.toLowerCase() === 'facility';
        const result =
            type === 'doctor'
                ? await dbConnection.execute(
                      sql`select d.id, f.id as "facilityId", concat_ws(' ', p.first_name, p.last_name) as "doctorName", s.name as specialization, f.name as facilities from doctors d join specializations s on s.id = d.specialization_id join users u on u.id = d.user_id join person p on p.id = u.person_id join doctor_facilities df on df.doctor_id = d.id and coalesce(df.is_active, true) = true join facilities f on f.id = df.facility_id and coalesce(f.is_active, true) = true where coalesce(d.is_active, true) = true and (${specializationOnly} or concat_ws(' ', p.first_name, p.last_name) ilike ${pattern} or p.first_name ilike ${pattern} or p.last_name ilike ${pattern} or s.name ilike ${pattern} or ${keywordIsDoctor}) and (not ${specializationOnly} or s.name ilike ${pattern}) order by p.last_name, p.first_name, f.name limit 50`,
                  )
                : await dbConnection.execute(
                      sql`select f.name as "facilityName", ft.name as "facilityType", concat_ws(', ', f.address, f.city_municipality) as address, coalesce(string_agg(distinct concat_ws(' ', p.first_name, p.last_name), ', ') filter (where p.id is not null), '') as doctors, coalesce(string_agg(distinct s.name, ', '), '') as specializations from facilities f join facility_types ft on ft.id = f.facility_type_id left join (doctor_facilities df join doctors d on d.id = df.doctor_id and d.is_active = true join users u2 on u2.id = d.user_id and u2.is_active = true and u2.deleted_at is null join specializations s on s.id = d.specialization_id and s.is_active = true join person p on p.id = u2.person_id) on df.facility_id = f.id and df.is_active = true where f.is_active = true and (f.name ilike ${pattern} or f.address ilike ${pattern} or f.city_municipality ilike ${pattern} or ${keywordIsFacility}) group by f.id, ft.id, ft.name, f.name, f.address, f.city_municipality order by f.name limit 50`,
                  );
        MakeHttpResponse(response, 'Public directory search completed.', false, result.rows, 200);
    }

    /** Lists schedules and assigned doctors at one facility for a selected date range. */
    static async listAvailability(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const from = typeof request.query.from === 'string' ? request.query.from : today();
        const to = typeof request.query.to === 'string' ? request.query.to : from;
        if (
            !facilityId ||
            !scheduleDate(from) ||
            !scheduleDate(to) ||
            to > appointmentBookingWindow().to ||
            from > to ||
            (new Date(to).getTime() - new Date(from).getTime()) / 86400000 > 366
        ) {
            MakeHttpResponse(response, 'Provide a valid facility and date range.', true, null, 400);
            return;
        }
        if (request.authenticatedUser!.role !== 'patient' && !(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        await ensureDoctorSchedules(facilityId, to);
        const doctorFilter = request.query.doctorId === undefined ? undefined : positiveId(request.query.doctorId);
        if (request.query.doctorId !== undefined && !doctorFilter) {
            MakeHttpResponse(response, 'Choose a valid doctor.', true, null, 400);
            return;
        }
        const excludeId =
            request.query.excludeAppointmentId === undefined
                ? undefined
                : positiveId(request.query.excludeAppointmentId);
        if (request.query.excludeAppointmentId !== undefined) {
            if (!excludeId) {
                MakeHttpResponse(response, 'Choose a valid appointment.', true, null, 400);
                return;
            }
            const owner = await dbConnection.execute(
                sql`select a.id from appointments a join doctors d on d.id=coalesce(a.attended_doctor_id,a.appointed_doctor_id) where a.id=${excludeId} and a.facility_id=${facilityId} and a.deleted_at is null and (${request.authenticatedUser!.role === 'patient'}=false or a.patient_user_id=${request.authenticatedUser!.userId}) and (${request.authenticatedUser!.role === 'doctor'}=false or d.user_id=${request.authenticatedUser!.userId}) limit 1`,
            );
            if (!owner.rows[0]) {
                MakeHttpResponse(response, 'Appointment was not found.', true, null, 404);
                return;
            }
        }
        if (request.query.slotView !== undefined && !['individual', 'block'].includes(String(request.query.slotView))) {
            MakeHttpResponse(response, 'Choose a valid availability view.', true, null, 400);
            return;
        }
        const result = await bookableAppointments(
            facilityId,
            from,
            to,
            excludeId,
            doctorFilter,
            request.query.slotView === 'individual',
        );
        MakeHttpResponse(response, 'Availability retrieved.', false, result, 200);
    }

    /** Returns the current patient's non-deleted appointments. */
    static async myAppointments(request: Request, response: Response): Promise<void> {
        const userId = request.authenticatedUser!.userId;
        if (request.query.view === 'history') {
            const {
                status = 'all',
                visit = 'all',
                from = '',
                to = '',
                order = 'schedule-desc',
                search = '',
            } = request.query;
            const page = Number(request.query.page ?? 1);
            if (
                !Number.isSafeInteger(page) ||
                page < 1 ||
                page > 1000000 ||
                typeof search !== 'string' ||
                search.length > 200 ||
                ![from, to].every(
                    (v) =>
                        typeof v === 'string' &&
                        (!v ||
                            (/^\d{4}-\d{2}-\d{2}$/.test(v) &&
                                !Number.isNaN(Date.parse(v)) &&
                                new Date(v).toISOString().slice(0, 10) === v)),
                )
            ) {
                MakeHttpResponse(response, 'Choose valid history filters.', true, null, 400);
                return;
            }
            const ordering =
                order === 'doctor-asc'
                    ? sql`dperson.last_name,dperson.first_name`
                    : order === 'doctor-desc'
                      ? sql`dperson.last_name desc,dperson.first_name desc`
                      : order === 'updated-asc'
                        ? sql`a.updated_at asc`
                        : order === 'updated-desc'
                          ? sql`a.updated_at desc`
                          : order === 'schedule-asc'
                            ? sql`a.appointment_date,a.appointment_time`
                            : sql`a.appointment_date desc,a.appointment_time desc`;
            const result = await dbConnection.execute(
                sql`select a.id,a.reference_code as "referenceCode",a.facility_id as "facilityId",a.appointed_doctor_id as "doctorId",a.appointment_date::text as "appointmentDate",a.appointment_time as "appointmentTime",a.updated_at as "updatedAt",a.status,a.is_followup as "isFollowup",f.name as "facilityName",dperson.first_name as "doctorFirstName",dperson.last_name as "doctorLastName",count(*) over()::int as total from appointments a join facilities f on f.id=a.facility_id join doctors d on d.id=a.appointed_doctor_id join users u on u.id=d.user_id join person dperson on dperson.id=u.person_id where a.patient_user_id=${userId} and a.deleted_at is null and (${status}='all' or a.status::text=${status}) and (${visit}='all' or coalesce(a.is_followup,false)=${visit === 'followup'}) and (nullif(${from},'')::date is null or a.appointment_date>=nullif(${from},'')::date) and (nullif(${to},'')::date is null or a.appointment_date<=nullif(${to},'')::date) and strpos(lower(concat_ws(' ',a.reference_code,f.name,'Dr.',dperson.first_name,dperson.last_name,a.appointment_date,a.appointment_time,to_char(a.appointment_time,'FMHH12:MI AM'),a.status)),lower(${search.trim()}))>0 order by ${ordering},a.id desc limit 5 offset ${(page - 1) * 5}`,
            );

            MakeHttpResponse(
                response,
                'Appointment history retrieved.',
                false,
                { rows: result.rows, total: Number(result.rows[0]?.total ?? 0) },
                200,
            );
            return;
        }
        if (request.query.view === 'upcoming') {
            const upcoming = await dbConnection.execute(sql`
                select id, status, "referenceCode", "appointmentDate", "appointmentTime", "facilityName"
                from (
                    select a.id, a.status, a.reference_code as "referenceCode",
                        a.appointment_date::text as "appointmentDate", a.appointment_time::text as "appointmentTime",
                        f.name as "facilityName",
                        row_number() over (partition by a.status order by a.appointment_date, a.appointment_time nulls last, a.id) as position
                    from appointments a join facilities f on f.id=a.facility_id
                    where a.patient_user_id=${userId} and a.deleted_at is null and a.status in ('pending','confirmed')
                      and a.appointment_date >= (now() at time zone 'Asia/Manila')::date
                      and (a.appointment_date > (now() at time zone 'Asia/Manila')::date
                           or a.appointment_time is null or a.appointment_time >= (now() at time zone 'Asia/Manila')::time)
                ) upcoming
                where position <= 4
                order by status, position
            `);
            response.setHeader('Cache-Control', 'private, no-store');
            MakeHttpResponse(response, 'Upcoming appointments retrieved.', false, upcoming.rows, 200);
            return;
        }
        const result = await dbConnection
            .select({
                id: appointments.id,
                referenceCode: appointments.referenceCode,
                facilityId: appointments.facilityId,
                doctorId: appointments.appointedDoctorId,
                appointmentDate: appointments.appointmentDate,
                appointmentTime: appointments.appointmentTime,
                updatedAt: appointments.updatedAt,
                status: appointments.status,
                facilityName: facilities.name,
                doctorFirstName: person.firstName,
                doctorLastName: person.lastName,
                patientComplaints: appointments.patientComplaints,
                isFollowup: appointments.isFollowup,
            })
            .from(appointments)
            .innerJoin(facilities, eq(appointments.facilityId, facilities.id))
            .innerJoin(doctors, eq(appointments.appointedDoctorId, doctors.id))
            .innerJoin(users, eq(doctors.userId, users.id))
            .innerJoin(person, eq(users.personId, person.id))
            .where(and(eq(appointments.patientUserId, userId), isNull(appointments.deletedAt)))
            .orderBy(desc(appointments.updatedAt), desc(appointments.id));
        MakeHttpResponse(response, 'Appointments retrieved.', false, result, 200);
    }

    /** Returns one patient-owned appointment by its non-guessable reference code. */
    static async myAppointmentDetails(request: Request, response: Response): Promise<void> {
        const referenceCode =
            typeof request.params.referenceCode === 'string' ? request.params.referenceCode.trim() : '';
        if (!referenceCode || referenceCode.length > 100) {
            MakeHttpResponse(response, 'Provide a valid appointment reference.', true, null, 400);
            return;
        }
        const result = await dbConnection
            .execute(
                sql`select a.id, a.reference_code as "referenceCode", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.duration_minutes as "durationMinutes",a.consultation_started_at as "consultationStartedAt",a.consultation_completed_at as "consultationCompletedAt", a.created_at as "requestedAt", a.arrived_at as "arrivedAt", a.cancelled_at as "cancelledAt", v.created_at as "intakeRecordedAt", a.status, a.is_followup as "isFollowup", a.patient_complaints as "patientComplaints", a.notes, a.cancel_reason as "cancelReason", a.reschedule_reason as "rescheduleReason", f.name as "facilityName", f.id as "facilityId", coalesce(a.attended_doctor_id,a.appointed_doctor_id) as "doctorId", nullif(concat_ws(', ', nullif(trim(f.address), ''), nullif(trim(f.city_municipality), ''), nullif(trim(f.province), '')), '') as "facilityAddress", concat_ws(' ', dp.first_name, dp.last_name) as "doctorName", s.name as specialization, ao.diagnosis, ao.prescription, v.heart_rate as "heartRate", v.blood_pressure as "bloodPressure", v.blood_oxygen_level as "bloodOxygenLevel", v.temperature, v.weight, v.blood_glucose as "bloodGlucose", v.alergies as allergies, coalesce(nullif(concat_ws(' ', vp.first_name, vp.last_name), ''), vu.display_name) as "vitalsRecordedBy" from appointments a join facilities f on f.id=a.facility_id join doctors d on d.id=a.appointed_doctor_id join users du on du.id=d.user_id join person dp on dp.id=du.person_id left join specializations s on s.id=d.specialization_id left join appointment_outcomes ao on ao.appointment_id=a.id left join lateral (select * from appointment_patient_vitals where appointment_id=a.id order by updated_at desc nulls last,id desc limit 1) v on true left join users vu on vu.id=v.user_id left join person vp on vp.id=vu.person_id where a.patient_user_id=${request.authenticatedUser!.userId} and a.reference_code=${referenceCode} and a.deleted_at is null limit 1`,
            )
            .then(decryptClinicalResult);
        MakeHttpResponse(
            response,
            result.rows[0] ? 'Appointment details retrieved.' : 'Appointment not found.',
            !result.rows[0],
            result.rows[0] ?? null,
            result.rows[0] ? 200 : 404,
        );
    }

    /** Creates a patient-owned appointment and optional recurrence preference. */
    static async createAppointment(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const doctorId = positiveId(body.doctorId);
        const referralId = typeof body.referralId === 'string' ? body.referralId : undefined;
        const validReferralId =
            body.referralId === undefined ||
            (referralId !== undefined &&
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(referralId));
        const appointmentDate = typeof body.appointmentDate === 'string' ? body.appointmentDate : '';
        const appointmentTime = typeof body.appointmentTime === 'string' ? body.appointmentTime : '';
        const recurrence = typeof body.recurrence === 'string' ? body.recurrence : undefined;
        const patientComplaints = appointmentComplaint(body.patientComplaints);
        const isFollowup = optionalBoolean(body.isFollowup);
        if (
            !validReferralId ||
            !facilityId ||
            !doctorId ||
            !scheduleDate(appointmentDate) ||
            appointmentDate > appointmentBookingWindow().to ||
            !/^\d{2}:\d{2}/.test(appointmentTime) ||
            patientComplaints === undefined ||
            isFollowup === undefined ||
            (recurrence && !['daily', 'weekly', 'monthly', 'yearly'].includes(recurrence))
        ) {
            MakeHttpResponse(
                response,
                'Provide a valid facility, doctor, date, time, optional complaint, and optional recurrence.',
                true,
                null,
                400,
            );
            return;
        }
        await ensureDoctorSchedules(facilityId, appointmentDate);
        const availableDoctor = await dbConnection.execute(
            sql`select 1 from doctor_schedules ds join doctor_facilities df on df.doctor_id = ds.doctor_id and df.facility_id = ds.facility_id and df.is_active = true join facilities f on f.id = ds.facility_id and f.is_active = true where ds.facility_id = ${facilityId} and ds.doctor_id = ${doctorId} and ds.scheduled_date = ${appointmentDate} and ${scheduleContainsTime(appointmentTime)} limit 1`,
        );
        if (!availableDoctor.rows[0]) {
            MakeHttpResponse(
                response,
                'Choose a doctor schedule available at the selected date and time.',
                true,
                null,
                422,
            );
            return;
        }
        const conflict = await dbConnection
            .execute(
                sql`select a.id, a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, f.name as "facilityName", p.first_name as "patientFirstName", p.last_name as "patientLastName", coalesce(nullif(dp.first_name, ''), '') as "doctorFirstName", coalesce(nullif(dp.last_name, ''), '') as "doctorLastName", s.name as "doctorSpecialization", a.reference_code as "referenceCode", a.notes from appointments a join facilities f on f.id = a.facility_id join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join doctors d on d.id = a.appointed_doctor_id left join users du on du.id = d.user_id left join person dp on dp.id = du.person_id left join specializations s on s.id = d.specialization_id where a.patient_user_id = ${request.authenticatedUser!.userId} and a.appointment_date = ${appointmentDate} and a.appointment_time = ${appointmentTime} and a.deleted_at is null and a.status in ('pending', 'confirmed', 'ongoing', 'completed') order by a.id desc limit 1`,
            )
            .then(decryptClinicalResult);
        if (conflict.rows[0]) {
            MakeHttpResponse(
                response,
                'An appointment already exists with the same schedule.',
                true,
                conflict.rows[0],
                409,
            );
            return;
        }
        const appointment = await dbConnection
            .transaction(async (transaction) => {
                const reservedSlot = await lockDoctorSchedule(
                    transaction,
                    facilityId,
                    doctorId,
                    appointmentDate,
                    appointmentTime,
                    request.authenticatedUser!.userId,
                );
                if (referralId)
                    await validateReferralBooking(
                        transaction,
                        referralId,
                        request.authenticatedUser!.userId,
                        facilityId,
                        doctorId,
                    );
                const [created] = await insertWithReferenceCode(transaction, (referenceCode, scope) =>
                    scope
                        .insert(appointments)
                        .values({
                            facilityId,
                            patientUserId: request.authenticatedUser!.userId,
                            appointedDoctorId: doctorId,
                            appointmentDate,
                            appointmentTime,
                            durationMinutes: reservedSlot.durationMinutes,
                            patientComplaints,
                            isFollowup: isFollowup ?? false,
                            status: 'pending',
                            referenceCode,
                            createdAt: new Date(),
                            updatedAt: new Date(),
                        })
                        .returning(),
                );
                if (recurrence)
                    await transaction.insert(recurringAppointments).values({
                        patientUserId: request.authenticatedUser!.userId,
                        scheduleType: recurrence as 'daily' | 'weekly' | 'monthly' | 'yearly',
                        createdAt: new Date(),
                    });
                if (referralId)
                    await linkReferralBooking(transaction, referralId, created.id, request.authenticatedUser!.userId);
                await createNotification(
                    {
                        scope: 'facility',
                        facilityId,
                        actorUserId: request.authenticatedUser!.userId,
                        type: 'appointment.created',
                        title: 'A new appointment was created',
                        body: 'Review the appointment queue.',
                        resourceType: 'appointment',
                        resourceId: String(created.id),
                        invalidates: [
                            'admin.appointments',
                            'admin.today-appointments',
                            'root.appointments',
                            'root.overview',
                        ],
                    },
                    transaction,
                );
                return created;
            })
            .catch((error: unknown) => {
                if (error instanceof ReferralError || error instanceof ScheduleError) {
                    MakeHttpResponse(response, error.message, true, null, error.status);
                    return null;
                }
                throw error;
            });
        if (!appointment) return;
        MakeHttpResponse(response, 'Appointment requested.', false, appointment, 201);
    }

    /** Updates a patient-owned appointment while it is still awaiting facility review. */
    static async updateMyAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const doctorId = positiveId(body.doctorId);
        const appointmentDate = typeof body.appointmentDate === 'string' ? body.appointmentDate : '';
        const appointmentTime = typeof body.appointmentTime === 'string' ? body.appointmentTime : '';
        const patientComplaints = appointmentComplaint(body.patientComplaints);
        const isFollowup = optionalBoolean(body.isFollowup);
        if (
            !appointmentId ||
            !facilityId ||
            !doctorId ||
            !scheduleDate(appointmentDate) ||
            appointmentDate > appointmentBookingWindow().to ||
            !/^\d{2}:\d{2}/.test(appointmentTime) ||
            patientComplaints === undefined ||
            isFollowup === undefined
        ) {
            MakeHttpResponse(
                response,
                'Provide a valid facility, doctor, date, time, and optional complaint.',
                true,
                null,
                400,
            );
            return;
        }
        try {
            await validateReferralReschedule(
                dbConnection,
                appointmentId,
                request.authenticatedUser!.userId,
                facilityId,
                doctorId,
            );
        } catch (error) {
            if (error instanceof ReferralError) {
                MakeHttpResponse(response, error.message, true, null, error.status);
                return;
            }
            throw error;
        }
        await ensureDoctorSchedules(facilityId, appointmentDate);
        const availableDoctor = await dbConnection.execute(
            sql`select 1 from doctor_schedules ds join doctor_facilities df on df.doctor_id = ds.doctor_id and df.facility_id = ds.facility_id and df.is_active = true join facilities f on f.id = ds.facility_id and f.is_active = true where ds.facility_id = ${facilityId} and ds.doctor_id = ${doctorId} and ds.scheduled_date = ${appointmentDate} and ${scheduleContainsTime(appointmentTime)} limit 1`,
        );
        if (!availableDoctor.rows[0]) {
            MakeHttpResponse(
                response,
                'Choose a doctor schedule available at the selected date and time.',
                true,
                null,
                422,
            );
            return;
        }
        const conflict = await dbConnection.execute(
            sql`select 1 from appointments where patient_user_id = ${request.authenticatedUser!.userId} and appointment_date = ${appointmentDate} and appointment_time = ${appointmentTime} and id <> ${appointmentId} and deleted_at is null and status in ('pending', 'confirmed', 'ongoing', 'completed') limit 1`,
        );
        if (conflict.rows[0]) {
            MakeHttpResponse(response, 'An appointment already exists with the same schedule.', true, null, 409);
            return;
        }
        const updated = await dbConnection
            .transaction(async (tx) => {
                const reservedSlot = await lockDoctorSchedule(
                    tx,
                    facilityId,
                    doctorId,
                    appointmentDate,
                    appointmentTime,
                    request.authenticatedUser!.userId,
                    appointmentId,
                );
                const edited = await tx.execute(
                    sql`update appointments set facility_id = ${facilityId}, appointed_doctor_id = ${doctorId}, appointment_date = ${appointmentDate}, appointment_time = ${appointmentTime}, duration_minutes=${reservedSlot.durationMinutes},patient_complaints = ${encryptClinical(patientComplaints, 'appointments.patient_complaints')}, is_followup = ${isFollowup}, updated_at = now() where id = ${appointmentId} and patient_user_id = ${request.authenticatedUser!.userId} and deleted_at is null and status = 'pending' returning id`,
                );
                if (edited.rows[0])
                    await createNotification(
                        {
                            scope: 'facility',
                            facilityId,
                            actorUserId: request.authenticatedUser!.userId,
                            type: 'appointment.updated',
                            title: 'A patient edited a pending appointment',
                            body: 'The appointment queue changed.',
                            resourceType: 'appointment',
                            resourceId: String(appointmentId),
                            invalidates: [
                                'admin.appointments',
                                'admin.today-appointments',
                                'root.appointments',
                                'root.overview',
                                'patient.availability',
                            ],
                        },
                        tx,
                    );
                return edited;
            })
            .catch((error) => {
                if (error instanceof ScheduleError) {
                    MakeHttpResponse(response, error.message, true, null, error.status);
                    return null;
                }
                throw error;
            });
        if (!updated) return;
        if (!updated.rows[0]) {
            MakeHttpResponse(response, 'Only pending appointments can be edited.', true, null, 409);
            return;
        }
        MakeHttpResponse(response, 'Appointment updated.', false, null, 200);
    }

    /** Creates a pending appointment for a facility patient or same-day walk-in at a staff-authorized facility. */
    static async createFacilityAppointment(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const existingPatientId = positiveId(body.patientUserId);
        const doctorId = positiveId(body.doctorId);
        const appointmentDate = typeof body.appointmentDate === 'string' ? body.appointmentDate : '';
        const appointmentTime = typeof body.appointmentTime === 'string' ? body.appointmentTime : '';
        const patientComplaints = appointmentComplaint(body.patientComplaints);
        const isFollowup = optionalBoolean(body.isFollowup);
        const walkIn = optionalBoolean(body.walkIn);
        const registration = body.walkInPatient as Record<string, unknown> | undefined;
        const firstName = typeof registration?.firstName === 'string' ? registration.firstName.trim() : '';
        const lastName = typeof registration?.lastName === 'string' ? registration.lastName.trim() : '';
        const birthDate = scheduleDate(registration?.dateOfBirth);
        const accountEmail = typeof registration?.email === 'string' ? registration.email.trim().toLowerCase() : '';
        const today = appointmentBookingWindow().from;
        const newProfile = walkIn === true && !!registration && !accountEmail;
        if (
            !facilityId ||
            walkIn === undefined ||
            (!registration && !existingPatientId) ||
            (registration !== undefined &&
                (!walkIn ||
                    !!existingPatientId ||
                    !birthDate ||
                    birthDate > today ||
                    (accountEmail
                        ? !/^\S+@\S+\.\S+$/.test(accountEmail) || accountEmail.length > 255
                        : !firstName || !lastName || firstName.length + lastName.length > 254))) ||
            (walkIn && appointmentDate !== today) ||
            !doctorId ||
            !scheduleDate(appointmentDate) ||
            appointmentDate > appointmentBookingWindow().to ||
            !/^\d{2}:\d{2}/.test(appointmentTime) ||
            patientComplaints === undefined ||
            isFollowup === undefined
        ) {
            MakeHttpResponse(
                response,
                'Choose a patient and an available doctor time. Walk-ins require a same-day slot and valid patient details.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        await ensureDoctorSchedules(facilityId, appointmentDate);
        const actorUserId = request.authenticatedUser!.userId;
        const passwordHash = newProfile ? await PasswordHelper.hash(crypto.randomUUID()) : null;
        const createdAppointments = await dbConnection
            .transaction(async (tx) => {
                let patientUserId = existingPatientId;
                if (accountEmail) {
                    const matched = await tx.execute(
                        sql`select u.id from users u join person p on p.id=u.person_id
                            join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id
                            where lower(u.email_address)=${accountEmail} and p.date_of_birth=${birthDate}
                                and u.is_active=true and u.deleted_at is null and p.deleted_at is null and r.code='patient' limit 1`,
                    );
                    patientUserId = positiveId(matched.rows[0]?.id);
                    if (!patientUserId)
                        throw new ScheduleError(
                            422,
                            'The account details did not match an active patient. Check the email and date of birth.',
                        );
                } else if (patientUserId) {
                    const validPatient = await tx.execute(
                        sql`select 1 from appointments a join user_roles ur on ur.user_id=a.patient_user_id and ur.deleted_at is null
                            join roles r on r.id=ur.role_id join users u on u.id=a.patient_user_id and u.deleted_at is null
                            where a.facility_id=${facilityId} and a.patient_user_id=${patientUserId} and a.deleted_at is null
                                and (u.is_active=true or u.email_address like '%@walk-in.invalid')
                                and r.code='patient' limit 1`,
                    );
                    if (!validPatient.rows[0])
                        throw new ScheduleError(422, 'Choose an existing patient at this facility.');
                }
                const reservedSlot = await lockDoctorSchedule(
                    tx,
                    facilityId,
                    doctorId,
                    appointmentDate,
                    appointmentTime,
                    patientUserId,
                );
                const [walkInFacility] = walkIn
                    ? await tx.select({ name: facilities.name }).from(facilities).where(eq(facilities.id, facilityId))
                    : [];
                if (newProfile && birthDate && passwordHash) {
                    const duplicate = await tx.execute(
                        sql`select 1 from appointments a join users u on u.id=a.patient_user_id and u.deleted_at is null
                            join person p on p.id=u.person_id and p.deleted_at is null
                            where a.facility_id=${facilityId} and a.deleted_at is null
                                and lower(p.first_name)=lower(${firstName}) and lower(p.last_name)=lower(${lastName})
                                and p.date_of_birth=${birthDate} limit 1`,
                    );
                    if (duplicate.rows[0])
                        throw new ScheduleError(
                            409,
                            'A patient with this name and date of birth already has a record here. Verify their identity and choose the existing record.',
                        );
                    const [patientRole] = await tx
                        .select({ id: roles.id })
                        .from(roles)
                        .where(eq(roles.code, 'patient'))
                        .limit(1);
                    if (!patientRole) throw new Error('Patient role has not been seeded.');
                    const [profile] = await tx
                        .insert(person)
                        .values({ firstName, lastName, dateOfBirth: birthDate, country: 'PH', createdAt: new Date() })
                        .returning({ id: person.id });
                    const [account] = await tx
                        .insert(users)
                        .values({
                            personId: profile.id,
                            displayName: `${firstName} ${lastName}`,
                            isActive: false,
                            passwordHash,
                            emailAddress: `${crypto.randomUUID()}@walk-in.invalid`,
                            createdAt: new Date(),
                            profileCompleted: false,
                        })
                        .returning({ id: users.id });
                    await tx
                        .insert(userRoles)
                        .values({ userId: account.id, roleId: patientRole.id, createdAt: new Date() });
                    patientUserId = account.id;
                }
                if (!patientUserId) throw new ScheduleError(422, 'Choose a patient before booking.');
                const [appointment] = await insertWithReferenceCode(tx, (referenceCode, scope) =>
                    scope
                        .insert(appointments)
                        .values({
                            facilityId,
                            patientUserId,
                            appointedDoctorId: doctorId,
                            appointmentDate,
                            appointmentTime,
                            durationMinutes: reservedSlot.durationMinutes,
                            patientComplaints,
                            isFollowup: isFollowup ?? false,
                            walkInRegisteredById: walkIn ? actorUserId : null,
                            status: 'pending',
                            referenceCode,
                            createdAt: new Date(),
                            updatedAt: new Date(),
                        })
                        .returning({ id: appointments.id, referenceCode: appointments.referenceCode }),
                );
                await createNotification(
                    {
                        scope: 'facility',
                        facilityId,
                        actorUserId,
                        type: 'appointment.created',
                        title: 'A new appointment was created',
                        body: 'Review the appointment queue.',
                        resourceType: 'appointment',
                        resourceId: String(appointment.id),
                        invalidates: [
                            'admin.appointments',
                            'admin.today-appointments',
                            'root.appointments',
                            'root.overview',
                        ],
                    },
                    tx,
                );
                if (!newProfile)
                    await createNotification(
                        {
                            scope: 'user',
                            recipientUserId: patientUserId,
                            facilityId,
                            actorUserId,
                            type: 'appointment.created',
                            title: 'An appointment was booked for you',
                            body: 'The facility booked a visit for you. Open Appointments to review it.',
                            resourceType: 'appointment',
                            resourceId: String(appointment.id),
                            invalidates: ['patient.appointments', 'patient.availability'],
                        },
                        tx,
                    );
                return walkIn ? { ...appointment, facilityName: walkInFacility?.name } : appointment;
            })
            .catch((error) => {
                if (error instanceof ScheduleError) {
                    MakeHttpResponse(response, error.message, true, null, error.status);
                    return null;
                }
                throw error;
            });
        if (!createdAppointments) return;
        MakeHttpResponse(response, 'Appointment created and awaiting confirmation.', false, createdAppointments, 201);
    }

    /** Cancels the authenticated patient's own pending or confirmed appointment. */
    static async cancelMyAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const reason =
            typeof (request.body as Record<string, unknown>).reason === 'string'
                ? String((request.body as Record<string, unknown>).reason)
                      .trim()
                      .slice(0, 500)
                : '';
        if (!appointmentId) {
            MakeHttpResponse(response, 'Provide a valid appointment.', true, null, 400);
            return;
        }
        const updated = await cancelAppointmentReservation(
            sql`update appointments set status = 'cancelled', cancel_reason = ${encryptClinical(reason || null, 'appointments.cancel_reason')}, cancelled_at = now(), updated_at = now() where id = ${appointmentId} and patient_user_id = ${request.authenticatedUser!.userId} and deleted_at is null and status in ('pending', 'confirmed') and (status = 'pending' or ${reason} <> '') returning id`,
            appointmentId,
            request.authenticatedUser!.userId,
        );
        if (!updated.rows[0]) {
            MakeHttpResponse(
                response,
                'Only pending appointments or confirmed appointments with a cancellation reason can be cancelled.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Appointment cancelled.', false, null, 200);
    }

    /** Provides facility-scoped operational summary and recent records for administrators. */
    static async adminOverview(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId) {
            MakeHttpResponse(response, 'A facility is required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        await ensureDoctorSchedules(facilityId);
        const today = sql`(now() at time zone 'Asia/Manila')::date`;
        const statsResult = await facilityDashboardMetrics(facilityId);
        const recentResult = await dbConnection.execute(
            sql`select a.id, a.appointment_date, a.appointment_time, coalesce(nullif(p.first_name, ''), '') as first_name, coalesce(nullif(p.last_name, ''), '') as last_name, u.email_address as patient_email, p.mobile_number as patient_mobile_number, coalesce(nullif(dp.first_name, ''), '') as doctor_first_name, coalesce(nullif(dp.last_name, ''), '') as doctor_last_name, s.name as doctor_specialization from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join doctors d on d.id = a.appointed_doctor_id left join users du on du.id = d.user_id left join person dp on dp.id = du.person_id left join specializations s on s.id = d.specialization_id where a.facility_id = ${facilityId} and a.appointment_date = ${today} and a.status in ('confirmed', 'ongoing', 'completed') and a.deleted_at is null order by a.appointment_time limit 20`,
        );
        const schedulesResult = await dbConnection.execute(
            sql`select ds.id, ds.scheduled_date, ds.time_in, ds.time_out, dp.first_name, dp.last_name from doctor_schedules ds join doctors d on d.id = ds.doctor_id join users du on du.id = d.user_id and du.is_active = true and du.deleted_at is null join person dp on dp.id = du.person_id where ds.facility_id = ${facilityId} and ds.scheduled_date >= ${today} order by ds.scheduled_date, ds.time_in limit 8`,
        );
        MakeHttpResponse(
            response,
            'Dashboard overview retrieved.',
            false,
            { stats: statsResult.rows, recent: recentResult.rows, schedules: schedulesResult.rows },
            200,
        );
    }

    /** Lists the signed-in nurse's own paired doctor schedules (no patient data) across facilities she is actively assigned to. */
    static async nurseSchedules(request: Request, response: Response): Promise<void> {
        const maxSpanDays = 62;
        const nurseUserId = request.authenticatedUser!.userId;
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
        const from = request.query.from === undefined ? today : calendarDate(request.query.from);
        const defaultTo = new Date(`${from ?? today}T00:00:00Z`);
        defaultTo.setUTCDate(defaultTo.getUTCDate() + 30);
        const to =
            request.query.to === undefined ? defaultTo.toISOString().slice(0, 10) : calendarDate(request.query.to);
        if (!from || !to || to < from || (Date.parse(to) - Date.parse(from)) / 86_400_000 > maxSpanDays) {
            MakeHttpResponse(response, 'Provide a valid date range of at most 62 days.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select ds.id as "scheduleId", ds.facility_id as "facilityId", f.name as "facilityName", ds.scheduled_date as "scheduledDate", ds.time_in as "timeIn", ds.time_out as "timeOut", ds.max_slot as "maxSlot", (ds.closed_at is not null) as "closed", ds.doctor_id as "doctorId", concat_ws(' ', dp.first_name, dp.last_name) as "doctorName", sp.name as "specialization" from doctor_schedules ds join staff_facilities sf on sf.user_id = ${nurseUserId} and sf.facility_id = ds.facility_id and sf.is_active = true join facilities f on f.id = ds.facility_id join doctors d on d.id = ds.doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations sp on sp.id = d.specialization_id where ds.paired_nurse_user_id = ${nurseUserId} and ds.scheduled_date between ${from}::date and ${to}::date order by ds.scheduled_date, ds.time_in limit 200`,
        );
        MakeHttpResponse(response, 'Nurse schedules retrieved.', false, result.rows, 200);
    }

    /** Provides the facility-scoped dashboard data permitted to doctors, nurses, and staff. */
    static async roleOverview(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const user = request.authenticatedUser!;
        if (!facilityId) {
            MakeHttpResponse(response, 'A facility is required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        await ensureDoctorSchedules(facilityId);
        const doctorOnly = user.role === 'doctor';
        const today = sql`(now() at time zone 'Asia/Manila')::date`;
        const stats = await facilityDashboardMetrics(facilityId);
        const appointmentScope = doctorOnly
            ? sql`d.user_id = ${user.userId} and
                  (a.appointment_date = ${today} and a.status in ('confirmed', 'ongoing')
                   or a.status = 'ongoing' and a.attended_doctor_id is not null)
                  and ${referralVisitAccess(user)}`
            : sql`a.appointment_date = ${today}`;
        const treatingDoctor = doctorOnly
            ? sql`coalesce(a.attended_doctor_id, a.appointed_doctor_id)`
            : sql`a.appointed_doctor_id`;
        const appointmentsToday = await dbConnection.execute(
            sql`select a.id, a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, p.first_name as "patientFirstName", p.last_name as "patientLastName", dp.first_name as "doctorFirstName", dp.last_name as "doctorLastName" from appointments a join users pu on pu.id = a.patient_user_id join person p on p.id = pu.person_id join doctors d on d.id = ${treatingDoctor} join users du on du.id = d.user_id join person dp on dp.id = du.person_id where a.facility_id = ${facilityId} and a.deleted_at is null and ${appointmentScope} order by a.appointment_time limit 20`,
        );
        const schedules = await dbConnection.execute(
            sql`select ds.id, ds.scheduled_date as "scheduledDate", ds.time_in as "timeIn", ds.time_out as "timeOut", dp.first_name as "firstName", dp.last_name as "lastName", s.name as specialization from doctor_schedules ds join doctors d on d.id = ds.doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id where ds.facility_id = ${facilityId} and ds.scheduled_date >= ${today} and (${doctorOnly} = false or (d.user_id = ${user.userId} and (ds.scheduled_date > ${today} or coalesce(ds.time_out, ds.time_in) > (now() at time zone 'Asia/Manila')::time))) order by ds.scheduled_date, ds.time_in limit 20`,
        );
        const doctorsToday = await dbConnection.execute(
            sql`select distinct d.id, dp.first_name as "firstName", dp.last_name as "lastName", s.name as specialization from doctor_schedules ds join doctors d on d.id = ds.doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id where ds.facility_id = ${facilityId} and ds.scheduled_date = ${today} order by dp.last_name, dp.first_name`,
        );
        MakeHttpResponse(
            response,
            'Role dashboard overview retrieved.',
            false,
            {
                stats: stats.rows,
                appointments: appointmentsToday.rows,
                schedules: schedules.rows,
                doctors: doctorsToday.rows,
                ...(doctorOnly && { pendingDecisions: await doctorDashboardDecisions(facilityId, user.userId) }),
            },
            200,
        );
    }

    /** Lists today's confirmed, ongoing, and completed appointments for the nurse and staff clinical-intake queue. */
    static async nursingAppointmentsToday(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId) {
            MakeHttpResponse(response, 'Provide an authorized facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection
            .execute(
                sql`
            select a.id, a.arrived_at as "arrivedAt", a.reference_code as "referenceCode", a.status, a.appointment_date::text as "appointmentDate",
                a.appointment_time as "appointmentTime", concat_ws(' ', p.first_name, p.last_name) as "patientName",
                concat_ws(' ', dp.first_name, dp.last_name) as "doctorName", s.name as specialization,
                (v.id is not null) as "hasRecordedVitals",
                v.heart_rate as "heartRate", v.blood_oxygen_level as "bloodOxygenLevel", v.temperature,
                v.weight, v.blood_glucose as "bloodGlucose", v.blood_pressure as "bloodPressure", v.alergies as allergies
            from appointments a
            join users pu on pu.id = a.patient_user_id join person p on p.id = pu.person_id
            join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id
            left join specializations s on s.id = d.specialization_id
            left join lateral (select * from appointment_patient_vitals where appointment_id = a.id order by updated_at desc nulls last, id desc limit 1) v on true
            where a.facility_id = ${facilityId} and a.appointment_date = (now() at time zone 'Asia/Manila')::date
                and a.status in ('confirmed', 'ongoing', 'completed') and a.deleted_at is null
            order by a.appointment_date asc, a.appointment_time asc nulls last, a.id asc
        `,
            )
            .then(decryptClinicalResult);
        const rows = await withPreviousAllergies(result.rows);
        MakeHttpResponse(response, 'Today’s clinical-intake appointments retrieved.', false, rows, 200);
    }

    /** Reception arrival does not change booking or clinical status. */
    static async recordArrival(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const facilityId = positiveId(request.body?.facilityId);
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        const arrival = await recordAppointmentArrival(appointmentId, facilityId, request.authenticatedUser!.userId);
        MakeHttpResponse(
            response,
            arrival ? 'Patient arrival recorded.' : 'Only today’s confirmed visits can be marked arrived.',
            !arrival,
            arrival,
            arrival ? 200 : 409,
        );
    }

    /** Creates or updates the clinical intake vitals for a confirmed appointment. */
    static async saveAppointmentVitals(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const vitals = validateVitals(body);
        const bloodGlucose = typeof body.bloodGlucose === 'string' ? body.bloodGlucose.trim().slice(0, 255) : '';
        const bloodPressure = typeof body.bloodPressure === 'string' ? body.bloodPressure.trim().slice(0, 255) : '';
        const allergies = typeof body.allergies === 'string' ? body.allergies.trim().slice(0, 2000) : '';
        if (!appointmentId || !facilityId || !vitals) {
            MakeHttpResponse(response, 'Provide valid appointment vital values.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const actor = request.authenticatedUser!;
        const doctor = actor.role === 'doctor';
        const values = {
            ...vitals,
            bloodGlucose: bloodGlucose || null,
            bloodPressure: bloodPressure || null,
        };
        const saved = await dbConnection.transaction(async (tx) => {
            const eligibility = doctor
                ? sql`a.status = 'ongoing'
                      and exists(select 1 from doctors d where d.id=a.attended_doctor_id and d.user_id=${actor.userId})
                      and exists(select 1 from facilities f where f.id=a.facility_id and f.is_active=true)`
                : sql`a.appointment_date=(now() at time zone 'Asia/Manila')::date and a.status in ('confirmed', 'ongoing')`;
            const appointment = await tx.execute(
                sql`select a.id from appointments a where a.id=${appointmentId} and a.facility_id=${facilityId}
                    and a.deleted_at is null and ${eligibility} for update of a`,
            );
            if (!appointment.rows[0]) return false;
            const record = { ...values, alergies: allergies || null, updatedAt: new Date() };
            await tx
                .insert(appointmentPatientVitals)
                .values({ appointmentId, userId: actor.userId, ...record, createdAt: new Date() })
                .onConflictDoUpdate({ target: appointmentPatientVitals.appointmentId, set: record });
            await recordRealtimeEvent(tx, {
                type: 'clinical.vitals_recorded',
                scope: 'facility',
                facilityId,
                actorUserId: actor.userId,
                resource: { type: 'appointment', id: String(appointmentId) },
                action: 'updated',
                invalidates: ['admin.appointments', 'admin.today-appointments'],
            });
            return true;
        });
        if (!saved) {
            MakeHttpResponse(
                response,
                doctor
                    ? 'Vitals can only be saved for an ongoing consultation you are attending at this facility.'
                    : 'Only today’s confirmed or ongoing appointments can receive vitals.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(
            response,
            'Patient vitals saved.',
            false,
            doctor ? { ...values, allergies: allergies || null, hasRecordedVitals: true } : null,
            200,
        );
    }

    /** Lists personal or facility-wide appointments for the active facility. */
    static async doctorAppointmentsToday(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId) {
            MakeHttpResponse(response, 'Provide an authorized facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const [activeFacility] = await dbConnection
            .select({ id: facilities.id })
            .from(facilities)
            .where(and(eq(facilities.id, facilityId), eq(facilities.isActive, true)))
            .limit(1);
        if (!activeFacility) {
            MakeHttpResponse(response, 'The selected facility is not active.', true, null, 404);
            return;
        }
        const user = request.authenticatedUser!;
        const isDoctor = user.role === 'doctor';
        const scope = isDoctor ? sql`coalesce(ad.user_id, d.user_id) = ${user.userId}` : sql`true`;
        const today = sql`(now() at time zone 'Asia/Manila')::date`;
        const result = await dbConnection
            .execute(
                sql`select a.id, a.arrived_at as "arrivedAt", a.patient_user_id as "patientUserId", a.appointment_date::text as "appointmentDate", a.appointment_time as "appointmentTime", a.status, a.consultation_timing_kind as "consultationTimingKind", a.consultation_timing_reason as "consultationTimingReason", a.consultation_timing_recorded_at as "consultationTimingRecordedAt", a.reference_code as "referenceCode", (a.walk_in_registered_by_id is not null) as "isWalkIn", a.cancel_reason as "cancelReason",a.duration_minutes as "durationMinutes",a.consultation_started_at as "consultationStartedAt", exists (select 1 from appointment_outcomes ao where ao.appointment_id = a.id) as "hasOutcome", exists (select 1 from appointment_patient_vitals v where v.appointment_id = a.id) as "hasRecordedVitals", p.first_name as "patientFirstName", p.last_name as "patientLastName", d.id as "doctorId", dp.first_name as "doctorFirstName", dp.last_name as "doctorLastName", s.name as "doctorSpecialization", (d.user_id = ${request.authenticatedUser!.userId}) as "isOwnedByCurrentDoctor", (ad.user_id = ${request.authenticatedUser!.userId}) as "isAttendedByCurrentDoctor" from appointments a join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id left join doctors ad on ad.id = a.attended_doctor_id left join specializations s on s.id = d.specialization_id join users pu on pu.id = a.patient_user_id join person p on p.id = pu.person_id where a.facility_id = ${facilityId} and ${referralVisitAccess(request.authenticatedUser!)} and (a.appointment_date = ${today} or (a.status='ongoing' and ad.user_id=${request.authenticatedUser!.userId})) and ${scope} and a.deleted_at is null order by case a.status when 'ongoing' then 0 when 'confirmed' then 1 when 'pending' then 2 when 'completed' then 3 when 'cancelled' then 4 else 5 end, a.appointment_time asc nulls last, a.id asc`,
            )
            .then(decryptClinicalResult);
        const activeConsultation = isDoctor
            ? await dbConnection.execute(
                  sql`select 1 from appointments a join doctors d on d.id=a.attended_doctor_id where d.user_id=${request.authenticatedUser!.userId} and a.status='ongoing' and a.deleted_at is null limit 1`,
              )
            : null;
        MakeHttpResponse(
            response,
            'Today’s facility appointments retrieved.',
            false,
            {
                rows: await withPreviousAllergies(result.rows),
                hasOngoing: !!activeConsultation?.rows[0],
            },
            200,
        );
    }

    /** Records the latest timing reason without changing the appointment reservation or status. */
    static async recordConsultationTimingReason(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown> | undefined;
        const facilityId = positiveId(body?.facilityId);
        const reason = doctorCancellationReason(body?.reason);
        const kind = body?.kind;
        if (
            !appointmentId ||
            !facilityId ||
            !reason ||
            typeof kind !== 'string' ||
            !['delayed', 'unattended', 'withheld', 'extended', 'other'].includes(kind)
        ) {
            MakeHttpResponse(
                response,
                'Choose a timing reason and enter a note of at most 500 characters.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        const user = request.authenticatedUser!;
        const updated = await dbConnection.execute(sql`
            update appointments a
            set consultation_timing_kind=${kind},
                consultation_timing_reason=${encryptClinical(reason, 'appointments.consultation_timing_reason')},
                consultation_timing_recorded_at=now(), updated_at=now()
            from doctors d, facilities f
            where a.id=${appointmentId} and a.facility_id=${facilityId} and a.deleted_at is null
              and f.id=a.facility_id and f.is_active=true
              and d.user_id=${user.userId} and d.is_active=true and d.deleted_at is null
              and ((a.status='confirmed' and a.appointed_doctor_id=d.id
                     and a.appointment_date=(now() at time zone 'Asia/Manila')::date and ${kind}<>'extended')
                or (a.status='ongoing' and a.attended_doctor_id=d.id and ${kind} in ('extended','withheld','other')))
              and ${referralVisitAccess(user)}
            returning a.id
        `);
        if (!updated.rows[0]) {
            MakeHttpResponse(
                response,
                'This timing reason is unavailable for the current visit or status.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Consultation timing reason saved.', false, null, 200);
    }

    /** Cancels a confirmed current-day appointment owned by the signed-in doctor, retaining its reason and record. */
    static async cancelDoctorAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown> | undefined;
        const facilityId = positiveId(body?.facilityId);
        const reason = doctorCancellationReason(body?.reason);
        if (!appointmentId || !facilityId || !reason) {
            MakeHttpResponse(
                response,
                'Provide an appointment, facility, and cancellation reason of at most 500 characters.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const updated = await cancelAppointmentReservation(
            sql`update appointments a set status = 'cancelled', cancel_reason = ${encryptClinical(reason, 'appointments.cancel_reason')}, cancelled_at = now(), updated_at = now() from doctors d, facilities f where a.id = ${appointmentId} and a.facility_id = ${facilityId} and f.id = a.facility_id and f.is_active = true and a.appointed_doctor_id = d.id and d.user_id = ${request.authenticatedUser!.userId} and a.appointment_date >= (now() at time zone 'Asia/Manila')::date and a.status = 'confirmed' and a.deleted_at is null returning a.id`,
            appointmentId,
            request.authenticatedUser!.userId,
        );
        if (!updated.rows[0]) {
            MakeHttpResponse(
                response,
                'Only your confirmed appointment today or later can be cancelled.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Appointment cancelled.', false, null, 200);
    }

    /** Writes the live facility update and the patient notice in the caller's transaction; copy carries no clinical data. */
    private static async announceDoctorTransition(
        transaction: Parameters<Parameters<typeof dbConnection.transaction>[0]>[0],
        action: 'queue-in' | 'complete',
        appointmentId: number,
        facilityId: number,
        actorUserId: number,
    ): Promise<void> {
        const type = action === 'queue-in' ? 'appointment.started' : 'appointment.completed';
        await recordRealtimeEvent(transaction, {
            type,
            action: 'state-changed',
            scope: 'facility',
            facilityId,
            actorUserId,
            resource: { type: 'appointment', id: String(appointmentId) },
            invalidates: ['admin.appointments', 'admin.today-appointments', 'root.appointments', 'root.overview'],
        });
        const patient = await transaction.execute(
            sql`select patient_user_id from appointments where id=${appointmentId}`,
        );
        const patientUserId = Number(patient.rows[0]?.patient_user_id);
        if (!Number.isSafeInteger(patientUserId) || patientUserId <= 0) return;
        await createNotification(
            {
                scope: 'user',
                recipientUserId: patientUserId,
                facilityId,
                actorUserId,
                type,
                title: action === 'queue-in' ? 'Your consultation has started' : 'Your visit outcome is ready',
                body:
                    action === 'queue-in'
                        ? 'The doctor has started your consultation.'
                        : 'Your consultation is complete. Open your appointment to review the outcome.',
                resourceType: 'appointment',
                resourceId: String(appointmentId),
                invalidates: ['patient.appointments'],
            },
            transaction,
        );
    }

    /** Tells the patient (same transaction) that starting the consultation closed their pending appointment change. */
    private static async announceRelocationClosed(
        transaction: Parameters<Parameters<typeof dbConnection.transaction>[0]>[0],
        appointmentId: number,
        facilityId: number,
        actorUserId: number,
    ): Promise<void> {
        const patient = await transaction.execute(
            sql`select patient_user_id from appointments where id=${appointmentId}`,
        );
        const patientUserId = Number(patient.rows[0]?.patient_user_id);
        if (!Number.isSafeInteger(patientUserId) || patientUserId <= 0) return;
        await createNotification(
            {
                scope: 'user',
                recipientUserId: patientUserId,
                facilityId,
                actorUserId,
                type: 'appointment.relocation-closed',
                title: 'Your appointment change request was closed',
                body: 'Your visit has started, so the pending request to change its time was cancelled.',
                resourceType: 'appointment',
                resourceId: String(appointmentId),
                invalidates: ['patient.appointments', 'patient.availability'],
            },
            transaction,
        );
    }

    /** Starts or completes a current-day appointment attended by the signed-in doctor. */
    private static async transitionDoctorAppointment(
        request: Request,
        response: Response,
        action: 'queue-in' | 'complete',
    ): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown> | undefined;
        const facilityId = positiveId(body?.facilityId);
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const [activeFacility] = await dbConnection
            .select({ id: facilities.id })
            .from(facilities)
            .where(and(eq(facilities.id, facilityId), eq(facilities.isActive, true)))
            .limit(1);
        if (!activeFacility) {
            MakeHttpResponse(response, 'The selected facility is not active.', true, null, 404);
            return;
        }
        const userId = request.authenticatedUser!.userId;
        const updated = await dbConnection.transaction(async (transaction) => {
            await transaction.execute(sql`select pg_advisory_xact_lock(73918421)`);
            await transaction.execute(sql`select pg_advisory_xact_lock(628110, ${userId}::int)`);
            const [currentDoctor] = await transaction
                .select({ id: doctors.id })
                .from(doctors)
                .where(and(eq(doctors.userId, userId), eq(doctors.isActive, true)))
                .limit(1);
            if (!currentDoctor) return false;
            if (action === 'queue-in') {
                const active = await transaction.execute(
                    sql`select 1 from appointments a where a.attended_doctor_id = ${currentDoctor.id} and a.status = 'ongoing' and a.deleted_at is null limit 1`,
                );
                if (active.rows[0]) return false;
            }
            const fromStatus = action === 'queue-in' ? 'confirmed' : 'ongoing';
            const toStatus = action === 'queue-in' ? 'ongoing' : 'completed';
            const changed = await transaction.execute(
                action === 'queue-in'
                    ? sql`update appointments a set status = ${toStatus}::appointment_status, attended_doctor_id = ${currentDoctor.id},consultation_started_at=coalesce(consultation_started_at,now()), updated_at = now() where a.id = ${appointmentId} and a.facility_id = ${facilityId} and a.appointment_date = (now() at time zone 'Asia/Manila')::date and a.status = ${fromStatus}::appointment_status and a.deleted_at is null and a.appointed_doctor_id = ${currentDoctor.id} and ${referralVisitAccess(request.authenticatedUser!)} returning a.id`
                    : sql`update appointments a set status = ${toStatus}::appointment_status,consultation_completed_at=now(), updated_at = now() where a.id = ${appointmentId} and a.facility_id = ${facilityId} and a.attended_doctor_id = ${currentDoctor.id} and a.status = ${fromStatus}::appointment_status and a.deleted_at is null and exists (select 1 from appointment_outcomes ao where ao.appointment_id = a.id and length(trim(ao.diagnosis)) > 0 and length(trim(ao.prescription)) > 0) returning a.id`,
            );
            if (changed.rows[0] && action === 'queue-in') {
                const closed = await transaction.execute(
                    sql`update appointment_relocations set status='cancelled',decided_at=now() where appointment_id=${appointmentId} and status='pending' returning id`,
                );
                if (closed.rows[0])
                    await PortalController.announceRelocationClosed(transaction, appointmentId, facilityId, userId);
            }
            if (!changed.rows[0]) return false;
            await PortalController.announceDoctorTransition(transaction, action, appointmentId, facilityId, userId);
            return true;
        });
        if (!updated) {
            MakeHttpResponse(
                response,
                action === 'queue-in'
                    ? 'You can only start your own confirmed appointment today when you have no ongoing visit.'
                    : 'Only your ongoing consultation with a recorded outcome can be completed.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(
            response,
            action === 'queue-in' ? 'Consultation started.' : 'Consultation completed.',
            false,
            null,
            200,
        );
    }

    /** Starts a confirmed appointment consultation for the signed-in doctor. */
    static async queueInDoctorAppointment(request: Request, response: Response): Promise<void> {
        await PortalController.transitionDoctorAppointment(request, response, 'queue-in');
    }

    /** Completes an ongoing appointment assigned to the signed-in doctor. */
    static async completeDoctorAppointment(request: Request, response: Response): Promise<void> {
        await PortalController.transitionDoctorAppointment(request, response, 'complete');
    }

    /** Returns the current consultation outcome and facility-scoped clinical history for its attending doctor. */
    static async doctorConsultation(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const facilityId = positiveId(request.query.facilityId);
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and authorized facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const consultation = await dbConnection
            .execute(
                sql`
            select a.id, a.patient_user_id as "patientUserId", a.status, a.reference_code as "referenceCode",
                a.patient_complaints as "patientComplaints",
                ao.id as "outcomeId", ao.diagnosis, ao.prescription, ao.created_at as "createdAt", ao.updated_at as "updatedAt",
                (v.id is not null) as "hasRecordedVitals",
                v.heart_rate as "heartRate", v.blood_pressure as "bloodPressure", v.blood_oxygen_level as "bloodOxygenLevel",
                v.temperature, v.weight, v.blood_glucose as "bloodGlucose", v.alergies as allergies
            from appointments a
            join doctors attended_doctor on attended_doctor.id = a.attended_doctor_id
            join facilities f on f.id = a.facility_id and f.is_active = true
            left join appointment_outcomes ao on ao.appointment_id = a.id
            left join lateral (
                select id,heart_rate,blood_pressure,blood_oxygen_level,temperature,weight,blood_glucose,alergies
                from appointment_patient_vitals where appointment_id=a.id
                order by updated_at desc nulls last,id desc limit 1
            ) v on true
            where ${referralVisitAccess(request.authenticatedUser!)} and a.id = ${appointmentId} and a.facility_id = ${facilityId}
                and attended_doctor.user_id = ${request.authenticatedUser!.userId}
                and a.status in ('ongoing', 'completed', 'referred') and a.deleted_at is null
            limit 1
        `,
            )
            .then(decryptClinicalResult);
        const current = consultation.rows[0] as Record<string, unknown> | undefined;
        if (!current) {
            MakeHttpResponse(
                response,
                'Only your active or completed consultation at this facility can be viewed.',
                true,
                null,
                404,
            );
            return;
        }
        const history = await dbConnection
            .execute(
                sql`
            select ao.id, ao.diagnosis, ao.prescription, ao.created_at as "createdAt", ao.updated_at as "updatedAt",
                a.id as "appointmentId", a.reference_code as "referenceCode", a.appointment_date as "appointmentDate",
                a.appointment_time as "appointmentTime", dp.first_name as "doctorFirstName", dp.last_name as "doctorLastName",
                s.name as "doctorSpecialization"
            from appointment_outcomes ao
            join appointments a on a.id = ao.appointment_id
            join doctors d on d.id = coalesce(a.attended_doctor_id, a.appointed_doctor_id)
            join users du on du.id = d.user_id
            join person dp on dp.id = du.person_id
            left join specializations s on s.id = d.specialization_id
            where ${referralVisitAccess(request.authenticatedUser!)} and a.patient_user_id = ${current.patientUserId} and a.facility_id = ${facilityId} and a.deleted_at is null
            order by a.appointment_date desc, a.appointment_time desc nulls last, ao.created_at desc, ao.id desc
        `,
            )
            .then(decryptClinicalResult);
        const previous = await previousAllergiesForDisplay(appointmentId);
        MakeHttpResponse(
            response,
            'Consultation details retrieved.',
            false,
            { current: { ...current, previousAllergies: previous }, history: history.rows },
            200,
        );
    }

    /** Creates or updates the attending doctor's outcome for an ongoing consultation. */
    static async saveDoctorConsultation(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown> | undefined;
        const facilityId = positiveId(body?.facilityId);
        const outcome = appointmentOutcomeInput(body);
        if (!appointmentId || !facilityId || !outcome) {
            MakeHttpResponse(
                response,
                'Provide a diagnosis and prescription of up to 5,000 characters for an authorized appointment.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const saved = await dbConnection.transaction(async (transaction) => {
            await transaction.execute(sql`select id from appointments where id = ${appointmentId} for update`);
            const [appointment] = await transaction
                .select({ id: appointments.id })
                .from(appointments)
                .innerJoin(doctors, eq(appointments.attendedDoctorId, doctors.id))
                .innerJoin(facilities, eq(appointments.facilityId, facilities.id))
                .where(
                    and(
                        eq(appointments.id, appointmentId),
                        eq(appointments.facilityId, facilityId),
                        eq(appointments.status, 'ongoing'),
                        isNull(appointments.deletedAt),
                        eq(doctors.userId, request.authenticatedUser!.userId),
                        eq(facilities.isActive, true),
                    ),
                )
                .limit(1);
            if (!appointment) return undefined;
            const [existing] = await transaction
                .select({ id: appointmentOutcomes.id })
                .from(appointmentOutcomes)
                .where(eq(appointmentOutcomes.appointmentId, appointmentId))
                .limit(1);
            if (existing) {
                const [updated] = await transaction
                    .update(appointmentOutcomes)
                    .set({ ...outcome, updatedAt: new Date() })
                    .where(eq(appointmentOutcomes.id, existing.id))
                    .returning();
                return { outcome: updated, created: false };
            }
            const [created] = await transaction
                .insert(appointmentOutcomes)
                .values({ appointmentId, ...outcome, createdAt: new Date(), updatedAt: new Date() })
                .returning();
            return { outcome: created, created: true };
        });
        if (!saved?.outcome) {
            MakeHttpResponse(
                response,
                'Only your active consultation at this facility can be updated.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(
            response,
            saved.created ? 'Consultation outcome saved.' : 'Consultation outcome updated.',
            false,
            saved.outcome,
            saved.created ? 201 : 200,
        );
    }

    /** Lists searchable, facility-scoped appointments for authorized operations roles. */
    static async listAppointments(request: Request, response: Response): Promise<void> {
        return PortalController.listFacilityAppointmentRegister(request, response);
    }

    /** Lists all appointments scheduled today on the Philippine operational calendar. */
    static async listTodaysAppointments(request: Request, response: Response): Promise<void> {
        return PortalController.listFacilityAppointmentRegister(request, response, true);
    }

    private static async listFacilityAppointmentRegister(
        request: Request,
        response: Response,
        todayOnly = false,
    ): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const page = pageValue(request.query.page, 1, Number.MAX_SAFE_INTEGER);
        const pageSize = pageValue(request.query.pageSize, 20, 100);
        const search = directorySearch(request.query.search);
        const status = !todayOnly && typeof request.query.status === 'string' ? request.query.status : '';
        const followup = typeof request.query.followup === 'string' ? request.query.followup : '';
        const dateFrom = !todayOnly && typeof request.query.dateFrom === 'string' ? request.query.dateFrom : '';
        const dateTo = !todayOnly && typeof request.query.dateTo === 'string' ? request.query.dateTo : '';
        const sortBy = typeof request.query.sortBy === 'string' ? request.query.sortBy : 'updatedAt';
        const sortDirection = request.query.sortDirection === 'asc' ? sql`asc` : sql`desc`;
        const sortColumn =
            {
                id: sql`id`,
                appointmentDate: sql`"appointmentDate"`,
                patientFirstName: sql`"patientFirstName"`,
                doctorFirstName: sql`"doctorFirstName"`,
                updatedAt: sql`"updatedAt"`,
            }[sortBy] ?? sql`"updatedAt"`;
        if (!facilityId || !page || !pageSize || pageSize < 20 || search === undefined) {
            MakeHttpResponse(
                response,
                'Provide an authorized facility, page, pageSize from 20 to 100, and a search of at most 100 characters.',
                true,
                null,
                400,
            );
            return;
        }
        if (status && !['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'].includes(status)) {
            MakeHttpResponse(response, 'Provide a valid appointment status.', true, null, 400);
            return;
        }
        if (followup && !['yes', 'no'].includes(followup)) {
            MakeHttpResponse(response, 'Provide a valid follow-up filter.', true, null, 400);
            return;
        }
        if (
            (dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) ||
            (dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) ||
            (dateFrom && dateTo && dateFrom > dateTo)
        ) {
            MakeHttpResponse(response, 'Provide a valid appointment date range.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const pattern = `%${search.toLowerCase()}%`;
        const offset = (page - 1) * pageSize;
        const dayScope = todayOnly ? sql`a.appointment_date = (now() at time zone 'Asia/Manila')::date` : sql`true`;
        const result = await dbConnection.execute(
            sql`with directory as (select a.id, a.reference_code as "referenceCode", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.updated_at as "updatedAt", a.status, a.is_followup as "isFollowup", (a.walk_in_registered_by_id is not null) as "isWalkIn", exists(select 1 from doctors me where me.user_id = ${request.authenticatedUser!.userId} and me.id in (a.appointed_doctor_id, a.attended_doctor_id)) as "isCurrentDoctor", p.first_name as "patientFirstName", p.last_name as "patientLastName", dp.first_name as "doctorFirstName", dp.last_name as "doctorLastName" from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id where a.facility_id = ${facilityId} and ${referralVisitAccess(request.authenticatedUser!)} and a.deleted_at is null and ${dayScope}) select *, count(*) over()::int as "totalCount" from directory where (${status} = '' or status::text = ${status}) and (${followup} = '' or "isFollowup" = (${followup} = 'yes')) and (nullif(${dateFrom}::text, '')::date is null or "appointmentDate" >= nullif(${dateFrom}::text, '')::date) and (nullif(${dateTo}::text, '')::date is null or "appointmentDate" <= nullif(${dateTo}::text, '')::date) and lower(concat_ws(' ', "referenceCode", "patientFirstName", "patientLastName", "doctorFirstName", "doctorLastName", status)) like ${pattern} order by ${sortColumn} ${sortDirection} nulls last, id desc limit ${pageSize} offset ${offset}`,
        );
        MakeHttpResponse(
            response,
            todayOnly ? "Today's appointments retrieved." : 'Appointments retrieved.',
            false,
            paginatedRows(result.rows, page, pageSize),
            200,
        );
    }

    /** Counts pending appointments that have aged at least one day and need early review. */
    static async pendingAppointmentAlert(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId) {
            MakeHttpResponse(response, 'Provide an authorized facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const localToday = sql`(now() at time zone 'Asia/Manila')::date`;
        const result = await dbConnection.execute(
            sql`select count(*)::int as count from appointments a where a.facility_id = ${facilityId} and a.status = 'pending' and a.deleted_at is null and a.created_at < ${localToday} and a.appointment_date >= ${localToday}`,
        );
        MakeHttpResponse(
            response,
            'Pending appointment alert retrieved.',
            false,
            { count: Number(result.rows[0]?.count ?? 0) },
            200,
        );
    }

    /** Returns one facility-authorized appointment with patient and clinician detail. */
    static async appointmentDetails(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const facilityId = positiveId(request.query.facilityId);
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection
            .execute(
                sql`select exists(select 1 from doctors handler where handler.id=coalesce(a.attended_doctor_id,a.appointed_doctor_id) and handler.user_id=${request.authenticatedUser!.userId}) as "isCurrentDoctor",a.id, a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.duration_minutes as "durationMinutes",a.consultation_started_at as "consultationStartedAt",a.consultation_completed_at as "consultationCompletedAt", a.created_at as "requestedAt", a.arrived_at as "arrivedAt", a.cancelled_at as "cancelledAt", v.created_at as "intakeRecordedAt", a.status, a.reference_code as "referenceCode", a.patient_complaints as "patientComplaints", a.notes, a.cancel_reason as "cancelReason", a.reschedule_reason as "rescheduleReason", a.consultation_timing_kind as "consultationTimingKind", a.consultation_timing_reason as "consultationTimingReason", a.consultation_timing_recorded_at as "consultationTimingRecordedAt", a.is_followup as "isFollowup", p.first_name as "patientFirstName", p.last_name as "patientLastName", u.email_address as "patientEmail", coalesce(nullif(dp.first_name, ''), '') as "doctorFirstName", coalesce(nullif(dp.last_name, ''), '') as "doctorLastName", s.name as "doctorSpecialization", nullif(trim(concat(cp.first_name, ' ', cp.last_name)),'') as "confirmedBy", referral."referralConfirmedBy",referral."referralAcceptedBy",referral."receivingFacilityName", referral."referringDoctor", referral."referralTransferredAt", ao.diagnosis, ao.prescription, v.heart_rate as "heartRate", v.blood_oxygen_level as "bloodOxygenLevel", v.temperature, v.weight, v.blood_glucose as "bloodGlucose", v.blood_pressure as "bloodPressure", v.alergies as allergies, coalesce(nullif(concat_ws(' ', vp.first_name, vp.last_name), ''), vu.display_name) as "vitalsRecordedBy" from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join doctors d on d.id = a.appointed_doctor_id left join users du on du.id = d.user_id left join person dp on dp.id = du.person_id left join specializations s on s.id = d.specialization_id left join users cu on cu.id = a.confirmed_by_id left join person cp on cp.id = cu.person_id left join appointment_outcomes ao on ao.appointment_id=a.id left join lateral (select * from appointment_patient_vitals where appointment_id = a.id order by updated_at desc nulls last, id desc limit 1) v on true left join users vu on vu.id = v.user_id left join person vp on vp.id = vu.person_id ${referralAttributionJoin} where a.id = ${appointmentId} and a.facility_id = ${facilityId} and ${referralVisitAccess(request.authenticatedUser!)} and a.deleted_at is null limit 1`,
            )
            .then(decryptClinicalResult);
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'Appointment was not found.', true, null, 404);
            return;
        }
        const previous = await previousAllergiesForDisplay(appointmentId);
        MakeHttpResponse(
            response,
            'Appointment details retrieved.',
            false,
            { ...result.rows[0], previousAllergies: previous },
            200,
        );
    }

    /** Reschedules a pending appointment in an authorized facility without changing clinical workflow state. */
    static async updateFacilityAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const appointmentDate = typeof body.appointmentDate === 'string' ? body.appointmentDate : '';
        const appointmentTime = typeof body.appointmentTime === 'string' ? body.appointmentTime : '';
        if (
            !appointmentId ||
            !facilityId ||
            !scheduleDate(appointmentDate) ||
            appointmentDate > appointmentBookingWindow().to ||
            !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(appointmentTime)
        ) {
            MakeHttpResponse(response, 'Provide a pending appointment, facility, date, and time.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const updated = await reschedulePendingAppointment(
            appointmentId,
            appointmentDate,
            appointmentTime,
            facilityId,
            request.authenticatedUser!.userId,
        ).catch((error) => {
            if (error instanceof ScheduleError) {
                MakeHttpResponse(response, error.message, true, null, error.status);
                return null;
            }
            throw error;
        });
        if (!updated) return;
        if (!updated.rows[0]) {
            MakeHttpResponse(
                response,
                'Only pending appointments in this facility can be rescheduled.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Appointment rescheduled.', false, null, 200);
    }

    /** Sends an appointment update only for an appointment in an authorized facility. */
    /** Sends a private operational update to the patient without changing the booking. */
    static async notifyAppointmentDelay(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown> | undefined;
        const facilityId = positiveId(body?.facilityId);
        const minutes = body?.estimatedMinutes;
        if (
            !appointmentId ||
            !facilityId ||
            (minutes !== undefined &&
                (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440))
        ) {
            MakeHttpResponse(
                response,
                'Provide an appointment, facility, and an optional whole-minute estimate from 1 to 1440.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }

        const sent = await dbConnection.transaction(async (tx) => {
            const result = await tx.execute(sql`
                select a.patient_user_id as "patientUserId"
                from appointments a
                join facilities f on f.id=a.facility_id and f.is_active=true
                where a.id=${appointmentId} and a.facility_id=${facilityId} and a.deleted_at is null
                  and a.status='confirmed' and a.appointment_date=(now() at time zone 'Asia/Manila')::date
                for share of a
            `);
            const visit = result.rows[0];
            if (!visit) return false;
            const estimate =
                minutes === undefined
                    ? ''
                    : ` The current estimated delay is ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
            await createNotification(
                {
                    scope: 'user',
                    facilityId,
                    recipientUserId: Number(visit.patientUserId),
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'appointment.delayed',
                    title: 'Your appointment may start late',
                    body: `The facility is running behind.${estimate} Your confirmed appointment time remains in place.`,
                    resourceType: 'appointment',
                    resourceId: String(appointmentId),
                    invalidates: [],
                },
                tx,
            );
            return true;
        });
        if (!sent) {
            MakeHttpResponse(
                response,
                'Only a confirmed appointment scheduled today at this facility can receive a delay notification.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Delay notification sent to the patient portal.', false, null, 200);
    }

    static async notifyAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const facilityId = positiveId((request.body as Record<string, unknown>)?.facilityId);
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const result = await dbConnection.execute(
            sql`select u.email_address as email, a.facility_id as "facilityId", concat(p.first_name, ' ', p.last_name) as "patientName", f.name as "facilityName", concat(dp.first_name, ' ', dp.last_name) as "doctorName", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, a.reference_code as "referenceCode" from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join facilities f on f.id = a.facility_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id where a.id = ${appointmentId} and a.facility_id = ${facilityId} and a.deleted_at is null limit 1`,
        );
        const appointment = result.rows[0] as
            | (Parameters<typeof sendAppointmentNotificationEmail>[1] & { email: string; facilityId: number })
            | undefined;
        if (!appointment) {
            MakeHttpResponse(response, 'Appointment was not found.', true, null, 404);
            return;
        }
        if (appointment.status !== 'confirmed') {
            MakeHttpResponse(response, 'Only confirmed appointments can receive notifications.', true, null, 409);
            return;
        }
        if (!(await sendAppointmentNotificationEmail(appointment.email, appointment, appointment.facilityId))) {
            MakeHttpResponse(response, 'Appointment email is not configured.', true, null, 503);
            return;
        }
        MakeHttpResponse(response, 'Appointment notification sent.', false, null, 200);
    }

    /**
     * Doctors may confirm or cancel only visits they handle (appointed or attending). Writes the 403 and returns false
     * when a doctor does not handle the visit; other roles keep facility-wide control.
     */
    private static async doctorHandlesVisit(
        request: Request,
        response: Response,
        appointmentId: number,
        facilityId: number,
    ): Promise<boolean> {
        const user = request.authenticatedUser!;
        if (user.role !== 'doctor') return true;
        const result = await dbConnection.execute(
            sql`select a.id, exists(select 1 from doctors d where d.user_id = ${user.userId} and d.id in (a.appointed_doctor_id, a.attended_doctor_id)) as handled from appointments a where a.id = ${appointmentId} and a.facility_id = ${facilityId} and a.deleted_at is null limit 1`,
        );
        const visit = result.rows[0] as { handled?: boolean } | undefined;
        if (visit && !visit.handled) {
            response.status(403).json({ message: 'You can only act on visits you handle.' });
            return false;
        }
        return true;
    }

    /** Cancels a facility-authorized appointment without deleting its record. */
    static async cancelAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        if (!(await PortalController.doctorHandlesVisit(request, response, appointmentId, facilityId))) return;
        const updated = await cancelAppointmentReservation(
            sql`update appointments a set status = 'cancelled', cancel_reason = ${encryptClinical(reason || null, 'appointments.cancel_reason')}, cancelled_at = now(), updated_at = now() where a.id = ${appointmentId} and a.facility_id = ${facilityId} and ${referralVisitAccess(request.authenticatedUser!)} and a.deleted_at is null and a.status in ('pending', 'confirmed') and (a.status = 'pending' or ${reason} <> '') returning a.id`,
            appointmentId,
            request.authenticatedUser!.userId,
        );
        if (!updated.rows[0]) {
            MakeHttpResponse(
                response,
                'Only pending appointments or confirmed appointments with a cancellation reason can be cancelled.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Appointment cancelled.', false, null, 200);
    }

    /** Confirms a pending appointment for a facility after staff approval. */
    static async confirmAppointment(request: Request, response: Response): Promise<void> {
        const appointmentId = positiveId(request.params.appointmentId);
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        if (!appointmentId || !facilityId) {
            MakeHttpResponse(response, 'Provide an appointment and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        if (!(await PortalController.doctorHandlesVisit(request, response, appointmentId, facilityId))) return;
        const instructions = body.visitInstructions;
        if (instructions !== undefined && (typeof instructions !== 'string' || instructions.trim().length > 1000)) {
            MakeHttpResponse(response, 'Visit instructions must be at most 1,000 characters.', true, null, 400);
            return;
        }
        const notes = typeof instructions === 'string' ? instructions.trim() : '';
        const confirmed = await dbConnection.transaction(async (tx) => {
            const updated = await tx.execute(
                sql`update appointments a set status = 'confirmed', confirmed_by_id = ${request.authenticatedUser!.userId}, notes = coalesce(${encryptClinical(notes || null, 'appointments.notes')}, a.notes), updated_at = now() where a.id = ${appointmentId} and a.facility_id = ${facilityId} and ${referralVisitAccess(request.authenticatedUser!)} and a.deleted_at is null and a.status = 'pending' returning a.patient_user_id as "patientUserId"`,
            );
            const visit = updated.rows[0];
            if (!visit) return false;
            await createNotification(
                {
                    scope: 'user',
                    facilityId,
                    recipientUserId: Number(visit.patientUserId),
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'appointment.confirmed',
                    title: 'Your appointment is confirmed',
                    body: 'Open Appointments to see your confirmed visit and its scheduled time.',
                    resourceType: 'appointment',
                    resourceId: String(appointmentId),
                    invalidates: ['patient.appointments'],
                },
                tx,
            );
            await createNotification(
                {
                    scope: 'facility',
                    facilityId,
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'appointment.confirmed',
                    title: 'An appointment was confirmed',
                    body: 'The appointment queue changed.',
                    resourceType: 'appointment',
                    resourceId: String(appointmentId),
                    invalidates: [
                        'admin.appointments',
                        'admin.today-appointments',
                        'root.appointments',
                        'root.overview',
                    ],
                },
                tx,
            );
            return true;
        });
        if (!confirmed) {
            MakeHttpResponse(response, 'Only pending appointments can move to confirmed.', true, null, 409);
            return;
        }
        MakeHttpResponse(response, 'Appointment confirmed.', false, null, 200);
    }

    static async facilityDirectory(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const page = pageValue(request.query.page, 1, Number.MAX_SAFE_INTEGER);
        const pageSize = pageValue(request.query.pageSize, 10, 100);
        const search = directorySearch(request.query.search);
        if (!['doctors', 'nurses', 'patients', 'specializations'].includes(kind)) {
            MakeHttpResponse(response, 'Provide a valid directory request.', true, null, 400);
            return;
        }
        if (!page || !pageSize || search === undefined) {
            MakeHttpResponse(
                response,
                'page and pageSize must be positive integers and search must be at most 100 characters.',
                true,
                null,
                400,
            );
            return;
        }
        const pattern = `%${search.toLowerCase()}%`;
        const offset = (page - 1) * pageSize;
        if (kind === 'patients') {
            if (!['root', 'admin', 'doctor', 'nurse', 'staff'].includes(request.authenticatedUser!.role)) {
                response.status(403).json({ message: 'Only authorized facility roles can view facility patients.' });
                return;
            }
            if (!facilityId) {
                MakeHttpResponse(response, 'A facility is required.', true, null, 400);
                return;
            }
            if (!(await canManageFacility(request, facilityId))) {
                response.status(403).json({ message: 'You do not manage this facility.' });
                return;
            }
            const result = await dbConnection.execute(
                sql`with directory as (select u.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", case when u.email_address like '%@walk-in.invalid' then null else u.email_address end as email, count(a.id)::int as "appointmentCount" from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where a.facility_id = ${facilityId} and a.deleted_at is null and u.deleted_at is null and (u.is_active = true or u.email_address like '%@walk-in.invalid') and r.code = 'patient' group by u.id, u.avatar_url, p.first_name, p.last_name, u.email_address) select *, count(*) over()::int as "totalCount" from directory where lower(concat_ws(' ', "firstName", "lastName", email)) like ${pattern} order by "lastName", "firstName" limit ${pageSize} offset ${offset}`,
            );
            MakeHttpResponse(
                response,
                'Facility patients retrieved.',
                false,
                paginatedRows(result.rows, page, pageSize),
                200,
            );
            return;
        }
        if (request.authenticatedUser!.role === 'doctor') {
            response.status(403).json({ message: 'Doctors can view facility patients only.' });
            return;
        }
        if (!facilityId) {
            MakeHttpResponse(response, 'A facility is required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const queries: Record<string, ReturnType<typeof sql>> = {
            doctors: sql`with directory as (select d.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", u.email_address as email, s.name as specialization, coalesce((select string_agg(distinct assigned_f.name, ', ' order by assigned_f.name) from doctor_facilities assigned_df join facilities assigned_f on assigned_f.id = assigned_df.facility_id and assigned_f.is_active = true where assigned_df.doctor_id = d.id and assigned_df.is_active = true), '') as "facilityNames" from doctor_facilities df join doctors d on d.id = df.doctor_id join users u on u.id = d.user_id join person p on p.id = u.person_id join specializations s on s.id = d.specialization_id where df.facility_id = ${facilityId} and df.is_active = true and u.is_active = true) select *, count(*) over()::int as "totalCount" from directory where lower(concat_ws(' ', "firstName", "lastName", email, specialization, "facilityNames")) like ${pattern} order by "lastName", "firstName" limit ${pageSize} offset ${offset}`,
            nurses: sql`with directory as (select u.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", u.email_address as email from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where sf.facility_id = ${facilityId} and sf.is_active = true and r.code = 'nurse') select *, count(*) over()::int as "totalCount" from directory where lower(concat_ws(' ', "firstName", "lastName", email)) like ${pattern} order by "lastName", "firstName" limit ${pageSize} offset ${offset}`,
            specializations: sql`with directory as (select s.id, s.name, s.description, count(df.doctor_id)::int as "doctorCount" from specializations s join doctors d on d.specialization_id = s.id join doctor_facilities df on df.doctor_id = d.id and df.facility_id = ${facilityId} and df.is_active = true group by s.id, s.name, s.description) select *, count(*) over()::int as "totalCount" from directory where lower(concat_ws(' ', name, description)) like ${pattern} order by name limit ${pageSize} offset ${offset}`,
        };
        const result = await dbConnection.execute(queries[kind]!);
        MakeHttpResponse(
            response,
            'Facility directory retrieved.',
            false,
            paginatedRows(result.rows, page, pageSize),
            200,
        );
    }

    /** Returns an administrator-authorized doctor profile and only the selected facility's activity. */
    static async doctorDetails(request: Request, response: Response): Promise<void> {
        const doctorId = positiveId(request.params.doctorId);
        const facilityId = positiveId(request.query.facilityId);
        const patientPage = pageValue(request.query.page, 1, 10_000);
        const patientPageSize = pageValue(request.query.pageSize, 20, 100);
        const patientSearch = directorySearch(request.query.search);
        if (
            !doctorId ||
            !facilityId ||
            !patientPage ||
            !patientPageSize ||
            ![20, 50, 100].includes(patientPageSize) ||
            patientSearch === undefined
        ) {
            MakeHttpResponse(response, 'Provide a doctor, facility, and valid patient list filters.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const profile = await dbConnection.execute(
            sql`select d.id,u.avatar_url as "avatarUrl",concat_ws(' ',p.first_name,p.last_name) as name,u.email_address as email,s.name as specialization from doctors d join doctor_facilities df on df.doctor_id=d.id and df.facility_id=${facilityId} and df.is_active=true join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null join person p on p.id=u.person_id join specializations s on s.id=d.specialization_id where d.id=${doctorId} and d.is_active=true limit 1`,
        );
        if (!profile.rows[0]) {
            MakeHttpResponse(response, 'Doctor was not found in this facility.', true, null, 404);
            return;
        }
        const patientOffset = (patientPage - 1) * patientPageSize;
        const patientPattern = `%${patientSearch.toLowerCase()}%`;
        const [patients, appointments, metrics] = await Promise.all([
            dbConnection.execute(
                sql`select u.id,concat_ws(' ',p.first_name,p.last_name) as name,u.email_address as email,max(a.appointment_date) as "lastAppointmentDate",count(*)::int as "appointmentCount",count(*) over()::int as "totalCount" from appointments a join users u on u.id=a.patient_user_id join person p on p.id=u.person_id where a.facility_id=${facilityId} and a.attended_doctor_id=${doctorId} and a.deleted_at is null and lower(concat_ws(' ',p.first_name,p.last_name,u.email_address)) like ${patientPattern} group by u.id,p.first_name,p.last_name,u.email_address order by "lastAppointmentDate" desc,name limit ${patientPageSize} offset ${patientOffset}`,
            ),
            dbConnection.execute(
                sql`select a.id,a.reference_code as "referenceCode",a.appointment_date as "appointmentDate",a.appointment_time as "appointmentTime",a.status,concat_ws(' ',p.first_name,p.last_name) as "patientName" from appointments a join users u on u.id=a.patient_user_id join person p on p.id=u.person_id where a.facility_id=${facilityId} and a.appointed_doctor_id=${doctorId} and a.deleted_at is null order by a.appointment_date desc,a.appointment_time desc nulls last,a.id desc limit 5`,
            ),
            dbConnection.execute(
                sql`select count(distinct a.patient_user_id) filter (where a.attended_doctor_id=${doctorId})::int as "patientsAttended",count(*) filter (where a.appointed_doctor_id=${doctorId})::int as "appointmentsAppointed",count(*) filter (where a.attended_doctor_id=${doctorId})::int as "appointmentsAttended",(select count(*)::int from doctor_schedules ds where ds.doctor_id=${doctorId} and ds.facility_id=${facilityId} and (ds.scheduled_date > (now() at time zone 'Asia/Manila')::date or (ds.scheduled_date = (now() at time zone 'Asia/Manila')::date and coalesce(ds.time_out,ds.time_in) > (now() at time zone 'Asia/Manila')::time))) as "currentSchedules" from appointments a where a.facility_id=${facilityId} and a.deleted_at is null`,
            ),
        ]);
        MakeHttpResponse(
            response,
            'Doctor details retrieved.',
            false,
            {
                profile: profile.rows[0],
                patients: paginatedRows(patients.rows, patientPage, patientPageSize),
                recentAppointments: appointments.rows,
                metrics: metrics.rows[0],
            },
            200,
        );
    }

    /** Returns an administrator-authorized nurse profile, facility assignment, and facility vitals register. */
    static async nurseDetails(request: Request, response: Response): Promise<void> {
        const nurseId = positiveId(request.params.nurseId),
            facilityId = positiveId(request.query.facilityId);
        if (!nurseId || !facilityId) {
            MakeHttpResponse(response, 'Provide a nurse and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const [profile, vitals] = await Promise.all([
            dbConnection.execute(
                sql`select u.id,u.avatar_url as "avatarUrl",concat_ws(' ',p.first_name,p.last_name) as name,u.email_address as email,f.name as "facilityName" from users u join person p on p.id=u.person_id join staff_facilities sf on sf.user_id=u.id and sf.facility_id=${facilityId} and sf.is_active=true join facilities f on f.id=sf.facility_id join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id and r.code='nurse' where u.id=${nurseId} and u.is_active=true and u.deleted_at is null limit 1`,
            ),
            dbConnection.execute(
                sql`select a.id,a.reference_code as "referenceCode",concat_ws(' ',p.first_name,p.last_name) as "patientName",a.appointment_date as "appointmentDate",a.appointment_time as "appointmentTime",v.heart_rate as "heartRate",v.blood_pressure as "bloodPressure",v.temperature,v.blood_oxygen_level as "bloodOxygenLevel" from appointment_patient_vitals v join appointments a on a.id=v.appointment_id join users u on u.id=a.patient_user_id join person p on p.id=u.person_id where a.facility_id=${facilityId} and v.user_id=${nurseId} and a.deleted_at is null order by v.updated_at desc nulls last limit 20`,
            ),
        ]);
        if (!profile.rows[0]) {
            MakeHttpResponse(response, 'Nurse was not found in this facility.', true, null, 404);
            return;
        }
        MakeHttpResponse(
            response,
            'Nurse details retrieved.',
            false,
            { profile: profile.rows[0], vitals: vitals.rows },
            200,
        );
    }

    /** Removes selected doctor or nurse assignments from one authorized facility without deleting user accounts. */
    static async removeDirectoryAssignments(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const body = request.body as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const recordIds = Array.isArray(body.recordIds) ? body.recordIds.map(positiveId) : [];
        if (
            !['doctors', 'nurses'].includes(kind) ||
            !facilityId ||
            recordIds.length === 0 ||
            recordIds.length > 100 ||
            recordIds.some((id) => !id)
        ) {
            MakeHttpResponse(
                response,
                'Provide an authorized facility and between 1 and 100 doctor or nurse records.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const ids = recordIds as number[];
        if (kind === 'doctors') {
            try {
                await dbConnection.transaction(async (tx) => {
                    const owners = await tx
                        .select({ userId: doctors.userId })
                        .from(doctors)
                        .where(inArray(doctors.id, ids));
                    await assertNoOpenDoctorVisits(
                        tx,
                        owners.flatMap((owner) => (owner.userId === null ? [] : [owner.userId])),
                        facilityId,
                    );
                    await tx
                        .delete(doctorFacilities)
                        .where(
                            and(eq(doctorFacilities.facilityId, facilityId), inArray(doctorFacilities.doctorId, ids)),
                        );
                });
            } catch (error) {
                if (error instanceof ScheduleError) {
                    MakeHttpResponse(response, error.message, true, null, error.status);
                    return;
                }
                throw error;
            }
        } else {
            const nurseIds = await dbConnection
                .select({ userId: staffFacilities.userId })
                .from(staffFacilities)
                .innerJoin(userRoles, eq(userRoles.userId, staffFacilities.userId))
                .innerJoin(roles, eq(roles.id, userRoles.roleId))
                .where(
                    and(
                        eq(staffFacilities.facilityId, facilityId),
                        inArray(staffFacilities.userId, ids),
                        isNull(userRoles.deletedAt),
                        eq(roles.code, 'nurse'),
                    ),
                );
            if (nurseIds.length > 0)
                await dbConnection.delete(staffFacilities).where(
                    and(
                        eq(staffFacilities.facilityId, facilityId),
                        inArray(
                            staffFacilities.userId,
                            nurseIds.map((nurse) => nurse.userId),
                        ),
                    ),
                );
        }
        MakeHttpResponse(response, 'Selected facility assignments removed.', false, null, 200);
    }

    /** Returns privacy-minimized details for a patient seen at an authorized facility. */
    static async patientDetails(request: Request, response: Response): Promise<void> {
        const patientUserId = positiveId(request.params.patientUserId);
        const facilityId = positiveId(request.query.facilityId);
        if (!patientUserId || !facilityId) {
            MakeHttpResponse(response, 'Provide a patient and facility.', true, null, 400);
            return;
        }
        if (
            !['root', 'admin', 'doctor'].includes(request.authenticatedUser!.role) ||
            !(await canManageFacility(request, facilityId))
        ) {
            response.status(403).json({ message: 'You do not have access to this patient.' });
            return;
        }
        const fullDetails = request.query.full === 'true';
        const result = fullDetails
            ? await dbConnection.execute(
                  sql`select u.id, u.email_address as "emailAddress", p.first_name as "firstName", p.middle_name as "middleName", p.last_name as "lastName", p.date_of_birth as "dateOfBirth", p.gender, p.nationality, p.country, p.religion, p.address, p.city_municipality as "cityMunicipality", p.province, p.mobile_number as "mobileNumber", count(a.id)::int as "appointmentCount", max(a.appointment_date) as "lastAppointmentDate" from users u join person p on p.id = u.person_id join appointments a on a.patient_user_id = u.id and a.facility_id = ${facilityId} and a.deleted_at is null where u.id = ${patientUserId} and u.is_active = true group by u.id, u.email_address, p.first_name, p.middle_name, p.last_name, p.date_of_birth, p.gender, p.nationality, p.country, p.religion, p.address, p.city_municipality, p.province, p.mobile_number limit 1`,
              )
            : await dbConnection.execute(
                  sql`select u.id, p.first_name as "firstName", p.last_name as "lastName", count(a.id)::int as "appointmentCount", max(a.appointment_date) as "lastAppointmentDate" from users u join person p on p.id = u.person_id join appointments a on a.patient_user_id = u.id and a.facility_id = ${facilityId} and a.deleted_at is null where u.id = ${patientUserId} and u.is_active = true group by u.id, p.first_name, p.last_name limit 1`,
              );
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'Patient was not found in this facility.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'Patient details retrieved.', false, result.rows[0], 200);
    }

    /** Returns appointment metadata for a patient at one authorized facility. */
    static async patientConsultations(request: Request, response: Response): Promise<void> {
        const patientUserId = positiveId(request.params.patientUserId);
        const facilityId = positiveId(request.query.facilityId);
        const doctorId = positiveId(request.query.doctorId);
        const dateFrom = calendarDate(request.query.dateFrom);
        const dateTo = calendarDate(request.query.dateTo);
        const status = typeof request.query.status === 'string' ? request.query.status : '';
        if (!patientUserId || !facilityId) {
            MakeHttpResponse(response, 'Provide a patient and facility.', true, null, 400);
            return;
        }
        if (
            !['root', 'admin', 'doctor'].includes(request.authenticatedUser!.role) ||
            !(await canManageFacility(request, facilityId))
        ) {
            response.status(403).json({ message: 'You do not have access to this patient.' });
            return;
        }
        if (
            (request.query.doctorId && !doctorId) ||
            (request.query.dateFrom && !dateFrom) ||
            (request.query.dateTo && !dateTo) ||
            (dateFrom && dateTo && dateFrom > dateTo) ||
            (status && !['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'].includes(status))
        ) {
            MakeHttpResponse(response, 'Provide a valid consultation date range and doctor filter.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select a.id, a.reference_code as "referenceCode", a.status, a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.appointed_doctor_id as "doctorId", f.name as "facilityName", concat(dp.first_name, ' ', dp.last_name) as doctor, s.name as specialization, exists(select 1 from appointment_outcomes ao where ao.appointment_id = a.id) as "hasOutcome" from appointments a join facilities f on f.id = a.facility_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id where ${referralVisitAccess(request.authenticatedUser!)} and a.patient_user_id = ${patientUserId} and a.facility_id = ${facilityId} and a.deleted_at is null and (${doctorId ?? 0} = 0 or a.appointed_doctor_id = ${doctorId ?? 0}) and (${dateFrom ?? ''} = '' or a.appointment_date >= nullif(${dateFrom ?? ''}, '')::date) and (${dateTo ?? ''} = '' or a.appointment_date <= nullif(${dateTo ?? ''}, '')::date) and (${status} = '' or a.status::text = ${status}) order by a.appointment_date desc, a.appointment_time desc nulls last, a.id desc`,
        );
        const appointments = result.rows as Array<{ doctorId: number; doctor: string }>;
        const doctors = [...new Map(appointments.map((item) => [item.doctorId, item.doctor])).entries()]
            .map(([id, name]) => ({ id, name }))
            .sort((left, right) => left.name.localeCompare(right.name));
        MakeHttpResponse(response, 'Patient consultations retrieved.', false, { appointments, doctors }, 200);
    }

    /** Returns clinical outcomes only after an authorized facility user explicitly requests them. */
    static async patientConsultationOutcomes(request: Request, response: Response): Promise<void> {
        const patientUserId = positiveId(request.params.patientUserId);
        const facilityId = positiveId(request.query.facilityId);
        const doctorId = positiveId(request.query.doctorId);
        const appointmentId = positiveId(request.query.appointmentId);
        const dateFrom = calendarDate(request.query.dateFrom);
        const dateTo = calendarDate(request.query.dateTo);
        if (!patientUserId || !facilityId) {
            MakeHttpResponse(response, 'Provide a patient and facility.', true, null, 400);
            return;
        }
        if (
            !['root', 'admin', 'doctor'].includes(request.authenticatedUser!.role) ||
            !(await canManageFacility(request, facilityId))
        ) {
            response.status(403).json({ message: 'You do not have access to this patient.' });
            return;
        }
        if (
            (request.query.doctorId && !doctorId) ||
            (request.query.appointmentId && !appointmentId) ||
            (request.query.dateFrom && !dateFrom) ||
            (request.query.dateTo && !dateTo) ||
            (dateFrom && dateTo && dateFrom > dateTo)
        ) {
            MakeHttpResponse(response, 'Provide a valid consultation outcome filter.', true, null, 400);
            return;
        }
        const result = await dbConnection
            .execute(
                sql`select a.id, ao.diagnosis, ao.prescription from appointments a left join appointment_outcomes ao on ao.appointment_id = a.id where ${referralVisitAccess(request.authenticatedUser!)} and a.patient_user_id = ${patientUserId} and a.facility_id = ${facilityId} and a.deleted_at is null and (${doctorId ?? 0} = 0 or a.appointed_doctor_id = ${doctorId ?? 0}) and (${appointmentId ?? 0} = 0 or a.id = ${appointmentId ?? 0}) and (${dateFrom ?? ''} = '' or a.appointment_date >= nullif(${dateFrom ?? ''}, '')::date) and (${dateTo ?? ''} = '' or a.appointment_date <= nullif(${dateTo ?? ''}, '')::date) order by a.appointment_date desc, a.appointment_time desc nulls last, a.id desc`,
            )
            .then(decryptClinicalResult);
        MakeHttpResponse(response, 'Patient consultation outcomes retrieved.', false, result.rows, 200);
    }

    /** Downloads one authorized facility visit with its clinician and recorded outcome. */
    static async downloadCareTimelineReport(request: Request, response: Response): Promise<void> {
        const patientUserId = positiveId(request.params.patientUserId);
        const appointmentId = positiveId(request.params.appointmentId);
        const facilityId = positiveId(request.query.facilityId);
        if (!patientUserId || !appointmentId || !facilityId || !(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not have access to this care record.' });
            return;
        }
        const result = await dbConnection
            .execute(
                sql`select concat(p.first_name, ' ', p.last_name) as "patientName", a.reference_code as "referenceCode", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, f.name as "facilityName", concat(dp.first_name, ' ', dp.last_name) as "doctorName", s.name as specialization, ao.diagnosis, ao.prescription from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join facilities f on f.id = a.facility_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id left join appointment_outcomes ao on ao.appointment_id = a.id where ${referralVisitAccess(request.authenticatedUser!)} and a.id = ${appointmentId} and a.patient_user_id = ${patientUserId} and a.facility_id = ${facilityId} and a.deleted_at is null limit 1`,
            )
            .then(decryptClinicalResult);
        const record = result.rows[0] as Record<string, unknown> | undefined;
        if (!record) {
            MakeHttpResponse(response, 'Care record was not found.', true, null, 404);
            return;
        }
        try {
            response.setHeader('Content-Type', 'application/pdf');
            response.setHeader('Content-Disposition', `attachment; filename="care-visit-${appointmentId}.pdf"`);
            response.setHeader('Cache-Control', 'no-store, private');
            response.status(200).send(await renderHtmlPdf(careTimelineReport(record)));
        } catch {
            MakeHttpResponse(response, 'The PDF renderer is unavailable. Please try again shortly.', true, null, 503);
        }
    }

    /** Lists calendar schedule entries for a facility and optional doctor. */
    static async schedules(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const doctorId = positiveId(request.query.doctorId);
        const doctorFilter = doctorId ?? null;
        if (!facilityId) {
            MakeHttpResponse(response, 'A facility is required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const through = request.query.through === undefined ? undefined : scheduleDate(request.query.through);
        if (request.query.through !== undefined && !through) {
            MakeHttpResponse(response, 'Choose a valid calendar date.', true, null, 400);
            return;
        }
        await ensureDoctorSchedules(facilityId, through);
        const result = await dbConnection.execute(
            sql`select ds.id, ds.facility_id as "facilityId", f.name as "facilityName", ds.doctor_id as "doctorId", ds.paired_nurse_user_id as "pairedNurseUserId", ds.scheduled_date as "scheduledDate", ds.time_in as "timeIn", ds.time_out as "timeOut", ds.max_slot as "maxSlot", (ds.closed_at is not null) as "closed", ds.appointment_minutes as "appointmentMinutes", dp.first_name as "firstName", dp.last_name as "lastName", sp.name as "specialization", concat_ws(' ', np.first_name, np.last_name) as "pairedNurseName", nu.avatar_url as "pairedNurseAvatarUrl" from doctor_schedules ds join facilities f on f.id = ds.facility_id and f.is_active = true join doctors d on d.id = ds.doctor_id and d.is_active = true join users du on du.id = d.user_id and du.is_active = true and du.deleted_at is null join person dp on dp.id = du.person_id join specializations sp on sp.id = d.specialization_id join doctor_facilities df on df.doctor_id = ds.doctor_id and df.facility_id = ds.facility_id and df.is_active = true left join users nu on nu.id = ds.paired_nurse_user_id left join person np on np.id = nu.person_id where ds.facility_id = ${facilityId} and ${doctorScheduleVisibility(request.authenticatedUser!)} and (${doctorFilter}::int is null or ds.doctor_id = ${doctorFilter}) order by ds.scheduled_date, ds.time_in`,
        );
        MakeHttpResponse(response, 'Schedules retrieved.', false, result.rows, 200);
    }

    /** Creates a schedule entry after confirming the doctor belongs to the selected facility. */
    static async createSchedule(request: Request, response: Response): Promise<void> {
        const body = (
            request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {}
        ) as Record<string, unknown>;
        const facilityId = positiveId(body.facilityId);
        const doctorId = positiveId(body.doctorId);
        const pairedNurseUserId =
            body.pairedNurseUserId === '' || body.pairedNurseUserId === null
                ? null
                : positiveId(body.pairedNurseUserId);
        const plan = schedulePlan(body);
        const maxSlot = plan?.blocks[0]?.maxSlot ?? positiveId(body.maxSlot);
        if (!facilityId || !doctorId || maxSlot === undefined || maxSlot > 32767 || !plan) {
            MakeHttpResponse(
                response,
                'Choose valid duty days, non-overlapping time blocks, and an appointment duration or capacity that fits each block.',
                true,
                null,
                400,
            );
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        if (body.pairedNurseUserId !== undefined && pairedNurseUserId === undefined) {
            MakeHttpResponse(response, 'Provide a valid paired nurse.', true, null, 400);
            return;
        }
        if (pairedNurseUserId) {
            const nurse = await dbConnection.execute(
                sql`select 1 from staff_facilities sf join users u on u.id = sf.user_id and u.is_active = true and u.deleted_at is null join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'nurse' where sf.user_id = ${pairedNurseUserId} and sf.facility_id = ${facilityId} and sf.is_active = true limit 1`,
            );
            if (!nurse.rows[0]) {
                MakeHttpResponse(response, 'Paired nurse is not actively assigned to this facility.', true, null, 422);
                return;
            }
        }
        let report: { skippedDates: unknown[]; skippedTotal: number };
        try {
            const presetId = positiveId(request.params.presetId);
            if (request.params.presetId && (!presetId || !plan.weekly)) {
                MakeHttpResponse(response, 'Choose a valid weekly preset.', true, null, 400);
                return;
            }
            if (presetId)
                report = await adjustDoctorSchedulePresetWithReport(
                    facilityId,
                    presetId,
                    doctorId,
                    maxSlot,
                    plan,
                    request.authenticatedUser!.userId,
                    pairedNurseUserId ?? null,
                );
            else
                report = await createDoctorScheduleWithReport(
                    facilityId,
                    doctorId,
                    maxSlot,
                    plan,
                    request.authenticatedUser!.userId,
                    pairedNurseUserId ?? null,
                );
        } catch (error) {
            if (error instanceof ScheduleError) {
                MakeHttpResponse(
                    response,
                    error.message,
                    true,
                    error.appointmentId ? { appointmentId: error.appointmentId } : null,
                    error.status,
                );
                return;
            }
            throw error;
        }
        await createNotification({
            scope: 'facility',
            facilityId,
            actorUserId: request.authenticatedUser!.userId,
            type: request.params.presetId ? 'schedule.updated' : 'schedule.created',
            title: request.params.presetId ? 'Weekly duty updated' : 'A schedule was added',
            body: 'Availability has changed.',
            resourceType: 'schedule',
            resourceId: String(doctorId),
            invalidates: ['admin.schedules', 'patient.availability', 'root.schedules'],
        });
        const recipient = await dbConnection.execute(
            sql`select u.email_address as email from doctors d join users u on u.id=d.user_id where d.id=${doctorId} and u.is_active=true and u.deleted_at is null limit 1`,
        );
        const email = recipient.rows[0]?.email;
        if (typeof email === 'string')
            void sendFacilityScheduleEmail(email, facilityId, {
                date: plan.startsOn,
                time: plan.blocks.map((block) => block.timeIn + '–' + block.timeOut).join('; '),
            }).catch(() => undefined);
        MakeHttpResponse(
            response,
            request.params.presetId
                ? 'Weekly duty updated. Existing appointments are preserved.'
                : plan.weekly
                  ? 'Weekly duty preset created. It will continue until stopped.'
                  : 'Schedule created.',
            false,
            { skippedDates: report.skippedDates, skippedTotal: report.skippedTotal },
            request.params.presetId ? 200 : 201,
        );
    }

    /** Lists ongoing weekly duty presets for the authorized facility. */
    static async schedulePresets(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        if (!facilityId) {
            MakeHttpResponse(response, 'A facility is required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        const result = await dbConnection.execute(
            sql`select preset.id,preset.doctor_id as "doctorId",concat_ws(' ',p.first_name,p.last_name) as doctor,preset.starts_on as "startsOn",preset.weekdays,preset.paired_nurse_user_id as "pairedNurseUserId",preset.time_blocks as blocks,preset.max_slot as "maxSlot",(select count(distinct a.id)::int from doctor_schedules ds join appointments a on a.facility_id=ds.facility_id and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=ds.doctor_id and a.appointment_date=ds.scheduled_date and a.appointment_time>=ds.time_in and a.appointment_time<ds.time_out where ds.preset_id=preset.id and ds.facility_id=preset.facility_id and ds.scheduled_date>=(now() at time zone 'Asia/Manila')::date and a.deleted_at is null and a.status in ('pending','confirmed','ongoing')) as "bookedVisits" from doctor_schedule_presets preset join doctors d on d.id=preset.doctor_id join users u on u.id=d.user_id join person p on p.id=u.person_id where preset.facility_id=${facilityId} and preset.is_active=true order by preset.id desc`,
        );
        MakeHttpResponse(response, 'Weekly duty presets retrieved.', false, result.rows, 200);
    }
    /** Stops the selected ongoing preset while preserving booked visits and history. */
    static async stopSchedulePreset(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.body?.facilityId),
            id = positiveId(request.params.presetId);
        if (!facilityId || !id) {
            MakeHttpResponse(response, 'A facility and preset are required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        try {
            await stopDoctorSchedulePreset(facilityId, id, async (tx) => {
                await createNotification(
                    {
                        scope: 'facility',
                        facilityId,
                        actorUserId: request.authenticatedUser!.userId,
                        type: 'schedule.deleted',
                        title: 'Weekly duty preset stopped',
                        body: 'Future unbooked sessions were removed. Booked visits and history are preserved.',
                        resourceType: 'schedule',
                        resourceId: String(id),
                        invalidates: ['admin.schedules', 'patient.availability', 'root.schedules'],
                    },
                    tx,
                );
            });
        } catch (error) {
            if (error instanceof ScheduleError) {
                MakeHttpResponse(response, error.message, true, null, error.status);
                return;
            }
            throw error;
        }
        MakeHttpResponse(
            response,
            'Weekly preset stopped. Booked visits and history were preserved.',
            false,
            null,
            200,
        );
    }

    /** Lists affected appointment references for a facility-managed session. */
    static async scheduleAffectedAppointments(request: Request, response: Response): Promise<void> {
        const facilityId = positiveId(request.query.facilityId);
        const scheduleId = positiveId(request.params.scheduleId);
        if (!facilityId || !scheduleId) {
            MakeHttpResponse(response, 'A facility and schedule are required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        const actor = request.authenticatedUser!;
        const result = await affectedScheduleAppointments(
            facilityId,
            scheduleId,
            actor.role === 'doctor' ? actor.userId : undefined,
        );
        MakeHttpResponse(response, 'Affected appointments retrieved.', false, result.rows, 200);
    }

    /** Stops new bookings for one session and preserves existing appointments. */
    static async closeSchedule(request: Request, response: Response): Promise<void> {
        return PortalController.setScheduleClosed(request, response, true);
    }

    /** Restores availability for one closed session when it can safely accept bookings. */
    static async reopenSchedule(request: Request, response: Response): Promise<void> {
        return PortalController.setScheduleClosed(request, response, false);
    }

    private static async setScheduleClosed(request: Request, response: Response, closed: boolean): Promise<void> {
        const facilityId = positiveId(request.body?.facilityId);
        const scheduleId = positiveId(request.params.scheduleId);
        if (!facilityId || !scheduleId) {
            MakeHttpResponse(response, 'A facility and schedule are required.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            MakeHttpResponse(response, 'You do not manage this facility.', true, null, 403);
            return;
        }
        const update = closed ? closeDoctorSchedule : reopenDoctorSchedule;
        const result = await update(facilityId, scheduleId, async (tx) => {
            await createNotification(
                {
                    scope: 'facility',
                    facilityId,
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'schedule.updated',
                    title: closed ? 'A schedule was closed' : 'A schedule was reopened',
                    body: closed
                        ? 'Review affected appointments and propose replacement times.'
                        : 'Available times in this block can be booked again.',
                    resourceType: 'schedule',
                    resourceId: String(scheduleId),
                    invalidates: ['admin.schedules', 'patient.availability', 'root.schedules'],
                },
                tx,
            );
        });
        if (!result.rows[0]) {
            MakeHttpResponse(
                response,
                closed
                    ? 'An open current or future schedule was not found.'
                    : 'This block could not be reopened. Check whether it has ended, its doctor or preset is inactive, or another open block overlaps.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(
            response,
            closed ? 'Schedule closed to new bookings.' : 'Schedule reopened for bookings.',
            false,
            null,
            200,
        );
    }

    /** Removes one schedule from the authorized facility. */
    static async deleteSchedule(request: Request, response: Response): Promise<void> {
        const scheduleId = positiveId(request.params.scheduleId);
        const facilityId = positiveId((request.body as Record<string, unknown> | undefined)?.facilityId);
        if (!scheduleId || !facilityId) {
            MakeHttpResponse(response, 'Provide a schedule and facility.', true, null, 400);
            return;
        }
        if (!(await canManageFacility(request, facilityId))) {
            response.status(403).json({ message: 'You do not manage this facility.' });
            return;
        }
        const deleted = await removeDoctorSchedule(facilityId, scheduleId, async (tx) => {
            await createNotification(
                {
                    scope: 'facility',
                    facilityId,
                    actorUserId: request.authenticatedUser!.userId,
                    type: 'schedule.deleted',
                    title: 'A schedule was removed',
                    body: 'Availability has changed.',
                    resourceType: 'schedule',
                    resourceId: String(scheduleId),
                    invalidates: ['admin.schedules', 'patient.availability', 'root.schedules'],
                },
                tx,
            );
        });
        if (!deleted.rows[0]) {
            MakeHttpResponse(
                response,
                'Schedule was not found or has booked visits. Preserve the slot until those visits are handled.',
                true,
                null,
                409,
            );
            return;
        }
        MakeHttpResponse(response, 'Schedule removed.', false, null, 200);
    }
}
