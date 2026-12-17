import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

const provider = readFileSync(new URL('../../src/realtime/RealtimeProvider.tsx', import.meta.url), 'utf8');

test('realtime invalidations preserve the current portal page after a modal mutation', () => {
    assert.equal(/window\.location\.reload\(\)/.test(provider), false);
    assert.match(
        provider,
        /new CustomEvent\(isEditing\(\) \? 'medqueue-realtime-stale' : 'medqueue-realtime-invalidated'\)/,
    );
});
