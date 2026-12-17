import { describe, expect, it } from 'vitest';
import { notificationDestination } from '../../src/utils/notificationDestination';

const note = (type: string, resourceType = 'appointment', resourceId = '12', facilityId: number | null = 3) => ({
    type,
    resourceType,
    resourceId,
    facilityId,
});

describe('notificationDestination', () => {
    it.each([
        ['file.shared', '/patient/files'],
        ['appointment.completed', '/patient/outcomes'],
        ['appointment.outcome-ready', '/patient/outcomes'],
        ['appointment.cancelled', '/patient/appointments'],
        ['appointment.updated', '/patient/appointments'],
        ['appointment.confirmed', '/patient/appointments'],
        ['appointment.delayed', '/patient/appointments'],
    ])('sends a patient %s notice to %s', (type, expected) => {
        expect(notificationDestination(note(type), 'patient', false)).toBe(expected);
    });

    it('sends facility staff appointment notices to the visit with the facility context', () => {
        expect(notificationDestination(note('appointment.cancelled'), 'staff', true)).toBe(
            '/appointments/12?facilityId=3',
        );
    });

    it('sends facility file notices to the files tool', () => {
        expect(notificationDestination(note('file.shared', 'file', '9'), 'nurse', true)).toBe(
            '/tools/files?facilityId=3',
        );
    });

    it('never builds a facility route without a facility id or for root', () => {
        expect(
            notificationDestination(note('appointment.cancelled', 'appointment', '12', null), 'staff', true),
        ).toBeUndefined();
        expect(notificationDestination(note('appointment.cancelled'), 'root', true)).toBeUndefined();
    });

    it('rejects non-numeric appointment ids', () => {
        expect(
            notificationDestination(note('appointment.cancelled', 'appointment', '../x'), 'staff', true),
        ).toBeUndefined();
    });

    it('keeps relocation and referral destinations', () => {
        expect(notificationDestination(note('appointment.relocation'), 'patient', false)).toBe(
            '/patient/appointment-changes?appointmentId=12',
        );
        expect(notificationDestination(note('referral.created', 'referral', '4'), 'patient', false)).toBe(
            '/patient/referrals',
        );
        expect(notificationDestination(note('referral.created', 'referral', '4'), 'doctor', true)).toBe(
            '/referrals?facilityId=3',
        );
    });
});
