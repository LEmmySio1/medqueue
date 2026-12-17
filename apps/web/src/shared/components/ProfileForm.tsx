import { type FormEvent, useEffect, useState } from 'react';
import { type ApiRequestError, markPatientProfileCompleted, request, session } from '../../api';

import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { FormLabelText, LoadingState, Notice } from './index';
import { emptyPatientProfile, type PatientProfileValues, validatePatientProfile } from '../../utils/patientProfile';

/**
 * Stores fields for the current UI state or rendering flow.
 * @type {{ name: keyof PatientProfileValues; label: string; type?: string; required?: boolean; wide?: boolean; }[]}
 * @example
 * const fields = value;
 */

const fields: {
    /**
     * Represents name.
     * @type {keyof PatientProfileValues}
     * @example
     * name: undefined
     */
    name: keyof PatientProfileValues;
    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */
    label: string;
    /**
     * Represents type.
     * @type {string | undefined}
     * @example
     * type: undefined
     */
    type?: string;
    /**
     * Represents required.
     * @type {boolean | undefined}
     * @example
     * required: undefined
     */
    required?: boolean;
    /**
     * Represents wide.
     * @type {boolean | undefined}
     * @example
     * wide: undefined
     */
    wide?: boolean;
}[] = [
    { name: 'firstName', label: 'First Name', required: true },
    { name: 'middleName', label: 'Middle Name' },
    { name: 'lastName', label: 'Last Name', required: true },
    { name: 'dateOfBirth', label: 'Date Of Birth', type: 'date', required: true },
    { name: 'nationality', label: 'Nationality' },
    { name: 'religion', label: 'Religion' },
    { name: 'mobileNumber', label: 'Mobile Number', type: 'tel' },
    { name: 'address', label: 'Street Address', wide: true },
    { name: 'cityMunicipality', label: 'City/Municipality' },
    { name: 'province', label: 'Province' },
    { name: 'country', label: 'Country', required: true },
];

type CountryOption = {
    alpha2Code: string;
    countryName: string;
};

type CountriesPage = {
    data: CountryOption[];
    totalPages: number;
};

