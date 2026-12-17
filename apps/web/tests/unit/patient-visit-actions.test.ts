import { expect, test } from 'vitest';
import { appointmentCalendar } from '../../src/utils/appointmentCalendar';
import { patientProposalAction } from '../../src/utils/patientVisitActions';

test('patient proposal labels follow the decision and referral state', () => {
    const pending = {
        status: 'pending',
        patient_accepted_at: null,
        doctor_accepted_at: null,
        hasPendingReferral: false,
    };
    expect(patientProposalAction(pending)).toBe('Your response is needed');
    expect(patientProposalAction({ ...pending, patient_accepted_at: 'accepted' })).toBe('Waiting for doctor');
    expect(patientProposalAction({ ...pending, hasPendingReferral: true })).toBe('Resolve the pending referral first');
    expect(patientProposalAction({ ...pending, status: 'accepted' })).toBeNull();
});

test('calendar download uses Philippine time and a generic appointment title', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    const content = appointmentCalendar('2026-11-11', '07:30:00', 45, 'fixture', now);
    expect(content).toContain('DTSTART:20261110T233000Z\r\nDTEND:20261111T001500Z');
    expect(content).toContain('SUMMARY:Appointment');
    expect(content).not.toMatch(/DESCRIPTION|LOCATION|ATTENDEE/);
    expect(appointmentCalendar('2026-02-30', '07:30', 45, 'fixture', now)).toBeNull();
    expect(appointmentCalendar('2026-11-11', '24:00', 45, 'fixture', now)).toBeNull();
});
