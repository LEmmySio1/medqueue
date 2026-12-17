import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { IconBuildingHospital, IconHelpCircle, IconLock, IconLockOpen, IconPlus, IconX } from '@tabler/icons-react';
import { request, session } from '../../api';
import { ConfirmDialog } from '../../shared/components';
import Modal from '../../shared/components/Modal';
import PasswordField from '../../shared/components/PasswordField.tsx';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { compareFacilityNames } from '../../utils/facility';
import type { RootDirectoryRow } from './shared/rootDirectoryData';
import { rootDirectoryLabelForKind } from './shared/rootDirectoryLabels';

type Kind = 'users' | 'doctors' | 'nurses' | 'patients' | 'staff' | 'facilities' | 'appointments';
type CountryOption = { alpha2Code: string; countryName: string; nationality: string };
type CountriesPage = { data: CountryOption[]; totalPages: number };
type FacilityAssignment = {
    id: number;
    name: string;
    cityMunicipality?: string | null;
    province?: string | null;
    isActive?: boolean;
};
type FacilityAssignments = {
    role: string;
    facilities: FacilityAssignment[];
    availableFacilities: FacilityAssignment[];
};
const locationValuesFrom = (record: RootDirectoryRow | null) => ({
    cityMunicipality: String(record?.cityMunicipality ?? ''),
    province: String(record?.province ?? ''),
    country: String(record?.country ?? ''),
    nationality: String(record?.nationality ?? ''),
});
const recordName = (record: RootDirectoryRow) => {
    const name = String(
        record.displayName ?? record.name ?? `${String(record.firstName ?? '')} ${String(record.lastName ?? '')}`,
    ).trim();
    return name || String(record.referenceCode ?? 'this record');
};

