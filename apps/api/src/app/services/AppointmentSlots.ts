import { createNotification } from './NotificationService.ts';
import { recordRealtimeEvent } from './RealtimeEventService.ts';
import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { ensureDoctorSchedules, ScheduleError } from '../models/DoctorSchedulePresetModel.ts';
import { calculateAppointmentSlots } from '@medqueue/utils';
type Executor = { execute(query: SQL): Promise<unknown> };
const appointmentMinutes = sql`coalesce(ds.appointment_minutes, case when ds.max_slot > 1 then greatest(1, floor(extract(epoch from (ds.time_out - ds.time_in)) / 60 / ds.max_slot)::integer) end)`;

/** Matches a dated session or an aligned calculated appointment within it (schedule alias ds). @example scheduleContainsTime('09:30') */
export function scheduleContainsTime(time: string) {
    return sql`ds.closed_at is null and coalesce(ds.max_slot,1) > 0 and ((${appointmentMinutes} is null and ds.time_in=${time}::time) or (${time}::time>=ds.time_in and extract(epoch from ${time}::time)+${appointmentMinutes}*60<=extract(epoch from ds.time_out) and mod(extract(epoch from (${time}::time-ds.time_in))::integer,${appointmentMinutes}*60)=0 and extract(epoch from (${time}::time-ds.time_in))/60/${appointmentMinutes}<ds.max_slot))`;
}
/** Matches occupied planned intervals, including midnight spillover (appointment alias a). @example appointmentReservationOverlap(date,'09:30',30,sourceId) */
export function appointmentReservationOverlap(date: string | Date, time: string, duration: number, excludeId?: number) {
    return sql`a.deleted_at is null and a.status in ('pending','confirmed','ongoing','completed')
        and a.id<>coalesce(${excludeId ?? null}::bigint,-1)
        and a.appointment_date between ${date}::date-1 and (${date}::date+${time}::time+make_interval(mins=>${duration}::integer))::date
        and a.appointment_date+a.appointment_time<${date}::date+${time}::time+make_interval(mins=>${duration}::integer)
        and a.appointment_date+a.appointment_time+make_interval(mins=>a.duration_minutes)>${date}::date+${time}::time`;
}
/** Locks and reserves capacity transactionally; pending visits occupy slots and cancelled/referred visits release them. @example lockDoctorSchedule(tx,1,2,'2026-11-02','09:30',42) */
export async function lockDoctorSchedule(
    tx: Executor,
    facilityId: number,
    doctorId: number,
    date: string,
    time: string,
    patientId?: number,
    excludeId?: number,
): Promise<{ durationMinutes: number }> {
    await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
    const result = (await tx.execute(
        sql`select ds.id,${appointmentMinutes} as appointment_minutes from doctor_schedules ds join doctor_facilities df on df.doctor_id=ds.doctor_id and df.facility_id=ds.facility_id and df.is_active=true join facilities f on f.id=ds.facility_id and f.is_active=true join doctors d on d.id=ds.doctor_id and d.is_active=true and d.deleted_at is null join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null where ds.facility_id=${facilityId} and ds.doctor_id=${doctorId} and ds.scheduled_date=${date}::date and ${scheduleContainsTime(time)} and (${date}::date+${time}::time)>(now() at time zone 'Asia/Manila') limit 1 for share of ds`,
    )) as { rows: { id: number; appointment_minutes: number | null }[] };
    const slot = result.rows[0];
    if (!slot)
        throw new ScheduleError(422, 'This appointment time is no longer available. Refresh and choose another slot.');
    const duration = slot.appointment_minutes ?? 30;
    const busy = (await tx.execute(
        sql`select count(*) filter(where coalesce(a.attended_doctor_id,a.appointed_doctor_id)=${doctorId})::integer as doctor_count,count(*) filter(where a.patient_user_id=${patientId ?? null}::bigint)::integer as patient_count from appointments a where ${appointmentReservationOverlap(date, time, duration, excludeId)}`,
    )) as { rows: { doctor_count: number; patient_count: number }[] };
    if (busy.rows[0].patient_count > 0 || busy.rows[0].doctor_count > 0)
        throw new ScheduleError(
            409,
            'The appointment at ' +
                time.slice(0, 5) +
                ' on ' +
                date +
                ' overlaps an existing consultation. Choose another available time.',
        );
    return { durationMinutes: duration };
}
/** Expands duty blocks into available appointment choices without exposing patient records. @example bookableAppointments(1,'2026-11-01','2026-12-01') */
export async function bookableAppointments(
    facilityId: number,
    from: string,
    to: string,
    excludeId?: number,
    doctorId?: number,
    individual = true,
) {
    const sessions = await dbConnection.execute(
        sql`select ds.id as "scheduleId",ds.scheduled_date::text as "scheduledDate",ds.time_in::text as "timeIn",ds.time_out::text as "timeOut",ds.max_slot as "maxSlot",${appointmentMinutes} as minutes,ds.doctor_id as "doctorId",p.first_name as "firstName",p.last_name as "lastName",s.name as specialization from doctor_schedules ds join doctor_facilities df on df.facility_id=ds.facility_id and df.doctor_id=ds.doctor_id and df.is_active=true join facilities f on f.id=ds.facility_id and f.is_active=true join doctors d on d.id=ds.doctor_id and d.is_active=true and d.deleted_at is null join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null join person p on p.id=u.person_id join specializations s on s.id=d.specialization_id where ds.facility_id=${facilityId} and ds.closed_at is null and coalesce(ds.max_slot,1) > 0 and ds.scheduled_date between ${from}::date and ${to}::date and (${doctorId ?? null}::integer is null or ds.doctor_id=${doctorId ?? null}::integer) order by ds.scheduled_date,ds.time_in`,
    );
    const occupied = await dbConnection.execute(
        sql`select coalesce(attended_doctor_id,appointed_doctor_id) as doctor,appointment_date::text as date,appointment_time::text as time,duration_minutes as duration from appointments where coalesce(attended_doctor_id,appointed_doctor_id) in (select doctor_id from doctor_facilities where facility_id=${facilityId}) and (${doctorId ?? null}::integer is null or coalesce(attended_doctor_id,appointed_doctor_id)=${doctorId ?? null}::integer) and deleted_at is null and status in ('pending','confirmed','ongoing','completed') and id<>coalesce(${excludeId ?? null}::bigint,-1) and appointment_date between ${from}::date-1 and ${to}::date`,
    );
    const clock = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
    const grouped = new Map<string, { start: number; end: number }[]>();
    for (const row of occupied.rows) {
        const start = clock(String(row.time)),
            end = start + Number(row.duration);
        for (let offset = 0; offset <= (end > 1440 ? 1 : 0); offset++) {
            const day = new Date(String(row.date) + 'T00:00:00Z');
            day.setUTCDate(day.getUTCDate() + offset);
            const key = String(row.doctor) + ':' + day.toISOString().slice(0, 10);
            const values = grouped.get(key) ?? [];
            values.push({ start: start - offset * 1440, end: end - offset * 1440 });
            grouped.set(key, values);
        }
    }
    const now = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(new Date());
    return sessions.rows.flatMap((row) => {
        const start = String(row.timeIn).slice(0, 5),
            end = String(row.timeOut).slice(0, 5);
        const minutes = Number(row.minutes) || 30;
        const starts = row.minutes
            ? (calculateAppointmentSlots(start, end, 'duration', minutes)?.starts.slice(0, Number(row.maxSlot)) ?? [])
            : [start];
        return (individual ? starts : starts.filter((time) => time === start))
            .filter((time) => {
                if (String(row.scheduledDate) + ' ' + time <= now) return false;
                const startMinute = clock(time);
                return !(grouped.get(String(row.doctorId) + ':' + String(row.scheduledDate)) ?? []).some(
                    (reservation) => reservation.start < startMinute + minutes && reservation.end > startMinute,
                );
            })
            .map((time) => ({
                ...row,
                slotKey: String(row.scheduleId) + ':' + time,
                timeIn: time,
                durationMinutes: minutes,
            }));
    });
}

