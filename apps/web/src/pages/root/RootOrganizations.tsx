import { type FormEvent, useEffect, useState } from 'react';
import { FormLabelText, Notice } from '../../shared/components';
import Modal from '../../shared/components/Modal.tsx';
import SearchableDropdown from '../../shared/components/SearchableDropdown.tsx';
import { request, session } from '../../api.ts';
import RootDirectoryHeader from './RootDirectoryHeader.tsx';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import { useRootDirectoryRecords } from './shared/rootDirectoryData.ts';

/** Lists root-managed organizations and creates the contact records needed before facilities can be registered. */
export default function RootOrganizations() {
    const directory = useRootDirectoryRecords('organizations');
    const [creating, setCreating] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [provinceId, setProvinceId] = useState('');
    const [organizationType, setOrganizationType] = useState('');
    const [municipalityId, setMunicipalityId] = useState('');
    const [barangayId, setBarangayId] = useState('');
    const [options, setOptions] = useState<Record<string, Array<{ id: number; name: string }>>>({});

    useEffect(() => {
        if (!creating) return;
        request<{ data: Record<string, Array<{ id: number; name: string }>> }>(
            `/root/facility-form-options?${new URLSearchParams({ provinceId, municipalityId })}`,
            { token: session()?.token },
        )
            .then((result) => setOptions(result.data))
            .catch((reason: Error) => setFormError(reason.message));
    }, [creating, municipalityId, provinceId]);

    const createOrganization = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitting) return;
        if (!organizationType) {
            setFormError('Select an organization type.');
            return;
        }
        setSubmitting(true);
        setFormError('');
        try {
            const province = options.provinces?.find((item) => String(item.id) === provinceId)?.name ?? '';
            const municipality = options.municipalities?.find((item) => String(item.id) === municipalityId)?.name ?? '';
            const barangay = options.barangays?.find((item) => String(item.id) === barangayId)?.name ?? '';
            await request('/root/organizations', {
                method: 'POST',
                token: session()?.token,
                body: {
                    ...Object.fromEntries(new FormData(event.currentTarget)),
                    organizationType,
                    contactProvince: province,
                    contactMunicipalityOrCity: municipality,
                    contactBarangay: barangay,
                },
            });
            setCreating(false);
            setOrganizationType('');
            directory.refresh();
        } catch (reason) {
            setFormError(reason instanceof Error ? reason.message : 'Unable to add organization.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <RootDirectoryHeader
            title="Organizations"
            description="Manage the organizations that operate facilities across the MedQueue network."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
            searchPlaceholder="Search organizations"
            actions={
                <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="min-h-10 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                    Add Organization
                </button>
            }
        >
            {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
            <RootDirectoryTable
                rows={directory.sortedRows}
                loading={directory.loading}
                title="Organizations"
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                renderCell={(key, row) =>
                    key === 'facilityCount' ? (
                        <span className="font-semibold text-slate-900">
                            {Number(row[key] ?? 0)} {Number(row[key] ?? 0) === 1 ? 'facility' : 'facilities'}
                        </span>
                    ) : undefined
                }
            />
            <RootPagination directory={directory} />
            {creating && (
                <Modal
                    title="Add Organization"
                    size="large"
                    onClose={() => !submitting && setCreating(false)}
                    isSubmitting={submitting}
                    closeLabel="Cancel"
                    footerActions={
                        <button
                            form="create-organization"
                            type="submit"
                            disabled={submitting}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? 'Adding…' : 'Add Organization'}
                        </button>
                    }
                >
                    <form id="create-organization" onSubmit={createOrganization} className="grid gap-5">
                        <div>
                            <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                Organization profile
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                                Add a verified operating organization before assigning facilities to it.
                            </p>
                        </div>
                        {formError && <Notice tone="danger">{formError}</Notice>}
                        <div className="grid gap-4 md:grid-cols-2">
                            <label className="grid gap-1 text-sm font-bold">
                                Organization name
                                <input
                                    name="name"
                                    required
                                    maxLength={255}
                                    placeholder="e.g., North Luzon Care Network"
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Organization type
                                <SearchableDropdown
                                    options={[
                                        { value: 'public', label: 'Public' },
                                        { value: 'private', label: 'Private' },
                                        { value: 'non-profit', label: 'Non-profit' },
                                    ]}
                                    value={organizationType}
                                    onChange={setOrganizationType}
                                    placeholder="Select organization type"
                                    searchPlaceholder="Search Types"
                                    ariaLabel="Organization type"
                                    disabled={submitting}
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Contact email
                                <input
                                    name="contactEmail"
                                    type="email"
                                    required
                                    maxLength={255}
                                    placeholder="contact@example.org"
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Contact number
                                <input
                                    name="contactNumber"
                                    required
                                    minLength={7}
                                    maxLength={14}
                                    placeholder="09XXXXXXXXX"
                                />
                            </label>
                            <fieldset className="grid gap-4 rounded border border-teal-100 bg-teal-50/40 p-4 md:col-span-2 md:grid-cols-2">
                                <legend className="px-1 text-sm font-extrabold text-teal-900">Contact address</legend>
                                <label className="grid gap-1 text-sm font-bold">
                                    Province
                                    <SearchableDropdown
                                        options={(options.provinces ?? []).map((item) => ({
                                            value: String(item.id),
                                            label: item.name,
                                        }))}
                                        value={provinceId}
                                        onChange={(value) => {
                                            setProvinceId(value);
                                            setMunicipalityId('');
                                            setBarangayId('');
                                        }}
                                        placeholder="Select Province"
                                        searchPlaceholder="Search Provinces"
                                        ariaLabel="Province"
                                        disabled={submitting}
                                    />
                                </label>
                                <label className="grid gap-1 text-sm font-bold">
                                    Municipality or city
                                    <SearchableDropdown
                                        options={(options.municipalities ?? []).map((item) => ({
                                            value: String(item.id),
                                            label: item.name,
                                        }))}
                                        value={municipalityId}
                                        onChange={(value) => {
                                            setMunicipalityId(value);
                                            setBarangayId('');
                                        }}
                                        placeholder="Select City/Municipality"
                                        searchPlaceholder="Search Cities and Municipalities"
                                        ariaLabel="City/Municipality"
                                        disabled={!provinceId || submitting}
                                        disabledReason="Select a Province First"
                                    />
                                </label>
                                <label className="grid gap-1 text-sm font-bold">
                                    Barangay
                                    <SearchableDropdown
                                        options={(options.barangays ?? []).map((item) => ({
                                            value: String(item.id),
                                            label: item.name,
                                        }))}
                                        value={barangayId}
                                        onChange={setBarangayId}
                                        placeholder="Select Barangay"
                                        searchPlaceholder="Search Barangays"
                                        ariaLabel="Barangay"
                                        disabled={!municipalityId || submitting}
                                        disabledReason="Select a City/Municipality First"
                                    />
                                </label>
                                <label className="grid gap-1 text-sm font-bold">
                                    Address line 1
                                    <input
                                        name="contactAddress1"
                                        required
                                        minLength={2}
                                        maxLength={1000}
                                        autoComplete="address-line1"
                                        placeholder="Building, street, or subdivision"
                                    />
                                </label>
                                <label className="grid gap-1 text-sm font-bold md:col-span-2">
                                    <FormLabelText optional>Address line 2</FormLabelText>
                                    <input
                                        name="contactAddress2"
                                        maxLength={1000}
                                        autoComplete="address-line2"
                                        placeholder="Unit, floor, landmark, or other details"
                                    />
                                </label>
                            </fieldset>
                        </div>
                    </form>
                </Modal>
            )}
        </RootDirectoryHeader>
    );
}
