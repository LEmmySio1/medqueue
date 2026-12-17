import { assert, test } from 'vitest';
import { appointmentComplaint } from '../../src/app/services/AppointmentComplaint.ts';

test('appointment complaints are optional and trimmed', () => {
    assert.equal(appointmentComplaint(undefined), null);
    assert.equal(appointmentComplaint('   headache for two days   '), 'headache for two days');
    assert.equal(appointmentComplaint('   '), null);
});

test('appointment complaints reject non-text and values over the limit', () => {
    assert.equal(appointmentComplaint({ concern: 'headache' }), undefined);
    assert.equal(appointmentComplaint('x'.repeat(2001)), undefined);
});
