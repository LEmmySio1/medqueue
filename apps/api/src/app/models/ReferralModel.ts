import { drizzle } from 'drizzle-orm/node-postgres';
import { recordRealtimeEvent } from '../services/RealtimeEventService.ts';
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pgPool } from '../../database/database.ts';
import { referralEligible, referralReady } from '../services/ReferralPolicy.ts';
import { decryptClinicalResult, encryptClinical } from '../services/ClinicalEncryption.ts';
import { sql } from 'drizzle-orm';
import { appointmentReservationOverlap } from '../services/AppointmentSlots.ts';

type Actor = { userId: number; role: string };
type Input = {
    appointmentId: number;
    receiverDoctorId: number;
    destinationFacilityId?: number;
    medications: string;
    symptoms: string;
    historySummary: string;
    includePreviousVitals: boolean;
    fileIds: string[];
};

/** Intentional referral errors are translated into HTTP responses by the controller. */
export class ReferralError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await pgPool.connect();
    try {
        await client.query('begin');
        const result = await work(client);
        await client.query('commit');
        return result;
    } catch (error) {
        await client.query('rollback');
        throw error;
    } finally {
        client.release();
    }
}

const doctorAt = async (c: PoolClient, userId: number, facilityId: number) => {
    const { rows } = await c.query(
        `select d.id from doctors d join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null
      join doctor_facilities df on df.doctor_id=d.id and df.is_active=true
      join facilities f on f.id=df.facility_id and f.is_active=true
      join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id and r.code='doctor'
      where d.user_id=$1 and df.facility_id=$2 and d.is_active=true and d.deleted_at is null limit 1`,
        [userId, facilityId],
    );
    if (!rows[0]) throw new ReferralError(403, 'An active doctor assignment at this facility is required.');
    return Number(rows[0].id);
};

async function authorize(c: PoolClient, actor: Actor, referralId: string, lock = false) {
    const { rows } = await c.query(`select * from care_referrals where id=$1 ${lock ? 'for update' : ''}`, [
        referralId,
    ]);
    const row = rows[0];
    if (!row) throw new ReferralError(404, 'Referral was not found.');
    if (actor.role === 'patient' && Number(row.patient_user_id) === actor.userId) return { row, doctorId: null };
    if (actor.role !== 'doctor') throw new ReferralError(404, 'Referral was not found.');
    const identity = (await c.query('select id from doctors where user_id=$1', [actor.userId])).rows[0];
    if (!identity || ![Number(row.sender_doctor_id), Number(row.receiver_doctor_id)].includes(Number(identity.id)))
        throw new ReferralError(404, 'Referral was not found.');
    const doctorId = await doctorAt(
        c,
        actor.userId,
        Number(identity.id) === Number(row.receiver_doctor_id)
            ? Number(row.destination_facility_id)
            : Number(row.facility_id),
    );
    if (
        (doctorId === Number(row.receiver_doctor_id) && ['declined', 'cancelled'].includes(row.status)) ||
        ![Number(row.sender_doctor_id), Number(row.receiver_doctor_id)].includes(doctorId)
    )
        throw new ReferralError(404, 'Referral was not found.');
    return { row, doctorId };
}

async function event(c: PoolClient, id: string, actor: Actor, action: string) {
    await c.query('insert into care_referral_events(referral_id,actor_user_id,action) values($1,$2,$3)', [
        id,
        actor.userId,
        action,
    ]);
    if (['viewed', 'document-downloaded'].includes(action)) return;
    const notified = await c.query(
        `insert into notifications(recipient_user_id,actor_user_id,facility_id,scope,type,title,body,resource_type,resource_id)
        select distinct uid,$2::bigint,case when uid=rd.user_id then r.destination_facility_id else r.facility_id end,'user','referral.updated','Referral update','Sign in to review your referral.','referral',r.id::text
        from care_referrals r join doctors sd on sd.id=r.sender_doctor_id join doctors rd on rd.id=r.receiver_doctor_id
        cross join lateral unnest(array[r.patient_user_id,sd.user_id::bigint,rd.user_id::bigint]) uid
        where r.id=$1::uuid and uid<>$2::bigint returning recipient_user_id`,
        [id, actor.userId],
    );
    for (const recipient of notified.rows) {
        await recordRealtimeEvent(drizzle({ client: c }), {
            type: 'referral.updated',
            action: 'state-changed',
            scope: 'user',
            subjectUserId: Number(recipient.recipient_user_id),
            resource: { type: 'referral', id },
            invalidates: ['notifications', 'admin.appointments', 'admin.today-appointments', 'patient.appointments'],
            actorUserId: actor.userId,
        });
    }
}

