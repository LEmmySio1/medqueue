import { actionButtonClass } from '../../shared/components/actionButtonClass';
import ScheduleTimeBlock from '../../shared/components/ScheduleTimeBlock';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import {
    ApiRequestError,
    request,
    session,
    loadDoctorDutyPresets,
    loadAffectedScheduleVisits,
    setScheduleOccurrenceClosed,
    type AffectedScheduleVisit,
    saveDoctorDuty,
    stopDoctorDuty,
    type DoctorDutyPreset,
} from '../../api';
import {
    ConfirmDialog,
    FormLabelText,
    LoadingState,
    Notice,
    RecordDetailGrid,
    RecordDetailSection,
} from '../../shared/components';
import Modal from '../../shared/components/Modal';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
import { type SkippedDutyReport, skippedDutySummary } from '../../utils/skippedDuty';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';

const token = () => session()?.token ?? '';
const activeFacility = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

type Doctor = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */
    id: number;
    /**
     * Represents first Name.
     * @type {string}
     * @example
     * firstName: undefined
     */
    firstName: string;
    /**
     * Represents last Name.
     * @type {string}
     * @example
     * lastName: undefined
     */
    lastName: string;
    /**
     * Represents specialization.
     * @type {string}
     * @example
     * specialization: undefined
     */
    specialization: string;
};

type Nurse = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
};

/**
 * Defines the schedule type.
 * @example
 * const value: Schedule = undefined as Schedule;
 */

type Schedule = {
    facilityId: number;
    maxSlot: number;
    appointmentMinutes: number | null;
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents doctor Id.
     * @type {number}
     * @example
     * doctorId: undefined
     */

    doctorId: number;

    /**
     * Represents scheduled Date.
     * @type {string}
     * @example
     * scheduledDate: undefined
     */

    scheduledDate: string;

    /**
     * Represents time In.
     * @type {string}
     * @example
     * timeIn: undefined
     */

    timeIn: string;

    /**
     * Represents time Out.
     * @type {string}
     * @example
     * timeOut: undefined
     */

    timeOut: string;

    /**
     * Represents first Name.
     * @type {string}
     * @example
     * firstName: undefined
     */

    firstName: string;

    /**
     * Represents last Name.
     * @type {string}
     * @example
     * lastName: undefined
     */

    lastName: string;

    /**
     * Represents specialization.
     * @type {string}
     * @example
     * specialization: undefined
     */

    specialization: string;
    pairedNurseUserId: number | null;
    closed: boolean;
    pairedNurseName: string | null;
};

/**
 * Stores format Schedule Time for the current UI state or rendering flow.
 * @type {(value: string | null | undefined, fallback?: string) => string}
 * @example
 * const formatScheduleTime = value;
 */

const formatScheduleTime = formatDisplayTime;

/**
 * Renders the schedule Calendar View interface.
 * @param {
 schedules,
 loading,
 onRemove,
 } - { schedules: Schedule[]; loading: boolean; onRemove: (schedule: Schedule) => void; }, used as input for {
 schedules,
 loading,
 on Remove,
 }.
 * @returns ({ schedules, loading, onRemove, }: { schedules: Schedule[]; loading: boolean; onRemove: (schedule: Schedule) => void; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <ScheduleCalendarView />
 */

