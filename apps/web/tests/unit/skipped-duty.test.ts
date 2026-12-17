import { describe, expect, it } from 'vitest';
import { describeSkippedDuty, skippedDutySummary } from '../../src/utils/skippedDuty';
import { vi } from 'vitest';
vi.mock('../../src/config/env.ts', () => ({ env: { timeZone: 'Asia/Manila' } }));
import { previousAllergiesLabel } from '../../src/utils/previousAllergies';
import { notificationDestination } from '../../src/utils/notificationDestination';

describe('skipped weekly duty message (DB-12)', () => {
    it('explains the date, hours and reason for a retained closed session', () => {
        const line = describeSkippedDuty({
            date: '2099-01-05',
            timeIn: '09:00',
            timeOut: '12:00',
            reason: 'retained-closed-session',
            conflictTimeIn: '10:00',
            conflictTimeOut: '11:00',
        });
        expect(line).toContain('2099-01-05');
        expect(line).toContain('9:00 AM');
        expect(line).toContain('earlier closed session that still has booked visits');
        expect(line).toContain('10:00 AM');
    });

    it('names the reason for another facility and falls back for an unknown one', () => {
        expect(
            describeSkippedDuty({
                date: '2099-01-05',
                timeIn: '09:00',
                timeOut: '12:00',
                reason: 'other-facility-session',
            }),
        ).toContain('duty at another facility');
        expect(
            describeSkippedDuty({ date: '2099-01-05', timeIn: '09:00', timeOut: '12:00', reason: 'x' as never }),
        ).toContain('an existing session');
    });

    it('summarises nothing when no dates were skipped', () => {
        expect(skippedDutySummary(undefined)).toEqual({ lines: [], more: 0, total: 0 });
        expect(skippedDutySummary({ skippedDates: [] })).toEqual({ lines: [], more: 0, total: 0 });
    });

    it('counts dates the server did not list', () => {
        const item = { date: '2099-01-05', timeIn: '09:00', timeOut: '12:00', reason: 'existing-session' as const };
        const summary = skippedDutySummary({ skippedDates: [item, item], skippedTotal: 5 });
        expect(summary.lines).toHaveLength(2);
        expect(summary.more).toBe(3);
        expect(summary.total).toBe(5);
    });
});

describe('previous allergies label', () => {
    it('shows a Manila calendar date and never the allergy text', () => {
        expect(previousAllergiesLabel({ recordedAt: '2026-09-22T17:00:00Z' })).toBe(
            'Previously recorded on 2026-09-23',
        );
    });
    it('falls back when the date is missing', () => {
        expect(previousAllergiesLabel({ recordedAt: '' })).toBe('Previously recorded on an earlier visit');
    });
});

describe('relocation-closed notices', () => {
    it('open the patient appointments page', () => {
        expect(
            notificationDestination(
                { type: 'appointment.relocation-closed', resourceType: 'appointment', resourceId: '4' },
                'patient',
                false,
            ),
        ).toBe('/patient/appointments');
    });
});
