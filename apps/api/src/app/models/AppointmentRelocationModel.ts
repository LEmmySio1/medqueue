import { recordRealtimeEvent } from '../services/RealtimeEventService.ts';
import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { ScheduleError, ensureDoctorSchedules } from './DoctorSchedulePresetModel.ts';
import { insertWithReferenceCode } from './AppointmentReferenceCode.ts';
import { lockDoctorSchedule } from '../services/AppointmentSlots.ts';
import { clinicalCipher, encryptClinical } from '../services/ClinicalEncryption.ts';
import { createNotification } from '../services/NotificationService.ts';
const RELOCATION_NOTE_CONTEXT = 'appointment_relocations.note';
/** Notes written before encryption was added are plaintext and are returned unchanged. */
function withReadableNote<T extends Record<string, unknown>>(row: T): T {
    return typeof row.note === 'string'
        ? { ...row, note: clinicalCipher().decrypt(row.note, RELOCATION_NOTE_CONTEXT) }
        : row;
}
type Actor = { userId: number; role: string };
type Tx = Parameters<Parameters<typeof dbConnection.transaction>[0]>[0];
async function facilityAccess(tx: Tx, actor: Actor, facilityId: number) {
    if (actor.role === 'root') return;
    if (actor.role === 'patient') return;
    const r = await tx.execute(
        actor.role === 'doctor'
            ? sql`select 1 from doctor_facilities df join doctors d on d.id=df.doctor_id where d.user_id=${actor.userId} and df.facility_id=${facilityId} and df.is_active=true and d.is_active=true and d.deleted_at is null`
            : sql`select 1 from staff_facilities where user_id=${actor.userId} and facility_id=${facilityId} and is_active=true`,
    );
    if (!r.rows[0]) throw new ScheduleError(403, 'You do not have access to this facility.');
}
async function source(tx: Tx, actor: Actor, id: number) {
    const r = await tx.execute(
        sql`select a.*,a.appointment_date::text as date,a.appointment_time::text as time,d.user_id as doctor_user_id from appointments a join doctors d on d.id=coalesce(a.attended_doctor_id,a.appointed_doctor_id) where a.id=${id} and a.deleted_at is null for update of a`,
    );
    const a = r.rows[0];
    if (
        !a ||
        (actor.role === 'patient' && Number(a.patient_user_id) !== actor.userId) ||
        (actor.role === 'doctor' && Number(a.doctor_user_id) !== actor.userId)
    )
        throw new ScheduleError(404, 'Appointment was not found.');
    await facilityAccess(tx, actor, Number(a.facility_id));
    return a;
}
async function notify(tx: Tx, row: Record<string, unknown>, actor: Actor) {
    for (const [recipient, scope] of [
        [Number(row.patient_user_id), 'user'],
        [Number(row.doctor_user_id), 'facility'],
    ] as const) {
        await createNotification(
            {
                scope,
                recipientUserId: recipient,
                facilityId: Number(row.facility_id),
                actorUserId: actor.userId,
                type: 'appointment.relocation',
                title: 'Appointment change updated',
                body: 'Review the proposed appointment change in Appointment Changes.',
                resourceType: 'appointment',
                resourceId: String(row.appointment_id),
                invalidates: ['admin.appointments', 'patient.appointments', 'patient.availability', 'admin.schedules'],
            },
            tx,
        );
    }
    await recordRealtimeEvent(tx, {
        type: 'appointment.relocation',
        action: 'updated',
        scope: 'facility',
        facilityId: Number(row.facility_id),
        resource: { type: 'appointment', id: String(row.appointment_id) },
        invalidates: ['admin.appointments', 'patient.availability'],
        actorUserId: actor.userId,
    });
}
/** Consent-based changes preserve original visit history and never move a live consultation. */
export default class AppointmentRelocationModel {
    static async options(actor: Actor, facilityId?: number, appointmentId?: number) {
        return dbConnection.transaction(async (tx) => {
            if (actor.role !== 'patient') {
                if (!facilityId) throw new ScheduleError(400, 'Choose a facility.');
                await facilityAccess(tx, actor, facilityId);
            }
            const r = await tx.execute(
                sql`select a.id,a.facility_id as "facilityId",coalesce(a.attended_doctor_id,a.appointed_doctor_id) as "doctorId",a.appointment_date::text as date,a.appointment_time::text as time,a.status,a.reference_code as reference,exists(select 1 from care_referrals pending where pending.appointment_id=a.id and pending.status='pending') as "hasPendingReferral",concat_ws(' ',p.first_name,p.last_name) as patient,concat_ws(' ',dp.first_name,dp.last_name) as doctor,f.name as facility from appointments a join doctors d on d.id=coalesce(a.attended_doctor_id,a.appointed_doctor_id) join users du on du.id=d.user_id join person dp on dp.id=du.person_id join users u on u.id=a.patient_user_id join person p on p.id=u.person_id join facilities f on f.id=a.facility_id where a.deleted_at is null and a.status in ('pending','confirmed','cancelled') and (${actor.role === 'patient'}=false or a.patient_user_id=${actor.userId}) and (${actor.role === 'doctor'}=false or d.user_id=${actor.userId}) and (${facilityId ?? null}::integer is null or a.facility_id=${facilityId ?? null}::integer) order by (a.id=${appointmentId ?? null}::bigint) desc nulls last,a.updated_at desc limit 100`,
            );
            return r.rows;
        });
    }
    static async list(actor: Actor, facilityId?: number) {
        return dbConnection.transaction(async (tx) => {
            if (actor.role !== 'patient') {
                if (!facilityId) throw new ScheduleError(400, 'Choose a facility.');
                await facilityAccess(tx, actor, facilityId);
            }
            const r = await tx.execute(
                sql`select r.*,r.proposed_date::text as date,r.proposed_time::text as time,r.source_date::text as "sourceDate",r.source_time::text as "sourceTime",concat_ws(' ',p.first_name,p.last_name) as patient,concat_ws(' ',dp.first_name,dp.last_name) as doctor,f.name as facility,a.reference_code as reference,replacement.reference_code as "replacementReference",exists(select 1 from care_referrals pending where pending.appointment_id=a.id and pending.status='pending') as "hasPendingReferral",(${actor.role === 'patient'} and r.patient_user_id=${actor.userId}) as "isPatient",(${actor.role === 'doctor'} and d.user_id=${actor.userId}) as "isDoctor",(r.created_by_user_id=${actor.userId}) as "isCreator" from appointment_relocations r join appointments a on a.id=r.appointment_id left join appointments replacement on replacement.id=r.replacement_appointment_id and replacement.patient_user_id=r.patient_user_id and replacement.deleted_at is null join doctors d on d.id=r.doctor_id join users du on du.id=d.user_id join person dp on dp.id=du.person_id join users u on u.id=r.patient_user_id join person p on p.id=u.person_id join facilities f on f.id=r.facility_id where a.deleted_at is null and (${actor.role === 'patient'}=false or r.patient_user_id=${actor.userId}) and (${actor.role === 'doctor'}=false or d.user_id=${actor.userId}) and (${facilityId ?? null}::integer is null or r.facility_id=${facilityId ?? null}::integer) order by case when r.status='pending' and ((${actor.role === 'doctor'} and r.doctor_accepted_at is null) or (${actor.role === 'patient'} and r.patient_accepted_at is null)) and not exists(select 1 from care_referrals pending where pending.appointment_id=a.id and pending.status='pending') then r.created_at end asc nulls last, r.created_at desc, r.id desc limit 100`,
            );
            return r.rows.map(withReadableNote);
        });
    }
    static async create(
        actor: Actor,
        input: { appointmentId: number; date: string; time: string; reason: string; note: string },
    ) {
        const info = await dbConnection.transaction(async (tx) => source(tx, actor, input.appointmentId));
        await ensureDoctorSchedules(Number(info.facility_id), input.date);
        const result = await dbConnection.transaction(async (tx) => {
            await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
            const a = await source(tx, actor, input.appointmentId);
            if (!['pending', 'confirmed', 'cancelled'].includes(String(a.status)))
                throw new ScheduleError(
                    409,
                    'Only an upcoming or cancelled visit can be relocated. Ongoing consultations continue until completed; referrals use the referral workflow.',
                );
            const existing = await tx.execute(
                sql`select 1 from appointment_relocations where appointment_id=${input.appointmentId} and status in ('pending','accepted') limit 1`,
            );
            if (existing.rows[0])
                throw new ScheduleError(409, 'This visit already has a pending or completed relocation.');
            if (!a.patient_user_id || !a.appointment_date || !a.appointment_time)
                throw new ScheduleError(
                    409,
                    'This historical visit is missing its original schedule. Request a new appointment instead.',
                );
            const pendingReferral = await tx.execute(
                sql`select 1 from care_referrals where appointment_id=${a.id} and status='pending' limit 1`,
            );
            if (pendingReferral.rows[0])
                throw new ScheduleError(
                    409,
                    'Resolve the pending referral before changing this appointment time. Use the referral workflow first.',
                );
            const doctorId = Number(a.attended_doctor_id ?? a.appointed_doctor_id);
            await lockDoctorSchedule(
                tx,
                Number(a.facility_id),
                doctorId,
                input.date,
                input.time,
                Number(a.patient_user_id),
                Number(a.id),
            );
            if (a.date === input.date && String(a.time).slice(0, 5) === input.time)
                throw new ScheduleError(400, 'Choose a different appointment time.');
            const r = await tx.execute(
                sql`insert into appointment_relocations(appointment_id,patient_user_id,facility_id,doctor_id,proposed_date,proposed_time,source_date,source_time,source_status,reason,note,created_by_user_id,patient_accepted_at,doctor_accepted_at) values(${a.id},${a.patient_user_id},${a.facility_id},${doctorId},${input.date},${input.time},${a.appointment_date},${a.appointment_time},${a.status},${input.reason},${encryptClinical(input.note, RELOCATION_NOTE_CONTEXT)},${actor.userId},case when ${actor.role === 'patient'} then now() else null end,case when ${actor.role === 'doctor'} then now() else null end) returning *`,
            );
            const created = { ...r.rows[0], doctor_user_id: a.doctor_user_id };
            await notify(tx, created, actor);
            return created;
        });
        return (result as Record<string, unknown>).id;
    }
    static async respond(actor: Actor, id: string, action: 'accept' | 'decline' | 'cancel') {
        const result = await dbConnection.transaction(async (tx) => {
            await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
            const found = await tx.execute(
                sql`select r.*,r.proposed_date::text as date,r.proposed_time::text as time,d.user_id as doctor_user_id from appointment_relocations r join doctors d on d.id=r.doctor_id where r.id=${id} for update of r`,
            );
            const r = found.rows[0];
            if (!r) throw new ScheduleError(404, 'Appointment change was not found.');
            const patient = actor.role === 'patient' && Number(r.patient_user_id) === actor.userId;
            const doctor = actor.role === 'doctor' && Number(r.doctor_user_id) === actor.userId;
            if (
                !patient &&
                !doctor &&
                !(
                    action === 'cancel' &&
                    ['admin', 'staff', 'doctor'].includes(actor.role) &&
                    Number(r.created_by_user_id) === actor.userId
                )
            )
                throw new ScheduleError(403, 'Only the patient and receiving doctor can decide this proposal.');
            await facilityAccess(tx, actor, Number(r.facility_id));
            if (r.status !== 'pending') throw new ScheduleError(409, 'This proposal has already been decided.');
            if (action !== 'accept') {
                await tx.execute(
                    sql`update appointment_relocations set status=${action === 'cancel' ? 'cancelled' : 'declined'},decided_at=now() where id=${id}`,
                );
                await notify(tx, r, actor);
                return { ...r, status: action === 'cancel' ? 'cancelled' : 'declined' };
            }
            const a = await source(tx, { ...actor, role: patient ? 'patient' : 'doctor' }, Number(r.appointment_id));
            const current = await tx.execute(
                sql`select 1 from appointments where id=${a.id} and appointment_date=${r.source_date}::date and appointment_time=${r.source_time}::time and coalesce(attended_doctor_id,appointed_doctor_id)=${r.doctor_id} and status in ('pending','confirmed','cancelled')`,
            );
            if (!current.rows[0])
                throw new ScheduleError(
                    409,
                    'The visit has changed. Cancel this proposal and review its current schedule.',
                );
            const pendingReferral = await tx.execute(
                sql`select 1 from care_referrals where appointment_id=${a.id} and status='pending' limit 1`,
            );
            if (pendingReferral.rows[0])
                throw new ScheduleError(409, 'Resolve the pending referral before accepting a time change.');
            const reserved = await lockDoctorSchedule(
                tx,
                Number(r.facility_id),
                Number(r.doctor_id),
                String(r.date),
                String(r.time),
                Number(r.patient_user_id),
                Number(a.id),
            );
            const ready = (patient || !!r.patient_accepted_at) && (doctor || !!r.doctor_accepted_at);
            let replacement: number | null = null;
            if (ready) {
                const created = await insertWithReferenceCode(tx, (referenceCode, scope) =>
                    scope.execute(
                        sql`insert into appointments(facility_id,patient_user_id,appointed_doctor_id,appointment_date,appointment_time,duration_minutes,status,reference_code,confirmed_by_id,patient_complaints,is_followup,reschedule_reason,created_at,updated_at) values(${r.facility_id},${r.patient_user_id},${r.doctor_id},${r.date},${r.time},${reserved.durationMinutes},'confirmed',${referenceCode},${r.doctor_user_id},${typeof a.patient_complaints === 'string' ? encryptClinical(clinicalCipher().decrypt(a.patient_complaints, 'appointments.patient_complaints'), 'appointments.patient_complaints') : null},${a.is_followup ?? false},${encryptClinical('Relocated by patient and doctor agreement', 'appointments.reschedule_reason')},now(),now()) returning id`,
                    ),
                );
                replacement = Number(created.rows[0].id);
                if (a.status !== 'cancelled')
                    await tx.execute(
                        sql`update appointments set status='cancelled',cancel_reason=${encryptClinical('Relocated by patient and doctor agreement', 'appointments.cancel_reason')},cancelled_at=now(),updated_at=now() where id=${a.id}`,
                    );
            }
            await tx.execute(
                sql`update appointment_relocations set patient_accepted_at=case when ${patient} then coalesce(patient_accepted_at,now()) else patient_accepted_at end,doctor_accepted_at=case when ${doctor} then coalesce(doctor_accepted_at,now()) else doctor_accepted_at end,status=case when ${ready} then 'accepted' else 'pending' end,replacement_appointment_id=${replacement},decided_at=case when ${ready} then now() else null end where id=${id}`,
            );
            await notify(tx, r, actor);
            return { ...r, status: ready ? 'accepted' : 'pending', replacement_appointment_id: replacement };
        });
        const decision = result as Record<string, unknown>;
        return {
            id: decision.id,
            status: decision.status,
            replacementAppointmentId: decision.replacement_appointment_id,
        };
    }
}
