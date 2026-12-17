import { passwordChangeLimiter } from '../middleware/FailedAttemptLimiter.ts';
import { encryptClinical, decryptClinicalResult } from '../services/ClinicalEncryption.ts';
import { ensureAllDoctorSchedules, ScheduleError } from '../models/DoctorSchedulePresetModel.ts';
import { assertNoOpenDoctorVisits } from '../services/DoctorRemovalGuard.ts';
import { cancelAppointmentReservation, reschedulePendingAppointment } from '../services/AppointmentSlots.ts';
import type { Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { appointmentBookingWindow, MakeHttpResponse, PasswordHelper } from '@medqueue/utils';
import { dbConnection } from '../../database/database.ts';
import { renderHtmlPdf } from '../services/HtmlPdf.ts';
import { renderTemplate } from '../services/TemplateRenderer.ts';
import { careTimelineReport } from '../../templates/reports/careTimelineReport.ts';
import { sendAppointmentNotificationEmail, sendFacilityWelcomeEmail } from '../services/EmailService.ts';
import { createNotification } from '../services/NotificationService.ts';

const page = (value: unknown) => {
    const parsed = Number(value ?? 1);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
};

const pageSize = (value: unknown) => {
    const parsed = Number(value ?? 20);
    return Number.isSafeInteger(parsed) && [20, 50, 100].includes(parsed) ? parsed : 20;
};

const search = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 100) : '');
const positiveId = (value: unknown) => {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
};
const appointmentStatuses = ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'];
const userRoles = ['root', 'admin', 'doctor', 'nurse', 'staff', 'patient'] as const;
const calendarDate = (value: unknown) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
};
export const directoryRoleForKind = (kind: string) =>
    ({ nurses: 'nurse', patients: 'patient', staff: 'staff' })[kind] ?? null;
const directoryAccount = async (kind: string, id: number, includeInactive = false) => {
    const activeScope = includeInactive ? sql`` : sql`and u.deleted_at is null`;
    if (kind === 'doctors')
        return dbConnection.execute(
            sql`select u.id, u.person_id as "personId" from doctors d join users u on u.id = d.user_id where d.id = ${id} ${activeScope}`,
        );
    if (kind === 'users')
        return dbConnection.execute(
            sql`select id, person_id as "personId" from users u where id = ${id} ${activeScope}`,
        );
    const role = directoryRoleForKind(kind);
    if (!role) return { rows: [] };
    return dbConnection.execute(
        sql`select u.id, u.person_id as "personId" from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = ${role} where u.id = ${id} ${activeScope}`,
    );
};
const editableDirectoryKinds = ['users', 'doctors', 'nurses', 'patients', 'staff'];

const rows = (result: { rows: unknown[] }, currentPage: number, currentPageSize: number) => {
    const source = result.rows as Array<Record<string, unknown>>;
    const total = Number(source[0]?.totalCount ?? 0);
    return {
        rows: source.map(({ totalCount: _totalCount, ...item }) => item),
        page: currentPage,
        pageSize: currentPageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / currentPageSize)),
    };
};

type FacilityEditFields = {
    name: string | null;
    address: string | null;
    mobileNumber: string | null;
    landlineNumber: string | null;
    emailAddress: string | null;
    openTime: string | null;
    closingTime: string | null;
};

/** Validates the optional facility fields root may edit; returns null when none are given or any is invalid. */
function facilityEditFields(body: Record<string, unknown>): FacilityEditFields | null {
    const text = (value: unknown, max: number): string | null | undefined => {
        if (value === undefined) return null;
        if (typeof value !== 'string') return undefined;
        const trimmed = value.trim();
        return trimmed && trimmed.length <= max ? trimmed : undefined;
    };
    const time = (value: unknown): string | null | undefined => {
        if (value === undefined) return null;
        return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : undefined;
    };
    const emailAddress = text(body.emailAddress, 255);
    const fields = {
        name: text(body.name, 160),
        address: text(body.streetAddress, 1000),
        mobileNumber: text(body.mobileNumber, 14),
        landlineNumber: text(body.landlineNumber, 14),
        emailAddress: emailAddress && !/^\S+@\S+\.\S+$/.test(emailAddress) ? undefined : emailAddress,
        openTime: time(body.openTime),
        closingTime: time(body.closingTime),
    };
    const values = Object.values(fields);
    if (values.some((value) => value === undefined) || values.every((value) => value === null)) return null;
    return fields as FacilityEditFields;
}

/**
 * Re-checks the signed-in root password for a sensitive step-up. Wrong attempts are limited per root user
 * (never per IP); the response is written here and false is returned when the step-up fails.
 */
async function confirmRootPassword(request: Request, response: Response, currentPassword: string): Promise<boolean> {
    const limiterKey = `root-step-up:${request.authenticatedUser!.userId}`;
    const retryAfter = passwordChangeLimiter.retryAfterSeconds(limiterKey);
    if (retryAfter > 0) {
        response.set('Retry-After', String(retryAfter));
        MakeHttpResponse(response, 'Too many incorrect attempts. Try again later.', true, null, 429);
        return false;
    }
    if (!currentPassword || !(await PasswordHelper.verify(currentPassword, request.authenticatedUser!.passwordHash))) {
        passwordChangeLimiter.recordFailure(limiterKey);
        MakeHttpResponse(response, 'Current root password is incorrect.', true, null, 400);
        return false;
    }
    passwordChangeLimiter.clear(limiterKey);
    return true;
}

/** Requires the root password when an account's email would change; false means the response was already written. */
async function confirmEmailChange(
    request: Request,
    response: Response,
    targetUserId: number,
    newEmail: string,
    body: Record<string, unknown>,
): Promise<boolean> {
    const existing = await dbConnection.execute(
        sql`select email_address as email from users where id=${targetUserId} limit 1`,
    );
    const existingEmail = String((existing.rows[0] as { email?: string } | undefined)?.email ?? '').toLowerCase();
    if (existingEmail === newEmail) return true;
    if (body.emailChangeConfirmed !== 'true') {
        MakeHttpResponse(
            response,
            'Verify your current root password before changing this account email.',
            true,
            null,
            400,
        );
        return false;
    }
    return confirmRootPassword(
        request,
        response,
        typeof body.emailEditPassword === 'string' ? body.emailEditPassword : '',
    );
}

/** Provides database-wide reporting and appointment cancellation exclusively for root accounts. */
export default class RootPortalController {
    /** Returns a root-visible user's facility assignments and the active facilities that can be added. */
    static async userFacilities(request: Request, response: Response): Promise<void> {
        const userId = positiveId(request.params.id);
        if (!userId) {
            MakeHttpResponse(response, 'Provide a valid user.', true, null, 400);
            return;
        }
        const roleResult = await dbConnection.execute(sql`
            select r.code from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
            join roles r on r.id = ur.role_id where u.id = ${userId} and u.deleted_at is null limit 1
        `);
        const role = String((roleResult.rows[0] as { code?: string } | undefined)?.code ?? '');
        if (!role) {
            MakeHttpResponse(response, 'User was not found.', true, null, 404);
            return;
        }
        if (!['admin', 'doctor', 'nurse', 'staff'].includes(role)) {
            MakeHttpResponse(
                response,
                'This role does not use facility assignments.',
                false,
                { role, facilities: [], availableFacilities: [] },
                200,
            );
            return;
        }
        const assigned =
            role === 'doctor'
                ? await dbConnection.execute(sql`
                      select f.id, f.name, f.city_municipality as "cityMunicipality", f.province, f.is_active as "isActive"
                      from doctor_facilities df join doctors d on d.id = df.doctor_id join facilities f on f.id = df.facility_id
                      where d.user_id = ${userId} and df.is_active = true order by f.name
                  `)
                : await dbConnection.execute(sql`
                      select f.id, f.name, f.city_municipality as "cityMunicipality", f.province, f.is_active as "isActive"
                      from staff_facilities sf join facilities f on f.id = sf.facility_id
                      where sf.user_id = ${userId} and sf.is_active = true order by f.name
                  `);
        const available =
            role === 'doctor'
                ? await dbConnection.execute(sql`
                      select f.id, f.name, f.city_municipality as "cityMunicipality", f.province from facilities f
                      where f.is_active = true and not exists (
                          select 1 from doctor_facilities df join doctors d on d.id = df.doctor_id
                          where d.user_id = ${userId} and df.facility_id = f.id and df.is_active = true
                      ) order by f.name
                  `)
                : await dbConnection.execute(sql`
                      select f.id, f.name, f.city_municipality as "cityMunicipality", f.province from facilities f
                      where f.is_active = true and not exists (
                          select 1 from staff_facilities sf
                          where sf.user_id = ${userId} and sf.facility_id = f.id and sf.is_active = true
                      ) order by f.name
                  `);
        MakeHttpResponse(
            response,
            'User facility assignments retrieved.',
            false,
            { role, facilities: assigned.rows, availableFacilities: available.rows },
            200,
        );
    }

