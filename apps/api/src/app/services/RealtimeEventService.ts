import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { sql } from 'drizzle-orm';
import { dbConnection, pgPool } from '../../database/database.ts';
import UserModel, { type AuthenticatedUser } from '../models/UserModel.ts';

export type RealtimeScope = 'patient' | 'user' | 'facility' | 'root';
export type InvalidationKey =
    | 'patient.appointments'
    | 'patient.availability'
    | 'patient.files'
    | 'admin.appointments'
    | 'admin.today-appointments'
    | 'admin.members'
    | 'admin.directory'
    | 'admin.schedules'
    | 'admin.templates'
    | 'admin.files'
    | 'root.overview'
    | 'root.appointments'
    | 'root.directory'
    | 'root.schedules'
    | 'root.catalogs'
    | 'root.files'
    | 'root.templates'
    | 'notifications';

export type RealtimeEvent = {
    id: string;
    type: string;
    version: 1;
    occurredAt: string;
    scope: RealtimeScope;
    facilityId?: number;
    subjectUserId?: number;
    resource: { type: string; id: string };
    action: 'created' | 'updated' | 'deleted' | 'restored' | 'state-changed' | 'access-changed';
    invalidates: InvalidationKey[];
};

type Connection = { user: AuthenticatedUser; response: Response; heartbeat: NodeJS.Timeout };
const connections = new Set<Connection>();
const maxReplay = 100;
const configuredRetentionHours = Number(process.env.REALTIME_RETENTION_HOURS ?? 24);
const retentionHours = Number.isFinite(configuredRetentionHours)
    ? Math.min(168, Math.max(1, configuredRetentionHours))
    : 24;

const eligibleForFacility = async (userId: number, facilityId: number): Promise<boolean> => {
    const result = await dbConnection.execute(sql`
        select 1 from staff_facilities where user_id=${userId} and facility_id=${facilityId} and is_active=true
        union all
        select 1 from doctor_facilities df join doctors d on d.id=df.doctor_id
          where d.user_id=${userId} and df.facility_id=${facilityId} and df.is_active=true
        limit 1
    `);
    return result.rows.length > 0;
};

const canReceive = async (user: AuthenticatedUser, event: RealtimeEvent): Promise<boolean> => {
    if (event.scope === 'root') return user.role === 'root';
    if (event.scope === 'user') return event.subjectUserId === user.userId;
    if (event.scope === 'patient') return user.role === 'patient' && event.subjectUserId === user.userId;
    return event.facilityId !== undefined && user.role !== 'patient' && user.role !== 'root'
        ? eligibleForFacility(user.userId, event.facilityId)
        : user.role === 'root';
};

const asEvent = (row: Record<string, unknown>): RealtimeEvent => ({
    id: String(row.id),
    type: String(row.eventType),
    version: 1,
    occurredAt: new Date(String(row.occurredAt)).toISOString(),
    scope: row.scope as RealtimeScope,
    ...(row.facilityId === null ? {} : { facilityId: Number(row.facilityId) }),
    ...(row.subjectUserId === null ? {} : { subjectUserId: Number(row.subjectUserId) }),
    resource: { type: String(row.resourceType), id: String(row.resourceId) },
    action: row.action as RealtimeEvent['action'],
    invalidates: Array.isArray(row.invalidates) ? (row.invalidates as InvalidationKey[]) : [],
});

/** Creates an outbox row inside the caller's database transaction; it is safe to call before commit. */
export async function recordRealtimeEvent(
    executor: { execute: (query: ReturnType<typeof sql>) => Promise<unknown> },
    event: Omit<RealtimeEvent, 'id' | 'version' | 'occurredAt'> & { actorUserId?: number },
): Promise<string> {
    const id = randomUUID();
    await executor.execute(sql`
        insert into realtime_events (id,event_type,version,action,scope,facility_id,subject_user_id,resource_type,resource_id,invalidates,actor_user_id,expires_at)
        values (${id},${event.type},1,${event.action},${event.scope},${event.facilityId ?? null},${event.subjectUserId ?? null},${event.resource.type},${event.resource.id},${JSON.stringify(event.invalidates)}::jsonb,${event.actorUserId ?? null},now() + (${retentionHours}::text || ' hours')::interval)
    `);
    // PostgreSQL only delivers NOTIFY after commit, so this wake-up cannot publish a rolled-back event.
    await executor.execute(sql`select pg_notify('medqueue_realtime', ${id})`);
    return id;
}

export async function deliverRealtimeEvent(id: string): Promise<void> {
    const result = await dbConnection.execute(sql`
        select id,seq,event_type as "eventType",action,scope,facility_id as "facilityId",subject_user_id as "subjectUserId",
               resource_type as "resourceType",resource_id as "resourceId",invalidates,occurred_at as "occurredAt"
        from realtime_events where id=${id} and expires_at > now() limit 1
    `);
    const row = result.rows[0] as Record<string, unknown> | undefined;
    if (!row) return;
    const event = asEvent(row);
    await Promise.all(
        [...connections].map(async (connection) => {
            if (!(await canReceive(connection.user, event)) || connection.response.writableEnded) return;
            connection.response.write(`id: ${String(row.seq)}\nevent: update\ndata: ${JSON.stringify(event)}\n\n`);
        }),
    );
    await dbConnection.execute(
        sql`update realtime_events set published_at=coalesce(published_at,now()) where id=${id}`,
    );
}

