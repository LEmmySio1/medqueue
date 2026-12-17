import { sql } from 'drizzle-orm';
import { createNotification } from '../../app/services/NotificationService.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';
import { dbConnection } from '../database.ts';

const appointmentSeedPrefix = 'APPT';
type FacilityMemberRow = { facilityId: number; userId: number; role: string };
type AppointmentRow = { appointmentId: number; facilityId: number; patientUserId: number };

/**
 * Posts idempotent, privacy-minimized facility notifications for development assignments and appointments.
 *
 * @remarks Runs after the demo directory and appointments are committed. It uses the same notification
 * service as application mutations so recipient scoping and realtime invalidation events remain aligned.
 * @returns {Promise<number>} The number of source mutations represented by notification events.
 * @example
 * await NotificationSeed();
 */
export async function NotificationSeed(): Promise<number> {
    if (process.env.NODE_ENV === 'production') {
        SeedLogger.warning('Demo notifications', 'production environment detected; skipping.');
        return 0;
    }

    const [membersResult, appointmentsResult] = await Promise.all([
        dbConnection.execute(sql`
            select membership.facility_id as "facilityId", membership.user_id as "userId", r.code as role
            from (
                select sf.facility_id, sf.user_id
                from staff_facilities sf
                where sf.is_active = true
                union
                select df.facility_id, d.user_id
                from doctor_facilities df
                         join doctors d on d.id = df.doctor_id
                where df.is_active = true
            ) membership
                     join users u on u.id = membership.user_id
                     join user_roles ur on ur.user_id = membership.user_id and ur.deleted_at is null
                     join roles r on r.id = ur.role_id
            where (u.email_address like ${`%@medueue.dev`} or u.email_address like ${`%@seed.medqueue.local`})
              and not exists (
                select 1
                from notifications n
                where n.facility_id = membership.facility_id
                  and n.type = 'facility-member.created'
                  and n.resource_type = 'member'
                  and n.resource_id = membership.user_id::text
            )
            order by membership.facility_id, membership.user_id
        `),
        dbConnection.execute(sql`
            select a.id as "appointmentId", a.facility_id as "facilityId", a.patient_user_id as "patientUserId"
            from appointments a
            where a.reference_code like ${`${appointmentSeedPrefix}%`}
              and not exists (
                  select 1
                  from notifications n
                  where n.facility_id = a.facility_id
                    and n.type = 'appointment.created'
                    and n.resource_type = 'appointment'
                    and n.resource_id = a.id::text
              )
            order by a.id
        `),
    ]);
    const members = membersResult.rows as FacilityMemberRow[];
    const appointments = appointmentsResult.rows as AppointmentRow[];

    for (const { facilityId, userId, role } of members) {
        await createNotification({
            scope: 'facility',
            facilityId,
            type: 'facility-member.created',
            title: 'A team member was added',
            body: `A ${role} joined this facility.`,
            resourceType: 'member',
            resourceId: String(userId),
            invalidates: ['admin.members', 'admin.directory', 'root.directory'],
        });
    }

    for (const { appointmentId, facilityId, patientUserId } of appointments) {
        await createNotification({
            scope: 'facility',
            facilityId,
            actorUserId: patientUserId,
            type: 'appointment.created',
            title: 'A new appointment was created',
            body: 'Review the appointment queue.',
            resourceType: 'appointment',
            resourceId: String(appointmentId),
            invalidates: ['admin.appointments', 'admin.today-appointments', 'root.appointments', 'root.overview'],
        });
    }

    if (members.length === 0 && appointments.length === 0) {
        SeedLogger.warning('Demo notifications', 'member and appointment notifications already exist; skipping.');
    } else {
        SeedLogger.success(
            'Demo notifications',
            `created notifications for ${members.length} facility memberships and ${appointments.length} appointments.`,
        );
    }
    return members.length + appointments.length;
}
