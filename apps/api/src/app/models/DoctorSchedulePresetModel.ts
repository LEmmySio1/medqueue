import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import type { SchedulePlan } from '../services/DoctorSchedulePlan.ts';
export type Tx = Parameters<Parameters<typeof dbConnection.transaction>[0]>[0];
export class ScheduleError extends Error {
    status: number;
    readonly appointmentId?: string;
    constructor(status: number, message: string, appointmentId?: string) {
        super(message);
        this.status = status;
        this.appointmentId = appointmentId;
    }
}
export type SkippedDutyReason = 'retained-closed-session' | 'existing-session' | 'other-facility-session';
/** One weekly-duty day that was not published because it overlaps an existing session of the same doctor. */
export type SkippedDuty = {
    date: string;
    timeIn: string;
    timeOut: string;
    reason: SkippedDutyReason;
    conflictTimeIn: string;
    conflictTimeOut: string;
};
export type ScheduleSaveReport = { presetId: number | null; skippedDates: SkippedDuty[]; skippedTotal: number };
const SKIPPED_REPORT_LIMIT = 100;
const candidates = (start: string, end: string, days: number[], blocks: unknown) =>
    sql`select day::date as day,block->>'timeIn' as time_in,block->>'timeOut' as time_out,(block->>'appointmentMinutes')::integer as appointment_minutes,(block->>'maxSlot')::integer as max_slot from generate_series(${start}::date::timestamp,${end}::date::timestamp,interval '1 day') day cross join jsonb_array_elements(${JSON.stringify(blocks)}::jsonb) block where extract(dow from day)::integer=any(${'{' + days.join(',') + '}'}::integer[])`;
const horizon = () => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 366);
    return d.toISOString().slice(0, 10);
};
async function fill(tx: Tx, facilityId: number, through: string, reportPresetId?: number) {
    let skippedDates: SkippedDuty[] = [];
    let skippedTotal = 0;
    const presets = await tx.execute(
        sql`select p.* from doctor_schedule_presets p join doctor_facilities df on df.facility_id=p.facility_id and df.doctor_id=p.doctor_id and df.is_active=true join facilities f on f.id=p.facility_id and f.is_active=true join doctors d on d.id=p.doctor_id and d.is_active=true and d.deleted_at is null join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null where p.facility_id=${facilityId} and p.is_active=true and (p.generated_through is null or p.generated_through<${through}::date) for update of p`,
    );
    for (const p of presets.rows) {
        const result = await tx.execute(
            sql`select greatest(${p.starts_on}::date,coalesce(${p.generated_through}::date+1,${p.starts_on}::date))::text as start`,
        );
        const start = String(result.rows[0].start);
        if (start > through) continue;
        const slots = candidates(start, through, p.weekdays as number[], p.time_blocks);
        if (Number(p.id) === reportPresetId) {
            const skipped =
                await tx.execute(sql`select to_char(slot.day,'YYYY-MM-DD') as date,to_char(slot.time_in::time,'HH24:MI') as time_in,to_char(slot.time_out::time,'HH24:MI') as time_out,
                case when existing.facility_id is distinct from ${facilityId} then 'other-facility-session' when existing.closed_at is not null then 'retained-closed-session' else 'existing-session' end as reason,
                to_char(existing.time_in,'HH24:MI') as conflict_time_in,to_char(existing.time_out,'HH24:MI') as conflict_time_out,count(*) over()::int as total
                from (${slots}) slot join lateral (select e.facility_id,e.closed_at,e.time_in,e.time_out from doctor_schedules e where e.doctor_id=${p.doctor_id} and (e.facility_id is distinct from ${facilityId} or coalesce(e.max_slot=0,false)=(coalesce(slot.max_slot,${p.max_slot})=0)) and e.scheduled_date=slot.day and e.time_in<slot.time_out::time and e.time_out>slot.time_in::time order by (e.closed_at is null) desc,e.time_in limit 1) existing on true
                order by slot.day,slot.time_in limit ${SKIPPED_REPORT_LIMIT}`);
            skippedDates = skipped.rows.map((row) => ({
                date: String(row.date),
                timeIn: String(row.time_in),
                timeOut: String(row.time_out),
                reason: row.reason as SkippedDutyReason,
                conflictTimeIn: String(row.conflict_time_in),
                conflictTimeOut: String(row.conflict_time_out),
            }));
            skippedTotal = Number(skipped.rows[0]?.total ?? 0);
        }
        await tx.execute(sql`insert into doctor_schedules(id,facility_id,doctor_id,scheduled_date,time_in,time_out,max_slot,created_at,preset_id,appointment_minutes,paired_nurse_user_id)
   select (select coalesce(max(id),0) from doctor_schedules)+row_number() over(order by slot.day,slot.time_in),${facilityId},${p.doctor_id},slot.day,slot.time_in::time,slot.time_out::time,coalesce(slot.max_slot,${p.max_slot}),now(),${p.id},slot.appointment_minutes,${p.paired_nurse_user_id ?? null}
   from (${slots}) slot where not exists(select 1 from doctor_schedules existing where existing.doctor_id=${p.doctor_id} and (existing.facility_id is distinct from ${facilityId} or coalesce(existing.max_slot=0,false)=(coalesce(slot.max_slot,${p.max_slot})=0)) and existing.scheduled_date=slot.day and existing.time_in<slot.time_out::time and existing.time_out>slot.time_in::time)`);
        await tx.execute(sql`update doctor_schedule_presets set generated_through=${through} where id=${p.id}`);
    }
    return { skippedDates, skippedTotal };
}
/** Publishes the next year of active duty patterns; later calendar/availability ranges extend them. @example ensureDoctorSchedules(1) */
export async function ensureDoctorSchedules(facilityId: number, through = horizon()) {
    const target = through > horizon() ? through : horizon();
    const pending = await dbConnection.execute(
        sql`select 1 from doctor_schedule_presets where facility_id=${facilityId} and is_active=true and starts_on<=${target}::date and (generated_through is null or generated_through<${target}::date) limit 1`,
    );
    if (!pending.rows[0]) return;
    await dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        await fill(tx, facilityId, target);
    });
}
/** Saves a one-off session or ongoing weekly preset atomically, rejecting initial overlaps. @example createDoctorSchedule(1,2,5,plan,3) */
export async function createDoctorSchedule(...args: Parameters<typeof createDoctorScheduleWithReport>) {
    return (await createDoctorScheduleWithReport(...args)).presetId;
}

