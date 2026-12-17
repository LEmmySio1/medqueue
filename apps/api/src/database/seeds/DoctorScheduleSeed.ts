import { randomInt } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { dbConnection } from '../database.ts';
import { doctorSchedules } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

const scheduleSeedMarkerDate = '2026-12-31';
const scheduleSeedMarkerTime = '07:00:00';

type DoctorAssignment = { facilityId: number; doctorId: number };

function pick<T>(items: readonly T[]): T {
    return items[randomInt(items.length)];
}

function dateValue(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(date: Date, amount: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
}

/**
 * Creates development schedules from active doctor-facility assignments.
 * Each assignment receives several 2–5 day consecutive blocks, with morning or afternoon sessions.
 *
 * @returns {Promise<number>} Number of inserted schedule rows, or zero when skipped.
 * @example
 * await DoctorScheduleSeed();
 */
export async function DoctorScheduleSeed(): Promise<number> {
    if (process.env.NODE_ENV === 'production') {
        SeedLogger.warning('Demo doctor schedules', 'production environment detected; skipping.');
        return 0;
    }

    const marker = await dbConnection.execute(sql`select 1
                                                  from doctor_schedules
                                                  where scheduled_date = ${scheduleSeedMarkerDate}
                                                    and time_in = ${scheduleSeedMarkerTime}
                                                    and max_slot = 15
                                                  limit 1`);
    if (marker.rows[0]) {
        SeedLogger.warning('Demo doctor schedules', 'seed records already exist; skipping.');
        return 0;
    }

    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const finalDate = new Date(2026, 11, 31, 12, 0, 0, 0);
    const availableDays = Math.floor((finalDate.getTime() - today.getTime()) / 86_400_000);
    if (availableDays < 4) {
        SeedLogger.warning('Demo doctor schedules', 'the requested 2026 date range has ended; skipping.');
        return 0;
    }

    return dbConnection.transaction(async (tx) => {
        // Ids are max(id)+n, so serialize with every runtime schedule writer (see DoctorSchedulePresetModel).
        await tx.execute(sql`select pg_advisory_xact_lock(73918421)`);
        const [assignmentsResult, sequenceResult] = await Promise.all([
            tx.execute(sql`select df.facility_id as "facilityId", df.doctor_id as "doctorId"
                           from doctor_facilities df
                                    join doctors d on d.id = df.doctor_id
                           where df.is_active = true
                             and d.is_active = true`),
            tx.execute(sql`select coalesce(max(id), 0) ::int as "maxId"
                           from doctor_schedules`),
        ]);
        const assignments = assignmentsResult.rows as DoctorAssignment[];
        if (assignments.length === 0) {
            throw new Error('Active doctor-facility assignments are required before schedule seeding.');
        }

        let nextId = Number((sequenceResult.rows[0] as { maxId?: number } | undefined)?.maxId ?? 0) + 1;
        const timestamp = new Date();
        const records: Array<typeof doctorSchedules.$inferInsert> = [];

        assignments.forEach((assignment, assignmentIndex) => {
            const blockCount = randomInt(3, 7);
            for (let block = 0; block < blockCount; block += 1) {
                const length = randomInt(2, 6);
                const latestStart = Math.max(0, availableDays - length + 1);
                const start = addDays(today, randomInt(latestStart + 1));
                const afternoon = randomInt(2) === 1;
                const startHour = afternoon ? randomInt(15, 18) : randomInt(7, 10);
                const duration = afternoon ? randomInt(2, 4) : randomInt(3, 5);
                for (let day = 0; day < length; day += 1) {
                    const scheduledDate = dateValue(addDays(start, day));
                    records.push({
                        id: nextId++,
                        facilityId: assignment.facilityId,
                        doctorId: assignment.doctorId,
                        scheduledDate,
                        timeIn: `${String(startHour).padStart(2, '0')}:00:00`,
                        timeOut: `${String(startHour + duration).padStart(2, '0')}:00:00`,
                        maxSlot: randomInt(5, 16),
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    });
                }
            }
            if (assignmentIndex === 0) {
                records.push({
                    id: nextId++,
                    facilityId: assignment.facilityId,
                    doctorId: assignment.doctorId,
                    scheduledDate: scheduleSeedMarkerDate,
                    timeIn: scheduleSeedMarkerTime,
                    timeOut: '11:00:00',
                    maxSlot: 15,
                    createdAt: timestamp,
                    updatedAt: timestamp,
                });
            }
        });

        await tx.insert(doctorSchedules).values(records);
        SeedLogger.success(
            'Demo doctor schedules',
            `created ${records.length} schedules across ${assignments.length} doctor-facility assignments.`,
        );
        return records.length;
    });
}
