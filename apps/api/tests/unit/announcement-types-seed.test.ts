import { assert, test } from 'vitest';
import { standardAnnouncementTypes } from '../../src/database/seeds/AnnouncementTypesSeed.ts';

test('announcement-type seed matches the canonical announcement catalogue', () => {
    assert.deepEqual(standardAnnouncementTypes, [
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
    ]);
    assert.equal(new Set(standardAnnouncementTypes.map(({ code }) => code)).size, standardAnnouncementTypes.length);
});
