import { useState } from 'react';
import RootDirectoryDetailsModal from './RootDirectoryDetailsModal';
import RootDirectoryHeader from './RootDirectoryHeader';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import { Notice, TableActionButton } from '../../shared/components';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
import RootDirectoryDeleteDialog from './RootDirectoryDeleteDialog.tsx';
import RootDirectoryRestoreDialog from './RootDirectoryRestoreDialog.tsx';
import RootRecordEditDialog from './RootRecordEditDialog.tsx';
import { TabbedUi } from '../../shared/components/TabbedUi.tsx';
import RootUserCreateModal from './RootUserCreateModal.tsx';
import SearchableDropdown from '../../shared/components/SearchableDropdown.tsx';
/** Lists all user accounts for root users. @example <RootUsers /> */
export default function RootUsers() {
    const [status, setStatus] = useState<'active' | 'inactive'>('active');
    const [userType, setUserType] = useState('');
    /**
     * Stores directory for the current UI state or rendering flow.
     * @type {{ data: { rows: RootDirectoryRow[]; page: number; total: number; totalPages: number; }; error: string; errorTone: "danger" | "warning"; loading: boolean; page: number; pageSize: number; query: string; refresh: () => void; setPage: import("react").Dispatch<import("react").SetStateAction<number>>; setPageSize: import("react").Dispatch<import("react").SetStateAction<number>>; setQuery: (value: string) => void; sortDirection: "desc" | "asc"; sortKey: string; sortedRows: RootDirectoryRow[]; sortBy: (key: string) => void; }}
     * @example
     * const directory = value;
     */

    const directory = useRootDirectoryRecords('users', {
        active: String(status === 'active'),
        ...(userType ? { role: userType } : {}),
    });

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[RootDirectoryRow | null, import("react").Dispatch<import("react").SetStateAction<RootDirectoryRow | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<RootDirectoryRow | null>(null);
    const [editing, setEditing] = useState<RootDirectoryRow | null>(null);
    const [deleting, setDeleting] = useState<RootDirectoryRow | null>(null);
    const [restoring, setRestoring] = useState<RootDirectoryRow | null>(null);
    const [creating, setCreating] = useState(false);
    const changeStatus = (nextStatus: 'active' | 'inactive') => {
        setStatus(nextStatus);
        setSelected(null);
        setEditing(null);
        setDeleting(null);
        setRestoring(null);
    };
    return (
        <RootDirectoryHeader
            title="Users"
            description="Manage active and retired application accounts."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
            actions={
                <div className="flex flex-wrap items-center gap-3">
                    <SearchableDropdown
                        options={[
                            { value: 'admin', label: 'Administrator' },
                            { value: 'doctor', label: 'Doctor' },
                            { value: 'nurse', label: 'Nurse' },
                            { value: 'staff', label: 'Staff' },
                            { value: 'patient', label: 'Patient' },
                            { value: 'root', label: 'Root' },
                        ]}
                        value={userType}
                        onChange={setUserType}
                        placeholder="All user types"
                        searchPlaceholder="Search user types"
                        ariaLabel="Filter by user type"
                        required={false}
                        emptyOptionLabel="All user types"
                        triggerClassName="min-h-10 min-w-48"
                    />
                    <button
                        type="button"
                        onClick={() => setCreating(true)}
                        className="min-h-10 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        Add User
                    </button>
                </div>
            }
        >
            <TabbedUi
                id="root-users-status"
                label="User account status"
                value={status}
                onChange={changeStatus}
                className="mb-4"
                items={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' },
                ]}
            />
            {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
            <RootDirectoryTable
                rows={directory.sortedRows}
                loading={directory.loading}
                title="Users"
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                hiddenColumns={['isActive']}
                onSelect={setSelected}
                renderActions={(row) =>
                    status === 'inactive' ? (
                        <TableActionButton variant="success" onClick={() => setRestoring(row)}>
                            Restore
                        </TableActionButton>
                    ) : (
                        <>
                            <TableActionButton variant="info" onClick={() => setEditing(row)}>
                                Edit
                            </TableActionButton>
                            <TableActionButton variant="danger" onClick={() => setDeleting(row)}>
                                Delete
                            </TableActionButton>
                        </>
                    )
                }
            />
            <RootPagination directory={directory} />
            {selected && (
                <RootDirectoryDetailsModal record={selected} title="Users" onClose={() => setSelected(null)} />
            )}
            <RootRecordEditDialog
                key={String(editing?.id ?? '')}
                kind="users"
                record={editing}
                onClose={() => setEditing(null)}
                onUpdated={directory.refresh}
            />
            <RootDirectoryDeleteDialog
                kind="users"
                record={deleting}
                onClose={() => setDeleting(null)}
                onDeleted={directory.refresh}
            />
            <RootDirectoryRestoreDialog
                kind="users"
                record={restoring}
                onClose={() => setRestoring(null)}
                onRestored={directory.refresh}
            />
            {creating && <RootUserCreateModal onClose={() => setCreating(false)} onCreated={directory.refresh} />}
        </RootDirectoryHeader>
    );
}
