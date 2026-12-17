import { describe, expect, it } from 'vitest';
import { validateVitals } from '../../src/utils/vitalsValidation';

describe('web validateVitals', () => {
    it('accepts blank and ordinary values', () => {
        expect(validateVitals({})).toEqual({});
        expect(validateVitals({ heartRate: '72', bloodOxygenLevel: '98', temperature: '36.8', weight: '60' })).toEqual(
            {},
        );
    });

    it.each([
        ['heartRate', '-5'],
        ['heartRate', '0'],
        ['heartRate', '72.5'],
        ['heartRate', '40000'],
        ['bloodOxygenLevel', '101'],
        ['temperature', '-1'],
        ['temperature', 'abc'],
        ['weight', '0'],
    ])('rejects %s=%s', (field, value) => {
        expect(Object.keys(validateVitals({ [field]: value }))).toEqual([field]);
    });
});
