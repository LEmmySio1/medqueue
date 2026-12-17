import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';

type AuditInput = {
    actorUserId: number;
    facilityId?: number;
    method: string;
    path: string;
    statusCode: number;
    body?: unknown;
    params?: Record<string, unknown>;
    query?: Record<string, unknown>;
};

const sensitiveKeys = /password|token|secret|diagnosis|prescription|complaint|notes?|content|html|file|avatar/i;
const identityKeys = /^(?:id|.*Id|status|role|theme|slug|kind|action|date|time|from|to|limit|page|beforeId)$/i;

/** Maps API activity to a deliberately small, human-readable event catalog. */
function eventTypeFor(method: string, path: string): string | null {
    if (path === '/auth/logout') return 'account.logout';
    if (path.includes('/consultation')) return 'consultation.outcome_saved';
    if (path.endsWith('/arrival')) return 'appointment.arrival_recorded';
    if (path.includes('/schedule-presets')) return 'schedule.updated';
    if (path.includes('/vitals')) return 'clinical.vitals_recorded';
    if (path.includes('/templates')) return 'template.updated';
    if (path.startsWith('/files')) return method === 'POST' ? 'file.uploaded_or_shared' : 'file.access_changed';
    if (path.includes('doctor-schedules') || path.includes('/schedules')) return 'schedule.updated';
    if (path.includes('/notify')) return 'appointment.patient_notified';
    if (path.includes('/members')) return 'facility.member_updated';
    if (path.includes('/profile') || path.includes('/avatar')) return 'account.profile_updated';
    if (path.startsWith('/account/') || path === '/auth/change-password') return 'account.settings_updated';
    if (path.includes('/reports/')) return 'report.generated';
    if (path.includes('/search') || path.includes('/directory/search')) return 'care_search.used';
    if (path.includes('/appointments')) {
        if (method === 'POST' && !/(?:cancel|notify)$/.test(path)) return 'appointment.created';
        return 'appointment.status_changed';
    }
    if (method === 'POST' || method === 'PUT' || method === 'DELETE') return 'record.updated';
    return null;
}

/** Retains submitted audit context without copying credentials, clinical notes, template HTML, or file contents. */
export function auditMetadata(
    body: unknown,
    params: Record<string, unknown> = {},
    query: Record<string, unknown> = {},
): Record<string, string | number | boolean> {
    const submitted = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    return Object.fromEntries(
        Object.entries({ ...query, ...params, ...submitted } as Record<string, unknown>)
            .filter(
                ([key, value]) =>
                    !sensitiveKeys.test(key) &&
                    identityKeys.test(key) &&
                    ['string', 'number', 'boolean'].includes(typeof value),
            )
            .slice(0, 12),
    ) as Record<string, string | number | boolean>;
}

/** Records successful, privacy-safe operational events after a monitored response completes. */
export function logOperationalEvent(input: AuditInput): void {
    const eventType = eventTypeFor(input.method, input.path);
    if (!eventType || input.statusCode >= 400 || input.path.startsWith('/realtime') || input.path === '/presence')
        return;
    void dbConnection
        .execute(
            sql`insert into event_logs (actor_user_id, facility_id, event_type, method, path, status_code, metadata)
            values (${input.actorUserId}, ${input.facilityId ?? null}, ${eventType}, ${input.method}, ${input.path.slice(0, 255)}, ${input.statusCode}, ${JSON.stringify(auditMetadata(input.body, input.params, input.query))}::jsonb)`,
        )
        .catch(() => undefined);
}

/** Records successful sign-ins, which occur before authentication middleware can attach a request user. */
export function logLoginEvent(actorUserId: number): void {
    void dbConnection
        .execute(
            sql`insert into event_logs (actor_user_id, event_type, method, path, status_code, metadata)
            values (${actorUserId}, 'account.login', 'POST', '/auth/login', 200, '{}'::jsonb)`,
        )
        .catch(() => undefined);
}
