import { test, expect } from 'vitest';
import {
    calculateAppointmentSlots,
    appointmentBookingWindow,
} from '../../../../packages/utils/src/helpers/appointmentSlots.ts';
import { schedulePlan } from '../../src/app/services/DoctorSchedulePlan.ts';
test('three hours become six distinct thirty-minute patient appointments', () => {
    expect(calculateAppointmentSlots('09:00', '12:00', 'duration', 30)).toEqual({
        minutes: 30,
        capacity: 6,
        unusedMinutes: 0,
        starts: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'],
    });
});
test('capacity and duration calculations retain whole-minute leftovers', () => {
    expect(calculateAppointmentSlots('09:00', '10:40', 'capacity', 3)).toMatchObject({
        minutes: 33,
        capacity: 3,
        unusedMinutes: 1,
    });
    expect(calculateAppointmentSlots('09:00', '10:40', 'duration', 30)).toMatchObject({
        minutes: 30,
        capacity: 3,
        unusedMinutes: 10,
    });
});
test.each([0, -1, 0.5, Infinity, NaN])('rejects invalid calculation value %s', (value) => {
    expect(calculateAppointmentSlots('09:00', '12:00', 'duration', value)).toBeUndefined();
});
test('rejects overnight, reversed clocks and sub-minute patient capacity', () => {
    expect(calculateAppointmentSlots('23:00', '01:00', 'duration', 30)).toBeUndefined();
    expect(calculateAppointmentSlots('09:00', '09:01', 'capacity', 2)).toBeUndefined();
    expect(calculateAppointmentSlots('09:00', '09:10', 'duration', 30)).toBeUndefined();
});
test('each block derives its own capacity and planned duration', () => {
    expect(
        schedulePlan({
            scheduledDate: '2099-01-01',
            bookingMode: 'duration',
            blocks: [
                { timeIn: '09:00', timeOut: '12:00', value: 30 },
                { timeIn: '13:30', timeOut: '16:00', value: 15 },
            ],
        }),
    ).toMatchObject({
        blocks: [
            { maxSlot: 6, appointmentMinutes: 30 },
            { maxSlot: 10, appointmentMinutes: 15 },
        ],
    });
});

test('booking dates follow the Philippine calendar with a bounded rolling year', () => {
    const window = appointmentBookingWindow(new Date('2026-11-01T17:00:00Z'));
    expect(window.from).toBe('2026-11-02');
    expect((Date.parse(window.to) - Date.parse(window.from)) / 86400000).toBe(366);
});
