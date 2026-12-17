import RowsPerPageDropdown from '../../shared/components/RowsPerPageDropdown';
/** Facility-scoped administrator directory page. */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import {
    ConfirmDialog,
    EmailAddress,
    Notice,
    PageActions,
    Pagination,
    ListLoadingOverlay,
    RefreshListButton,
    StatusChip,
    TableActionButton,
    TableSkeletonRows,
    UserAvatar,
} from '../../shared/components';
import { formatDisplayDate, formatDisplayInstantDate } from '../../utils/dateTime';
import { standardTableClassName } from '../../routes/pagePresentation';

/**
 * Performs the token operation.
 * @returns () => string, the result of the operation.
 * @example
 * token()
 */

const token = () => session()?.token ?? '';

/**
 * Performs the active Facility operation.
 * @returns () => string, the result of the operation.
 * @example
 * activeFacility()
 */

const activeFacility = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/**
 * Defines the row type.
 * @example
 * const value: Row = undefined as Row;
 */

type Row = Record<string, unknown>;

/**
 * Defines the directory Result type.
 * @example
 * const value: DirectoryResult = undefined as DirectoryResult;
 */

type DirectoryResult = {
    /**
     * Represents rows.
     * @type {Row[]}
     * @example
     * rows: undefined
     */
    rows: Row[];
    /**
     * Represents page.
     * @type {number}
     * @example
     * page: undefined
     */
    page: number;
    /**
     * Represents total Pages.
     * @type {number}
     * @example
     * totalPages: undefined
     */
    totalPages: number;
    /**
     * Represents total.
     * @type {number}
     * @example
     * total: undefined
     */
    total: number;
};

/**
 * Performs the column Label operation.
 * @param key - string, used as input for key.
 * @returns (key: string) => string, the result of the operation.
 * @example
 * columnLabel()
 */

const columnLabel = (key: string): string => {
    if (key === 'facilityNames') return 'Assigned Facilities';
    if (key === 'appointmentCount') return 'Visits';
    return key.replaceAll(/([A-Z])/g, ' $1');
};

/**
 * Performs the render Cell operation.
 * @param key - string, used as input for key.
 * @param value - unknown, used as input for value.
 * @returns (key: string, value: unknown) => string | import("react").JSX.Element, the result of the operation.
 * @example
 * renderCell()
 */

const renderCell = (key: string, value: unknown) => {
    if (typeof value === 'string' && (key.endsWith('Date') || key === 'dateOfBirth')) return formatDisplayDate(value);
    if (typeof value === 'string' && key.endsWith('At')) return formatDisplayInstantDate(value);
    if (key.toLowerCase() === 'email' && typeof value === 'string') return <EmailAddress email={value} />;
    if (key !== 'facilityNames') return String(value ?? '—');

    /**
     * Stores facilities for the current UI state or rendering flow.
     * @type {string[]}
     * @example
     * const facilities = value;
     */

    const facilities = String(value ?? '')
        .split(',')
        .map((facility) => facility.trim())
        .filter(Boolean);
    return facilities.length ? (
        <div className="flex flex-wrap gap-1.5">
            {facilities.map((facility) => (
                <span
                    key={facility}
                    className="rounded border border-teal-100 bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800"
                >
                    {facility}
                </span>
            ))}
        </div>
    ) : (
        '—'
    );
};

/**
 * Renders the facility List interface.
 * @param {
 title,
 kind,
 } - { title: string; kind: "doctors" | "nurses" | "patients" | "specializations"; }, used as input for {
 title,
 kind,
 }.
 * @returns ({ title, kind, }: { title: string; kind: "doctors" | "nurses" | "patients" | "specializations"; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <FacilityList />
 */

