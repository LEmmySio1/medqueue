import { assert, test } from 'vitest';
import { canSearchCategory } from '../../../api/src/app/services/OperationalSearch.ts';
import {
    categoriesForRole,
    mapOperationalResults,
    operationalSearchEndpoint,
} from '../../src/utils/operationalSearch.ts';

const allowed = {
    doctor: ['appointment', 'patient', 'staff', 'nurse'],
    nurse: ['appointment', 'patient', 'doctor', 'specialization'],
    staff: ['appointment', 'patient', 'doctor', 'specialization', 'nurse'],
    admin: ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff'],
    root: ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff'],
};

test('browser categories and API authorization match every operational role', () => {
    for (const [role, categories] of Object.entries(allowed)) {
        assert.deepEqual(categoriesForRole(role), categories);
        for (const category of ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff', 'facility']) {
            assert.equal(canSearchCategory(role, category), categories.includes(category));
        }
    }
    assert.deepEqual(categoriesForRole('patient'), []);
    assert.equal(canSearchCategory('patient', 'patient'), false);
});

test('operational search always includes its selected facility', () => {
    const endpoint = operationalSearchEndpoint('doctor', 'Ana Cruz', '42');
    assert.equal(endpoint, '/admin/search?type=doctor&q=Ana+Cruz&facilityId=42');
});

test('interactive patient results expose only facility visit summary fields', () => {
    const [result] = mapOperationalResults(
        [
            {
                id: 8,
                firstName: 'Ana',
                lastName: 'Cruz',
                avatarUrl: 'https://images.example.test/ana.jpg',
                appointmentCount: 2,
                lastAppointmentDate: '2026-09-20',
                email: 'private@example.test',
            },
        ],
        'patient',
        'nurse',
    );
    assert.equal(result.title, 'Ana Cruz');
    assert.equal(result.avatarUrl, 'https://images.example.test/ana.jpg');
    assert.equal(
        result.facts.some((fact) => fact.value.includes('private@example.test')),
        false,
    );
});

test('appointment IDs are shown only to root and admin in detail results', () => {
    const row = {
        id: 17,
        referenceCode: 'APPT000017',
        appointmentDate: '2026-09-24',
        patientName: 'Ana Cruz',
        doctorName: 'Maria Santos',
        status: 'pending',
    };
    assert.equal(
        mapOperationalResults([row], 'appointment', 'doctor')[0].facts.some((fact) => fact.label === 'Appointment ID'),
        false,
    );
    assert.equal(
        mapOperationalResults([row], 'appointment', 'admin')[0].facts.some((fact) => fact.label === 'Appointment ID'),
        true,
    );
    assert.equal(
        mapOperationalResults([{ ...row, referenceCode: null }], 'appointment', 'admin')[0].searchText,
        'Ana Cruz',
    );
});

test('appointment results lead with the patient name and keep the reference secondary', () => {
    const [result] = mapOperationalResults(
        [
            {
                id: 17,
                referenceCode: 'APPT000017',
                appointmentDate: '2026-09-24',
                appointmentTime: '09:30:00',
                patientName: 'Ana Cruz',
                doctorName: 'Maria Santos',
                status: 'confirmed',
            },
        ],
        'appointment',
        'admin',
    );
    assert.equal(result.title, 'Ana Cruz');
    assert.equal(result.searchText, 'APPT000017');
    assert.match(result.detail, /APPT000017/);
    assert.equal(result.facts.find((fact) => fact.label === 'Reference Code')?.value, 'APPT000017');
});
