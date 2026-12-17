import { useState, type FormEvent } from 'react';
import { IconPlus } from '@tabler/icons-react';
import RootDirectoryDetailsModal from './RootDirectoryDetailsModal';
import RootDirectoryHeader from './RootDirectoryHeader';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import { request, session } from '../../api.ts';
import Modal from '../../shared/components/Modal';
import { FormLabelText, Notice } from '../../shared/components';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
/** Lists all clinical specializations for root users. @example <RootSpecializations /> */
export default function RootSpecializations() {
    /**
     * Stores directory for the current UI state or rendering flow.
     * @type {{ data: { rows: RootDirectoryRow[]; page: number; total: number; totalPages: number; }; error: string; errorTone: "danger" | "warning"; loading: boolean; page: number; pageSize: number; query: string; refresh: () => void; setPage: import("react").Dispatch<import("react").SetStateAction<number>>; setPageSize: import("react").Dispatch<import("react").SetStateAction<number>>; setQuery: (value: string) => void; sortDirection: "desc" | "asc"; sortKey: string; sortedRows: RootDirectoryRow[]; sortBy: (key: string) => void; }}
     * @example
     * const directory = value;
     */

    const directory = useRootDirectoryRecords('specializations');

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[RootDirectoryRow | null, import("react").Dispatch<import("react").SetStateAction<RootDirectoryRow | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<RootDirectoryRow | null>(null);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const closeCreateModal = () => {
        if (submitting) return;
        setIsCreateOpen(false);
        setFormError('');
    };

    const createSpecialization = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmedName = name.replace(/\s+/g, ' ').trim();
        if (trimmedName.length < 2 || trimmedName.length > 120) {
            setFormError('Enter a specialization name between 2 and 120 characters.');
            return;
        }
        if (description.trim().length > 1000) {
            setFormError('Keep the description to 1,000 characters or fewer.');
            return;
        }

        setSubmitting(true);
        setFormError('');
        try {
            await request('/root/specializations', {
                method: 'POST',
                body: { name: trimmedName, description: description.trim() },
                token: session()!.token,
            });
            setName('');
            setDescription('');
            setIsCreateOpen(false);
            directory.refresh();
        } catch (reason) {
            setFormError(reason instanceof Error ? reason.message : 'Unable to create the specialization.');
        } finally {
            setSubmitting(false);
        }
    };
    return (
        <RootDirectoryHeader
            title="Specializations"
            description="The complete catalog of doctor specializations."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
            actions={
                <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="min-h-10 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                    Add Specialization
                </button>
            }
        >
            {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
            <RootDirectoryTable
                rows={directory.sortedRows}
                loading={directory.loading}
                title="Specializations"
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                onSelect={setSelected}
            />
            <RootPagination directory={directory} />
            {selected && (
                <RootDirectoryDetailsModal
                    record={selected}
                    title="Specializations"
                    onClose={() => setSelected(null)}
                />
            )}
            {isCreateOpen && (
                <Modal
                    title="Add Specialization"
                    onClose={closeCreateModal}
                    isSubmitting={submitting}
                    closeLabel="Cancel"
                    headerPrefix={
                        <span
                            aria-hidden="true"
                            className="grid size-9 shrink-0 place-items-center rounded bg-teal-50 text-teal-700"
                        >
                            <IconPlus className="size-5" />
                        </span>
                    }
                    footerActions={
                        <button
                            type="submit"
                            form="create-specialization-form"
                            disabled={submitting}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? 'Adding…' : 'Add Specialization'}
                        </button>
                    }
                >
                    <form id="create-specialization-form" className="grid gap-5" onSubmit={createSpecialization}>
                        <p className="text-pretty text-sm leading-6 text-slate-600">
                            Create a shared specialty for doctors throughout the MedQueue network.
                        </p>
                        {formError && (
                            <p
                                className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                                role="alert"
                            >
                                {formError}
                            </p>
                        )}
                        <label className="grid gap-2" htmlFor="specialization-name">
                            <FormLabelText required>Specialization name</FormLabelText>
                            <input
                                id="specialization-name"
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                maxLength={120}
                                required
                                autoComplete="off"
                                aria-describedby="specialization-name-help"
                                placeholder="e.g., Family Medicine"
                                className="min-h-11 rounded border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400"
                            />
                            <span id="specialization-name-help" className="text-xs leading-5 text-slate-500">
                                Use the recognized clinical specialty name. Up to 120 characters.
                            </span>
                        </label>
                        <label className="grid gap-2" htmlFor="specialization-description">
                            <FormLabelText optional>Description</FormLabelText>
                            <textarea
                                id="specialization-description"
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                                maxLength={1000}
                                rows={4}
                                aria-describedby="specialization-description-help specialization-description-count"
                                placeholder="Add a short, clear summary of the specialty."
                                className="min-h-28 rounded border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                            />
                            <span className="flex items-center justify-between gap-3 text-xs leading-5 text-slate-500">
                                <span id="specialization-description-help">
                                    This helps teams identify the right care area.
                                </span>
                                <span id="specialization-description-count" className="shrink-0 tabular-nums">
                                    {description.length}/1,000
                                </span>
                            </span>
                        </label>
                    </form>
                </Modal>
            )}
        </RootDirectoryHeader>
    );
}