/** Moves an editable visit using the same reservation rules as a new booking. @example reschedulePendingAppointment(1, "2026-11-10", "09:00", 2) */
export async function reschedulePendingAppointment(
    id: number,
    date: string,
    time: string,
    facilityId: number,
    actorUserId?: number,
) {
    await ensureDoctorSchedules(facilityId, date);
    return dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const source = await tx.execute(
            sql`select patient_user_id, appointed_doctor_id from appointments where id=${id} and facility_id=${facilityId} and deleted_at is null and status='pending' for update`,
        );
        const visit = source.rows[0];
        if (!visit) return source;
        const reserved = await lockDoctorSchedule(
            tx,
            facilityId,
            Number(visit.appointed_doctor_id),
            date,
            time,
            Number(visit.patient_user_id),
            id,
        );
        const updated = await tx.execute(
            sql`update appointments set appointment_date=${date},appointment_time=${time},duration_minutes=${reserved.durationMinutes},updated_at=now() where id=${id} returning id`,
        );
        const patientUserId = Number(visit.patient_user_id);
        if (updated.rows[0] && patientUserId !== actorUserId)
            await createNotification(
                {
                    scope: 'user',
                    recipientUserId: patientUserId,
                    facilityId,
                    actorUserId,
                    type: 'appointment.updated',
                    title: 'Your appointment was rescheduled',
                    body: 'The facility changed the date or time of your pending visit. Open Appointments to review it.',
                    resourceType: 'appointment',
                    resourceId: String(id),
                    invalidates: ['patient.appointments', 'patient.availability'],
                },
                tx,
            );
        if (updated.rows[0])
            await recordRealtimeEvent(tx, {
                type: 'appointment.updated',
                action: 'updated',
                scope: 'facility',
                facilityId,
                actorUserId,
                resource: { type: 'appointment', id: String(id) },
                invalidates: ['admin.appointments', 'admin.today-appointments', 'patient.availability'],
            });
        return updated;
    });
}