/** Same as createDoctorSchedule, and also reports weekly-duty days left unpublished and why. @example createDoctorScheduleWithReport(1,2,5,plan,3) */
export async function createDoctorScheduleWithReport(
    facilityId: number,
    doctorId: number,
    maxSlot: number,
    plan: SchedulePlan,
    actorId: number,
    pairedNurseUserId: number | null = null,
    transaction?: Tx,
): Promise<ScheduleSaveReport> {
    const save = async (tx: Tx): Promise<ScheduleSaveReport> => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const active = await tx.execute(
            sql`select 1 from doctor_facilities df join facilities f on f.id=df.facility_id and f.is_active=true join doctors d on d.id=df.doctor_id and d.is_active=true and d.deleted_at is null join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null where df.facility_id=${facilityId} and df.doctor_id=${doctorId} and df.is_active=true limit 1`,
        );
        if (!active.rows[0]) throw new ScheduleError(422, 'Doctor is not active at this facility.');
        const presetOverlap = await tx.execute(
            sql`select existing->>'timeIn' as starts, existing->>'timeOut' as ends from doctor_schedule_presets p cross join lateral jsonb_array_elements(p.time_blocks) existing where p.doctor_id=${doctorId} and p.is_active=true and (p.facility_id<>${facilityId} or (p.max_slot=0)=(${maxSlot}=0)) and (${plan.weekly} or p.starts_on<=${plan.startsOn}::date) and p.weekdays && ${'{' + plan.weekdays.join(',') + '}'}::integer[] and exists(select 1 from jsonb_array_elements(${JSON.stringify(plan.blocks)}::jsonb) proposed where existing->>'timeIn'<proposed->>'timeOut' and existing->>'timeOut'>proposed->>'timeIn' and (${plan.weekly} or not exists(select 1 from doctor_schedules exception where exception.preset_id=p.id and exception.closed_at is not null and exception.scheduled_date=${plan.startsOn}::date and exception.time_in<= (proposed->>'timeIn')::time and exception.time_out>= (proposed->>'timeOut')::time))) limit 1`,
        );
        await fill(tx, facilityId, horizon());
        const end = plan.weekly
            ? (() => {
                  const d = new Date(plan.startsOn + 'T00:00:00Z');
                  d.setUTCDate(d.getUTCDate() + 366);
                  return d.toISOString().slice(0, 10);
              })()
            : plan.startsOn;
        const slots = candidates(plan.startsOn, end, plan.weekdays, plan.blocks);
        const conflicts = await tx.execute(
            sql`select to_char(existing.scheduled_date,'YYYY-MM-DD') as day, to_char(existing.time_in,'FMHH12:MI AM') as starts, to_char(existing.time_out,'FMHH12:MI AM') as ends from (${slots}) slot join doctor_schedules existing on existing.doctor_id=${doctorId} and (existing.facility_id is distinct from ${facilityId} or coalesce(existing.max_slot=0,false)=(${maxSlot}=0)) and existing.closed_at is null and existing.scheduled_date=slot.day and existing.time_in<slot.time_out::time and existing.time_out>slot.time_in::time order by existing.scheduled_date, existing.time_in limit 1`,
        );
        const conflict = conflicts.rows[0] ?? presetOverlap.rows[0];
        if (conflict) {
            const booked = await tx.execute(
                sql`select a.id::text as id, to_char(a.appointment_date+a.appointment_time,'YYYY-MM-DD FMHH12:MI AM') as starts, a.status from appointments a join (${slots}) slot on slot.day=a.appointment_date and a.appointment_time<slot.time_out::time and a.appointment_date+a.appointment_time+make_interval(mins=>a.duration_minutes)>slot.day+slot.time_in::time where a.facility_id=${facilityId} and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=${doctorId} and a.deleted_at is null and a.status in ('pending','confirmed','ongoing') order by a.appointment_date,a.appointment_time,a.id limit 1`,
            );
            const visit = booked.rows[0];
            const when = conflict.day ? ' on ' + conflict.day : ' in weekly duty';
            throw new ScheduleError(
                409,
                'Schedule conflict' +
                    when +
                    ' (' +
                    conflict.starts +
                    '–' +
                    conflict.ends +
                    ').' +
                    (visit ? ' Existing ' + visit.status + ' consultation at ' + visit.starts + '.' : ''),
                visit && visit.status !== 'ongoing' ? String(visit.id) : undefined,
            );
        }
        if (plan.weekly) {
            const inserted = await tx.execute(
                sql`insert into doctor_schedule_presets(facility_id,doctor_id,starts_on,weekdays,time_blocks,max_slot,created_by_user_id,paired_nurse_user_id) values(${facilityId},${doctorId},${plan.startsOn},${'{' + plan.weekdays.join(',') + '}'}::integer[],${JSON.stringify(plan.blocks)}::jsonb,${maxSlot},${actorId},${pairedNurseUserId}) returning id`,
            );
            const presetId = Number(inserted.rows[0].id);
            const { skippedDates, skippedTotal } = await fill(tx, facilityId, end, presetId);
            return { presetId, skippedDates, skippedTotal };
        }
        await tx.execute(
            sql`insert into doctor_schedules(id,facility_id,doctor_id,scheduled_date,time_in,time_out,max_slot,created_at,appointment_minutes,paired_nurse_user_id) select (select coalesce(max(id),0) from doctor_schedules)+row_number() over(order by slot.day,slot.time_in),${facilityId},${doctorId},slot.day,slot.time_in::time,slot.time_out::time,coalesce(slot.max_slot,${maxSlot}),now(),slot.appointment_minutes,${pairedNurseUserId} from (${slots}) slot`,
        );
        return { presetId: null, skippedDates: [], skippedTotal: 0 };
    };
    return transaction ? save(transaction) : dbConnection.transaction(save);
}
/** Stops future publication and removes only future sessions without live bookings. @example stopDoctorSchedulePreset(1,2) */
export async function stopDoctorSchedulePreset(
    facilityId: number,
    presetId: number,
    afterChange?: (tx: Tx) => Promise<void>,
) {
    await dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const stopped = await tx.execute(
            sql`update doctor_schedule_presets set is_active=false where id=${presetId} and facility_id=${facilityId} and is_active=true returning id`,
        );
        if (!stopped.rows[0]) throw new ScheduleError(404, 'Active weekly preset was not found at this facility.');
        await tx.execute(
            sql`delete from doctor_schedules ds where ds.preset_id=${presetId} and ds.facility_id=${facilityId} and ds.scheduled_date>(now() at time zone 'Asia/Manila')::date and not exists(select 1 from appointments a where coalesce(ds.max_slot,1)>0 and a.facility_id=ds.facility_id and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=ds.doctor_id and a.appointment_date=ds.scheduled_date and a.appointment_time>=ds.time_in and a.appointment_time<ds.time_out and a.deleted_at is null and a.status not in ('cancelled','referred'))`,
        );
        await tx.execute(
            sql`update doctor_schedules set closed_at=coalesce(closed_at,now()),updated_at=now()
                where preset_id=${presetId} and facility_id=${facilityId}
                and scheduled_date>(now() at time zone 'Asia/Manila')::date`,
        );
        if (afterChange) await afterChange(tx);
    });
}