/** Facility-scoped referral persistence. Clinical payloads are returned only to named participants. */
export default class ReferralModel {
    static async options(actor: Actor, facilityId: number, destinationFacilityId = facilityId, search = '') {
        return transaction(async (c) => {
            const doctorId = await doctorAt(c, actor.userId, facilityId);
            const facilities = await c.query(
                `select f.id,f.name from facilities f where f.is_active=true order by (f.id=$1) desc,f.name limit 2000`,
                [facilityId],
            );
            const doctors = await c.query(
                `select d.id,concat_ws(' ',p.first_name,p.last_name) as name,s.name as specialization from doctors d
              join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null join person p on p.id=u.person_id
              join doctor_facilities df on df.doctor_id=d.id and df.is_active=true join facilities available_facility on available_facility.id=df.facility_id and available_facility.is_active=true join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles doctor_role on doctor_role.id=ur.role_id and doctor_role.code='doctor' join specializations s on s.id=d.specialization_id
              where df.facility_id=$1 and d.id<>$2 and d.is_active=true and d.deleted_at is null order by p.last_name limit 500`,
                [destinationFacilityId, doctorId],
            );
            const visits = await c.query(
                `select a.id,a.reference_code,concat_ws(' ',p.first_name,p.last_name) as name,a.status from appointments a
              join users u on u.id=a.patient_user_id join person p on p.id=u.person_id where a.facility_id=$1 and a.deleted_at is null
              and a.status in ('confirmed','ongoing') and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=$2
              and not exists(select 1 from care_referrals r where r.appointment_id=a.id and r.status='pending')
              and strpos(lower(concat_ws(' ',p.first_name,p.last_name,a.reference_code)),lower($3))>0 order by a.appointment_date desc,a.id desc limit 100`,
                [facilityId, doctorId, search],
            );
            return { doctors: doctors.rows, visits: visits.rows, facilities: facilities.rows };
        });
    }

    static async list(actor: Actor, facilityId?: number, appointmentId?: number, page = 1) {
        return transaction(async (c) => {
            const doctorId = actor.role === 'doctor' ? await doctorAt(c, actor.userId, facilityId!) : null;
            const result = await c.query(
                `select r.id,r.appointment_id,r.facility_id,r.destination_facility_id,r.destination_appointment_id,r.receiver_doctor_id,r.status,r.created_at,r.patient_accepted_at,r.doctor_accepted_at,r.transferred_at,
              concat_ws(' ',sp.first_name,sp.last_name) as sender,concat_ws(' ',rp.first_name,rp.last_name) as receiver,source.name as "sourceFacility",destination.name as "destinationFacility",
              concat_ws(' ',pp.first_name,pp.last_name) as patient,
              coalesce(r.receiver_doctor_id=$3,false) as "isReceiver", coalesce(r.sender_doctor_id=$3,false) as "isSender"
              from care_referrals r join doctors sd on sd.id=r.sender_doctor_id join users su on su.id=sd.user_id join person sp on sp.id=su.person_id
              join doctors rd on rd.id=r.receiver_doctor_id join users ru on ru.id=rd.user_id join person rp on rp.id=ru.person_id
              join users pu on pu.id=r.patient_user_id join person pp on pp.id=pu.person_id join facilities source on source.id=r.facility_id join facilities destination on destination.id=r.destination_facility_id
              where (($1::boolean and r.patient_user_id=$2) or (not $1::boolean and ((r.facility_id=$4 and r.sender_doctor_id=$3) or (r.destination_facility_id=$4 and r.receiver_doctor_id=$3)))) and ($5::bigint is null or exists(with recursive lineage(id) as (select $5::bigint union select relocation.appointment_id from appointment_relocations relocation join lineage on relocation.replacement_appointment_id=lineage.id where relocation.status='accepted') select 1 from lineage where lineage.id=r.appointment_id or lineage.id=r.destination_appointment_id))
              order by case when $1::boolean and ((r.status='pending' and r.patient_accepted_at is null)
                      or (r.status='accepted' and r.facility_id<>r.destination_facility_id and r.destination_appointment_id is null))
                    then r.created_at
                    when not $1::boolean and r.receiver_doctor_id=$3 and r.destination_facility_id=$4
                      and r.status='pending' and r.doctor_accepted_at is null then r.created_at end asc nulls last, r.created_at desc, r.id desc limit 100 offset $6`,
                [
                    actor.role === 'patient',
                    actor.userId,
                    doctorId,
                    facilityId ?? null,
                    appointmentId ?? null,
                    (page - 1) * 100,
                ],
            );
            return result.rows;
        });
    }

