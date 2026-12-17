import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import { Notice, PageActions, TableActionButton } from '../../shared/components';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { TabbedUi } from '../../shared/components/TabbedUi';
import RootDirectoryHeader from './RootDirectoryHeader';
import RootDirectoryTable from './shared/RootDirectoryTable.tsx';
import RootPagination from './shared/RootPagination.tsx';
import RootRecordEditDialog from './RootRecordEditDialog';
import { type RootDirectoryRow, useRootDirectoryRecords } from './shared/rootDirectoryData.ts';
/** Lists appointments across every facility for root users. @example <RootAppointments /> */
export default function RootAppointments() {
    const navigate = useNavigate();
    /**
     * Stores [filters, set Filters] for the current UI state or rendering flow.
     * @type {[{ status: string; facilityId: string; doctorId: string; }, import("react").Dispatch<import("react").SetStateAction<{ status: string; facilityId: string; doctorId: string; }>>]}
     * @example
     * const [filters, setFilters] = value;
     */

    const [filters, setFilters] = useState({ status: '', facilityId: '', doctorId: '', dateFrom: '', dateTo: '' });
    const [appointmentTab, setAppointmentTab] = useState<
        'today' | 'pending' | 'confirmed' | 'ongoing' | 'completed' | 'cancelled' | 'referred'
    >('today');

    /**
     * Stores [options, set Options] for the current UI state or rendering flow.
     * @type {[{ facilities: { id: number; name: string; }[]; doctors: { id: number; name: string; }[]; }, import("react").Dispatch<import("react").SetStateAction<{ facilities: { id: number; name: string; }[]; doctors: { id: number; name: string; }[]; }>>]}
     * @example
     * const [options, setOptions] = value;
     */

    const [options, setOptions] = useState<{
        /**
         * Represents facilities.
         * @type {{ id: number; name: string; }[]}
         * @example
         * facilities: undefined
         */

        facilities: {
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
        }[];

        /**
         * Represents doctors.
         * @type {{ id: number; name: string; }[]}
         * @example
         * doctors: undefined
         */

        doctors: {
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
        }[];
    }>({ facilities: [], doctors: [] });

    /**
     * Stores directory for the current UI state or rendering flow.
     * @type {{ data: { rows: RootDirectoryRow[]; page: number; total: number; totalPages: number; }; error: string; errorTone: "danger" | "warning"; loading: boolean; page: number; pageSize: number; query: string; refresh: () => void; setPage: import("react").Dispatch<import("react").SetStateAction<number>>; setPageSize: import("react").Dispatch<import("react").SetStateAction<number>>; setQuery: (value: string) => void; sortDirection: "desc" | "asc"; sortKey: string; sortedRows: RootDirectoryRow[]; sortBy: (key: string) => void; }}
     * @example
     * const directory = value;
     */

    const activeFilters = useMemo(() => {
        const hasExplicitDateRange = Boolean(filters.dateFrom || filters.dateTo);
        return appointmentTab === 'today' && !hasExplicitDateRange
            ? (() => {
                  const parts = new Intl.DateTimeFormat('en-CA', {
                      timeZone: 'Asia/Manila',
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                  })
                      .formatToParts(new Date())
                      .reduce<Record<string, string>>((value, part) => ({ ...value, [part.type]: part.value }), {});
                  const today = `${parts.year}-${parts.month}-${parts.day}`;
                  return { ...filters, status: '', dateFrom: today, dateTo: today };
              })()
            : { ...filters, status: appointmentTab === 'today' ? '' : appointmentTab };
    }, [appointmentTab, filters]);
    const directory = useRootDirectoryRecords('appointments', activeFilters, 'updatedAt', 'desc', undefined, true);

    const [editing, setEditing] = useState<RootDirectoryRow | null>(null);

    useEffect(() => {
        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();
        request<{
            /**
             * Represents data.
             * @type {{ facilities: { id: number; name: string; }[]; doctors: { id: number; name: string; }[]; }}
             * @example
             * data: undefined
             */
            data: typeof options;
        }>('/root/appointment-filters', {
            token: session()!.token,
            signal: controller.signal,
        })
            .then((result) => setOptions(result.data))
            .catch(() => undefined);
        return () => controller.abort();
    }, []);

    return (
        <RootDirectoryHeader
            title="Appointments"
            description="Every non-deleted appointment across the connected care network."
            query={directory.query}
            onQueryChange={directory.setQuery}
            onRefresh={directory.refresh}
            refreshing={directory.loading}
        >
            <TabbedUi
                id="root-appointment-status"
                label="Appointment status"
                items={['today', 'pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'].map(
                    (value) => ({
                        value,
                        label: value === 'today' ? "Today's Appointments" : value,
                    }),
                )}
                value={appointmentTab}
                onChange={(value) => {
                    setAppointmentTab(value as typeof appointmentTab);
                    directory.setPage(1);
                }}
            />
            <PageActions className="mt-5">
                {(['facilityId', 'doctorId'] as const).map((key) => (
                    <SearchableDropdown
                        key={key}
                        ariaLabel={key === 'facilityId' ? 'Facility' : 'Doctor'}
                        value={filters[key]}
                        onChange={(value) => {
                            setFilters((previous) => ({ ...previous, [key]: value }));
                            directory.setPage(1);
                        }}
                        placeholder="All"
                        searchPlaceholder="Search Options"
                        options={[
                            { value: '', label: 'All' },
                            ...(key === 'facilityId' ? options.facilities : options.doctors).map((item) => ({
                                value: String(item.id),
                                label: item.name,
                            })),
                        ]}
                    />
                ))}
                <input
                    type="date"
                    aria-label="From date"
                    value={filters.dateFrom}
                    onChange={(event) => {
                        setFilters((previous) => ({ ...previous, dateFrom: event.target.value }));
                        directory.setPage(1);
                    }}
                />
                <input
                    type="date"
                    aria-label="To date"
                    value={filters.dateTo}
                    onChange={(event) => {
                        setFilters((previous) => ({ ...previous, dateTo: event.target.value }));
                        directory.setPage(1);
                    }}
                />
            </PageActions>
            {directory.error && <Notice tone={directory.errorTone}>{directory.error}</Notice>}
            <RootDirectoryTable
                rows={directory.sortedRows}
                loading={directory.loading}
                title="Appointments"
                sortKey={directory.sortKey}
                sortDirection={directory.sortDirection}
                onSort={directory.sortBy}
                sortableStatus
                onSelect={(row) => navigate(`/root/appointments/${row.id}`)}
                renderCell={(key, row) =>
                    key === 'referenceCode' ? (
                        <button
                            type="button"
                            onClick={() => navigate(`/root/appointments/${row.id}`)}
                            className="font-bold text-teal-700 underline decoration-teal-300 underline-offset-4 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                            {String(row.referenceCode ?? '—')}
                        </button>
                    ) : key === 'isFollowup' ? (
                        row.isFollowup ? (
                            <span className="text-xs font-bold uppercase tracking-wide text-teal-700">Follow-up</span>
                        ) : (
                            <span className="text-slate-500">New</span>
                        )
                    ) : undefined
                }
                renderActions={(row) =>
                    String(row.status) === 'pending' && (
                        <TableActionButton variant="info" onClick={() => setEditing(row)}>
                            Edit
                        </TableActionButton>
                    )
                }
            />
            <RootPagination directory={directory} />
            <RootRecordEditDialog
                kind="appointments"
                record={editing}
                onClose={() => setEditing(null)}
                onUpdated={directory.refresh}
            />
        </RootDirectoryHeader>
    );
}