/** Shared self-service profile form with explicit portal endpoints. @example <ProfileForm /> */
export default function ProfileForm({
    endpoint = '/profile/mine',
    operational = false,
}: {
    /**
     * Represents endpoint.
     * @type {string | undefined}
     * @example
     * endpoint: undefined
     */

    endpoint?: string;

    /**
     * Represents operational.
     * @type {boolean | undefined}
     * @example
     * operational: undefined
     */

    operational?: boolean;
}) {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import('../../api').Session | null}
     * @example
     * const current = value;
     */

    const current = session();

    /**
     * Stores token for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const token = value;
     */

    const token = current?.token;

    /**
     * Stores [values, set Values] for the current UI state or rendering flow.
     * @type {[PatientProfileValues, import('react').Dispatch<import('react').SetStateAction<PatientProfileValues>>]}
     * @example
     * const [values, setValues] = value;
     */

    const [values, setValues] = useState<PatientProfileValues>(emptyPatientProfile);

    /**
     * Stores [errors, set Errors] for the current UI state or rendering flow.
     * @type {[Record<string, string>, import('react').Dispatch<import('react').SetStateAction<Record<string, string>>>]}
     * @example
     * const [errors, setErrors] = value;
     */

    const [errors, setErrors] = useState<Record<string, string>>({});

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);

    /**
     * Stores [saving, set Saving] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [saving, setSaving] = value;
     */

    const [saving, setSaving] = useState(false);

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[{ tone: 'success' | 'danger'; message: string; } | null, import('react').Dispatch<import('react').SetStateAction<{ tone: 'success' | 'danger'; message: string; } | null>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState<{
        /**
         * Represents tone.
         * @type {'success' | 'danger'}
         * @example
         * tone: undefined
         */
        tone: 'success' | 'danger';
        /**
         * Represents message.
         * @type {string}
         * @example
         * message: undefined
         */
        message: string;
    } | null>(null);
    const [addressOptions, setAddressOptions] = useState<{
        provinces: { name: string }[];
        municipalities: { name: string }[];
    }>({
        provinces: [],
        municipalities: [],
    });
    const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);
    const [countriesLoading, setCountriesLoading] = useState(true);

    useEffect(() => {
        if (!token) return;

        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();
        request<{
            /**
             * Represents data.
             * @type {Partial<PatientProfileValues>}
             * @example
             * data: undefined
             */
            data: Partial<PatientProfileValues>;
        }>(endpoint, {
            token,
            signal: controller.signal,
        })
            .then(({ data }) => {
                setValues(
                    Object.fromEntries(
                        Object.keys(emptyPatientProfile).map((key) => [
                            key,
                            data[key as keyof PatientProfileValues] ?? '',
                        ]),
                    ) as PatientProfileValues,
                );
            })
            .catch((cause: Error) => {
                if (cause.name !== 'AbortError') setNotice({ tone: 'danger', message: cause.message });
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [token, endpoint]);

    useEffect(() => {
        if (!token) return;
        const query = new URLSearchParams({ province: values.province });
        request<{ data: { provinces: { name: string }[]; municipalities: { name: string }[] } }>(
            `${endpoint.startsWith('/admin/') ? '/admin/profile/address-options' : '/profile/address-options'}?${query}`,
            { token },
        )
            .then(({ data }) => setAddressOptions(data))
            .catch(() => setAddressOptions({ provinces: [], municipalities: [] }));
    }, [endpoint, token, values.province]);

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();

        const loadCountries = async () => {
            try {
                const firstPage = await request<{ data: CountriesPage }>('/resources/countries?page=1&pageSize=100', {
                    token,
                    signal: controller.signal,
                });
                const remainingPages = await Promise.all(
                    Array.from({ length: Math.max(0, firstPage.data.totalPages - 1) }, (_, index) =>
                        request<{ data: CountriesPage }>(`/resources/countries?page=${index + 2}&pageSize=100`, {
                            token,
                            signal: controller.signal,
                        }),
                    ),
                );
                if (!controller.signal.aborted) {
                    setCountryOptions([...firstPage.data.data, ...remainingPages.flatMap((page) => page.data.data)]);
                }
            } catch (cause) {
                if (cause instanceof Error && cause.name !== 'AbortError') {
                    setNotice({ tone: 'danger', message: 'Unable to load the country directory.' });
                }
            } finally {
                if (!controller.signal.aborted) setCountriesLoading(false);
            }
        };

        void loadCountries();
        return () => controller.abort();
    }, [token]);

    if (!current) return null;

    /**
     * Performs the change operation.
     * @param name - keyof PatientProfileValues, used as input for name.
     * @param value - string, used as input for value.
     * @returns (name: keyof PatientProfileValues, value: string) => void, the result of the operation.
     * @example
     * change()
     */

    const change = (name: keyof PatientProfileValues, value: string) => {
        setValues((previous) => ({ ...previous, [name]: value }));
        setErrors((previous) => ({ ...previous, [name]: '' }));
        setNotice(null);
    };

    /**
     * Performs the submit operation.
     * @param event - FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * submit()
     */

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (saving || loading) return;

        /**
         * Stores next Errors for the current UI state or rendering flow.
         * @type {Record<string, string>}
         * @example
         * const nextErrors = value;
         */

        const nextErrors = validatePatientProfile(values);
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) {
            setNotice({ tone: 'danger', message: 'Please correct the highlighted fields.' });
            return;
        }
        setSaving(true);
        setNotice(null);
        try {
            /**
             * Stores response for the current UI state or rendering flow.
             * @type {{ data: PatientProfileValues; }}
             * @example
             * const response = value;
             */

            const response = await request<{
                /**
                 * Represents data.
                 * @type {PatientProfileValues}
                 * @example
                 * data: undefined
                 */
                data: PatientProfileValues;
            }>(endpoint, {
                method: 'PUT',
                token: current.token,
                body: values,
            });
            setValues(
                Object.fromEntries(
                    Object.keys(emptyPatientProfile).map((key) => [
                        key,
                        response.data[key as keyof PatientProfileValues] ?? '',
                    ]),
                ) as PatientProfileValues,
            );
            if (endpoint === '/profile/mine') markPatientProfileCompleted();
            setNotice({ tone: 'success', message: 'Profile saved.' });
        } catch (cause) {
            /**
             * Stores api Error for the current UI state or rendering flow.
             * @type {ApiRequestError}
             * @example
             * const apiError = value;
             */

            const apiError = cause as ApiRequestError;
            if (apiError.status === 400 && apiError.data && typeof apiError.data === 'object') {
                setErrors(apiError.data as Record<string, string>);
            }
            setNotice({ tone: 'danger', message: cause instanceof Error ? cause.message : 'Unable to save profile.' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div className="w-full">
                <section className="portal-page-header">
                    <div className="portal-page-header-content">
                        <p className="font-mono text-xs uppercase tracking-[.2em] text-teal-700">
                            {operational ? 'Personal Account' : 'Patient Care Portal'}
                        </p>
                        <h1 className="mt-2 text-4xl font-extrabold text-teal-950">My Profile</h1>
                        <p className="mt-3 text-sm leading-6 text-slate-600">
                            Keep your personal and contact details current.
                        </p>
                    </div>
                </section>
                <section className="mt-8 rounded border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,118,110,.06)]">
                    <div className="border-b border-slate-200 px-5 py-5 sm:px-8">
                        <h2 className="text-xl font-extrabold text-teal-950">Personal Information</h2>
                        <p className="mt-1 text-sm text-slate-600">Required fields are marked with an asterisk.</p>
                    </div>
                    {loading ? (
                        <div className="p-8">
                            <LoadingState label="Loading Profile" />
                        </div>
                    ) : (
                        <form noValidate onSubmit={(event) => void submit(event)}>
                            <fieldset disabled={saving} className="px-5 py-6 disabled:opacity-65 sm:px-8">
                                {notice && (
                                    <div className="mb-5">
                                        <Notice tone={notice.tone}>{notice.message}</Notice>
                                    </div>
                                )}
                                <div className="grid gap-5 sm:grid-cols-2">
                                    {fields.map(({ name, label, type = 'text', required, wide }) => (
                                        <label
                                            key={name}
                                            className={`block text-sm font-bold text-slate-700 ${wide ? 'sm:col-span-2' : ''}`}
                                        >
                                            <FormLabelText required={required} optional={!required}>
                                                {label}
                                            </FormLabelText>
                                            {name === 'province' || name === 'cityMunicipality' ? (
                                                <div className="mt-1.5">
                                                    <SearchableDropdown
                                                        options={(name === 'province'
                                                            ? addressOptions.provinces
                                                            : addressOptions.municipalities
                                                        ).map((option) => ({ value: option.name, label: option.name }))}
                                                        value={values[name]}
                                                        onChange={(value) => {
                                                            change(name, value);
                                                            if (name === 'province') change('cityMunicipality', '');
                                                        }}
                                                        placeholder={`Select ${label}`}
                                                        searchPlaceholder={`Search ${label}`}
                                                        ariaLabel={label}
                                                        disabled={
                                                            saving || (name === 'cityMunicipality' && !values.province)
                                                        }
                                                        disabledReason={
                                                            saving ? 'Saving Profile' : 'Select a Province First'
                                                        }
                                                    />
                                                </div>
                                            ) : name === 'country' ? (
                                                <div className="mt-1.5">
                                                    <SearchableDropdown
                                                        options={countryOptions.map((country) => ({
                                                            value: country.alpha2Code,
                                                            label: country.countryName,
                                                            description: country.alpha2Code,
                                                            searchText: country.alpha2Code,
                                                            selectedDescription: '',
                                                        }))}
                                                        value={values.country}
                                                        onChange={(value) => change('country', value)}
                                                        placeholder={
                                                            countriesLoading ? 'Loading countries…' : 'Select Country'
                                                        }
                                                        searchPlaceholder="Search Country"
                                                        ariaLabel="Country"
                                                        disabled={saving || countriesLoading}
                                                        disabledReason={saving ? 'Saving Profile' : 'Loading Countries'}
                                                    />
                                                </div>
                                            ) : (
                                                <input
                                                    name={name}
                                                    type={type}
                                                    value={values[name]}
                                                    required={required}
                                                    maxLength={name === 'mobileNumber' ? 14 : 255}
                                                    max={
                                                        type === 'date'
                                                            ? new Date().toISOString().slice(0, 10)
                                                            : undefined
                                                    }
                                                    autoComplete={
                                                        name === 'firstName'
                                                            ? 'given-name'
                                                            : name === 'lastName'
                                                              ? 'family-name'
                                                              : name === 'dateOfBirth'
                                                                ? 'bday'
                                                                : name === 'mobileNumber'
                                                                  ? 'tel'
                                                                  : undefined
                                                    }
                                                    onChange={(event) => change(name, event.target.value)}
                                                    aria-invalid={Boolean(errors[name])}
                                                    aria-describedby={errors[name] ? `${name}-error` : undefined}
                                                    className={`mt-1.5 block w-full rounded border bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-teal-700 disabled:cursor-wait disabled:bg-slate-100 ${errors[name] ? 'border-red-500' : 'border-slate-300'}`}
                                                />
                                            )}
                                            {errors[name] && (
                                                <span
                                                    id={`${name}-error`}
                                                    className="mt-1 block text-xs font-medium text-red-700"
                                                >
                                                    {errors[name]}
                                                </span>
                                            )}
                                        </label>
                                    ))}
                                    <div className="text-sm font-bold text-slate-700">
                                        <label id="gender-label">
                                            <FormLabelText optional>Gender</FormLabelText>
                                        </label>
                                        <div className="mt-1.5">
                                            <SearchableDropdown
                                                options={[
                                                    { value: '', label: 'Prefer Not To Say' },
                                                    { value: 'male', label: 'Male' },
                                                    { value: 'female', label: 'Female' },
                                                    { value: 'not-specified', label: 'Not Specified' },
                                                ]}
                                                value={values.gender}
                                                onChange={(value) => change('gender', value)}
                                                placeholder="Select Gender"
                                                searchPlaceholder="Search Gender"
                                                ariaLabel="Gender"
                                                disabled={saving}
                                                disabledReason="Saving Profile"
                                            />
                                        </div>
                                        {errors.gender && (
                                            <span className="mt-1 block text-xs font-medium text-red-700">
                                                {errors.gender}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </fieldset>
                            <div className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-8">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded bg-teal-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"
                                >
                                    {saving ? 'Saving…' : 'Save Profile'}
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            </div>
        </>
    );
}
