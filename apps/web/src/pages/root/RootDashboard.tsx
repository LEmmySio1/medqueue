import { useEffect, useState } from 'react';
import {
    IconBriefcase,
    IconBuildingHospital,
    IconCalendar,
    IconHeart,
    IconPlus,
    IconSparkles,
    IconStethoscope,
    IconUsers,
    type Icon as TablerIcon,
} from '@tabler/icons-react';
import { Bar, Line, Pie } from 'react-chartjs-2';
import {
    ArcElement,
    BarElement,
    CategoryScale,
    Chart as ChartJS,
    Legend,
    LinearScale,
    LineElement,
    LogarithmicScale,
    PointElement,
    Tooltip,
} from 'chart.js';
import { request, session } from '../../api';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider.tsx';

ChartJS.register(
    ArcElement,
    BarElement,
    CategoryScale,
    Legend,
    LineElement,
    LinearScale,
    LogarithmicScale,
    PointElement,
    Tooltip,
);

/**
 * Defines the overview type.
 * @example
 * const value: Overview = undefined as Overview;
 */

type Overview = {
    /**
     * Represents facilities.
     * @type {number}
     * @example
     * facilities: undefined
     */

    facilities: number;

    /**
     * Represents users.
     * @type {number}
     * @example
     * users: undefined
     */

    users: number;

    /**
     * Represents total Appointments.
     * @type {number}
     * @example
     * totalAppointments: undefined
     */

    totalAppointments: number;

    /**
     * Represents patients.
     * @type {number}
     * @example
     * patients: undefined
     */

    patients: number;

    /**
     * Represents doctors.
     * @type {number}
     * @example
     * doctors: undefined
     */

    doctors: number;

    /**
     * Represents nurses.
     * @type {number}
     * @example
     * nurses: undefined
     */

    nurses: number;

    /**
     * Represents staff.
     * @type {number}
     * @example
     * staff: undefined
     */

    staff: number;

    /**
     * Represents specializations.
     * @type {number}
     * @example
     * specializations: undefined
     */

    specializations: number;

    /**
     * Represents doctors By Specialization.
     * @type {{ id: number; name: string; count: number; }[]}
     * @example
     * doctorsBySpecialization: undefined
     */

    doctorsBySpecialization: Array<{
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
        /**
         * Represents count.
         * @type {number}
         * @example
         * count: undefined
         */
        count: number;
    }>;

    /**
     * Represents statuses.
     * @type {{ status: string; count: number; }[]}
     * @example
     * statuses: undefined
     */

    statuses: Array<{
        /**
         * Represents status.
         * @type {string}
         * @example
         * status: undefined
         */
        status: string;
        /**
         * Represents count.
         * @type {number}
         * @example
         * count: undefined
         */
        count: number;
    }>;

    /** Active, non-deleted user accounts grouped by registration month. */
    usersByMonth: Array<{
        month: string;
        count: number;
    }>;

    /**
     * Represents top Facilities By Appointment Trend.
     * @type {{ id: number; name: string; totalAppointments: number; months: Array<{ month: string; appointments: number; }>; }[]}
     * @example
     * topFacilitiesByAppointmentTrend: undefined
     */

    topFacilitiesByAppointmentTrend: Array<{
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

        /**
         * Represents total Appointments.
         * @type {number}
         * @example
         * totalAppointments: undefined
         */

        totalAppointments: number;

        /**
         * Represents months.
         * @type {{ month: string; appointments: number; }[]}
         * @example
         * months: undefined
         */

        months: Array<{
            /**
             * Represents month.
             * @type {string}
             * @example
             * month: undefined
             */
            month: string;
            /**
             * Represents appointments.
             * @type {number}
             * @example
             * appointments: undefined
             */
            appointments: number;
        }>;
    }>;
};

/**
 * Stores status Colors for the current UI state or rendering flow.
 * @type {{ readonly completed: "#10b981"; readonly pending: "#f59e0b"; readonly cancelled: "#f43f5e"; }}
 * @example
 * const statusColors = value;
 */

const statusColors = {
    completed: '#10b981',
    pending: '#f59e0b',
    cancelled: '#f43f5e',
} as const;

/**
 * Stores facility Trend Colors for the current UI state or rendering flow.
 * @type {string[]}
 * @example
 * const facilityTrendColors = value;
 */

const facilityTrendColors = ['#0f766e', '#0284c7', '#7c3aed', '#ea580c', '#be123c'];

