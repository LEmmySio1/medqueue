import { describe, expect, it } from 'vitest';
import { auditMetadata } from '../../src/app/services/OperationalMonitoring.ts';

describe('auditMetadata', () => {
    it('keeps route identifiers and safe submitted fields', () => {
        expect(auditMetadata({ status: 'confirmed', facilityId: 7 }, { appointmentId: '42' })).toEqual({
            appointmentId: '42',
            status: 'confirmed',
            facilityId: 7,
        });
    });

    it('excludes sensitive and unapproved fields', () => {
        expect(
            auditMetadata({
                password: 'not-recorded',
                notes: 'not-recorded',
                patientName: 'not-recorded',
                reason: 'private clinical reason',
                subject: 'private referral subject',
                status: 'queued',
            }),
        ).toEqual({ status: 'queued' });
    });

    it('keeps approved query filters without retaining search terms', () => {
        expect(auditMetadata(undefined, {}, { facilityId: '7', from: '2026-10-01', search: 'patient name' })).toEqual({
            facilityId: '7',
            from: '2026-10-01',
        });
    });
});
