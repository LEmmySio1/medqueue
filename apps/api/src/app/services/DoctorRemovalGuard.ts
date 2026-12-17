import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { ScheduleError } from '../models/DoctorSchedulePresetModel.ts';

type Executor = { execute(query: SQL): Promise<{ rows: Record<string, unknown>[] }> };

/** Counts open visits (pending/confirmed from today in Asia/Manila, or ongoing) handled by the given doctor users. */
export async function openDoctorVisitCount(
    executor: Executor,
    doctorUserIds: number[],
    facilityId?: number,
): Promise<number> {
    if (doctorUserIds.length === 0) return 0;
    const result = await executor.execute(sql`
        select count(*)::int as count
        from appointments a
        join doctors d on d.id = coalesce(a.attended_doctor_id, a.appointed_doctor_id)
        where d.user_id in (${sql.join(
            doctorUserIds.map((id) => sql`${id}`),
            sql`, `,
        )})
          and a.deleted_at is null
          and (${facilityId ?? null}::bigint is null or a.facility_id = ${facilityId ?? null}::bigint)
          and (a.status = 'ongoing'
            or (a.status in ('pending', 'confirmed') and a.appointment_date >= (now() at time zone 'Asia/Manila')::date))
    `);
    return Number(result.rows[0]?.count ?? 0);
}

/**
 * Blocks removing or retiring a doctor who still has open visits. Call inside the transaction that removes the doctor,
 * after taking the shared scheduling lock, so a concurrent booking cannot slip in. The message carries only a count.
 */
export async function assertNoOpenDoctorVisits(
    executor: Executor,
    doctorUserIds: number[],
    facilityId?: number,
): Promise<void> {
    await executor.execute(sql`select pg_advisory_xact_lock(73918421)`);
    const count = await openDoctorVisitCount(executor, doctorUserIds, facilityId);
    if (count > 0)
        throw new ScheduleError(
            409,
            `This doctor still has ${count} open visit${count === 1 ? '' : 's'}. Cancel or reassign them before removing the doctor.`,
        );
}
