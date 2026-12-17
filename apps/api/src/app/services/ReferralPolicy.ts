import { sql } from 'drizzle-orm';

/** Determines whether both participants approved a pending handoff. */
export function referralReady(patientAccepted: boolean, doctorAccepted: boolean): boolean {
    return patientAccepted && doctorAccepted;
}

/** Limits referral creation to a distinct receiving doctor and an open visit. */
export function referralEligible(status: string, senderId: number, receiverId: number): boolean {
    return ['confirmed', 'ongoing'].includes(status) && senderId !== receiverId;
}

/** Limits live access to a transferred visit (SQL alias `a`) to its current doctor; callers still enforce facility assignment. */
export function referralVisitAccess(actor: { userId: number; role: string }) {
    if (actor.role !== 'doctor') return sql`true`;
    return sql`(not exists(select 1 from care_referrals referral where (referral.appointment_id=a.id or referral.destination_appointment_id=a.id) and referral.status='accepted') and not exists(select 1 from appointment_relocations relocation where relocation.replacement_appointment_id=a.id and relocation.status='accepted')
        or exists(select 1 from doctors handler where handler.id=coalesce(a.attended_doctor_id,a.appointed_doctor_id) and handler.user_id=${actor.userId}))`;
}

/** Supplies the most recent completed handoff attribution for an appointment (SQL alias `a`). */
export const referralAttributionJoin = sql`left join lateral (with recursive lineage(id) as (select a.id union select relocation.appointment_id from appointment_relocations relocation join lineage on relocation.replacement_appointment_id=lineage.id where relocation.status='accepted') select case when r.facility_id=r.destination_facility_id then concat_ws(' ',receiver_person.first_name,receiver_person.last_name) else null end as "referralConfirmedBy",concat_ws(' ',receiver_person.first_name,receiver_person.last_name) as "referralAcceptedBy",receiving_facility.name as "receivingFacilityName",concat_ws(' ',sender_person.first_name,sender_person.last_name) as "referringDoctor",r.transferred_at as "referralTransferredAt" from care_referrals r join facilities receiving_facility on receiving_facility.id=r.destination_facility_id join doctors receiver on receiver.id=r.receiver_doctor_id join users receiver_user on receiver_user.id=receiver.user_id join person receiver_person on receiver_person.id=receiver_user.person_id join doctors sender on sender.id=r.sender_doctor_id join users sender_user on sender_user.id=sender.user_id join person sender_person on sender_person.id=sender_user.person_id where (r.appointment_id in (select id from lineage) or r.destination_appointment_id in (select id from lineage)) and r.status='accepted' order by r.transferred_at desc,r.id desc limit 1) referral on true`;
