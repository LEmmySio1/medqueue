import { formatDisplayTime } from './dateTime.ts';

/**
 * Defines the care Search Scope type.
 * @example
 * const value: CareSearchScope = undefined as CareSearchScope;
 */

export type CareSearchScope = 'doctor' | 'specialization' | 'facility';

/**
 * Defines the care Search Audience type.
 * @example
 * const value: CareSearchAudience = undefined as CareSearchAudience;
 */

export type CareSearchAudience = 'patient' | 'public';

/**
 * Defines the care Search Result type.
 * @example
 * const value: CareSearchResult = undefined as CareSearchResult;
 */

export type CareSearchResult = {
    /** Stable directory identifier used only for the authenticated booking handoff. */
    id?: number;

    /** Assigned facility identifier for a doctor or specialization result. */
    facilityId?: number;

    /**
     * Represents type.
     * @type {"Doctor" | "Facility"}
     * @example
     * type: undefined
     */

    type: 'Doctor' | 'Facility';

    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents detail.
     * @type {string}
     * @example
     * detail: undefined
     */

    detail: string;

    /**
     * Represents facts.
     * @type {{ label: string; value: string; }[]}
     * @example
     * facts: undefined
     */

    facts: Array<{
        /**
         * Represents label.
         * @type {string}
         * @example
         * label: undefined
         */
        label: string;
        /**
         * Represents value.
         * @type {string}
         * @example
         * value: undefined
         */
        value: string;
    }>;
};

/** Builds the appropriate privacy-safe care directory route. @example careSearchEndpoint('public', 'cardio', 'doctor') */
export function careSearchEndpoint(audience: CareSearchAudience, term: string, kind: CareSearchScope): string {
    /**
     * Stores path for the current module operation.
     * @type {"/public/directory/search" | "/directory/search"}
     * @example
     * const path = value;
     */

    const path = audience === 'public' ? '/public/directory/search' : '/directory/search';
    const type = kind === 'facility' ? 'facility' : 'doctor';
    const specializationOnly = kind === 'specialization' ? '&specializationOnly=true' : '';
    return `${path}?type=${type}&q=${encodeURIComponent(term)}${specializationOnly}`;
}

/** Maps safe public directory fields into a shared doctor or facility result. @example mapCareResults(rows, 'doctor') */
export function mapCareResults(data: Array<Record<string, unknown>>, scope: CareSearchScope): CareSearchResult[] {
    /**
     * Performs the value operation.
     * @param field - unknown, used as input for field.
     * @returns (field: unknown) => string, the result of the operation.
     * @example
     * value()
     */

    const value = (field: unknown) => (typeof field === 'string' ? field.trim() : '');

    /**
     * Performs the fact operation.
     * @param label - string, used as input for label.
     * @param field - unknown, used as input for field.
     * @returns (label: string, field: unknown) => { label: string; value: string; }, the result of the operation.
     * @example
     * fact()
     */

    const fact = (label: string, field: unknown) => ({ label, value: value(field) });
    return data.map((item) => {
        /**
         * Stores facts for the current module operation.
         * @type {{ label: string; value: string; }[]}
         * @example
         * const facts = value;
         */

        const facts =
            scope !== 'facility'
                ? [fact('Specialization', item.specialization), fact('Facilities', item.facilities)]
                : [
                      fact('Facility Type', item.facilityType),
                      fact('Address', item.address),
                      fact('Specializations', item.specializations),
                      fact('Doctors', item.doctors),
                      fact('Mobile Number', item.mobileNumber),
                      fact('Landline Number', item.landlineNumber),
                      fact('Email Address', item.emailAddress),
                      fact('Opening Time', item.openTime ? formatDisplayTime(value(item.openTime)) : null),
                      fact('Closing Time', item.closingTime ? formatDisplayTime(value(item.closingTime)) : null),
                  ];
        const id = typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0 ? item.id : undefined;
        const facilityId =
            typeof item.facilityId === 'number' && Number.isInteger(item.facilityId) && item.facilityId > 0
                ? item.facilityId
                : undefined;
        return {
            ...(id ? { id } : {}),
            ...(facilityId ? { facilityId } : {}),
            type: scope !== 'facility' ? 'Doctor' : 'Facility',
            title: value(scope !== 'facility' ? item.doctorName : item.facilityName) || 'Name unavailable',
            detail: value(scope !== 'facility' ? item.specialization : item.address) || 'Details unavailable',
            facts: facts.filter(({ value: detail }) => detail.length > 0),
        };
    });
}

/** Builds the authenticated booking handoff without putting directory details in browser history. */
export function patientBookingPath(result: CareSearchResult, scope: CareSearchScope): string {
    const params = new URLSearchParams({ book: 'true', source: scope });
    if (result.id) {
        params.set(scope === 'facility' ? 'facilityId' : 'doctorId', String(result.id));
    }
    if (scope !== 'facility' && result.facilityId) {
        params.set('facilityId', String(result.facilityId));
    }
    return `/patient/appointments?${params.toString()}`;
}
