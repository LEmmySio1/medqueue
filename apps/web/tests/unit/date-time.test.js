import { assert, test, vi } from 'vitest';

vi.mock('../../src/config/env.ts', () => ({ env: { timeZone: 'Asia/Manila' } }));
import {
    formatDisplayDate,
    formatDisplayDateTime,
    formatDisplayInstantDate,
    formatDisplayInstantDateTime,
    formatDisplayTime,
} from '../../src/utils/dateTime.ts';

test('calendar dates remain on the same day and reject invalid dates', () => {
    assert.equal(formatDisplayDate('2026-09-23'), '2026-09-23');
    assert.equal(formatDisplayDate('2026-09-23T00:00:00.000Z'), '2026-09-23');
    assert.equal(formatDisplayDate('2026-02-30'), 'Date Unavailable');
    assert.equal(formatDisplayDate(null), 'Date Unavailable');
});

test('times use a readable 12-hour clock with safe fallbacks', () => {
    assert.equal(formatDisplayTime('00:00:00'), '12:00 AM');
    assert.equal(formatDisplayTime('12:00'), '12:00 PM');
    assert.equal(formatDisplayTime('13:30:00'), '1:30 PM');
    assert.equal(formatDisplayTime('25:00'), 'Time Pending');
    assert.equal(formatDisplayTime('09:30:99'), 'Time Pending');
    assert.equal(formatDisplayDateTime('2026-09-23', '13:30:00'), '2026-09-23 · 1:30 PM');
});

test('timestamp dates display in the configured local calendar', () => {
    assert.equal(formatDisplayInstantDate('2026-09-22T17:00:00Z'), '2026-09-23');
    assert.equal(formatDisplayInstantDateTime('2026-09-22T17:00:00Z'), '2026-09-23 · 1:00 AM');
});
