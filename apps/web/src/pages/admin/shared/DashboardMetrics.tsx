import type { DashboardOverview } from './DashboardData';

/**
 * Defines the dashboard Stats type.
 * @example
 * const value: DashboardStats = undefined as DashboardStats;
 */

type DashboardStats = DashboardOverview['stats'][number];

/** Displays today's appointment and patient metrics for the already-authorized facility overview. @example <DashboardMetrics stats={data?.stats[0]} /> */
export default function DashboardMetrics({
    stats,
}: {
    /**
     * Represents stats.
     * @type {{ appointments: number; male: number; female: number; children: number; adults: number; } | undefined}
     * @example
     * stats: undefined
     */
    stats?: DashboardStats;
}) {
    /**
     * Stores metrics for the current UI state or rendering flow.
     * @type {({ label: string; value: number | undefined; detail: string; accent: boolean; } | { label: string; value: number | undefined; detail: string; accent?: undefined; })[]}
     * @example
     * const metrics = value;
     */

    const metrics = [
        {
            label: 'Today’s Appointments',
            value: stats?.appointments,
            detail: 'Scheduled at this facility',
            accent: true,
        },
        { label: 'Male Patients', value: stats?.male, detail: 'In today’s queue' },
        { label: 'Female Patients', value: stats?.female, detail: 'In today’s queue' },
        { label: 'Adults', value: stats?.adults, detail: 'In today’s queue' },
    ];

    return (
        <section
            aria-label="Today’s appointment metrics"
            className="dashboard-metrics mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
            {metrics.map(({ label, value, detail, accent }) => (
                <article
                    key={label}
                    className={`relative flex min-h-36 flex-col justify-between overflow-hidden rounded-lg border p-5 shadow-sm ${
                        accent
                            ? 'dashboard-metric--appointments border-teal-800 bg-teal-800 text-white'
                            : 'dashboard-metric--standard border-slate-200 bg-white text-slate-900'
                    }`}
                >
                    <p
                        className={`text-balance text-xs font-bold uppercase ${accent ? 'text-teal-100' : 'text-teal-700'}`}
                    >
                        {label}
                    </p>
                    <p className="tabular-nums text-3xl font-extrabold">{value ?? '—'}</p>
                    <p className={`text-pretty text-xs ${accent ? 'text-teal-100' : 'text-slate-500'}`}>{detail}</p>
                </article>
            ))}
        </section>
    );
}