    static async detail(actor: Actor, id: string) {
        return transaction(async (c) => {
            const { row } = await authorize(c, actor, id);
            const files = await c.query(
                `select f.id,f.original_filename as name from care_referral_files rf join uploaded_files f on f.id=rf.file_id and f.deleted_at is null where rf.referral_id=$1`,
                [id],
            );
            const archived = await c.query(
                'select author_doctor_id,outcome,archived_at from care_referral_outcomes where referral_id=$1',
                [id],
            );
            decryptClinicalResult({ rows: [row, ...archived.rows] });
            await event(c, id, actor, 'viewed');
            const source = await c.query(
                'select appointment_date::text as source_date, appointment_time::text as source_time from appointments where id=$1',
                [row.appointment_id],
            );
            return { ...row, ...source.rows[0], files: files.rows, archivedOutcomes: archived.rows };
        });
    }

    static async create(actor: Actor, facilityId: number, input: Input) {
        return transaction(async (c) => {
            const sender = await doctorAt(c, actor.userId, facilityId);
            const destinationFacilityId = input.destinationFacilityId ?? facilityId;
            const a = (
                await c.query(
                    'select * from appointments where id=$1 and facility_id=$2 and deleted_at is null for update',
                    [input.appointmentId, facilityId],
                )
            ).rows[0];
            if (!a || Number(a.attended_doctor_id ?? a.appointed_doctor_id) !== sender)
                throw new ReferralError(404, 'Your current appointment was not found.');
            if (!referralEligible(a.status, sender, input.receiverDoctorId))
                throw new ReferralError(409, 'Choose another doctor for a confirmed or ongoing appointment.');
            const recipient = (await c.query('select user_id from doctors where id=$1', [input.receiverDoctorId]))
                .rows[0];
            if (
                !recipient ||
                (await doctorAt(c, Number(recipient.user_id), destinationFacilityId)) !== input.receiverDoctorId
            )
                throw new ReferralError(400, 'Choose an active doctor assigned to the receiving facility.');
            if (
                (await c.query("select 1 from care_referrals where appointment_id=$1 and status='pending'", [a.id]))
                    .rows[0]
            )
                throw new ReferralError(409, 'This appointment already has a pending referral.');
            const patient = (
                await c.query(
                    `select u.id as "patientId",concat_ws(' ',p.first_name,p.last_name) as name,p.gender as sex,p.date_of_birth as "dateOfBirth",p.mobile_number as phone,u.email_address as email
              from users u join person p on p.id=u.person_id where u.id=$1 and u.is_active=true and u.deleted_at is null`,
                    [a.patient_user_id],
                )
            ).rows[0];
            if (!patient) throw new ReferralError(409, 'An active patient account is required.');
            const outcome =
                (
                    await c.query(
                        'select diagnosis,prescription,created_at,updated_at from appointment_outcomes where appointment_id=$1',
                        [a.id],
                    )
                ).rows[0] ?? null;
            const vitals = await c.query(
                'select heart_rate,blood_oxygen_level,temperature,weight,blood_glucose,blood_pressure,alergies,updated_at from appointment_patient_vitals where appointment_id=$1',
                [a.id],
            );
            const previous = input.includePreviousVitals
                ? (
                      await c.query(
                          `select v.heart_rate,v.blood_oxygen_level,v.temperature,v.weight,v.blood_glucose,v.blood_pressure,v.alergies,a.appointment_date
              from appointment_patient_vitals v join appointments a on a.id=v.appointment_id where a.patient_user_id=$1 and a.facility_id=$2 and a.id<>$3 and a.deleted_at is null and (a.appointment_date,coalesce(a.appointment_time,'00:00'::time),a.id)<($4::date,coalesce($5::time,'00:00'::time),$3::bigint) order by a.appointment_date desc limit 10`,
                          [a.patient_user_id, facilityId, a.id, a.appointment_date, a.appointment_time],
                      )
                  ).rows
                : [];
            for (const fileId of input.fileIds) {
                if (
                    !(
                        await c.query(
                            "select 1 from uploaded_files where id=$1 and uploaded_by_user_id=$2 and access_type='private' and deleted_at is null and replace(storage_key,chr(92),'/') like 'files/%' for share",
                            [fileId, actor.userId],
                        )
                    ).rows[0]
                )
                    throw new ReferralError(400, 'Only your private managed documents can be attached.');
            }
            const id = randomUUID();
            await c.query(
                `insert into care_referrals(id,appointment_id,facility_id,patient_user_id,sender_doctor_id,receiver_doctor_id,destination_facility_id,snapshot,medications,symptoms,history_summary)
              values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
                [
                    id,
                    a.id,
                    facilityId,
                    a.patient_user_id,
                    sender,
                    input.receiverDoctorId,
                    destinationFacilityId,
                    JSON.stringify({ patient, currentOutcome: outcome, vitals: vitals.rows, previousVitals: previous }),
                    encryptClinical(input.medications, 'care_referrals.medications'),
                    encryptClinical(input.symptoms, 'care_referrals.symptoms'),
                    encryptClinical(input.historySummary, 'care_referrals.history_summary'),
                ],
            );
            for (const fileId of input.fileIds)
                await c.query('insert into care_referral_files(referral_id,file_id) values($1,$2)', [id, fileId]);
            await event(c, id, actor, 'created');
            return { id };
        });
    }

    static async respond(actor: Actor, id: string, action: string) {
        return transaction(async (c) => {
            await c.query('select pg_advisory_xact_lock(73918421)');
            // Use the appointment lock before the referral lock to serialize against creation and clinical writes.
            const initial = await authorize(c, actor, id);
            const lockUser = (
                await c.query('select user_id from doctors where id=$1', [initial.row.receiver_doctor_id])
            ).rows[0];
            await c.query('select pg_advisory_xact_lock(628110,$1::int)', [lockUser.user_id]);
            const a = (await c.query('select * from appointments where id=$1 for update', [initial.row.appointment_id]))
                .rows[0];
            const { row, doctorId } = await authorize(c, actor, id, true);
            if (row.status !== 'pending') throw new ReferralError(409, 'This referral is no longer pending.');
            const patient = actor.role === 'patient';
            if (
                action === 'cancel'
                    ? doctorId !== Number(row.sender_doctor_id)
                    : !patient && doctorId !== Number(row.receiver_doctor_id)
            )
                throw new ReferralError(403, 'Only the named participant can make this decision.');
            if (action !== 'accept') {
                await c.query('update care_referrals set status=$2 where id=$1', [
                    id,
                    action === 'cancel' ? 'cancelled' : 'declined',
                ]);
                await event(c, id, actor, action);
                return { transferred: false };
            }
            if (
                Number(a.patient_user_id) !== Number(row.patient_user_id) ||
                Number(a.facility_id) !== Number(row.facility_id) ||
                a.deleted_at ||
                !['confirmed', 'ongoing'].includes(a.status) ||
                Number(a.attended_doctor_id ?? a.appointed_doctor_id) !== Number(row.sender_doctor_id)
            )
                throw new ReferralError(
                    409,
                    'The appointment has changed. Cancel this referral and review the current visit.',
                );
            const receiver = (await c.query('select user_id from doctors where id=$1', [row.receiver_doctor_id]))
                .rows[0];
            await doctorAt(c, Number(receiver.user_id), Number(row.destination_facility_id));
            const sender = (await c.query('select user_id from doctors where id=$1', [row.sender_doctor_id])).rows[0];
            await doctorAt(c, Number(sender.user_id), Number(row.facility_id));
            const patientAccepted = patient || !!row.patient_accepted_at;
            const doctorAccepted = !patient || !!row.doctor_accepted_at;
            const transfer = referralReady(patientAccepted, doctorAccepted);
            const crossFacility = Number(row.destination_facility_id) !== Number(row.facility_id);
            if (transfer) {
                if (
                    !crossFacility &&
                    (
                        await drizzle({ client: c }).execute(sql`select 1 from appointments a
                            where coalesce(a.attended_doctor_id,a.appointed_doctor_id)=${row.receiver_doctor_id}
                            and ${appointmentReservationOverlap(a.appointment_date, a.appointment_time, a.duration_minutes, Number(a.id))} limit 1`)
                    ).rows[0]
                )
                    throw new ReferralError(409, 'The receiving doctor has a conflicting appointment.');
                if (
                    !crossFacility &&
                    a.status === 'ongoing' &&
                    (
                        await c.query(
                            "select 1 from appointments where attended_doctor_id=$1 and status='ongoing' and deleted_at is null and id<>$2",
                            [row.receiver_doctor_id, a.id],
                        )
                    ).rows[0]
                )
                    throw new ReferralError(
                        409,
                        'The receiving doctor already has an ongoing consultation. Try acceptance again when that visit ends.',
                    );
                const old = (
                    await c.query('select * from appointment_outcomes where appointment_id=$1 for update', [a.id])
                ).rows[0];
                if (old) {
                    await c.query(
                        'insert into care_referral_outcomes(referral_id,author_doctor_id,outcome) values($1,$2,$3)',
                        [id, row.sender_doctor_id, JSON.stringify(old)],
                    );
                    // Archive before resetting the working record so the receiving doctor writes their own outcome.
                    if (!crossFacility)
                        await c.query(
                            'update appointment_outcomes set diagnosis=$2,prescription=$3,created_at=now(),updated_at=now() where appointment_id=$1',
                            [
                                a.id,
                                encryptClinical('', 'appointment_outcomes.diagnosis'),
                                encryptClinical('', 'appointment_outcomes.prescription'),
                            ],
                        );
                }
                if (crossFacility)
                    await c.query(
                        "update appointments set status='referred',consultation_completed_at=case when status='ongoing' then coalesce(consultation_completed_at,now()) else consultation_completed_at end,updated_at=now() where id=$1",
                        [a.id],
                    );
                else
                    await c.query(
                        "update appointments set appointed_doctor_id=$2::integer,attended_doctor_id=case when status='ongoing' then $2::integer else null end,updated_at=now() where id=$1",
                        [a.id, row.receiver_doctor_id],
                    );
            }
            await c.query(
                `update care_referrals set patient_accepted_at=case when $2 then coalesce(patient_accepted_at,now()) else patient_accepted_at end,
              doctor_accepted_at=case when not $2 then coalesce(doctor_accepted_at,now()) else doctor_accepted_at end,
              status=case when $3 then 'accepted' else 'pending' end,transferred_at=case when $3 then now() else null end where id=$1`,
                [id, patient, transfer],
            );
            if (transfer)
                await c.query(
                    "update appointment_relocations set status='cancelled',decided_at=now() where appointment_id=$1 and status='pending'",
                    [a.id],
                );
            await event(c, id, actor, transfer ? 'transferred' : patient ? 'patient-accepted' : 'doctor-accepted');
            return { transferred: transfer };
        });
    }

    static async canDownload(actor: Actor, referralId: string, fileId: string) {
        return transaction(async (c) => {
            await authorize(c, actor, referralId);
            const found = (
                await c.query('select 1 from care_referral_files where referral_id=$1 and file_id=$2', [
                    referralId,
                    fileId,
                ])
            ).rows[0];
            if (!found) throw new ReferralError(404, 'Document was not found.');
            await event(c, referralId, actor, 'document-downloaded');
        });
    }
}
