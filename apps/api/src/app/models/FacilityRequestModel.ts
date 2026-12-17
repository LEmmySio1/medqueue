import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { createNotification } from '../services/NotificationService.ts';

type Actor = { userId: number; role: string };
type Tx = Parameters<Parameters<typeof dbConnection.transaction>[0]>[0];
export class FacilityRequestError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}
async function access(tx: Tx, actor: Actor, facilityId: number) {
    if (!['admin', 'doctor', 'nurse', 'staff'].includes(actor.role))
        throw new FacilityRequestError(403, 'This tool is available to facility teams only.');
    const result = await tx.execute(sql`
        select 1 from facilities f where f.id=${facilityId} and f.is_active=true and (
            ${actor.role === 'doctor'} and exists(select 1 from doctors d join doctor_facilities df on df.doctor_id=d.id
                where d.user_id=${actor.userId} and d.is_active=true and d.deleted_at is null and df.facility_id=f.id and df.is_active=true)
            or ${actor.role !== 'doctor'} and exists(select 1 from staff_facilities sf where sf.user_id=${actor.userId} and sf.facility_id=f.id and sf.is_active=true))`);
    if (!result.rows[0]) throw new FacilityRequestError(403, 'You do not have access to this facility.');
}
async function notify(tx: Tx, actor: Actor, facilityId: number, id: string, requester: number) {
    // Explicit recipients prevent private staff concerns from reaching the facility-wide inbox.
    const recipients =
        actor.role === 'admin'
            ? [{ id: requester }]
            : (
                  await tx.execute(sql`select distinct u.id from users u join user_roles ur on ur.user_id=u.id and ur.deleted_at is null
            join roles r on r.id=ur.role_id and r.code='admin' join staff_facilities sf on sf.user_id=u.id and sf.facility_id=${facilityId} and sf.is_active=true
            where u.is_active=true and u.deleted_at is null and u.id<>${actor.userId}`)
              ).rows;
    if (actor.role !== 'admin' && !recipients.length)
        throw new FacilityRequestError(409, 'This facility has no active administrator to receive your request.');
    for (const recipient of recipients) {
        if (Number(recipient.id) === actor.userId) continue;
        await createNotification(
            {
                scope: 'user',
                recipientUserId: Number(recipient.id),
                facilityId,
                actorUserId: actor.userId,
                type: 'facility-request.updated',
                title: 'Facility request updated',
                body: 'Open the request to review the conversation.',
                resourceType: 'facility-request',
                resourceId: id,
                invalidates: ['notifications'],
            },
            tx,
        );
    }
}
/** Keeps staff concerns private to their sender and active facility administrators. */
export default class FacilityRequestModel {
    static async list(
        actor: Actor,
        facilityId: number,
        page = 1,
        filters: { category?: string; status?: string } = {},
    ) {
        return dbConnection.transaction(async (tx) => {
            await access(tx, actor, facilityId);
            const status =
                filters.status === 'active'
                    ? sql`and q.status in ('open', 'in_review')`
                    : filters.status
                      ? sql`and q.status=${filters.status}`
                      : sql``;
            const result =
                await tx.execute(sql`select q.id,q.category,q.subject,q.status,q.starts_on::text as "startsOn",q.ends_on::text as "endsOn",
                q.created_at as "createdAt",q.updated_at as "updatedAt",concat_ws(' ',p.first_name,p.last_name) as requester,
                ${
                    actor.role === 'admin'
                        ? sql`null`
                        : sql`(select left(r.message, 160) from facility_request_replies r
                    where r.request_id=q.id and r.author_role='admin' order by r.created_at desc,r.id desc limit 1)`
                } as "latestAdminReply"
                from facility_requests q join users u on u.id=q.requester_user_id join person p on p.id=u.person_id
                where q.facility_id=${facilityId} and (${actor.role === 'admin'} or q.requester_user_id=${actor.userId})
                ${filters.category ? sql`and q.category=${filters.category}` : sql``} ${status}
                order by q.created_at desc,q.id limit 21 offset ${(page - 1) * 20}`);
            return { items: result.rows.slice(0, 20), hasMore: result.rows.length > 20 };
        });
    }
    static async detail(actor: Actor, facilityId: number, id: string) {
        return dbConnection.transaction(async (tx) => {
            await access(tx, actor, facilityId);
            const result =
                await tx.execute(sql`select q.id,q.category,q.subject,q.message,q.status,q.starts_on::text as "startsOn",q.ends_on::text as "endsOn",
                q.created_at as "createdAt",q.updated_at as "updatedAt",concat_ws(' ',p.first_name,p.last_name) as requester,
                ${
                    actor.role === 'admin'
                        ? sql`(select d.id from doctors d join doctor_facilities df on df.doctor_id=d.id
                    where d.user_id=q.requester_user_id and d.is_active=true and d.deleted_at is null
                    and df.facility_id=q.facility_id and df.is_active=true order by d.id limit 1)`
                        : sql`null`
                } as "requesterDoctorId"
                from facility_requests q join users u on u.id=q.requester_user_id join person p on p.id=u.person_id
                where q.id=${id} and q.facility_id=${facilityId} and (${actor.role === 'admin'} or q.requester_user_id=${actor.userId})`);
            if (!result.rows[0]) throw new FacilityRequestError(404, 'Request was not found.');
            const replies =
                await tx.execute(sql`select r.id,r.message,r.status,r.author_role as role,r.created_at as "createdAt",
                concat_ws(' ',p.first_name,p.last_name) as author from facility_request_replies r
                join users u on u.id=r.author_user_id join person p on p.id=u.person_id where r.request_id=${id} order by r.created_at,r.id`);
            return { ...result.rows[0], replies: replies.rows };
        });
    }
    static async create(
        actor: Actor,
        input: {
            facilityId: number;
            category: string;
            subject: string;
            message: string;
            startsOn?: string;
            endsOn?: string;
        },
    ) {
        return dbConnection.transaction(async (tx) => {
            await access(tx, actor, input.facilityId);
            if (actor.role === 'admin')
                throw new FacilityRequestError(403, 'Administrators review requests from their facility team.');
            const result =
                await tx.execute(sql`insert into facility_requests(facility_id,requester_user_id,category,subject,message,starts_on,ends_on)
                values(${input.facilityId},${actor.userId},${input.category},${input.subject},${input.message},${input.startsOn ?? null},${input.endsOn ?? null}) returning id`);
            const id = String(result.rows[0].id);
            await notify(tx, actor, input.facilityId, id, actor.userId);
            return { id };
        });
    }
    static async reply(actor: Actor, facilityId: number, id: string, message: string, status?: string) {
        return dbConnection.transaction(async (tx) => {
            await access(tx, actor, facilityId);
            const result =
                await tx.execute(sql`select * from facility_requests where id=${id} and facility_id=${facilityId}
                and (${actor.role === 'admin'} or requester_user_id=${actor.userId}) for update`);
            const row = result.rows[0];
            if (!row) throw new FacilityRequestError(404, 'Request was not found.');
            if (status && actor.role !== 'admin')
                throw new FacilityRequestError(403, 'Only a facility administrator can change the request status.');
            if (actor.role !== 'admin' && ['resolved', 'declined'].includes(String(row.status)))
                throw new FacilityRequestError(
                    409,
                    'This request is closed. Send a new request for further assistance.',
                );
            const next = status ?? String(row.status);
            await tx.execute(sql`insert into facility_request_replies(request_id,author_user_id,author_role,message,status)
                values(${id},${actor.userId},${actor.role},${message},${next})`);
            await tx.execute(sql`update facility_requests set status=${next},updated_at=now() where id=${id}`);
            await notify(tx, actor, facilityId, id, Number(row.requester_user_id));
            return { id, status: next };
        });
    }
}