/** Starts a dedicated LISTEN client. It never occupies a request/transaction connection. */
export async function startRealtimeListener(): Promise<() => Promise<void>> {
    const client = await pgPool.connect();
    await client.query('LISTEN medqueue_realtime');
    client.on('notification', (message) => {
        if (message.channel === 'medqueue_realtime' && message.payload) void deliverRealtimeEvent(message.payload);
    });
    return async () => {
        client.removeAllListeners('notification');
        await client.query('UNLISTEN medqueue_realtime').catch(() => undefined);
        client.release();
    };
}

/** Replays events after the numeric `seq` cursor sent as the SSE id. Returns each event with its cursor. */
export async function replayRealtimeEvents(
    user: AuthenticatedUser,
    afterId: string | undefined,
): Promise<{ event: RealtimeEvent; seq: string }[]> {
    // A stale non-numeric cursor (for example a pre-deploy UUID) is treated as no cursor.
    const cursor = afterId && /^[1-9][0-9]{0,17}$/.test(afterId) ? afterId : undefined;
    const result = await dbConnection.execute(sql`
        select id,seq,event_type as "eventType",action,scope,facility_id as "facilityId",subject_user_id as "subjectUserId",
               resource_type as "resourceType",resource_id as "resourceId",invalidates,occurred_at as "occurredAt"
        from realtime_events where expires_at > now() ${cursor ? sql`and seq > ${cursor}::bigint` : sql``} order by seq asc limit ${maxReplay}
    `);
    const events = (result.rows as Record<string, unknown>[]).map((row) => ({
        event: asEvent(row),
        seq: String(row.seq),
    }));
    const allowed = await Promise.all(
        events.map(async (item) => ((await canReceive(user, item.event)) ? item : undefined)),
    );
    return allowed.filter((item): item is { event: RealtimeEvent; seq: string } => Boolean(item));
}

/** True while the user is still active with the same role and session version they connected with. */
async function sessionStillValid(user: AuthenticatedUser): Promise<boolean> {
    const current = await UserModel.findByIdAndRole(user.userId, user.role);
    return !!current && current.sessionVersion === user.sessionVersion;
}

/** Live-update connections one account may hold at once; opening another closes the oldest. */
export const maxStreamsPerUser = 5;

/**
 * Final frame sent to a connection closed because the same account opened a newer one. It has no `id:` line, so it is
 * never replayed or recorded as the last event, and clients must stop reconnecting when they see it.
 */
export const supersededFrame = 'event: superseded\ndata: {"reason":"superseded"}\n\n';

/** Ends the oldest connections of a user until fewer than the per-user cap remain. */
function closeOldestConnections(userId: number): void {
    const own = [...connections].filter((connection) => connection.user.userId === userId);
    for (const connection of own.slice(0, Math.max(0, own.length - (maxStreamsPerUser - 1)))) {
        clearInterval(connection.heartbeat);
        connections.delete(connection);
        if (!connection.response.writableEnded) {
            connection.response.write(supersededFrame);
            connection.response.end();
        }
    }
}

export function openRealtimeStream(user: AuthenticatedUser, response: Response): () => void {
    closeOldestConnections(user.userId);
    response.status(200);
    response.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
    });
    response.flushHeaders();
    response.write(': connected\n\n');
    let closeStream = () => {};
    const heartbeat = setInterval(() => {
        // The connect-time snapshot must not outlive logout, a password change, deactivation or role removal.
        void sessionStillValid(user).then(
            (valid) => {
                if (valid) response.write(': heartbeat\n\n');
                else closeStream();
            },
            () => response.write(': heartbeat\n\n'),
        );
    }, 20_000);
    const connection: Connection = { user, response, heartbeat };
    connections.add(connection);
    closeStream = () => {
        clearInterval(heartbeat);
        connections.delete(connection);
        if (!response.writableEnded) response.end();
    };
    return () => {
        clearInterval(heartbeat);
        connections.delete(connection);
        if (!response.writableEnded) response.end();
    };
}

/** Removes bounded batches of expired events and session hashes; preserves clinical and audit records. */
export async function cleanupExpiredOperationalData(): Promise<void> {
    await dbConnection.execute(
        sql`delete from realtime_events where id in (
            select id from realtime_events where expires_at < now()
            order by expires_at limit 5000
        ) and expires_at < now()`,
    );
    await dbConnection.execute(
        sql`update users set remember_token=null, remember_token_expires_at=null, remember_token_persistent=false
        where id in (
            select id from users where remember_token_expires_at <= now()
            order by remember_token_expires_at limit 5000
        ) and remember_token_expires_at <= now()`,
    );
}
