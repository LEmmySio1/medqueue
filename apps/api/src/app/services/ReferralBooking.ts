import { sql } from 'drizzle-orm';
import { ReferralError } from '../models/ReferralModel.ts';

type Executor = { execute(query: ReturnType<typeof sql>): Promise<unknown> };

/** Locks an accepted cross-facility referral before the normal patient booking transaction creates a visit. */
export async function validateReferralBooking(
    executor: Executor,
    referralId: string,
    patientId: number,
    facilityId: number,
    doctorId: number,
): Promise<void> {
    const result = (await executor.execute(
        sql`select * from care_referrals where id=${referralId} and patient_user_id=${patientId} for update`,
    )) as { rows: Record<string, unknown>[] };
    const referral = result.rows[0];
    if (!referral) throw new ReferralError(404, 'Referral was not found.');
    if (referral.status !== 'accepted' || !referral.patient_accepted_at || !referral.doctor_accepted_at)
        throw new ReferralError(409, 'Both referral acceptances are required before booking.');
    if (
        Number(referral.facility_id) === Number(referral.destination_facility_id) ||
        Number(referral.destination_facility_id) !== facilityId ||
        Number(referral.receiver_doctor_id) !== doctorId
    )
        throw new ReferralError(400, 'Book with the receiving doctor at the referral destination.');
    if (referral.destination_appointment_id)
        throw new ReferralError(409, 'This referral already has a destination appointment.');
    const active = (await executor.execute(
        sql`select 1 from doctor_facilities df join facilities f on f.id=df.facility_id and f.is_active=true join doctors d on d.id=df.doctor_id and d.is_active=true and d.deleted_at is null join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id and r.code='doctor' where df.facility_id=${facilityId} and df.doctor_id=${doctorId} and df.is_active=true limit 1`,
    )) as { rows: unknown[] };
    if (!active.rows.length)
        throw new ReferralError(422, 'The receiving doctor is no longer available at this facility.');
}

/** Links a newly requested destination visit within the same locked booking transaction. */
export async function linkReferralBooking(
    executor: Executor,
    referralId: string,
    appointmentId: number,
    actorId: number,
): Promise<void> {
    await executor.execute(
        sql`update care_referrals set destination_appointment_id=${appointmentId} where id=${referralId}`,
    );
    await executor.execute(
        sql`insert into care_referral_events(referral_id,actor_user_id,action) values(${referralId},${actorId},'destination-booked')`,
    );
}

/** Keeps patient rescheduling attached to the accepted destination doctor and facility. */
export async function validateReferralReschedule(
    executor: Executor,
    appointmentId: number,
    patientId: number,
    facilityId: number,
    doctorId: number,
): Promise<void> {
    const result = (await executor.execute(
        sql`select destination_facility_id,receiver_doctor_id from care_referrals where destination_appointment_id=${appointmentId} and patient_user_id=${patientId}`,
    )) as { rows: Record<string, unknown>[] };
    const referral = result.rows[0];
    if (
        referral &&
        (Number(referral.destination_facility_id) !== facilityId || Number(referral.receiver_doctor_id) !== doctorId)
    )
        throw new ReferralError(
            400,
            'Keep the receiving doctor and facility when rescheduling this referral appointment.',
        );
}
