import { type FormEvent, useEffect, useState } from 'react';
import { FormLabelText, Notice } from '../../shared/components';
import Modal from '../../shared/components/Modal.tsx';
import PasswordField from '../../shared/components/PasswordField.tsx';
import SearchableDropdown from '../../shared/components/SearchableDropdown.tsx';
import { request, session } from '../../api.ts';

const roles = [
    { value: 'root', label: 'Root' },
    { value: 'admin', label: 'Administrator' },
    { value: 'doctor', label: 'Doctor' },
    { value: 'nurse', label: 'Nurse' },
    { value: 'staff', label: 'Staff' },
    { value: 'patient', label: 'Patient' },
];

type Specialization = { id: number; name: string };
type CountryOption = { alpha2Code: string; countryName: string; nationality: string };
type CountriesPage = { data: CountryOption[]; totalPages: number };
type FacilityOption = { id: number; name: string; cityMunicipality?: string | null; province?: string | null };

/** Collects a complete person profile while a root user provisions any application role. */
export default function RootUserCreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
    const [role, setRole] = useState('');
    const [specializationId, setSpecializationId] = useState('');
    const [specializations, setSpecializations] = useState<Specialization[]>([]);
    const [facilityId, setFacilityId] = useState('');
    const [facilities, setFacilities] = useState<FacilityOption[]>([]);
    const [gender, setGender] = useState('');
    const [country, setCountry] = useState('PH');
    const [province, setProvince] = useState('');
    const [cityMunicipality, setCityMunicipality] = useState('');
    const [nationality, setNationality] = useState('');
    const [addressOptions, setAddressOptions] = useState<{
        provinces: { name: string }[];
        municipalities: { name: string }[];
    }>({ provinces: [], municipalities: [] });
    const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);
    const [countriesLoading, setCountriesLoading] = useState(true);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const isFacilityRole = ['admin', 'doctor', 'nurse', 'staff'].includes(role);

    useEffect(() => {
        if (!isFacilityRole) return;
        request<{ data: { facilities: FacilityOption[]; specializations: Specialization[] } }>(
            '/root/user-form-options',
            {
                token: session()?.token,
            },
        )
            .then(({ data }) => {
                setFacilities(data.facilities);
                setSpecializations(data.specializations);
            })
            .catch((reason: Error) => setError(reason.message));
    }, [isFacilityRole]);

    useEffect(() => {
        const query = new URLSearchParams({ province });
        request<{ data: { provinces: { name: string }[]; municipalities: { name: string }[] } }>(
            `/admin/profile/address-options?${query}`,
            { token: session()?.token },
        )
            .then(({ data }) => setAddressOptions(data))
            .catch(() => setAddressOptions({ provinces: [], municipalities: [] }));
    }, [province]);

    useEffect(() => {
        const controller = new AbortController();
        const loadCountries = async () => {
            try {
                setCountriesLoading(true);
                const firstPage = await request<{ data: CountriesPage }>('/resources/countries?page=1&pageSize=100', {
                    token: session()?.token,
                    signal: controller.signal,
                });
                const remainingPages = await Promise.all(
                    Array.from({ length: Math.max(0, firstPage.data.totalPages - 1) }, (_, index) =>
                        request<{ data: CountriesPage }>(`/resources/countries?page=${index + 2}&pageSize=100`, {
                            token: session()?.token,
                            signal: controller.signal,
                        }),
                    ),
                );
                if (!controller.signal.aborted)
                    setCountryOptions([...firstPage.data.data, ...remainingPages.flatMap((page) => page.data.data)]);
            } catch (reason) {
                if (reason instanceof Error && reason.name !== 'AbortError')
                    setError('Unable to load the country directory. Please try again.');
            } finally {
                if (!controller.signal.aborted) setCountriesLoading(false);
            }
        };
        void loadCountries();
        return () => controller.abort();
    }, []);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitting) return;
        const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
        if (!role || (role === 'doctor' && !specializationId)) {
            setError(role === 'doctor' ? 'Choose a specialization for the doctor.' : 'Choose an account role.');
            return;
        }
        setSubmitting(true);
        setError('');
        try {
            await request('/root/users', {
                method: 'POST',
                token: session()?.token,
                body: {
                    ...values,
                    role,
                    specializationId: specializationId || undefined,
                    facilityId: facilityId || undefined,
                },
            });
            onCreated();
            onClose();
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Unable to create the user account.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            title="Add User"
            size="xl"
            onClose={onClose}
            isSubmitting={submitting}
            closeLabel="Cancel"
            footerActions={
                <button
                    form="create-root-user"
                    type="submit"
                    disabled={submitting}
                    className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {submitting ? 'Adding…' : 'Add User'}
                </button>
            }
        >
            <form id="create-root-user" noValidate onSubmit={submit} className="grid gap-6">
                <div>
                    <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                        Account provisioning
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                        Create an account and record the person details required for the selected role.
                    </p>
                </div>
                {error && <Notice tone="danger">{error}</Notice>}
                <fieldset disabled={submitting} className="grid gap-6 disabled:opacity-70">
                    <section className="grid gap-4 rounded border border-teal-100 bg-teal-50/40 p-4 md:grid-cols-2">
                        <h3 className="font-extrabold text-teal-950 md:col-span-2">Account</h3>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText required>Email address</FormLabelText>
                            <input name="email" type="email" required maxLength={255} autoComplete="email" />
                        </label>
                        <div className="md:col-span-2">
                            <PasswordField
                                label="Temporary password"
                                name="password"
                                required
                                minLength={12}
                                autoComplete="new-password"
                            />
                        </div>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText required>Role</FormLabelText>
                            <SearchableDropdown
                                value={role}
                                onChange={(value) => {
                                    setRole(value);
                                    if (value !== 'doctor') setSpecializationId('');
                                    if (!['admin', 'doctor', 'nurse', 'staff'].includes(value)) setFacilityId('');
                                }}
                                options={roles}
                                placeholder="Select role"
                                searchPlaceholder="Search roles"
                                ariaLabel="Account role"
                                disabled={submitting}
                            />
                        </label>
                        {role === 'doctor' && (
                            <label className="grid gap-1 text-sm font-bold md:col-span-2">
                                <FormLabelText required>Specialization</FormLabelText>
                                <SearchableDropdown
                                    value={specializationId}
                                    onChange={setSpecializationId}
                                    options={specializations.map((item) => ({
                                        value: String(item.id),
                                        label: item.name,
                                    }))}
                                    placeholder="Select specialization"
                                    searchPlaceholder="Search specializations"
                                    ariaLabel="Doctor specialization"
                                    disabled={submitting}
                                />
                            </label>
                        )}
                        {isFacilityRole && (
                            <label className="grid gap-1 text-sm font-bold md:col-span-2">
                                <FormLabelText optional>Facility assignment</FormLabelText>
                                <input type="hidden" name="facilityId" value={facilityId} />
                                <SearchableDropdown
                                    value={facilityId}
                                    onChange={setFacilityId}
                                    options={facilities.map((facility) => ({
                                        value: String(facility.id),
                                        label: facility.name,
                                        description: [facility.cityMunicipality, facility.province]
                                            .filter(Boolean)
                                            .join(', '),
                                    }))}
                                    placeholder="No facility assignment"
                                    searchPlaceholder="Search facilities"
                                    ariaLabel="Optional facility assignment"
                                    disabled={submitting}
                                />
                                <span className="text-xs font-normal leading-5 text-slate-500">
                                    Leave this blank to create an account pending facility setup.
                                </span>
                            </label>
                        )}
                    </section>
                    <section className="grid gap-4 rounded border border-slate-200 bg-white p-4 md:grid-cols-4">
                        <h3 className="font-extrabold text-slate-900 md:col-span-4">Person details</h3>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText required>First name</FormLabelText>
                            <input name="firstName" required maxLength={255} autoComplete="given-name" />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText optional>Middle name</FormLabelText>
                            <input name="middleName" maxLength={255} autoComplete="additional-name" />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText required>Last name</FormLabelText>
                            <input name="lastName" required maxLength={255} autoComplete="family-name" />
                        </label>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText required>Date of birth</FormLabelText>
                            <input name="dateOfBirth" type="date" required autoComplete="bday" />
                        </label>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText optional>Gender</FormLabelText>
                            <input type="hidden" name="gender" value={gender} />
                            <SearchableDropdown
                                options={[
                                    { value: '', label: 'Prefer not to say' },
                                    { value: 'female', label: 'Female' },
                                    { value: 'male', label: 'Male' },
                                    { value: 'not-specified', label: 'Not specified' },
                                ]}
                                value={gender}
                                onChange={setGender}
                                placeholder="Select gender"
                                searchPlaceholder="Search gender"
                                ariaLabel="Gender"
                                disabled={submitting}
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText optional>Nationality</FormLabelText>
                            <input
                                name="nationality"
                                value={nationality}
                                onChange={(event) => setNationality(event.target.value)}
                                maxLength={255}
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText required>Country</FormLabelText>
                            <input type="hidden" name="country" value={country} />
                            <SearchableDropdown
                                options={countryOptions.map((option) => ({
                                    value: option.alpha2Code,
                                    label: option.countryName,
                                    description: option.alpha2Code,
                                    searchText: option.alpha2Code,
                                    selectedDescription: '',
                                }))}
                                value={country}
                                onChange={(value) => {
                                    const matched = countryOptions.find((option) => option.alpha2Code === value);
                                    setCountry(value);
                                    setNationality(matched?.nationality ?? nationality);
                                }}
                                placeholder={countriesLoading ? 'Loading countries…' : 'Select country'}
                                searchPlaceholder="Search country"
                                ariaLabel="Country"
                                disabled={countriesLoading || submitting}
                                disabledReason={countriesLoading ? 'Loading countries' : 'Creating user'}
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText optional>Province</FormLabelText>
                            <input type="hidden" name="province" value={province} />
                            <SearchableDropdown
                                options={addressOptions.provinces.map((option) => ({
                                    value: option.name,
                                    label: option.name,
                                }))}
                                value={province}
                                onChange={(value) => {
                                    setProvince(value);
                                    setCityMunicipality('');
                                }}
                                placeholder="Select province"
                                searchPlaceholder="Search province"
                                ariaLabel="Province"
                                disabled={submitting}
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText optional>City or municipality</FormLabelText>
                            <input type="hidden" name="cityMunicipality" value={cityMunicipality} />
                            <SearchableDropdown
                                options={addressOptions.municipalities.map((option) => ({
                                    value: option.name,
                                    label: option.name,
                                }))}
                                value={cityMunicipality}
                                onChange={setCityMunicipality}
                                placeholder="Select city/municipality"
                                searchPlaceholder="Search cities and municipalities"
                                ariaLabel="City or municipality"
                                disabled={!province || submitting}
                                disabledReason={!province ? 'Select a province first' : 'Creating user'}
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText optional>Mobile number</FormLabelText>
                            <input
                                name="mobileNumber"
                                type="tel"
                                maxLength={14}
                                autoComplete="tel"
                                placeholder="09XXXXXXXXX"
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold md:col-span-2">
                            <FormLabelText optional>Religion</FormLabelText>
                            <input name="religion" maxLength={255} />
                        </label>
                        <label className="grid gap-1 text-sm font-bold md:col-span-4">
                            <FormLabelText optional>Address</FormLabelText>
                            <input name="address" maxLength={255} autoComplete="street-address" />
                        </label>
                    </section>
                </fieldset>
            </form>
        </Modal>
    );
}
