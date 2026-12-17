import { actionButtonClass } from '../../shared/components/actionButtonClass';
/** Patient-side appointment booking and status workspace. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout.tsx';
import { ConfirmDialog, Notice, Pagination, StatusChip, TableSkeletonRows } from '../../shared/components';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { formatDisplayDate, formatDisplayInstantDate, formatDisplayTime } from '../../utils/dateTime';
import { standardTableClassName } from '../../routes/pagePresentation';
import PatientBookingModal, {
    type PatientAppointmentDraft,
    type PatientBookingContext,
} from './PatientBookingModal.tsx';

/**
 * Defines the appointment type.
 * @example
 * const value: Appointment = undefined as Appointment;
 */

type Appointment = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;
    referenceCode: string;
    facilityId: number;
    doctorId: number;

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
     * Represents facility Name.
     * @type {string}
     * @example
     * facilityName: undefined
     */

    facilityName: string;

    /**
     * Represents doctor First Name.
     * @type {string}
     * @example
     * doctorFirstName: undefined
     */

    doctorFirstName: string;

    /**
     * Represents doctor Last Name.
     * @type {string}
     * @example
     * doctorLastName: undefined
     */

    doctorLastName: string;

    isFollowup: boolean | null;
    patientComplaints?: string | null;
};

/**
 * Stores statuses for the current UI state or rendering flow.
 * @type {string[]}
 * @example
 * const statuses = value;
 */

const statuses: string[] = ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'referred'] as const;
type AppointmentStatusFilter = 'all' | (typeof statuses)[number];

const statusOptions = [
    {
        value: 'all',
        label: 'All statuses',
        description: 'Show every appointment',
        selectedDescription: '',
    },
    ...statuses.map((item) => ({
        value: item,
        label: item[0].toUpperCase() + item.slice(1),
        description: `Show ${item} appointments`,
        selectedDescription: '',
    })),
] satisfies Array<{ value: AppointmentStatusFilter; label: string; description: string; selectedDescription: string }>;

const statusTone = (status: string) => {
    if (status === 'completed') return 'success';
    if (status === 'pending') return 'warning';
    if (status === 'cancelled') return 'danger';
    return 'info';
};

/**
 * Renders the patient Appointments interface.
 * @returns () => import("react").JSX.Element, the rendered React element.
 * @example
 * <PatientAppointments />
 */

