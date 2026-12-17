import { dbConnection } from '../database.ts';
import { announcementTypes } from '../migrations/schema.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

/** Canonical announcement categories shared by the operational and root portals. */
export const standardAnnouncementTypes: Array<typeof announcementTypes.$inferInsert> = [
    {
        code: 'news',
        name: 'News',
        description: 'General updates shown in the announcements feed.',
        icon: 'newspaper',
    },
    {
        code: 'notice',
        name: 'Notice',
        description: 'A warning banner shown below the portal navigation.',
        icon: 'notice',
    },
    {
        code: 'emergency',
        name: 'Emergency',
        description: 'A critical banner shown below the portal navigation.',
        icon: 'emergency',
    },
    {
        code: 'advisory',
        name: 'Advisory',
        description: 'Guidance and service updates shown in the announcements feed.',
        icon: 'advisory',
    },
    {
        code: 'event',
        name: 'Event',
        description: 'Events and activities shown in the announcements feed.',
        icon: 'calendar',
    },
];

/**
 * Adds the canonical announcement-type catalogue without replacing existing records.
 *
 * @returns The number of categories created during this run.
 */
export async function AnnouncementTypesSeed(): Promise<number> {
    const inserted = await dbConnection.transaction(async (transaction) =>
        transaction
            .insert(announcementTypes)
            .values(standardAnnouncementTypes)
            .onConflictDoNothing({ target: announcementTypes.code })
            .returning({ code: announcementTypes.code }),
    );

    if (inserted.length === 0) {
        SeedLogger.warning('Announcement types', 'all canonical records already exist; skipping.');
        return 0;
    }

    SeedLogger.success('Announcement types', `created ${inserted.length} canonical records.`);
    return inserted.length;
}
