import { describe, expect, it } from 'vitest';
import { VITALS_LIMITS, validateVitals } from '../../src/app/services/VitalsValidation';

const valid = { heartRate: 72, bloodOxygenLevel: 98, temperature: 36.8, weight: 60.5 };

describe('validateVitals', () => {
    it('accepts ordinary values and returns numbers', () => {
        expect(validateVitals(valid)).toEqual(valid);
    });

    it('treats blank, null and missing values as null', () => {
        expect(validateVitals({ heartRate: '', bloodOxygenLevel: null, temperature: '  ' })).toEqual({
            heartRate: null,
            bloodOxygenLevel: null,
            temperature: null,
            weight: null,
        });
    });

    it('accepts numeric strings', () => {
        expect(validateVitals({ ...valid, heartRate: '80' })?.heartRate).toBe(80);
    });

    it('accepts values exactly on the limits', () => {
        expect(
            validateVitals({
                heartRate: VITALS_LIMITS.heartRate.min,
                bloodOxygenLevel: 100,
                temperature: 45,
                weight: 700,
            }),
        ).not.toBeUndefined();
    });

    it.each([
        ['negative heart rate', { heartRate: -5 }],
        ['zero heart rate', { heartRate: 0 }],
        ['heart rate over smallint', { heartRate: 40000 }],
        ['fractional heart rate', { heartRate: 72.5 }],
        ['oxygen above 100', { bloodOxygenLevel: 101 }],
        ['negative oxygen', { bloodOxygenLevel: -1 }],
        ['temperature too low', { temperature: 5 }],
        ['temperature too high', { temperature: 90 }],
        ['zero weight', { weight: 0 }],
        ['huge weight', { weight: 1e9 }],
        ['NaN string', { heartRate: 'abc' }],
        ['Infinity', { weight: Infinity }],
        ['object value', { temperature: {} }],
        ['boolean value', { heartRate: true }],
    ])('rejects %s', (_name, patch) => {
        expect(validateVitals({ ...valid, ...patch })).toBeUndefined();
    });
});
