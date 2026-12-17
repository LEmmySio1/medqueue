import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Notice, TableActionButton } from '../../shared/components';
import RootDirectoryHeader from './RootDirectoryHeader';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
import RootRecordEditDialog from './RootRecordEditDialog.tsx';
import RootDirectoryDeleteDialog from './RootDirectoryDeleteDialog.tsx';
import RootDirectoryRestoreDialog from './RootDirectoryRestoreDialog.tsx';
import { TabbedUi } from '../../shared/components/TabbedUi.tsx';

/** Lists all patient accounts for root users. @example <RootPatients /> */
export default function RootPatients() {
    const [status, setStatus] = useState<'active' | 'inactive'>('active');
    /**
     * Stores directory for the current UI state or rendering flow.
     * @type {{ data: { rows: import("./shared/rootDirectoryData.ts").RootDirectoryRow[]; page: number; total: number; totalPages: number; }; error: string; errorTone: "danger" | "warning"; loading: boolean; page: number; pageSize: number; query: string; refresh: () => void; setPage: import("react").Dispatch<import("react").SetStateAction<number>>; setPageSize: import("react").Dispatch<import("react").SetStateAction<number>>; setQuery: (value: string) => void; sortDirection: "desc" | "asc"; sortKey: string; sortedRows: import("./shared/rootDirectoryData.ts").RootDirectoryRow[]; sortBy: (key: string) => void; }}
     * @example
     * const directory = value;
     */

    const directory = useRootDirectoryRecords('patients', { active: String(status === 'active') });

    /**
     * Stores navigate for the current UI state or rendering flow.
     * @type {import("react-router-dom").NavigateFunction}
     * @example
     * const navigate = value;
     */

    const navigate = useNavigate();
    const [editing, setEditing] = useState<RootDirectoryRow | null>(null);
    const [deleting, setDeleting] = useState<RootDirectoryRow | null>(null);
    const [restoring, setRestoring] = useState<RootDirectoryRow | null>(null);
    return (
        <RootDirectoryHeader
            title="Patients"
            description="Manage active and retired patient accounts across the care network."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
        >
            <TabbedUi
                id="root-patients-status"
                label="Patient account status"
                value={status}
                onChange={setStatus}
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
                title="Patients"
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                onSelect={status === 'active' ? (row) => navigate(`/root/patients/${row.id}`) : undefined}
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
            <RootDirectoryDeleteDialog
                kind="patients"
                record={deleting}
                onClose={() => setDeleting(null)}
                onDeleted={directory.refresh}
            />
            <RootDirectoryRestoreDialog
                kind="patients"
                record={restoring}
                onClose={() => setRestoring(null)}
                onRestored={directory.refresh}
            />
            <RootPagination directory={directory} />
            <RootRecordEditDialog
                key={String(editing?.id ?? '')}
                kind="patients"
                record={editing}
                onClose={() => setEditing(null)}
                onUpdated={directory.refresh}
            />
        </RootDirectoryHeader>
    );
}
