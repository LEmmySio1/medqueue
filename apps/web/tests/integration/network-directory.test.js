import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const cards = readFileSync(new URL('../../src/shared/components/NetworkFacilityCards.tsx', import.meta.url), 'utf8');
const controller = readFileSync(
    new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
    'utf8',
);

test('public and patient network cards use an accessible, debounced facility search', () => {
    expect(cards).toContain('useDebouncedValue(search)');
    expect(cards).toContain('role="search"');
    expect(cards).toContain('id="network-facility-search"');
    expect(cards).toContain('placeholder="Facility name, address, or specialization"');
    expect(cards).toContain("query.set('search', debouncedSearch.trim())");
    expect(cards).toContain('Clear search');
});

test('network search matches active facility names, addresses, and specializations', () => {
    const networkFacilities = controller.slice(
        controller.indexOf('static async networkFacilities'),
        controller.indexOf('static async searchOperational'),
    );

    expect(networkFacilities).toContain('const searchPattern');
    expect(networkFacilities).toContain('f.name ilike ${searchPattern}');
    expect(networkFacilities).toContain('f.address ilike ${searchPattern}');
    expect(networkFacilities).toContain('s.name ilike ${searchPattern}');
    expect(networkFacilities).toContain('count(distinct f.id)::int as total');
});
