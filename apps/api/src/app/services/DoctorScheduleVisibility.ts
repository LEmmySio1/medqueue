import { sql } from 'drizzle-orm';
/** Restricts doctor schedule reads to their token identity (joined user alias du); facility authorization remains required. @example doctorScheduleVisibility({role:'doctor',userId:42}) */
export function doctorScheduleVisibility(actor: { role: string; userId: number }) {
    return actor.role === 'doctor' ? sql`du.id=${actor.userId}` : sql`true`;
}
