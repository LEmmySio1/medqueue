/**
 * Defines the patient Profile Values type.
 * @example
 * const value: PatientProfileValues = undefined as PatientProfileValues;
 */
export type PatientProfileValues = {
    /**
     * Represents first Name.
     * @type {string}
     * @example
     * firstName: undefined
     */

    firstName: string;

    /**
     * Represents middle Name.
     * @type {string}
     * @example
     * middleName: undefined
     */

    middleName: string;

    /**
     * Represents last Name.
     * @type {string}
     * @example
     * lastName: undefined
     */

    lastName: string;

    /**
     * Represents date Of Birth.
     * @type {string}
     * @example
     * dateOfBirth: undefined
     */

    dateOfBirth: string;

    /**
     * Represents gender.
     * @type {string}
     * @example
     * gender: undefined
     */

    gender: string;

    /**
     * Represents nationality.
     * @type {string}
     * @example
     * nationality: undefined
     */

    nationality: string;

    /**
     * Represents country.
     * @type {string}
     * @example
     * country: undefined
     */

    country: string;

    /**
     * Represents religion.
     * @type {string}
     * @example
     * religion: undefined
     */

    religion: string;

    /**
     * Represents address.
     * @type {string}
     * @example
     * address: undefined
     */

    address: string;

    /**
     * Represents city Municipality.
     * @type {string}
     * @example
     * city: undefined
     */

    cityMunicipality: string;

    /**
     * Represents province.
     * @type {string}
     * @example
     * province: undefined
     */

    province: string;

    /**
     * Represents mobile Number.
     * @type {string}
     * @example
     * mobileNumber: undefined
     */

    mobileNumber: string;
};

/**
 * Provides the blank, controlled-field state for a patient profile form.
 *
 * @example
 * const values = { ...emptyPatientProfile };
 */
export const emptyPatientProfile: PatientProfileValues = {
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    nationality: '',
    country: '',
    religion: '',
    address: '',
    cityMunicipality: '',
    province: '',
    mobileNumber: '',
};

/** Validates editable patient identity/contact fields before submission. @example validatePatientProfile(values) */
export function validatePatientProfile(values: PatientProfileValues): Record<string, string> {
    /**
     * Stores errors for the current module operation.
     * @type {Record<string, string>}
     * @example
     * const errors = value;
     */

    const errors: Record<string, string> = {};

    /**
     * Stores [name, value] for the current module operation.
     * @type {[string, string]}
     * @example
     * const [name, value] = value;
     */

    for (const [name, value] of Object.entries(values)) {
        /**
         * Stores text for the current module operation.
         * @type {string}
         * @example
         * const text = value;
         */

        const text = value.trim();
        if (['firstName', 'lastName', 'dateOfBirth', 'country'].includes(name) && !text) {
            errors[name] = 'This field is required.';
        } else if (text.length > (name === 'mobileNumber' ? 14 : 255)) {
            errors[name] = 'This value is too long.';
        }
    }
    if (values.dateOfBirth) {
        /**
         * Stores date for the current module operation.
         * @type {string}
         * @example
         * const date = value;
         */

        const date = values.dateOfBirth;

        /**
         * Stores parsed for the current module operation.
         * @type {Date}
         * @example
         * const parsed = value;
         */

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
    if (values.mobileNumber && !/^\+?\d{7,13}$/.test(values.mobileNumber.trim())) {
        errors.mobileNumber = 'Enter 7 to 13 digits, with an optional leading +.';
    }
    if (values.gender && !['male', 'female', 'not-specified'].includes(values.gender)) {
        errors.gender = 'Select a valid gender option.';
    }
    return errors;
}
