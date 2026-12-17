import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';

/** Counts non-deleted appointments and their patient demographics for one authorized facility on the Philippine local date. */
export async function facilityDashboardMetrics(facilityId: number) {
    const today = sql`(now() at time zone 'Asia/Manila')::date`;
    return dbConnection.execute(
        sql`select count(*)::int as appointments,
        count(*) filter (where a.status='pending')::int as "pendingToday",
        count(*) filter (where a.status='confirmed' and a.arrived_at is not null and not exists(select 1 from appointment_patient_vitals v where v.appointment_id=a.id))::int as "awaitingIntake",
        count(*) filter (where a.status='confirmed' and a.arrived_at is not null and exists(select 1 from appointment_patient_vitals v where v.appointment_id=a.id))::int as "readyForDoctor", count(*) filter (where p.gender = 'male')::int as male, count(*) filter (where p.gender = 'female')::int as female, count(*) filter (where p.date_of_birth::date >= ${today} - interval '18 years')::int as children, count(*) filter (where p.date_of_birth::date < ${today} - interval '18 years')::int as adults from appointments a join users u on u.id = a.patient_user_id join person p on p.id = u.person_id where a.facility_id = ${facilityId} and a.appointment_date = ${today} and a.deleted_at is null`,
    );
}

/** Counts decisions awaiting an assigned doctor at the selected facility before any history limit. */
export async function doctorDashboardDecisions(facilityId: number, userId: number) {
    const result = await dbConnection.execute<{ referrals: number; changes: number }>(sql`
        with assigned_doctor as (
            select d.id from doctors d
            join doctor_facilities df on df.doctor_id=d.id
            join facilities f on f.id=df.facility_id and f.is_active=true
            where d.user_id=${userId} and d.is_active=true and d.deleted_at is null
              and df.facility_id=${facilityId} and df.is_active=true
        )
        select
            (select count(*)::int from care_referrals r
             where r.receiver_doctor_id in (select id from assigned_doctor)
               and r.destination_facility_id=${facilityId} and r.status='pending'
               and r.doctor_accepted_at is null) as referrals,
            (select count(*)::int from appointment_relocations r
             where r.doctor_id in (select id from assigned_doctor)
               and r.facility_id=${facilityId} and r.status='pending'
               and r.doctor_accepted_at is null
               and not exists (select 1 from care_referrals pending
                               where pending.appointment_id=r.appointment_id and pending.status='pending')) as changes
    `);
    return result.rows[0];
}
