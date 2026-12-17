import { assert, test } from 'vitest';
import { appointmentOutcomeInput } from '../../src/app/services/AppointmentOutcome.ts';

test('appointment outcomes trim required clinical fields', () => {
    assert.deepEqual(appointmentOutcomeInput({ diagnosis: '  Influenza  ', prescription: '  Rest and fluids  ' }), {
        diagnosis: 'Influenza',
        prescription: 'Rest and fluids',
    });
});

test('appointment outcomes reject missing, blank, and oversized clinical fields', () => {
    assert.equal(appointmentOutcomeInput({ diagnosis: '', prescription: 'Medication' }), undefined);
    assert.equal(appointmentOutcomeInput({ diagnosis: 'Diagnosis', prescription: ' ' }), undefined);
    assert.equal(appointmentOutcomeInput({ diagnosis: 'Diagnosis', prescription: 'x'.repeat(5001) }), undefined);
    assert.equal(appointmentOutcomeInput(null), undefined);
});

test('appointment outcomes accept only non-empty structured clinical documents', () => {
    const document = JSON.stringify({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Influenza', marks: [{ type: 'bold' }] }] }],
    });
    assert.deepEqual(appointmentOutcomeInput({ diagnosis: document, prescription: document }), {
        diagnosis: document,
        prescription: document,
    });
    assert.equal(
        appointmentOutcomeInput({
            diagnosis: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
            prescription: document,
        }),
        undefined,
    );
    assert.equal(
        appointmentOutcomeInput({
            diagnosis: JSON.stringify({ type: 'doc', content: [{ type: 'script', text: 'Unsafe' }] }),
            prescription: document,
        }),
        undefined,
    );
});