function ScheduleCalendarView({
    schedules,
    loading,
    onRemove,
    onChange,
    onMonth,
    requestedDate,
}: {
    /**
     * Represents schedules.
     * @type {Schedule[]}
     * @example
     * schedules: undefined
     */

    schedules: Schedule[];

    /**
     * Represents loading.
     * @type {boolean}
     * @example
     * loading: undefined
     */

    loading: boolean;

    /**
     * Represents on Remove.
     * @type {(schedule: Schedule) => void}
     * @example
     * onRemove: undefined
     */

    onRemove?: (schedule: Schedule) => void;
    onChange?: () => void;
    onMonth: (through: string) => void;
    requestedDate: string;
}) {
    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[Schedule | null, import('react').Dispatch<import('react').SetStateAction<Schedule | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<Schedule | null>(null);
    const [visits, setVisits] = useState<AffectedScheduleVisit[] | null>(null);
    const [preview, setPreview] = useState<Schedule | null>(null);
    const [previewVisits, setPreviewVisits] = useState<AffectedScheduleVisit[] | null>(null);
    const [previewError, setPreviewError] = useState('');
    const [exceptionError, setExceptionError] = useState('');
    const [updatingAvailability, setUpdatingAvailability] = useState(false);
    const selectedId = selected?.id;
    const selectedFacility = selected?.facilityId;
    const canManage = Boolean(onChange);
    const canReview = Boolean(selected && selected.maxSlot !== 0) && (canManage || session()?.role === 'doctor');
    useEffect(() => {
        if (!preview || !schedules.includes(preview)) return;
        const controller = new AbortController();
        void loadAffectedScheduleVisits(token(), preview.facilityId, preview.id, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) setPreviewVisits(result.data);
            })
            .catch((error: Error) => {
                if (!controller.signal.aborted) setPreviewError(error.message);
            });
        return () => controller.abort();
    }, [preview, schedules]);

    function previewSchedule(schedule: Schedule) {
        if (preview === schedule) return;
        setPreviewVisits(null);
        setPreviewError('');
        setPreview(schedule);
    }
    useEffect(() => {
        if (!canReview || !selectedId || !selectedFacility) return;
        const controller = new AbortController();
        void loadAffectedScheduleVisits(token(), selectedFacility, selectedId, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) setVisits(result.data);
            })
            .catch((error: Error) => {
                if (!controller.signal.aborted) setExceptionError(error.message);
            });
        return () => controller.abort();
    }, [canReview, selectedId, selectedFacility]);

    async function updateSelectedAvailability() {
        if (!selected || !canManage || updatingAvailability) return;
        const closed = !selected.closed;
        setUpdatingAvailability(true);
        setExceptionError('');
        try {
            await setScheduleOccurrenceClosed(token(), selected.facilityId, selected.id, closed);
            setSelected({ ...selected, closed });
            onChange?.();
        } catch (error) {
            setExceptionError(
                error instanceof Error ? error.message : `Could not ${closed ? 'close' : 'reopen'} this time block.`,
            );
        } finally {
            setUpdatingAvailability(false);
        }
    }

    /**
     * Stores [month, set Month] for the current UI state or rendering flow.
     * @type {[Date, import('react').Dispatch<import('react').SetStateAction<Date>>]}
     * @example
     * const [month, setMonth] = value;
     */

    const [month, setMonth] = useState(() =>
        requestedDate ? new Date(`${requestedDate.slice(0, 7)}-01T00:00:00`) : new Date(),
    );

    /**
     * Stores first for the current UI state or rendering flow.
     * @type {Date}
     * @example
     * const first = value;
     */

    const first = new Date(month.getFullYear(), month.getMonth(), 1);

    /**
     * Stores start for the current UI state or rendering flow.
     * @type {Date}
     * @example
     * const start = value;
     */

    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());

    /**
     * Stores days for the current UI state or rendering flow.
     * @type {Date[]}
     * @example
     * const days = value;
     */

    const days = Array.from({ length: 42 }, (_, index) => {
        /**
         * Stores day for the current UI state or rendering flow.
         * @type {Date}
         * @example
         * const day = value;
         */

        const day = new Date(start);
        day.setDate(start.getDate() + index);
        return day;
    });

    /**
     * Performs the key operation.
     * @param day - Date, used as input for day.
     * @returns (day: Date) => string, the result of the operation.
     * @example
     * key()
     */

    const key = (day: Date) =>
        `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

    /**
     * Stores grouped for the current UI state or rendering flow.
     * @type {Record<string, Schedule[]>}
     * @example
     * const grouped = value;
     */

    const grouped = schedules.reduce<Record<string, Schedule[]>>((all, schedule) => {
        (all[schedule.scheduledDate] ??= []).push(schedule);
        return all;
    }, {});
    return (
        <>
            <section className="mt-6 self-start overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-teal-50 to-white px-5 py-4">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                            Doctor Schedule Calendar
                        </p>
                        <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                            {month.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                            Hover or focus a time block to preview patients. Select it for details.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                const next = new Date(month.getFullYear(), month.getMonth() - 1, 1);
                                setMonth(next);
                                onMonth(
                                    new Date(Date.UTC(next.getFullYear(), next.getMonth() + 1, 7))
                                        .toISOString()
                                        .slice(0, 10),
                                );
                            }}
                            className={actionButtonClass('secondary', 'compact')}
                        >
                            ‹
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
                                setMonth(next);
                                onMonth(
                                    new Date(Date.UTC(next.getFullYear(), next.getMonth() + 1, 7))
                                        .toISOString()
                                        .slice(0, 10),
                                );
                            }}
                            className={actionButtonClass('secondary', 'compact')}
                        >
                            ›
                        </button>
                    </div>
                </header>
                {preview && schedules.includes(preview) && (
                    <section
                        aria-label="Scheduled patients preview"
                        aria-live="polite"
                        className="border-b border-teal-100 bg-teal-50/50 px-5 py-4"
                    >
                        <p className="text-sm font-bold text-teal-950">
                            Dr. {preview.firstName} {preview.lastName} · {formatDisplayDate(preview.scheduledDate)}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-slate-600">
                            {formatScheduleTime(preview.timeIn)} – {formatScheduleTime(preview.timeOut)}
                        </p>
                        {previewError ? (
                            <Notice tone="danger">{previewError}</Notice>
                        ) : !previewVisits ? (
                            <LoadingState label="Loading scheduled patients" />
                        ) : previewVisits.length === 0 ? (
                            <p className="mt-2 text-sm text-slate-600">No active bookings in this block.</p>
                        ) : (
                            <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto text-sm">
                                {previewVisits.map((visit) => (
                                    <li key={visit.id} className="flex flex-wrap gap-x-2 text-slate-700">
                                        <span className="font-bold">{visit.patientName || 'Patient'}</span>
                                        <span className="tabular-nums">
                                            {formatScheduleTime(visit.time)} · {visit.reference} · {visit.status}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}
                <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                        <div key={day} className="px-2 py-3">
                            {day}
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-7 border-l border-slate-100 bg-slate-50">
                    {days.map((day) => {
                        /**
                         * Stores day Schedules for the current UI state or rendering flow.
                         * @type {Schedule[]}
                         * @example
                         * const daySchedules = value;
                         */

                        const daySchedules = grouped[key(day)] ?? [];

                        /**
                         * Stores in Month for the current UI state or rendering flow.
                         * @type {boolean}
                         * @example
                         * const inMonth = value;
                         */

                        const inMonth = day.getMonth() === month.getMonth();
                        return (
                            <div
                                key={key(day)}
                                className={`min-h-28 border-b border-r border-slate-100 p-2 ${inMonth ? 'bg-white' : 'bg-slate-50/60'}`}
                            >
                                <p
                                    className={`text-xs font-bold ${
                                        key(day) === requestedDate
                                            ? 'text-[var(--portal-accent,var(--color-clinical))] underline'
                                            : inMonth
                                              ? 'text-slate-700'
                                              : 'text-slate-400'
                                    }`}
                                >
                                    {day.getDate()}
                                    {key(day) === requestedDate && <span className="sr-only"> · Affected date</span>}
                                </p>
                                <div className="mt-1 space-y-1">
                                    {daySchedules.map((schedule) => (
                                        <button
                                            type="button"
                                            key={schedule.id}
                                            onMouseEnter={() => previewSchedule(schedule)}
                                            onFocus={() => previewSchedule(schedule)}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Escape') setPreview(null);
                                            }}
                                            onClick={() => {
                                                setVisits(null);
                                                setExceptionError('');
                                                setSelected(schedule);
                                            }}
                                            className="block w-full rounded border border-teal-200 border-l-[3px] border-l-clinical bg-teal-50 p-1.5 text-left text-[10px] font-bold leading-tight text-teal-950 transition-colors hover:bg-teal-100"
                                        >
                                            <span className="block font-extrabold">
                                                Dr. {schedule.firstName} {schedule.lastName}
                                                {schedule.closed ? ' (Closed)' : ''}
                                            </span>
                                            <span className="mt-0.5 block text-teal-700">
                                                {formatScheduleTime(schedule.timeIn)} –{' '}
                                                {formatScheduleTime(schedule.timeOut)}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
                {loading && <LoadingState label="Loading Schedules" />}
                {!loading && schedules.length === 0 && (
                    <p className="p-6 text-sm text-slate-500">No Scheduled Calendar Slots Match This Filter.</p>
                )}
            </section>
            {selected && (
                <Modal
                    title={`Dr. ${selected.firstName} ${selected.lastName}`}
                    onClose={() => {
                        if (!updatingAvailability) setSelected(null);
                    }}
                    isSubmitting={updatingAvailability}
                    size="small"
                    footerActions={
                        onRemove &&
                        !updatingAvailability && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelected(null);
                                    onRemove(selected);
                                }}
                                className={actionButtonClass('dangerOutline')}
                            >
                                Remove Schedule
                            </button>
                        )
                    }
                >
                    <RecordDetailSection eyebrow="Facility Schedule" title="Session Details">
                        <RecordDetailGrid
                            items={[
                                {
                                    label: 'Patient capacity',
                                    value: selected.maxSlot === 0 ? 'Duty only' : selected.maxSlot + ' appointments',
                                },
                                {
                                    label: 'Planned appointment duration',
                                    value: selected.appointmentMinutes
                                        ? selected.appointmentMinutes + ' minutes'
                                        : 'Existing session arrangement',
                                },
                                {
                                    label: 'Specialization',
                                    value: selected.specialization || 'Specialization Unavailable',
                                    fullWidth: true,
                                },
                                { label: 'Date', value: formatDisplayDate(selected.scheduledDate) },
                                {
                                    label: 'Time',
                                    value: `${formatScheduleTime(selected.timeIn)} – ${formatScheduleTime(selected.timeOut)}`,
                                },
                                { label: 'Paired nurse', value: selected.pairedNurseName || 'Unpaired' },
                            ]}
                        />
                    </RecordDetailSection>
                    {canReview && (
                        <section
                            className="mt-5 space-y-3 border-t border-slate-200 pt-4"
                            aria-label="Affected appointments"
                        >
                            <h3 className="font-bold">Affected appointments</h3>
                            {exceptionError && <Notice tone="danger">{exceptionError}</Notice>}
                            {!visits && !exceptionError && <LoadingState label="Checking affected appointments" />}
                            {visits?.length === 0 && (
                                <p className="text-sm text-slate-500">No active bookings in this block.</p>
                            )}
                            {!!visits?.length && (
                                <ul className="space-y-2 text-sm">
                                    {visits.map((visit) => (
                                        <li
                                            key={visit.id}
                                            className="flex flex-wrap items-center justify-between gap-2"
                                        >
                                            <span>
                                                {visit.patientName || 'Patient'} · {visit.reference} ·{' '}
                                                {formatScheduleTime(visit.time)} · {visit.status}
                                            </span>
                                            {visit.status !== 'ongoing' &&
                                                ['admin', 'doctor', 'staff'].includes(session()?.role ?? '') && (
                                                    <Link
                                                        className="font-bold text-teal-700 underline"
                                                        to={`/appointment-changes?appointmentId=${visit.id}`}
                                                    >
                                                        Propose new time
                                                    </Link>
                                                )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {selected.closed ? (
                                <p className="text-sm font-semibold">Closed to new bookings.</p>
                            ) : (
                                <p className="text-sm text-slate-500">
                                    Close this block for leave, a holiday, or shorter hours. Existing visits stay booked
                                    until they are changed.
                                </p>
                            )}
                            {canManage && (
                                <button
                                    type="button"
                                    disabled={updatingAvailability || (!selected.closed && !visits)}
                                    onClick={() => void updateSelectedAvailability()}
                                    className={actionButtonClass('secondary')}
                                >
                                    {selected.closed
                                        ? updatingAvailability
                                            ? 'Reopening…'
                                            : 'Reopen for bookings'
                                        : updatingAvailability
                                          ? 'Closing…'
                                          : 'Close to new bookings'}
                                </button>
                            )}
                        </section>
                    )}
                </Modal>
            )}
        </>
    );
}

/**
 * Renders the schedule Slot Modal interface.
 * @param {
 isOpen,
 doctors,
 notice,
 noticeTone,
 saving,
 onClose,
 onSubmit,
 } - { isOpen: boolean; doctors: Doctor[]; notice: string; noticeTone: "success" | "danger"; saving: boolean; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; }, used as input for {
 is Open,
 doctors,
 notice,
 notice Tone,
 saving,
 on Close,
 on Submit,
 }.
 * @returns ({ isOpen, doctors, notice, noticeTone, saving, onClose, onSubmit, }: { isOpen: boolean; doctors: Doctor[]; notice: string; noticeTone: "success" | "danger"; saving: boolean; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; }) => import("react").JSX.Element | null, the rendered React element.
 * @example
 * <ScheduleSlotModal />
 */

function ScheduleSlotModal({
    conflictVisit,
    editing,
    isOpen,
    doctors,
    nurses,
    doctorId,
    pairedNurseUserId,
    notice,
    noticeTone,
    saving,
    onClose,
    onSubmit,
    onDoctorChange,
    onPairedNurseChange,
}: {
    conflictVisit: string;
    /**
     * Represents is Open.
     * @type {boolean}
     * @example
     * isOpen: undefined
     */

    editing?: DoctorDutyPreset | null;
    isOpen: boolean;

    /**
     * Represents doctors.
     * @type {Doctor[]}
     * @example
     * doctors: undefined
     */

    doctors: Doctor[];

    nurses: Nurse[];

    doctorId: string;

    pairedNurseUserId: string;

    /**
     * Represents notice.
     * @type {string}
     * @example
     * notice: undefined
     */

    notice: string;

    /**
     * Represents notice Tone.
     * @type {'success' | 'danger'}
     * @example
     * noticeTone: undefined
     */

    noticeTone: 'success' | 'danger';

    /**
     * Represents saving.
     * @type {boolean}
     * @example
     * saving: undefined
     */

    saving: boolean;

    /**
     * Represents on Close.
     * @type {() => void}
     * @example
     * onClose: undefined
     */

    onClose: () => void;

    /**
     * Represents on Submit.
     * @type {(event: FormEvent<HTMLFormElement>) => void}
     * @example
     * onSubmit: undefined
     */

    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
    onDoctorChange: (value: string) => void;
    onPairedNurseChange: (value: string) => void;
}) {
    const [earliestChange] = useState(() => new Date(Date.now() + 32 * 60 * 60 * 1000).toISOString().slice(0, 10));
    const [weekly, setWeekly] = useState(!!editing);
    const [bookingMode, setBookingMode] = useState<'duration' | 'capacity' | 'duty'>(
        editing?.maxSlot === 0 ? 'duty' : editing && !editing.blocks[0]?.appointmentMinutes ? 'capacity' : 'duration',
    );
    const [blocks, setBlocks] = useState(editing ? editing.blocks.map((_, index) => index) : [0]);
    const [review, setReview] = useState<FormData | null>(null);
    const reviewHeading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        if (review) reviewHeading.current?.focus();
    }, [review]);
    if (!isOpen) return null;
    return (
        <Modal
            title={editing ? 'Edit weekly duty' : 'Add Calendar Slot'}
            size="large"
            onClose={onClose}
            isSubmitting={saving}
            footerActions={
                <button type="submit" form="add-schedule-form" disabled={saving} className={actionButtonClass()}>
                    {saving
                        ? 'Saving…'
                        : editing
                          ? review
                              ? 'Save weekly changes'
                              : 'Review changes'
                          : 'Add Schedule'}
                </button>
            }
        >
            <p className="text-pretty text-sm text-slate-500">Choose the doctor, duty days, and available hours.</p>
            {editing && (
                <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                    {editing.bookedVisits ?? 0} existing patient bookings. Saving preserves their original appointments
                    and replaces unbooked sessions from the effective date.
                </p>
            )}
            {notice && (
                <div className="mt-4">
                    <Notice tone={noticeTone}>
                        {notice}
                        {conflictVisit && noticeTone === 'danger' && (
                            <Link
                                className="block font-bold text-teal-800 underline"
                                to={'/appointment-changes?appointmentId=' + encodeURIComponent(conflictVisit)}
                            >
                                Propose a new consultation time
                            </Link>
                        )}
                    </Notice>
                </div>
            )}
            {editing && review && (
                <section
                    className="mt-4 rounded border border-teal-200 bg-teal-50 p-4"
                    aria-label="Review schedule changes"
                >
                    <h3 ref={reviewHeading} tabIndex={-1} className="font-bold">
                        Review weekly changes
                    </h3>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                            <dt className="font-semibold">Current pattern</dt>
                            <dd>
                                {editing.weekdays
                                    .map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day])
                                    .join(', ')}
                                <br />
                                {editing.blocks
                                    .map(
                                        (block) =>
                                            formatDisplayTime(block.timeIn) + '–' + formatDisplayTime(block.timeOut),
                                    )
                                    .join('; ')}
                            </dd>
                        </div>
                        <div>
                            <dt className="font-semibold">New pattern</dt>
                            <dd>
                                {review
                                    .getAll('weekdays')
                                    .map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][Number(day)])
                                    .join(', ')}
                                <br />
                                {review
                                    .getAll('timeIn')
                                    .map(
                                        (time, index) =>
                                            formatDisplayTime(String(time)) +
                                            '–' +
                                            formatDisplayTime(String(review.getAll('timeOut')[index])),
                                    )
                                    .join('; ')}
                            </dd>
                        </div>
                        <div>
                            <dt className="font-semibold">Effective from</dt>
                            <dd>{formatDisplayDate(String(review.get('scheduledDate')))}</dd>
                        </div>
                    </dl>
                    <p className="mt-3 text-sm">
                        Existing bookings keep their original times. Availability and conflicts are checked again when
                        you save; a conflict leaves the current schedule unchanged.
                    </p>
                    <button
                        type="button"
                        disabled={saving}
                        className={actionButtonClass('secondary') + ' mt-3'}
                        onClick={() => setReview(null)}
                    >
                        Go back to editing
                    </button>
                </section>
            )}
            <form
                id="add-schedule-form"
                onChange={() => setReview(null)}
                onSubmit={(event) => {
                    const currentValues = new FormData(event.currentTarget);
                    if (editing && (!review || JSON.stringify([...review]) !== JSON.stringify([...currentValues]))) {
                        event.preventDefault();
                        setReview(currentValues);
                        return;
                    }
                    onSubmit(event);
                }}
                className="mt-5"
            >
                <fieldset disabled={saving} className="grid gap-5 disabled:opacity-70">
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                        <div className="grid min-w-0 gap-1.5 [&>.shared-dropdown]:mt-0">
                            <FormLabelText required>Doctor</FormLabelText>
                            <SearchableDropdown
                                ariaLabel="Doctor"
                                disabled={!!editing}
                                value={doctorId}
                                onChange={onDoctorChange}
                                placeholder="Select doctor"
                                searchPlaceholder="Search doctors"
                                triggerClassName="h-11 text-sm"
                                options={doctors.map((doctor) => ({
                                    value: String(doctor.id),
                                    label: `Dr. ${doctor.firstName} ${doctor.lastName}`,
                                    description: doctor.specialization,
                                    selectedDescription: '',
                                }))}
                            />
                        </div>
                        <label className="grid min-w-0 gap-1.5">
                            <FormLabelText required>
                                {editing ? 'Effective from' : weekly ? 'Starts On' : 'Scheduled Date'}
                            </FormLabelText>
                            <input
                                required
                                name="scheduledDate"
                                min={editing ? earliestChange : new Date().toISOString().slice(0, 10)}
                                defaultValue={editing ? earliestChange : undefined}
                                type="date"
                                className="h-11 w-full min-w-0 rounded border border-slate-300 bg-white px-3 text-sm tabular-nums"
                            />
                        </label>
                    </div>
                    <label className="grid gap-1 text-xs font-bold text-slate-600">
                        <FormLabelText optional>Paired nurse</FormLabelText>
                        <SearchableDropdown
                            ariaLabel="Paired nurse"
                            value={pairedNurseUserId}
                            onChange={onPairedNurseChange}
                            placeholder="Select nurse"
                            searchPlaceholder="Search nurses"
                            emptyOptionLabel="None"
                            required={false}
                            options={nurses.map((nurse) => ({
                                value: String(nurse.id),
                                label: `${nurse.firstName} ${nurse.lastName}`,
                                description: nurse.email,
                                selectedDescription: '',
                            }))}
                        />
                        <span className="text-[11px] font-normal text-slate-500">
                            Leave unpaired while staffing is being arranged.
                        </span>
                    </label>
                    <section className="grid gap-4 rounded border border-slate-200 p-4" aria-label="Repeat settings">
                        <label className="flex cursor-pointer items-start gap-3">
                            <input
                                type="checkbox"
                                name="weekly"
                                disabled={!!editing}
                                checked={weekly}
                                onChange={(event) => setWeekly(event.target.checked)}
                                className="mt-1 size-4 shrink-0 accent-teal-700"
                                aria-describedby="schedule-repeat-help"
                            />
                            <span className="grid gap-1">
                                <span className="text-sm font-bold">Repeat weekly until stopped</span>
                                <span id="schedule-repeat-help" className="text-pretty text-xs text-slate-500">
                                    {weekly
                                        ? 'Choose the days this doctor works each week.'
                                        : 'Leave unchecked to add a single calendar slot.'}
                                </span>
                            </span>
                        </label>
                        {weekly && (
                            <fieldset className="grid gap-2">
                                <legend className="mb-2 text-xs font-bold text-slate-600">
                                    Duty days <span className="font-normal">· Choose at least one</span>
                                </legend>
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    {[1, 2, 3, 4, 5, 6, 0].map((index) => {
                                        const day = [
                                            'Sunday',
                                            'Monday',
                                            'Tuesday',
                                            'Wednesday',
                                            'Thursday',
                                            'Friday',
                                            'Saturday',
                                        ][index];
                                        return (
                                            <label
                                                key={day}
                                                className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded border border-slate-200 px-2 text-xs font-semibold has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-900"
                                            >
                                                <input
                                                    type="checkbox"
                                                    name="weekdays"
                                                    defaultChecked={editing?.weekdays.includes(index)}
                                                    value={index}
                                                    className="size-3.5 accent-teal-700"
                                                />
                                                <span>{day}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </fieldset>
                        )}
                    </section>
                    <fieldset className="grid gap-3" aria-describedby="schedule-time-help">
                        <legend className="mb-2 text-sm font-bold">Time blocks</legend>
                        <div className="grid gap-1.5 text-xs font-bold text-slate-600">
                            <FormLabelText required>Schedule purpose</FormLabelText>
                            <input type="hidden" name="bookingMode" value={bookingMode} />
                            <SearchableDropdown
                                ariaLabel="Schedule purpose"
                                placeholder="Choose schedule purpose"
                                searchPlaceholder="Find schedule purpose"
                                value={bookingMode}
                                onChange={(value) => setBookingMode(value as 'duration' | 'capacity' | 'duty')}
                                options={[
                                    { value: 'duration', label: 'Minutes per appointment' },
                                    { value: 'capacity', label: 'Maximum patient capacity' },
                                    { value: 'duty', label: 'Physician on duty only' },
                                ]}
                            />
                        </div>
                        <p id="schedule-time-help" className="text-pretty text-xs text-slate-500">
                            Add separate blocks for each session. Use any time of day. End time must be later than start
                            time.
                        </p>
                        {blocks.map((block, index) => (
                            <fieldset key={block} className="min-w-0 rounded border border-slate-200 p-4">
                                <legend className="px-1 text-xs font-bold text-slate-600">
                                    {'Block ' + (index + 1)}
                                </legend>
                                <ScheduleTimeBlock
                                    mode={bookingMode}
                                    initial={
                                        editing?.blocks[block]
                                            ? {
                                                  ...editing.blocks[block],
                                                  maxSlot: editing.blocks[block].maxSlot ?? editing.maxSlot,
                                              }
                                            : undefined
                                    }
                                />
                                {blocks.length > 1 && (
                                    <div className="mt-3 flex justify-end">
                                        <button
                                            type="button"
                                            className="min-h-9 rounded px-2 text-xs font-bold text-red-700 underline underline-offset-2"
                                            onClick={() => setBlocks((old) => old.filter((id) => id !== block))}
                                        >
                                            Remove time block {index + 1}
                                        </button>
                                    </div>
                                )}
                            </fieldset>
                        ))}

                        <button
                            type="button"
                            disabled={blocks.length >= 12}
                            className={`${actionButtonClass()} justify-self-start`}
                            onClick={() => setBlocks((old) => [...old, Math.max(...old) + 1])}
                        >
                            + Add time block
                        </button>
                    </fieldset>
                    {weekly && (
                        <p className="text-pretty rounded bg-teal-50 p-3 text-xs text-teal-900">
                            Changes apply from the selected date. Patients already booked keep their original visits and
                            times. Review those visits separately if they need rescheduling.
                        </p>
                    )}
                </fieldset>
            </form>
        </Modal>
    );
}

/**
 * Renders the authorized facility's doctor schedule calendar and schedule-management controls.
 *
 * @returns The facility schedule calendar page.
 * @example
 * <ScheduleCalendar />
 */
export function ScheduleCalendar() {
    const readOnly = session()?.role === 'doctor';
    const [params] = useSearchParams();
    const date = params.get('date') ?? '';
    const requestedDate = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date) ? date : '';
    const requestedDoctor = params.get('doctorId') ?? '';
    const [presets, setPresets] = useState<DoctorDutyPreset[]>([]);
    const [stopping, setStopping] = useState<DoctorDutyPreset | null>(null);
    const [editing, setEditing] = useState<DoctorDutyPreset | null>(null);
    const [stoppingPending, setStoppingPending] = useState(false);
    const [through, setThrough] = useState('');
    /**
     * Stores [doctors, set Doctors] for the current UI state or rendering flow.
     * @type {[Doctor[], import('react').Dispatch<import('react').SetStateAction<Doctor[]>>]}
     * @example
     * const [doctors, setDoctors] = value;
     */

    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [nurses, setNurses] = useState<Nurse[]>([]);
    const [newScheduleDoctorId, setNewScheduleDoctorId] = useState('');
    const [newScheduleNurseId, setNewScheduleNurseId] = useState('');

    /**
     * Stores [schedules, set Schedules] for the current UI state or rendering flow.
     * @type {[Schedule[], import('react').Dispatch<import('react').SetStateAction<Schedule[]>>]}
     * @example
     * const [schedules, setSchedules] = value;
     */

    const [schedules, setSchedules] = useState<Schedule[]>([]);

    /**
     * Stores [doctor Id, set Doctor Id] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [doctorId, setDoctorId] = value;
     */

    const [doctorId, setDoctorId] = useState(() => (!readOnly && /^\d+$/.test(requestedDoctor) ? requestedDoctor : ''));
    const presetGroups = new Map<number, DoctorDutyPreset[]>();
    for (const preset of presets
        .filter((item) => !doctorId || String(item.doctorId) === doctorId)
        .sort((a, b) => a.doctor.localeCompare(b.doctor))) {
        const group = presetGroups.get(preset.doctorId) ?? [];
        group.push(preset);
        presetGroups.set(preset.doctorId, group);
    }

    /**
     * Stores [facility Name, set Facility Name] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [facilityName, setFacilityName] = value;
     */

    const [facilityName, setFacilityName] = useState('');

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [conflictVisit, setConflictVisit] = useState('');
    const [notice, setNotice] = useState('');
    const [skippedReport, setSkippedReport] = useState<SkippedDutyReport | null>(null);

    /**
     * Stores [notice Tone, set Notice Tone] for the current UI state or rendering flow.
     * @type {['success' | 'danger', import('react').Dispatch<import('react').SetStateAction<'success' | 'danger'>>]}
     * @example
     * const [noticeTone, setNoticeTone] = value;
     */

    const [noticeTone, setNoticeTone] = useState<'success' | 'danger'>('success');

    /**
     * Stores [saving Schedule, set Saving Schedule] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [savingSchedule, setSavingSchedule] = value;
     */

    const [savingSchedule, setSavingSchedule] = useState(false);

    /**
     * Stores [removing, set Removing] for the current UI state or rendering flow.
     * @type {[Schedule | null, import('react').Dispatch<import('react').SetStateAction<Schedule | null>>]}
     * @example
     * const [removing, setRemoving] = value;
     */

    const [removing, setRemoving] = useState<Schedule | null>(null);
    const [removalVisits, setRemovalVisits] = useState<AffectedScheduleVisit[] | null>(null);
    const [removalError, setRemovalError] = useState('');
    const [removalPending, setRemovalPending] = useState(false);
    useEffect(() => {
        if (!removing) return;
        const controller = new AbortController();
        void loadAffectedScheduleVisits(token(), removing.facilityId, removing.id, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) setRemovalVisits(result.data);
            })
            .catch((error: Error) => {
                if (!controller.signal.aborted) setRemovalError(error.message);
            });
        return () => controller.abort();
    }, [removing]);

    /**
     * Stores [adding, set Adding] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [adding, setAdding] = value;
     */

    const [adding, setAdding] = useState(false);

    /**
     * Stores [schedule Loading, set Schedule Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [scheduleLoading, setScheduleLoading] = value;
     */

    const [scheduleLoading, setScheduleLoading] = useState(true);
    const loadRequest = useRef<AbortController | null>(null);
    useEffect(() => {
        if (activeFacility() || session()?.role !== 'staff') return;
        request<{
            /**
             * Represents data.
             * @type {{ id: number; }[]}
             * @example
             * data: undefined
             */
            data: {
                /**
                 * Represents id.
                 * @type {number}
                 * @example
                 * id: undefined
                 */
                id: number;
            }[];
        }>('/context/facilities', { token: token() }).then((result) => {
            /**
             * Stores id for the current UI state or rendering flow.
             * @type {string}
             * @example
             * const id = value;
             */

            const id = String(result.data[0]?.id ?? '');
            sessionStorage.setItem('medqueue_active_facility', id);
            window.dispatchEvent(new Event('medqueue-facility-change'));
        });
    }, []);

    /**
     * Performs the load operation.
     * @returns () => void, the result of the operation.
     * @example
     * load()
     */

    const load = () => {
        loadRequest.current?.abort();
        const controller = new AbortController();
        loadRequest.current = controller;
        /**
         * Stores facility Id for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const facilityId = value;
         */

        const facilityId = activeFacility();
        const isCurrent = () => !controller.signal.aborted && activeFacility() === facilityId;
        if (!facilityId) {
            setSchedules([]);
            setPresets([]);
            setDoctors([]);
            setScheduleLoading(false);
            return;
        }
        setScheduleLoading(true);
        if (!readOnly) {
            void loadDoctorDutyPresets(token(), facilityId, controller.signal)
                .then((result) => {
                    if (isCurrent()) setPresets(result.data);
                })
                .catch(() => {
                    if (isCurrent()) setPresets([]);
                });
            request<{
                /**
                 * Represents data.
                 * @type {{ rows: Doctor[]; }}
                 * @example
                 * data: undefined
                 */
                data: {
                    /**
                     * Represents rows.
                     * @type {Doctor[]}
                     * @example
                     * rows: undefined
                     */
                    rows: Doctor[];
                };
            }>(`/admin/directory/doctors?facilityId=${facilityId}&page=1&pageSize=100`, {
                token: token(),
                signal: controller.signal,
            })
                .then((result) => {
                    if (isCurrent()) setDoctors(result.data.rows);
                })
                .catch(() => {
                    if (isCurrent()) setDoctors([]);
                });
            void request<{ data: { rows: Nurse[] } }>(
                `/admin/directory/nurses?facilityId=${facilityId}&page=1&pageSize=100`,
                {
                    token: token(),
                    signal: controller.signal,
                },
            )
                .then((result) => {
                    if (isCurrent()) setNurses(result.data.rows);
                })
                .catch(() => {
                    if (isCurrent()) setNurses([]);
                });
        }
        request<{
            /**
             * Represents data.
             * @type {Schedule[]}
             * @example
             * data: undefined
             */
            data: Schedule[];
        }>(
            `/admin/schedules?facilityId=${facilityId}${doctorId ? `&doctorId=${doctorId}` : ''}${through ? `&through=${through}` : ''}`,
            { token: token(), signal: controller.signal },
        )
            .then((result) => {
                if (isCurrent()) setSchedules(result.data);
            })
            .catch(() => {
                if (isCurrent()) setSchedules([]);
            })
            .finally(() => {
                if (isCurrent()) setScheduleLoading(false);
            });
    };
    useRealtimeInvalidation(load);
    useEffect(() => {
        /**
         * Performs the sync Facility Name operation.
         * @returns () => void, the result of the operation.
         * @example
         * syncFacilityName()
         */

        const syncFacilityName = () => {
            /**
             * Stores facility Id for the current UI state or rendering flow.
             * @type {string}
             * @example
             * const facilityId = value;
             */

            const facilityId = activeFacility();
            if (!facilityId) return;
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
            }>('/context/facilities', { token: token() }).then((result) => {
                /**
                 * Stores facility for the current UI state or rendering flow.
                 * @type {{ id: number; name: string; } | undefined}
                 * @example
                 * const facility = value;
                 */

                const facility = result.data.find((item) => String(item.id) === facilityId);
                setFacilityName(facility?.name ?? 'Selected Facility');
            });
        };
        syncFacilityName();
        window.addEventListener('medqueue-facility-change', syncFacilityName);
        return () => window.removeEventListener('medqueue-facility-change', syncFacilityName);
    }, []);
    useEffect(() => {
        void Promise.resolve().then(load);
        window.addEventListener('medqueue-facility-change', load);
        return () => {
            loadRequest.current?.abort();
            window.removeEventListener('medqueue-facility-change', load);
        };
    }, [doctorId, through]);

    /**
     * Performs the create operation.
     * @param event - FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * create()
     */

    const create = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (savingSchedule) return;

        /**
         * Stores form for the current UI state or rendering flow.
         * @type {EventTarget & HTMLFormElement}
         * @example
         * const form = value;
         */

        setConflictVisit('');
        const form = event.currentTarget;
        if (!newScheduleDoctorId) {
            setNotice('Select a doctor before adding a schedule.');
            setNoticeTone('danger');
            return;
        }
        try {
            setSavingSchedule(true);

            /**
             * Stores body for the current UI state or rendering flow.
             * @type {{ [k: string]: FormDataEntryValue; }}
             * @example
             * const body = value;
             */

            const values = new FormData(form);
            const body = Object.fromEntries(values);
            const weekly = !!editing || values.get('weekly') === 'on';
            const timesIn = values.getAll('timeIn'),
                timesOut = values.getAll('timeOut'),
                bookingValues = values.getAll('bookingValue');
            const result = await saveDoctorDuty(
                token(),
                {
                    ...body,
                    facilityId: Number(activeFacility()),
                    doctorId: Number(newScheduleDoctorId),
                    pairedNurseUserId: newScheduleNurseId ? Number(newScheduleNurseId) : null,
                    weekly,
                    weekdays: values.getAll('weekdays').map(Number),
                    blocks: timesIn.map((timeIn, index) => ({
                        timeIn,
                        timeOut: timesOut[index],
                        ...(body.bookingMode === 'duty' ? {} : { value: Number(bookingValues[index]) }),
                    })),
                },
                editing?.id,
            );
            setNotice(result.message);
            setNoticeTone('success');
            setSkippedReport(result.data ?? result);
            form.reset();
            setNewScheduleDoctorId('');
            setNewScheduleNurseId('');
            setAdding(false);
            setEditing(null);
            load();
        } catch (error) {
            const data = error instanceof ApiRequestError ? error.data : null;
            if (data && typeof data === 'object' && 'appointmentId' in data)
                setConflictVisit(String(data.appointmentId));
            setNotice(error instanceof Error ? error.message : 'Unable To Create Schedule.');
            setNoticeTone('danger');
        } finally {
            setSavingSchedule(false);
        }
    };

    /**
     * Performs the remove operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * remove()
     */

    const remove = async () => {
        if (!removing || removalPending || !removalVisits) return;
        setRemovalPending(true);
        try {
            if (removalVisits.length) {
                await setScheduleOccurrenceClosed(token(), removing.facilityId, removing.id, true);
                setNotice('Schedule closed to new bookings. Existing patient appointments are preserved.');
                setNoticeTone('success');
                setRemoving(null);
                load();
                return;
            }
            /**
             * Stores result for the current UI state or rendering flow.
             * @type {{ message: string; }}
             * @example
             * const result = value;
             */

            const result = await request<{
                /**
                 * Represents message.
                 * @type {string}
                 * @example
                 * message: undefined
                 */
                message: string;
            }>(`/admin/schedules/${removing.id}`, {
                method: 'DELETE',
                token: token(),
                body: { facilityId: Number(activeFacility()) },
            });
            setNotice(result.message);
            setNoticeTone('success');
            setRemoving(null);
            load();
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable To Remove Schedule.');
            setNoticeTone('danger');
            setRemovalError(error instanceof Error ? error.message : 'Unable to stop this schedule.');
        } finally {
            setRemovalPending(false);
        }
    };
    //if (true)
    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                        {facilityName || 'Selected Facility'}
                    </p>
                    <h1 className="mt-1 text-3xl font-extrabold">{readOnly ? 'My Schedule' : 'Schedules'}</h1>
                    {readOnly && (
                        <p className="mt-2 text-sm text-slate-500">
                            Your sessions assigned by this facility. Contact the facility administrator for changes.
                        </p>
                    )}
                </div>
                {!readOnly && (
                    <div className="flex flex-wrap items-end">
                        <div className="flex items-center items-stretch gap-3">
                            <div className="h-11 w-56 [&_.shared-dropdown]:mt-0 [&_.shared-dropdown]:h-full [&_.shared-dropdown>button]:h-full">
                                <SearchableDropdown
                                    ariaLabel="Filter Doctor"
                                    value={doctorId}
                                    onChange={setDoctorId}
                                    placeholder="All Doctors"
                                    searchPlaceholder="Search Doctors"
                                    options={[
                                        {
                                            value: '',
                                            label: 'All Doctors',
                                            description: 'Every facility doctor',
                                            selectedDescription: '',
                                        },
                                        ...doctors.map((doctor) => ({
                                            value: String(doctor.id),
                                            label: `Dr. ${doctor.firstName} ${doctor.lastName}`,
                                            description: 'Show this doctor’s sessions',
                                            selectedDescription: '',
                                        })),
                                    ]}
                                />
                            </div>
                            <button
                                type="button"
                                className={actionButtonClass()}
                                onClick={() => {
                                    setNotice('');
                                    setAdding(true);
                                }}
                            >
                                Add Schedule
                            </button>
                        </div>
                    </div>
                )}
            </div>
            {notice && !adding && !editing && (
                <div className="mt-4">
                    <Notice tone={noticeTone}>{notice}</Notice>
                </div>
            )}
            {(() => {
                const skipped = skippedDutySummary(skippedReport);
                if (!skipped.total || adding || editing) return null;
                return (
                    <div className="mt-4">
                        <Notice tone="warning">
                            <p className="font-bold">
                                {skipped.total} {skipped.total === 1 ? 'day was' : 'days were'} not scheduled because of
                                an overlap.
                            </p>
                            <ul className="mt-2 list-disc space-y-1 pl-5">
                                {skipped.lines.map((line) => (
                                    <li key={line}>{line}</li>
                                ))}
                            </ul>
                            {skipped.more > 0 && <p className="mt-2">and {skipped.more} more.</p>}
                            <button
                                type="button"
                                className="mt-2 text-sm font-bold underline"
                                onClick={() => setSkippedReport(null)}
                            >
                                Dismiss
                            </button>
                        </Notice>
                    </div>
                );
            })()}
            {!readOnly && presetGroups.size > 0 && (
                <section
                    className="my-5 overflow-hidden rounded border border-slate-200 bg-white"
                    aria-labelledby="weekly-duty-presets"
                >
                    <details open>
                        <summary className="cursor-pointer bg-slate-50 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700">
                            <span id="weekly-duty-presets" className="text-base font-bold">
                                Weekly duty presets
                            </span>
                            <span className="ml-2 text-xs text-slate-500">
                                {presetGroups.size} {presetGroups.size === 1 ? 'doctor' : 'doctors'}
                            </span>
                        </summary>
                        <ul className="grid items-start gap-3 border-t border-slate-200 p-4 xl:grid-cols-2">
                            {Array.from(presetGroups, ([id, group]) => (
                                <li key={id} className="min-w-0 rounded border border-slate-200">
                                    <h3 className="border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold">
                                        Dr. {group[0].doctor}
                                    </h3>
                                    <ul className="divide-y divide-slate-200">
                                        {group.map((preset) => {
                                            const weekdays = preset.weekdays
                                                .map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day])
                                                .join(', ');
                                            return (
                                                <li
                                                    key={preset.id}
                                                    className="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                                                >
                                                    <div className="min-w-0 space-y-1">
                                                        <p className="text-sm font-semibold">{weekdays}</p>
                                                        <ul className="space-y-1 text-sm tabular-nums">
                                                            {preset.blocks.map((block) => {
                                                                const capacity = block.maxSlot ?? preset.maxSlot;
                                                                return (
                                                                    <li
                                                                        key={block.timeIn}
                                                                        className="flex flex-wrap items-baseline gap-x-2"
                                                                    >
                                                                        <span>
                                                                            {formatDisplayTime(block.timeIn)}–
                                                                            {formatDisplayTime(block.timeOut)}
                                                                        </span>
                                                                        <span className="text-xs text-slate-500">
                                                                            {capacity === 0
                                                                                ? 'Duty only'
                                                                                : capacity +
                                                                                  (capacity === 1 ? ' slot' : ' slots')}
                                                                        </span>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                        <p className="text-xs text-slate-500">
                                                            Starts {formatDisplayDate(preset.startsOn)}
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                                                        <button
                                                            type="button"
                                                            className={actionButtonClass('secondary', 'compact')}
                                                            aria-label={`Edit weekly duty for Dr. ${preset.doctor} on ${weekdays}`}
                                                            onClick={() => {
                                                                setEditing(preset);
                                                                setNewScheduleDoctorId(String(preset.doctorId));
                                                                setNewScheduleNurseId(
                                                                    preset.pairedNurseUserId
                                                                        ? String(preset.pairedNurseUserId)
                                                                        : '',
                                                                );
                                                                setNotice('');
                                                                setAdding(true);
                                                            }}
                                                        >
                                                            Edit weekly duty
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className={`${actionButtonClass('dangerOutline')} justify-self-start sm:justify-self-end`}
                                                            disabled={stoppingPending}
                                                            aria-label={`Stop preset for Dr. ${preset.doctor} on ${weekdays}`}
                                                            onClick={() => setStopping(preset)}
                                                        >
                                                            Stop preset
                                                        </button>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </li>
                            ))}
                        </ul>
                    </details>
                </section>
            )}
            <ScheduleCalendarView
                requestedDate={requestedDate}
                schedules={schedules}
                loading={scheduleLoading}
                onRemove={
                    readOnly
                        ? undefined
                        : (schedule) => {
                              setRemovalVisits(null);
                              setRemovalError('');
                              setRemoving(schedule);
                          }
                }
                onChange={readOnly ? undefined : load}
                onMonth={setThrough}
            />
            <ConfirmDialog
                isOpen={!readOnly && !!stopping}
                title="Stop weekly duty preset?"
                description={
                    stopping?.bookedVisits
                        ? `${stopping.bookedVisits} patients already have pending, confirmed, or ongoing appointments in this preset. Continue stopping future sessions? Existing appointments and their scheduled sessions will stay available.`
                        : 'Stop future sessions in this weekly preset? Existing booked visits and their sessions will stay available, including bookings made while this dialog is open.'
                }
                confirmDisabled={stoppingPending}
                confirmLabel={stoppingPending ? 'Stopping…' : 'Stop preset'}
                onCancel={() => {
                    if (!stoppingPending) setStopping(null);
                }}
                onConfirm={() => {
                    if (!stopping || stoppingPending) return;
                    setStoppingPending(true);
                    void stopDoctorDuty(token(), activeFacility(), stopping.id)
                        .then((result) => {
                            setNotice(result.message);
                            setNoticeTone('success');
                            setStopping(null);
                            load();
                        })
                        .catch((error) => {
                            setNotice(error instanceof Error ? error.message : 'Unable to stop preset.');
                            setNoticeTone('danger');
                        })
                        .finally(() => setStoppingPending(false));
                }}
            />
            <ScheduleSlotModal
                key={adding ? `open-${editing?.id ?? 'new'}` : 'closed'}
                editing={editing}
                isOpen={!readOnly && adding}
                doctors={doctors}
                nurses={nurses}
                doctorId={newScheduleDoctorId}
                pairedNurseUserId={newScheduleNurseId}
                notice={notice}
                conflictVisit={conflictVisit}
                noticeTone={noticeTone}
                saving={savingSchedule}
                onClose={() => {
                    if (savingSchedule) return;
                    setAdding(false);
                    setEditing(null);
                    setNotice('');
                }}
                onSubmit={(event) => void create(event)}
                onDoctorChange={setNewScheduleDoctorId}
                onPairedNurseChange={setNewScheduleNurseId}
            />
            <ConfirmDialog
                isOpen={!readOnly && !!removing}
                title={removalVisits?.length ? 'Patients have already booked this session' : 'Remove schedule?'}
                description={
                    removalVisits?.length
                        ? `${removalVisits.length} patients already have appointments in this time block. Continue to close new bookings and keep their appointments available?`
                        : removing
                          ? `Remove the ${formatDisplayDate(removing.scheduledDate)} schedule for Dr. ${removing.firstName} ${removing.lastName}?`
                          : ''
                }
                confirmLabel={
                    removalPending
                        ? 'Saving…'
                        : removalVisits?.length
                          ? 'Continue and keep bookings'
                          : 'Remove schedule'
                }
                confirmDisabled={removalPending || !removalVisits || !!removalError}
                onCancel={() => {
                    if (!removalPending) setRemoving(null);
                }}
                onConfirm={() => void remove()}
            >
                {!removalVisits && !removalError && <LoadingState label="Checking existing bookings" />}
                {removalVisits?.map((visit) => (
                    <p className="flex flex-wrap items-center gap-2 text-sm" key={visit.id}>
                        <span>
                            {visit.reference} · {formatScheduleTime(visit.time)} · {visit.status}
                        </span>
                        {visit.status !== 'ongoing' && (
                            <Link
                                className="font-bold text-teal-700 underline"
                                to={'/appointment-changes?appointmentId=' + visit.id}
                            >
                                Propose new time
                            </Link>
                        )}
                    </p>
                ))}
                {removalError && <Notice tone="danger">{removalError}</Notice>}
            </ConfirmDialog>
        </>
    );
}
