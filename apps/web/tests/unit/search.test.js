import { assert, test } from 'vitest';

const filterSuggestions = (items, query, minimumLength = 3, limit = 8) => {
    const normalized = query.trim().toLowerCase();
    if (normalized.length < minimumLength) return [];
    return items.filter((item) => `${item.title} ${item.detail}`.toLowerCase().includes(normalized)).slice(0, limit);
};

test('requires three characters before returning suggestions', () => {
    assert.deepEqual(
        filterSuggestions([{ title: 'Demo Facility', detail: 'Main Street', type: 'Facility' }], 'de'),
        [],
    );
});

test('matches title and detail and limits results', () => {
    const items = Array.from({ length: 10 }, (_, index) => ({
        title: `Doctor ${index}`,
        detail: 'Central Facility',
        type: 'Doctor',
    }));
    assert.equal(filterSuggestions(items, 'central').length, 8);
});
