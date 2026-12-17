import { describe, expect, test } from 'vitest';
import { pageTitleFor } from '../../src/routes/pagePresentation.ts';

describe('pageTitleFor', () => {
    test.each([
        ['/about', false, 'About MedQueue Flow | MedQueue Flow'],
        ['/contact', false, 'Contact Us | MedQueue Flow'],
        ['/root/tools/visuals', false, 'Visuals | MedQueue Flow'],
        ['/root/staffs', false, 'Staff | MedQueue Flow'],
        ['/root/clinicians', false, 'Clinicians | MedQueue Flow'],
        ['/admin/clinicians', false, 'Clinicians | MedQueue Flow'],
        ['/root/nurses/42', false, 'Nurse Profile | MedQueue Flow'],
        ['/root/appointments/42', false, 'Appointment Record | MedQueue Flow'],
        ['/appointments/42', true, 'Appointment Details | MedQueue Flow'],
        ['/admin/nurses/42', false, 'Nurse Profile | MedQueue Flow'],
        ['/admin/appointments/42', false, 'Appointment Details | MedQueue Flow'],
        ['/patient/appointments/MQ-123', false, 'Appointment Record | MedQueue Flow'],
        ['/patient/outcomes/MQ-123', false, 'Care Outcome | MedQueue Flow'],
    ])('uses the correct title for %s', (pathname, isAdminBasename, expected) => {
        expect(pageTitleFor(pathname, isAdminBasename)).toBe(expected);
    });

    test('uses the not-found title only when no route can render', () => {
        expect(pageTitleFor('/not-a-route')).toBe('Page Not Found | MedQueue Flow');
    });
});
