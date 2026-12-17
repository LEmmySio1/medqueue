import ArrivalIndicator from '../../shared/components/ArrivalIndicator';
import { filterAppointmentSearch } from '../../utils/appointmentSearch';
import { actionButtonClass } from '../../shared/components/actionButtonClass';
import ConsultationTiming from '../../shared/components/ConsultationTiming';
import { useEffect, useRef, useState } from 'react';
import { IconRefresh } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import Modal from '../../shared/components/Modal';
import { ConfirmDialog, FormLabelText, LoadingState, Notice, StatusChip } from '../../shared/components';
import {
    doctorAppointmentAction,
    type DoctorAppointmentFilter,
    type DoctorAppointmentStatus,
    filterFacilityDoctorAppointmentCards,
    formatDoctorAppointmentDate,
    formatDoctorAppointmentTime,
    orderDoctorAppointmentCards,
} from '../../utils/doctorAppointments';

/**
 * Defines the appointment type.
 * @example
 * const value: Appointment = undefined as Appointment;
 */

type Appointment = {
    arrivedAt: string | null;
    hasRecordedVitals: boolean;
    consultationTimingKind: string | null;
    consultationTimingReason: string | null;
    durationMinutes: number;
    consultationStartedAt: string | null;
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents patient User Id.
     * @type {number}
     * @example
     * patientUserId: undefined
     */

    patientUserId: number;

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

    /**
     * Represents status.
     * @type {DoctorAppointmentStatus}
     * @example
     * status: undefined
     */

    status: DoctorAppointmentStatus;

    /**
     * Represents reference Code.
     * @type {string | null}
     * @example
     * referenceCode: undefined
     */

    referenceCode: string | null;
    isWalkIn?: boolean;

    /**
     * Represents cancel Reason.
     * @type {string | null}
     * @example
     * cancelReason: undefined
     */

    cancelReason: string | null;

    /**
     * Represents has Outcome.
     * @type {boolean}
     * @example
     * hasOutcome: undefined
     */

    hasOutcome: boolean;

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
     * Represents doctor Id.
     * @type {number}
     * @example
     * doctorId: undefined
     */

    doctorId: number;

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

    /**
     * Represents doctor Specialization.
     * @type {string | null}
     * @example
     * doctorSpecialization: undefined
     */

    doctorSpecialization: string | null;

    /**
     * Represents is Owned By Current Doctor.
     * @type {boolean}
     * @example
     * isOwnedByCurrentDoctor: undefined
     */

    isOwnedByCurrentDoctor: boolean;

    /**
     * Represents is Attended By Current Doctor.
     * @type {boolean}
     * @example
     * isAttendedByCurrentDoctor: undefined
     */

    isAttendedByCurrentDoctor: boolean;
};

/**
 * Defines the appointment List type.
 * @example
 * const value: AppointmentList = undefined as AppointmentList;
 */

type AppointmentList = {
    /**
     * Represents rows.
     * @type {Appointment[]}
     * @example
     * rows: undefined
     */
    rows: Appointment[];
    /**
     * Represents has Ongoing.
     * @type {boolean}
     * @example
     * hasOngoing: undefined
     */
    hasOngoing: boolean;
};

/**
 * Stores empty List for the current UI state or rendering flow.
 * @type {AppointmentList}
 * @example
 * const emptyList = value;
 */

const emptyList: AppointmentList = { rows: [], hasOngoing: false };

/**
 * Stores status Options for the current UI state or rendering flow.
 * @type {{ value: string; label: string; description: string; selectedDescription: string; }[]}
 * @example
 * const statusOptions = value;
 */

