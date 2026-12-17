import type { Request, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';
import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { sendRootComposedEmail } from '../services/EmailService.ts';
import { applicationResourceUsage } from '../services/ApplicationResourceUsage.ts';
import { applicationDeploymentStatus } from '../services/ApplicationDeploymentStatus.ts';

const validFacilityId = (value: unknown) => {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};

/** Provides independent, low-frequency presence and root monitoring endpoints. */
export default class MonitoringController {
    /** Upserts the caller's heartbeat. Clients call this on load, visibility restore, and every five minutes. */
    static async heartbeat(request: Request, response: Response): Promise<void> {
        const facilityId = validFacilityId((request.body as { facilityId?: unknown }).facilityId);
        const role = request.authenticatedUser!.role;
        await dbConnection.execute(sql`insert into user_activity (user_id, role, facility_id, last_seen_at)
            values (${request.authenticatedUser!.userId}, ${role}, ${facilityId ?? null}, now())
            on conflict (user_id) do update set role = excluded.role, facility_id = excluded.facility_id, last_seen_at = excluded.last_seen_at
            where user_activity.last_seen_at < now() - interval '60 seconds'`);
        MakeHttpResponse(response, 'Presence updated.', false, null, 204);
    }

    /** Summarizes non-sensitive service and database capacity indicators for root users. */
    static async systemStatus(_request: Request, response: Response): Promise<void> {
        const [database, active, applicationResources] = await Promise.all([
            dbConnection.execute(sql`select pg_database_size(current_database())::bigint as "databaseBytes"`),
            dbConnection.execute(
                sql`select r.code as role, count(*)::int as count from user_activity ua join users u on u.id=ua.user_id and u.deleted_at is null join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id where ua.last_seen_at >= now() - interval '10 minutes' group by r.code`,
            ),
            applicationResourceUsage(),
        ]);
        const byRole = Object.fromEntries(active.rows.map((row) => [String(row.role), Number(row.count)]));
        MakeHttpResponse(
            response,
            'System status retrieved.',
            false,
            {
                databaseBytes: Number(database.rows[0]?.databaseBytes ?? 0),
                activeUsers: Object.values(byRole).reduce((total, value) => total + value, 0),
                byRole,
                ramUsedBytes: applicationResources.ramUsedBytes,
                diskUsedBytes: applicationResources.diskUsedBytes,
                presenceWindowMinutes: 10,
            },
            200,
        );
    }

    /** Returns the last successful release and the deployment checker's current state to root users. */
    static async deploymentStatus(_request: Request, response: Response): Promise<void> {
        response.setHeader('Cache-Control', 'private, no-store');
        MakeHttpResponse(response, 'Deployment status retrieved.', false, await applicationDeploymentStatus(), 200);
    }

    /** Lists redacted root audit entries and permits optional facility narrowing. */
    static async eventLogs(request: Request, response: Response): Promise<void> {
        const facilityId = validFacilityId(request.query.facilityId);
        const limit = Math.min(Math.max(Number(request.query.limit) || 50, 1), 100);
        const beforeId = Number(request.query.beforeId);
        const from =
            typeof request.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(request.query.from)
                ? request.query.from
                : undefined;
        const to =
            typeof request.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(request.query.to)
                ? request.query.to
                : undefined;
        const predicates = [
            facilityId ? sql`e.facility_id = ${facilityId}` : undefined,
            Number.isSafeInteger(beforeId) && beforeId > 0 ? sql`e.id < ${beforeId}` : undefined,
            from ? sql`e.occurred_at >= ${from}::date` : undefined,
            to ? sql`e.occurred_at < (${to}::date + interval '1 day')` : undefined,
        ].filter((predicate): predicate is ReturnType<typeof sql> => Boolean(predicate));
        const where = predicates.length ? sql`where ${sql.join(predicates, sql` and `)}` : sql``;
        const result =
            await dbConnection.execute(sql`select e.id, e.event_type as "eventType", e.method, e.path, e.status_code as "statusCode", e.occurred_at as "occurredAt", e.facility_id as "facilityId", f.name as "facilityName", e.actor_user_id as "actorUserId", coalesce(nullif(u.display_name, ''), u.email_address) as "actorName", u.email_address as "actorEmail", r.code as "actorRole", e.metadata
            from event_logs e left join facilities f on f.id=e.facility_id left join users u on u.id=e.actor_user_id left join user_roles ur on ur.user_id=e.actor_user_id and ur.deleted_at is null left join roles r on r.id=ur.role_id
            ${where}
            order by e.id desc limit ${limit + 1}`);
        const hasMore = result.rows.length > limit;
        MakeHttpResponse(response, 'Event logs retrieved.', false, { rows: result.rows.slice(0, limit), hasMore }, 200);
    }

    /** Sends a root-authored operational email to any valid address; unsafe markup is rejected. */
    static async sendMail(request: Request, response: Response): Promise<void> {
        const body = request.body as { to?: unknown; subject?: unknown; html?: unknown };
        const to = typeof body.to === 'string' ? body.to.trim() : '';
        const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 160) : '';
        const html = typeof body.html === 'string' ? body.html.trim() : '';
        if (
            !/^\S+@\S+\.\S+$/.test(to) ||
            !subject ||
            !html ||
            html.length > 100_000 ||
            /<\/?(?:script|iframe|object|embed)\b|\son\w+\s*=|javascript:/i.test(html)
        ) {
            MakeHttpResponse(response, 'Provide a valid recipient, subject, and safe email HTML.', true, null, 400);
            return;
        }
        if (!(await sendRootComposedEmail(to, subject, html))) {
            MakeHttpResponse(
                response,
                'Email delivery is unavailable. Verify the Resend configuration and sender domain, then try again.',
                true,
                null,
                503,
            );
            return;
        }
        MakeHttpResponse(response, 'Email sent.', false, null, 200);
    }
}
