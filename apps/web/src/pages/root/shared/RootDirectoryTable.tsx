import { session } from '../../../api.ts';
import { standardTableClassName } from '../../../routes/pagePresentation.ts';
import type { ReactNode } from 'react';
import RootStatus from '../RootStatus.tsx';
import { rootDirectoryLabel, type RootDirectoryRow } from './rootDirectoryData.ts';
import UserAvatar from '../../../shared/components/UserAvatar.tsx';
import { displayRootDirectoryCellValue } from './displayRootDirectoryCellValue.ts';
import { EmailAddress } from '../../../shared/components/EmailAddress.tsx';
import { TableActionButton } from '../../../shared/components/TableActionButton.tsx';
import { TableSkeletonRows } from '../../../shared/components/TableSkeletonRows.tsx';
import { ListLoadingOverlay } from '../../../shared/components/ListLoadingOverlay.tsx';

/**
 * Defines the props type.
 * @example
 * const value: Props = undefined as Props;
 */

type Props = {
    /**
     * Represents rows.
     * @type {RootDirectoryRow[]}
     * @example
     * rows: undefined
     */

    rows: RootDirectoryRow[];

    /**
     * Represents loading.
     * @type {boolean}
     * @example
     * loading: undefined
     */

    loading: boolean;

    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents sort Key.
     * @type {string}
     * @example
     * sortKey: undefined
     */

    sortKey: string;

    /**
     * Represents sort Direction.
     * @type {"desc" | "asc"}
     * @example
     * sortDirection: undefined
     */

    sortDirection: 'asc' | 'desc';

    /**
     * Represents on Sort.
     * @type {(key: string) => void}
     * @example
     * onSort: undefined
     */

    onSort: (key: string) => void;

    /** Enables sorting the status column for directories that need it. */
    sortableStatus?: boolean;

    /** Field names that should remain available to the client without appearing in this table. */
    hiddenColumns?: readonly string[];

    /**
     * Represents on Select.
     * @type {(row: RootDirectoryRow) => void}
     * @example
     * onSelect: undefined
     */

    onSelect?: (row: RootDirectoryRow) => void;

    /**
     * Represents render Cell.
     * @type {((key: string, row: RootDirectoryRow) => ReactNode) | undefined}
     * @example
     * renderCell: undefined
     */

    renderCell?: (key: string, row: RootDirectoryRow) => ReactNode;

    /**
     * Represents render Actions.
     * @type {((row: RootDirectoryRow) => ReactNode) | undefined}
     * @example
     * renderActions: undefined
     */

    renderActions?: (row: RootDirectoryRow) => ReactNode;
};

/** Renders the shared accessible table primitives; each root page supplies its own records and actions. */
export default function RootDirectoryTable({
    rows,
    loading,
    title,
    sortKey,
    sortDirection,
    onSort,
    sortableStatus = false,
    hiddenColumns = [],
    onSelect,
    renderCell,
    renderActions,
}: Props) {
    /**
     * Stores token for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const token = value;
     */

    const token = session()?.token;

    /**
     * Stores has Avatars for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const hasAvatars = value;
     */

    const hasAvatars = rows.some((row) => typeof (row.avatarUrl ?? row.avatar_url) === 'string');

    /**
     * Stores columns for the current UI state or rendering flow.
     * @type {string[]}
     * @example
     * const columns = value;
     */

    const columns = Object.keys(rows[0] ?? {}).filter(
        (key) => key !== 'avatarUrl' && key !== 'avatar_url' && !hiddenColumns.includes(key),
    );

    /**
     * Performs the avatar Name operation.
     * @param row - RootDirectoryRow, used as input for row.
     * @returns (row: RootDirectoryRow) => string, the result of the operation.
     * @example
     * avatarName()
     */

    const avatarName = (row: RootDirectoryRow) =>
        String(row.displayName ?? `${String(row.firstName ?? '')} ${String(row.lastName ?? '')}`.trim() ?? 'User');
    return (
        <div className="relative overflow-x-auto rounded border border-slate-200 bg-white shadow-sm">
            <table className={standardTableClassName}>
                <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                        {hasAvatars && (
                            <th className="w-px whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600">
                                Photo
                            </th>
                        )}
                        {columns.map((key) => (
                            <th
                                key={key}
                                className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600"
                            >
                                {key === 'status' && !sortableStatus ? (
                                    rootDirectoryLabel(key)
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => onSort(key)}
                                        className="inline-flex items-center gap-1 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                    >
                                        {rootDirectoryLabel(key)}
                                        <span aria-hidden="true">
                                            {sortKey === key ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}
                                        </span>
                                    </button>
                                )}
                            </th>
                        ))}
                        {(onSelect || renderActions) && (
                            <th className="w-px min-w-max whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600">
                                Actions
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody aria-busy={loading}>
                    {(!loading || rows.length > 0) &&
                        rows.map((row, index) => (
                            <tr key={String(row.id ?? index)}>
                                {hasAvatars && (
                                    <td className="px-4 py-3 align-top">
                                        <UserAvatar
                                            avatarUrl={
                                                typeof row.avatarUrl === 'string'
                                                    ? row.avatarUrl
                                                    : (row.avatar_url as string)
                                            }
                                            name={avatarName(row)}
                                            token={token}
                                        />
                                    </td>
                                )}
                                {columns.map((key) => (
                                    <td key={key} className="max-w-64 px-4 py-3 align-top text-slate-700">
                                        {key === 'status' ? (
                                            <RootStatus value={row[key]} />
                                        ) : (
                                            (renderCell?.(key, row) ??
                                            (key.toLowerCase() === 'email' && typeof row[key] === 'string' ? (
                                                <EmailAddress email={row[key]} />
                                            ) : (
                                                displayRootDirectoryCellValue(key, row[key])
                                            )))
                                        )}
                                    </td>
                                ))}
                                {(onSelect || renderActions) && (
                                    <td className="w-px min-w-max whitespace-nowrap px-4 py-3">
                                        <div className="inline-flex items-center gap-2">
                                            {onSelect && (
                                                <TableActionButton onClick={() => onSelect(row)}>
                                                    View
                                                </TableActionButton>
                                            )}
                                            {renderActions?.(row)}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    {loading && !rows.length ? (
                        <TableSkeletonRows
                            columns={Math.max(
                                columns.length + Number(hasAvatars) + Number(Boolean(onSelect || renderActions)),
                                5,
                            )}
                        />
                    ) : (
                        !rows.length && (
                            <tr>
                                <td
                                    colSpan={Math.max(
                                        columns.length +
                                            Number(hasAvatars) +
                                            Number(Boolean(onSelect || renderActions)),
                                        1,
                                    )}
                                    className="p-8 text-center text-slate-500"
                                >
                                    No {title.toLowerCase()} match this search.
                                </td>
                            </tr>
                        )
                    )}
                </tbody>
            </table>
            {loading && rows.length > 0 && <ListLoadingOverlay label={`Refreshing ${title.toLowerCase()}`} />}
        </div>
    );
}
