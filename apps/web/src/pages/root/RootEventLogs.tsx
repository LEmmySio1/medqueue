import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
    IconActivityHeartbeat,
    IconBuildingHospital,
    IconClock,
    IconDatabase,
    IconRoute,
    IconShieldCheck,
    IconUser,
} from '@tabler/icons-react';
import { request, session } from '../../api.ts';
import {
    ListLoadingOverlay,
    LoadingState,
    Notice,
    PageActions,
    RefreshListButton,
    StatusChip,
    TableActionButton,
    TableSkeletonRows,
} from '../../shared/components';
import SearchableDropdown from '../../shared/components/SearchableDropdown.tsx';
import Modal from '../../shared/components/Modal.tsx';
import { formatDisplayInstantDate, formatDisplayInstantDateTime } from '../../utils/dateTime.ts';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';

type EventLog = {
    id: number;
    eventType: string;
    method: string;
    path: string;
    statusCode: number;
    occurredAt: string;
    facilityName: string | null;
    actorName: string | null;
    actorUserId: number | null;
    actorEmail: string | null;
    actorRole: string | null;
    metadata?: Record<string, unknown>;
};

type Facility = { id: number; name: string; address?: string | null; cityMunicipality?: string | null };
type EventLogPage = { data: { rows: EventLog[]; hasMore: boolean } };

/** Returns the start of the rolling activity window in the configured portal calendar. */
const recentFrom = () => formatDisplayInstantDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

