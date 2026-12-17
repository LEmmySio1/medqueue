export const profileFields = [
    'firstName',
    'middleName',
    'lastName',
    'dateOfBirth',
    'gender',
    'nationality',
    'country',
    'religion',
    'address',
    'cityMunicipality',
    'province',
    'mobileNumber',
] as const;

export type PatientProfileInput = Record<(typeof profileFields)[number], string | null>;

/** Validates and normalizes editable person columns for a patient-owned profile update. */
export function validatePatientProfile(
    value: unknown,
): { data: PatientProfileInput; errors?: never } | { data?: never; errors: Record<string, string> } {
    const source =
        value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    const data = {} as PatientProfileInput;
    const errors: Record<string, string> = {};
    for (const field of profileFields) {
        const raw = source[field];
        if (raw !== null && typeof raw !== 'string') {
            errors[field] = 'Enter a valid value.';
            continue;
        }
        const text = typeof raw === 'string' ? raw.trim() : '';
        if (text.length > (field === 'mobileNumber' ? 14 : 255)) {
            errors[field] = 'This value is too long.';
        }
        if (['firstName', 'lastName', 'dateOfBirth', 'country'].includes(field) && !text) {
            errors[field] = 'This field is required.';
        }
        data[field] = text || null;
    }
    if (data.dateOfBirth) {
        const date = data.dateOfBirth;
        const parsed = new Date(`${date}T00:00:00Z`);
        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            Number.isNaN(parsed.getTime()) ||
            parsed.toISOString().slice(0, 10) !== date ||
            date > new Date().toISOString().slice(0, 10)
        ) {
            errors.dateOfBirth = 'Enter a valid date that is not in the future.';
        }
    }
    if (data.gender && !['male', 'female', 'not-specified'].includes(data.gender)) {
        errors.gender = 'Select a valid gender option.';
    }
    if (data.mobileNumber && !/^\+?\d{7,13}$/.test(data.mobileNumber)) {
        errors.mobileNumber = 'Enter 7 to 13 digits, with an optional leading +.';
    }
    return Object.keys(errors).length ? { errors } : { data };
}