/** Refreshes active presets for database-wide root schedule reads. @example ensureAllDoctorSchedules() */
export async function ensureAllDoctorSchedules() {
    const result = await dbConnection.execute(
        sql`select distinct facility_id from doctor_schedule_presets where is_active=true and starts_on<=${horizon()}::date and (generated_through is null or generated_through<${horizon()}::date)`,
    );
    for (const row of result.rows) await ensureDoctorSchedules(Number(row.facility_id));
}

/** Removes one unbooked occurrence; the preset watermark preserves its off-day exception. @example removeDoctorSchedule(1,2) */
export async function removeDoctorSchedule(
    facilityId: number,
    scheduleId: number,
    afterChange?: (tx: Tx) => Promise<void>,
) {
    return dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const result = await tx.execute(
            sql`delete from doctor_schedules ds where ds.id=${scheduleId} and ds.facility_id=${facilityId} and not exists(select 1 from appointments a where coalesce(ds.max_slot,1)>0 and a.facility_id=ds.facility_id and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=ds.doctor_id and a.appointment_date=ds.scheduled_date and a.appointment_time>=ds.time_in and a.appointment_time<ds.time_out and a.deleted_at is null and a.status not in ('cancelled','referred')) returning ds.id`,
        );
        if (result.rows[0] && afterChange) await afterChange(tx);
        return result;
    });
}