const statusOptions = [
    {
        value: 'all',
        label: 'All Appointments',
        description: 'Every visit scheduled for today.',
        selectedDescription: '',
    },
    { value: 'ongoing', label: 'Ongoing', description: 'Visits currently in progress.', selectedDescription: '' },
    { value: 'confirmed', label: 'Confirmed', description: 'Visits ready to queue in.', selectedDescription: '' },
    { value: 'pending', label: 'Pending', description: 'Visits awaiting confirmation.', selectedDescription: '' },
    { value: 'completed', label: 'Completed', description: 'Visits finished today.', selectedDescription: '' },
    { value: 'cancelled', label: 'Cancelled', description: 'Visits cancelled today.', selectedDescription: '' },
    {
        value: 'referred',
        label: 'Referred',
        description: 'Visits transferred to another facility.',
        selectedDescription: '',
    },
];

/**
 * Stores status Styles for the current UI state or rendering flow.
 * @type {Record<DoctorAppointmentStatus, string>}
 * @example
 * const statusStyles = value;
 */

const statusStyles: Record<DoctorAppointmentStatus, string> = {
    ongoing: 'bg-emerald-50 text-emerald-900',
    confirmed: 'bg-slate-100 text-slate-800',
    pending: 'bg-amber-50 text-amber-900',
    completed: 'bg-sky-50 text-sky-900',
    cancelled: 'bg-red-50 text-red-800',
    referred: 'bg-teal-50 text-teal-900',
};