/**
 * Stores month Formatter for the current UI state or rendering flow.
 * @type {Intl.DateTimeFormat}
 * @example
 * const monthFormatter = value;
 */

const monthFormatter = new Intl.DateTimeFormat('en-PH', { month: 'short', year: '2-digit' });

/**
 * Defines the metric Tone type.
 * @example
 * const value: MetricTone = undefined as MetricTone;
 */

type MetricTone = 'teal' | 'sky' | 'violet' | 'rose' | 'emerald' | 'cyan' | 'amber' | 'indigo';

/**
 * Defines the metric Icon Name type.
 * @example
 * const value: MetricIconName = undefined as MetricIconName;
 */

type MetricIconName = 'calendar' | 'building' | 'users' | 'heart' | 'stethoscope' | 'plus' | 'briefcase' | 'sparkle';

/**
 * Defines the metric Card type.
 * @example
 * const value: MetricCard = undefined as MetricCard;
 */

type MetricCard = {
    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */

    label: string;

    /**
     * Represents detail.
     * @type {string}
     * @example
     * detail: undefined
     */

    detail: string;

    /**
     * Represents value.
     * @type {number | undefined}
     * @example
     * value: undefined
     */

    value: number | undefined;

    /**
     * Represents tone.
     * @type {MetricTone}
     * @example
     * tone: undefined
     */

    tone: MetricTone;

    /**
     * Represents icon.
     * @type {MetricIconName}
     * @example
     * icon: undefined
     */

    icon: MetricIconName;
};

/**
 * Stores metric Tone Classes for the current UI state or rendering flow.
 * @type {Record<MetricTone, { accent: string; icon: string; }>}
 * @example
 * const metricToneClasses = value;
 */

const metricToneClasses: Record<
    MetricTone,
    {
        /**
         * Represents accent.
         * @type {string}
         * @example
         * accent: undefined
         */
        accent: string;
        /**
         * Represents icon.
         * @type {string}
         * @example
         * icon: undefined
         */
        icon: string;
    }
> = {
    teal: { accent: 'bg-teal-500', icon: 'bg-teal-50 text-teal-700' },
    sky: { accent: 'bg-sky-500', icon: 'bg-sky-50 text-sky-700' },
    violet: { accent: 'bg-violet-500', icon: 'bg-violet-50 text-violet-700' },
    rose: { accent: 'bg-rose-500', icon: 'bg-rose-50 text-rose-700' },
    emerald: { accent: 'bg-emerald-500', icon: 'bg-emerald-50 text-emerald-700' },
    cyan: { accent: 'bg-cyan-500', icon: 'bg-cyan-50 text-cyan-700' },
    amber: { accent: 'bg-amber-500', icon: 'bg-amber-50 text-amber-700' },
    indigo: { accent: 'bg-indigo-500', icon: 'bg-indigo-50 text-indigo-700' },
};

const metricIcons: Record<MetricIconName, TablerIcon> = {
    calendar: IconCalendar,
    building: IconBuildingHospital,
    users: IconUsers,
    heart: IconHeart,
    stethoscope: IconStethoscope,
    plus: IconPlus,
    briefcase: IconBriefcase,
    sparkle: IconSparkles,
};

/**
 * Renders the metric Icon interface.
 * @param { name, className } - { name: MetricIconName; className: string; }, used as input for { name, class Name }.
 * @returns ({ name, className }: { name: MetricIconName; className: string; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <MetricIcon />
 */

