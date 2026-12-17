import { assert, test } from 'vitest';
import { filterAppointmentSearch } from '../../src/utils/appointmentSearch.ts';

test('daily queue search finds references, patient names, dates, and both clock formats', () => {
    const visits = [
        {
            referenceCode: 'A184B204CF',
            patientName: 'Sample Patient',
            appointmentDate: '2026-11-13',
            appointmentTime: '09:00:00',
        },
        {
            referenceCode: null,
            patientFirstName: 'Other',
            patientLastName: 'Visitor',
            appointmentDate: '2026-11-14',
            appointmentTime: '19:00:00',
        },
        {
            referenceCode: 'C128B400DF',
            patientName: 'Third Patient',
            appointmentDate: '2026-11-14',
            appointmentTime: null,
        },
    ];
    assert.deepEqual(filterAppointmentSearch(visits, ' a184b204cf '), [visits[0]]);
    assert.deepEqual(filterAppointmentSearch(visits, 'B400'), [visits[2]]);
    assert.deepEqual(filterAppointmentSearch(visits, 'other  visitor'), [visits[1]]);
    assert.deepEqual(filterAppointmentSearch(visits, 'sample patient'), [visits[0]]);
    assert.deepEqual(filterAppointmentSearch(visits, '2026-11-14'), visits.slice(1));
    assert.deepEqual(filterAppointmentSearch(visits, '9:00 am'), [visits[0]]);
    assert.deepEqual(filterAppointmentSearch(visits, '09:00'), [visits[0]]);
    assert.deepEqual(filterAppointmentSearch(visits, '19:00'), [visits[1]]);
    assert.deepEqual(filterAppointmentSearch(visits, 'missing'), []);
    assert.deepEqual(filterAppointmentSearch(visits, '   '), visits);
});

test('patient appointments match a facility or doctor without requiring patient identity fields', () => {
    const visits = [
        {
            referenceCode: 'QA12345678',
            facilityName: 'Fixture Care Center',
            doctorFirstName: 'Boab',
            doctorLastName: 'Parker',
            appointmentDate: '2026-11-13',
            appointmentTime: '09:00:00',
        },
        {
            referenceCode: 'QA23456789',
            facilityName: 'Other Clinic',
            doctorFirstName: 'Other',
            doctorLastName: 'Doctor',
            appointmentDate: '2026-11-14',
            appointmentTime: '10:30:00',
        },
    ];
    assert.deepEqual(filterAppointmentSearch(visits, 'care center'), [visits[0]]);
    assert.deepEqual(
        filterAppointmentSearch(
            visits,
            'Boab Parker',
            (visit) => `Dr. ${visit.doctorFirstName} ${visit.doctorLastName}`,
        ),
        [visits[0]],
    );
    assert.deepEqual(filterAppointmentSearch(visits, 'qa1234'), [visits[0]]);
    assert.deepEqual(filterAppointmentSearch(visits, '2026-11-14'), [visits[1]]);
    assert.deepEqual(filterAppointmentSearch(visits, '10:30 AM'), [visits[1]]);
});

test('patient history orders visits by schedule, doctor surname and update in both directions', async () => {
    const { comparePatientVisits } = await import('../../src/utils/appointmentSearch.ts');
    const first = {
        appointmentDate: '2026-01-01',
        appointmentTime: '09:00',
        doctorFirstName: 'A',
        doctorLastName: 'Z',
        updatedAt: null,
    };
    const second = { ...first, appointmentTime: '10:00', doctorLastName: 'A', updatedAt: '2026-01-02' };
    for (const [field, sign] of [
        ['schedule', -1],
        ['doctor', 1],
        ['updated', -1],
    ]) {
        assert.equal(Math.sign(comparePatientVisits(first, second, field + '-asc')), sign);
        assert.equal(Math.sign(comparePatientVisits(first, second, field + '-desc')), -sign);
    }
});
