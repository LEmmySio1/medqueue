import RowsPerPageDropdown from '../../shared/components/RowsPerPageDropdown';
/** Facility-scoped appointment queue with status tabs and actions. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiRequestError, confirmFacilityVisit, request, session } from '../../api';
import { appointmentBookingWindow } from '@medqueue/utils/src/helpers/appointmentSlots.ts';
import { actionButtonClass } from '../../shared/components/actionButtonClass';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import {
    ConfirmDialog,
    FormLabelText,
    Notice,
    PageActions,
    Pagination,
    RefreshListButton,
    ListLoadingOverlay,
    TableActionButton,
    TableSkeletonRows,
} from '../../shared/components';
import Modal from '../../shared/components/Modal';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { TabbedUi } from '../../shared/components/TabbedUi';
import { formatDisplayDateTime, formatDisplayInstantDate } from '../../utils/dateTime';
import { standardTableClassName } from '../../routes/pagePresentation';

/**
 * Defines the row type.
 * @example
 * const value: Row = undefined as Row;
 */

type Row = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;
    referenceCode: string;

    /**
     * Represents appointment Date.
     * @type {string}
     * @example
     * appointmentDate: undefined
     */

    appointmentDate: string;

    /**
     * Represents appointment Time.
     * @type {string | null}
     * @example
     * appointmentTime: undefined
     */

    appointmentTime: string | null;
    updatedAt: string | null;

    /**
     * Represents status.
     * @type {string}
     * @example
     * status: undefined
     */

    status: string;

    /**
     * Represents patient First Name.
     * @type {string}
     * @example
     * patientFirstName: undefined
     */

    patientFirstName: string;

    /**
     * Represents patient Last Name.
     * @type {string}
     * @example
     * patientLastName: undefined
     */

    patientLastName: string;

    /**
     * Represents doctor First Name.
     * @type {string}
     * @example
     * doctorFirstName: undefined
     */

    doctorFirstName: string;

    /** True when the signed-in user is the appointed or attending doctor; the API enforces it. */
    isCurrentDoctor?: boolean;

    /**
     * Represents doctor Last Name.
     * @type {string}
     * @example
     * doctorLastName: undefined
     */

    doctorLastName: string;
    isFollowup: boolean | null;
    isWalkIn?: boolean;
};

/**
 * Defines the page type.
 * @example
 * const value: Page = undefined as Page;
 */