function MetricIcon({
    name,
    className,
}: {
    /**
     * Represents name.
     * @type {MetricIconName}
     * @example
     * name: undefined
     */
    name: MetricIconName;
    /**
     * Represents class Name.
     * @type {string}
     * @example
     * className: undefined
     */
    className: string;
}) {
    const Icon = metricIcons[name];
    return (
        <span
            aria-hidden="true"
            className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${className}`}
        >
            <Icon className="size-5" stroke={1.7} />
        </span>
    );
}

/** Shows database-wide operational totals and appointment distribution for root users. @example <RootDashboard /> */
export default function RootDashboard() {
    /**
     * Stores [overview, set Overview] for the current UI state or rendering flow.
     * @type {[Overview | null, import("react").Dispatch<import("react").SetStateAction<Overview | null>>]}
     * @example
     * const [overview, setOverview] = value;
     */

    const [overview, setOverview] = useState<Overview | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));
    const [isDarkTheme, setIsDarkTheme] = useState(() => document.documentElement.dataset.theme === 'dark');

    useEffect(() => {
        const syncTheme = (event: Event) => setIsDarkTheme((event as CustomEvent<string>).detail === 'dark');
        document.addEventListener('medqueue-theme-change', syncTheme);
        return () => document.removeEventListener('medqueue-theme-change', syncTheme);
    }, []);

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
             * @type {Overview}
             * @example
             * data: undefined
             */
            data: Overview;
        }>('/root/overview', { token: session()!.token, signal: controller.signal })
            .then((result) => setOverview(result.data))
            .catch(() => setOverview(null));
        return () => controller.abort();
    }, [refreshKey]);
    /**
     * Stores cards for the current UI state or rendering flow.
     * @type {MetricCard[]}
     * @example
     * const cards = value;
     */

    const cards: MetricCard[] = [
        {
            label: 'Total Appointments',
            detail: 'Network-wide, all time',
            value: overview?.totalAppointments,
            tone: 'teal',
            icon: 'calendar',
        },
        {
            label: 'Facilities',
            detail: 'Connected care sites',
            value: overview?.facilities,
            tone: 'sky',
            icon: 'building',
        },
        {
            label: 'User Accounts',
            detail: 'Active portal identities',
            value: overview?.users,
            tone: 'violet',
            icon: 'users',
        },
        { label: 'Patients', detail: 'Registered for care', value: overview?.patients, tone: 'rose', icon: 'heart' },
        {
            label: 'Active Doctors',
            detail: 'Available clinical staff',
            value: overview?.doctors,
            tone: 'emerald',
            icon: 'stethoscope',
        },
        { label: 'Nurses', detail: 'Active care support', value: overview?.nurses, tone: 'cyan', icon: 'plus' },
        { label: 'Staff', detail: 'Operations team members', value: overview?.staff, tone: 'amber', icon: 'briefcase' },
        {
            label: 'Specializations',
            detail: 'Available care disciplines',
            value: overview?.specializations,
            tone: 'indigo',
            icon: 'sparkle',
        },
    ];

    /**
     * Stores appointment Statuses for the current UI state or rendering flow.
     * @type {{ status: "completed" | "pending" | "cancelled"; label: string; count: number; color: "#10b981" | "#f59e0b" | "#f43f5e"; }[]}
     * @example
     * const appointmentStatuses = value;
     */

    const appointmentStatuses = (['completed', 'pending', 'cancelled'] as const).map((status) => ({
        status,
        label: status === 'cancelled' ? 'Canceled' : status.replace(/^./, (character) => character.toUpperCase()),
        count: overview?.statuses.find((item) => item.status === status)?.count ?? 0,
        color: statusColors[status],
    }));

    /**
     * Stores specializations for the current UI state or rendering flow.
     * @type {{ id: number; name: string; count: number; }[]}
     * @example
     * const specializations = value;
     */

    const specializations = overview?.doctorsBySpecialization ?? [];

    /**
     * Stores max Doctors for the current UI state or rendering flow.
     * @type {number}
     * @example
     * const maxDoctors = value;
     */

    /**
     * Stores facility Appointment Trend for the current UI state or rendering flow.
     * @type {{ id: number; name: string; totalAppointments: number; months: Array<{ month: string; appointments: number; }>; }[]}
     * @example
     * const facilityAppointmentTrend = value;
     */

    const facilityAppointmentTrend = overview?.topFacilitiesByAppointmentTrend ?? [];

    /**
     * Stores trend Months for the current UI state or rendering flow.
     * @type {{ month: string; appointments: number; }[]}
     * @example
     * const trendMonths = value;
     */

    const trendMonths = facilityAppointmentTrend[0]?.months ?? [];

    /**
     * Stores appointment Chart Data for the current UI state or rendering flow.
     * @type {{ labels: string[]; datasets: { label: string; data: number[]; backgroundColor: ("#10b981" | "#f59e0b" | "#f43f5e")[]; borderRadius: number; borderSkipped: boolean; }[]; }}
     * @example
     * const appointmentChartData = value;
     */

    const appointmentChartData = {
        labels: appointmentStatuses.map((item) => item.label),
        datasets: [
            {
                label: 'Appointments',
                data: appointmentStatuses.map((item) => item.count),
                backgroundColor: appointmentStatuses.map((item) => item.color),
                borderColor: isDarkTheme ? '#173e42' : '#ffffff',
                borderWidth: 2,
            },
        ],
    };

    const usersByMonth = overview?.usersByMonth ?? [];
    const userChartData = {
        labels: usersByMonth.map((item) => monthFormatter.format(new Date(`${item.month}T00:00:00`))),
        datasets: [
            {
                label: 'User accounts',
                data: usersByMonth.map((item) => item.count),
                backgroundColor: '#0f766e',
                borderColor: '#115e59',
                borderRadius: 3,
                borderSkipped: false,
            },
        ],
    };

    /**
     * Stores facility Trend Chart Data for the current UI state or rendering flow.
     * @type {{ labels: string[]; datasets: { label: string; data: number[]; borderColor: string; backgroundColor: string; borderWidth: number; pointRadius: number; pointHoverRadius: number; tension: number; }[]; }}
     * @example
     * const facilityTrendChartData = value;
     */

    const facilityTrendChartData = {
        labels: trendMonths.map((item) => monthFormatter.format(new Date(`${item.month}T00:00:00`))),
        datasets: facilityAppointmentTrend.map((facility, index) => ({
            label: facility.name,
            data: trendMonths.map(
                (month) => facility.months.find((item) => item.month === month.month)?.appointments ?? 0,
            ),
            borderColor: facilityTrendColors[index],
            backgroundColor: facilityTrendColors[index],
            borderWidth: 2,
            pointRadius: 3,
            pointHoverRadius: 4,
            tension: 0.25,
        })),
    };
    const chartText = isDarkTheme ? '#bed2d3' : '#475569';
    const chartMutedText = isDarkTheme ? '#93adaf' : '#64748b';
    const chartGrid = isDarkTheme ? '#3b5a61' : '#e2e8f0';
    return (
        <>
            <section className="portal-page-header portal-page-header--persistent">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Network Command Center</p>
                    <h1 className="mt-1 text-3xl font-extrabold">System Overview</h1>
                    <p className="mt-2 text-sm text-slate-500">
                        A database-wide view of care-network activity. No facility context is applied.
                    </p>
                </div>
            </section>
            <div className="grid items-stretch gap-6 xl:grid-cols-[1.6fr_1fr]">
                <div className="min-w-0 space-y-6">
                    <div className="grid auto-rows-fr gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                        {cards.map(({ label, detail, value, tone, icon }) => (
                            <article
                                key={label}
                                className="root-dashboard-metric group relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                            >
                                <div
                                    className={`root-dashboard-metric__accent absolute inset-y-0 left-0 w-1 ${metricToneClasses[tone].accent}`}
                                />
                                <div className="flex min-h-10 items-center justify-between gap-3 pl-1">
                                    <p className="min-w-0 text-xs font-semibold uppercase leading-tight text-slate-500">
                                        {label}
                                    </p>
                                    <MetricIcon
                                        name={icon}
                                        className={`root-dashboard-metric__icon ${metricToneClasses[tone].icon}`}
                                    />
                                </div>
                                <p className="mt-3 pl-1 text-3xl font-extrabold tabular-nums text-slate-900">
                                    {value ?? '—'}
                                </p>
                                <p className="mt-auto pl-1 pt-3 text-pretty text-xs text-slate-500">{detail}</p>
                            </article>
                        ))}
                    </div>
                    <div className="grid gap-6 lg:grid-cols-2">
                        <section className="self-start rounded border border-slate-200 bg-white p-5 shadow-sm">
                            <div>
                                <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                    Current Month
                                </p>
                                <h2 className="mt-1 text-lg font-extrabold">Appointments by Status</h2>
                            </div>
                            <div className="mt-6 h-64">
                                <Pie
                                    aria-label="Current-month completed, pending, and canceled appointments"
                                    data={appointmentChartData}
                                    options={{
                                        maintainAspectRatio: false,
                                        plugins: {
                                            legend: {
                                                labels: {
                                                    boxHeight: 9,
                                                    boxWidth: 9,
                                                    color: chartText,
                                                    font: { size: 11 },
                                                },
                                                position: 'bottom',
                                            },
                                        },
                                    }}
                                    role="img"
                                />
                            </div>
                        </section>
                        <section className="self-start rounded border border-slate-200 bg-white p-5 shadow-sm">
                            <div>
                                <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                    Current year · latest 3 months
                                </p>
                                <h2 className="mt-1 text-lg font-extrabold">User Accounts by Month</h2>
                            </div>
                            <div className="mt-6 h-64">
                                <Bar
                                    aria-label="Active user accounts registered in the current month and two preceding months"
                                    data={userChartData}
                                    options={{
                                        maintainAspectRatio: false,
                                        plugins: { legend: { display: false } },
                                        scales: {
                                            x: {
                                                grid: { display: false },
                                                ticks: { color: chartText, font: { size: 12, weight: 600 } },
                                            },
                                            y: {
                                                beginAtZero: true,
                                                grid: { color: chartGrid },
                                                ticks: { precision: 0, color: chartMutedText },
                                            },
                                        },
                                    }}
                                    role="img"
                                />
                            </div>
                        </section>
                    </div>
                    <section className="flex h-80 min-h-0 flex-col overflow-hidden rounded border border-slate-200 bg-white p-5 shadow-sm">
                        <div>
                            <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                                Tops Facilities
                            </p>
                            <h2 className="mt-1 text-lg font-extrabold">Top Facilities by Appointments</h2>
                            <p className="mt-1 text-sm text-slate-500">
                                The five busiest facilities across the last seven months.
                            </p>
                        </div>
                        {facilityAppointmentTrend.length ? (
                            <div className="mt-4 min-h-0 flex-1">
                                <Line
                                    aria-label="Seven-month appointment volume for the five busiest facilities on a logarithmic scale"
                                    data={facilityTrendChartData}
                                    options={{
                                        maintainAspectRatio: false,
                                        plugins: {
                                            legend: {
                                                labels: {
                                                    boxHeight: 8,
                                                    boxWidth: 8,
                                                    color: chartText,
                                                    font: { size: 11 },
                                                },
                                                position: 'bottom',
                                            },
                                        },
                                        scales: {
                                            x: {
                                                grid: { display: false },
                                                ticks: { color: chartMutedText, font: { size: 11 } },
                                            },
                                            y: {
                                                grid: { color: chartGrid },
                                                ticks: { color: chartMutedText },
                                                type: 'logarithmic',
                                            },
                                        },
                                    }}
                                    role="img"
                                />
                            </div>
                        ) : (
                            <p className="mt-6 text-sm text-slate-500" role="status">
                                {overview
                                    ? 'No facility appointment history is available.'
                                    : 'Facility appointment history is unavailable.'}
                            </p>
                        )}
                    </section>
                </div>
                <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:[contain:size]">
                    <div className="border-b border-slate-200 bg-teal-50/70 p-5">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="text-xs font-semibold uppercase text-teal-700">Active doctors</p>
                                <h2 className="mt-1 text-balance text-xl font-extrabold text-slate-900">
                                    Specializations
                                </h2>
                                <p className="mt-2 text-pretty text-sm text-slate-600">
                                    Active clinical coverage across the care network.
                                </p>
                            </div>
                            <div className="shrink-0 rounded-lg border border-teal-200 bg-white px-3 py-2 text-right shadow-sm">
                                <p className="text-xs font-semibold text-slate-500">Total</p>
                                <p className="mt-1 text-xl font-extrabold tabular-nums text-teal-800">
                                    {overview?.doctors ?? '—'}
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-4">
                        {specializations.map((item) => (
                            <div key={item.id} className="rounded-lg px-2 py-3 hover:bg-teal-50/60">
                                <div className="flex items-center justify-between gap-3 text-sm">
                                    <span className="min-w-0 break-words font-semibold text-slate-800">
                                        {item.name}
                                    </span>
                                    <strong className="shrink-0 rounded bg-teal-50 px-2 py-0.5 text-xs tabular-nums text-teal-800">
                                        {item.count}
                                    </strong>
                                </div>
                                <div
                                    aria-hidden="true"
                                    className="root-specialization-bar-track mt-2 h-2 overflow-hidden rounded-full bg-teal-100"
                                >
                                    <div className="root-specialization-bar-fill h-full rounded-full bg-teal-600 motion-reduce:animate-none" />
                                </div>
                            </div>
                        ))}
                        <p className="px-2 py-3 text-sm text-slate-500" role="status">
                            {!overview
                                ? 'Specialization data is unavailable.'
                                : specializations.length === 0
                                  ? 'No specializations found.'
                                  : ''}
                        </p>
                    </div>
                </section>
            </div>
        </>
    );
}
