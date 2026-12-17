/** Bounds mirror the API (VitalsValidation.ts), which is the authority. Clinical limits remain a clinical decision. */
const HEART_RATE_MAX = 300;

type VitalsInput = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim());

/** Returns field-name keyed messages for impossible vitals; an empty object means valid. @example validateVitals({ heartRate: '-5' }) */
export function validateVitals(values: VitalsInput): Record<string, string> {
    const errors: Record<string, string> = {};
    const integer = (name: string, label: string, max: number, min = 1) => {
        const raw = text(values[name]);
        if (!raw) return;
        const value = Number(raw);
        if (!/^\d+$/.test(raw) || value < min || value > max) {
            errors[name] = `${label} must be a whole number from ${min} to ${max}.`;
        }
    };
    const decimal = (name: string, label: string, min: number, max: number) => {
        const raw = text(values[name]);
        if (!raw) return;
        const value = Number(raw);
        if (!Number.isFinite(value) || value < min || value > max) {
            errors[name] = `${label} must be a number from ${min} to ${max}.`;
        }
    };
    integer('heartRate', 'Heart rate', HEART_RATE_MAX);
    integer('bloodOxygenLevel', 'Oxygen saturation', 100, 0);
    decimal('temperature', 'Temperature (°C)', 20, 45);
    decimal('weight', 'Weight (kg)', 0.1, 700);
    return errors;
}
