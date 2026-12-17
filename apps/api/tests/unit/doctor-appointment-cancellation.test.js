import { assert, test } from 'vitest';
import { doctorCancellationReason } from '../../src/app/services/DoctorAppointmentCancellation.ts';

test('confirmed doctor appointment cancellation requires a trimmed bounded reason', () => {
    assert.equal(doctorCancellationReason('  Clinic closure  '), 'Clinic closure');
    assert.equal(doctorCancellationReason(' '.repeat(4)), null);
    assert.equal(doctorCancellationReason(42), null);
    assert.equal(doctorCancellationReason('a'.repeat(500)), 'a'.repeat(500));
    assert.equal(doctorCancellationReason('a'.repeat(501)), null);
});
