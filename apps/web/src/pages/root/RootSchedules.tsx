import { useEffect, useState } from 'react';
import { request, session } from '../../api';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import { Notice, LoadingState, PageActions, RecordDetailGrid, RecordDetailSection } from '../../shared/components';
import Modal from '../../shared/components/Modal';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';

/**
 * Defines the schedule type.
 * @example
 * const value: Schedule = undefined as Schedule;
 */

type Schedule = {
    closed: boolean;
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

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
     * Represents max Slot.
     * @type {number}
     * @example
     * maxSlot: undefined
     */

    maxSlot: number;

    /**
     * Represents facility Name.
     * @type {string}
     * @example
     * facilityName: undefined
     */

    facilityName: string;

    /**
     * Represents doctor.
     * @type {string}
     * @example
     * doctor: undefined
     */

    doctor: string;

    /**
     * Represents specialization.
     * @type {string}
     * @example
     * specialization: undefined
     */

    specialization: string;
    pairedNurseUserId: number | null;
    pairedNurseName: string | null;
};

/**
 * Performs the calendar Key operation.
 * @param day - Date, used as input for day.
 * @returns (day: Date) => string, the result of the operation.
 * @example
 * calendarKey()
 */

const calendarKey = (day: Date) =>
    `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

/** Shows the cross-facility doctor schedule as a navigable month calendar for root users. @example <RootSchedules /> */
export default function RootSchedules() {
    /**
     * Stores [schedules, set Schedules] for the current UI state or rendering flow.
     * @type {[Schedule[], import('react').Dispatch<import('react').SetStateAction<Schedule[]>>]}
     * @example
     * const [schedules, setSchedules] = value;
     */

    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [selectedDay, setSelectedDay] = useState('');
    const [daySearch, setDaySearch] = useState('');
    const [dayLimit, setDayLimit] = useState(20);
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));

    /**
     * Stores [doctor Filter, set Doctor Filter] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [doctorFilter, setDoctorFilter] = value;
     */

    const [doctorFilter, setDoctorFilter] = useState('');

    /**
     * Stores [facility Filter, set Facility Filter] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [facilityFilter, setFacilityFilter] = value;
     */

    const [facilityFilter, setFacilityFilter] = useState('');

    /**
     * Stores [month, set Month] for the current UI state or rendering flow.
     * @type {[Date, import('react').Dispatch<import('react').SetStateAction<Date>>]}
     * @example
     * const [month, setMonth] = value;
     */

    const [month, setMonth] = useState(() => new Date());

    /**
     * Stores [selected, set Selected] for the current UI state or rendering flow.
     * @type {[Schedule | null, import('react').Dispatch<import('react').SetStateAction<Schedule | null>>]}
     * @example
     * const [selected, setSelected] = value;
     */

    const [selected, setSelected] = useState<Schedule | null>(null);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loadError, setLoadError] = useState('');
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        setLoading(true);
        setLoadError('');
        const controller = new AbortController();
        request<{
            /**
             * Represents data.
             * @type {Schedule[]}
             * @example
             * data: undefined
             */
            data: Schedule[];
        }>(`/root/schedules?month=${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`, {
            token: session()!.token,
            signal: controller.signal,
        })
            .then((result) => {
                if (!controller.signal.aborted) setSchedules(result.data);
            })
            .catch((error: Error) => {
                if (!controller.signal.aborted) {
                    setSchedules([]);
                    setLoadError(error.message || 'Unable to load schedules.');
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [refreshKey, month]);

    /**
     * Stores visible for the current UI state or rendering flow.
     * @type {Schedule[]}
     * @example
     * const visible = value;
     */

    const visible = schedules.filter(
        (item) =>
            (!doctorFilter || item.doctor === doctorFilter) &&
            (!facilityFilter || item.facilityName === facilityFilter),
    );
    const daySessions = visible.filter(
        (item) =>
            item.scheduledDate === selectedDay &&
            [
                item.doctor,
                item.facilityName,
                item.specialization,
                formatDisplayTime(item.timeIn),
                formatDisplayTime(item.timeOut),
            ]
                .join(' ')
                .toLowerCase()
                .includes(daySearch.trim().toLowerCase()),
    );

    /**
     * Stores doctors for the current UI state or rendering flow.
     * @type {string[]}
     * @example
     * const doctors = value;
     */

    const doctors = [...new Set(schedules.map((item) => item.doctor))].sort();

    /**
     * Stores facilities for the current UI state or rendering flow.
     * @type {string[]}
     * @example
     * const facilities = value;
     */

    const facilities = [...new Set(schedules.map((item) => item.facilityName))].sort();

    /**
     * Stores grouped for the current UI state or rendering flow.
     * @type {Record<string, Schedule[]>}
     * @example
     * const grouped = value;
     */

    const grouped = visible.reduce<Record<string, Schedule[]>>((days, schedule) => {
        (days[schedule.scheduledDate] ??= []).push(schedule);
        return days;
    }, {});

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
     * Stores today for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const today = value;
     */

    const today = calendarKey(new Date());
    return (
        <section>
            <section className="portal-page-header">
                <div className="portal-page-header-content">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Network Calendar</p>
                        <h1 className="mt-1 text-3xl font-extrabold">Schedules</h1>
                        <p className="mt-2 text-sm text-slate-500">
                            All scheduled doctor sessions across every facility. Select a session for its details.
                        </p>
                    </div>
                </div>
            </section>
            <PageActions className="-mt-6 [&>div]:w-full">
                <div className="grid w-full min-w-0 gap-3 sm:grid-cols-2 lg:max-w-2xl">
                    <div className="min-w-0">
                        <SearchableDropdown
                            ariaLabel="Filter Doctor"
                            value={doctorFilter}
                            onChange={setDoctorFilter}
                            placeholder="All Doctors"
                            searchPlaceholder="Search Doctors"
                            options={[
                                {
                                    value: '',
                                    label: 'All Doctors',
                                    description: 'Every scheduled doctor',
                                    selectedDescription: '',
                                },
                                ...doctors.map((doctor) => ({
                                    value: doctor,
                                    label: `Dr. ${doctor}`,
                                    description: 'Show this doctor’s sessions',
                                    selectedDescription: '',
                                })),
                            ]}
                        />
                    </div>
                    <div className="min-w-0">
                        <SearchableDropdown
                            ariaLabel="Filter Facility"
                            value={facilityFilter}
                            onChange={setFacilityFilter}
                            placeholder="All Facilities"
                            searchPlaceholder="Search Facilities"
                            options={[
                                {
                                    value: '',
                                    label: 'All Facilities',
                                    description: 'Every network facility',
                                    selectedDescription: '',
                                },
                                ...facilities.map((facility) => ({
                                    value: facility,
                                    label: facility,
                                    description: 'Show this facility’s sessions',
                                    selectedDescription: '',
                                })),
                            ]}
                        />
                    </div>
                </div>
            </PageActions>
            <section className="mt-6 overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-teal-50 to-white px-5 py-4">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                            Network Schedule Board
                        </p>
                        <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                            {month.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setMonth(new Date())}
                            className="min-h-8 rounded border border-slate-700 bg-slate-700 px-3 py-1 text-xs font-bold text-white transition hover:border-slate-800 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                        >
                            Today
                        </button>
                        <button
                            type="button"
                            aria-label="Previous Month"
                            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                            className="grid min-h-8 min-w-8 place-items-center rounded border border-teal-700 bg-teal-700 text-sm font-bold text-white transition hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                        >
                            ‹
                        </button>
                        <button
                            type="button"
                            aria-label="Next Month"
                            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                            className="grid min-h-8 min-w-8 place-items-center rounded border border-teal-700 bg-teal-700 text-sm font-bold text-white transition hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                        >
                            ›
                        </button>
                    </div>
                </header>
                <div className="overflow-x-auto">
                    <div className="grid min-w-[48rem] grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                            <div key={day} className="px-2 py-3">
                                {day}
                            </div>
                        ))}
                    </div>
                    <div className="grid min-w-[48rem] grid-cols-7 border-l border-slate-100 bg-slate-50">
                        {days.map((day) => {
                            /**
                             * Stores key for the current UI state or rendering flow.
                             * @type {string}
                             * @example
                             * const key = value;
                             */

                            const key = calendarKey(day);

                            /**
                             * Stores day Schedules for the current UI state or rendering flow.
                             * @type {Schedule[]}
                             * @example
                             * const daySchedules = value;
                             */

                            const daySchedules = grouped[key] ?? [];

                            /**
                             * Stores in Month for the current UI state or rendering flow.
                             * @type {boolean}
                             * @example
                             * const inMonth = value;
                             */

                            const inMonth = day.getMonth() === month.getMonth();
                            return (
                                <div
                                    key={key}
                                    className={`min-h-32 border-b border-r border-slate-100 p-2 ${inMonth ? 'bg-white' : 'bg-slate-50/60'}`}
                                >
                                    <p
                                        className={`inline-grid h-6 min-w-6 place-items-center rounded-full text-xs font-bold ${key === today ? 'bg-clinical text-white' : inMonth ? 'text-slate-700' : 'text-slate-400'}`}
                                    >
                                        {day.getDate()}
                                    </p>
                                    <div className="mt-1 space-y-1">
                                        {daySchedules.slice(0, 3).map((schedule) => (
                                            <button
                                                type="button"
                                                key={schedule.id}
                                                onClick={() => setSelected(schedule)}
                                                className="block w-full rounded border border-teal-200 border-l-[3px] border-l-clinical bg-teal-50 p-1.5 text-left text-[10px] font-bold leading-tight text-teal-950 transition hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                            >
                                                <span className="block truncate">
                                                    Dr. {schedule.doctor}
                                                    {schedule.closed && ' · Closed'}
                                                </span>
                                                <span className="mt-0.5 block text-teal-700">
                                                    {formatDisplayTime(schedule.timeIn)} –{' '}
                                                    {formatDisplayTime(schedule.timeOut)}
                                                </span>
                                            </button>
                                        ))}
                                        {daySchedules.length > 3 && (
                                            <button
                                                type="button"
                                                aria-label={`View all ${daySchedules.length} sessions on ${key}`}
                                                onClick={() => {
                                                    setSelectedDay(key);
                                                    setDaySearch('');
                                                    setDayLimit(20);
                                                }}
                                                className="min-h-9 w-full rounded px-1.5 py-2 text-left text-xs font-bold text-teal-800 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                            >
                                                View all {daySchedules.length} sessions
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
                {loading && <LoadingState label="Loading Schedules" />}
                {!loading && loadError && (
                    <div className="p-4">
                        <Notice tone="danger">
                            {loadError}{' '}
                            <button
                                type="button"
                                className="underline"
                                onClick={() => setRefreshKey((value) => value + 1)}
                            >
                                Retry
                            </button>
                        </Notice>
                    </div>
                )}
                {!loading && !loadError && !visible.length && (
                    <p className="p-6 text-sm text-slate-500">No scheduled sessions match this filter.</p>
                )}
            </section>
            {selectedDay && !selected && (
                <Modal
                    title={`Sessions on ${formatDisplayDate(selectedDay)}`}
                    onClose={() => setSelectedDay('')}
                    size="large"
                >
                    <label className="grid gap-2 text-sm font-bold text-slate-700">
                        Search this day
                        <input
                            type="search"
                            value={daySearch}
                            onChange={(event) => {
                                setDaySearch(event.target.value);
                                setDayLimit(20);
                            }}
                            placeholder="Doctor, facility, specialty, or time"
                            className="min-h-11 w-full rounded border border-slate-300 bg-white px-3 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                        />
                    </label>
                    <p role="status" className="my-3 text-sm text-slate-600">
                        {daySessions.length} sessions match the current filters.
                    </p>
                    <ul className="divide-y divide-slate-200">
                        {daySessions.slice(0, dayLimit).map((schedule) => (
                            <li key={schedule.id}>
                                <button
                                    type="button"
                                    onClick={() => setSelected(schedule)}
                                    className="grid min-h-16 w-full gap-1 rounded px-3 py-3 text-left text-sm hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                >
                                    <span className="font-bold text-teal-950">
                                        Dr. {schedule.doctor}
                                        {schedule.closed && ' · Closed'}
                                    </span>
                                    <span className="text-slate-600">
                                        {schedule.facilityName} · {schedule.specialization}
                                    </span>
                                    <span className="tabular-nums text-teal-800">
                                        {formatDisplayTime(schedule.timeIn)} – {formatDisplayTime(schedule.timeOut)}
                                    </span>
                                    <span className="text-xs font-bold text-teal-700">View session details</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    {daySessions.length > dayLimit && (
                        <button
                            type="button"
                            onClick={() => setDayLimit((limit) => limit + 20)}
                            className="mt-4 min-h-11 rounded border border-slate-300 px-4 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                        >
                            Show more sessions
                        </button>
                    )}
                </Modal>
            )}
            {selected && (
                <Modal title={`Dr. ${selected.doctor}`} onClose={() => setSelected(null)} size="small">
                    <RecordDetailSection eyebrow="Network Schedule" title="Session Details">
                        <RecordDetailGrid
                            items={[
                                {
                                    label: 'Specialization',
                                    value: selected.specialization || 'Specialization Unavailable',
                                    fullWidth: true,
                                },
                                { label: 'Date', value: formatDisplayDate(selected.scheduledDate) },
                                {
                                    label: 'Time',
                                    value: `${formatDisplayTime(selected.timeIn)} – ${formatDisplayTime(selected.timeOut)}`,
                                },
                                { label: 'Facility', value: selected.facilityName },
                                { label: 'Paired nurse', value: selected.pairedNurseName || 'Unpaired' },
                                { label: 'Capacity', value: `${selected.maxSlot} slots`, emphasis: 'metric' },
                            ]}
                        />
                    </RecordDetailSection>
                </Modal>
            )}
        </section>
    );
}
