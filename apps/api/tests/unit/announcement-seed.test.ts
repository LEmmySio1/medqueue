import { assert, test } from 'vitest';
import { buildFacilityAnnouncementCounts } from '../../src/database/seeds/AnnouncementSeed.ts';

test('announcement seed requests an independent 1–20 count for each facility feed type', () => {
    const randomCounts = [1, 20, 7];
    const counts = buildFacilityAnnouncementCounts(() => randomCounts.shift()!);

    assert.deepEqual(counts, { news: 1, advisory: 20, event: 7 });
    assert.equal(
        Object.values(counts).every((count) => count >= 1 && count <= 20),
        true,
    );
});
