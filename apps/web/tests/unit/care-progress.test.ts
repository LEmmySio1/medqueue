import { describe, expect, it } from 'vitest';
import { intakeProgress, referralNextStep } from '../../src/utils/careProgress';

describe('care progress', () => {
    it('never infers arrival from confirmation or recorded vitals', () => {
        expect(intakeProgress({ status: 'confirmed', hasRecordedVitals: true })).toBe('Arrival not recorded');
        expect(intakeProgress({ status: 'confirmed', arrivedAt: '2026-11-22T01:00:00Z' })).toBe('Awaiting intake');
        expect(
            intakeProgress({ status: 'confirmed', arrivedAt: '2026-11-22T01:00:00Z', hasRecordedVitals: true }),
        ).toBe('Ready for doctor');
        expect(intakeProgress({ status: 'completed' })).toBe('completed');
    });
    it('distinguishes approval, handoff and destination booking', () => {
        const referral = {
            status: 'pending',
            patient_accepted_at: null,
            doctor_accepted_at: null,
            facility_id: 1,
            destination_facility_id: 2,
            destination_appointment_id: null,
        };
        expect(referralNextStep(referral)).toContain('doctor and patient');
        expect(referralNextStep({ ...referral, doctor_accepted_at: 'recorded' })).toContain('patient approval');
        expect(referralNextStep({ ...referral, patient_accepted_at: 'recorded' })).toContain('doctor approval');
        expect(referralNextStep({ ...referral, status: 'accepted' })).toContain('needs to book');
        expect(referralNextStep({ ...referral, status: 'accepted', destination_appointment_id: '7' })).toContain(
            'Check its current status',
        );
        expect(referralNextStep({ ...referral, status: 'accepted', destination_facility_id: 1 })).toContain(
            'Original appointment retained',
        );
        expect(referralNextStep({ ...referral, status: 'cancelled' })).toContain('No further action');
    });
});