type Page = {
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
 * Stores statuses for the current UI state or rendering flow.
 * @type {readonly ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred']}
 * @example
 * const statuses = value;
 */

const statuses = ['today', 'pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'] as const;

const statusClassNames: Record<string, string> = {
    confirmed: 'bg-sky-50 text-sky-800 ring-sky-200',
    ongoing: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    completed: 'bg-slate-100 text-slate-700 ring-slate-200',
    pending: 'bg-amber-50 text-amber-800 ring-amber-200',
    cancelled: 'bg-rose-50 text-rose-800 ring-rose-200',
};

/**
 * Performs the token operation.
 * @returns () => string, the result of the operation.
 * @example
 * token()
 */

const token = () => session()?.token ?? '';

/**
 * Performs the facility Id operation.
 * @returns () => string, the result of the operation.
 * @example
 * facilityId()
 */

const facilityId = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/**
 * Renders the appointment List interface.
 * @returns () => import("react").JSX.Element, the rendered React element.
 * @example
 * <AppointmentList />
 */

export default function AppointmentList() {
    const navigate = useNavigate();
    /**
     * Stores [result, set Result] for the current UI state or rendering flow.
     * @type {[Page, import('react').Dispatch<import('react').SetStateAction<Page>>]}
     * @example
     * const [result, setResult] = value;
     */

    const [result, setResult] = useState<Page>({ rows: [], page: 1, total: 0, totalPages: 1 });

    /**
     * Stores [status, set Status] for the current UI state or rendering flow.
     * @type {['completed' | 'pending' | 'cancelled' | 'confirmed' | 'ongoing', import('react').Dispatch<import('react').SetStateAction<'completed' | 'pending' | 'cancelled' | 'confirmed' | 'ongoing'>>]}
     * @example
     * const [status, setStatus] = value;
     */

    const [status, setStatus] = useState<(typeof statuses)[number]>(() =>
        new URLSearchParams(window.location.search).get('status') === 'pending' ? 'pending' : 'today',
    );

    /**
     * Stores [page, set Page] for the current UI state or rendering flow.
     * @type {[number, import('react').Dispatch<import('react').SetStateAction<number>>]}
     * @example
     * const [page, setPage] = value;
     */

    const [page, setPage] = useState(1);

    /**
     * Stores [size, set Size] for the current UI state or rendering flow.
     * @type {[number, import('react').Dispatch<import('react').SetStateAction<number>>]}
     * @example
     * const [size, setSize] = value;
     */

    const [size, setSize] = useState(20);

    /**
     * Stores [search, set Search] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [search, setSearch] = value;
     */

    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search);
    const [followup, setFollowup] = useState<'all' | 'yes' | 'no'>('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [sortKey, setSortKey] = useState<keyof Row>('updatedAt');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [cancelling, set Cancelling] for the current UI state or rendering flow.
     * @type {[Row | null, import('react').Dispatch<import('react').SetStateAction<Row | null>>]}
     * @example
     * const [cancelling, setCancelling] = value;
     */

    const [cancelling, setCancelling] = useState<Row | null>(null);

    /**
     * Stores [cancel Reason, set Cancel Reason] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [cancelReason, setCancelReason] = value;
     */

    const [cancelReason, setCancelReason] = useState('');

    /**
     * Stores [confirming, set Confirming] for the current UI state or rendering flow.
     * @type {[Row | null, import('react').Dispatch<import('react').SetStateAction<Row | null>>]}
     * @example
     * const [confirming, setConfirming] = value;
     */

    const [confirming, setConfirming] = useState<Row | null>(null);
    const [editConfirmation, setEditConfirmation] = useState<Row | null>(null);
    const [editing, setEditing] = useState<Row | null>(null);
    const [savingEdit, setSavingEdit] = useState(false);
    const [editError, setEditError] = useState('');

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(false);

    const [notifyingId, setNotifyingId] = useState<number | null>(null);
    const [delayTarget, setDelayTarget] = useState<{ row: Row; facility: string } | null>(null);
    const [delayMinutes, setDelayMinutes] = useState('');
    const [delayError, setDelayError] = useState('');
    const [sendingDelay, setSendingDelay] = useState(false);

    /**
     * Stores role for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const role = value;
     */

    const role = session()?.role ?? '';

    /**
     * Stores show Id for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const showId = value;
     */

    const showId = ['root', 'admin'].includes(role);

    /**
     * Stores can Cancel for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const canCancel = value;
     */

    const canCancel = ['root', 'admin', 'doctor', 'staff'].includes(role);

    /**
     * Stores can Confirm for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const canConfirm = value;
     */

    const canConfirm = ['root', 'admin', 'doctor', 'staff'].includes(role);
    /** Doctors may confirm or cancel only visits they handle; other roles keep facility-wide control. */
    const canActOn = (row: Row, allowed: boolean) => allowed && (role !== 'doctor' || row.isCurrentDoctor === true);
    const canNotify = ['admin', 'staff'].includes(role);
    const operationalDate = appointmentBookingWindow().from;

    /**
     * Performs the load operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * load()
     */

    const load = () => {
        setLoading(true);
        const isToday = status === 'today';
        return request<{
            /**
             * Represents data.
             * @type {Page}
             * @example
             * data: undefined
             */
            data: Page;
        }>(
            `/admin/appointments${isToday ? '/today' : ''}?${new URLSearchParams({
                facilityId: facilityId(),
                ...(isToday ? {} : { status }),
                ...(!isToday && dateFrom ? { dateFrom } : {}),
                ...(!isToday && dateTo ? { dateTo } : {}),
                page: String(page),
                pageSize: String(size),
                search: debouncedSearch,
                ...(followup === 'all' ? {} : { followup }),
                sortBy: sortKey,
                sortDirection,
            })}`,
            { token: token() },
        )
            .then((r) => setResult(r.data))
            .catch((e: Error) => setNotice(e.message))
            .finally(() => setLoading(false));
    };
    useRealtimeInvalidation(() => void load());
    useEffect(() => {
        void load();
    }, [status, page, size, debouncedSearch, followup, dateFrom, dateTo, sortDirection, sortKey]);

    const sortedRows = [...result.rows].sort((left, right) => {
        const comparison = String(left[sortKey] ?? '').localeCompare(String(right[sortKey] ?? ''), undefined, {
            numeric: true,
        });
        return comparison * (sortDirection === 'asc' ? 1 : -1);
    });
    const sortBy = (key: keyof Row) => {
        setSortDirection((direction) => (sortKey === key && direction === 'asc' ? 'desc' : 'asc'));
        setSortKey(key);
        setPage(1);
    };
    const sortableHeader = (label: string, key: keyof Row) => (
        <button
            type="button"
            onClick={() => sortBy(key)}
            className="inline-flex items-center gap-1 hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
        >
            {label}
            <span aria-hidden="true">{sortKey === key ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}</span>
        </button>
    );

    /**
     * Performs the cancel operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * cancel()
     */

    const cancelBusy = useRef(false);
    const [cancelPending, setCancelPending] = useState(false);
    const cancel = async () => {
        if (!cancelling || cancelBusy.current) return;
        cancelBusy.current = true;
        setCancelPending(true);
        try {
            /**
             * Stores r for the current UI state or rendering flow.
             * @type {{ message: string; }}
             * @example
             * const r = value;
             */

            const r = await request<{
                /**
                 * Represents message.
                 * @type {string}
                 * @example
                 * message: undefined
                 */
                message: string;
            }>(`/admin/appointments/${cancelling.id}/cancel`, {
                method: 'POST',
                token: token(),
                body: { facilityId: Number(facilityId()), reason: cancelReason.trim() || undefined },
            });
            setNotice(r.message);
            setCancelling(null);
            setCancelReason('');
            await load();
        } catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Unable to cancel the appointment.');
            if (cause instanceof ApiRequestError && [403, 404].includes(cause.status)) {
                setCancelling(null);
                await load();
            }
        } finally {
            cancelBusy.current = false;
            setCancelPending(false);
        }
    };

    /**
     * Performs the confirm operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * confirm()
     */

    const [savingConfirmation, setSavingConfirmation] = useState(false);
    const visitInstructionsRef = useRef<HTMLTextAreaElement>(null);
    const confirm = async (visitInstructions: string) => {
        if (!confirming || savingConfirmation) return;
        setSavingConfirmation(true);
        try {
            const r = await confirmFacilityVisit(token(), confirming.id, Number(facilityId()), visitInstructions);
            setNotice(r.message);
            setConfirming(null);
            await load();
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable To Confirm Appointment.');
            if (error instanceof ApiRequestError && [403, 404].includes(error.status)) {
                setConfirming(null);
                await load();
            }
        } finally {
            setSavingConfirmation(false);
        }
    };

    const notify = async (row: Row) => {
        if (notifyingId !== null || row.status !== 'confirmed') return;
        setNotifyingId(row.id);
        try {
            const response = await request<{ message: string }>(`/admin/appointments/${row.id}/notify`, {
                method: 'POST',
                token: token(),
                body: { facilityId: Number(facilityId()) },
            });
            setNotice(response.message);
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable to send appointment notification.');
        } finally {
            setNotifyingId(null);
        }
    };
    const notifyDelay = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!delayTarget || sendingDelay) return;
        if (delayTarget.facility !== facilityId()) {
            setDelayError('The active facility changed. Close this dialog and select the appointment again.');
            return;
        }
        setSendingDelay(true);
        setDelayError('');
        try {
            const result = await request<{ message: string }>(
                `/admin/appointments/${delayTarget.row.id}/notify-delay`,
                {
                    method: 'POST',
                    token: token(),
                    body: {
                        facilityId: Number(delayTarget.facility),
                        ...(delayMinutes === '' ? {} : { estimatedMinutes: Number(delayMinutes) }),
                    },
                },
            );
            setNotice(result.message);
            setDelayTarget(null);
        } catch (error) {
            setDelayError(error instanceof Error ? error.message : 'Unable to send delay notification.');
        } finally {
            setSendingDelay(false);
        }
    };
    const updateAppointment = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing || savingEdit) return;
        try {
            setSavingEdit(true);
            setEditError('');
            const values = Object.fromEntries(new FormData(event.currentTarget));
            const response = await request<{ message: string }>(`/admin/appointments/${editing.id}`, {
                method: 'PUT',
                token: token(),
                body: { ...values, facilityId: Number(facilityId()) },
            });
            setNotice(response.message);
            setEditing(null);
            await load();
        } catch (error) {
            setEditError(error instanceof Error ? error.message : 'Unable to reschedule appointment.');
        } finally {
            setSavingEdit(false);
        }
    };
    return (
        <>
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            Facility Operations
                        </p>
                        <h1 className="mt-1 text-3xl font-extrabold">Appointments</h1>
                    </div>
                </div>
            </section>
            <PageActions
                attached
                search={
                    <input
                        className="w-full min-w-0 sm:w-[22rem]"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Search Appointments"
                        aria-label="Search appointments"
                    />
                }
            >
                <RefreshListButton onClick={() => void load()} loading={loading} />
                <SearchableDropdown
                    value={followup}
                    onChange={(value) => {
                        setFollowup(value as typeof followup);
                        setPage(1);
                    }}
                    placeholder="All visits"
                    searchPlaceholder="Search visit types"
                    ariaLabel="Visit type"
                    placement="auto"
                    triggerClassName="min-w-44"
                    options={[
                        { value: 'all', label: 'All visits' },
                        { value: 'yes', label: 'Follow-up only' },
                        { value: 'no', label: 'Not follow-up' },
                    ]}
                />
                {status !== 'today' && (
                    <>
                        <input
                            type="date"
                            aria-label="From date"
                            value={dateFrom}
                            onChange={(event) => {
                                setDateFrom(event.target.value);
                                setPage(1);
                            }}
                        />
                        <input
                            type="date"
                            aria-label="To date"
                            value={dateTo}
                            onChange={(event) => {
                                setDateTo(event.target.value);
                                setPage(1);
                            }}
                        />
                    </>
                )}
            </PageActions>
            <TabbedUi
                id="facility-appointment-status"
                label="Appointment Status"
                items={statuses.map((item) => ({
                    value: item,
                    label: item === 'today' ? "Today's Appointments" : item,
                }))}
                value={status}
                onChange={(item) => {
                    setStatus(item);
                    if (item === 'today') {
                        setDateFrom('');
                        setDateTo('');
                    }
                    setPage(1);
                }}
                className="mt-6"
            />
            {notice && (
                <div className="mt-4">
                    <Notice>{notice}</Notice>
                </div>
            )}
            <section className="relative mt-5 self-start overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-teal-50/50 px-5 py-4">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                            Facility Appointment Queue
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                            {status === 'today'
                                ? 'All appointments scheduled today'
                                : `${String(status)[0].toUpperCase() + String(status).substring(1)} appointments assigned to`}
                        </p>
                    </div>
                    <span className="rounded bg-teal-50 px-2 py-1 text-xs font-bold text-teal-900">
                        {result.total} Total
                    </span>
                </div>
                <div className="overflow-x-auto">
                    <table className={standardTableClassName}>
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                {showId && <th>{sortableHeader('ID', 'id')}</th>}
                                <th>{sortableHeader('Reference', 'referenceCode')}</th>
                                <th>{sortableHeader('Schedule', 'appointmentDate')}</th>
                                <th>{sortableHeader('Patient', 'patientFirstName')}</th>
                                <th>{sortableHeader('Doctor', 'doctorFirstName')}</th>
                                {status === 'today' && <th>Status</th>}
                                <th>{sortableHeader('Updated', 'updatedAt')}</th>
                                <th className="w-px min-w-max whitespace-nowrap px-4 py-3 text-[11px] font-extrabold uppercase tracking-[.08em] text-slate-500">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {(!loading || result.rows.length > 0) &&
                                sortedRows.map((row) => (
                                    <tr key={row.id} className="transition-colors hover:bg-teal-50/40">
                                        {showId && <td className="px-4 py-3 align-middle text-slate-700">{row.id}</td>}
                                        <td className="px-4 py-3 align-middle">
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/appointments/${row.id}`)}
                                                className="text-sm font-bold text-teal-700 underline decoration-teal-300 underline-offset-4 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                            >
                                                {row.referenceCode}
                                            </button>
                                        </td>
                                        <td className="px-4 py-3 align-middle text-slate-700">
                                            <div className="space-y-1">
                                                <p>{formatDisplayDateTime(row.appointmentDate, row.appointmentTime)}</p>
                                                {row.isWalkIn && (
                                                    <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
                                                        Walk-in
                                                    </p>
                                                )}
                                                {row.isFollowup && (
                                                    <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
                                                        Follow-up
                                                    </p>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 align-middle text-slate-700">
                                            {row.patientFirstName} {row.patientLastName}
                                        </td>
                                        <td className="px-4 py-3 align-middle text-slate-700">
                                            Dr. {row.doctorFirstName} {row.doctorLastName}
                                        </td>
                                        {status === 'today' && (
                                            <td className="px-4 py-3 align-middle">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-extrabold capitalize ring-1 ring-inset ${statusClassNames[row.status] ?? 'bg-slate-100 text-slate-700 ring-slate-200'}`}
                                                >
                                                    {row.status}
                                                </span>
                                            </td>
                                        )}
                                        <td className="whitespace-nowrap px-4 py-3 align-middle text-slate-700">
                                            {row.updatedAt ? formatDisplayInstantDate(row.updatedAt) : '—'}
                                        </td>
                                        <td className="w-px min-w-max whitespace-nowrap px-4 py-3 align-middle text-slate-700">
                                            <div className="inline-flex items-center gap-2">
                                                <TableActionButton onClick={() => navigate(`/appointments/${row.id}`)}>
                                                    View
                                                </TableActionButton>
                                                {status === 'today' &&
                                                    ['nurse', 'staff'].includes(role) &&
                                                    ['confirmed', 'ongoing'].includes(row.status) && (
                                                        <TableActionButton
                                                            variant="success"
                                                            onClick={() =>
                                                                navigate(
                                                                    `/nursing/todays-appointments?appointmentId=${row.id}`,
                                                                )
                                                            }
                                                        >
                                                            Record vitals
                                                        </TableActionButton>
                                                    )}
                                                {status === 'pending' && ['root', 'admin', 'staff'].includes(role) && (
                                                    <TableActionButton
                                                        variant="info"
                                                        onClick={() => setEditConfirmation(row)}
                                                    >
                                                        Edit
                                                    </TableActionButton>
                                                )}
                                                {canActOn(row, canConfirm) && status === 'pending' && (
                                                    <TableActionButton
                                                        variant="success"
                                                        onClick={() => setConfirming(row)}
                                                    >
                                                        Confirm
                                                    </TableActionButton>
                                                )}
                                                {canActOn(row, canCancel) &&
                                                    (status === 'pending' || status === 'confirmed') && (
                                                        <TableActionButton
                                                            variant="danger"
                                                            onClick={() => {
                                                                setCancelReason('');
                                                                setCancelling(row);
                                                            }}
                                                        >
                                                            Cancel
                                                        </TableActionButton>
                                                    )}
                                                {canNotify && row.status === 'confirmed' && (
                                                    <TableActionButton
                                                        variant="primary"
                                                        disabled={notifyingId !== null}
                                                        onClick={() => void notify(row)}
                                                    >
                                                        {notifyingId === row.id ? 'Notifying…' : 'Notify'}
                                                    </TableActionButton>
                                                )}
                                                {canNotify &&
                                                    row.status === 'confirmed' &&
                                                    row.appointmentDate.slice(0, 10) === operationalDate && (
                                                        <TableActionButton
                                                            variant="secondary"
                                                            onClick={() => {
                                                                setDelayMinutes('');
                                                                setDelayError('');
                                                                setDelayTarget({ row, facility: facilityId() });
                                                            }}
                                                        >
                                                            Notify of delay
                                                        </TableActionButton>
                                                    )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            {loading && !result.rows.length ? (
                                <TableSkeletonRows columns={showId ? 7 : 6} />
                            ) : (
                                result.rows.length === 0 && (
                                    <tr>
                                        <td colSpan={showId ? 7 : 6} className="p-8 text-center text-slate-600">
                                            {status === 'today'
                                                ? 'No appointments match today’s filters.'
                                                : 'No appointments found for this status.'}
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </table>
                </div>
                {loading && result.rows.length > 0 && <ListLoadingOverlay label="Refreshing appointments" />}
                <div className="border-t p-4">
                    <Pagination
                        page={page}
                        totalPages={result.totalPages}
                        onPageChange={setPage}
                        totalLabel={`${result.total} Results`}
                    >
                        <RowsPerPageDropdown
                            value={size}
                            onChange={(rows) => {
                                setSize(rows);
                                setPage(1);
                            }}
                        />
                    </Pagination>
                </div>
            </section>
            {delayTarget && (
                <Modal
                    title="Notify patient of delay"
                    size="small"
                    isSubmitting={sendingDelay}
                    onClose={() => setDelayTarget(null)}
                    footerActions={
                        <button
                            type="submit"
                            form="appointment-delay-form"
                            disabled={sendingDelay}
                            className={actionButtonClass()}
                        >
                            {sendingDelay ? 'Sending…' : 'Send delay notification'}
                        </button>
                    }
                >
                    <form
                        id="appointment-delay-form"
                        onSubmit={(event) => void notifyDelay(event)}
                        className="grid gap-4"
                    >
                        <p className="text-sm text-slate-600">
                            Send a private portal notification to {delayTarget.row.patientFirstName}{' '}
                            {delayTarget.row.patientLastName}. Their confirmed appointment time stays the same.
                        </p>
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText optional>Estimated delay in minutes</FormLabelText>
                            <input
                                type="number"
                                min={1}
                                max={1440}
                                step={1}
                                value={delayMinutes}
                                onChange={(event) => setDelayMinutes(event.target.value)}
                                disabled={sendingDelay}
                            />
                        </label>
                        {delayError && <Notice tone="danger">{delayError}</Notice>}
                    </form>
                </Modal>
            )}
            <ConfirmDialog
                isOpen={!!editConfirmation}
                title="Edit appointment?"
                description={
                    editConfirmation
                        ? `You are about to reschedule the pending appointment for ${editConfirmation.patientFirstName} ${editConfirmation.patientLastName}.`
                        : ''
                }
                confirmLabel="Review and edit"
                tone="warning"
                icon="✎"
                onCancel={() => setEditConfirmation(null)}
                onConfirm={() => {
                    setEditError('');
                    setEditing(editConfirmation);
                    setEditConfirmation(null);
                }}
            />
            {editing && (
                <Modal
                    title={`Edit appointment for ${editing.patientFirstName} ${editing.patientLastName}`}
                    onClose={() => setEditing(null)}
                    isSubmitting={savingEdit}
                    footerActions={
                        <button
                            form="edit-facility-appointment"
                            type="submit"
                            disabled={savingEdit}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                        >
                            {savingEdit ? 'Saving…' : 'Save changes'}
                        </button>
                    }
                >
                    <p className="mb-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        Editing pending appointment for{' '}
                        <strong>
                            {editing.patientFirstName} {editing.patientLastName}
                        </strong>
                        .
                    </p>
                    {editError && (
                        <p role="alert" className="mb-3 text-sm font-semibold text-red-700">
                            {editError}
                        </p>
                    )}
                    <form id="edit-facility-appointment" onSubmit={updateAppointment} className="grid gap-4">
                        <label className="grid gap-1 text-sm font-bold">
                            Date
                            <input
                                name="appointmentDate"
                                type="date"
                                required
                                defaultValue={editing.appointmentDate}
                                className="rounded border border-slate-300 px-3 py-2 font-normal"
                            />
                        </label>
                        <label className="grid gap-1 text-sm font-bold">
                            Time
                            <input
                                name="appointmentTime"
                                type="time"
                                required
                                defaultValue={editing.appointmentTime?.slice(0, 5) ?? ''}
                                className="rounded border border-slate-300 px-3 py-2 font-normal"
                            />
                        </label>
                    </form>
                </Modal>
            )}
            <ConfirmDialog
                isOpen={!!cancelling}
                title="Cancel Appointment?"
                description={
                    cancelling
                        ? `Cancel the appointment for ${cancelling.patientFirstName} ${cancelling.patientLastName}?`
                        : ''
                }
                confirmLabel="Cancel Appointment"
                tone="danger"
                icon="!"
                confirmDisabled={cancelPending || (cancelling?.status === 'confirmed' && !cancelReason.trim())}
                onCancel={() => {
                    setCancelling(null);
                    setCancelReason('');
                }}
                onConfirm={() => void cancel()}
            >
                <label className="mt-4 block text-sm font-bold text-slate-700">
                    <FormLabelText
                        required={cancelling?.status === 'confirmed'}
                        optional={cancelling?.status !== 'confirmed'}
                    >
                        Cancel Reason
                    </FormLabelText>
                    <textarea
                        id="appointment-cancel-reason"
                        required={cancelling?.status === 'confirmed'}
                        aria-invalid={cancelling?.status === 'confirmed' && !cancelReason.trim()}
                        aria-describedby="appointment-cancel-reason-help"
                        value={cancelReason}
                        onChange={(event) => setCancelReason(event.target.value)}
                        maxLength={500}
                        rows={3}
                        placeholder="Add a reason for cancellation"
                        className="mt-1.5 w-full resize-none rounded border border-slate-300 px-3 py-2.5 text-sm"
                    />
                    <span id="appointment-cancel-reason-help" className="mt-1 block text-xs font-normal text-slate-500">
                        Select a common reason or write a specific explanation.
                    </span>
                </label>
                <fieldset className="mt-3">
                    <legend className="text-xs font-bold uppercase tracking-wide text-slate-600">Common reasons</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {[
                            'Clinic closure or service disruption.',
                            'Clinician is unavailable.',
                            'Patient requested cancellation.',
                            'Patient rescheduled the appointment.',
                        ].map((reason) => (
                            <button
                                key={reason}
                                type="button"
                                onClick={() => setCancelReason(reason)}
                                className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:border-teal-500 hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                {reason}
                            </button>
                        ))}
                    </div>
                </fieldset>
            </ConfirmDialog>
            <ConfirmDialog
                isOpen={!!confirming}
                title="Confirm Appointment?"
                description={
                    confirming
                        ? `Approve the appointment for ${confirming.patientFirstName} ${confirming.patientLastName}?`
                        : ''
                }
                confirmLabel={savingConfirmation ? 'Confirming…' : 'Confirm Appointment'}
                confirmDisabled={savingConfirmation}
                tone="success"
                icon="✓"
                onCancel={() => {
                    if (!savingConfirmation) setConfirming(null);
                }}
                onConfirm={() => {
                    const instructions = visitInstructionsRef.current?.value ?? '';
                    void confirm(instructions);
                }}
            >
                <label className="grid gap-1.5 text-sm font-semibold">
                    Visit instructions (optional)
                    <textarea
                        key={confirming?.id}
                        ref={visitInstructionsRef}
                        maxLength={1000}
                        rows={3}
                        placeholder="Building, floor, room, or clinic contact"
                    />
                </label>
            </ConfirmDialog>
        </>
    );
}