    /** Adds an active facility assignment to a root-visible facility user. */
    static async assignUserFacility(request: Request, response: Response): Promise<void> {
        const userId = positiveId(request.params.id);
        const facilityId = positiveId(request.body?.facilityId);
        if (!userId || !facilityId) {
            MakeHttpResponse(response, 'Choose a valid user and facility.', true, null, 400);
            return;
        }
        const roleResult = await dbConnection.execute(sql`
            select r.code from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
            join roles r on r.id = ur.role_id where u.id = ${userId} and u.deleted_at is null limit 1
        `);
        const role = String((roleResult.rows[0] as { code?: string } | undefined)?.code ?? '');
        if (!['admin', 'doctor', 'nurse', 'staff'].includes(role)) {
            MakeHttpResponse(response, 'Only facility roles can be assigned to a facility.', true, null, 400);
            return;
        }
        const facility = await dbConnection.execute(
            sql`select id from facilities where id = ${facilityId} and is_active = true limit 1`,
        );
        if (!facility.rows.length) {
            MakeHttpResponse(response, 'Choose an active facility.', true, null, 400);
            return;
        }
        if (role === 'doctor') {
            const doctor = await dbConnection.execute(
                sql`select id from doctors where user_id = ${userId} and is_active = true limit 1`,
            );
            const doctorId = Number((doctor.rows[0] as { id?: number } | undefined)?.id);
            if (!doctorId) {
                MakeHttpResponse(response, 'The doctor profile is unavailable.', true, null, 409);
                return;
            }
            await dbConnection.execute(sql`
                insert into doctor_facilities (doctor_id, facility_id, is_active, created_at, updated_at)
                values (${doctorId}, ${facilityId}, true, now(), now())
                on conflict (doctor_id, facility_id) do update set is_active = true, updated_at = now()
            `);
        } else {
            await dbConnection.execute(sql`
                insert into staff_facilities (user_id, facility_id, is_active, created_at, updated_at)
                values (${userId}, ${facilityId}, true, now(), now())
                on conflict (user_id, facility_id) do update set is_active = true, updated_at = now()
            `);
        }
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'user.facility-assigned',
            title: 'A facility assignment was added',
            body: 'A user can now access an assigned facility.',
            resourceType: 'user',
            resourceId: String(userId),
            invalidates: ['root.directory', 'root.overview'],
        });
        MakeHttpResponse(response, 'Facility assignment added.', false, null, 201);
    }

    /** Removes one active facility assignment from a root-visible facility user. */
    static async removeUserFacility(request: Request, response: Response): Promise<void> {
        const userId = positiveId(request.params.id);
        const facilityId = positiveId(request.params.facilityId);
        if (!userId || !facilityId) {
            MakeHttpResponse(response, 'Provide a valid user and facility.', true, null, 400);
            return;
        }
        const roleResult = await dbConnection.execute(sql`
            select r.code from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null
            join roles r on r.id = ur.role_id where u.id = ${userId} and u.deleted_at is null limit 1
        `);
        const role = String((roleResult.rows[0] as { code?: string } | undefined)?.code ?? '');
        let result;
        try {
            result =
                role === 'doctor'
                    ? await dbConnection.transaction(async (tx) => {
                          await assertNoOpenDoctorVisits(tx, [userId], facilityId);
                          return tx.execute(
                              sql`update doctor_facilities set is_active = false, updated_at = now() where facility_id = ${facilityId} and doctor_id in (select id from doctors where user_id = ${userId}) and is_active = true returning id`,
                          );
                      })
                    : ['admin', 'nurse', 'staff'].includes(role)
                      ? await dbConnection.execute(
                            sql`update staff_facilities set is_active = false, updated_at = now() where user_id = ${userId} and facility_id = ${facilityId} and is_active = true returning id`,
                        )
                      : { rows: [] };
        } catch (error) {
            if (!(error instanceof ScheduleError)) throw error;
            MakeHttpResponse(response, error.message, true, null, error.status);
            return;
        }
        if (!result.rows.length) {
            MakeHttpResponse(response, 'Facility assignment was not found.', true, null, 404);
            return;
        }
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'user.facility-removed',
            title: 'A facility assignment was removed',
            body: 'A user no longer has access to a facility.',
            resourceType: 'user',
            resourceId: String(userId),
            invalidates: ['root.directory', 'root.overview'],
        });
        MakeHttpResponse(response, 'Facility assignment removed.', false, null, 200);
    }

    /** Returns the active facilities and specializations available while provisioning a root-managed account. */
    static async userFormOptions(_request: Request, response: Response): Promise<void> {
        const [facilities, specializations] = await Promise.all([
            dbConnection.execute(
                sql`select id, name, city_municipality as "cityMunicipality", province from facilities where is_active = true order by name`,
            ),
            dbConnection.execute(sql`select id, name from specializations order by name`),
        ]);
        MakeHttpResponse(
            response,
            'User form options retrieved.',
            false,
            { facilities: facilities.rows, specializations: specializations.rows },
            200,
        );
    }

    /** Creates a complete, unassigned user account from the root user directory. */
    static async createUser(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const value = (key: string, maxLength = 255) =>
            typeof body[key] === 'string' ? body[key].trim().slice(0, maxLength) : '';
        const firstName = value('firstName');
        const middleName = value('middleName') || null;
        const lastName = value('lastName');
        const dateOfBirth = calendarDate(body.dateOfBirth);
        const gender = value('gender');
        const nationality = value('nationality') || null;
        const country = value('country', 255) || 'PH';
        const religion = value('religion') || null;
        const address = value('address') || null;
        const cityMunicipality = value('cityMunicipality') || null;
        const province = value('province') || null;
        const mobileNumber = value('mobileNumber', 14) || null;
        const email = value('email').toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const role = value('role').toLowerCase();
        const specializationId = positiveId(body.specializationId);
        const facilityId = positiveId(body.facilityId);
        const isFacilityRole = ['admin', 'doctor', 'nurse', 'staff'].includes(role);

        if (
            !firstName ||
            !lastName ||
            !dateOfBirth ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            password.length < 12 ||
            !userRoles.includes(role as (typeof userRoles)[number]) ||
            !['', 'male', 'female', 'not-specified'].includes(gender) ||
            (role === 'doctor' && !specializationId)
        ) {
            MakeHttpResponse(
                response,
                'Provide a complete identity, valid email, 12-character password, supported role, and doctor specialization when applicable.',
                true,
                null,
                400,
            );
            return;
        }

        const duplicate = await dbConnection.execute(
            sql`select id from users where lower(email_address) = ${email} limit 1`,
        );
        if (duplicate.rows.length) {
            MakeHttpResponse(response, 'An account already uses this email address.', true, null, 409);
            return;
        }
        const roleResult = await dbConnection.execute(sql`select id from roles where code = ${role} limit 1`);
        const roleId = Number((roleResult.rows[0] as { id?: number } | undefined)?.id);
        if (!roleId) throw new Error('Requested role has not been seeded.');
        if (role === 'doctor') {
            const specialization = await dbConnection.execute(
                sql`select id from specializations where id = ${specializationId} limit 1`,
            );
            if (!specialization.rows.length) {
                MakeHttpResponse(response, 'Choose a valid doctor specialization.', true, null, 400);
                return;
            }
        }
        if (facilityId) {
            if (!isFacilityRole) {
                MakeHttpResponse(response, 'Only facility roles can be assigned to a facility.', true, null, 400);
                return;
            }
            const facility = await dbConnection.execute(
                sql`select id from facilities where id = ${facilityId} and is_active = true limit 1`,
            );
            if (!facility.rows.length) {
                MakeHttpResponse(response, 'Choose an active facility.', true, null, 400);
                return;
            }
        }

        const created = await dbConnection.transaction(async (transaction) => {
            const personResult = await transaction.execute(sql`
                insert into person (first_name, middle_name, last_name, date_of_birth, gender, nationality, country, religion, address, city_municipality, province, mobile_number, created_at, updated_at)
                values (${firstName}, ${middleName}, ${lastName}, ${dateOfBirth}, ${gender || null}, ${nationality}, ${country}, ${religion}, ${address}, ${cityMunicipality}, ${province}, ${mobileNumber}, now(), now())
                returning id
            `);
            const personId = Number((personResult.rows[0] as { id?: number } | undefined)?.id);
            const userResult = await transaction.execute(sql`
                insert into users (email_address, password_hash, is_active, display_name, person_id, created_at, profile_completed)
                values (${email}, ${await PasswordHelper.hash(password)}, true, ${`${firstName} ${lastName}`}, ${personId}, now(), true)
                returning id
            `);
            const userId = Number((userResult.rows[0] as { id?: number } | undefined)?.id);
            await transaction.execute(
                sql`insert into user_roles (user_id, role_id, created_at) values (${userId}, ${roleId}, now())`,
            );
            if (role === 'doctor')
                await transaction.execute(
                    sql`insert into doctors (user_id, specialization_id, is_active, created_at) values (${userId}, ${specializationId}, true, now())`,
                );
            if (facilityId && role === 'doctor')
                await transaction.execute(sql`
                    insert into doctor_facilities (doctor_id, facility_id, is_active, created_at, updated_at)
                    select id, ${facilityId}, true, now(), now() from doctors where user_id = ${userId}
                `);
            if (facilityId && ['admin', 'nurse', 'staff'].includes(role))
                await transaction.execute(
                    sql`insert into staff_facilities (user_id, facility_id, is_active, created_at, updated_at) values (${userId}, ${facilityId}, true, now(), now())`,
                );
            return { id: userId, displayName: `${firstName} ${lastName}` };
        });
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'user.created',
            title: 'A user was added',
            body: `A new ${role} account was created.`,
            resourceType: 'user',
            resourceId: String(created.id),
            invalidates: ['root.directory', 'root.overview'],
        });
        MakeHttpResponse(response, 'User account created.', false, created, 201);
    }

    /** Returns the root-only form lookups required to register a facility. */
    static async facilityFormOptions(request: Request, response: Response): Promise<void> {
        const provinceId = positiveId(request.query.provinceId);
        const municipalityId = positiveId(request.query.municipalityId);
        const [organizations, facilityTypes, provinces, municipalities, barangays] = await Promise.all([
            dbConnection.execute(sql`select id, name from organizations where is_active = true order by name`),
            dbConnection.execute(sql`select id, name from facility_types order by name`),
            dbConnection.execute(
                sql`select province_id as id, province_name as name from ph_provinces order by province_name`,
            ),
            provinceId
                ? dbConnection.execute(
                      sql`select municipality_id as id, municipality_name as name from ph_municipalities where province_id = ${provinceId} order by municipality_name`,
                  )
                : Promise.resolve({ rows: [] }),
            municipalityId
                ? dbConnection.execute(
                      sql`select barangay_id as id, barangay_name as name from ph_barangays where municipality_id = ${municipalityId} order by barangay_name`,
                  )
                : Promise.resolve({ rows: [] }),
        ]);
        MakeHttpResponse(
            response,
            'Facility form options retrieved.',
            false,
            {
                organizations: organizations.rows,
                facilityTypes: facilityTypes.rows,
                provinces: provinces.rows,
                municipalities: municipalities.rows,
                barangays: barangays.rows,
            },
            200,
        );
    }

    /** Registers a facility from the root workspace with validated reference locations. */
    static async createFacility(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const organizationId = positiveId(body.organizationId);
        const facilityTypeId = positiveId(body.facilityTypeId);
        const provinceId = positiveId(body.provinceId);
        const municipalityId = positiveId(body.municipalityId);
        const barangayId = positiveId(body.barangayId);
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 255) : '';
        const streetAddress = typeof body.streetAddress === 'string' ? body.streetAddress.trim().slice(0, 1000) : '';
        const mobileNumber = typeof body.mobileNumber === 'string' ? body.mobileNumber.trim().slice(0, 14) : '';
        const landlineNumber = typeof body.landlineNumber === 'string' ? body.landlineNumber.trim().slice(0, 14) : '';
        const emailAddress = typeof body.emailAddress === 'string' ? body.emailAddress.trim().slice(0, 255) : '';
        const openTime = typeof body.openTime === 'string' && /^\d{2}:\d{2}$/.test(body.openTime) ? body.openTime : '';
        const closingTime =
            typeof body.closingTime === 'string' && /^\d{2}:\d{2}$/.test(body.closingTime) ? body.closingTime : '';
        if (
            !organizationId ||
            !facilityTypeId ||
            !provinceId ||
            !municipalityId ||
            !barangayId ||
            !name ||
            !streetAddress ||
            !mobileNumber ||
            !landlineNumber ||
            !/^\S+@\S+\.\S+$/.test(emailAddress) ||
            !openTime ||
            !closingTime ||
            closingTime <= openTime
        ) {
            MakeHttpResponse(
                response,
                'Complete the facility identity, contact, hours, and Philippine address fields.',
                true,
                null,
                400,
            );
            return;
        }
        const location = await dbConnection.execute(
            sql`select p.province_name as province, m.municipality_name as municipality, b.barangay_name as barangay from ph_provinces p join ph_municipalities m on m.province_id = p.province_id join ph_barangays b on b.municipality_id = m.municipality_id where p.province_id = ${provinceId} and m.municipality_id = ${municipalityId} and b.barangay_id = ${barangayId} limit 1`,
        );
        const place = location.rows[0] as { province: string; municipality: string; barangay: string } | undefined;
        if (!place) {
            MakeHttpResponse(
                response,
                'Choose a matching province, city or municipality, and barangay.',
                true,
                null,
                400,
            );
            return;
        }
        const facility = await dbConnection.transaction(async (tx) => {
            const result = await tx.execute(
                sql`insert into facilities (organization_id, facility_type_id, name, address, city_municipality, province, mobile_number, landline_number, email_address, open_time, closing_time, is_active) values (${organizationId}, ${facilityTypeId}, ${name}, ${`${streetAddress}, Barangay ${place.barangay}`}, ${place.municipality}, ${place.province}, ${mobileNumber}, ${landlineNumber}, ${emailAddress}, ${openTime}, ${closingTime}, true) returning id, name`,
            );
            const created = result.rows[0] as { id: number; name: string } | undefined;
            if (!created) return null;

            // The migration trigger covers every insert path; this explicit, conflict-safe assignment
            // keeps the root creation workflow atomic if the trigger is unavailable during a rollout.
            await tx.execute(sql`
                insert into facility_templates (facility_id, template_definition_id, subject_template, html_template, source_definition_version)
                select ${created.id}, d.id, d.subject_template, d.default_html, d.current_version
                from template_definitions d
                where d.scope = 'facility'
                on conflict (facility_id, template_definition_id) do nothing
            `);
            return created;
        });
        if (facility)
            await createNotification({
                scope: 'root',
                actorUserId: request.authenticatedUser!.userId,
                type: 'facility.created',
                title: 'A facility was added',
                body: 'A new facility is available in the directory.',
                resourceType: 'facility',
                resourceId: String(facility.id),
                invalidates: ['root.directory', 'root.overview', 'root.catalogs'],
            });
        if (facility) void sendFacilityWelcomeEmail(emailAddress, facility.name).catch(() => undefined);
        MakeHttpResponse(response, 'Facility created.', false, facility, 201);
    }

    /** Lists organizations with the number of facilities currently registered to each one. */
    static async organizations(request: Request, response: Response): Promise<void> {
        const currentPage = page(request.query.page);
        const currentPageSize = pageSize(request.query.pageSize);
        const term = search(request.query.search).toLowerCase();
        const pattern = `%${term}%`;
        const offset = (currentPage - 1) * currentPageSize;
        const result = await dbConnection.execute(
            sql`select o.id, o.name, o.organization_type as "organizationType", o.contact_email as email, o.contact_number as "contactNumber", concat_ws(', ', o.contact_address_1, o.contact_address_2, o.contact_barangay, o.contact_municipality_or_city, o.contact_province) as "contactAddress", o.is_active as "isActive", count(f.id)::int as "facilityCount", count(*) over()::int as "totalCount" from organizations o left join facilities f on f.organization_id = o.id where lower(concat_ws(' ', o.name, o.organization_type, o.contact_email, o.contact_number, o.contact_address_1, o.contact_address_2, o.contact_barangay, o.contact_municipality_or_city, o.contact_province)) like ${pattern} group by o.id, o.name, o.organization_type, o.contact_email, o.contact_number, o.contact_address_1, o.contact_address_2, o.contact_barangay, o.contact_municipality_or_city, o.contact_province, o.is_active order by o.id desc limit ${currentPageSize} offset ${offset}`,
        );
        MakeHttpResponse(response, 'Organizations retrieved.', false, rows(result, currentPage, currentPageSize), 200);
    }

    /** Creates a root-managed organization after validating its public contact profile. */
    static async createOrganization(request: Request, response: Response): Promise<void> {
        const body = request.body as Record<string, unknown>;
        const name = typeof body?.name === 'string' ? body.name.replace(/\s+/g, ' ').trim() : '';
        const organizationType = typeof body?.organizationType === 'string' ? body.organizationType : '';
        const contactEmail = typeof body?.contactEmail === 'string' ? body.contactEmail.trim().toLowerCase() : '';
        const contactNumber =
            typeof body?.contactNumber === 'string' ? body.contactNumber.replace(/\s+/g, ' ').trim() : '';
        const contactProvince = typeof body?.contactProvince === 'string' ? body.contactProvince.trim() : '';
        const contactMunicipalityOrCity =
            typeof body?.contactMunicipalityOrCity === 'string' ? body.contactMunicipalityOrCity.trim() : '';
        const contactBarangay = typeof body?.contactBarangay === 'string' ? body.contactBarangay.trim() : '';
        const contactAddress1 = typeof body?.contactAddress1 === 'string' ? body.contactAddress1.trim() : '';
        const contactAddress2 = typeof body?.contactAddress2 === 'string' ? body.contactAddress2.trim() : '';
        if (
            !['public', 'private', 'non-profit'].includes(organizationType) ||
            name.length < 2 ||
            name.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ||
            contactEmail.length > 255 ||
            contactNumber.length < 7 ||
            contactNumber.length > 14 ||
            contactProvince.length < 2 ||
            contactProvince.length > 255 ||
            contactMunicipalityOrCity.length < 2 ||
            contactMunicipalityOrCity.length > 255 ||
            contactBarangay.length < 2 ||
            contactBarangay.length > 255 ||
            contactAddress1.length < 2 ||
            contactAddress1.length > 1000 ||
            contactAddress2.length > 1000
        ) {
            MakeHttpResponse(
                response,
                'Provide an organization name, type, valid contact email and number, plus a complete contact address.',
                true,
                null,
                400,
            );
            return;
        }
        const existing = await dbConnection.execute(
            sql`select id from organizations where lower(name) = lower(${name}) limit 1`,
        );
        if (existing.rows.length) {
            MakeHttpResponse(response, 'An organization with that name already exists.', true, null, 409);
            return;
        }
        const result = await dbConnection.execute(
            sql`insert into organizations (name, organization_type, contact_email, contact_number, contact_province, contact_municipality_or_city, contact_barangay, contact_address_1, contact_address_2, is_active) values (${name}, ${organizationType}, ${contactEmail}, ${contactNumber}, ${contactProvince}, ${contactMunicipalityOrCity}, ${contactBarangay}, ${contactAddress1}, ${contactAddress2 || null}, true) returning id, name, organization_type as "organizationType", contact_email as email, contact_number as "contactNumber", contact_province as "contactProvince", contact_municipality_or_city as "contactMunicipalityOrCity", contact_barangay as "contactBarangay", contact_address_1 as "contactAddress1", contact_address_2 as "contactAddress2", is_active as "isActive"`,
        );
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'directory-record.created',
            title: 'An organization was added',
            body: 'The root organization directory has changed.',
            resourceType: 'organizations',
            resourceId: String(result.rows[0]?.id ?? ''),
            invalidates: ['root.directory', 'root.overview'],
        });
        MakeHttpResponse(response, 'Organization created.', false, result.rows[0] ?? null, 201);
    }

    /** Returns a database-wide facility record and its operational snapshot. */
    static async facilityDetails(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        if (!id) {
            MakeHttpResponse(response, 'Provide a valid facility.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select f.id, f.name, f.address, f.city_municipality as "cityMunicipality", f.province, f.mobile_number as "mobileNumber", f.landline_number as "landlineNumber", f.email_address as email, f.open_time as "openTime", f.closing_time as "closingTime", f.is_active as "isActive", ft.name as "facilityType", o.name as organization, (select count(*)::int from appointments a where a.facility_id=f.id and a.deleted_at is null) as "totalAppointments", (select count(*)::int from appointments a where a.facility_id=f.id and a.deleted_at is null and a.status='confirmed') as confirmed, (select count(*)::int from appointments a where a.facility_id=f.id and a.deleted_at is null and a.status='cancelled') as cancelled, (select count(*)::int from appointments a where a.facility_id=f.id and a.deleted_at is null and a.status='completed') as completed, (select count(distinct user_id)::int from (select d.user_id from doctor_facilities df join doctors d on d.id=df.doctor_id where df.facility_id=f.id and df.is_active union select user_id from staff_facilities sf where sf.facility_id=f.id and sf.is_active) members) as "totalUsers", (select count(*)::int from doctor_schedules ds where ds.facility_id=f.id) as "totalSchedules", coalesce((select json_agg(x order by x.month) from (select to_char(date_trunc('month', appointment_date), 'Mon') as month, count(*)::int as completed from appointments where facility_id=f.id and deleted_at is null and status='completed' and extract(year from appointment_date)=extract(year from current_date) group by date_trunc('month', appointment_date)) x), '[]'::json) as trend, coalesce((select json_agg(x order by x.name) from (select 'Admin' as role, concat_ws(' ',p.first_name,p.last_name) as name, u.email_address as email from staff_facilities sf join users u on u.id=sf.user_id join person p on p.id=u.person_id join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id and r.code='admin' where sf.facility_id=f.id and sf.is_active and u.deleted_at is null) x),'[]'::json) as admins, coalesce((select json_agg(x order by x.name) from (select concat_ws(' ',p.first_name,p.last_name) as name, u.email_address as email, s.name as specialization from doctor_facilities df join doctors d on d.id=df.doctor_id join users u on u.id=d.user_id join person p on p.id=u.person_id join specializations s on s.id=d.specialization_id where df.facility_id=f.id and df.is_active and u.deleted_at is null) x),'[]'::json) as doctors, coalesce((select json_agg(x order by x.name) from (select initcap(r.code) as role, concat_ws(' ',p.first_name,p.last_name) as name, u.email_address as email from staff_facilities sf join users u on u.id=sf.user_id join person p on p.id=u.person_id join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id and r.code in ('nurse','staff') where sf.facility_id=f.id and sf.is_active and u.deleted_at is null) x),'[]'::json) as team from facilities f join facility_types ft on ft.id=f.facility_type_id join organizations o on o.id=f.organization_id where f.id=${id} limit 1`,
        );
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'Facility was not found.', true, null, 404);
            return;
        }
        MakeHttpResponse(response, 'Facility details retrieved.', false, result.rows[0], 200);
    }
    /** Generates a network-wide PDF report without accepting a facility context. */
    static async downloadReport(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const patientId = positiveId(request.query.patientId);
        const status = typeof request.query.status === 'string' ? request.query.status : '';
        const from = request.query.from === undefined ? '' : calendarDate(request.query.from);
        const to = request.query.to === undefined ? '' : calendarDate(request.query.to);
        const reportKinds = [
            'patients',
            'appointments',
            'metrics',
            'directory',
            'medical-record',
            'medical-certificate',
            'facilities',
            'schedules',
        ];
        if (!reportKinds.includes(kind) || (kind.startsWith('medical-') && !patientId)) {
            MakeHttpResponse(
                response,
                'Provide a valid report and select a patient for medical reports.',
                true,
                null,
                400,
            );
            return;
        }
        if (
            (status && !appointmentStatuses.includes(status)) ||
            from === undefined ||
            to === undefined ||
            (from && to && from > to)
        ) {
            MakeHttpResponse(response, 'Provide valid report filters.', true, null, 400);
            return;
        }

        let title = 'Network report';
        let columns: string[] = [];
        let data: Record<string, unknown>[] = [];
        if (kind === 'metrics') {
            title = 'Network metrics';
            const result = await dbConnection.execute(
                sql`select count(*)::int as facilities, (select count(*)::int from users where deleted_at is null) as users, (select count(*)::int from appointments where deleted_at is null and (${from ?? ''} = '' or appointment_date >= ${from ?? ''}::date) and (${to ?? ''} = '' or appointment_date <= ${to ?? ''}::date)) as appointments, (select count(*)::int from appointments where deleted_at is null and status = 'completed' and (${from ?? ''} = '' or appointment_date >= ${from ?? ''}::date) and (${to ?? ''} = '' or appointment_date <= ${to ?? ''}::date)) as completed`,
            );
            const metrics = result.rows[0] as Record<string, unknown> | undefined;
            columns = ['Measure', 'Value'];
            data = [
                { Measure: 'Facilities', Value: metrics?.facilities ?? 0 },
                { Measure: 'Active accounts', Value: metrics?.users ?? 0 },
                { Measure: 'Appointments', Value: metrics?.appointments ?? 0 },
                { Measure: 'Completed visits', Value: metrics?.completed ?? 0 },
            ];
        } else if (kind === 'appointments') {
            title = 'Network appointment register';
            columns = ['Date', 'Time', 'Patient', 'Doctor', 'Facility', 'Status', 'Reference'];
            data = (
                await dbConnection.execute(
                    sql`select a.appointment_date as "Date", a.appointment_time as "Time", concat(pp.first_name, ' ', pp.last_name) as "Patient", concat(dp.first_name, ' ', dp.last_name) as "Doctor", f.name as "Facility", a.status as "Status", a.reference_code as "Reference" from appointments a join facilities f on f.id = a.facility_id join users pu on pu.id = a.patient_user_id join person pp on pp.id = pu.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id where a.deleted_at is null and (${status} = '' or a.status::text = ${status}) order by a.appointment_date desc, a.appointment_time desc nulls last limit 5000`,
                )
            ).rows as Record<string, unknown>[];
        } else if (kind === 'patients') {
            title = 'Network patient register';
            columns = ['Patient', 'Email', 'City', 'Appointments'];
            data = (
                await dbConnection.execute(
                    sql`select concat(p.first_name, ' ', p.last_name) as "Patient", u.email_address as "Email", p.city_municipality as "City/Municipality", count(a.id)::int as "Appointments" from users u join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'patient' left join appointments a on a.patient_user_id = u.id and a.deleted_at is null where u.deleted_at is null group by u.id, p.first_name, p.last_name, u.email_address, p.city_municipality order by "Patient" limit 5000`,
                )
            ).rows as Record<string, unknown>[];
        } else if (kind === 'directory') {
            title = 'Network care directory';
            columns = ['Role', 'Name', 'Email', 'Specialization'];
            data = (
                await dbConnection.execute(
                    sql`select initcap(r.code) as "Role", coalesce(nullif(u.display_name, ''), concat(p.first_name, ' ', p.last_name)) as "Name", u.email_address as "Email", s.name as "Specialization" from users u join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id left join doctors d on d.user_id = u.id left join specializations s on s.id = d.specialization_id where u.deleted_at is null order by "Role", "Name" limit 5000`,
                )
            ).rows as Record<string, unknown>[];
        } else if (kind === 'facilities') {
            title = 'Network facility register';
            columns = ['Facility', 'Type', 'City', 'Email', 'Active'];
            data = (
                await dbConnection.execute(
                    sql`select f.name as "Facility", ft.name as "Type", f.city_municipality as "City/Municipality", f.email_address as "Email", f.is_active as "Active" from facilities f join facility_types ft on ft.id = f.facility_type_id order by f.name limit 5000`,
                )
            ).rows as Record<string, unknown>[];
        } else if (kind === 'schedules') {
            title = 'Network doctor schedules';
            columns = ['Date', 'Start', 'End', 'Doctor', 'Facility', 'Specialization'];
            data = (
                await dbConnection.execute(
                    sql`select ds.scheduled_date as "Date", ds.time_in as "Start", ds.time_out as "End", concat(p.first_name, ' ', p.last_name) as "Doctor", f.name as "Facility", s.name as "Specialization" from doctor_schedules ds join facilities f on f.id = ds.facility_id join doctors d on d.id = ds.doctor_id join users u on u.id = d.user_id join person p on p.id = u.person_id join specializations s on s.id = d.specialization_id order by ds.scheduled_date desc, ds.time_in desc limit 5000`,
                )
            ).rows as Record<string, unknown>[];
        } else {
            const result = await dbConnection
                .execute(
                    sql`select concat(p.first_name, ' ', p.last_name) as patient, a.appointment_date as "Date", a.status as "Status", concat(dp.first_name, ' ', dp.last_name) as "Doctor", f.name as "Facility", ao.diagnosis as "Diagnosis", ao.prescription as "Prescription" from users u join person p on p.id = u.person_id join appointments a on a.patient_user_id = u.id and a.deleted_at is null join facilities f on f.id = a.facility_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id left join appointment_outcomes ao on ao.appointment_id = a.id where u.id = ${patientId} order by a.appointment_date desc limit 5000`,
                )
                .then(decryptClinicalResult);
            const records = result.rows as Record<string, unknown>[];
            if (!records.length) {
                MakeHttpResponse(response, 'No medical visits were found for this patient.', true, null, 404);
                return;
            }
            title = kind === 'medical-certificate' ? 'Network medical certificate' : 'Network medical record';
            columns =
                kind === 'medical-certificate'
                    ? ['Patient', 'Doctor', 'Facility', 'Most recent visit', 'Clinical note']
                    : ['Date', 'Status', 'Doctor', 'Facility', 'Diagnosis', 'Prescription'];
            data =
                kind === 'medical-certificate'
                    ? [
                          {
                              Patient: records[0].patient,
                              Doctor: records[0].Doctor,
                              Facility: records[0].Facility,
                              'Most recent visit': records[0].Date,
                              'Clinical note': records[0].Diagnosis ?? 'No diagnosis recorded.',
                          },
                      ]
                    : records;
        }
        try {
            const templateResult = await dbConnection.execute(
                sql`select data_contract_key as "contractKey",default_html as html from template_definitions where scope='global' and slug=${`root-report-${kind}`} and kind='report' and is_active=true limit 1`,
            );
            const template = templateResult.rows[0] as { contractKey: string; html: string } | undefined;
            if (!template) {
                MakeHttpResponse(
                    response,
                    'The selected network report template is unavailable. Run the template seed and try again.',
                    true,
                    null,
                    503,
                );
                return;
            }
            const lines = data.length
                ? data.map((row) => columns.map((column) => `${column}: ${String(row[column] ?? '')}`).join(' | '))
                : ['No authorized data is available for this report.'];
            const reportRows = lines.map((line, index) => {
                const row = data[index];
                if (!row) return { line };
                const properties = Object.fromEntries(
                    Object.entries(row).map(([key, value]) => [
                        key
                            .replace(/[^a-zA-Z0-9]+(.)?/g, (_match, character: string | undefined) =>
                                character ? character.toUpperCase() : '',
                            )
                            .replace(/^./, (character) => character.toLowerCase()),
                        value ?? '',
                    ]),
                );
                return { ...properties, line };
            });
            const pdf = await renderHtmlPdf(
                renderTemplate(
                    template.html,
                    {
                        title,
                        summary: 'Authorized database-wide network report.',
                        rows: reportRows,
                    },
                    template.contractKey,
                    'root',
                    `root-report-${kind}`,
                ),
            );
            response.setHeader('Content-Type', 'application/pdf');
            response.setHeader('Content-Disposition', `attachment; filename="${kind}-network-report.pdf"`);
            response.setHeader('Cache-Control', 'no-store, private');
            response.status(200).send(pdf);
        } catch {
            MakeHttpResponse(response, 'The PDF renderer is unavailable. Please try again shortly.', true, null, 503);
        }
    }

    /** Returns database-wide dashboard metrics, including the latest three registration months and the seven-month facility trend. */
    static async overview(_request: Request, response: Response): Promise<void> {
        const result = await dbConnection.execute(sql`
            select
                (select count(*)::int from facilities) as "facilities",
                (select count(*)::int from users where deleted_at is null) as "users",
                (select count(*)::int from appointments where deleted_at is null) as "totalAppointments",
                (select count(*)::int from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id where r.code = 'patient' and u.deleted_at is null) as "patients",
                (select count(*)::int from doctors d join users u on u.id = d.user_id where d.is_active = true and u.deleted_at is null) as "doctors",
                (select count(*)::int from users u where u.deleted_at is null and exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = u.id and ur.deleted_at is null and r.code = 'nurse')) as "nurses",
                (select count(*)::int from users u where u.deleted_at is null and exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = u.id and ur.deleted_at is null and r.code = 'staff')) as "staff",
                (select count(*)::int from specializations) as "specializations",
                coalesce((select json_agg(item order by item."count" desc, item."name", item."id") from (
                    select s.id, s.name, count(u.id)::int as "count"
                    from specializations s
                    left join doctors d on d.specialization_id = s.id and d.is_active = true
                    left join users u on u.id = d.user_id and u.deleted_at is null
                    group by s.id, s.name
                ) item), '[]'::json) as "doctorsBySpecialization",
                coalesce((select json_agg(item order by item."date") from (
                    select appointment_date as "date", count(*)::int as "appointments"
                    from appointments where deleted_at is null and appointment_date >= current_date - interval '6 days'
                    group by appointment_date
                ) item), '[]'::json) as "trend",
                coalesce((
                    with months as (
                        select generate_series(
                            date_trunc('month', current_date) - interval '6 months',
                            date_trunc('month', current_date),
                            interval '1 month'
                        )::date as month_start
                    ), top_facilities as (
                        select f.id, f.name, count(a.id)::int as "totalAppointments"
                        from facilities f
                        join appointments a on a.facility_id = f.id
                            and a.deleted_at is null
                            and a.appointment_date >= (date_trunc('month', current_date) - interval '6 months')::date
                            and a.appointment_date < (date_trunc('month', current_date) + interval '1 month')::date
                        group by f.id, f.name
                        order by "totalAppointments" desc, f.name, f.id
                        limit 5
                    ), facility_month_counts as (
                        select tf.id, tf.name, tf."totalAppointments", m.month_start, count(a.id)::int as appointments
                        from top_facilities tf
                        cross join months m
                        left join appointments a on a.facility_id = tf.id
                            and a.deleted_at is null
                            and a.appointment_date >= m.month_start
                            and a.appointment_date < (m.month_start + interval '1 month')::date
                        group by tf.id, tf.name, tf."totalAppointments", m.month_start
                    )
                    select json_agg(item order by item."totalAppointments" desc, item.name, item.id)
                    from (
                        select tf.id, tf.name, tf."totalAppointments",
                            json_agg(
                                json_build_object(
                                    'month', to_char(tf.month_start, 'YYYY-MM-DD'),
                                    'appointments', tf.appointments
                                )
                                order by tf.month_start
                            ) as months
                        from facility_month_counts tf
                        group by tf.id, tf.name, tf."totalAppointments"
                    ) item
                ), '[]'::json) as "topFacilitiesByAppointmentTrend",
                coalesce((select json_agg(item order by item."count" desc) from (
                    select coalesce(status::text, 'pending') as "status", count(*)::int as "count"
                    from appointments
                    where deleted_at is null
                        and status in ('completed', 'pending', 'cancelled')
                        and appointment_date >= date_trunc('month', current_date)::date
                        and appointment_date < (date_trunc('month', current_date) + interval '1 month')::date
                    group by status
                ) item), '[]'::json) as "statuses",
                coalesce((
                    with months as (
                        select generate_series(
                            date_trunc('month', now() at time zone 'Asia/Manila') - interval '2 months',
                            date_trunc('month', now() at time zone 'Asia/Manila'),
                            interval '1 month'
                        )::date as month_start
                    )
                    select json_agg(item order by item.month)
                    from (
                        select to_char(m.month_start, 'YYYY-MM-DD') as month, count(u.id)::int as "count"
                        from months m
                        left join users u on u.deleted_at is null
                            and (u.created_at at time zone 'Asia/Manila') >= m.month_start
                            and (u.created_at at time zone 'Asia/Manila') < m.month_start + interval '1 month'
                        group by m.month_start
                    ) item
                ), '[]'::json) as "usersByMonth"
        `);
        MakeHttpResponse(response, 'Root overview retrieved.', false, result.rows[0] ?? {}, 200);
    }

    /** Updates the limited administrative fields that are safe to change from a root directory row. */
    static async updateDirectoryRecord(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const id = positiveId(request.params.id);
        const body = request.body as Record<string, unknown>;
        const firstName =
            typeof body.firstName === 'string' ? body.firstName.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
        const lastName =
            typeof body.lastName === 'string' ? body.lastName.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
        const displayName =
            typeof body.displayName === 'string' ? body.displayName.trim().replace(/\s+/g, ' ').slice(0, 255) : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 255) : '';
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 160) : '';
        const appointmentDate = calendarDate(body.appointmentDate);
        const appointmentTime =
            typeof body.appointmentTime === 'string' && /^\d{2}:\d{2}$/.test(body.appointmentTime)
                ? body.appointmentTime
                : '';
        if (!id || !['users', 'doctors', 'nurses', 'patients', 'staff', 'facilities', 'appointments'].includes(kind)) {
            MakeHttpResponse(response, 'Provide a valid root record.', true, null, 400);
            return;
        }
        let result: { rows: unknown[] };
        if (kind === 'users' && displayName && /^\S+@\S+\.\S+$/.test(email)) {
            if (!(await confirmEmailChange(request, response, id, email, body))) return;
            const duplicate = await dbConnection.execute(
                sql`select id from users where lower(email_address) = ${email} and id <> ${id} limit 1`,
            );
            if (duplicate.rows[0]) {
                MakeHttpResponse(response, 'That email address is already in use.', true, null, 409);
                return;
            }
            result = await dbConnection.execute(
                sql`update users set display_name = ${displayName}, email_address = ${email}, updated_at = now() where id = ${id} returning id`,
            );
        } else if (
            ['doctors', 'nurses', 'patients', 'staff'].includes(kind) &&
            firstName &&
            lastName &&
            /^\S+@\S+\.\S+$/.test(email)
        ) {
            const role = directoryRoleForKind(kind);
            const owner = await dbConnection.execute(
                kind === 'doctors'
                    ? sql`select u.id from doctors d join users u on u.id = d.user_id where d.id = ${id}`
                    : sql`select u.id from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = ${role} where u.id = ${id}`,
            );
            const ownerId = Number((owner.rows[0] as { id?: number } | undefined)?.id);
            if (Number.isSafeInteger(ownerId) && !(await confirmEmailChange(request, response, ownerId, email, body)))
                return;
            result = await dbConnection.transaction(async (tx) => {
                const user =
                    kind === 'doctors'
                        ? await tx.execute(
                              sql`select u.id, u.person_id as "personId" from doctors d join users u on u.id = d.user_id where d.id = ${id}`,
                          )
                        : await tx.execute(
                              sql`select u.id, u.person_id as "personId" from users u join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = ${role} where u.id = ${id}`,
                          );
                const target = user.rows[0] as { id: number; personId: number } | undefined;
                if (!target) return { rows: [] };
                const duplicate = await tx.execute(
                    sql`select id from users where lower(email_address) = ${email} and id <> ${target.id} limit 1`,
                );
                if (duplicate.rows[0]) return { rows: [] };
                await tx.execute(
                    sql`update users set display_name = ${`${firstName} ${lastName}`}, email_address = ${email}, updated_at = now() where id = ${target.id}`,
                );
                return tx.execute(
                    sql`update person set first_name = ${firstName}, last_name = ${lastName}, updated_at = now() where id = ${target.personId} returning id`,
                );
            });
        } else if (kind === 'facilities') {
            const fields = facilityEditFields(body);
            if (!fields) {
                MakeHttpResponse(response, 'Provide valid facility details to update.', true, null, 400);
                return;
            }
            result = await dbConnection.execute(sql`
                update facilities set
                    name = coalesce(${fields.name}, name),
                    address = coalesce(${fields.address}, address),
                    mobile_number = coalesce(${fields.mobileNumber}, mobile_number),
                    landline_number = coalesce(${fields.landlineNumber}, landline_number),
                    email_address = coalesce(${fields.emailAddress}, email_address),
                    open_time = coalesce(${fields.openTime}::time, open_time),
                    closing_time = coalesce(${fields.closingTime}::time, closing_time),
                    updated_at = now()
                where id = ${id}
                  and coalesce(${fields.closingTime}::time, closing_time) > coalesce(${fields.openTime}::time, open_time)
                returning id`);
        } else if (
            kind === 'appointments' &&
            appointmentDate &&
            appointmentDate <= appointmentBookingWindow().to &&
            /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(appointmentTime)
        ) {
            const source = await dbConnection.execute(
                sql`select facility_id from appointments where id=${id} and deleted_at is null and status='pending'`,
            );
            const visit = source.rows[0];
            try {
                result = visit
                    ? await reschedulePendingAppointment(
                          id,
                          appointmentDate,
                          appointmentTime,
                          Number(visit.facility_id),
                          request.authenticatedUser!.userId,
                      )
                    : source;
            } catch (error) {
                if (!(error instanceof ScheduleError)) throw error;
                MakeHttpResponse(response, error.message, true, null, error.status);
                return;
            }
        } else {
            MakeHttpResponse(response, 'Provide valid editable record details.', true, null, 400);
            return;
        }
        if (!result.rows[0]) {
            MakeHttpResponse(response, 'Record was not found or can no longer be edited.', true, null, 409);
            return;
        }
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: kind === 'appointments' ? 'appointment.updated' : 'directory-record.updated',
            title: kind === 'appointments' ? 'An appointment was updated' : 'A directory record was updated',
            body: 'The root directory has changed.',
            resourceType: kind,
            resourceId: String(id),
            invalidates: ['root.directory', 'root.appointments', 'root.overview'],
        });
        MakeHttpResponse(response, 'Record updated.', false, null, 200);
    }

    /** Returns one root-authorized account's editable identity, demographic, and contact fields. */
    static async directoryEditDetails(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const id = positiveId(request.params.id);
        if (!id || !editableDirectoryKinds.includes(kind)) {
            MakeHttpResponse(response, 'Provide a valid root directory record.', true, null, 400);
            return;
        }
        const target = (await directoryAccount(kind, id, true)).rows[0] as { id: number; personId: number } | undefined;
        if (!target) {
            MakeHttpResponse(response, 'Record not found.', true, null, 404);
            return;
        }
        const result = await dbConnection.execute(sql`
            select u.display_name as "displayName", u.email_address as email, u.is_active as "isActive",
                p.first_name as "firstName", p.middle_name as "middleName", p.last_name as "lastName",
                p.date_of_birth as "dateOfBirth", p.gender, p.mobile_number as "mobileNumber", p.address,
                p.city_municipality as "cityMunicipality", p.province, p.country, p.nationality, p.religion
            from users u join person p on p.id = u.person_id where u.id = ${target.id} limit 1
        `);
        MakeHttpResponse(response, 'Editable account details retrieved.', false, result.rows[0] ?? null, 200);
    }

    /** Verifies the signed-in root administrator before exposing an email field for editing. */
    static async verifyEmailEditUnlock(request: Request, response: Response): Promise<void> {
        const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : '';
        if (!(await confirmRootPassword(request, response, currentPassword))) return;
        MakeHttpResponse(response, 'Current root password verified.', false, null, 200);
    }

    /** Updates root-authorized personal and account details without exposing password hashes. */
    static async updateDirectoryProfile(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const id = positiveId(request.params.id);
        const body = request.body as Record<string, unknown>;
        const required = (key: string, maximum: number) =>
            typeof body[key] === 'string' ? body[key].trim().replace(/\s+/g, ' ').slice(0, maximum) : '';
        const optional = (key: string, maximum: number) => required(key, maximum) || null;
        const firstName = required('firstName', 100);
        const lastName = required('lastName', 100);
        const email = required('email', 255).toLowerCase();
        const displayName = required('displayName', 255) || `${firstName} ${lastName}`;
        const suppliedDate = typeof body.dateOfBirth === 'string' ? body.dateOfBirth.trim() : body.dateOfBirth;
        const dateOfBirth = suppliedDate == null || suppliedDate === '' ? null : calendarDate(suppliedDate);
        if (dateOfBirth === undefined) {
            MakeHttpResponse(response, 'Provide a valid date of birth in YYYY-MM-DD format.', true, null, 400);
            return;
        }
        const gender = ['male', 'female', 'not-specified'].includes(String(body.gender)) ? String(body.gender) : null;
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (
            !id ||
            !editableDirectoryKinds.includes(kind) ||
            !firstName ||
            !lastName ||
            !/^\S+@\S+\.\S+$/.test(email) ||
            (newPassword && (newPassword.length < 8 || newPassword.length > 256))
        ) {
            MakeHttpResponse(response, 'Provide valid account and personal information.', true, null, 400);
            return;
        }
        const target = (await directoryAccount(kind, id, true)).rows[0] as { id: number; personId: number } | undefined;
        if (!target) {
            MakeHttpResponse(response, 'Record not found.', true, null, 404);
            return;
        }
        if (!(await confirmEmailChange(request, response, target.id, email, body))) return;
        if (newPassword) {
            // SEC-10: setting another account's password needs root's own current password (canonical field currentPassword).
            const supplied = typeof body.currentPassword === 'string' ? body.currentPassword : body.emailEditPassword;
            if (!(await confirmRootPassword(request, response, typeof supplied === 'string' ? supplied : ''))) return;
        }
        const duplicate = await dbConnection.execute(
            sql`select id from users where lower(email_address) = ${email} and id <> ${target.id} limit 1`,
        );
        if (duplicate.rows[0]) {
            MakeHttpResponse(response, 'That email address is already in use.', true, null, 409);
            return;
        }
        const passwordHash = newPassword ? await PasswordHelper.hash(newPassword) : null;
        await dbConnection.transaction(async (tx) => {
            if (passwordHash) {
                await tx.execute(
                    sql`update users set display_name=${displayName}, email_address=${email}, password_hash=${passwordHash}, remember_token=null, remember_token_expires_at=null, remember_token_persistent=false, session_version=session_version+1, updated_at=now() where id=${target.id}`,
                );
            } else {
                await tx.execute(
                    sql`update users set display_name=${displayName}, email_address=${email}, updated_at=now() where id=${target.id}`,
                );
            }
            await tx.execute(
                sql`update person set first_name=${firstName}, middle_name=${optional('middleName', 100)}, last_name=${lastName}, date_of_birth=coalesce(${dateOfBirth}, date_of_birth), gender=${gender}, mobile_number=${optional('mobileNumber', 14)}, address=${optional('address', 1000)}, city_municipality=${optional('cityMunicipality', 255)}, province=${optional('province', 255)}, country=${optional('country', 255)}, nationality=${optional('nationality', 255)}, religion=${optional('religion', 255)}, updated_at=now() where id=${target.personId}`,
            );
        });
        MakeHttpResponse(response, 'Account and personal information updated.', false, null, 200);
    }

    /** Resets a root-authorized account password and revokes every remembered session. */
    static async resetDirectoryPassword(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const id = positiveId(request.params.id);
        const newPassword = typeof request.body?.newPassword === 'string' ? request.body.newPassword : '';
        if (!id || !editableDirectoryKinds.includes(kind) || newPassword.length < 8 || newPassword.length > 256) {
            MakeHttpResponse(
                response,
                'Provide a valid record and a password of at least 8 characters.',
                true,
                null,
                400,
            );
            return;
        }
        const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : '';
        if (!(await confirmRootPassword(request, response, currentPassword))) return;
        const target = (await directoryAccount(kind, id)).rows[0] as { id: number } | undefined;
        if (!target) {
            MakeHttpResponse(response, 'Record not found.', true, null, 404);
            return;
        }
        await dbConnection.execute(
            sql`update users set password_hash=${await PasswordHelper.hash(newPassword)}, remember_token=null, remember_token_expires_at=null, remember_token_persistent=false, session_version=session_version+1, updated_at=now() where id=${target.id}`,
        );
        MakeHttpResponse(response, 'Password reset. Remembered sessions have been revoked.', false, null, 200);
    }

    /** Retires a root directory account without removing its historical records. */
    static async softDeleteDirectoryRecord(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const id = positiveId(request.params.id);
        const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : '';
        if (!id || !['users', 'doctors', 'nurses', 'patients', 'staff'].includes(kind)) {
            MakeHttpResponse(response, 'Provide a valid root directory record.', true, null, 400);
            return;
        }
        if (!(await confirmRootPassword(request, response, currentPassword))) return;
        const target = (await directoryAccount(kind, id)).rows[0] as { id: number; personId: number } | undefined;
        if (!target) {
            MakeHttpResponse(response, 'Record was not found or has already been deleted.', true, null, 404);
            return;
        }
        if (target.id === request.authenticatedUser!.userId) {
            MakeHttpResponse(response, 'You cannot delete your own root account.', true, null, 409);
            return;
        }
        try {
            await dbConnection.transaction(async (tx) => {
                if (kind === 'doctors' || kind === 'users') await assertNoOpenDoctorVisits(tx, [target.id]);
                await tx.execute(
                    sql`update users set is_active = false, deleted_at = now(), remember_token = null, remember_token_expires_at = null, updated_at = now() where id = ${target.id}`,
                );
                await tx.execute(
                    sql`update person set deleted_at = now(), updated_at = now() where id = ${target.personId}`,
                );
                if (kind === 'doctors' || kind === 'users') {
                    await tx.execute(
                        sql`update doctors set is_active = false, deleted_at = now(), updated_at = now() where user_id = ${target.id}`,
                    );
                    await tx.execute(
                        sql`update doctor_facilities set is_active = false, updated_at = now() where doctor_id in (select id from doctors where user_id = ${target.id}) and is_active = true`,
                    );
                }
                if (kind === 'nurses' || kind === 'staff' || kind === 'users') {
                    await tx.execute(
                        sql`update staff_facilities set is_active = false, updated_at = now() where user_id = ${target.id} and is_active = true`,
                    );
                }
            });
        } catch (error) {
            if (!(error instanceof ScheduleError)) throw error;
            MakeHttpResponse(response, error.message, true, null, error.status);
            return;
        }
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'directory-record.deleted',
            title: 'A directory account was retired',
            body: 'The account is inactive and retained for audit history.',
            resourceType: kind,
            resourceId: String(id),
            invalidates: ['root.directory', 'root.overview'],
        });
        MakeHttpResponse(response, 'Record retired and account deactivated.', false, null, 200);
    }

    /** Restores a previously retired root directory account after password confirmation. */
    static async restoreDirectoryRecord(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const id = positiveId(request.params.id);
        const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : '';
        if (!id || !editableDirectoryKinds.includes(kind)) {
            MakeHttpResponse(response, 'Provide a valid root directory record.', true, null, 400);
            return;
        }
        if (!(await confirmRootPassword(request, response, currentPassword))) return;
        const target = (await directoryAccount(kind, id, true)).rows[0] as { id: number; personId: number } | undefined;
        if (!target || target.id === request.authenticatedUser!.userId) {
            MakeHttpResponse(response, 'Record was not found or cannot be restored.', true, null, 404);
            return;
        }
        const inactive = await dbConnection.execute(
            sql`select id from users where id = ${target.id} and deleted_at is not null`,
        );
        if (!inactive.rows[0]) {
            MakeHttpResponse(response, 'This account is already active.', true, null, 409);
            return;
        }
        await dbConnection.transaction(async (tx) => {
            await tx.execute(
                sql`update users set is_active = true, deleted_at = null, updated_at = now() where id = ${target.id}`,
            );
            await tx.execute(
                sql`update person set deleted_at = null, updated_at = now() where id = ${target.personId}`,
            );
            await tx.execute(
                sql`update doctors set is_active = true, deleted_at = null, updated_at = now() where user_id = ${target.id}`,
            );
            await tx.execute(
                sql`update doctor_facilities set is_active = true, updated_at = now() where doctor_id in (select id from doctors where user_id = ${target.id})`,
            );
            await tx.execute(
                sql`update staff_facilities set is_active = true, updated_at = now() where user_id = ${target.id}`,
            );
        });
        await createNotification({
            scope: 'root',
            actorUserId: request.authenticatedUser!.userId,
            type: 'directory-record.restored',
            title: 'A directory account was restored',
            body: 'The account is active and can sign in again.',
            resourceType: kind,
            resourceId: String(id),
            invalidates: ['root.directory', 'root.overview'],
        });
        MakeHttpResponse(response, 'Account access restored.', false, null, 200);
    }

    /** Lists a root-visible directory without a facility assignment filter. */
    static async directory(request: Request, response: Response): Promise<void> {
        const kind = typeof request.params.kind === 'string' ? request.params.kind : '';
        const currentPage = page(request.query.page);
        const currentPageSize = pageSize(request.query.pageSize);
        const term = search(request.query.search).toLowerCase();
        const specializationOnly = request.query.specializationOnly === 'true';
        const requestedRole = typeof request.query.role === 'string' ? request.query.role : '';
        const roleFilter = ['root', 'admin', 'doctor', 'nurse', 'staff', 'patient'].includes(requestedRole)
            ? requestedRole
            : '';
        const accountActive = request.query.active === 'true' ? true : request.query.active === 'false' ? false : null;
        const accountStatusScope =
            accountActive === true
                ? sql`u.is_active = true and u.deleted_at is null`
                : accountActive === false
                  ? sql`u.is_active = false and u.deleted_at is not null`
                  : sql`u.deleted_at is null`;
        const pattern = `%${term}%`;
        const offset = (currentPage - 1) * currentPageSize;
        const queries: Record<string, ReturnType<typeof sql>> = {
            organizations: sql`select o.id, o.name, o.organization_type as "organizationType", o.contact_email as email, o.contact_number as "contactNumber", concat_ws(', ', o.contact_address_1, o.contact_address_2, o.contact_barangay, o.contact_municipality_or_city, o.contact_province) as "contactAddress", o.is_active as "isActive", count(f.id)::int as "facilityCount", count(*) over()::int as "totalCount" from organizations o left join facilities f on f.organization_id = o.id where lower(concat_ws(' ', o.name, o.organization_type, o.contact_email, o.contact_number, o.contact_address_1, o.contact_address_2, o.contact_barangay, o.contact_municipality_or_city, o.contact_province)) like ${pattern} group by o.id, o.name, o.organization_type, o.contact_email, o.contact_number, o.contact_address_1, o.contact_address_2, o.contact_barangay, o.contact_municipality_or_city, o.contact_province, o.is_active order by o.id desc limit ${currentPageSize} offset ${offset}`,
            facilities: sql`select f.id, f.name, ft.name as "facilityType", f.address, f.city_municipality as "cityMunicipality", f.province, f.email_address as email, f.is_active as "isActive", count(*) over()::int as "totalCount" from facilities f join facility_types ft on ft.id = f.facility_type_id where lower(concat_ws(' ', f.name, f.address, f.city_municipality, f.province, f.email_address, ft.name)) like ${pattern} order by f.id desc limit ${currentPageSize} offset ${offset}`,
            patients: sql`select u.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", u.email_address as email, p.mobile_number as "mobileNumber", p.gender, p.city_municipality as "cityMunicipality", u.is_active as "isActive", count(*) over()::int as "totalCount" from users u join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'patient' where ${accountStatusScope} and lower(concat_ws(' ', p.first_name, p.last_name, u.email_address, p.city_municipality)) like ${pattern} order by u.id desc limit ${currentPageSize} offset ${offset}`,
            doctors: sql`select d.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", u.email_address as email, s.name as specialization, d.is_active as "isActive", count(distinct df.facility_id)::int as "facilityCount", count(*) over()::int as "totalCount" from doctors d join users u on u.id = d.user_id join person p on p.id = u.person_id join specializations s on s.id = d.specialization_id left join doctor_facilities df on df.doctor_id = d.id and df.is_active = true where ${accountStatusScope} and (${accountActive}::boolean is null or d.is_active = ${accountActive}) and (${accountActive}::boolean is distinct from false or d.deleted_at is not null) and (not ${specializationOnly} and lower(concat_ws(' ', p.first_name, p.last_name, u.email_address, s.name)) like ${pattern} or ${specializationOnly} and lower(s.name) like ${pattern}) group by d.id, u.avatar_url, p.first_name, p.last_name, u.email_address, s.name, d.is_active order by d.id desc limit ${currentPageSize} offset ${offset}`,
            nurses: sql`select u.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", u.email_address as email, u.is_active as "isActive", count(distinct sf.facility_id)::int as "facilityCount", count(*) over()::int as "totalCount" from users u join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'nurse' left join staff_facilities sf on sf.user_id = u.id and sf.is_active = true where ${accountStatusScope} and lower(concat_ws(' ', p.first_name, p.last_name, u.email_address)) like ${pattern} group by u.id, u.avatar_url, p.first_name, p.last_name, u.email_address, u.is_active order by u.id desc limit ${currentPageSize} offset ${offset}`,
            staff: sql`select u.id, u.avatar_url as "avatarUrl", p.first_name as "firstName", p.last_name as "lastName", u.email_address as email, u.is_active as "isActive", count(distinct sf.facility_id)::int as "facilityCount", count(*) over()::int as "totalCount" from users u join person p on p.id = u.person_id join user_roles ur on ur.user_id = u.id and ur.deleted_at is null join roles r on r.id = ur.role_id and r.code = 'staff' left join staff_facilities sf on sf.user_id = u.id and sf.is_active = true where ${accountStatusScope} and lower(concat_ws(' ', p.first_name, p.last_name, u.email_address)) like ${pattern} group by u.id, u.avatar_url, p.first_name, p.last_name, u.email_address, u.is_active order by u.id desc limit ${currentPageSize} offset ${offset}`,
            users: sql`select u.id, u.avatar_url as "avatarUrl", u.display_name as "displayName", u.email_address as email, r.code as role, u.is_active as "isActive", u.last_login_at as "lastLoginAt", count(*) over()::int as "totalCount" from users u left join user_roles ur on ur.user_id = u.id and ur.deleted_at is null left join roles r on r.id = ur.role_id where ${accountStatusScope} and (${roleFilter} = '' or r.code = ${roleFilter}) and lower(concat_ws(' ', u.display_name, u.email_address, r.code)) like ${pattern} order by u.id desc limit ${currentPageSize} offset ${offset}`,
            specializations: sql`select s.id, s.name, s.description, s.is_active as "isActive", count(d.id)::int as "doctorCount", count(*) over()::int as "totalCount" from specializations s left join doctors d on d.specialization_id = s.id and d.is_active = true where lower(concat_ws(' ', s.name, s.description)) like ${pattern} group by s.id, s.name, s.description, s.is_active order by s.id desc limit ${currentPageSize} offset ${offset}`,
        };
        const query = queries[kind];
        if (!query) {
            MakeHttpResponse(response, 'Unknown root directory.', true, null, 404);
            return;
        }
        MakeHttpResponse(
            response,
            'Root directory retrieved.',
            false,
            rows(await dbConnection.execute(query), currentPage, currentPageSize),
            200,
        );
    }

    /** Creates a network-wide doctor specialization for root administrators only. */
    static async createSpecialization(request: Request, response: Response): Promise<void> {
        const body = request.body;
        const rawName = typeof body?.name === 'string' ? body.name : '';
        const rawDescription = typeof body?.description === 'string' ? body.description : '';
        const name = rawName.replace(/\s+/g, ' ').trim();
        const description = rawDescription.trim();

        if (
            !body ||
            typeof body !== 'object' ||
            Array.isArray(body) ||
            typeof body.name !== 'string' ||
            (body.description !== undefined && typeof body.description !== 'string') ||
            name.length < 2 ||
            name.length > 120 ||
            description.length > 1000
        ) {
            MakeHttpResponse(
                response,
                'Provide a specialization name between 2 and 120 characters and an optional description up to 1,000 characters.',
                true,
                null,
                400,
            );
            return;
        }

        const existing = await dbConnection.execute(
            sql`select id from specializations where lower(name) = lower(${name}) limit 1`,
        );
        if (existing.rows.length) {
            MakeHttpResponse(response, 'A specialization with that name already exists.', true, null, 409);
            return;
        }

        const result = await dbConnection.execute(
            sql`insert into specializations (name, description, is_active) values (${name}, ${description || null}, true) returning id, name, description, is_active as "isActive", created_at as "createdAt"`,
        );
        MakeHttpResponse(response, 'Specialization created.', false, result.rows[0] ?? null, 201);
    }

    /** Lists facility type lookup values with the number of facilities that use each type. */
    static async facilityTypes(request: Request, response: Response): Promise<void> {
        const currentPage = page(request.query.page);
        const currentPageSize = pageSize(request.query.pageSize);
        const term = search(request.query.search).toLowerCase();
        const pattern = `%${term}%`;
        const offset = (currentPage - 1) * currentPageSize;
        const result = await dbConnection.execute(sql`
            select
                ft.id,
                ft.name,
                ft.description,
                count(f.id)::int as "facilityCount",
                count(*) over()::int as "totalCount"
            from facility_types ft
            left join facilities f on f.facility_type_id = ft.id
            where lower(concat_ws(' ', ft.name, ft.description)) like ${pattern}
            group by ft.id, ft.name, ft.description
            order by ft.name asc nulls last, ft.id asc
            limit ${currentPageSize} offset ${offset}
        `);
        MakeHttpResponse(response, 'Facility types retrieved.', false, rows(result, currentPage, currentPageSize), 200);
    }

    /** Creates a network-wide facility type lookup value for root administrators only. */
    static async createFacilityType(request: Request, response: Response): Promise<void> {
        const body = request.body;
        const name = typeof body?.name === 'string' ? body.name.replace(/\s+/g, ' ').trim() : '';
        const description = typeof body?.description === 'string' ? body.description.trim() : '';
        if (
            !body ||
            typeof body !== 'object' ||
            Array.isArray(body) ||
            typeof body.name !== 'string' ||
            (body.description !== undefined && typeof body.description !== 'string') ||
            name.length < 2 ||
            name.length > 255 ||
            description.length > 255
        ) {
            MakeHttpResponse(
                response,
                'Provide a facility type name between 2 and 255 characters and an optional description up to 255 characters.',
                true,
                null,
                400,
            );
            return;
        }

        const existing = await dbConnection.execute(
            sql`select id from facility_types where lower(name) = lower(${name}) limit 1`,
        );
        if (existing.rows.length) {
            MakeHttpResponse(response, 'A facility type with that name already exists.', true, null, 409);
            return;
        }

        const result = await dbConnection.execute(
            sql`insert into facility_types (name, description) values (${name}, ${description || null}) returning id, name, description`,
        );
        MakeHttpResponse(response, 'Facility type created.', false, result.rows[0] ?? null, 201);
    }

    /** Lists every non-deleted appointment without deriving a facility context. */
    static async appointments(request: Request, response: Response): Promise<void> {
        const currentPage = page(request.query.page);
        const currentPageSize = pageSize(request.query.pageSize);
        const query = search(request.query.search).toLowerCase();
        const pattern = `%${query}%`;
        const status = typeof request.query.status === 'string' ? request.query.status : '';
        const dateFrom = typeof request.query.dateFrom === 'string' ? request.query.dateFrom : '';
        const dateTo = typeof request.query.dateTo === 'string' ? request.query.dateTo : '';
        const facilityId = positiveId(request.query.facilityId);
        const doctorId = positiveId(request.query.doctorId);
        const sortBy = typeof request.query.sortBy === 'string' ? request.query.sortBy : 'updatedAt';
        const sortDirection = request.query.sortDirection === 'asc' ? sql`asc` : sql`desc`;
        const sortColumn =
            {
                id: sql`id`,
                facilityId: sql`"facilityId"`,
                referenceCode: sql`"referenceCode"`,
                status: sql`status`,
                isFollowup: sql`"isFollowup"`,
                appointmentDate: sql`"appointmentDate"`,
                appointmentTime: sql`"appointmentTime"`,
                updatedAt: sql`"updatedAt"`,
                facilityName: sql`"facilityName"`,
                patient: sql`patient`,
                doctor: sql`doctor`,
                specialization: sql`specialization`,
            }[sortBy] ?? sql`"updatedAt"`;
        if (
            (request.query.facilityId && !facilityId) ||
            (request.query.doctorId && !doctorId) ||
            (status && !appointmentStatuses.includes(status)) ||
            (dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) ||
            (dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) ||
            (dateFrom && dateTo && dateFrom > dateTo)
        ) {
            MakeHttpResponse(response, 'Unknown appointment status.', true, null, 400);
            return;
        }
        const offset = (currentPage - 1) * currentPageSize;
        const result = await dbConnection.execute(
            sql`select a.id, a.facility_id as "facilityId", a.reference_code as "referenceCode", a.status, a.is_followup as "isFollowup", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.updated_at as "updatedAt", f.name as "facilityName", concat(pp.first_name, ' ', pp.last_name) as patient, concat(dp.first_name, ' ', dp.last_name) as doctor, s.name as specialization, count(*) over()::int as "totalCount" from appointments a join facilities f on f.id = a.facility_id join users pu on pu.id = a.patient_user_id join person pp on pp.id = pu.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id where a.deleted_at is null and (${status} = '' or a.status::text = ${status}) and (${facilityId} = 0 or a.facility_id = ${facilityId}) and (${doctorId} = 0 or a.appointed_doctor_id = ${doctorId}) and (nullif(${dateFrom}::text, '')::date is null or a.appointment_date >= nullif(${dateFrom}::text, '')::date) and (nullif(${dateTo}::text, '')::date is null or a.appointment_date <= nullif(${dateTo}::text, '')::date) and lower(concat_ws(' ', a.reference_code, f.name, pp.first_name, pp.last_name, dp.first_name, dp.last_name, a.status::text)) like ${pattern} order by ${sortColumn} ${sortDirection} nulls last, id desc limit ${currentPageSize} offset ${offset}`,
        );
        MakeHttpResponse(
            response,
            'Root appointments retrieved.',
            false,
            rows(result, currentPage, currentPageSize),
            200,
        );
    }

    /** Provides root appointment filter options without a facility context. */
    static async appointmentFilters(_request: Request, response: Response): Promise<void> {
        const result = await dbConnection.execute(
            sql`select coalesce(json_agg(f order by f.name), '[]'::json) as facilities, coalesce((select json_agg(d order by d.name) from (select d.id, concat(p.first_name, ' ', p.last_name) as name from doctors d join users u on u.id = d.user_id join person p on p.id = u.person_id) d), '[]'::json) as doctors from (select id, name from facilities) f`,
        );
        MakeHttpResponse(response, 'Root appointment filters retrieved.', false, result.rows[0] ?? {}, 200);
    }

    /** Returns root appointment details with the appointment's clinician and recorded outcome. */
    static async appointmentDetails(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const result = await dbConnection
            .execute(
                sql`select a.id, pp.first_name as "firstName", pp.last_name as "lastName", a.reference_code as "referenceCode", a.status, a.is_followup as "isFollowup", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.cancel_reason as "cancelReason", a.reschedule_reason as "rescheduleReason", f.name as "facilityName", concat(pp.first_name, ' ', pp.last_name) as patient, concat(dp.first_name, ' ', dp.last_name) as "appointedDoctor", s.name as "appointedDoctorSpecialization", concat(adp.first_name, ' ', adp.last_name) as "attendedDoctor", ads.name as "attendedDoctorSpecialization", ao.diagnosis, ao.prescription, v.heart_rate as "heartRate", v.blood_oxygen_level as "bloodOxygenLevel", v.temperature, v.weight, v.blood_glucose as "bloodGlucose", v.blood_pressure as "bloodPressure", v.alergies as allergies, coalesce(nullif(concat_ws(' ', vp.first_name, vp.last_name), ''), vu.display_name) as "vitalsRecordedBy" from appointments a join facilities f on f.id = a.facility_id join users pu on pu.id = a.patient_user_id join person pp on pp.id = pu.person_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id left join doctors ad on ad.id = a.attended_doctor_id left join users adu on adu.id = ad.user_id left join person adp on adp.id = adu.person_id left join specializations ads on ads.id = ad.specialization_id left join appointment_outcomes ao on ao.appointment_id = a.id left join lateral (select * from appointment_patient_vitals where appointment_id=a.id order by updated_at desc nulls last,id desc limit 1) v on true left join users vu on vu.id = v.user_id left join person vp on vp.id = vu.person_id where a.id = ${id} and a.deleted_at is null limit 1`,
            )
            .then(decryptClinicalResult);
        MakeHttpResponse(
            response,
            result.rows[0] ? 'Root appointment details retrieved.' : 'Appointment not found.',
            !result.rows[0],
            result.rows[0] ?? null,
            result.rows[0] ? 200 : 404,
        );
    }

    /** Cancels a root-visible pending or confirmed appointment with the standard reason rule. */
    static async cancelAppointment(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const reason = typeof request.body?.reason === 'string' ? request.body.reason.trim() : '';
        if (!id || reason.length > 500 || (request.body?.reason != null && typeof request.body.reason !== 'string')) {
            MakeHttpResponse(
                response,
                'Provide a valid appointment and a reason of at most 500 characters.',
                true,
                null,
                400,
            );
            return;
        }
        const result = await cancelAppointmentReservation(
            sql`update appointments set status = 'cancelled', cancel_reason = ${encryptClinical(reason || null, 'appointments.cancel_reason')}, cancelled_at = now(), updated_at = now() where id = ${id} and deleted_at is null and status in ('pending', 'confirmed') and (status = 'pending' or ${reason} <> '') returning id`,
            id,
            request.authenticatedUser!.userId,
        );
        if (!result.rows[0]) {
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

    /** Sends a network-level appointment update without accepting a facility context. */
    static async notifyAppointment(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        if (!id) {
            MakeHttpResponse(response, 'Provide a valid appointment.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(
            sql`select u.email_address as email, a.facility_id as "facilityId", concat(pp.first_name, ' ', pp.last_name) as "patientName", f.name as "facilityName", concat(dp.first_name, ' ', dp.last_name) as "doctorName", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, a.reference_code as "referenceCode" from appointments a join users u on u.id = a.patient_user_id join person pp on pp.id = u.person_id join facilities f on f.id = a.facility_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id where a.id = ${id} and a.deleted_at is null limit 1`,
        );
        const appointment = result.rows[0] as
            (Parameters<typeof sendAppointmentNotificationEmail>[1] & { email: string }) | undefined;
        if (!appointment) {
            MakeHttpResponse(response, 'Appointment not found.', true, null, 404);
            return;
        }
        if (!(await sendAppointmentNotificationEmail(appointment.email, appointment))) {
            MakeHttpResponse(response, 'Appointment email is not configured.', true, null, 503);
            return;
        }
        MakeHttpResponse(response, 'Appointment notification sent.', false, null, 200);
    }

    /** Returns root-only patient appointment counts and the latest appointment. */
    static async patientDetails(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const result = await dbConnection
            .execute(
                sql`select u.id, p.first_name as "firstName", p.last_name as "lastName", coalesce(json_build_object('pending', count(*) filter (where a.status = 'pending'), 'confirmed', count(*) filter (where a.status = 'confirmed'), 'completed', count(*) filter (where a.status = 'completed'), 'cancelled', count(*) filter (where a.status = 'cancelled')), '{}'::json) as counts, coalesce((select json_agg(item order by item."appointmentDate" desc, item."appointmentTime" desc nulls last) from (select a2.reference_code as "referenceCode", a2.appointment_date as "appointmentDate", a2.appointment_time as "appointmentTime", concat(dp.first_name, ' ', dp.last_name) as doctor, ao.diagnosis, ao.prescription from appointments a2 join doctors d on d.id = a2.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id left join appointment_outcomes ao on ao.appointment_id = a2.id where a2.patient_user_id = u.id and a2.deleted_at is null order by a2.appointment_date desc, a2.appointment_time desc nulls last limit 1) item), '[]'::json) as "recentAppointments" from users u join person p on p.id = u.person_id left join appointments a on a.patient_user_id = u.id and a.deleted_at is null where u.id = ${id} and u.deleted_at is null and exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = u.id and ur.deleted_at is null and r.code = 'patient') group by u.id, p.first_name, p.last_name limit 1`,
            )
            .then(decryptClinicalResult);
        MakeHttpResponse(
            response,
            result.rows[0] ? 'Root patient details retrieved.' : 'Patient not found.',
            !result.rows[0],
            result.rows[0] ?? null,
            result.rows[0] ? 200 : 404,
        );
    }

    /** Returns a root-only doctor's network-wide profile, attended patients, and recent appointments. */
    static async doctorDetails(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const patientPage = page(request.query.page);
        const patientPageSize = pageSize(request.query.pageSize);
        const patientSearch = search(request.query.search);
        if (!id) {
            MakeHttpResponse(response, 'Provide a valid doctor.', true, null, 400);
            return;
        }
        const profile = await dbConnection.execute(sql`
            select d.id, u.avatar_url as "avatarUrl", concat_ws(' ', p.first_name, p.last_name) as name,
                u.email_address as email, s.name as specialization,
                coalesce(string_agg(distinct f.name, ', ' order by f.name) filter (where df.is_active = true and f.is_active = true), '') as "facilityNames"
            from doctors d
            join users u on u.id = d.user_id and u.deleted_at is null
            join person p on p.id = u.person_id
            join specializations s on s.id = d.specialization_id
            left join doctor_facilities df on df.doctor_id = d.id
            left join facilities f on f.id = df.facility_id
            where d.id = ${id} and d.is_active = true
            group by d.id, u.avatar_url, p.first_name, p.last_name, u.email_address, s.name
            limit 1
        `);
        if (!profile.rows[0]) {
            MakeHttpResponse(response, 'Doctor not found.', true, null, 404);
            return;
        }
        const patientOffset = (patientPage - 1) * patientPageSize;
        const patientPattern = `%${patientSearch.toLowerCase()}%`;
        const [patients, appointments, metrics] = await Promise.all([
            dbConnection.execute(sql`
                select u.id, concat_ws(' ', p.first_name, p.last_name) as name, u.email_address as email,
                    max(a.appointment_date) as "lastAppointmentDate", count(*)::int as "appointmentCount",
                    coalesce(string_agg(distinct f.name, ', ' order by f.name), '') as "facilityNames",
                    count(*) over()::int as "totalCount"
                from appointments a
                join users u on u.id = a.patient_user_id
                join person p on p.id = u.person_id
                join facilities f on f.id = a.facility_id
                where a.attended_doctor_id = ${id} and a.deleted_at is null
                    and lower(concat_ws(' ', p.first_name, p.last_name, u.email_address)) like ${patientPattern}
                group by u.id, p.first_name, p.last_name, u.email_address
                order by "lastAppointmentDate" desc, name
                limit ${patientPageSize} offset ${patientOffset}
            `),
            dbConnection.execute(sql`
                select a.id, a.reference_code as "referenceCode", a.appointment_date as "appointmentDate",
                    a.appointment_time as "appointmentTime", a.status, f.name as "facilityName",
                    concat_ws(' ', p.first_name, p.last_name) as "patientName"
                from appointments a
                join users u on u.id = a.patient_user_id
                join person p on p.id = u.person_id
                join facilities f on f.id = a.facility_id
                where a.appointed_doctor_id = ${id} and a.deleted_at is null
                order by a.appointment_date desc, a.appointment_time desc nulls last, a.id desc
                limit 5
            `),
            dbConnection.execute(sql`
                select count(distinct a.patient_user_id) filter (where a.attended_doctor_id = ${id})::int as "patientsAttended",
                    count(*) filter (where a.appointed_doctor_id = ${id})::int as "appointmentsAppointed",
                    count(*) filter (where a.attended_doctor_id = ${id})::int as "appointmentsAttended",
                    (select count(*)::int from doctor_schedules ds where ds.doctor_id = ${id}
                        and (ds.scheduled_date > (now() at time zone 'Asia/Manila')::date
                            or (ds.scheduled_date = (now() at time zone 'Asia/Manila')::date
                                and coalesce(ds.time_out, ds.time_in) > (now() at time zone 'Asia/Manila')::time))) as "currentSchedules"
                from appointments a
                where a.deleted_at is null
            `),
        ]);
        MakeHttpResponse(
            response,
            'Root doctor details retrieved.',
            false,
            {
                profile: profile.rows[0],
                patients: rows(patients, patientPage, patientPageSize),
                recentAppointments: appointments.rows,
                metrics: metrics.rows[0],
            },
            200,
        );
    }

    /** Returns a root-visible nurse profile, active facilities, and recorded appointment vitals. */
    static async nurseDetails(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        if (!id) {
            MakeHttpResponse(response, 'Provide a valid nurse.', true, null, 400);
            return;
        }
        const [profile, vitals] = await Promise.all([
            dbConnection.execute(
                sql`select u.id,u.avatar_url as "avatarUrl",concat_ws(' ',p.first_name,p.last_name) as name,u.email_address as email,coalesce(string_agg(distinct f.name, ', ' order by f.name) filter(where sf.is_active and f.is_active),'') as "facilityNames" from users u join person p on p.id=u.person_id join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id and r.code='nurse' left join staff_facilities sf on sf.user_id=u.id left join facilities f on f.id=sf.facility_id where u.id=${id} and u.deleted_at is null group by u.id,u.avatar_url,p.first_name,p.last_name,u.email_address limit 1`,
            ),
            dbConnection.execute(
                sql`select a.id,a.reference_code as "referenceCode",concat_ws(' ',p.first_name,p.last_name) as "patientName",f.name as "facilityName",a.appointment_date as "appointmentDate",v.heart_rate as "heartRate",v.blood_pressure as "bloodPressure",v.temperature,v.blood_oxygen_level as "bloodOxygenLevel" from appointment_patient_vitals v join appointments a on a.id=v.appointment_id join users u on u.id=a.patient_user_id join person p on p.id=u.person_id join facilities f on f.id=a.facility_id where a.deleted_at is null and v.user_id = ${id} order by v.updated_at desc nulls last limit 20`,
            ),
        ]);
        MakeHttpResponse(
            response,
            profile.rows[0] ? 'Root nurse details retrieved.' : 'Nurse not found.',
            !profile.rows[0],
            profile.rows[0] ? { profile: profile.rows[0], vitals: vitals.rows } : null,
            profile.rows[0] ? 200 : 404,
        );
    }

    /** Fetches explicitly requested personal data for a root-visible patient. */
    static async patientSensitive(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const result = await dbConnection.execute(
            sql`select p.middle_name as "middleName", p.date_of_birth as "dateOfBirth", p.gender, p.mobile_number as "mobileNumber", u.email_address as email, p.address, p.city_municipality as "cityMunicipality", p.province, p.country, p.nationality, p.religion from users u join person p on p.id = u.person_id where u.id = ${id} and u.deleted_at is null and exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = u.id and ur.deleted_at is null and r.code = 'patient')`,
        );
        MakeHttpResponse(
            response,
            result.rows[0] ? 'Personal details retrieved.' : 'Patient not found.',
            !result.rows[0],
            result.rows[0] ?? null,
            result.rows[0] ? 200 : 404,
        );
    }
    /** Returns root-only appointment metadata and attended-doctor filters for one patient. */
    static async patientConsultations(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const facilityId = positiveId(request.query.facilityId);
        const doctorId = positiveId(request.query.doctorId);
        const dateFrom = calendarDate(request.query.dateFrom);
        const dateTo = calendarDate(request.query.dateTo);
        const status = typeof request.query.status === 'string' ? request.query.status : '';
        if (
            !id ||
            (request.query.facilityId && !facilityId) ||
            (request.query.doctorId && !doctorId) ||
            (request.query.dateFrom && !dateFrom) ||
            (request.query.dateTo && !dateTo) ||
            (dateFrom && dateTo && dateFrom > dateTo) ||
            (status && !appointmentStatuses.includes(status))
        ) {
            MakeHttpResponse(response, 'Provide valid consultation filters.', true, null, 400);
            return;
        }
        const result = await dbConnection.execute(sql`
            select a.id, a.reference_code as "referenceCode", a.status, a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.facility_id as "facilityId", f.name as "facilityName", a.appointed_doctor_id as "doctorId", concat(dp.first_name, ' ', dp.last_name) as doctor, s.name as specialization, exists(select 1 from appointment_outcomes ao where ao.appointment_id = a.id) as "hasOutcome"
            from appointments a
            join facilities f on f.id = a.facility_id
            join doctors d on d.id = a.appointed_doctor_id
            join users du on du.id = d.user_id
            join person dp on dp.id = du.person_id
            join specializations s on s.id = d.specialization_id
            where a.patient_user_id = ${id} and a.deleted_at is null
                and (${facilityId} = 0 or a.facility_id = ${facilityId})
                and (${doctorId} = 0 or a.appointed_doctor_id = ${doctorId})
                and (${dateFrom ?? ''} = '' or a.appointment_date >= nullif(${dateFrom ?? ''}, '')::date)
                and (${dateTo ?? ''} = '' or a.appointment_date <= nullif(${dateTo ?? ''}, '')::date)
                and (${status} = '' or a.status::text = ${status})
            order by a.appointment_date desc, a.appointment_time desc nulls last, a.id desc
        `);
        const appointments = result.rows as Array<{
            facilityId: number;
            facilityName: string;
            doctorId: number;
            doctor: string;
        }>;
        const facilities = [...new Map(appointments.map((item) => [item.facilityId, item.facilityName])).entries()]
            .map(([id, name]) => ({ id, name }))
            .sort((left, right) => left.name.localeCompare(right.name));
        const doctors = [...new Map(appointments.map((item) => [item.doctorId, item.doctor])).entries()]
            .map(([id, name]) => ({ id, name }))
            .sort((left, right) => left.name.localeCompare(right.name));
        MakeHttpResponse(
            response,
            'Patient consultations retrieved.',
            false,
            { appointments, facilities, doctors },
            200,
        );
    }
    /** Returns explicitly requested clinical outcomes for the already-authorized root patient consultation list. */
    static async patientConsultationOutcomes(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const facilityId = positiveId(request.query.facilityId);
        const doctorId = positiveId(request.query.doctorId);
        const appointmentId = positiveId(request.query.appointmentId);
        const dateFrom = calendarDate(request.query.dateFrom);
        const dateTo = calendarDate(request.query.dateTo);
        const status = typeof request.query.status === 'string' ? request.query.status : '';
        if (
            !id ||
            (request.query.facilityId && !facilityId) ||
            (request.query.doctorId && !doctorId) ||
            (request.query.appointmentId && !appointmentId) ||
            (request.query.dateFrom && !dateFrom) ||
            (request.query.dateTo && !dateTo) ||
            (dateFrom && dateTo && dateFrom > dateTo) ||
            (status && !appointmentStatuses.includes(status))
        ) {
            MakeHttpResponse(response, 'Provide valid consultation filters.', true, null, 400);
            return;
        }
        const result = await dbConnection
            .execute(
                sql`
            select a.id, ao.diagnosis, ao.prescription
            from appointments a
            left join appointment_outcomes ao on ao.appointment_id = a.id
            where a.patient_user_id = ${id} and a.deleted_at is null
                and (${facilityId} = 0 or a.facility_id = ${facilityId})
                and (${doctorId} = 0 or a.appointed_doctor_id = ${doctorId})
                and (${appointmentId} = 0 or a.id = ${appointmentId})
                and (${dateFrom ?? ''} = '' or a.appointment_date >= nullif(${dateFrom ?? ''}, '')::date)
                and (${dateTo ?? ''} = '' or a.appointment_date <= nullif(${dateTo ?? ''}, '')::date)
                and (${status} = '' or a.status::text = ${status})
            order by a.appointment_date desc, a.appointment_time desc nulls last, a.id desc
        `,
            )
            .then(decryptClinicalResult);
        MakeHttpResponse(response, 'Patient consultation outcomes retrieved.', false, result.rows, 200);
    }
    /** Downloads one root-authorized visit with appointment, clinician, and outcome information. */
    static async downloadCareTimelineReport(request: Request, response: Response): Promise<void> {
        const patientUserId = positiveId(request.params.id);
        const appointmentId = positiveId(request.params.appointmentId);
        if (!patientUserId || !appointmentId) {
            MakeHttpResponse(response, 'Provide a valid care record.', true, null, 400);
            return;
        }
        const result = await dbConnection
            .execute(
                sql`select concat(p.first_name, ' ', p.last_name) as "patientName", a.reference_code as "referenceCode", a.appointment_date as "appointmentDate", a.appointment_time as "appointmentTime", a.status, f.name as "facilityName", concat(dp.first_name, ' ', dp.last_name) as "doctorName", s.name as specialization, ao.diagnosis, ao.prescription from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id join facilities f on f.id = a.facility_id join doctors d on d.id = a.appointed_doctor_id join users du on du.id = d.user_id join person dp on dp.id = du.person_id join specializations s on s.id = d.specialization_id left join appointment_outcomes ao on ao.appointment_id = a.id where a.id = ${appointmentId} and a.patient_user_id = ${patientUserId} and a.deleted_at is null limit 1`,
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
    /** Fetches explicitly requested patient and clinical data for a root-visible appointment. */
    static async appointmentSensitive(request: Request, response: Response): Promise<void> {
        const id = positiveId(request.params.id);
        const result = await dbConnection
            .execute(
                sql`select p.date_of_birth as "dateOfBirth", p.gender, p.mobile_number as "mobileNumber", u.email_address as email, p.address, p.city_municipality as "cityMunicipality", a.patient_complaints as complaint, a.cancel_reason as "cancelReason" from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id where a.id = ${id} and a.deleted_at is null`,
            )
            .then(decryptClinicalResult);
        MakeHttpResponse(
            response,
            result.rows[0] ? 'Sensitive details retrieved.' : 'Appointment not found.',
            !result.rows[0],
            result.rows[0] ?? null,
            result.rows[0] ? 200 : 404,
        );
    }

    /** Lists every doctor schedule for the root calendar without facility filtering. */
    static async schedules(request: Request, response: Response): Promise<void> {
        const month = request.query.month ?? appointmentBookingWindow().from.slice(0, 7);
        if (typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) {
            MakeHttpResponse(response, 'Choose a valid calendar month.', true, null, 400);
            return;
        }
        const first = month + '-01';
        await ensureAllDoctorSchedules();
        const result = await dbConnection.execute(
            sql`select ds.id, ds.closed_at is not null as closed, ds.paired_nurse_user_id as "pairedNurseUserId", ds.scheduled_date as "scheduledDate", ds.time_in as "timeIn", ds.time_out as "timeOut", ds.max_slot as "maxSlot", f.name as "facilityName", concat(p.first_name, ' ', p.last_name) as doctor, s.name as specialization, concat_ws(' ', np.first_name, np.last_name) as "pairedNurseName", nu.avatar_url as "pairedNurseAvatarUrl" from doctor_schedules ds join facilities f on f.id = ds.facility_id join doctors d on d.id = ds.doctor_id join users u on u.id = d.user_id join person p on p.id = u.person_id join specializations s on s.id = d.specialization_id left join users nu on nu.id = ds.paired_nurse_user_id left join person np on np.id = nu.person_id where ds.scheduled_date between ${first}::date - extract(dow from ${first}::date)::int and ${first}::date - extract(dow from ${first}::date)::int + 41 order by ds.scheduled_date, ds.time_in`,
        );
        MakeHttpResponse(response, 'Root schedules retrieved.', false, result.rows, 200);
    }
}