/** Lists the active-facility current-day queue for the signed-in doctor. @example <TodayAppointments /> */
export default function FacilityTodaysAppointments() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    const isDoctor = current?.role.toLowerCase() === 'doctor';

    /**
     * Stores navigate for the current UI state or rendering flow.
     * @type {import("react-router-dom").NavigateFunction}
     * @example
     * const navigate = value;
     */

    const navigate = useNavigate();

    /**
     * Stores token for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const token = value;
     */

    const token = current?.token;

    /**
     * Stores [facility Id, set Facility Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [facilityId, setFacilityId] = value;
     */

    const [facilityId, setFacilityId] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');

    /**
     * Stores [revision, set Revision] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [revision, setRevision] = value;
     */

    const [revision, setRevision] = useState(0);
    useRealtimeInvalidation(() => setRevision((value) => value + 1));

    /**
     * Stores [status Filter, set Status Filter] for the current UI state or rendering flow.
     * @type {[DoctorAppointmentFilter, import("react").Dispatch<import("react").SetStateAction<DoctorAppointmentFilter>>]}
     * @example
     * const [statusFilter, setStatusFilter] = value;
     */

    const [statusFilter, setStatusFilter] = useState<DoctorAppointmentFilter>('all');
    const [appointmentSearch, setAppointmentSearch] = useState('');

    /**
     * Stores [doctor Filter, set Doctor Filter] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [doctorFilter, setDoctorFilter] = value;
     */

    const [doctorFilter, setDoctorFilter] = useState('all');

    /**
     * Stores [result, set Result] for the current UI state or rendering flow.
     * @type {[AppointmentList, import("react").Dispatch<import("react").SetStateAction<AppointmentList>>]}
     * @example
     * const [result, setResult] = value;
     */

    const [result, setResult] = useState<AppointmentList>(emptyList);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(false);

    /**
     * Stores [refreshing, set Refreshing] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [refreshing, setRefreshing] = value;
     */

    const [refreshing, setRefreshing] = useState(false);

    /**
     * Stores [action Id, set Action Id] for the current UI state or rendering flow.
     * @type {[number | null, import("react").Dispatch<import("react").SetStateAction<number | null>>]}
     * @example
     * const [actionId, setActionId] = value;
     */

    const [actionId, setActionId] = useState<number | null>(null);

    /**
     * Stores [cancelling, set Cancelling] for the current UI state or rendering flow.
     * @type {[Appointment | null, import("react").Dispatch<import("react").SetStateAction<Appointment | null>>]}
     * @example
     * const [cancelling, setCancelling] = value;
     */

    const [cancelling, setCancelling] = useState<Appointment | null>(null);

    /**
     * Stores [cancel Reason, set Cancel Reason] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [cancelReason, setCancelReason] = value;
     */

    const [cancelReason, setCancelReason] = useState('');
    const [timingVisit, setTimingVisit] = useState<Appointment | null>(null);
    const [timingKind, setTimingKind] = useState('');
    const [timingReason, setTimingReason] = useState('');
    const [timingError, setTimingError] = useState('');

    /**
     * Stores [cancel Error, set Cancel Error] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [cancelError, setCancelError] = value;
     */

    const [cancelError, setCancelError] = useState('');

    /**
     * Stores [error, set Error] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState('');

    /**
     * Stores loaded Facility for the current UI state or rendering flow.
     * @type {import("react").RefObject<string>}
     * @example
     * const loadedFacility = value;
     */

    const loadedFacility = useRef('');

    /**
     * Performs the update Visible operation.
     * @param appointmentId - number, used as input for appointment Id.
     * @param nextStatus - "completed" | "cancelled" | "ongoing", used as input for next Status.
     * @param reason - string | undefined, used as input for reason.
     * @param isAttendedByCurrentDoctor - boolean | undefined, used as input for is Attended By Current Doctor.
     * @returns (appointmentId: number, nextStatus: "ongoing" | "completed" | "cancelled", reason?: string, isAttendedByCurrentDoctor?: boolean) => void, the result of the operation.
     * @example
     * updateVisible()
     */

    const updateVisible = (
        appointmentId: number,
        nextStatus: 'ongoing' | 'completed' | 'cancelled',
        reason?: string,
        isAttendedByCurrentDoctor?: boolean,
    ) => {
        setResult((current) => {
            /**
             * Stores rows for the current UI state or rendering flow.
             * @type {Appointment[]}
             * @example
             * const rows = value;
             */

            const rows = current.rows.map((row) =>
                row.id === appointmentId
                    ? {
                          ...row,
                          status: nextStatus,
                          cancelReason: reason ?? row.cancelReason,
                          isAttendedByCurrentDoctor: isAttendedByCurrentDoctor ?? row.isAttendedByCurrentDoctor,
                      }
                    : row,
            );
            return {
                rows: orderDoctorAppointmentCards(rows),
                hasOngoing: rows.some((row) => row.status === 'ongoing' && row.isAttendedByCurrentDoctor),
            };
        });
    };

    /**
     * Performs the change Status operation.
     * @param appointment - Appointment, used as input for appointment.
     * @returns (appointment: Appointment) => Promise<void>, the result of the operation.
     * @example
     * changeStatus()
     */

    const changeStatus = async (appointment: Appointment) => {
        if (
            (appointment.status === 'ongoing' && !appointment.isAttendedByCurrentDoctor) ||
            (appointment.status === 'confirmed' && !appointment.isOwnedByCurrentDoctor) ||
            !token ||
            !facilityId ||
            actionId !== null ||
            !['confirmed', 'ongoing'].includes(appointment.status)
        )
            return;
        setActionId(appointment.id);
        setError('');

        /**
         * Stores action for the current UI state or rendering flow.
         * @type {"queue-in" | "complete"}
         * @example
         * const action = value;
         */

        const action = appointment.status === 'confirmed' ? 'queue-in' : 'complete';
        try {
            await request(`/doctor/appointments/${appointment.id}/${action}`, {
                method: 'POST',
                token,
                body: { facilityId: Number(facilityId) },
            });
            if (sessionStorage.getItem('medqueue_active_facility') === facilityId) {
                updateVisible(
                    appointment.id,
                    action === 'queue-in' ? 'ongoing' : 'completed',
                    undefined,
                    action === 'queue-in' ? true : undefined,
                );
                setRevision((value) => value + 1);
            }
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to update the appointment.');
        } finally {
            setActionId(null);
        }
    };

    /**
     * Performs the cancel Appointment operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * cancelAppointment()
     */

    const saveTimingReason = async () => {
        if (!timingVisit || actionId !== null || !timingKind || !timingReason.trim()) return;
        setActionId(timingVisit.id);
        setTimingError('');
        try {
            await request(`/doctor/appointments/${timingVisit.id}/timing-reason`, {
                method: 'PUT',
                token,
                body: { facilityId: Number(facilityId), kind: timingKind, reason: timingReason.trim() },
            });
            setTimingVisit(null);
            setRevision((value) => value + 1);
        } catch (cause) {
            setTimingError(cause instanceof Error ? cause.message : 'Unable to save the timing reason.');
        } finally {
            setActionId(null);
        }
    };

    const cancelAppointment = async () => {
        if (
            !cancelling?.isOwnedByCurrentDoctor ||
            cancelling.status !== 'confirmed' ||
            !token ||
            !facilityId ||
            actionId !== null
        )
            return;

        /**
         * Stores reason for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const reason = value;
         */

        const reason = cancelReason.trim();
        if (!reason) {
            setCancelError('A cancellation reason is required.');
            return;
        }
        setActionId(cancelling.id);
        setCancelError('');
        try {
            await request(`/doctor/appointments/${cancelling.id}/cancel`, {
                method: 'POST',
                token,
                body: { facilityId: Number(facilityId), reason },
            });
            if (sessionStorage.getItem('medqueue_active_facility') === facilityId) {
                updateVisible(cancelling.id, 'cancelled', reason);
                setRevision((value) => value + 1);
            }
            setCancelling(null);
            setCancelReason('');
            setDoctorFilter('all');
        } catch (cause) {
            setCancelError(cause instanceof Error ? cause.message : 'Unable to cancel the appointment.');
        } finally {
            setActionId(null);
        }
    };

    useEffect(() => {
        /**
         * Performs the sync Facility operation.
         * @returns () => void, the result of the operation.
         * @example
         * syncFacility()
         */

        const syncFacility = () => {
            setFacilityId(sessionStorage.getItem('medqueue_active_facility') ?? '');
            loadedFacility.current = '';
            setDoctorFilter('all');
            setResult(emptyList);
            setCancelling(null);
            setTimingVisit(null);
            setCancelReason('');
            setRevision((value) => value + 1);
        };
        window.addEventListener('medqueue-facility-change', syncFacility);

        /**
         * Stores timer for the current UI state or rendering flow.
         * @type {number}
         * @example
         * const timer = value;
         */

        const timer = window.setInterval(() => setRevision((value) => value + 1), 60_000);
        return () => {
            window.removeEventListener('medqueue-facility-change', syncFacility);
            window.clearInterval(timer);
        };
    }, []);

    useEffect(() => {
        if (!token || !facilityId) {
            setResult(emptyList);
            setLoading(false);
            setRefreshing(false);
            return;
        }

        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();

        /**
         * Stores first Load for the current UI state or rendering flow.
         * @type {boolean}
         * @example
         * const firstLoad = value;
         */

        const firstLoad = loadedFacility.current !== facilityId;
        if (firstLoad) setLoading(true);
        else setRefreshing(true);
        setError('');

        /**
         * Stores params for the current UI state or rendering flow.
         * @type {URLSearchParams}
         * @example
         * const params = value;
         */

        const params = new URLSearchParams({ facilityId });
        const endpoint = isDoctor ? '/doctor/appointments/today' : '/admin/appointments/daily-queue';
        request<{
            /**
             * Represents data.
             * @type {AppointmentList}
             * @example
             * data: undefined
             */
            data: AppointmentList;
        }>(`${endpoint}?${params}`, { token, signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) {
                    loadedFacility.current = facilityId;
                    setResult(data);
                }
            })
            .catch((cause: Error) => {
                if (controller.signal.aborted) return;
                if (firstLoad) setResult(emptyList);
                setError(cause.message || 'Unable to load today’s appointments.');
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                    setRefreshing(false);
                }
            });
        return () => controller.abort();
    }, [facilityId, isDoctor, revision, token]);

    if (!current) return null;

    /**
     * Stores visible Rows for the current UI state or rendering flow.
     * @type {Appointment[]}
     * @example
     * const visibleRows = value;
     */

    const visibleRows = filterAppointmentSearch(
        filterFacilityDoctorAppointmentCards(orderDoctorAppointmentCards(result.rows), statusFilter, doctorFilter),
        appointmentSearch,
    );

    /**
     * Stores doctor Options for the current UI state or rendering flow.
     * @type {{ value: string; label: string; description: string; selectedDescription: string; }[]}
     * @example
     * const doctorOptions = value;
     */

    const doctorOptions = [
        {
            value: 'all',
            label: 'All Doctors',
            description: 'Every doctor with an appointment today.',
            selectedDescription: '',
        },
        ...Array.from(new Map(result.rows.map((appointment) => [appointment.doctorId, appointment])).values())
            .sort((left, right) =>
                `${left.doctorLastName} ${left.doctorFirstName}`.localeCompare(
                    `${right.doctorLastName} ${right.doctorFirstName}`,
                ),
            )
            .map((appointment) => ({
                value: String(appointment.doctorId),
                label: `Dr. ${appointment.doctorFirstName} ${appointment.doctorLastName}`,
                description: appointment.doctorSpecialization || 'General Care',
                selectedDescription: '',
            })),
    ];
    return (
        <>
            <section className="portal-page-header">
                <div className="portal-page-header-content flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Clinical Workspace</p>
                        <h1 className="mt-1 text-3xl font-extrabold text-teal-950">Today's Appointments</h1>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                            {isDoctor
                                ? 'Review your appointments and ongoing consultations at this facility.'
                                : 'Review appointments scheduled today across all doctors at this facility.'}
                        </p>
                    </div>
                </div>
            </section>
            {!facilityId && (
                <div className="mt-6">
                    <Notice tone="warning">Choose an assigned facility to view today’s appointments.</Notice>
                </div>
            )}
            {error && (
                <div className="mt-6">
                    <Notice tone="danger">{error}</Notice>
                </div>
            )}
            <section className="mt-7" aria-label="Today’s facility appointment cards">
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-teal-100 bg-teal-50/40 px-5 py-4">
                    <div>
                        <h2 className="font-extrabold text-teal-950">
                            {isDoctor ? 'My Appointments' : 'Facility Appointments'}
                        </h2>
                        <p className="mt-1 text-xs text-slate-600" aria-live="polite">
                            {loading
                                ? 'Loading appointments…'
                                : `${visibleRows.length} of ${result.rows.length} appointment${result.rows.length === 1 ? '' : 's'} shown${refreshing ? ' · Refreshing' : ''}`}
                        </p>
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                        <input
                            type="search"
                            value={appointmentSearch}
                            onChange={(event) => setAppointmentSearch(event.target.value)}
                            placeholder="Search appointments"
                            aria-label="Search by reference, patient name, date, or time"
                            className="h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm sm:w-56"
                        />
                        {!isDoctor && (
                            <div className="w-full sm:w-52 [&>.shared-dropdown]:mt-0">
                                <SearchableDropdown
                                    ariaLabel="Filter Appointments By Doctor"
                                    value={doctorFilter}
                                    onChange={setDoctorFilter}
                                    options={doctorOptions}
                                    placeholder="Filter By Doctor"
                                    searchPlaceholder="Search Doctors"
                                    triggerClassName="h-10 py-0!"
                                />
                            </div>
                        )}
                        <div className="min-w-0 flex-1 sm:w-52 sm:flex-none [&>.shared-dropdown]:mt-0">
                            <SearchableDropdown
                                ariaLabel="Filter Appointments By Status"
                                value={statusFilter}
                                onChange={(value) => setStatusFilter(value as DoctorAppointmentFilter)}
                                options={statusOptions}
                                placeholder="Filter By Status"
                                searchPlaceholder="Search Statuses"
                                triggerClassName="h-10 py-0!"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setRevision((value) => value + 1)}
                            disabled={!facilityId || loading || refreshing}
                            aria-label="Refresh Appointment List"
                            title="Refresh Appointment List"
                            className="inline-grid size-10 shrink-0 place-items-center rounded border border-slate-700 bg-slate-700 text-white shadow-sm transition-colors hover:border-slate-800 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinical disabled:opacity-50"
                        >
                            <IconRefresh
                                aria-hidden="true"
                                className={`h-5 w-5 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`}
                            />
                        </button>
                    </div>
                </header>
                {loading ? (
                    <div className="p-8">
                        <LoadingState label="Loading Today’s Appointments" />
                    </div>
                ) : visibleRows.length ? (
                    <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {visibleRows.map((appointment) => (
                            <article
                                key={appointment.id}
                                data-status={appointment.status}
                                className="relative flex min-h-80 flex-col overflow-hidden rounded border border-teal-100 bg-white shadow-[0_8px_26px_rgba(15,118,110,.07)] transition-[border-color,box-shadow] before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-slate-500 hover:border-[#99d5cd] hover:shadow-[0_14px_32px_rgba(15,118,110,.12)] data-[status=ongoing]:before:bg-green-700 data-[status=completed]:before:bg-sky-600 data-[status=cancelled]:before:bg-red-700 motion-reduce:transition-none"
                            >
                                <div className="flex items-start justify-between gap-3 border-b border-teal-100 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-teal-700">
                                            Patient Visit
                                        </p>
                                        <p className="mt-1 break-all text-xs text-slate-600">
                                            {appointment.referenceCode || 'Reference Pending'}
                                        </p>
                                        {appointment.isWalkIn && (
                                            <p className="mt-1 text-xs font-semibold text-teal-700">Walk-in</p>
                                        )}
                                    </div>
                                    <span
                                        className={`shrink-0 rounded px-2.5 py-1 text-xs font-bold ${statusStyles[appointment.status]}`}
                                    >
                                        {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                                    </span>
                                </div>
                                <div className="px-5 pb-5 pt-5 sm:px-6">
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Patient</p>
                                    <h3 className="mt-1 text-xl font-extrabold leading-tight text-slate-900">
                                        {appointment.patientFirstName} {appointment.patientLastName}
                                    </h3>
                                    {(appointment.status === 'confirmed' ||
                                        appointment.status === 'ongoing' ||
                                        (!isDoctor && appointment.status === 'pending')) && (
                                        <div className="mt-2">
                                            <ArrivalIndicator
                                                key={`${facilityId}-${appointment.id}`}
                                                appointmentId={appointment.id}
                                                facilityId={facilityId}
                                                arrivedAt={appointment.arrivedAt}
                                                hasVitals={appointment.hasRecordedVitals}
                                                status={appointment.status}
                                                onRecorded={() => setRevision((value) => value + 1)}
                                            />
                                            {appointment.status === 'ongoing' && (
                                                <StatusChip tone={appointment.hasRecordedVitals ? 'success' : 'info'}>
                                                    {appointment.hasRecordedVitals
                                                        ? 'Vitals recorded'
                                                        : 'Intake not recorded'}
                                                </StatusChip>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="w-full border-y border-teal-100 bg-teal-50/60 px-5 py-4 sm:px-6">
                                    <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
                                        Appointed Doctor
                                    </p>
                                    <p className="mt-1 text-sm font-extrabold text-slate-900">
                                        Dr. {appointment.doctorFirstName} {appointment.doctorLastName}
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600">
                                        {appointment.doctorSpecialization || 'General Care'}
                                    </p>
                                </div>
                                {appointment.status === 'cancelled' && (
                                    <div className="px-5 pt-4 text-sm sm:px-6">
                                        <p className="text-xs font-bold uppercase tracking-wide text-red-700">
                                            Cancel Reason
                                        </p>
                                        <p className="mt-1 text-slate-700">
                                            {appointment.cancelReason || 'No reason recorded.'}
                                        </p>
                                    </div>
                                )}
                                <div className="mt-auto grid gap-4 px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
                                            Scheduled
                                        </p>
                                        <p className="mt-1 text-sm font-semibold text-slate-700">
                                            {formatDoctorAppointmentDate(appointment.appointmentDate)}
                                        </p>
                                        <p className="mt-1 text-sm font-semibold text-slate-700">
                                            {formatDoctorAppointmentTime(appointment.appointmentTime)}
                                        </p>
                                        {appointment.consultationTimingReason && (
                                            <p className="mt-2 break-words text-sm text-slate-700">
                                                <span className="font-semibold capitalize">
                                                    {appointment.consultationTimingKind}
                                                </span>
                                                {' · '}
                                                {appointment.consultationTimingReason}
                                            </p>
                                        )}
                                        {appointment.status === 'ongoing' && (
                                            <ConsultationTiming
                                                startedAt={appointment.consultationStartedAt}
                                                minutes={appointment.durationMinutes ?? 30}
                                            />
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 empty:hidden">
                                        {isDoctor &&
                                            ((appointment.status === 'confirmed' &&
                                                appointment.isOwnedByCurrentDoctor) ||
                                                appointment.isAttendedByCurrentDoctor) &&
                                            doctorAppointmentAction(
                                                appointment.status,
                                                result.hasOngoing,
                                                appointment.hasOutcome,
                                            ) && (
                                                <button
                                                    type="button"
                                                    onClick={() => void changeStatus(appointment)}
                                                    aria-label={`${appointment.status === 'ongoing' ? 'Complete' : 'Start'} visit for ${appointment.patientFirstName} ${appointment.patientLastName}`}
                                                    disabled={actionId !== null || loading}
                                                    className={actionButtonClass()}
                                                >
                                                    {actionId === appointment.id
                                                        ? 'Saving…'
                                                        : appointment.status === 'ongoing'
                                                          ? 'Complete'
                                                          : 'Start'}
                                                </button>
                                            )}
                                        {appointment.status === 'confirmed' && appointment.isOwnedByCurrentDoctor && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate('/appointment-changes?appointmentId=' + appointment.id)
                                                }
                                                className={actionButtonClass('secondary')}
                                            >
                                                Propose another time
                                            </button>
                                        )}
                                        {isDoctor &&
                                            appointment.status === 'confirmed' &&
                                            appointment.isOwnedByCurrentDoctor &&
                                            result.hasOngoing && (
                                                <p className="w-full text-sm text-slate-600">
                                                    Finish your ongoing consultation before starting this visit.
                                                </p>
                                            )}
                                        {isDoctor &&
                                            appointment.status === 'ongoing' &&
                                            appointment.isAttendedByCurrentDoctor &&
                                            !appointment.hasOutcome && (
                                                <p className="w-full text-sm text-slate-600">
                                                    Open the consultation and save the diagnosis and prescription before
                                                    completing this visit.
                                                </p>
                                            )}
                                        {appointment.status === 'ongoing' && appointment.isAttendedByCurrentDoctor && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate(
                                                        `/patients/${appointment.patientUserId}/consultation/${appointment.id}`,
                                                    )
                                                }
                                                className={actionButtonClass()}
                                            >
                                                Consultation
                                            </button>
                                        )}
                                        {isDoctor &&
                                            ((appointment.status === 'confirmed' &&
                                                appointment.isOwnedByCurrentDoctor) ||
                                                (appointment.status === 'ongoing' &&
                                                    appointment.isAttendedByCurrentDoctor)) && (
                                                <button
                                                    type="button"
                                                    disabled={actionId !== null}
                                                    className={actionButtonClass('secondary')}
                                                    onClick={() => {
                                                        setTimingVisit(appointment);
                                                        setTimingKind(
                                                            appointment.status === 'ongoing' ? 'extended' : 'delayed',
                                                        );
                                                        setTimingReason('');
                                                        setTimingError('');
                                                    }}
                                                >
                                                    Record timing reason
                                                </button>
                                            )}
                                        {!isDoctor && (
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/appointments/${appointment.id}`)}
                                                className={actionButtonClass('secondary')}
                                            >
                                                View appointment
                                            </button>
                                        )}
                                        {!result.hasOngoing &&
                                            appointment.isOwnedByCurrentDoctor &&
                                            appointment.status === 'confirmed' && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCancelling(appointment);
                                                        setCancelReason('');
                                                        setCancelError('');
                                                    }}
                                                    aria-label={`Cancel appointment for ${appointment.patientFirstName} ${appointment.patientLastName}`}
                                                    disabled={actionId !== null || loading}
                                                    className={actionButtonClass('dangerOutline')}
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                ) : (
                    <p className="p-8 text-sm text-slate-600">
                        {appointmentSearch.trim() || statusFilter !== 'all' || doctorFilter !== 'all'
                            ? 'No appointments match the selected filters.'
                            : isDoctor
                              ? 'You have no appointments at this facility today.'
                              : 'No appointments are scheduled at this facility today.'}
                    </p>
                )}
            </section>
            {timingVisit && (
                <Modal
                    title="Record timing reason"
                    size="small"
                    isSubmitting={actionId !== null}
                    onClose={() => setTimingVisit(null)}
                    footerActions={
                        <button
                            type="button"
                            disabled={actionId !== null || !timingKind || !timingReason.trim()}
                            onClick={() => void saveTimingReason()}
                            className={actionButtonClass()}
                        >
                            {actionId === timingVisit.id ? 'Saving…' : 'Save reason'}
                        </button>
                    }
                >
                    <p className="text-sm text-slate-600">
                        Save the latest timing note for this visit. Use Cancel or Propose another time to change the
                        booking.
                    </p>
                    <div className="mt-4 grid gap-3">
                        <SearchableDropdown
                            ariaLabel="Timing reason category"
                            inlinePanel
                            value={timingKind}
                            onChange={setTimingKind}
                            disabled={actionId !== null}
                            placeholder="Choose a reason"
                            searchPlaceholder="Search timing reasons"
                            options={[
                                ...(timingVisit?.status === 'ongoing'
                                    ? [{ value: 'extended', label: 'Extended consultation' }]
                                    : [
                                          { value: 'delayed', label: 'Delayed' },
                                          { value: 'unattended', label: 'Unattended' },
                                      ]),
                                { value: 'withheld', label: 'On hold' },
                                { value: 'other', label: 'Other' },
                            ]}
                        />
                        <label className="grid gap-1 text-sm font-bold">
                            <FormLabelText required>Reason</FormLabelText>
                            <textarea
                                value={timingReason}
                                onChange={(event) => setTimingReason(event.target.value)}
                                disabled={actionId !== null}
                                maxLength={500}
                                rows={3}
                                className="rounded border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                            />
                        </label>
                        {timingError && <Notice tone="danger">{timingError}</Notice>}
                    </div>
                </Modal>
            )}
            <ConfirmDialog
                isOpen={!!cancelling}
                title="Cancel Appointment?"
                description={
                    cancelling
                        ? `Cancel the confirmed appointment for ${cancelling.patientFirstName} ${cancelling.patientLastName}?`
                        : ''
                }
                confirmLabel={actionId === cancelling?.id ? 'Cancelling…' : 'Cancel Appointment'}
                tone="danger"
                confirmDisabled={!cancelReason.trim() || actionId !== null}
                onCancel={() => {
                    if (actionId !== null) return;
                    setCancelling(null);
                    setCancelReason('');
                    setCancelError('');
                }}
                onConfirm={() => void cancelAppointment()}
            >
                <label className="mt-4 block text-sm font-bold text-slate-700">
                    <FormLabelText required>Cancellation Reason</FormLabelText>
                    <textarea
                        value={cancelReason}
                        onChange={(event) => setCancelReason(event.target.value)}
                        maxLength={500}
                        rows={3}
                        placeholder="Explain why this visit is being cancelled"
                        className="mt-2 w-full resize-none rounded border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-clinical focus:outline-none focus:ring-4 focus:ring-teal-800/10"
                    />
                </label>
                {cancelError && (
                    <div className="mt-3">
                        <Notice tone="danger">{cancelError}</Notice>
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
}
