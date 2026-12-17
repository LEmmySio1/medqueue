import { useState, type FormEvent } from 'react';
import { request, session } from '../../api.ts';
import { FormLabelText, ListLoadingOverlay, Notice, Pagination, TableSkeletonRows } from '../../shared/components';
import Modal from '../../shared/components/Modal.tsx';
import RootDirectoryHeader from './RootDirectoryHeader.tsx';
import { useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
import RootFacilityManagementTabs from './RootFacilityManagementTabs.tsx';
import { TabbedPanel } from '../../shared/components/TabbedUi.tsx';

/** Lists and creates root-managed facility types. @example <RootFacilityTypes /> */
export default function RootFacilityTypes() {
    const directory = useRootDirectoryRecords('facility-types');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    /** Closes the create dialog when no request is in progress. */
    const closeCreateModal = () => {
        if (submitting) return;
        setIsCreateOpen(false);
        setFormError('');
    };

    /** Validates and submits a new network-wide facility type. @param event The submitted form event. */
    const createFacilityType = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmedName = name.replace(/\s+/g, ' ').trim();
        if (trimmedName.length < 2 || trimmedName.length > 255) {
            setFormError('Enter a facility type name between 2 and 255 characters.');
            return;
        }
        if (description.trim().length > 255) {
            setFormError('Keep the facility description to 255 characters or fewer.');
            return;
        }

        setSubmitting(true);
        setFormError('');
        try {
            await request('/root/facility-types', {
                method: 'POST',
                body: { name: trimmedName, description: description.trim() },
                token: session()!.token,
            });
            setName('');
            setDescription('');
            setIsCreateOpen(false);
            directory.refresh();
        } catch (reason) {
            setFormError(reason instanceof Error ? reason.message : 'Unable to create the facility type.');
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
            searchPlaceholder="Search facility types"
            actions={
                <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="min-h-10 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                    Add New Type
                </button>
            }
        >
            <RootFacilityManagementTabs value="types" />
            <TabbedPanel id="root-facility-management" value="types" selectedValue="types" className="space-y-4">
                {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
                <div className="relative overflow-x-auto rounded border border-slate-200 bg-white shadow-sm">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-bold">
                                    Facility type
                                </th>
                                <th scope="col" className="px-4 py-3 font-bold">
                                    Description
                                </th>
                                <th scope="col" className="px-4 py-3 text-right font-bold">
                                    Facilities using type
                                </th>
                            </tr>
                        </thead>
                        <tbody aria-busy={directory.loading}>
                            {directory.loading && !directory.data.rows.length ? (
                                <TableSkeletonRows columns={3} />
                            ) : directory.data.rows.length ? (
                                directory.data.rows.map((row) => (
                                    <tr key={String(row.id)} className="border-b border-slate-200 last:border-0">
                                        <td className="px-4 py-3 font-semibold text-slate-800">
                                            {String(row.name ?? '')}
                                        </td>
                                        <td className="max-w-xl px-4 py-3 text-slate-700">
                                            {String(row.description ?? '—')}
                                        </td>
                                        <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                                            {String(row.facilityCount ?? 0)}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={3} className="p-8 text-center text-slate-500">
                                        No facility types match this search.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    {directory.loading && directory.data.rows.length > 0 && (
                        <ListLoadingOverlay label="Refreshing facility types" />
                    )}
                </div>
                <Pagination
                    page={directory.page}
                    totalPages={directory.data.totalPages}
                    onPageChange={directory.setPage}
                    totalLabel={`${directory.data.total} total types`}
                />
            </TabbedPanel>
            {isCreateOpen && (
                <Modal
                    title="Add New Facility Type"
                    onClose={closeCreateModal}
                    isSubmitting={submitting}
                    closeLabel="Cancel"
                    footerActions={
                        <button
                            type="submit"
                            form="create-facility-type-form"
                            disabled={submitting}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? 'Adding…' : 'Add Type'}
                        </button>
                    }
                >
                    <form id="create-facility-type-form" className="grid gap-5" onSubmit={createFacilityType}>
                        <p className="text-sm leading-6 text-slate-600">
                            Create a type that root users can assign to facilities across the network.
                        </p>
                        {formError && (
                            <p
                                className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                                role="alert"
                            >
                                {formError}
                            </p>
                        )}
                        <label className="grid gap-2" htmlFor="facility-type-name">
                            <FormLabelText required>Facility type name</FormLabelText>
                            <input
                                id="facility-type-name"
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                maxLength={255}
                                required
                                autoComplete="off"
                                placeholder="e.g., Community Health Center"
                                className="min-h-11 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                            />
                            <span className="text-xs leading-5 text-slate-500">
                                Use a clear, distinct type name. Up to 255 characters.
                            </span>
                        </label>
                        <label className="grid gap-2" htmlFor="facility-type-description">
                            <FormLabelText optional>Facility description</FormLabelText>
                            <textarea
                                id="facility-type-description"
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                                maxLength={255}
                                rows={4}
                                aria-describedby="facility-type-description-help facility-type-description-count"
                                placeholder="Add a short, clear summary of this facility type."
                                className="min-h-28 rounded border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                            />
                            <span className="flex items-center justify-between gap-3 text-xs leading-5 text-slate-500">
                                <span id="facility-type-description-help">
                                    This helps teams distinguish the type when assigning facilities.
                                </span>
                                <span id="facility-type-description-count" className="shrink-0 tabular-nums">
                                    {description.length}/255
                                </span>
                            </span>
                        </label>
                    </form>
                </Modal>
            )}
        </RootDirectoryHeader>
    );
}
