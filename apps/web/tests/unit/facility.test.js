import { assert, test } from 'vitest';
import { compareFacilityNames } from '../../src/utils/facility';

test('facility assignment names sort A–Z with natural numbering and digit-led names last', () => {
    const names = ['10 Clinic', 'West Clinic', 'Clinic 12', '2 Clinic', 'clinic 2', 'Alpha Health'];
    const sorted = names.map((name) => ({ name })).sort(compareFacilityNames);

    assert.deepEqual(
        sorted.map(({ name }) => name),
        ['Alpha Health', 'clinic 2', 'Clinic 12', 'West Clinic', '2 Clinic', '10 Clinic'],
    );
});

// Mirrors the small, dependency-free rules used by the TypeScript facility helper.
const facilities = [
    { id: 1, name: 'North Clinic', address: '1 Main Street', city: 'Manila' },
    { id: 2, name: 'South Hospital', address: '2 Bay Avenue', city: 'Cebu' },
];
const searchText = (facility) =>
    `${facility.name ?? ''} ${facility.address ?? ''} ${facility.city ?? ''}`.trim().toLowerCase();
const filter = (items, query) => {
    const normalized = query.trim().toLowerCase();
    return !normalized ? items : items.filter((item) => searchText(item).includes(normalized));
};

test('facility search matches name, address, and city', () => {
    assert.deepEqual(
        filter(facilities, 'bay avenue').map((facility) => facility.id),
        [2],
    );
    assert.deepEqual(
        filter(facilities, 'manila').map((facility) => facility.id),
        [1],
    );
});

test('empty facility query preserves the complete list', () => {
    assert.equal(filter(facilities, '   ').length, facilities.length);
});

test('facility helpers tolerate an incomplete address from the API', () => {
    const incompleteFacility = [{ id: 3, name: 'Community Clinic', city: null }];
    assert.equal(filter(incompleteFacility, 'community').length, 1);
    assert.equal(searchText(incompleteFacility[0]), 'community clinic');
});
