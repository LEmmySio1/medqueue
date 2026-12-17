import { useEffect, useState } from 'react';
import { IconActivity, IconCpu, IconDatabase, IconDeviceFloppy, IconUsers } from '@tabler/icons-react';
import { loadSystemStatus, session } from '../../api.ts';
import RootDeploymentStatusCard from './RootDeploymentStatusCard.tsx';
import { pollSystemStatus } from './systemStatusPolling.ts';

type SystemStatus = Awaited<ReturnType<typeof loadSystemStatus>>['data'];

const presenceRoles = [
    ['patient', 'Patients'],
    ['admin', 'Administrators'],
    ['doctor', 'Doctors'],
    ['nurse', 'Nurses'],
    ['staff', 'Staff'],
    ['root', 'Root users'],
];

const formatBytes = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return 'Unavailable';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** unitIndex).toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

/** Displays database-wide presence, resource usage, and deployment status. @example <RootSystemStatus /> */
export default function RootSystemStatus() {
    const [status, setStatus] = useState<SystemStatus | null>(null);
    const [hasError, setHasError] = useState(false);

    useEffect(
        () =>
            pollSystemStatus(
                (signal) => loadSystemStatus(session()?.token, signal),
                (data) => {
                    setStatus(data);
                    setHasError(false);
                },
                () => setHasError(true),
            ),
        [],
    );

    const isLoading = !status && !hasError;
    const metrics = [
        {
            label: 'Active users',
            value: status?.activeUsers.toLocaleString('en-PH'),
            detail: 'Recent presence across all roles',
            icon: IconUsers,
        },
        {
            label: 'Database size',
            value: status && formatBytes(status.databaseBytes),
            detail: 'PostgreSQL storage used',
            icon: IconDatabase,
        },
        {
            label: 'Disk usage',
            value: status && formatBytes(status.diskUsedBytes),
            detail: 'API and web application files',
            icon: IconDeviceFloppy,
        },
        {
            label: 'RAM usage',
            value: status && formatBytes(status.ramUsedBytes),
            detail: 'API process memory',
            icon: IconCpu,
        },
    ];

    return (
        <section aria-label="System Status" className="@container">
            <header className="portal-page-header">
                <div className="portal-page-header-content">
                    <h1 className="text-balance text-3xl font-extrabold">System Status</h1>
                    <p className="mt-2 text-pretty text-sm text-slate-600">
                        Monitor account activity, resource usage, and application deployments across the network.
                    </p>
                </div>
            </header>

            <div className="grid gap-5">
                {hasError && (
                    <p
                        role="alert"
                        className="rounded-sm border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                        {status
                            ? 'System metrics could not be refreshed. Showing the last available readings.'
                            : 'Account presence and resource usage are currently unavailable.'}
                    </p>
                )}
                {isLoading && (
                    <p role="status" className="sr-only">
                        Loading account presence and resource usage.
                    </p>
                )}

                <article
                    aria-labelledby="account-presence-heading"
                    className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm"
                >
                    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4">
                        <div className="flex items-center gap-3">
                            <span className="portal-accent-icon grid size-9 shrink-0 place-items-center rounded-sm bg-teal-50 text-teal-700">
                                <IconActivity aria-hidden="true" className="size-5" stroke={1.8} />
                            </span>
                            <h2
                                id="account-presence-heading"
                                className="text-balance text-base font-bold text-slate-950"
                            >
                                Active account presence
                            </h2>
                        </div>
                        {status && (
                            <p className="rounded-sm border border-slate-200 bg-[var(--portal-surface-raised)] px-2.5 py-1 text-xs font-medium tabular-nums text-slate-600">
                                Heartbeat in the last {status.presenceWindowMinutes} min
                            </p>
                        )}
                    </div>
                    <dl className="grid grid-cols-2 gap-px border-t border-slate-200 bg-[var(--portal-border)] @sm:grid-cols-3 @3xl:grid-cols-6">
                        {presenceRoles.map(([role, label]) => (
                            <div key={role} className="min-w-0 bg-[var(--portal-surface-raised)] px-4 py-3 @3xl:px-5">
                                <dt className="text-xs font-medium text-slate-600">{label}</dt>
                                <dd className="mt-1 flex min-h-7 items-center text-xl font-bold tabular-nums text-slate-950">
                                    {isLoading ? (
                                        <span
                                            aria-hidden="true"
                                            className="h-4 w-8 rounded-sm bg-[var(--portal-border)]"
                                        />
                                    ) : status ? (
                                        (status.byRole[role] ?? 0).toLocaleString('en-PH')
                                    ) : (
                                        <span className="text-xs font-medium text-slate-600">Unavailable</span>
                                    )}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </article>

                <dl aria-label="System metrics" className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-4">
                    {metrics.map(({ label, value, detail, icon: Icon }) => (
                        <div key={label} className="min-w-0 rounded-sm border border-slate-200 bg-white p-4 shadow-sm">
                            <dt className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
                                <span className="portal-accent-icon grid size-8 shrink-0 place-items-center rounded-sm bg-teal-50 text-teal-700">
                                    <Icon aria-hidden="true" className="size-4" stroke={1.8} />
                                </span>
                                {label}
                            </dt>
                            <dd className="mt-3">
                                <span className="flex min-h-7 items-center text-2xl font-bold tabular-nums text-slate-950">
                                    {isLoading ? (
                                        <span
                                            aria-hidden="true"
                                            className="h-5 w-20 rounded-sm bg-[var(--portal-border)]"
                                        />
                                    ) : value && value !== 'Unavailable' ? (
                                        value
                                    ) : (
                                        <span className="text-sm font-semibold text-slate-600">Unavailable</span>
                                    )}
                                </span>
                                <span className="mt-1 block text-pretty text-xs text-slate-600">{detail}</span>
                            </dd>
                        </div>
                    ))}
                </dl>

                <RootDeploymentStatusCard />
            </div>
        </section>
    );
}
