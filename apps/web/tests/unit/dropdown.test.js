import { assert, test } from 'vitest';

// Mirrors the search text used by the shared searchable dropdown.
const filter = (options, query) => {
    const term = query.trim().toLowerCase();
    return options.filter((option) =>
        `${option.label} ${option.description ?? ''} ${option.searchText ?? ''}`.toLowerCase().includes(term),
    );
};

const options = [
    { value: '1', label: 'Dr. Ada Santos', description: 'Cardiology · 9:00 AM', searchText: 'Ada Santos Cardiology' },
    { value: '2', label: 'Dr. Ben Cruz', description: 'Dermatology · 1:00 PM', searchText: 'Ben Cruz Dermatology' },
];

test('dropdown search matches doctor names and specialization context', () => {
    assert.deepEqual(
        filter(options, 'ada').map((option) => option.value),
        ['1'],
    );
    assert.deepEqual(
        filter(options, 'dermatology').map((option) => option.value),
        ['2'],
    );
});

test('dropdown search preserves options for an empty query', () => {
    assert.equal(filter(options, '   ').length, options.length);
});