/** Cancels a booked visit and revokes outstanding relocation proposals in the same scheduling transaction. */
export async function cancelAppointmentReservation(query: SQL, appointmentId: number, actorUserId: number) {
    return dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const result = await tx.execute(query);
        if (result.rows[0]) {
            const referrals = await tx.execute(
                sql`update care_referrals set status='cancelled' where appointment_id=${appointmentId} and status='pending' returning id,receiver_doctor_id,destination_facility_id`,
            );
            for (const referral of referrals.rows) {
                await tx.execute(
                    sql`insert into care_referral_events(referral_id,actor_user_id,action)values(${referral.id},${actorUserId},'source-cancelled')`,
                );
                const doctor = await tx.execute(
                    sql`select user_id from doctors where id=${referral.receiver_doctor_id}`,
                );
                if (doctor.rows[0])
                    await createNotification(
                        {
                            scope: 'user',
                            recipientUserId: Number(doctor.rows[0].user_id),
                            actorUserId,
                            facilityId: Number(referral.destination_facility_id),
                            type: 'referral.updated',
                            title: 'Referral cancelled',
                            body: 'The source appointment was cancelled. Review referral history.',
                            resourceType: 'referral',
                            resourceId: String(referral.id),
                            invalidates: ['admin.appointments', 'patient.appointments'],
                        },
                        tx,
                    );
            }

            await tx.execute(
                sql`update appointment_relocations set status='cancelled',decided_at=now() where appointment_id=${appointmentId} and status='pending'`,
            );
            const changed = await tx.execute(
                sql`select a.facility_id,a.patient_user_id,d.user_id as doctor_user_id from appointments a left join doctors d on d.id=coalesce(a.attended_doctor_id,a.appointed_doctor_id) where a.id=${appointmentId}`,
            );
            const visit = changed.rows[0];
            if (visit) {
                const recipients = [Number(visit.patient_user_id), Number(visit.doctor_user_id)].filter(
                    (id) => Number.isSafeInteger(id) && id > 0 && id !== actorUserId,
                );
                if (Number(visit.patient_user_id) === actorUserId)
                    await createNotification(
                        {
                            scope: 'facility',
                            facilityId: Number(visit.facility_id),
                            actorUserId,
                            type: 'appointment.cancelled',
                            title: 'A patient cancelled an appointment',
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
                for (const recipient of new Set(recipients))
                    await createNotification(
                        {
                            scope: 'user',
                            recipientUserId: recipient,
                            facilityId: Number(visit.facility_id),
                            type: 'appointment.cancelled',
                            title: 'Appointment cancelled',
                            body: 'Review appointment history or propose another available time in Appointment Changes.',
                            resourceType: 'appointment',
                            resourceId: String(appointmentId),
                            invalidates: [
                                'patient.appointments',
                                'patient.availability',
                                'admin.appointments',
                                'admin.today-appointments',
                            ],
                        },
                        tx,
                    );
                await recordRealtimeEvent(tx, {
                    type: 'appointment.cancelled',
                    action: 'updated',
                    scope: 'facility',
                    facilityId: Number(visit.facility_id),
                    resource: { type: 'appointment', id: String(appointmentId) },
                    invalidates: ['admin.appointments', 'admin.today-appointments', 'patient.availability'],
                });
            }
        }
        return result;
    });
}