/** Lists root-only, non-clinical security and mutation audit entries. */
export default function RootEventLogs() {
    const [items, setItems] = useState<EventLog[]>([]);
    const [facilities, setFacilities] = useState<Facility[]>([]);
    const [facilityId, setFacilityId] = useState('');
    const [from, setFrom] = useState(recentFrom);
    const [to, setTo] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [error, setError] = useState('');
    const [selected, setSelected] = useState<EventLog | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));
    const sentinel = useRef<HTMLDivElement>(null);

    const query = useMemo(() => {
        const parameters = new URLSearchParams({ limit: '50' });
        if (facilityId) parameters.set('facilityId', facilityId);
        if (from) parameters.set('from', from);
        if (to) parameters.set('to', to);
        return parameters.toString();
    }, [facilityId, from, to]);

    useEffect(() => {
        const controller = new AbortController();
        request<{ data: Facility[] }>('/context/facilities', { token: session()?.token, signal: controller.signal })
            .then((result) => setFacilities(result.data))
            .catch(() => !controller.signal.aborted && setError('Facilities could not be loaded for filtering.'));
        return () => controller.abort();
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        // The filter change starts a new remote request; preserve an explicit loading state while it resolves.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        setError('');
        request<EventLogPage>(`/root/event-logs?${query}`, { token: session()?.token, signal: controller.signal })
            .then((result) => {
                setItems(result.data.rows);
                setHasMore(result.data.hasMore);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setItems([]);
                    setError('Event logs could not be loaded. Try again shortly.');
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [query, refreshKey]);

    useEffect(() => {
        const target = sentinel.current;
        if (!target || !hasMore || loading || loadingMore) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries[0]?.isIntersecting) return;
                const beforeId = items.at(-1)?.id;
                if (!beforeId) return;
                setLoadingMore(true);
                request<EventLogPage>(`/root/event-logs?${query}&beforeId=${beforeId}`, { token: session()?.token })
                    .then((result) => {
                        setItems((current) => [...current, ...result.data.rows]);
                        setHasMore(result.data.hasMore);
                    })
                    .catch(() => setError('More event logs could not be loaded. Try again shortly.'))
                    .finally(() => setLoadingMore(false));
            },
            { rootMargin: '240px' },
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [hasMore, items, loading, loadingMore, query]);

    return (
        <section className="space-y-6">
            <div>
                <header className="portal-page-header">
                    <div className="portal-page-header-content">
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Network monitoring</p>
                        <h1 className="mt-1 text-3xl font-extrabold">Event Logs</h1>
                        <p className="mt-2 max-w-2xl text-sm text-slate-600">
                            Review non-clinical security and operational activity across the connected care network.
                        </p>
                    </div>
                </header>
                <PageActions
                    attached
                    search={
                        <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            <SearchableDropdown
                                options={[
                                    {
                                        value: '',
                                        label: 'All facilities',
                                        description: 'Review activity across the network.',
                                        selectedDescription: '',
                                    },
                                    ...facilities.map((facility) => ({
                                        value: String(facility.id),
                                        label: facility.name,
                                        description: [facility.address, facility.cityMunicipality]
                                            .filter(Boolean)
                                            .join(', '),
                                        selectedDescription: '',
                                    })),
                                ]}
                                value={facilityId}
                                onChange={setFacilityId}
                                placeholder="All facilities"
                                searchPlaceholder="Search facilities"
                                ariaLabel="Filter event logs by facility"
                            />
                            <input
                                className="w-full"
                                type="date"
                                aria-label="From date"
                                value={from}
                                max={to || undefined}
                                onChange={(event) => setFrom(event.target.value)}
                            />
                            <input
                                className="w-full"
                                type="date"
                                aria-label="To date"
                                value={to}
                                min={from || undefined}
                                onChange={(event) => setTo(event.target.value)}
                            />
                            <button
                                type="button"
                                aria-label="Show event logs from the recent 30 days"
                                onClick={() => {
                                    setFacilityId('');
                                    setFrom(recentFrom());
                                    setTo('');
                                }}
                                className="self-end rounded bg-slate-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
                            >
                                Recent 30 days
                            </button>
                        </div>
                    }
                >
                    <RefreshListButton onClick={() => setRefreshKey((value) => value + 1)} loading={loading} />
                </PageActions>
            </div>
            {error && <Notice tone="danger">{error}</Notice>}
            <section
                aria-labelledby="event-log-records-heading"
                className="relative overflow-hidden rounded border border-slate-200 bg-white shadow-sm"
            >
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-teal-50 via-white to-cyan-50/30 px-5 py-4 sm:px-6">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">Audit trail</p>
                        <h2 id="event-log-records-heading" className="mt-1 text-xl font-extrabold text-slate-900">
                            Recorded activity
                        </h2>
                    </div>
                    {!loading && (
                        <StatusChip tone="info">
                            {items.length}
                            {hasMore ? '+' : ''} {items.length === 1 ? 'event' : 'events'}
                        </StatusChip>
                    )}
                </header>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[72rem] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                            <tr>
                                <th className="px-5 py-3 font-extrabold">When</th>
                                <th className="px-5 py-3 font-extrabold">Actor</th>
                                <th className="px-5 py-3 font-extrabold">Facility</th>
                                <th className="px-5 py-3 font-extrabold">Event</th>
                                <th className="px-5 py-3 font-extrabold">Request method</th>
                                <th className="px-5 py-3 font-extrabold">Request path</th>
                                <th className="w-px whitespace-nowrap px-5 py-3 font-extrabold">Details</th>
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {loading && !items.length ? (
                                <TableSkeletonRows columns={7} />
                            ) : (
                                items.map((item) => (
                                    <tr
                                        key={item.id}
                                        className="border-t border-slate-100 align-top transition hover:bg-teal-50/40"
                                    >
                                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                            {formatDisplayInstantDateTime(item.occurredAt)}
                                        </td>
                                        <td className="px-5 py-4 font-semibold text-slate-900">
                                            {item.actorName ?? 'System'}
                                        </td>
                                        <td className="px-5 py-4 text-slate-700">{item.facilityName ?? 'Network'}</td>
                                        <td className="px-5 py-4 font-semibold text-slate-900">
                                            {item.eventType.replaceAll('.', ' ')}
                                        </td>
                                        <td className="whitespace-nowrap px-5 py-4">
                                            <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-bold tracking-wide text-slate-700">
                                                {item.method}
                                            </span>
                                        </td>
                                        <td className="max-w-[24rem] px-5 py-4">
                                            <span
                                                title={item.path}
                                                className="block truncate font-mono text-xs text-slate-600"
                                            >
                                                {item.path}
                                            </span>
                                        </td>
                                        <td className="w-px whitespace-nowrap px-5 py-4">
                                            <TableActionButton variant="secondary" onClick={() => setSelected(item)}>
                                                View details
                                            </TableActionButton>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {loading && items.length > 0 && <ListLoadingOverlay label="Refreshing event logs" />}
                {!loading && !error && !items.length && (
                    <p className="px-5 py-10 text-center text-sm text-slate-500">
                        No event logs match this facility filter.
                    </p>
                )}
                <div ref={sentinel} className="min-h-2" aria-hidden="true" />
                {loadingMore && <LoadingState label="Loading more event logs" />}
                {!loading && !loadingMore && hasMore && (
                    <p className="px-5 py-4 text-center text-xs text-slate-500">Scroll to load older events.</p>
                )}
            </section>
            {selected && <EventLogDetailsModal item={selected} onClose={() => setSelected(null)} />}
        </section>
    );
}

function EventLogDetailsModal({ item, onClose }: { item: EventLog; onClose: () => void }) {
    const submitted = Object.entries(item.metadata ?? {});
    return (
        <Modal
            title="Event log details"
            onClose={onClose}
            size="xl"
            headerPrefix={<IconActivityHeartbeat aria-hidden="true" className="size-6 text-teal-700" stroke={1.8} />}
        >
            <div className="space-y-5">
                <section className="overflow-hidden rounded-lg border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-cyan-50 shadow-sm">
                    <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
                        <div className="min-w-0">
                            <p className="font-mono text-[11px] font-bold uppercase tracking-[.16em] text-teal-700">
                                Audit event
                            </p>
                            <h3 className="mt-1 break-words text-xl font-extrabold capitalize text-slate-950">
                                {item.eventType.replaceAll('.', ' ')}
                            </h3>
                            <p className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-600">
                                <IconClock aria-hidden="true" className="size-4 text-teal-700" stroke={1.8} />
                                {formatDisplayInstantDateTime(item.occurredAt)}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <StatusChip tone={item.statusCode < 400 ? 'success' : 'danger'}>
                                {item.statusCode}
                            </StatusChip>
                            <span className="rounded border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-700 shadow-sm">
                                {item.method}
                            </span>
                        </div>
                    </div>
                    <div className="border-t border-teal-100 bg-white/75 px-5 py-3.5 sm:px-6">
                        <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                            <IconBuildingHospital aria-hidden="true" className="size-4 text-teal-700" stroke={1.8} />
                            {item.facilityName ?? 'Network-wide activity'}
                        </p>
                    </div>
                </section>

                <div className="grid gap-5 lg:grid-cols-2">
                    <DetailSection title="Actor" icon={<IconUser aria-hidden="true" className="size-5" stroke={1.8} />}>
                        <DetailRow label="Name" value={item.actorName ?? 'System'} />
                        <DetailRow label="Email" value={item.actorEmail ?? '—'} />
                        <DetailRow label="Role" value={item.actorRole ?? 'System'} />
                        <DetailRow label="Account ID" value={item.actorUserId?.toString() ?? '—'} mono />
                    </DetailSection>
                    <DetailSection
                        title="Request"
                        icon={<IconRoute aria-hidden="true" className="size-5" stroke={1.8} />}
                    >
                        <DetailRow label="Method" value={item.method} mono />
                        <DetailRow label="URL / path" value={item.path} mono />
                        <DetailRow label="Response status" value={String(item.statusCode)} mono />
                    </DetailSection>
                </div>

                <DetailSection
                    title="Submitted record"
                    icon={<IconDatabase aria-hidden="true" className="size-5" stroke={1.8} />}
                >
                    {submitted.length ? (
                        submitted.map(([key, value]) => <DetailRow key={key} label={key} value={String(value)} mono />)
                    ) : (
                        <div className="flex items-start gap-3 px-4 py-5 text-sm text-slate-600">
                            <IconShieldCheck
                                aria-hidden="true"
                                className="mt-0.5 size-5 shrink-0 text-teal-700"
                                stroke={1.8}
                            />
                            <p>No privacy-safe submitted fields were recorded for this event.</p>
                        </div>
                    )}
                </DetailSection>
            </div>
        </Modal>
    );
}

function DetailSection({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
    return (
        <section aria-label={title} className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <h3 className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm font-extrabold uppercase tracking-wide text-teal-800">
                <span className="text-teal-700">{icon}</span>
                {title}
            </h3>
            <dl className="divide-y divide-slate-100">{children}</dl>
        </section>
    );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
    return (
        <div className="grid gap-1 px-4 py-3 sm:grid-cols-[8.5rem_1fr] sm:gap-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className={`break-words text-sm text-slate-800 ${mono ? 'font-mono text-xs' : ''}`}>{value}</dd>
        </div>
    );
}
