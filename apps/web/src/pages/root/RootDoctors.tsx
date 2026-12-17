import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import { Notice, TableActionButton } from '../../shared/components';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
import RootRecordEditDialog from './RootRecordEditDialog.tsx';
import RootDirectoryDeleteDialog from './RootDirectoryDeleteDialog.tsx';
import RootDirectoryRestoreDialog from './RootDirectoryRestoreDialog.tsx';
/** Lists all doctor accounts for root users. @example <RootDoctors /> */
export default function RootDoctors({
    queryOverride,
    onLoadingChange,
    active = true,
}: {
    queryOverride?: string;
    onLoadingChange?: (loading: boolean) => void;
    active?: boolean;
}) {
    /**
     * Stores directory for the current UI state or rendering flow.
     * @type {{ data: { rows: RootDirectoryRow[]; page: number; total: number; totalPages: number; }; error: string; errorTone: "danger" | "warning"; loading: boolean; page: number; pageSize: number; query: string; refresh: () => void; setPage: import("react").Dispatch<import("react").SetStateAction<number>>; setPageSize: import("react").Dispatch<import("react").SetStateAction<number>>; setQuery: (value: string) => void; sortDirection: "desc" | "asc"; sortKey: string; sortedRows: RootDirectoryRow[]; sortBy: (key: string) => void; }}
     * @example
     * const directory = value;
     */

    const directory = useRootDirectoryRecords(
        'doctors',
        { active: String(active) },
        undefined,
        undefined,
        queryOverride,
    );
    useEffect(() => onLoadingChange?.(directory.loading), [directory.loading, onLoadingChange]);

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[RootDirectoryRow | null, import("react").Dispatch<import("react").SetStateAction<RootDirectoryRow | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const navigate = useNavigate();
    const [editing, setEditing] = useState<RootDirectoryRow | null>(null);
    const [deleting, setDeleting] = useState<RootDirectoryRow | null>(null);
    const [restoring, setRestoring] = useState<RootDirectoryRow | null>(null);
    return (
        <div className="space-y-4">
            {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
            <RootDirectoryTable
                rows={directory.sortedRows}
                loading={directory.loading}
                title={active ? 'Doctors' : 'Inactive doctors'}
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                hiddenColumns={active ? ['isActive'] : ['isActive', 'facilityCount']}
                onSelect={active ? (row) => navigate(`/root/doctors/${row.id}`) : undefined}
                renderActions={(row) =>
                    !active ? (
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
            <RootDirectoryDeleteDialog
                kind="doctors"
                record={deleting}
                onClose={() => setDeleting(null)}
                onDeleted={directory.refresh}
            />
            <RootDirectoryRestoreDialog
                kind="doctors"
                record={restoring}
                onClose={() => setRestoring(null)}
                onRestored={directory.refresh}
            />
            <RootPagination directory={directory} />
            <RootRecordEditDialog
                key={String(editing?.id ?? '')}
                kind="doctors"
                record={editing}
                onClose={() => setEditing(null)}
                onUpdated={directory.refresh}
            />
        </div>
    );
}
