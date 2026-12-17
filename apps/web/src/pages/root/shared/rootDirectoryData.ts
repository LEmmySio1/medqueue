import { useEffect, useMemo, useState } from 'react';
import { request, session } from '../../../api.ts';
import type { NoticeTone } from '../../../shared/components';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue.ts';
import { useRealtimeInvalidation } from '../../../realtime/RealtimeProvider.tsx';

/**
 * Defines the root Directory Row type.
 * @example
 * const value: RootDirectoryRow = undefined as RootDirectoryRow;
 */

export type RootDirectoryRow = Record<string, unknown>;

/**
 * Defines the root Directory Result type.
 * @example
 * const value: RootDirectoryResult = undefined as RootDirectoryResult;
 */

type RootDirectoryResult = {
    /**
     * Represents rows.
     * @type {RootDirectoryRow[]}
     * @example
     * rows: undefined
     */
    rows: RootDirectoryRow[];
    /**
     * Represents page.
     * @type {number}
     * @example
     * page: undefined
     */
    page: number;
    /**
     * Represents total.
     * @type {number}
     * @example
     * total: undefined
     */
    total: number;
    /**
     * Represents total Pages.
     * @type {number}
     * @example
     * totalPages: undefined
     */
    totalPages: number;
};

/**
 * Stores no Filters for the current module operation.
 * @type {Record<string, string>}
 * @example
 * const noFilters = value;
 */

const noFilters: Record<string, string> = {};

/** Loads and locally sorts a database-wide root directory without imposing any page presentation. */
export function useRootDirectoryRecords(
    kind: string,
    filters: Record<string, string> = noFilters,
    initialSortKey = 'id',
    initialSortDirection: 'asc' | 'desc' = 'desc',
    queryOverride?: string,
    serverSort = false,
) {
    /**
     * Stores [data, set Data] for the current module operation.
     * @type {[RootDirectoryResult, import("react").Dispatch<import("react").SetStateAction<RootDirectoryResult>>]}
     * @example
     * const [data, setData] = value;
     */

    const [data, setData] = useState<RootDirectoryResult>({ rows: [], page: 1, total: 0, totalPages: 1 });

    /**
     * Stores [query, set Query] for the current module operation.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [query, setQuery] = value;
     */

    const [query, setQuery] = useState('');

    /**
     * Stores [page, set Page] for the current module operation.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [page, setPage] = value;
     */

    const [page, setPage] = useState(1);

    /**
     * Stores [page Size, set Page Size] for the current module operation.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [pageSize, setPageSize] = value;
     */

    const [pageSize, setPageSize] = useState(20);

    /**
     * Stores [error, set Error] for the current module operation.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState('');

    /**
     * Stores [loading, set Loading] for the current module operation.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);

    /**
     * Stores [sort Key, set Sort Key] for the current module operation.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [sortKey, setSortKey] = value;
     */

    const [sortKey, setSortKey] = useState(initialSortKey);

    /**
     * Stores [sort Direction, set Sort Direction] for the current module operation.
     * @type {["desc" | "asc", import("react").Dispatch<import("react").SetStateAction<"desc" | "asc">>]}
     * @example
     * const [sortDirection, setSortDirection] = value;
     */

    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(initialSortDirection);

    /**
     * Stores [refresh, set Refresh] for the current module operation.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [refresh, setRefresh] = value;
     */

    const [refresh, setRefresh] = useState(0);
    useRealtimeInvalidation(() => setRefresh((value) => value + 1));

    const activeQuery = queryOverride ?? query;
    const debouncedQuery = useDebouncedValue(activeQuery);
    const filterQuery = new URLSearchParams(filters).toString();

    useEffect(() => {
        /**
         * Stores controller for the current module operation.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();
        setLoading(true);
        request<{
            /**
             * Represents data.
             * @type {RootDirectoryResult}
             * @example
             * data: undefined
             */
            data: RootDirectoryResult;
        }>(
            `/root/${kind}?${new URLSearchParams({ page: String(page), pageSize: String(pageSize), search: debouncedQuery, ...(serverSort ? { sortBy: sortKey, sortDirection } : {}) })}${filterQuery ? `&${filterQuery}` : ''}`,
            { token: session()!.token, signal: controller.signal },
        )
            .then((result) => {
                setData(result.data);
                setError('');
            })
            .catch((reason: Error) => {
                if (reason.name !== 'AbortError') setError(reason.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [debouncedQuery, filterQuery, kind, page, pageSize, refresh, serverSort, sortDirection, sortKey]);

    /**
     * Stores sorted Rows for the current module operation.
     * @type {RootDirectoryRow[]}
     * @example
     * const sortedRows = value;
     */

    const sortedRows = useMemo(
        () =>
            [...data.rows].sort((left, right) => {
                /**
                 * Stores comparison for the current module operation.
                 * @type {number}
                 * @example
                 * const comparison = value;
                 */

                const comparison = String(left[sortKey] ?? '').localeCompare(String(right[sortKey] ?? ''), undefined, {
                    numeric: true,
                });
                return comparison * (sortDirection === 'asc' ? 1 : -1);
            }),
        [data.rows, sortDirection, sortKey],
    );

    /**
     * Stores error Tone for the current module operation.
     * @type {NoticeTone}
     * @example
     * const errorTone = value;
     */

    const errorTone: NoticeTone = error.toLowerCase() === 'failed to fetch' ? 'warning' : 'danger';

    return {
        data,
        error,
        errorTone,
        loading,
        page,
        pageSize,
        query: activeQuery,
        refresh: () => setRefresh((value) => value + 1),
        setPage,
        setPageSize,
        setQuery: (value: string) => {
            setQuery(value);
            setPage(1);
        },
        sortDirection,
        sortKey,
        sortedRows,
        sortBy: (key: string) => {
            setSortDirection(sortKey === key && sortDirection === 'asc' ? 'desc' : 'asc');
            setSortKey(key);
            setPage(1);
        },
    };
}

/**
 * Converts a root directory field key into a readable table label.
 *
 * @param key - The API or record key to display.
 * @returns A title-cased label.
 * @example
 * rootDirectoryLabel('createdAt'); // 'Created At'
 */
export const rootDirectoryLabel = (key: string) =>
    key === 'isFollowup'
        ? 'Visit Type'
        : key.replaceAll(/([A-Z])/g, ' $1').replace(/^./, (character) => character.toUpperCase());