export default function PatientAppointments() {
    const location = useLocation();
    const navigate = useNavigate();
    const bookingContext = useMemo(() => {
        const params = new URLSearchParams(location.search);
        const positiveId = (key: 'facilityId' | 'doctorId') => {
            const value = Number(params.get(key));
            return Number.isInteger(value) && value > 0 ? String(value) : '';
        };
        const source = params.get('source');
        return {
            isBooking: params.has('book'),
            facilityId: positiveId('facilityId'),
            doctorId: positiveId('doctorId'),
            source: source === 'doctor' || source === 'facility' || source === 'specialization' ? source : null,
        } satisfies PatientBookingContext & { isBooking: boolean };
    }, [location.search]);
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import('../../api').Session}
     * @example
     * const current = value;
     */

    const current = session()!;

    /**
     * Stores [appointments, set Appointments] for the current UI state or rendering flow.
     * @type {[Appointment[], import('react').Dispatch<import('react').SetStateAction<Appointment[]>>]}
     * @example
     * const [appointments, setAppointments] = value;
     */

    const [appointments, setAppointments] = useState<Appointment[]>([]);

    /**
     * Stores [status, set Status] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [status, setStatus] = value;
     */

    const [status, setStatus] = useState<AppointmentStatusFilter>('all');

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [error, set Error] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState(false);

    /**
     * Stores [cancelled, set Cancelled] for the current UI state or rendering flow.
     * @type {[Appointment | null, import('react').Dispatch<import('react').SetStateAction<Appointment | null>>]}
     * @example
     * const [cancelled, setCancelled] = value;
     */

    const [cancelled, setCancelled] = useState<Appointment | null>(null);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);
    const [isBooking, setIsBooking] = useState(() => bookingContext.isBooking);
    const [editing, setEditing] = useState<PatientAppointmentDraft | null>(null);
    const [page, setPage] = useState(1);
    const [from, setFrom] = useState(''),
        [to, setTo] = useState(''),
        [order, setOrder] = useState('schedule-desc'),
        [visit, setVisit] = useState('all');
    const [appointmentSearch, setAppointmentSearch] = useState('');

    const closeBooking = () => {
        setIsBooking(false);
        if (new URLSearchParams(location.search).has('book')) {
            navigate('/patient/appointments', { replace: true });
        }
    };

    const openBooking = () => {
        setEditing(null);
        setIsBooking(true);
    };
    const openEdit = async (appointment: Appointment) => {
        try {
            const result = await request<{ data: { patientComplaints: string | null } }>(
                '/appointments/mine/' + encodeURIComponent(appointment.referenceCode),
                { token: current.token },
            );
            setEditing({ ...appointment, patientComplaints: result.data.patientComplaints });
            setIsBooking(true);
        } catch (error) {
            setError(true);
            setNotice(error instanceof Error ? error.message : 'Unable to load appointment details.');
        }
    };

    useEffect(() => {
        if (!bookingContext.isBooking) return;
        setIsBooking(true);
    }, [bookingContext]);

    /**
     * Performs the load operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * load()
     */

    const [total, setTotal] = useState(0);
    const appointmentsRequest = useRef<AbortController | null>(null);
    const token = current.token;
    const load = useCallback(
        (showLoading = true) => {
            appointmentsRequest.current?.abort();
            const controller = new AbortController();
            appointmentsRequest.current = controller;
            if (showLoading) setLoading(true);
            return request<{
                /**
                 * Represents data.
                 * @type {Appointment[]}
                 * @example
                 * data: undefined
                 */
                data: { rows: Appointment[]; total: number };
            }>(
                `/appointments/mine?${new URLSearchParams({ view: 'history', page: String(page), status, from, to, visit, order, search: appointmentSearch })}`,
                { token, signal: controller.signal },
            )
                .then((result) => {
                    if (!controller.signal.aborted) {
                        setAppointments(result.data.rows);
                        setTotal(result.data.total);
                        if (!result.data.rows.length && page > 1) setPage(1);
                    }
                })
                .catch((cause) => {
                    if (controller.signal.aborted) return;
                    setNotice(cause instanceof Error ? cause.message : 'Unable To Load Appointments.');
                    setError(true);
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        },
        [token, page, status, from, to, visit, order, appointmentSearch],
    );
    useRealtimeInvalidation(() => void load(false));
    useEffect(() => {
        void load();
        return () => appointmentsRequest.current?.abort();
    }, [load]);

    /**
     * Stores visible for the current UI state or rendering flow.
     * @type {Appointment[]}
     * @example
     * const visible = value;
     */

    const totalPages = Math.max(1, Math.ceil(total / 5));
    const safePage = Math.min(page, totalPages);
    const pagedAppointments = appointments;

    const handleBooked = async () => {
        setNotice(editing ? 'Appointment updated.' : 'Appointment request created.');
        setError(false);
        setEditing(null);
        setStatus('pending');
        setPage(1);
        closeBooking();
        await load();
    };

    /**
     * Performs the cancel operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * cancel()
     */

    const cancelBusy = useRef(false);
    const cancel = async () => {
        if (!cancelled || cancelBusy.current) return;
        cancelBusy.current = true;
        try {
            await request(`/appointments/mine/${cancelled.id}/cancel`, {
                method: 'POST',
                token: current.token,
                body: { reason: 'Cancelled By Patient' },
            });
            setCancelled(null);
            setNotice('Appointment Cancelled.');
            setError(false);
            await load();
        } catch (cause) {
            setNotice(cause instanceof Error ? cause.message : 'Unable To Cancel Appointment.');
            setError(true);
        } finally {
            cancelBusy.current = false;
        }
    };
    return (
        <PatientDashboardLayout>
            {notice && (
                <div className="mt-5">
                    <Notice tone={error ? 'danger' : 'success'}>{notice}</Notice>
                </div>
            )}
            <section className="patient-appointments-workspace mb-6 flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                            Your appointment register
                        </p>
                        <h1 className="mt-1 text-balance text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                            Your appointments
                        </h1>
                        <p className="mt-1 text-pretty text-sm text-slate-500">
                            Review your requests, appointment status, and follow-up visits.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openBooking}
                        className="min-h-10 rounded-xl bg-clinical px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        Book now
                    </button>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
                    <div>
                        <p className="text-sm font-bold text-slate-800">Schedule</p>
                        <p className="mt-0.5 text-pretty text-xs text-slate-500">
                            Search or filter your appointment history.
                        </p>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                        <input
                            type="search"
                            aria-label="Search by reference, facility, doctor, date, or time"
                            placeholder="Search appointments"
                            value={appointmentSearch}
                            onChange={(event) => {
                                setAppointmentSearch(event.target.value);
                                setPage(1);
                            }}
                            className="h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm sm:w-56"
                        />
                        <label>
                            From{' '}
                            <input
                                type="date"
                                value={from}
                                max={to || undefined}
                                onChange={(e) => {
                                    setFrom(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </label>
                        <label>
                            Through{' '}
                            <input
                                type="date"
                                value={to}
                                min={from || undefined}
                                onChange={(e) => {
                                    setTo(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </label>
                        <SearchableDropdown
                            searchPlaceholder="Find visit type"
                            ariaLabel="Visit type"
                            placeholder="All visits"
                            value={visit}
                            onChange={(v) => {
                                setVisit(v);
                                setPage(1);
                            }}
                            options={[
                                { value: 'all', label: 'All visits' },
                                { value: 'followup', label: 'Follow-up visits' },
                                { value: 'regular', label: 'Regular visits' },
                            ]}
                        />
                        <SearchableDropdown
                            searchPlaceholder="Find sort order"
                            ariaLabel="Sort appointments"
                            placeholder="Sort appointments"
                            value={order}
                            onChange={(v) => {
                                setOrder(v);
                                setPage(1);
                            }}
                            options={[
                                ['schedule-desc', 'Scheduled latest first'],
                                ['schedule-asc', 'Scheduled earliest first'],
                                ['updated-desc', 'Recently updated first'],
                                ['updated-asc', 'Oldest update first'],
                                ['doctor-asc', 'Doctor surname A–Z'],
                                ['doctor-desc', 'Doctor surname Z–A'],
                            ].map(([value, label]) => ({ value, label }))}
                        />
                        <div className="w-full sm:w-60 [&>.shared-dropdown]:mt-0">
                            <SearchableDropdown
                                ariaLabel="Filter appointments by status"
                                options={statusOptions}
                                value={status}
                                onChange={(nextStatus) => {
                                    setStatus(nextStatus as AppointmentStatusFilter);
                                    setPage(1);
                                }}
                                placeholder="All statuses"
                                searchPlaceholder="Search statuses"
                                emptyMessage="No statuses found."
                                triggerClassName="h-10 py-0!"
                            />
                        </div>
                    </div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">
                    <div className="patient-appointments-scroll min-h-0 flex-1 overflow-x-auto overflow-y-auto">
                        <table className={standardTableClassName}>
                            <thead className="bg-slate-50">
                                <tr>
                                    <th>Reference</th>
                                    <th>Schedule</th>
                                    <th>Status</th>
                                    <th>Facility</th>
                                    <th>Doctor</th>
                                    <th>Updated</th>
                                    <th className="w-px min-w-max">Actions</th>
                                </tr>
                            </thead>
                            <tbody aria-busy={loading}>
                                {loading ? (
                                    <TableSkeletonRows columns={7} />
                                ) : pagedAppointments.length ? (
                                    pagedAppointments.map((item) => (
                                        <tr key={item.id} className="transition-colors hover:bg-teal-50/40">
                                            <td className="whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        navigate(
                                                            `/patient/appointments/${encodeURIComponent(item.referenceCode)}`,
                                                        )
                                                    }
                                                    className="text-sm font-bold text-teal-700 underline decoration-teal-300 underline-offset-4 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                                >
                                                    {item.referenceCode}
                                                </button>
                                            </td>
                                            <td>
                                                <div className="space-y-1 whitespace-nowrap">
                                                    <p className="font-semibold text-slate-800">
                                                        {formatDisplayDate(item.appointmentDate)}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {formatDisplayTime(item.appointmentTime)}
                                                    </p>
                                                </div>
                                            </td>
                                            <td>
                                                <StatusChip tone={statusTone(item.status)}>{item.status}</StatusChip>
                                            </td>
                                            <td>{item.facilityName}</td>
                                            <td className="whitespace-nowrap">
                                                Dr. {item.doctorFirstName} {item.doctorLastName}
                                            </td>
                                            <td className="whitespace-nowrap">
                                                {item.updatedAt ? formatDisplayInstantDate(item.updatedAt) : '—'}
                                            </td>
                                            <td className="w-px min-w-max whitespace-nowrap">
                                                {['pending', 'confirmed'].includes(item.status) ? (
                                                    <div className="flex items-center gap-2">
                                                        {item.status === 'pending' && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEdit(item)}
                                                                className={actionButtonClass('info', 'compact')}
                                                            >
                                                                Edit
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => setCancelled(item)}
                                                            className={actionButtonClass('dangerOutline', 'compact')}
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={7} className="p-8 text-center text-sm text-slate-500">
                                            {appointmentSearch.trim() ||
                                            status !== 'all' ||
                                            from ||
                                            to ||
                                            visit !== 'all' ? (
                                                appointmentSearch.trim() ? (
                                                    'No appointments match your search.'
                                                ) : (
                                                    `No ${status === 'all' ? '' : `${status} `}appointments match these filters.`
                                                )
                                            ) : (
                                                // A first-time patient sees a clear next step instead of an empty register.
                                                <div className="mx-auto grid max-w-md justify-items-center gap-3 py-4">
                                                    <p className="text-base font-bold text-slate-800">
                                                        You have no appointments yet
                                                    </p>
                                                    <p className="text-pretty">
                                                        Find a facility or doctor, then request a time that works for
                                                        you. Your requests and visits will appear here.
                                                    </p>
                                                    <div className="mt-1 flex flex-wrap justify-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={openBooking}
                                                            className={actionButtonClass()}
                                                        >
                                                            Book an appointment
                                                        </button>
                                                        <Link to="/patient" className={actionButtonClass('secondary')}>
                                                            Find care
                                                        </Link>
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="border-t border-slate-100 p-4 sm:px-6">
                    <Pagination
                        page={safePage}
                        totalPages={totalPages}
                        onPageChange={setPage}
                        totalLabel={`${total} appointment${total === 1 ? '' : 's'}`}
                    />
                </div>
            </section>
            {isBooking && (
                <PatientBookingModal
                    token={current.token}
                    context={bookingContext}
                    appointment={editing}
                    onClose={() => {
                        setEditing(null);
                        closeBooking();
                    }}
                    onBooked={handleBooked}
                />
            )}
            <ConfirmDialog
                isOpen={!!cancelled}
                title="Cancel Appointment?"
                description="This appointment will be cancelled. Are you sure about this?"
                confirmLabel="Continue"
                onCancel={() => setCancelled(null)}
                onConfirm={() => void cancel()}
            />
        </PatientDashboardLayout>
    );
}
