import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    session,
    loadFacilityRequests,
    loadFacilityRequest,
    sendFacilityRequest,
    replyFacilityRequest,
    type FacilityRequestSummary,
    type FacilityRequestDetail,
    type FacilityRequestStatus,
    type FacilityRequestCategory,
} from '../../api';
import { FormLabelText, Notice, LoadingState, StatusChip } from '../../shared/components';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { formatDisplayDate, formatDisplayInstantDateTime } from '../../utils/dateTime';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';

const categories: Record<FacilityRequestCategory, string> = {
    leave: 'Leave',
    off_day: 'Off day',
    schedule_conflict: 'Scheduling conflict',
    update: 'Update',
    other: 'Other concern',
};
const statuses: Record<FacilityRequestStatus, string> = {
    open: 'Open',
    in_review: 'In review',
    resolved: 'Resolved',
    declined: 'Declined',
};
const button =
    'rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50';
const field = 'mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm';
/** Sends private operational concerns and lets facility administrators respond. @example <FacilityRequests /> */
export default function FacilityRequests() {
    const token = session()?.token ?? '',
        admin = session()?.role === 'admin';
    const [facility, setFacility] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');
    const currentFacility = useRef(facility);
    const [params, setParams] = useSearchParams();
    const linkedFacility = params.get('facilityId');
    const linkedRequest = params.get('requestId')?.toLowerCase();
    const [items, setItems] = useState<FacilityRequestSummary[]>([]),
        [chosen, setChosen] = useState(''),
        [thread, setThread] = useState<{ id: string; detail: FacilityRequestDetail | null } | null>(null);
    const selected = linkedRequest ? (linkedFacility === facility ? linkedRequest : '') : chosen;
    const detail = thread?.id === selected ? thread.detail : null;
    const detailLoading = !!selected && thread?.id !== selected;
    const [statusFilter, setStatusFilter] = useState<FacilityRequestStatus | 'active' | ''>('active');
    const [categoryFilter, setCategoryFilter] = useState<FacilityRequestCategory | ''>('');
    const [page, setPage] = useState(1),
        [hasMore, setHasMore] = useState(false),
        [refresh, setRefresh] = useState(0),
        [loading, setLoading] = useState(true),
        [pending, setPending] = useState(false);
    const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
    const [category, setCategory] = useState('leave'),
        [subject, setSubject] = useState(''),
        [message, setMessage] = useState(''),
        [startsOn, setStartsOn] = useState(''),
        [endsOn, setEndsOn] = useState('');
    const [draft, setDraft] = useState<{ id: string; text: string } | null>(null),
        [status, setStatus] = useState<FacilityRequestStatus>('open');
    const reply = draft?.id === selected ? draft.text : '';
    useRealtimeInvalidation(() => {
        setLoading(true);
        setRefresh((n) => n + 1);
    });
    useEffect(() => {
        const change = () => {
            const next = sessionStorage.getItem('medqueue_active_facility') ?? '';
            currentFacility.current = next;
            setFacility(next);
            setItems([]);
            setLoading(true);
            setChosen('');
            setThread(null);
            setPage(1);
            setSubject('');
            setMessage('');
            setStartsOn('');
            setEndsOn('');
            setDraft(null);
            setNotice(null);
        };
        window.addEventListener('medqueue-facility-change', change);
        window.addEventListener('medqueue:facility-change', change);
        return () => {
            window.removeEventListener('medqueue-facility-change', change);
            window.removeEventListener('medqueue:facility-change', change);
        };
    }, []);
    useEffect(() => {
        if (!facility || !token) return;
        const controller = new AbortController();
        loadFacilityRequests(
            token,
            facility,
            page,
            controller.signal,
            admin
                ? { ...(statusFilter && { status: statusFilter }), ...(categoryFilter && { category: categoryFilter }) }
                : {},
        )
            .then((result) => {
                if (controller.signal.aborted) return;
                setItems(result.data.items);
                setHasMore(result.data.hasMore);
            })
            .catch((error) => {
                if (!controller.signal.aborted)
                    setNotice({
                        text: error instanceof Error ? error.message : 'Unable to load requests.',
                        error: true,
                    });
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [token, facility, page, refresh, admin, statusFilter, categoryFilter]);
    useEffect(() => {
        if (!selected || !facility) return;
        const controller = new AbortController();
        loadFacilityRequest(token, facility, selected, controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return;
                setThread({ id: selected, detail: result.data });
                setStatus(result.data.status);
            })
            .catch((error) => {
                if (!controller.signal.aborted) {
                    setThread({ id: selected, detail: null });
                    setNotice({
                        text: error instanceof Error ? error.message : 'Unable to load request.',
                        error: true,
                    });
                }
            });
        return () => controller.abort();
    }, [token, facility, selected, refresh]);
    const selectRequest = (id: string) => {
        if (linkedRequest) {
            const next = new URLSearchParams(params);
            next.delete('requestId');
            setParams(next, { replace: true });
        }
        setChosen(id);
        setThread(null);
        setDraft(null);
    };
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (pending) return;
        if (!!startsOn !== !!endsOn || (startsOn && endsOn < startsOn)) {
            setNotice({ text: 'Enter both affected dates, with the end on or after the start.', error: true });
            return;
        }
        const origin = facility;
        setPending(true);
        setNotice(null);
        try {
            const result = await sendFacilityRequest(token, {
                facilityId: Number(facility),
                category,
                subject,
                message,
                ...(startsOn ? { startsOn, endsOn } : {}),
            });
            if (currentFacility.current !== origin) return;
            setSubject('');
            setMessage('');
            setStartsOn('');
            setEndsOn('');
            selectRequest(result.data.id);
            setLoading(true);
            setPage(1);
            setRefresh((n) => n + 1);
            setNotice({ text: 'Request sent to your facility administrators.', error: false });
        } catch (error) {
            if (currentFacility.current === origin)
                setNotice({ text: error instanceof Error ? error.message : 'Unable to send request.', error: true });
        } finally {
            setPending(false);
        }
    };
    const respond = async (event: FormEvent) => {
        event.preventDefault();
        if (pending || !detail) return;
        const origin = facility;
        setPending(true);
        setNotice(null);
        try {
            await replyFacilityRequest(token, detail.id, {
                facilityId: Number(facility),
                message: reply,
                ...(admin ? { status } : {}),
            });
            if (currentFacility.current !== origin) return;
            setDraft(null);
            setRefresh((n) => n + 1);
            setNotice({ text: 'Reply saved and notification sent.', error: false });
        } catch (error) {
            if (currentFacility.current === origin)
                setNotice({ text: error instanceof Error ? error.message : 'Unable to save reply.', error: true });
        } finally {
            setPending(false);
        }
    };
    return (
        <section className="@container space-y-6" aria-labelledby="facility-requests-title">
            <header className="portal-page-header">
                <div className="portal-page-header-content">
                    <h1 id="facility-requests-title" className="text-3xl font-extrabold">
                        Facility Requests
                    </h1>
                    <p className="mt-2 text-sm text-slate-600">
                        {admin
                            ? 'Review and respond to concerns from your facility team.'
                            : 'Contact your facility administrators about leave, off days, scheduling conflicts, or updates.'}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                        Private to the sender and facility administrators. Request updates do not change schedules or
                        appointments. Avoid patient details and personal medical information.
                    </p>
                </div>
            </header>
            <div aria-live="polite">
                {notice && <Notice tone={notice.error ? 'danger' : 'success'}>{notice.text}</Notice>}
            </div>
            {!facility ? (
                <Notice tone="info">Choose a facility to use this tool.</Notice>
            ) : (
                <>
                    {!admin && (
                        <form
                            onSubmit={submit}
                            className="space-y-4 rounded border border-slate-200 bg-white p-5 shadow-sm"
                        >
                            <h2 className="text-lg font-bold">New request</h2>
                            <fieldset disabled={pending} className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1 text-sm font-semibold">
                                        <FormLabelText required>Category</FormLabelText>
                                        <SearchableDropdown
                                            ariaLabel="Category"
                                            value={category}
                                            onChange={setCategory}
                                            placeholder="Choose a category"
                                            searchPlaceholder="Search categories"
                                            options={Object.entries(categories).map(([value, label]) => ({
                                                value,
                                                label,
                                            }))}
                                        />
                                    </div>
                                    <label className="text-sm font-semibold">
                                        Subject
                                        <input
                                            required
                                            maxLength={120}
                                            className={field}
                                            value={subject}
                                            onChange={(e) => setSubject(e.target.value)}
                                        />
                                    </label>
                                    <label className="text-sm font-semibold">
                                        Affected start date (optional)
                                        <input
                                            type="date"
                                            className={field}
                                            value={startsOn}
                                            onChange={(e) => setStartsOn(e.target.value)}
                                        />
                                    </label>
                                    <label className="text-sm font-semibold">
                                        Affected end date (optional)
                                        <input
                                            type="date"
                                            min={startsOn || undefined}
                                            className={field}
                                            value={endsOn}
                                            onChange={(e) => setEndsOn(e.target.value)}
                                        />
                                    </label>
                                </div>
                                <label className="block text-sm font-semibold">
                                    Message
                                    <textarea
                                        required
                                        maxLength={2000}
                                        rows={4}
                                        className={field}
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        aria-describedby="request-message-help"
                                    />
                                </label>
                                <p id="request-message-help" className="text-xs text-slate-500">
                                    Up to 2,000 characters. Describe the operational change you need; do not include
                                    patient records.
                                </p>
                                <button className={button} type="submit">
                                    {pending ? 'Sending…' : 'Send request'}
                                </button>
                            </fieldset>
                        </form>
                    )}
                    <div className="grid items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                        <section
                            className="min-w-0 space-y-4 rounded border border-slate-200 bg-white p-5 shadow-sm"
                            aria-labelledby="request-list-title"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h2 id="request-list-title" className="text-lg font-bold">
                                    {admin ? 'Team requests' : 'Your requests'}
                                </h2>
                                <button
                                    type="button"
                                    className={button}
                                    disabled={loading || pending}
                                    onClick={() => {
                                        setLoading(true);
                                        setRefresh((n) => n + 1);
                                    }}
                                >
                                    Refresh
                                </button>
                            </div>
                            {admin && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <SearchableDropdown
                                        ariaLabel="Filter requests by status"
                                        placeholder="All statuses"
                                        searchPlaceholder="Search statuses"
                                        value={statusFilter || 'all'}
                                        onChange={(value) => {
                                            const next = value === 'all' ? '' : (value as typeof statusFilter);
                                            if (next === statusFilter) return;
                                            setStatusFilter(next);
                                            setPage(1);
                                            setLoading(true);
                                        }}
                                        options={[
                                            { value: 'active', label: 'Open and in review' },
                                            { value: 'all', label: 'All statuses' },
                                            ...Object.entries(statuses).map(([value, label]) => ({ value, label })),
                                        ]}
                                    />
                                    <SearchableDropdown
                                        ariaLabel="Filter requests by category"
                                        placeholder="All categories"
                                        searchPlaceholder="Search categories"
                                        value={categoryFilter || 'all'}
                                        onChange={(value) => {
                                            const next = value === 'all' ? '' : (value as FacilityRequestCategory);
                                            if (next === categoryFilter) return;
                                            setCategoryFilter(next);
                                            setPage(1);
                                            setLoading(true);
                                        }}
                                        options={[
                                            { value: 'all', label: 'All categories' },
                                            ...Object.entries(categories).map(([value, label]) => ({ value, label })),
                                        ]}
                                    />
                                </div>
                            )}
                            {loading && <LoadingState label="Loading requests" />}
                            {!loading && !items.length && <p className="text-sm text-slate-600">No requests found.</p>}
                            <ul className="space-y-2">
                                {items.map((item) => (
                                    <li key={item.id}>
                                        <button
                                            type="button"
                                            disabled={pending}
                                            aria-pressed={selected === item.id}
                                            onClick={() => {
                                                if (selected === item.id) return;
                                                selectRequest(item.id);
                                            }}
                                            className={`w-full rounded border border-[var(--portal-border)] p-3 text-left transition hover:border-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50 aria-pressed:border-teal-700 ${selected === item.id ? 'bg-[var(--color-mint)] [html[data-theme=dark]_&]:bg-[var(--portal-surface-raised)]' : 'bg-[var(--portal-surface)]'}`}
                                        >
                                            <span className="block break-words font-bold text-[var(--portal-accent,var(--color-clinical))]">
                                                {item.subject}
                                            </span>
                                            <span className="mt-1 block break-words text-xs text-slate-600">
                                                {categories[item.category]} · {statuses[item.status]}
                                            </span>
                                            <span className="mt-1 block break-words text-xs text-slate-600">
                                                {item.requester} · {formatDisplayInstantDateTime(item.createdAt)}
                                            </span>
                                            {!admin && item.startsOn && (
                                                <span className="mt-1 block text-xs text-slate-600">
                                                    Affected dates: {formatDisplayDate(item.startsOn)} –{' '}
                                                    {formatDisplayDate(item.endsOn)}
                                                </span>
                                            )}
                                            {!admin && item.latestAdminReply && (
                                                <span className="mt-1 block break-words text-xs text-slate-600">
                                                    Latest admin reply: {item.latestAdminReply}
                                                </span>
                                            )}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <div className="flex items-center justify-between gap-2">
                                <button
                                    className={button}
                                    type="button"
                                    disabled={page === 1 || loading || pending}
                                    onClick={() => {
                                        setLoading(true);
                                        setPage((n) => n - 1);
                                    }}
                                >
                                    Previous
                                </button>
                                <span className="text-xs">Page {page}</span>
                                <button
                                    className={button}
                                    type="button"
                                    disabled={!hasMore || loading || pending}
                                    onClick={() => {
                                        setLoading(true);
                                        setPage((n) => n + 1);
                                    }}
                                >
                                    Next
                                </button>
                            </div>
                        </section>
                        <section
                            className="min-w-0 space-y-4 rounded border border-slate-200 bg-white p-5 shadow-sm"
                            aria-labelledby="request-thread-title"
                            aria-busy={detailLoading}
                        >
                            <h2 id="request-thread-title" className="text-lg font-bold">
                                Request conversation
                            </h2>
                            {detailLoading ? (
                                <LoadingState label="Loading conversation" />
                            ) : !detail ? (
                                <p className="text-sm text-slate-600">
                                    {linkedRequest && linkedFacility !== facility
                                        ? 'This request belongs to another facility. Select that facility to open it.'
                                        : 'Choose a request to view its conversation.'}
                                </p>
                            ) : (
                                <>
                                    <div>
                                        <h3 className="break-words text-lg font-bold">{detail.subject}</h3>
                                        <p className="mt-1 text-sm text-slate-600">
                                            {detail.requester} · {categories[detail.category]}
                                        </p>
                                    </div>
                                    <StatusChip
                                        tone={
                                            detail.status === 'resolved'
                                                ? 'success'
                                                : detail.status === 'declined'
                                                  ? 'danger'
                                                  : 'info'
                                        }
                                    >
                                        {statuses[detail.status]}
                                    </StatusChip>
                                    {detail.startsOn && (
                                        <p className="text-sm">
                                            Affected dates: {formatDisplayDate(detail.startsOn)} –{' '}
                                            {formatDisplayDate(detail.endsOn)}
                                        </p>
                                    )}
                                    {admin &&
                                        detail.requesterDoctorId &&
                                        ['leave', 'off_day', 'schedule_conflict'].includes(detail.category) && (
                                            <Link
                                                className="inline-block rounded font-semibold text-clinical underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                                to={`/schedules?${new URLSearchParams({
                                                    doctorId: String(detail.requesterDoctorId),
                                                    ...(detail.startsOn ? { date: detail.startsOn } : {}),
                                                })}`}
                                            >
                                                View Doctor Schedule
                                            </Link>
                                        )}
                                    <p className="whitespace-pre-wrap break-words text-sm">{detail.message}</p>
                                    <p className="text-xs text-slate-500">
                                        Sent {formatDisplayInstantDateTime(detail.createdAt)}
                                    </p>
                                    <ol className="space-y-4">
                                        {detail.replies.map((item) => (
                                            <li key={item.id} className="border-t border-slate-200 pt-4">
                                                <p className="text-sm font-bold">
                                                    {item.author}{' '}
                                                    <span className="font-normal text-slate-500">({item.role})</span>
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {formatDisplayInstantDateTime(item.createdAt)} ·{' '}
                                                    {statuses[item.status]}
                                                </p>
                                                <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                                                    {item.message}
                                                </p>
                                            </li>
                                        ))}
                                    </ol>
                                    {admin || ['open', 'in_review'].includes(detail.status) ? (
                                        <form onSubmit={respond}>
                                            <fieldset disabled={pending} className="space-y-3">
                                                {admin && (
                                                    <div className="grid gap-1 text-sm font-semibold">
                                                        <FormLabelText required>Request status</FormLabelText>
                                                        <SearchableDropdown
                                                            ariaLabel="Request status"
                                                            value={status}
                                                            onChange={(value) =>
                                                                setStatus(value as FacilityRequestStatus)
                                                            }
                                                            placeholder="Choose a status"
                                                            searchPlaceholder="Search statuses"
                                                            options={Object.entries(statuses).map(([value, label]) => ({
                                                                value,
                                                                label,
                                                            }))}
                                                        />
                                                    </div>
                                                )}
                                                <label className="block text-sm font-semibold">
                                                    Reply
                                                    <textarea
                                                        required
                                                        maxLength={2000}
                                                        rows={3}
                                                        className={field}
                                                        value={reply}
                                                        onChange={(e) =>
                                                            setDraft({ id: selected, text: e.target.value })
                                                        }
                                                    />
                                                </label>
                                                <button className={button} type="submit">
                                                    {pending ? 'Saving…' : 'Send reply'}
                                                </button>
                                            </fieldset>
                                        </form>
                                    ) : (
                                        <p className="text-sm text-slate-600">
                                            This request is closed. Send a new request if you need further assistance.
                                        </p>
                                    )}
                                </>
                            )}
                        </section>
                    </div>
                </>
            )}
        </section>
    );
}
