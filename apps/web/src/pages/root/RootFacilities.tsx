import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog, EmailAddress, LoadingState, Notice, TableActionButton } from '../../shared/components';
import SearchableDropdown from '../../shared/components/SearchableDropdown.tsx';
import Modal from '../../shared/components/Modal.tsx';
import { request, session } from '../../api.ts';
import RootDirectoryHeader from './RootDirectoryHeader';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
import RootRecordEditDialog from './RootRecordEditDialog.tsx';
import RootFacilityManagementTabs from './RootFacilityManagementTabs.tsx';
import { TabbedPanel } from '../../shared/components/TabbedUi.tsx';

/** Lists all registered facilities for root users. @example <RootFacilities /> */
export default function RootFacilities() {
    /**
     * Stores directory for the current UI state or rendering flow.
     * @type {{ data: { rows: RootDirectoryRow[]; page: number; total: number; totalPages: number; }; error: string; errorTone: 'danger' | 'warning'; loading: boolean; page: number; pageSize: number; query: string; refresh: () => void; setPage: import('react').Dispatch<import('react').SetStateAction<number>>; setPageSize: import('react').Dispatch<import('react').SetStateAction<number>>; setQuery: (value: string) => void; sortDirection: 'desc' | 'asc'; sortKey: string; sortedRows: RootDirectoryRow[]; sortBy: (key: string) => void; }}
     * @example
     * const directory = value;
     */

    const directory = useRootDirectoryRecords('facilities');

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[RootDirectoryRow | null, import('react').Dispatch<import('react').SetStateAction<RootDirectoryRow | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const navigate = useNavigate();
    const [editing, setEditing] = useState<RootDirectoryRow | null>(null);
    const [facilityToOpen, setFacilityToOpen] = useState<RootDirectoryRow | null>(null);
    const [creating, setCreating] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [provinceId, setProvinceId] = useState('');
    const [organizationId, setOrganizationId] = useState('');
    const [facilityTypeId, setFacilityTypeId] = useState('');
    const [municipalityId, setMunicipalityId] = useState('');
    const [barangayId, setBarangayId] = useState('');
    const [options, setOptions] = useState<Record<string, Array<{ id: number; name: string }>>>({});

    /**
     * Stores [opening Facility Id, set Opening Facility Id] for the current UI state or rendering flow.
     * @type {[string | null, import('react').Dispatch<import('react').SetStateAction<string | null>>]}
     * @example
     * const [openingFacilityId, setOpeningFacilityId] = value;
     */

    const [openingFacilityId, setOpeningFacilityId] = useState<string | null>(null);

    /**
     * Performs the open Admin Portal operation.
     * @param facilityId - unknown, used as input for facility Id.
     * @returns (facilityId: unknown) => Promise<void>, the result of the operation.
     * @example
     * openAdminPortal()
     */

    const openAdminPortal = async (facilityId: unknown) => {
        if (openingFacilityId) return;

        /**
         * Stores id for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const id = value;
         */

        const id = String(facilityId);
        setOpeningFacilityId(id);
        sessionStorage.setItem('medqueue_active_facility', id);
        await Promise.all([
            import('../../shared/layouts/AdminDashboardLayout.tsx'),
            import('../admin/AdminDashboardHome.tsx'),
        ]);
        window.location.assign(`/admin?facilityId=${encodeURIComponent(id)}`);
    };
    useEffect(() => {
        if (!creating) return;
        request<{ data: Record<string, Array<{ id: number; name: string }>> }>(
            `/root/facility-form-options?${new URLSearchParams({ provinceId, municipalityId })}`,
            { token: session()?.token },
        )
            .then((result) => setOptions(result.data))
            .catch((reason: Error) => setFormError(reason.message));
    }, [creating, municipalityId, provinceId]);
    const createFacility = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitting) return;
        if (!organizationId || !facilityTypeId) {
            setFormError('Select an organization and a facility type.');
            return;
        }
        setSubmitting(true);
        setFormError('');
        const data = {
            ...Object.fromEntries(new FormData(event.currentTarget)),
            organizationId,
            facilityTypeId,
            provinceId,
            municipalityId,
            barangayId,
        };
        try {
            await request('/root/facilities', { method: 'POST', token: session()?.token, body: data });
            setCreating(false);
            setOrganizationId('');
            setFacilityTypeId('');
            directory.refresh();
        } catch (reason) {
            setFormError(reason instanceof Error ? reason.message : 'Unable to create facility.');
        } finally {
            setSubmitting(false);
        }
    };
    return (
        <RootDirectoryHeader
            title="Facility Management"
            description="Manage facilities and the shared facility type catalog across the MedQueue network."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
            searchPlaceholder="Search facilities"
            actions={
                <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="min-h-10 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
                >
                    Add New Facility
                </button>
            }
        >
            <RootFacilityManagementTabs value="facilities" />
            <TabbedPanel
                id="root-facility-management"
                value="facilities"
                selectedValue="facilities"
                className="space-y-4"
            >
                {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
                <RootDirectoryTable
                    rows={directory.sortedRows}
                    loading={directory.loading}
                    title="Facilities"
                    sortKey={directory.sortKey}
                    sortDirection={directory.sortDirection}
                    onSort={directory.sortBy}
                    onSelect={(row) => navigate(`/root/facilities/${String(row.id)}`)}
                    renderCell={(key, row) =>
                        key === 'email' && typeof row[key] === 'string' ? (
                            <EmailAddress email={row[key]} />
                        ) : key === 'isActive' ? (
                            <span
                                aria-label={row[key] ? 'Active' : 'Inactive'}
                                className={`inline-block size-3 rounded-full ${row[key] ? 'bg-emerald-500' : 'bg-red-500'}`}
                                title={row[key] ? 'Active' : 'Inactive'}
                            />
                        ) : undefined
                    }
                    renderActions={(row) => (
                        <>
                            <TableActionButton variant="info" onClick={() => setEditing(row)}>
                                Edit
                            </TableActionButton>
                            <TableActionButton
                                variant="primary"
                                onClick={() => setFacilityToOpen(row)}
                                disabled={Boolean(openingFacilityId === String(row.id))}
                                className="grow"
                            >
                                {openingFacilityId === String(row.id) ? 'Opening...' : 'Admin Portal'}
                            </TableActionButton>
                        </>
                    )}
                />
                <RootPagination directory={directory} />
            </TabbedPanel>
            <RootRecordEditDialog
                kind="facilities"
                record={editing}
                onClose={() => setEditing(null)}
                onUpdated={directory.refresh}
            />
            <ConfirmDialog
                isOpen={Boolean(facilityToOpen)}
                title="Enter facility admin portal?"
                description={`You are about to enter ${String(facilityToOpen?.name ?? 'this facility')} as an administrator. This switches your active facility context.`}
                confirmLabel="Enter admin portal"
                tone="warning"
                icon="!"
                onCancel={() => setFacilityToOpen(null)}
                onConfirm={() => {
                    if (!facilityToOpen) return;
                    setFacilityToOpen(null);
                    void openAdminPortal(facilityToOpen.id);
                }}
            >
                <p className="portal-alert portal-alert--warning mt-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm font-bold text-amber-950">
                    Important: do not view, add, edit, or delete facility data unless you have a valid request to do so.
                </p>
            </ConfirmDialog>
            {openingFacilityId && (
                <div
                    className="portal-loading-overlay fixed inset-0 z-[300] grid place-items-center"
                    role="status"
                    aria-live="polite"
                    aria-label="Opening admin portal"
                >
                    <LoadingState label="Opening Admin Portal" />
                </div>
            )}
            {creating && (
                <Modal
                    title="Add New Facility"
                    size="large"
                    onClose={() => !submitting && setCreating(false)}
                    isSubmitting={submitting}
                    closeLabel="Cancel"
                    footerActions={
                        <button
                            form="create-facility"
                            type="submit"
                            disabled={submitting}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
                        >
                            {submitting ? 'Adding…' : 'Add Facility'}
                        </button>
                    }
                >
                    <form id="create-facility" onSubmit={createFacility} className="grid gap-5">
                        <div>
                            <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                Facility profile
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                                Set identity, contact, operating hours, and the verified Philippine address.
                            </p>
                        </div>
                        {formError && <Notice tone="danger">{formError}</Notice>}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="grid gap-1 text-sm font-bold">
                                Facility name
                                <input name="name" required placeholder="e.g., San Isidro Health Center" />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Organization
                                <SearchableDropdown
                                    options={(options.organizations ?? []).map((item) => ({
                                        value: String(item.id),
                                        label: item.name,
                                    }))}
                                    value={organizationId}
                                    onChange={setOrganizationId}
                                    placeholder="Select organization"
                                    searchPlaceholder="Search Organizations"
                                    ariaLabel="Organization"
                                    disabled={submitting}
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Facility type
                                <SearchableDropdown
                                    options={(options.facilityTypes ?? []).map((item) => ({
                                        value: String(item.id),
                                        label: item.name,
                                    }))}
                                    value={facilityTypeId}
                                    onChange={setFacilityTypeId}
                                    placeholder="Select facility type"
                                    searchPlaceholder="Search Facility Types"
                                    ariaLabel="Facility type"
                                    disabled={submitting}
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Email address
                                <input name="emailAddress" type="email" required placeholder="facility@example.org" />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Mobile number
                                <input name="mobileNumber" required />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Landline number
                                <input name="landlineNumber" required />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Open time
                                <input name="openTime" type="time" required />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Closing time
                                <input name="closingTime" type="time" required />
                            </label>
                        </div>
                        <fieldset className="grid gap-4 rounded border border-teal-100 bg-teal-50/40 p-4 sm:grid-cols-2">
                            <legend className="px-1 text-sm font-extrabold text-teal-900">Address</legend>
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
                                City or municipality
                                <SearchableDropdown
                                    options={(options.municipalities ?? []).map((item) => ({
                                        value: String(item.id),
                                        label: item.name,
                                    }))}
                                    value={municipalityId}
                                    disabled={!provinceId}
                                    onChange={(value) => {
                                        setMunicipalityId(value);
                                        setBarangayId('');
                                    }}
                                    placeholder="Select City/Municipality"
                                    searchPlaceholder="Search Cities and Municipalities"
                                    ariaLabel="City/Municipality"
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
                                    disabled={!municipalityId}
                                    disabledReason="Select a City/Municipality First"
                                />
                            </label>
                            <label className="grid gap-1 text-sm font-bold">
                                Street address
                                <input name="streetAddress" required placeholder="Building, street, or sitio" />
                            </label>
                        </fieldset>
                    </form>
                </Modal>
            )}
        </RootDirectoryHeader>
    );
}