export { lockDoctorSchedule } from '../services/AppointmentSlots.ts';

/** Lists the active visits affected by a single dated session. @example affectedScheduleAppointments(1, 2) */
export function affectedScheduleAppointments(facilityId: number, scheduleId: number, doctorUserId?: number) {
    return dbConnection.execute(sql`select a.id, a.reference_code as reference, a.appointment_time::text as time, a.status,
        concat_ws(' ', p.first_name, p.last_name) as "patientName"
        from doctor_schedules ds join appointments a on a.facility_id=ds.facility_id and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=ds.doctor_id
        and a.appointment_date=ds.scheduled_date and a.appointment_time>=ds.time_in and a.appointment_time<ds.time_out
        join users patient on patient.id=a.patient_user_id
        join person p on p.id=patient.person_id
        where ds.id=${scheduleId} and ds.facility_id=${facilityId} and coalesce(ds.max_slot,1)>0 and a.deleted_at is null and a.status in ('pending','confirmed','ongoing')
        and (${doctorUserId ?? null}::bigint is null or exists(select 1 from doctors d where d.id=ds.doctor_id and d.user_id=${doctorUserId ?? null} and d.is_active=true and d.deleted_at is null))
        order by a.appointment_time,a.id`);
}

/** Closes a dated session to new bookings while preserving its existing visits. @example closeDoctorSchedule(1, 2) */
export function closeDoctorSchedule(facilityId: number, scheduleId: number, afterChange?: (tx: Tx) => Promise<void>) {
    return dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const result =
            await tx.execute(sql`update doctor_schedules set closed_at=now() where id=${scheduleId} and facility_id=${facilityId}
            and closed_at is null and coalesce(max_slot,1)>0 and scheduled_date>=(now() at time zone 'Asia/Manila')::date returning id`);
        if (result.rows[0] && afterChange) await afterChange(tx);
        return result;
    });
}