/** Confirms the target record before presenting the narrowly-scoped root edit form. */
export default function RootRecordEditDialog({
    kind,
    record,
    onClose,
    onUpdated,
}: {
    kind: Kind;
    record: RootDirectoryRow | null;
    onClose: () => void;
    onUpdated: () => void;
}) {
    const [confirmed, setConfirmed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [details, setDetails] = useState<RootDirectoryRow | null>(null);
    const [emailUnlocked, setEmailUnlocked] = useState(false);
    const [confirmEmailUnlock, setConfirmEmailUnlock] = useState(false);
    const [emailUnlockPassword, setEmailUnlockPassword] = useState('');
    const [emailUnlockError, setEmailUnlockError] = useState('');
    const [unlockingEmail, setUnlockingEmail] = useState(false);
    const [emailLockHelpOpen, setEmailLockHelpOpen] = useState(false);
    const [addressOptions, setAddressOptions] = useState<{
        provinces: { name: string }[];
        municipalities: { name: string }[];
    }>({ provinces: [], municipalities: [] });
    const [countryOptions, setCountryOptions] = useState<CountryOption[]>([]);
    const [countriesLoading, setCountriesLoading] = useState(true);
    const [locationValues, setLocationValues] = useState(() => locationValuesFrom(record));
    const [gender, setGender] = useState('');
    const [facilityAssignments, setFacilityAssignments] = useState<FacilityAssignments | null>(null);
    const [facilityAssignmentsLoading, setFacilityAssignmentsLoading] = useState(false);
    const [facilityAssignmentsError, setFacilityAssignmentsError] = useState('');
    const [selectedFacilityId, setSelectedFacilityId] = useState('');
    const [updatingFacility, setUpdatingFacility] = useState(false);
    const [facilityDetails, setFacilityDetails] = useState<Record<string, unknown> | null>(null);
    const [facilityDetailsError, setFacilityDetailsError] = useState('');
    const accountKind = ['users', 'doctors', 'nurses', 'patients', 'staff'].includes(kind);
    useEffect(() => {
        if (!record || !confirmed || !accountKind) return;
        const controller = new AbortController();
        request<{ data: RootDirectoryRow }>(`/root/${kind}/${record.id}/edit`, {
            token: session()?.token,
            signal: controller.signal,
        })
            .then((result) => {
                setDetails(result.data);
                setLocationValues(locationValuesFrom(result.data));
                setGender(String(result.data.gender ?? ''));
            })
            .catch((cause: Error) => !controller.signal.aborted && setError(cause.message));
        return () => controller.abort();
    }, [accountKind, confirmed, kind, record]);
    useEffect(() => {
        if (!record || !confirmed || kind !== 'facilities') return;
        const controller = new AbortController();
        request<{ data: Record<string, unknown> }>(`/root/facilities/${record.id}`, {
            token: session()?.token,
            signal: controller.signal,
        })
            .then((result) => setFacilityDetails(result.data))
            .catch(
                (cause: Error) =>
                    !controller.signal.aborted &&
                    setFacilityDetailsError(cause.message || 'Unable to load the facility details.'),
            );
        return () => controller.abort();
    }, [confirmed, kind, record]);
    useEffect(() => {
        if (!confirmed || !accountKind) return;
        const query = new URLSearchParams({ province: locationValues.province });
        request<{ data: { provinces: { name: string }[]; municipalities: { name: string }[] } }>(
            `/admin/profile/address-options?${query}`,
            { token: session()?.token },
        )
            .then(({ data }) => setAddressOptions(data))
            .catch(() => setAddressOptions({ provinces: [], municipalities: [] }));
    }, [accountKind, confirmed, locationValues.province]);
    useEffect(() => {
        if (!confirmed || !accountKind) return;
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
                if (!controller.signal.aborted) {
                    setCountryOptions([...firstPage.data.data, ...remainingPages.flatMap((page) => page.data.data)]);
                }
            } catch (cause) {
                if (cause instanceof Error && cause.name !== 'AbortError') {
                    setError('Unable to load the country directory. Please try again.');
                }
            } finally {
                if (!controller.signal.aborted) setCountriesLoading(false);
            }
        };
        void loadCountries();
        return () => controller.abort();
    }, [accountKind, confirmed]);
    const loadFacilityAssignments = useCallback(async () => {
        if (!record || kind !== 'users') return;
        try {
            setFacilityAssignmentsLoading(true);
            setFacilityAssignmentsError('');
            const result = await request<{ data: FacilityAssignments }>(`/root/users/${record.id}/facilities`, {
                token: session()?.token,
            });
            setFacilityAssignments(result.data);
        } catch (cause) {
            setFacilityAssignmentsError(
                cause instanceof Error ? cause.message : 'Unable to load facility access. Please try again.',
            );
        } finally {
            setFacilityAssignmentsLoading(false);
        }
    }, [kind, record]);
    useEffect(() => {
        if (!confirmed || kind !== 'users') return;
        const timer = window.setTimeout(() => {
            void loadFacilityAssignments();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [confirmed, kind, loadFacilityAssignments]);
    if (!record) return null;
    const label =
        kind === 'appointments' ? `appointment ${String(record.referenceCode ?? record.id)}` : recordName(record);
    const values = details ?? record;
    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (saving) return;
        if (!event.currentTarget.checkValidity()) {
            event.currentTarget.reportValidity();
            return;
        }
        if (accountKind && !locationValues.country) {
            setError('Select a country before saving the account profile.');
            return;
        }
        const formValues = Object.fromEntries(new FormData(event.currentTarget));
        if (kind === 'facilities') {
            for (const key of Object.keys(formValues)) if (formValues[key] === '') delete formValues[key];
            const { openTime, closingTime } = formValues;
            if (typeof openTime === 'string' && typeof closingTime === 'string' && closingTime <= openTime) {
                setError('Closing time must be later than opening time.');
                return;
            }
        }
        if (emailUnlocked) formValues.emailEditPassword = emailUnlockPassword;
        const newPassword = String(formValues.newPassword ?? '');
        const confirmPassword = String(formValues.confirmPassword ?? '');
        if (newPassword || confirmPassword) {
            if (newPassword.length < 8 || newPassword !== confirmPassword) {
                setError('Provide matching passwords of at least 8 characters, or leave both password fields blank.');
                return;
            }
            if (!String(formValues.currentPassword ?? '')) {
                setError('Enter your current root password to set a new password for this account.');
                return;
            }
        }
        try {
            setSaving(true);
            setError('');
            await request(`/root/${kind}/${record.id}${accountKind ? '/profile' : ''}`, {
                method: 'PUT',
                token: session()?.token,
                body: formValues,
            });
            onUpdated();
            onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to update this record.');
        } finally {
            setSaving(false);
        }
    };
    const kindLabel = rootDirectoryLabelForKind(kind);
    const accountTitle = `${kindLabel.charAt(0).toUpperCase()}${kindLabel.slice(1)} Account`;
    const nationalityOptions = Array.from(
        new Set(countryOptions.map((country) => country.nationality).filter(Boolean)),
    ).sort((left, right) => left.localeCompare(right));
    const unlockEmailEditing = async () => {
        if (!emailUnlockPassword || unlockingEmail) return;
        try {
            setUnlockingEmail(true);
            setEmailUnlockError('');
            await request('/root/email-edit-unlock', {
                method: 'POST',
                token: session()?.token,
                body: { currentPassword: emailUnlockPassword },
            });
            setEmailUnlocked(true);
            setConfirmEmailUnlock(false);
        } catch (cause) {
            setEmailUnlockError(cause instanceof Error ? cause.message : 'Unable to verify your current password.');
        } finally {
            setUnlockingEmail(false);
        }
    };
    const assignFacility = async () => {
        if (!record || !selectedFacilityId || updatingFacility) return;
        try {
            setUpdatingFacility(true);
            setError('');
            await request(`/root/users/${record.id}/facilities`, {
                method: 'POST',
                token: session()?.token,
                body: { facilityId: Number(selectedFacilityId) },
            });
            setSelectedFacilityId('');
            await loadFacilityAssignments();
            onUpdated();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to add the facility assignment.');
        } finally {
            setUpdatingFacility(false);
        }
    };
    const removeFacility = async (facilityId: number) => {
        if (!record || updatingFacility) return;
        try {
            setUpdatingFacility(true);
            setError('');
            await request(`/root/users/${record.id}/facilities/${facilityId}`, {
                method: 'DELETE',
                token: session()?.token,
            });
            await loadFacilityAssignments();
            onUpdated();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to remove the facility assignment.');
        } finally {
            setUpdatingFacility(false);
        }
    };
    const showFacilityManagement =
        kind === 'users' && (!facilityAssignments || !['root', 'patient'].includes(facilityAssignments.role));
    const facilityManagement = showFacilityManagement ? (
        <section className="overflow-hidden rounded-xl border border-teal-100 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-teal-100 bg-teal-50/70 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                <div className="flex gap-3">
                    <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-700 text-white"
                    >
                        <IconBuildingHospital className="size-5" />
                    </span>
                    <div>
                        <p className="text-sm font-extrabold text-teal-950">Facility access</p>
                        <p className="mt-1 text-sm text-slate-600">
                            {facilityAssignments
                                ? `Manage the active facilities this ${facilityAssignments.role} can access.`
                                : 'Load the facilities this account can access.'}
                        </p>
                    </div>
                </div>
                {facilityAssignments && (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-teal-800 ring-1 ring-teal-200">
                        {facilityAssignments.facilities.length} assigned
                    </span>
                )}
            </div>
            <div className="grid gap-4 p-4 sm:p-5" aria-busy={facilityAssignmentsLoading}>
                {facilityAssignmentsLoading && !facilityAssignments ? (
                    <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
                        Loading facility access…
                    </p>
                ) : facilityAssignmentsError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        <span>{facilityAssignmentsError}</span>
                        <button
                            type="button"
                            onClick={() => void loadFacilityAssignments()}
                            disabled={facilityAssignmentsLoading}
                            className="rounded border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
                        >
                            Try again
                        </button>
                    </div>
                ) : facilityAssignments ? (
                    <>
                        {facilityAssignments.facilities.length ? (
                            <ul className="grid gap-2" aria-label="Assigned facilities">
                                {facilityAssignments.facilities.map((facility) => (
                                    <li
                                        key={facility.id}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3"
                                    >
                                        <div>
                                            <p className="font-bold text-slate-900">{facility.name}</p>
                                            <p className="mt-0.5 text-xs text-slate-600">
                                                {[facility.cityMunicipality, facility.province]
                                                    .filter(Boolean)
                                                    .join(', ') || 'Location unavailable'}
                                                {facility.isActive === false ? ' · Inactive facility' : ''}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => void removeFacility(facility.id)}
                                            disabled={updatingFacility}
                                            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-60"
                                        >
                                            <IconX aria-hidden="true" className="size-4" />
                                            Remove
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600">
                                No active facility assignments. This account will see the pending setup page when it
                                signs in.
                            </p>
                        )}
                        <div className="grid items-start gap-x-2 gap-y-1 border-t border-slate-100 pt-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                            <p className="text-sm font-bold sm:col-span-2">Assign facility</p>
                            <div className="min-w-0">
                                <SearchableDropdown
                                    inlinePanel
                                    value={selectedFacilityId}
                                    onChange={setSelectedFacilityId}
                                    options={[...facilityAssignments.availableFacilities]
                                        .sort(compareFacilityNames)
                                        .map((facility) => ({
                                            value: String(facility.id),
                                            label: facility.name,
                                            description: [facility.cityMunicipality, facility.province]
                                                .filter(Boolean)
                                                .join(', '),
                                            selectedDescription: '',
                                        }))}
                                    placeholder="Select an active facility"
                                    searchPlaceholder="Search facilities"
                                    ariaLabel="Assign facility"
                                    disabled={updatingFacility || !facilityAssignments.availableFacilities.length}
                                    disabledReason={
                                        facilityAssignments.availableFacilities.length
                                            ? 'Updating facility access'
                                            : 'No additional active facilities'
                                    }
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => void assignFacility()}
                                disabled={!selectedFacilityId || updatingFacility}
                                className="inline-flex min-h-10 items-center justify-center gap-2 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-60 sm:mt-1.5"
                            >
                                <IconPlus aria-hidden="true" className="size-4" />
                                Assign facility
                            </button>
                        </div>
                    </>
                ) : null}
            </div>
        </section>
    ) : null;
    return (
        <>
            {!confirmed ? (
                <ConfirmDialog
                    isOpen
                    title={`Edit ${kindLabel}?`}
                    description={`You are about to edit ${label}. Review the details in the next step before saving.`}
                    confirmLabel="Review and edit"
                    tone="warning"
                    icon="✎"
                    onCancel={onClose}
                    onConfirm={() => {
                        setLocationValues(locationValuesFrom(record));
                        setEmailUnlocked(false);
                        setEmailUnlockPassword('');
                        setEmailUnlockError('');
                        setError('');
                        setConfirmed(true);
                    }}
                />
            ) : (
                <>
                    <Modal
                        title={`Edit ${accountTitle}`}
                        size="xl"
                        bodyClassName="bg-slate-50/70 p-5 sm:p-7 lg:p-8"
                        onClose={onClose}
                        isSubmitting={saving}
                        footerActions={
                            <button
                                form="root-record-edit"
                                type="submit"
                                disabled={saving || (accountKind && !details)}
                                className="rounded border border-teal-700 bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                            >
                                {saving ? 'Saving…' : 'Save changes'}
                            </button>
                        }
                    >
                        <div className="space-y-6">
                            <section
                                aria-label="Selected account and update warning"
                                className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50/80 shadow-sm"
                            >
                                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                                    <div className="flex gap-3">
                                        <span
                                            aria-hidden="true"
                                            className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-200 font-bold text-amber-950"
                                        >
                                            !
                                        </span>
                                        <div>
                                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800">
                                                Protected account update
                                            </p>
                                            <h3 className="mt-1 font-bold text-amber-950 normal-case">
                                                Verify this identity before replacing any information.
                                            </h3>
                                        </div>
                                    </div>
                                    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-amber-200 bg-white/70 p-3 text-sm sm:min-w-72">
                                        <div>
                                            <dt className="text-xs font-bold uppercase tracking-wide text-amber-800">
                                                User ID
                                            </dt>
                                            <dd className="mt-0.5 font-mono font-semibold text-amber-950">
                                                {String(record.id)}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs font-bold uppercase tracking-wide text-amber-800">
                                                Selected account
                                            </dt>
                                            <dd className="mt-0.5 font-semibold text-amber-950">{label}</dd>
                                        </div>
                                    </dl>
                                </div>
                                <p className="border-t border-amber-200 px-4 py-3 text-sm leading-6 text-amber-950 sm:px-5">
                                    Saving replaces the current account and personal details. Confirm the user ID and
                                    account holder before continuing.
                                </p>
                            </section>
                            {error && (
                                <p role="alert" className="text-sm font-semibold text-red-700">
                                    {error}
                                </p>
                            )}
                            {facilityManagement}
                            <form id="root-record-edit" onSubmit={save} className="grid gap-5">
                                {accountKind && !details ? (
                                    <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm">
                                        Loading the selected account’s current details…
                                    </section>
                                ) : accountKind ? (
                                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                        <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
                                            <p className="text-sm font-bold text-slate-900">
                                                Account and personal information
                                            </p>
                                            <p className="mt-1 text-sm text-slate-600">
                                                Update the profile fields that appear in the account directory.
                                            </p>
                                        </div>
                                        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                                            <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                                                Display name
                                                <input
                                                    name="displayName"
                                                    defaultValue={String(values.displayName ?? label)}
                                                    className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                />
                                            </label>
                                            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
                                                <label className="grid gap-1 text-sm font-bold">
                                                    First name
                                                    <input
                                                        required
                                                        name="firstName"
                                                        defaultValue={String(values.firstName ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Middle name
                                                    <input
                                                        name="middleName"
                                                        defaultValue={String(values.middleName ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Last name
                                                    <input
                                                        required
                                                        name="lastName"
                                                        defaultValue={String(values.lastName ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                            </div>
                                            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                                                <div className="grid gap-1 text-sm font-bold">
                                                    <label htmlFor="root-directory-email">Email address</label>
                                                    {emailUnlocked ? (
                                                        <>
                                                            <input
                                                                type="hidden"
                                                                name="emailChangeConfirmed"
                                                                value="true"
                                                            />
                                                            <div className="relative">
                                                                <input
                                                                    required
                                                                    id="root-directory-email"
                                                                    type="email"
                                                                    name="email"
                                                                    defaultValue={String(values.email ?? '')}
                                                                    className="w-full rounded border border-amber-400 px-3 py-2 pr-12 font-normal"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEmailUnlocked(false);
                                                                        setEmailUnlockPassword('');
                                                                        setEmailLockHelpOpen(false);
                                                                    }}
                                                                    aria-label="Lock email editing"
                                                                    title="Lock email editing"
                                                                    className="absolute inset-y-1 right-1 grid w-9 place-items-center rounded text-amber-800 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-amber-700"
                                                                >
                                                                    <IconLockOpen
                                                                        aria-hidden="true"
                                                                        className="size-4"
                                                                    />
                                                                </button>
                                                            </div>
                                                            <p className="text-xs font-normal leading-5 text-amber-800">
                                                                Email editing is unlocked for this save only. Recheck
                                                                the address before saving.
                                                            </p>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <input
                                                                type="hidden"
                                                                name="email"
                                                                value={String(values.email ?? '')}
                                                            />
                                                            <div className="relative">
                                                                <input
                                                                    id="root-directory-email"
                                                                    type="email"
                                                                    value={String(values.email ?? '')}
                                                                    disabled
                                                                    className="w-full rounded border border-slate-200 bg-slate-100 px-3 py-2 pr-20 font-normal text-slate-500"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setEmailLockHelpOpen((open) => !open)
                                                                    }
                                                                    onKeyDown={(event) => {
                                                                        if (event.key === 'Escape')
                                                                            setEmailLockHelpOpen(false);
                                                                    }}
                                                                    aria-label="Why is email editing locked?"
                                                                    aria-expanded={emailLockHelpOpen}
                                                                    aria-controls="root-directory-email-lock-help"
                                                                    title="Why is email editing locked?"
                                                                    className="absolute inset-y-1 right-10 grid w-9 place-items-center rounded text-slate-600 hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
                                                                >
                                                                    <IconHelpCircle
                                                                        aria-hidden="true"
                                                                        className="size-4"
                                                                    />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEmailUnlockError('');
                                                                        setEmailLockHelpOpen(false);
                                                                        setConfirmEmailUnlock(true);
                                                                    }}
                                                                    aria-label="Unlock email editing"
                                                                    title="Unlock email editing"
                                                                    className="absolute inset-y-1 right-1 grid w-9 place-items-center rounded text-slate-600 hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700"
                                                                >
                                                                    <IconLock aria-hidden="true" className="size-4" />
                                                                </button>
                                                                {emailLockHelpOpen && (
                                                                    <div
                                                                        id="root-directory-email-lock-help"
                                                                        role="tooltip"
                                                                        className="absolute right-0 top-full z-20 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-3 text-xs font-normal leading-5 text-slate-700 shadow-lg"
                                                                    >
                                                                        Locked to protect account access and identity.
                                                                        Unlocking requires confirmation.
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Mobile number
                                                    <input
                                                        name="mobileNumber"
                                                        defaultValue={String(values.mobileNumber ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                            </div>
                                            <label className="grid gap-1 text-sm font-bold">
                                                Date of birth
                                                <input
                                                    type="date"
                                                    name="dateOfBirth"
                                                    defaultValue={String(values.dateOfBirth ?? '').slice(0, 10)}
                                                    className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold">
                                                Gender
                                                <input type="hidden" name="gender" value={gender} />
                                                <SearchableDropdown
                                                    options={[
                                                        { value: 'male', label: 'Male' },
                                                        { value: 'female', label: 'Female' },
                                                        { value: 'not-specified', label: 'Prefer not to say' },
                                                    ]}
                                                    value={gender}
                                                    onChange={setGender}
                                                    placeholder="Select gender"
                                                    searchPlaceholder="Search gender"
                                                    ariaLabel="Gender"
                                                    required={false}
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                                                Address
                                                <input
                                                    name="address"
                                                    defaultValue={String(values.address ?? '')}
                                                    className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold">
                                                Province
                                                <input type="hidden" name="province" value={locationValues.province} />
                                                <SearchableDropdown
                                                    options={addressOptions.provinces.map((option) => ({
                                                        value: option.name,
                                                        label: option.name,
                                                    }))}
                                                    value={locationValues.province}
                                                    onChange={(province) =>
                                                        setLocationValues((current) => ({
                                                            ...current,
                                                            province,
                                                            cityMunicipality: '',
                                                        }))
                                                    }
                                                    placeholder="Select Province"
                                                    searchPlaceholder="Search Province"
                                                    ariaLabel="Province"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold">
                                                City/Municipality
                                                <input
                                                    type="hidden"
                                                    name="cityMunicipality"
                                                    value={locationValues.cityMunicipality}
                                                />
                                                <SearchableDropdown
                                                    options={addressOptions.municipalities.map((option) => ({
                                                        value: option.name,
                                                        label: option.name,
                                                    }))}
                                                    value={locationValues.cityMunicipality}
                                                    onChange={(cityMunicipality) =>
                                                        setLocationValues((current) => ({
                                                            ...current,
                                                            cityMunicipality,
                                                        }))
                                                    }
                                                    placeholder="Select City/Municipality"
                                                    searchPlaceholder="Search City/Municipality"
                                                    ariaLabel="City/Municipality"
                                                    disabled={!locationValues.province}
                                                    disabledReason="Select a Province First"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold">
                                                Country
                                                <input type="hidden" name="country" value={locationValues.country} />
                                                <SearchableDropdown
                                                    options={countryOptions.map((country) => ({
                                                        value: country.alpha2Code,
                                                        label: country.countryName,
                                                        description: country.alpha2Code,
                                                        searchText: country.alpha2Code,
                                                        selectedDescription: '',
                                                    }))}
                                                    value={locationValues.country}
                                                    onChange={(country) => {
                                                        const matched = countryOptions.find(
                                                            (option) => option.alpha2Code === country,
                                                        );
                                                        setLocationValues((current) => ({
                                                            ...current,
                                                            country,
                                                            nationality: matched?.nationality ?? current.nationality,
                                                        }));
                                                    }}
                                                    placeholder={
                                                        countriesLoading ? 'Loading countries…' : 'Select Country'
                                                    }
                                                    searchPlaceholder="Search Country"
                                                    ariaLabel="Country"
                                                    disabled={countriesLoading}
                                                    disabledReason="Loading Countries"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold">
                                                Nationality
                                                <input
                                                    type="hidden"
                                                    name="nationality"
                                                    value={locationValues.nationality}
                                                />
                                                <SearchableDropdown
                                                    options={nationalityOptions.map((nationality) => ({
                                                        value: nationality,
                                                        label: nationality,
                                                    }))}
                                                    value={locationValues.nationality}
                                                    onChange={(nationality) =>
                                                        setLocationValues((current) => ({ ...current, nationality }))
                                                    }
                                                    placeholder={
                                                        countriesLoading
                                                            ? 'Loading nationalities…'
                                                            : 'Select Nationality'
                                                    }
                                                    searchPlaceholder="Search Nationality"
                                                    ariaLabel="Nationality"
                                                    disabled={countriesLoading}
                                                    disabledReason="Loading Nationalities"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-sm font-bold">
                                                Religion
                                                <input
                                                    name="religion"
                                                    defaultValue={String(values.religion ?? '')}
                                                    className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                />
                                            </label>
                                        </div>
                                    </section>
                                ) : null}
                                {accountKind && details ? (
                                    <section className="overflow-hidden rounded-xl border border-teal-100 bg-white shadow-sm">
                                        <div className="flex gap-3 border-b border-teal-100 bg-teal-50/70 px-4 py-4 sm:px-5">
                                            <span
                                                aria-hidden="true"
                                                className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-700 text-white"
                                            >
                                                <IconLock className="size-5" />
                                            </span>
                                            <div>
                                                <p className="text-sm font-extrabold text-teal-950">Account security</p>
                                                <p className="mt-1 text-sm text-slate-600">
                                                    Set a new password only when this account needs a security reset.
                                                </p>
                                            </div>
                                        </div>
                                        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                                            <PasswordField
                                                label="New password"
                                                name="newPassword"
                                                minLength={8}
                                                disabled={saving}
                                                autoComplete="new-password"
                                            />
                                            <PasswordField
                                                label="Confirm new password"
                                                name="confirmPassword"
                                                minLength={8}
                                                disabled={saving}
                                                autoComplete="new-password"
                                            />
                                            <PasswordField
                                                label="Your current root password (required to set a new password)"
                                                name="currentPassword"
                                                disabled={saving}
                                                autoComplete="current-password"
                                            />
                                        </div>
                                        <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:px-5">
                                            Leave both fields blank to keep the current password. Saving a new password
                                            revokes remembered sessions.
                                        </p>
                                    </section>
                                ) : null}
                                {kind === 'facilities' && (
                                    <>
                                        <label className="grid gap-1 text-sm font-bold">
                                            Facility name
                                            <input
                                                required
                                                name="name"
                                                maxLength={160}
                                                defaultValue={String(record.name ?? '')}
                                                className="rounded border border-slate-300 px-3 py-2 font-normal"
                                            />
                                        </label>
                                        {facilityDetailsError && (
                                            <p className="text-sm text-red-700" role="alert">
                                                {facilityDetailsError} Only the name can be saved until this loads.
                                            </p>
                                        )}
                                        {!facilityDetails && !facilityDetailsError && (
                                            <p className="text-sm text-slate-600" role="status">
                                                Loading facility details…
                                            </p>
                                        )}
                                        {facilityDetails && (
                                            <>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Street address
                                                    <input
                                                        name="streetAddress"
                                                        maxLength={1000}
                                                        defaultValue={String(facilityDetails.address ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Mobile number
                                                    <input
                                                        name="mobileNumber"
                                                        maxLength={14}
                                                        inputMode="tel"
                                                        defaultValue={String(facilityDetails.mobileNumber ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Landline number
                                                    <input
                                                        name="landlineNumber"
                                                        maxLength={14}
                                                        inputMode="tel"
                                                        defaultValue={String(facilityDetails.landlineNumber ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Email address
                                                    <input
                                                        name="emailAddress"
                                                        type="email"
                                                        maxLength={255}
                                                        defaultValue={String(facilityDetails.email ?? '')}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Opening time
                                                    <input
                                                        name="openTime"
                                                        type="time"
                                                        defaultValue={String(facilityDetails.openTime ?? '').slice(
                                                            0,
                                                            5,
                                                        )}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                                <label className="grid gap-1 text-sm font-bold">
                                                    Closing time
                                                    <input
                                                        name="closingTime"
                                                        type="time"
                                                        defaultValue={String(facilityDetails.closingTime ?? '').slice(
                                                            0,
                                                            5,
                                                        )}
                                                        className="rounded border border-slate-300 px-3 py-2 font-normal"
                                                    />
                                                </label>
                                            </>
                                        )}
                                    </>
                                )}
                                {kind === 'appointments' && (
                                    <>
                                        <label className="grid gap-1 text-sm font-bold">
                                            Appointment date
                                            <input
                                                required
                                                type="date"
                                                name="appointmentDate"
                                                defaultValue={String(record.appointmentDate ?? '')}
                                                className="rounded border border-slate-300 px-3 py-2 font-normal"
                                            />
                                        </label>
                                        <label className="grid gap-1 text-sm font-bold">
                                            Appointment time
                                            <input
                                                required
                                                type="time"
                                                name="appointmentTime"
                                                defaultValue={String(record.appointmentTime ?? '').slice(0, 5)}
                                                className="rounded border border-slate-300 px-3 py-2 font-normal"
                                            />
                                        </label>
                                        <p className="text-xs text-slate-600">
                                            Only pending appointments can be rescheduled. Clinical status is managed
                                            through its dedicated actions.
                                        </p>
                                    </>
                                )}
                            </form>
                        </div>
                    </Modal>
                    <ConfirmDialog
                        isOpen={confirmEmailUnlock}
                        title="Unlock email editing?"
                        description="Changing this email can prevent the account holder from signing in, redirect account recovery, and alter an important identity record. Enter your current root password to continue."
                        confirmLabel="Unlock email field"
                        tone="warning"
                        icon="!"
                        confirmDisabled={!emailUnlockPassword || unlockingEmail}
                        onCancel={() => {
                            setConfirmEmailUnlock(false);
                            setEmailUnlockPassword('');
                            setEmailUnlockError('');
                        }}
                        onConfirm={() => void unlockEmailEditing()}
                    >
                        <div className="mt-4 grid gap-3">
                            {emailUnlockError && (
                                <p role="alert" className="text-sm font-semibold text-red-700">
                                    {emailUnlockError}
                                </p>
                            )}
                            <PasswordField
                                label="Your current root password"
                                name="emailUnlockPassword"
                                value={emailUnlockPassword}
                                onChange={(event) => setEmailUnlockPassword(event.target.value)}
                                autoComplete="current-password"
                                disabled={unlockingEmail}
                            />
                        </div>
                    </ConfirmDialog>
                </>
            )}
        </>
    );
}
