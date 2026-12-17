import { assert, test } from 'vitest';
import {
    doctorAppointmentAction,
    filterAppointmentSearch,
    filterFacilityDoctorAppointmentCards,
    filterDoctorAppointmentCards,
    formatDoctorAppointmentDate,
    formatDoctorAppointmentTime,
    orderDoctorAppointmentCards,
} from '../../src/utils/doctorAppointments.ts';

test('doctor appointment times are readable in the daily list', () => {
    assert.equal(formatDoctorAppointmentTime('09:30:00'), '9:30 AM');
    assert.equal(formatDoctorAppointmentTime('13:05:00'), '1:05 PM');
});

test('missing or malformed schedule times do not appear as invalid dates', () => {
    assert.equal(formatDoctorAppointmentTime(null), 'Time Pending');
    assert.equal(formatDoctorAppointmentTime('25:90'), 'Time Pending');
});

test('scheduled dates remain on their calendar day and reject invalid dates', () => {
    assert.equal(formatDoctorAppointmentDate('2026-09-23'), '2026-09-23');
    assert.equal(formatDoctorAppointmentDate('2026-02-30'), 'Date Pending');
});

test('only one doctor visit may be queued while another is ongoing', () => {
    assert.equal(doctorAppointmentAction('confirmed', false), 'queue-in');
    assert.equal(doctorAppointmentAction('confirmed', true), null);
    assert.equal(doctorAppointmentAction('ongoing', true, false), null);
    assert.equal(doctorAppointmentAction('ongoing', true, true), 'complete');
    assert.equal(doctorAppointmentAction('pending', false), null);
    assert.equal(doctorAppointmentAction('completed', false), null);
    assert.equal(doctorAppointmentAction('cancelled', false), null);
});

test('daily cards order ongoing, confirmed, pending, completed, then cancelled without disturbing time order', () => {
    const input = [
        { id: 1, status: 'completed' },
        { id: 2, status: 'confirmed' },
        { id: 3, status: 'cancelled' },
        { id: 4, status: 'ongoing' },
        { id: 5, status: 'confirmed' },
        { id: 6, status: 'pending' },
    ];
    assert.deepEqual(
        orderDoctorAppointmentCards(input).map(({ id }) => id),
        [4, 2, 5, 6, 1, 3],
    );
    assert.deepEqual(
        input.map(({ id }) => id),
        [1, 2, 3, 4, 5, 6],
    );
    assert.deepEqual(
        filterDoctorAppointmentCards(input, 'completed').map(({ id }) => id),
        [1],
    );
});

test('daily facility cards apply doctor and status filters together', () => {
    const cards = [
        { id: 1, status: 'ongoing', doctorId: 10 },
        { id: 2, status: 'confirmed', doctorId: 10 },
        { id: 3, status: 'confirmed', doctorId: 20 },
    ];

    assert.deepEqual(
        filterFacilityDoctorAppointmentCards(cards, 'confirmed', '10').map(({ id }) => id),
        [2],
    );
    assert.deepEqual(
        filterFacilityDoctorAppointmentCards(cards, 'all', '20').map(({ id }) => id),
        [3],
    );
});