export function FacilityList({
    title,
    kind,
    searchQuery,
    onSearchQueryChange,
    hidePageHeader = false,
    onLoadingChange,
}: {
    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents kind.
     * @type {'doctors' | 'nurses' | 'patients' | 'specializations'}
     * @example
     * kind: undefined
     */

    kind: 'doctors' | 'nurses' | 'patients' | 'specializations';

    /** Optional externally controlled directory search value. */
    searchQuery?: string;

    /** Receives directory search updates when the parent owns the search field. */
    onSearchQueryChange?: (value: string) => void;

    /** Omits the local title and search area when a workspace owns that presentation. */
    hidePageHeader?: boolean;

    /** Reports the list request state to a parent-owned refresh control. */
    onLoadingChange?: (loading: boolean) => void;
}) {
    /**
     * Stores navigate for the current UI state or rendering flow.
     * @type {import('react-router-dom').NavigateFunction}
     * @example
     * const navigate = value;
     */

    const navigate = useNavigate();

    /**
     * Stores [result, set Result] for the current UI state or rendering flow.
     * @type {[DirectoryResult, import('react').Dispatch<import('react').SetStateAction<DirectoryResult>>]}
     * @example
     * const [result, setResult] = value;
     */

    const [result, setResult] = useState<DirectoryResult>({ rows: [], page: 1, totalPages: 1, total: 0 });

    /**
     * Stores [search, set Search] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [search, setSearch] = value;
     */

    const [search, setSearch] = useState('');

    const activeSearch = searchQuery ?? search;
    const debouncedSearch = useDebouncedValue(activeSearch);

    /**
     * Stores [page, set Page] for the current UI state or rendering flow.
     * @type {[number, import('react').Dispatch<import('react').SetStateAction<number>>]}
     * @example
     * const [page, setPage] = value;
     */

    const [page, setPage] = useState(1);

    /**
     * Stores [page Size, set Page Size] for the current UI state or rendering flow.
     * @type {[number, import('react').Dispatch<import('react').SetStateAction<number>>]}
     * @example
     * const [pageSize, setPageSize] = value;
     */

    const [pageSize, setPageSize] = useState(20);

    /**
     * Stores [selected Facility, set Selected Facility] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [selectedFacility, setSelectedFacility] = value;
     */

    const [selectedFacility, setSelectedFacility] = useState(activeFacility());

    /**
     * Stores [facility Name, set Facility Name] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [facilityName, setFacilityName] = value;
     */

    const [facilityName, setFacilityName] = useState('');

    /**
     * Stores [selected Ids, set Selected Ids] for the current UI state or rendering flow.
     * @type {[number[], import('react').Dispatch<import('react').SetStateAction<number[]>>]}
     * @example
     * const [selectedIds, setSelectedIds] = value;
     */

    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [confirming Removal, set Confirming Removal] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [confirmingRemoval, setConfirmingRemoval] = value;
     */

    const [confirmingRemoval, setConfirmingRemoval] = useState(false);

    /**
     * Stores [sort Key, set Sort Key] for the current UI state or rendering flow.
     * @type {[string | null, import('react').Dispatch<import('react').SetStateAction<string | null>>]}
     * @example
     * const [sortKey, setSortKey] = value;
     */

    const [sortKey, setSortKey] = useState<string | null>(null);

    /**
     * Stores [sort Direction, set Sort Direction] for the current UI state or rendering flow.
     * @type {['desc' | 'asc', import('react').Dispatch<import('react').SetStateAction<'desc' | 'asc'>>]}
     * @example
     * const [sortDirection, setSortDirection] = value;
     */

    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(false);
    useEffect(() => onLoadingChange?.(loading), [loading, onLoadingChange]);
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));

    /**
     * Stores is Facility List for the current UI state or rendering flow.
     * @type {true}
     * @example
     * const isFacilityList = value;
     */

    const isFacilityList = true;

    /**
     * Stores can Bulk Remove for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const canBulkRemove = value;
     */

    const canBulkRemove = ['doctors', 'nurses'].includes(kind) && ['root', 'admin'].includes(session()?.role ?? '');

    useEffect(() => {
        /**
         * Performs the sync operation.
         * @returns () => void, the result of the operation.
         * @example
         * sync()
         */

        const sync = () => {
            setSelectedFacility(activeFacility());
            setPage(1);
        };
        window.addEventListener('medqueue-facility-change', sync);
        return () => window.removeEventListener('medqueue-facility-change', sync);
    }, []);
    useEffect(() => {
        if (!selectedFacility) return;
        request<{
            /**
             * Represents data.
             * @type {{ id: number; name: string; }[]}
             * @example
             * data: undefined
             */
            data: Array<{
                /**
                 * Represents id.
                 * @type {number}
                 * @example
                 * id: undefined
                 */
                id: number;
                /**
                 * Represents name.
                 * @type {string}
                 * @example
                 * name: undefined
                 */
                name: string;
            }>;
        }>('/context/facilities', { token: token() })
            .then((response) =>
                setFacilityName(
                    response.data.find((facility) => String(facility.id) === selectedFacility)?.name ??
                        'Selected Facility',
                ),
            )
            .catch(() => setFacilityName('Selected Facility'));
    }, [selectedFacility]);
    useEffect(() => {
        if (!selectedFacility) return;

        /**
         * Stores params for the current UI state or rendering flow.
         * @type {URLSearchParams}
         * @example
         * const params = value;
         */

        const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), search: debouncedSearch });
        params.set('facilityId', selectedFacility);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        request<{
            /**
             * Represents data.
             * @type {DirectoryResult}
             * @example
             * data: undefined
             */
            data: DirectoryResult;
        }>(`/admin/directory/${kind}?${params}`, { token: token() })
            .then((response) => {
                setResult(response.data);
                setSelectedIds([]);
            })
            .catch((error: Error) => setNotice(error.message))
            .finally(() => setLoading(false));
    }, [debouncedSearch, kind, page, pageSize, refreshKey, selectedFacility]);

    /**
     * Performs the remove Selected operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * removeSelected()
     */

    const removeBusy = useRef(false);
    const [removePending, setRemovePending] = useState(false);
    const removeSelected = async () => {
        if (removeBusy.current) return;
        removeBusy.current = true;
        setRemovePending(true);
        try {
            await request(`/admin/directory/${kind}`, {
                method: 'DELETE',
                token: token(),
                body: { facilityId: Number(selectedFacility), recordIds: selectedIds },
            });
            setNotice('Selected Facility Assignments Removed.');
            setConfirmingRemoval(false);
            setPage(1);
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable To Remove Selected Records.');
        } finally {
            removeBusy.current = false;
            setRemovePending(false);
        }
    };

    /**
     * Stores has Avatars for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const hasAvatars = value;
     */

    const hasAvatars = result.rows.some((row) => typeof (row.avatarUrl ?? row.avatar_url) === 'string');

    /**
     * Stores columns for the current UI state or rendering flow.
     * @type {string[]}
     * @example
     * const columns = value;
     */

    const columns = Object.keys(result.rows[0] ?? { results: '' }).filter(
        (key) =>
            !(isFacilityList && key === 'id') &&
            !(kind === 'patients' && key === 'appointmentCount') &&
            !(kind === 'doctors' && key === 'facilityNames') &&
            key !== 'avatarUrl' &&
            key !== 'avatar_url',
    );

    /**
     * Performs the toggle operation.
     * @param id - number, used as input for id.
     * @returns (id: number) => void, the result of the operation.
     * @example
     * toggle()
     */

    const toggle = (id: number) =>
        setSelectedIds((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));

    /**
     * Stores ordered Rows for the current UI state or rendering flow.
     * @type {Row[]}
     * @example
     * const orderedRows = value;
     */

    const orderedRows = [...result.rows].sort((left, right) => {
        if (!sortKey) return 0;

        /**
         * Stores a for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const a = value;
         */

        const a = String(left[sortKey] ?? '').toLowerCase();

        /**
         * Stores b for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const b = value;
         */

        const b = String(right[sortKey] ?? '').toLowerCase();
        return (a.localeCompare(b, undefined, { numeric: true }) || 0) * (sortDirection === 'asc' ? 1 : -1);
    });

    /**
     * Performs the sort By operation.
     * @param key - string, used as input for key.
     * @returns (key: string) => void, the result of the operation.
     * @example
     * sortBy()
     */

    const sortBy = (key: string) => {
        setSortDirection(sortKey === key && sortDirection === 'asc' ? 'desc' : 'asc');
        setSortKey(key);
    };
    return (
        <>
            {!hidePageHeader && (
                <section className="portal-page-header">
                    <div className="portal-page-header-content">
                        <div>
                            <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                                {kind === 'patients' ? 'Patient Directory' : facilityName || 'Selected Facility'}
                            </p>
                            <h1 className="mt-1 text-3xl font-extrabold">{title}</h1>
                            {kind === 'patients' && (
                                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                                    Review patients with current or previous appointments at the selected facility.
                                    Details are limited to privacy-safe operational information.
                                </p>
                            )}
                        </div>
                    </div>
                </section>
            )}
            {!hidePageHeader && (
                <div className="mt-6">
                    <PageActions
                        attached
                        search={
                            <input
                                value={activeSearch}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    onSearchQueryChange?.(event.target.value);
                                    setPage(1);
                                }}
                                placeholder={`Search ${title}`}
                                className="min-h-10 w-full min-w-64 rounded border border-slate-200 bg-white px-3 text-sm sm:w-[22rem]"
                                aria-label={`Search ${title}`}
                            />
                        }
                    >
                        <RefreshListButton onClick={() => setRefreshKey((value) => value + 1)} loading={loading} />
                    </PageActions>
                </div>
            )}
            {notice && (
                <div className="mt-4">
                    <Notice tone={/unable|not|do not/i.test(notice) ? 'danger' : 'success'}>{notice}</Notice>
                </div>
            )}
            <section className="relative mt-7 self-start overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                {kind !== 'patients' && (
                    <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-teal-50/50 px-5 py-4">
                        <div>
                            <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                Facility Directory
                            </p>
                            <p className="mt-1 text-sm text-slate-500">{title} Assigned To This Facility</p>
                        </div>
                        <span className="rounded bg-teal-50 px-2 py-1 text-xs font-bold text-teal-900">
                            {result.total} Total
                        </span>
                    </div>
                )}
                {kind === 'patients' && (
                    <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-teal-50/50 px-5 py-4">
                        <div>
                            <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                Facility Patient Census
                            </p>
                            <p className="mt-1 text-sm text-slate-500">Patients With Current Or Previous Visits</p>
                        </div>
                        <span className="rounded bg-teal-50 px-2 py-1 text-xs font-bold text-teal-900">
                            {result.total} Total
                        </span>
                    </div>
                )}
                {canBulkRemove && (
                    <div className="flex items-center justify-between border-b border-slate-200 p-4">
                        <StatusChip tone={selectedIds.length ? 'warning' : 'info'}>
                            {selectedIds.length} Selected
                        </StatusChip>
                        <button
                            disabled={selectedIds.length === 0}
                            onClick={() => setConfirmingRemoval(true)}
                            className="rounded border border-red-700 bg-red-700 px-3 py-2 text-xs font-bold text-white hover:border-red-800 hover:bg-red-800 disabled:opacity-40"
                        >
                            Remove Selected
                        </button>
                    </div>
                )}
                <div className="overflow-x-auto">
                    <table className={standardTableClassName}>
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                {canBulkRemove && (
                                    <th>
                                        <input
                                            aria-label="Select All Rows"
                                            type="checkbox"
                                            checked={
                                                result.rows.length > 0 && selectedIds.length === result.rows.length
                                            }
                                            onChange={(event) =>
                                                setSelectedIds(
                                                    event.target.checked
                                                        ? result.rows.map((row) => Number(row.id))
                                                        : [],
                                                )
                                            }
                                        />
                                    </th>
                                )}
                                {hasAvatars && <th className="w-px whitespace-nowrap">Photo</th>}
                                {columns.map((key) => (
                                    <th key={key}>
                                        <button
                                            type="button"
                                            onClick={() => sortBy(key)}
                                            className="inline-flex items-center gap-1 !border-0 !bg-transparent !p-0 text-slate-500"
                                        >
                                            {columnLabel(key)}
                                            <span aria-hidden="true">
                                                {sortKey === key ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}
                                            </span>
                                        </button>
                                    </th>
                                ))}
                                {['patients', 'doctors', 'nurses'].includes(kind) && (
                                    <th className="w-px min-w-max whitespace-nowrap">Actions</th>
                                )}
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {(!loading || result.rows.length > 0) &&
                                orderedRows.map((row, index) => (
                                    <tr key={String(row.id ?? index)} className="transition-colors hover:bg-teal-50/40">
                                        {canBulkRemove && (
                                            <td>
                                                <input
                                                    aria-label={`Select ${String(row.firstName ?? '')} ${String(row.lastName ?? '')}`}
                                                    type="checkbox"
                                                    checked={selectedIds.includes(Number(row.id))}
                                                    onChange={() => toggle(Number(row.id))}
                                                />
                                            </td>
                                        )}
                                        {hasAvatars && (
                                            <td>
                                                <UserAvatar
                                                    avatarUrl={
                                                        typeof row.avatarUrl === 'string'
                                                            ? row.avatarUrl
                                                            : (row.avatar_url as string)
                                                    }
                                                    name={
                                                        `${String(row.firstName ?? '')} ${String(row.lastName ?? '')}`.trim() ||
                                                        'User'
                                                    }
                                                    token={token()}
                                                />
                                            </td>
                                        )}
                                        {columns.map((key) => (
                                            <td key={key}>{renderCell(key, row[key])}</td>
                                        ))}
                                        {['patients', 'doctors', 'nurses'].includes(kind) && (
                                            <td className="w-px min-w-max whitespace-nowrap">
                                                <TableActionButton onClick={() => navigate(`/${kind}/${row.id}`)}>
                                                    View
                                                </TableActionButton>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            {loading && !result.rows.length ? (
                                <TableSkeletonRows
                                    columns={
                                        columns.length +
                                        Number(canBulkRemove) +
                                        Number(['patients', 'doctors'].includes(kind))
                                    }
                                />
                            ) : (
                                result.rows.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={
                                                columns.length +
                                                Number(canBulkRemove) +
                                                Number(['patients', 'doctors'].includes(kind))
                                            }
                                            className="p-8 text-center text-slate-500"
                                        >
                                            No {title} Match This Search.
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </table>
                </div>
                {loading && result.rows.length > 0 && (
                    <ListLoadingOverlay label={`Refreshing ${title.toLowerCase()}`} />
                )}
                <div className="border-t border-slate-100 p-4">
                    <Pagination
                        page={page}
                        totalPages={result.totalPages}
                        onPageChange={setPage}
                        totalLabel={`${result.total} Results`}
                    >
                        <RowsPerPageDropdown
                            value={pageSize}
                            onChange={(rows) => {
                                setPageSize(rows);
                                setPage(1);
                            }}
                        />
                    </Pagination>
                </div>
            </section>
            <ConfirmDialog
                isOpen={confirmingRemoval}
                title={`Remove Selected ${kind}?`}
                description={`Remove ${selectedIds.length} selected ${kind} from this facility? Their user accounts will remain active.`}
                onCancel={() => setConfirmingRemoval(false)}
                confirmDisabled={removePending}
                onConfirm={() => void removeSelected()}
            />
        </>
    );
}

/**
 * Defines the doctor type.
 * @example
 * const value: Doctor = undefined as Doctor;
 */
