import { formatDisplayDate, formatDisplayTime } from './dateTime.ts';

/**
 * Maps each operational role to the search categories it may access.
 *
 * @example
 * const nurseCategories = operationalSearchCategories.nurse;
 */
export const operationalSearchCategories = {
    doctor: ['appointment', 'patient', 'staff', 'nurse'],
    nurse: ['appointment', 'patient', 'doctor', 'specialization'],
    staff: ['appointment', 'patient', 'doctor', 'specialization', 'nurse'],
    admin: ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff'],
    root: ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff'],
} as const;

/**
 * Defines the operational Search Category type.
 * @example
 * const value: OperationalSearchCategory = undefined as OperationalSearchCategory;
 */

export type OperationalSearchCategory = (typeof operationalSearchCategories)['root'][number];

/**
 * Supplies the visible label and search guidance for each authorized category.
 *
 * @example
 * const label = categoryDetails.patient.label;
 */
export const categoryDetails: Record<
    OperationalSearchCategory,
    {
        /**
         * Represents label.
         * @type {string}
         * @example
         * label: undefined
         */
        label: string;
        /**
         * Represents phrase.
         * @type {string}
         * @example
         * phrase: undefined
         */
        phrase: string;
    }
> = {
    appointment: { label: 'Appointments', phrase: 'Find visits by patient, doctor, status, or reference code.' },
    patient: { label: 'Patients', phrase: 'Find patients who have visited this facility.' },
    doctor: { label: 'Doctors', phrase: 'Find clinicians assigned to this facility by name or specialty.' },
    specialization: { label: 'Specializations', phrase: 'Find clinicians assigned to this facility by specialty.' },
    nurse: { label: 'Nurses', phrase: 'Find nursing team members assigned to this facility.' },
    staff: { label: 'Staff', phrase: 'Find staff members assigned to this facility.' },
};

/** Lists only search categories visible to the signed-in operational role. @example categoriesForRole('nurse') */
export function categoriesForRole(role: string): OperationalSearchCategory[] {
    return [...(operationalSearchCategories[role as keyof typeof operationalSearchCategories] ?? [])];
}

/** Builds a facility-bound request for the operational search endpoint. @example operationalSearchEndpoint('doctor', 'lee', '1') */
export function operationalSearchEndpoint(
    category: OperationalSearchCategory | 'specialization',
    query: string,
    facilityId: string,
): string {
    /**
     * Stores params for the current module operation.
     * @type {URLSearchParams}
     * @example
     * const params = value;
     */

    const params = new URLSearchParams({ type: category, q: query, facilityId });
    return `/admin/search?${params.toString()}`;
} /**
 * Defines the operational Search Result type.
 * @example
 * const value: OperationalSearchResult = undefined as OperationalSearchResult;
 */

export type OperationalSearchResult = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents category.
     * @type {"doctor" | "nurse" | "staff" | "patient" | "appointment"}
     * @example
     * category: undefined
     */

    category: OperationalSearchCategory;

    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents search Text.
     * @type {string}
     * @example
     * searchText: undefined
     */

    searchText: string;

    /**
     * Represents detail.
     * @type {string}
     * @example
     * detail: undefined
     */

    detail: string;

    /**
     * Represents avatar Url.
     * @type {string | undefined}
     * @example
     * avatarUrl: undefined
     */

    avatarUrl?: string;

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

/** Maps only privacy-appropriate facility search fields to clickable summary/details results. @example mapOperationalResults(rows, 'patient', 'nurse') */
export function mapOperationalResults(
    rows: Array<Record<string, unknown>>,
    category: OperationalSearchCategory,
    role: string,
): OperationalSearchResult[] {
    /**
     * Performs the value operation.
     * @param input - unknown, used as input for input.
     * @returns (input: unknown) => string, the result of the operation.
     * @example
     * value()
     */

    const value = (input: unknown) => (input == null ? '' : String(input).trim());

    /**
     * Performs the fact operation.
     * @param label - string, used as input for label.
     * @param input - unknown, used as input for input.
     * @returns (label: string, input: unknown) => { label: string; value: string; }, the result of the operation.
     * @example
     * fact()
     */

    const fact = (label: string, input: unknown) => ({ label, value: value(input) });
    return rows.map((row) => {
        /**
         * Stores name for the current module operation.
         * @type {string}
         * @example
         * const name = value;
         */

        const name = `${value(row.firstName)} ${value(row.lastName)}`.trim() || 'Name Unavailable';

        /**
         * Stores date for the current module operation.
         * @type {string}
         * @example
         * const date = value;
         */

        const date = formatDisplayDate(value(row.appointmentDate));

        /**
         * Stores time for the current module operation.
         * @type {string}
         * @example
         * const time = value;
         */

        const time = row.appointmentTime ? formatDisplayTime(value(row.appointmentTime)) : '';

        /**
         * Stores facts for the current module operation.
         * @type {{ label: string; value: string; }[]}
         * @example
         * const facts = value;
         */

        const facts =
            category === 'appointment'
                ? [
                      fact('Reference Code', row.referenceCode),
                      fact('Patient', row.patientName),
                      fact('Doctor', row.doctorName),
                      fact('Date', date),
                      fact('Time', time),
                      fact('Status', row.status),
                      fact('Facility Scope', 'Current Facility'),
                      ...(['root', 'admin'].includes(role) ? [fact('Appointment ID', row.id)] : []),
                  ]
                : category === 'patient'
                  ? [
                        fact('Appointments At This Facility', row.appointmentCount),
                        fact(
                            'Last Appointment',
                            row.lastAppointmentDate ? formatDisplayDate(value(row.lastAppointmentDate)) : null,
                        ),
                        fact('Facility Scope', 'Current Facility'),
                    ]
                  : category === 'doctor'
                    ? [fact('Specialization', row.specialization), fact('Facility Scope', 'Current Facility')]
                    : [
                          fact('Assignment', category === 'nurse' ? 'Nursing Team' : 'Facility Staff'),
                          fact('Facility Scope', 'Current Facility'),
                      ];
        return {
            id: Number(row.id),
            category,
            title: category === 'appointment' ? value(row.patientName) || 'Patient Name Unavailable' : name,
            searchText: category === 'appointment' ? value(row.referenceCode) || value(row.patientName) : name,
            avatarUrl: category === 'patient' || category === 'doctor' ? value(row.avatarUrl) || undefined : undefined,
            detail:
                category === 'appointment'
                    ? [value(row.referenceCode), date && `${date}${time ? ` at ${time}` : ''}`, value(row.status)]
                          .filter(Boolean)
                          .join(' · ')
                    : category === 'doctor'
                      ? value(row.specialization) || 'Doctor Assigned To This Facility'
                      : category === 'patient'
                        ? `${value(row.appointmentCount) || '0'} appointment(s) at this facility`
                        : category === 'nurse'
                          ? 'Nursing Team · Current Facility'
                          : 'Staff · Current Facility',
            facts: facts.filter((item) => item.value),
        };
    });
}
