import { sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { recordRealtimeEvent, type InvalidationKey, type RealtimeScope } from './RealtimeEventService.ts';

export type NotificationInput = {
    scope: RealtimeScope;
    facilityId?: number;
    actorUserId?: number;
    type: string;
    title: string;
    body: string;
    resourceType: string;
    resourceId: string;
    invalidates: InvalidationKey[];
    recipientUserId?: number;
};

/** Writes inbox rows and a matching invalidation event in one transaction. Copy must never contain clinical data. */
export async function createNotification(
    input: NotificationInput,
    transaction?: Parameters<Parameters<typeof dbConnection.transaction>[0]>[0],
): Promise<void> {
    const write = async (tx: Parameters<Parameters<typeof dbConnection.transaction>[0]>[0]) => {
        const recipients = input.recipientUserId
            ? [{ userId: input.recipientUserId }]
            : input.scope === 'root'
              ? ((
                    await tx.execute(
                        sql`select u.id as "userId" from users u join user_roles ur on ur.user_id=u.id and ur.deleted_at is null join roles r on r.id=ur.role_id where u.is_active=true and u.deleted_at is null and r.code='root' ${input.actorUserId ? sql`and u.id <> ${input.actorUserId}` : sql``}`,
                    )
                ).rows as Array<{ userId: number }>)
              : ((
                    await tx.execute(sql`
                    select distinct u.id as "userId" from users u join user_roles ur on ur.user_id=u.id and ur.deleted_at is null
                    join roles r on r.id=ur.role_id
                    left join staff_facilities sf on sf.user_id=u.id and sf.facility_id=${input.facilityId!} and sf.is_active=true
                    left join doctors d on d.user_id=u.id left join doctor_facilities df on df.doctor_id=d.id and df.facility_id=${input.facilityId!} and df.is_active=true
                    where u.is_active=true and u.deleted_at is null and r.code in ('admin','doctor','nurse','staff') and (sf.id is not null or df.id is not null)
                    ${input.actorUserId ? sql`and u.id <> ${input.actorUserId}` : sql``}
                `)
                ).rows as Array<{ userId: number }>);
        for (const recipient of recipients) {
            await tx.execute(
                sql`insert into notifications (recipient_user_id,actor_user_id,facility_id,scope,type,title,body,resource_type,resource_id) values (${recipient.userId},${input.actorUserId ?? null},${input.facilityId ?? null},${input.scope},${input.type},${input.title},${input.body},${input.resourceType},${input.resourceId})`,
            );
        }
        await recordRealtimeEvent(tx, {
            type: input.type,
            action: 'updated',
            scope: input.recipientUserId ? 'user' : input.scope,
            ...(input.recipientUserId ? { subjectUserId: input.recipientUserId } : { facilityId: input.facilityId }),
            resource: { type: input.resourceType, id: input.resourceId },
            invalidates: [...new Set<InvalidationKey>([...input.invalidates, 'notifications'])],
            actorUserId: input.actorUserId,
        });
    };
    if (transaction) await write(transaction);
    else await dbConnection.transaction(write);
}
