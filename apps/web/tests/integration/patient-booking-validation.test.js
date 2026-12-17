import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const modal = readFileSync(new URL('../../src/pages/patient/PatientBookingModal.tsx', import.meta.url), 'utf8');

test('patient booking identifies the missing selection before sending a request', () => {
    expect(modal).toMatch(/if \(!facility\) \{\s*setNotice\('Choose a facility to continue\.'\);\s*return;/);
    expect(modal).toMatch(/if \(!selectedDoctorId\) \{\s*setNotice\('Choose a doctor to continue\.'\);\s*return;/);
    expect(modal).toMatch(
        /if \(!selectedSlot\) \{\s*setNotice\('Choose an available appointment time to continue\.'\);\s*return;/,
    );
});

test('shared booking preselection messages work for every entry point', () => {
    expect(modal).not.toContain('selected in Find Care');
});
