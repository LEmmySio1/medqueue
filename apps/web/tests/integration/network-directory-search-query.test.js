import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const cards = readFileSync(new URL('../../src/shared/components/NetworkFacilityCards.tsx', import.meta.url), 'utf8');

test('network directory restores searched keywords from and persists them to the URL', () => {
    expect(cards).toContain('useSearchParams()');
    expect(cards).toContain("useState(() => searchParams.get('search') ?? '')");
    expect(cards).toContain("nextSearchParams.set('search', keyword)");
    expect(cards).toContain("nextSearchParams.delete('search')");
    expect(cards).toContain('setSearchParams(nextSearchParams, { replace: true })');
});
