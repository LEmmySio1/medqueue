import type { Request, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';
import { dbConnection } from '../../database/database.ts';
import { sql } from 'drizzle-orm';
import { openRealtimeStream, replayRealtimeEvents } from '../services/RealtimeEventService.ts';

/** Authenticated notification inbox and SSE invalidation endpoints. */
export default class RealtimeController {
    static async stream(request: Request, response: Response): Promise<void> {
        const user = request.authenticatedUser!;
        const close = openRealtimeStream(user, response);
        try {
            const events = await replayRealtimeEvents(user, request.header('Last-Event-ID'));
            for (const { event, seq } of events)
                response.write(`id: ${seq}\nevent: update\ndata: ${JSON.stringify(event)}\n\n`);
        } catch {
            close();
            return;
        }
        request.on('close', close);
    }

    static async listNotifications(request: Request, response: Response): Promise<void> {
        const { view, beforeId } = request.query;
        const history = view === 'all';
        response.setHeader('Cache-Control', 'private, no-store');
        if (
            (view !== undefined && view !== 'unread' && !history) ||
            (beforeId !== undefined &&
                (!history ||
                    typeof beforeId !== 'string' ||
                    !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(beforeId)))
        ) {
            MakeHttpResponse(response, 'Choose a valid notification view and cursor.', true, null, 400);
            return;
        }
        const userId = request.authenticatedUser!.userId;
        const result = await dbConnection.execute(sql`
            select n.id,n.type,n.title,n.body,n.resource_type as "resourceType",n.resource_id as "resourceId",
            case when n.resource_type in ('facility-request','referral') or n.type='appointment.relocation' then n.facility_id end as "facilityId",
            n.read_at as "readAt",n.created_at as "createdAt"
            from notifications n where n.recipient_user_id=${userId}
            ${history ? sql`` : sql`and n.read_at is null`}
            ${
                beforeId
                    ? sql`and (n.created_at,n.id) < (
                select cursor.created_at,cursor.id from notifications cursor
                where cursor.id=${beforeId} and cursor.recipient_user_id=${userId}
            )`
                    : sql``
            }
            order by n.created_at desc,n.id desc limit ${history ? 31 : 30}
        `);
        const unread = await dbConnection.execute(
            sql`select count(*)::int as count from notifications where recipient_user_id=${userId} and read_at is null`,
        );
        MakeHttpResponse(
            response,
            'Notifications retrieved.',
            false,
            {
                items: result.rows.slice(0, 30),
                unread: Number(unread.rows[0]?.count ?? 0),
                ...(history && { nextBeforeId: result.rows.length > 30 ? result.rows[29].id : null }),
            },
            200,
        );
    }

    static async markRead(request: Request, response: Response): Promise<void> {
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(request.params.id))) {
            MakeHttpResponse(response, 'Notification was not found.', true, null, 404);
            return;
        }
        await dbConnection.execute(
            sql`update notifications set read_at=now() where id=${request.params.id} and recipient_user_id=${request.authenticatedUser!.userId} and read_at is null`,
        );
        MakeHttpResponse(response, 'Notification marked as read.', false, null, 200);
    }

    static async markAllRead(request: Request, response: Response): Promise<void> {
        await dbConnection.execute(
            sql`update notifications set read_at=now() where recipient_user_id=${request.authenticatedUser!.userId} and read_at is null`,
        );
        MakeHttpResponse(response, 'Notifications marked as read.', false, null, 200);
    }
}