/** Reopens one active, unexpired occurrence if no open schedule overlaps it. @example reopenDoctorSchedule(1, 2) */
export function reopenDoctorSchedule(facilityId: number, scheduleId: number, afterChange?: (tx: Tx) => Promise<void>) {
    return dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const result = await tx.execute(sql`
            update doctor_schedules ds set closed_at=null
            where ds.id=${scheduleId} and ds.facility_id=${facilityId} and ds.closed_at is not null
              and ds.scheduled_date+ds.time_out>(now() at time zone 'Asia/Manila')
              and exists (
                  select 1 from doctor_facilities df
                  join facilities f on f.id=df.facility_id and f.is_active=true
                  join doctors d on d.id=df.doctor_id and d.is_active=true and d.deleted_at is null
                  join users u on u.id=d.user_id and u.is_active=true and u.deleted_at is null
                  where df.facility_id=ds.facility_id and df.doctor_id=ds.doctor_id and df.is_active=true
              )
              and (ds.preset_id is null or exists (
                  select 1 from doctor_schedule_presets p where p.id=ds.preset_id and p.is_active=true
              ))
              and not exists (
                  select 1 from doctor_schedules other
                  where other.doctor_id=ds.doctor_id and other.scheduled_date=ds.scheduled_date
                    and (other.facility_id is distinct from ds.facility_id or coalesce(other.max_slot=0,false)=coalesce(ds.max_slot=0,false))
                    and other.closed_at is null and other.time_in<ds.time_out and other.time_out>ds.time_in
              )
            returning ds.id
        `);
        if (result.rows[0] && afterChange) await afterChange(tx);
        return result;
    });
}

/** Atomically replaces recurring duty from an effective future date while retaining booked visits. */
export async function adjustDoctorSchedulePreset(...args: Parameters<typeof adjustDoctorSchedulePresetWithReport>) {
    return (await adjustDoctorSchedulePresetWithReport(...args)).presetId;
}

/** Same as adjustDoctorSchedulePreset, and also reports weekly-duty days left unpublished and why. */
export async function adjustDoctorSchedulePresetWithReport(
    facilityId: number,
    presetId: number,
    doctorId: number,
    maxSlot: number,
    plan: SchedulePlan,
    actorId: number,
    nurseId: number | null,
) {
    return dbConnection.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const old = await tx.execute(
            sql`select id from doctor_schedule_presets where id=${presetId} and facility_id=${facilityId} and doctor_id=${doctorId} and is_active=true for update`,
        );
        if (!old.rows[0])
            throw new ScheduleError(409, 'This weekly preset has changed or is no longer active. Refresh schedules.');
        const valid = await tx.execute(
            sql`select ${plan.startsOn}::date > (now() at time zone 'Asia/Manila')::date as valid`,
        );
        if (!plan.weekly || !valid.rows[0].valid)
            throw new ScheduleError(422, 'Choose an effective date after today for the weekly change.');
        await tx.execute(sql`update doctor_schedule_presets set is_active=false where id=${presetId}`);
        await tx.execute(
            sql`delete from doctor_schedules ds where preset_id=${presetId} and facility_id=${facilityId} and scheduled_date>=${plan.startsOn}::date and not exists(select 1 from appointments a where a.facility_id=ds.facility_id and coalesce(a.attended_doctor_id,a.appointed_doctor_id)=ds.doctor_id and a.appointment_date=ds.scheduled_date and a.appointment_time>=ds.time_in and a.appointment_time<ds.time_out and a.deleted_at is null and a.status not in ('cancelled','referred'))`,
        );
        await tx.execute(
            sql`update doctor_schedules set closed_at=coalesce(closed_at,now()),updated_at=now() where preset_id=${presetId} and facility_id=${facilityId} and scheduled_date>=${plan.startsOn}::date`,
        );
        return createDoctorScheduleWithReport(facilityId, doctorId, maxSlot, plan, actorId, nurseId, tx);
    });
}
