import { useState } from 'react';
import { Notice, TableActionButton } from '../../shared/components';
import RootDirectoryDeleteDialog from './RootDirectoryDeleteDialog.tsx';
import RootDirectoryRestoreDialog from './RootDirectoryRestoreDialog.tsx';
import RootDirectoryHeader from './RootDirectoryHeader.tsx';
import RootPagination from './shared/RootPagination.tsx';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
import RootRecordEditDialog from './RootRecordEditDialog.tsx';
import { TabbedUi } from '../../shared/components/TabbedUi.tsx';

/** Lists root-managed staff accounts across all facilities. @example <RootStaff /> */
export default function RootStaff() {
    const [status, setStatus] = useState<'active' | 'inactive'>('active');
    const directory = useRootDirectoryRecords('staff', { active: String(status === 'active') });
    const [editing, setEditing] = useState<RootDirectoryRow | null>(null);
    const [deleting, setDeleting] = useState<RootDirectoryRow | null>(null);
    const [restoring, setRestoring] = useState<RootDirectoryRow | null>(null);
    return (
        <RootDirectoryHeader
            title="Staff"
            description="Manage active and retired staff accounts across the care network."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
        >
            <TabbedUi
                id="root-staff-status"
                label="Staff account status"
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
                title="Staff"
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                hiddenColumns={status === 'inactive' ? ['isActive', 'facilityCount'] : ['isActive']}
                renderActions={(row) =>
                    status === 'inactive' ? (
                        <>
                            <TableActionButton variant="info" onClick={() => setEditing(row)}>
                                Edit
                            </TableActionButton>
                            <TableActionButton variant="success" onClick={() => setRestoring(row)}>
                                Restore
                            </TableActionButton>
                        </>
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
            <RootRecordEditDialog
                key={String(editing?.id ?? '')}
                kind="staff"
                record={editing}
                onClose={() => setEditing(null)}
                onUpdated={directory.refresh}
            />
            <RootDirectoryDeleteDialog
                kind="staff"
                record={deleting}
                onClose={() => setDeleting(null)}
                onDeleted={directory.refresh}
            />
            <RootDirectoryRestoreDialog
                kind="staff"
                record={restoring}
                onClose={() => setRestoring(null)}
                onRestored={directory.refresh}
            />
        </RootDirectoryHeader>
    );
}
