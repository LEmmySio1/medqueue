import { recordRealtimeEvent } from '../services/RealtimeEventService.ts';
import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';

/** Records reception arrival without changing booking status or clinical records. */
export async function recordAppointmentArrival(appointmentId: number, facilityId: number, actorId: number) {
    return dbConnection.transaction(async (tx) => {
        const result = await tx.execute(sql`
        update appointments a set arrived_at=coalesce(a.arrived_at, now()),
            arrived_by_id=coalesce(a.arrived_by_id, ${actorId}), updated_at=now()
        where a.id=${appointmentId} and a.facility_id=${facilityId} and a.deleted_at is null
          and a.status='confirmed'
          and a.appointment_date=(now() at time zone 'Asia/Manila')::date
          and exists(select 1 from facilities f where f.id=a.facility_id and f.is_active=true)
        returning a.id, a.arrived_at as "arrivedAt"
    `);
        if (result.rows[0])
            await recordRealtimeEvent(tx, {
                type: 'appointment.arrival_recorded',
                scope: 'facility',
                facilityId,
                actorUserId: actorId,
                resource: { type: 'appointment', id: String(appointmentId) },
                action: 'updated',
                invalidates: ['admin.appointments', 'admin.today-appointments'],
            });
        return result.rows[0] ?? null;
    });
}
