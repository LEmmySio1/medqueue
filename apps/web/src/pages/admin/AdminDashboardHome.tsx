import { Notice } from '../../shared/components';
import CareTasks from './shared/CareTasks';
/** Administrator-side daily operations overview for root and administrator roles. */
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { request, session } from '../../api';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
import DashboardMetrics from './shared/DashboardMetrics';
import { DashboardPanel, dashboardGridClass } from './shared/DashboardPanels';

/**
 * Defines the overview Data type.
 * @example
 * const value: OverviewData = undefined as OverviewData;
 */

type OverviewData = {
    /**
     * Represents stats.
     * @type {{ appointments: number; male: number; female: number; children: number; adults: number; }[]}
     * @example
     * stats: undefined
     */

    stats: Array<{
        pendingToday?: number;
        awaitingIntake?: number;
        readyForDoctor?: number;
        /**
         * Represents appointments.
         * @type {number}
         * @example
         * appointments: undefined
         */
        appointments: number;
        /**
         * Represents male.
         * @type {number}
         * @example
         * male: undefined
         */
        male: number;
        /**
         * Represents female.
         * @type {number}
         * @example
         * female: undefined
         */
        female: number;
        /**
         * Represents children.
         * @type {number}
         * @example
         * children: undefined
         */
        children: number;
        /**
         * Represents adults.
         * @type {number}
         * @example
         * adults: undefined
         */
        adults: number;
    }>;

    /**
     * Represents recent.
     * @type {Appointment[]}
     * @example
     * recent: undefined
     */

    recent: Appointment[];

    /**
     * Represents schedules.
     * @type {Schedule[]}
     * @example
     * schedules: undefined
     */

    schedules: Schedule[];
};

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

    /**
     * Represents appointment date.
     * @type {string}
     * @example
     * appointment_date: undefined
     */

    appointment_date: string;

    /**
     * Represents appointment time.
     * @type {string | null}
     * @example
     * appointment_time: undefined
     */

    appointment_time: string | null;

    /**
     * Represents first name.
     * @type {string}
     * @example
     * first_name: undefined
     */

    first_name: string;

    /**
     * Represents last name.
     * @type {string}
     * @example
     * last_name: undefined
     */

    last_name: string;

    /**
     * Represents doctor first name.
     * @type {string}
     * @example
     * doctor_first_name: undefined
     */

    doctor_first_name: string;

    /**
     * Represents doctor last name.
     * @type {string}
     * @example
     * doctor_last_name: undefined
     */

    doctor_last_name: string;
};

/**
 * Defines the schedule type.
 * @example
 * const value: Schedule = undefined as Schedule;
 */

type Schedule = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents scheduled date.
     * @type {string}
     * @example
     * scheduled_date: undefined
     */

    scheduled_date: string;

    /**
     * Represents time in.
     * @type {string}
     * @example
     * time_in: undefined
     */

    time_in: string;

    /**
     * Represents time out.
     * @type {string}
     * @example
     * time_out: undefined
     */

    time_out: string;

    /**
     * Represents first name.
     * @type {string}
     * @example
     * first_name: undefined
     */

    first_name: string;

    /**
     * Represents last name.
     * @type {string}
     * @example
     * last_name: undefined
     */

    last_name: string;
};

/**
 * Performs the facility Id operation.
 * @returns () => string, the result of the operation.
 * @example
 * facilityId()
 */

