import { assert, test } from 'vitest';
import { appointmentStatuses, clinicalIntakeFixtureIsToday } from '../../src/database/seeds/AppointmentSeed.ts';

test('appointment seed includes every workflow state', () => {
    assert.deepEqual(appointmentStatuses, ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled']);
});

test('clinical-intake fixtures include ongoing visits and completed first visits today', () => {
    assert.equal(clinicalIntakeFixtureIsToday('ongoing', false), true);
    assert.equal(clinicalIntakeFixtureIsToday('completed', true), true);
    assert.equal(clinicalIntakeFixtureIsToday('completed', false), false);
    assert.equal(clinicalIntakeFixtureIsToday('confirmed', true), false);
});
