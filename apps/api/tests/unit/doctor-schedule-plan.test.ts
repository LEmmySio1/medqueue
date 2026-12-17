import { describe, test, expect } from 'vitest';
import { schedulePlan, scheduleDate } from '../../src/app/services/DoctorSchedulePlan.ts';
const base = { scheduledDate: '2026-11-02', timeIn: '00:00', timeOut: '23:59' };
describe('doctor duty schedule plan', () => {
    test('allows the full day including before 7am and after 3pm', () => {
        expect(schedulePlan(base)?.blocks).toEqual([{ timeIn: '00:00', timeOut: '23:59' }]);
    });
    test.each([
        ['15:11', '16:00'],
        ['05:00', '06:00'],
        ['13:30', '16:00'],
    ])('accepts valid unrestricted times %s to %s', (timeIn, timeOut) => {
        expect(schedulePlan({ ...base, timeIn, timeOut })).toBeDefined();
    });
    test.each([
        ['09:00', '09:00'],
        ['12:00', '09:00'],
        ['25:00', '26:00'],
        ['9:00', '12:00'],
        ['09:00x', '12:00'],
    ])('rejects invalid ranges %s to %s', (timeIn, timeOut) => {
        expect(schedulePlan({ ...base, timeIn, timeOut })).toBeUndefined();
    });
    test('records duty-only hours without reservable capacity', () => {
        expect(schedulePlan({ ...base, bookingMode: 'duty' })?.blocks).toEqual([
            { timeIn: '00:00', timeOut: '23:59', maxSlot: 0 },
        ]);
    });
    test('supports multiple weekdays and split shifts', () => {
        expect(
            schedulePlan({
                ...base,
                weekly: true,
                weekdays: [1, 3, 5],
                blocks: [
                    { timeIn: '13:30', timeOut: '16:00' },
                    { timeIn: '09:00', timeOut: '12:00' },
                ],
            })?.blocks[0].timeIn,
        ).toBe('09:00');
    });
    test.each([[], [7], [1, 1], ['1']])('rejects invalid duty weekdays %j', (weekdays) => {
        expect(
            schedulePlan({ ...base, weekly: true, weekdays, blocks: [{ timeIn: '09:00', timeOut: '12:00' }] }),
        ).toBeUndefined();
    });
    test('rejects overlapping blocks but permits adjacent blocks', () => {
        const plan = {
            ...base,
            weekly: true,
            weekdays: [1],
            blocks: [
                { timeIn: '09:00', timeOut: '12:00' },
                { timeIn: '11:00', timeOut: '14:00' },
            ],
        };
        expect(schedulePlan(plan)).toBeUndefined();
        plan.blocks[1].timeIn = '12:00';
        expect(schedulePlan(plan)).toBeDefined();
    });
    test('rejects invalid calendar dates and nonboolean recurrence', () => {
        expect(scheduleDate('2026-02-30')).toBeUndefined();
        expect(schedulePlan({ ...base, weekly: 'true' })).toBeUndefined();
    });
});

test('single-date schedules accept multiple ordered sessions and reject overlaps', () => {
    const body = {
        scheduledDate: '2026-11-02',
        weekly: false,
        blocks: [
            { timeIn: '13:30', timeOut: '16:00' },
            { timeIn: '09:00', timeOut: '12:00' },
        ],
    };
    expect(schedulePlan(body)).toMatchObject({
        weekly: false,
        blocks: [
            { timeIn: '09:00', timeOut: '12:00' },
            { timeIn: '13:30', timeOut: '16:00' },
        ],
    });
    body.blocks[0].timeIn = '11:00';
    expect(schedulePlan(body)).toBeUndefined();
    expect(schedulePlan({ ...body, blocks: [] })).toBeUndefined();
});