const facilityId = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/** Renders the root/administrator daily operations dashboard. @example <AdminDashboardHome /> */
export default function AdminDashboardHome() {
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session}
     * @example
     * const current = value;
     */

    const current = session()!;

    /**
     * Stores [active Facility, set Active Facility] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [activeFacility, setActiveFacility] = value;
     */

    const [activeFacility, setActiveFacility] = useState(facilityId());

    /**
     * Stores [overview, set Overview] for the current UI state or rendering flow.
     * @type {[OverviewData | null, import("react").Dispatch<import("react").SetStateAction<OverviewData | null>>]}
     * @example
     * const [overview, setOverview] = value;
     */

    const [overview, setOverview] = useState<OverviewData | null>(null);

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        /**
         * Performs the sync operation.
         * @returns () => void, the result of the operation.
         * @example
         * sync()
         */

        const sync = () => setActiveFacility(facilityId());
        window.addEventListener('medqueue-facility-change', sync);
        return () => window.removeEventListener('medqueue-facility-change', sync);
    }, []);
    useEffect(() => {
        setOverview(null);
        if (!activeFacility) {
            setLoading(false);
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
         * Performs the refresh operation.
         * @returns () => Promise<void>, the result of the operation.
         * @example
         * refresh()
         */

        const refresh = () => {
            setLoading(true);
            setError('');
            return request<{
                /**
                 * Represents data.
                 * @type {OverviewData}
                 * @example
                 * data: undefined
                 */
                data: OverviewData;
            }>(`/dashboard/admin/overview?facilityId=${activeFacility}`, {
                token: current.token,
                signal: controller.signal,
            })
                .then((response) => {
                    if (!controller.signal.aborted) setOverview(response.data);
                })
                .catch((error: Error) => {
                    if (!controller.signal.aborted && error.name !== 'AbortError') {
                        setOverview(null);
                        setError(error.message);
                    }
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        };
        void refresh();

        /**
         * Stores interval for the current UI state or rendering flow.
         * @type {number}
         * @example
         * const interval = value;
         */

        const interval = window.setInterval(() => void refresh(), 60_000);
        return () => {
            window.clearInterval(interval);
            controller.abort();
        };
    }, [activeFacility, current.token, refreshKey]);

    /**
     * Stores stats for the current UI state or rendering flow.
     * @type {{ appointments: number; male: number; female: number; children: number; adults: number; } | undefined}
     * @example
     * const stats = value;
     */

    const stats = overview?.stats[0];
    return (
        <>
            <section className="portal-page-header">
                <div className="portal-page-header-content grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            Facility Command Center
                        </p>
                        <h1 className="mt-2 text-balance text-3xl font-extrabold text-slate-900 sm:text-4xl">
                            Daily Operations
                        </h1>
                        <p className="mt-3 max-w-2xl text-pretty text-sm leading-6 text-slate-600">
                            Keep today’s patient flow visible, from the next appointment to the next available doctor
                            session.
                        </p>
                    </div>
                    <div className="flex items-end gap-4 border-t border-teal-900/10 pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                        <div>
                            <p className="font-mono text-[11px] uppercase text-slate-500">Appointments today</p>
                            <p className="mt-1 tabular-nums text-4xl font-extrabold text-teal-800">
                                {stats?.appointments ?? '—'}
                            </p>
                        </div>
                        <span className="mb-1 inline-flex items-center gap-2 rounded bg-mint px-3 py-2 text-xs font-bold text-teal-900">
                            <span
                                className="size-2 rounded-full bg-emerald-500"
                                data-facility-active-indicator
                                aria-hidden="true"
                            />
                            Current facility view
                        </span>
                    </div>
                </div>
                <div className="flex flex-wrap gap-3 border-t border-teal-900/10 bg-teal-50/70 px-6 py-3 sm:px-8">
                    <NavLink
                        to="/appointments"
                        className="rounded border border-teal-700 bg-teal-700 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:border-teal-800 hover:bg-teal-800"
                    >
                        Manage appointments
                    </NavLink>
                    <NavLink
                        to="/schedules"
                        className="rounded border border-slate-700 bg-slate-700 px-3 py-2 text-xs font-bold text-white transition hover:border-slate-800 hover:bg-slate-800"
                    >
                        Review doctor schedules
                    </NavLink>
                </div>
            </section>
            <CareTasks stats={stats} />
            <DashboardMetrics stats={stats} />
            {error && (
                <Notice tone="danger">
                    {error}{' '}
                    <button type="button" className="underline" onClick={() => setRefreshKey((value) => value + 1)}>
                        Try again
                    </button>
                </Notice>
            )}
            <section className={`${dashboardGridClass} mt-7 grid min-h-0 gap-6 xl:grid-cols-2`}>
                <DashboardPanel
                    title="Today’s Appointments"
                    detail="The next five appointments nearest to the current time."
                    headerAction={
                        loading ? (
                            <span
                                className="flex h-5 w-5 shrink-0"
                                role="status"
                                aria-label="Loading Today’s Appointments"
                            >
                                <span
                                    className="h-5 w-5 animate-spin rounded-full border-2 border-teal-100 border-t-clinical motion-reduce:animate-none"
                                    aria-hidden="true"
                                />
                            </span>
                        ) : undefined
                    }
                >
                    {overview?.recent.slice(0, 5).map((item) => (
                        <Link
                            key={item.id}
                            to={`/appointments/${item.id}`}
                            className="flex items-center justify-between gap-4 p-4 text-sm transition-colors hover:bg-teal-50/60 focus-visible:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-bold text-slate-900">
                                    {item.first_name} {item.last_name}
                                </p>
                                <p className="mt-1 truncate text-slate-500">
                                    Dr. {item.doctor_first_name} {item.doctor_last_name}
                                </p>
                            </div>
                            <div className="shrink-0 text-right text-xs text-slate-600">
                                <p>{formatDisplayDate(item.appointment_date)}</p>
                                <p className="mt-1 font-mono tabular-nums text-teal-800">
                                    {formatDisplayTime(item.appointment_time)}
                                </p>
                            </div>
                        </Link>
                    ))}
                    {!loading && !overview?.recent.length && (
                        <p className="p-5 text-sm text-slate-500">No appointments are scheduled for today.</p>
                    )}
                </DashboardPanel>
                <DashboardPanel title="Upcoming Schedules" detail="The next scheduled sessions at this facility.">
                    {overview?.schedules.map((item) => (
                        <div
                            key={item.id}
                            className="flex items-center justify-between gap-4 p-4 text-sm transition-colors hover:bg-teal-50/50"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-bold text-slate-900">
                                    Dr. {item.first_name} {item.last_name}
                                </p>
                                <p className="mt-1 text-slate-500">{formatDisplayDate(item.scheduled_date)}</p>
                            </div>
                            <p className="shrink-0 font-mono text-xs tabular-nums text-teal-800">
                                {formatDisplayTime(item.time_in)} – {formatDisplayTime(item.time_out)}
                            </p>
                        </div>
                    ))}
                    {!loading && !overview?.schedules.length && (
                        <p className="p-5 text-sm text-slate-500">No upcoming doctor schedules are available.</p>
                    )}
                </DashboardPanel>
            </section>
        </>
    );
}
