import { useEffect, useState } from 'react';
import { IconVersions } from '@tabler/icons-react';
import { loadDeploymentStatus, session } from '../../api.ts';
import { pollSystemStatus } from './systemStatusPolling.ts';

type Deployment = Awaited<ReturnType<typeof loadDeploymentStatus>>['data'];

const stateLabels = {
    'up-to-date': { label: 'Up to date', tone: 'text-emerald-700' },
    deploying: { label: 'Deploying', tone: 'text-sky-700' },
    pending: { label: 'Update pending', tone: 'text-amber-700' },
    failed: { label: 'Deployment failed', tone: 'text-red-700' },
    unavailable: { label: 'Status unavailable', tone: 'text-slate-600' },
};

/** Shows the deployed revision and the checker state. @example <RootDeploymentStatusCard /> */
export default function RootDeploymentStatusCard() {
    const [deployment, setDeployment] = useState<Deployment | null>(null);

    useEffect(
        () =>
            pollSystemStatus(
                (signal) => loadDeploymentStatus(session()?.token, signal),
                setDeployment,
                () => {
                    setDeployment((last) => ({
                        currentVersion: last?.currentVersion ?? null,
                        currentReleaseVersion: last?.currentReleaseVersion ?? null,
                        targetVersion: null,
                        state: 'unavailable',
                    }));
                },
            ),
        [],
    );

    const state = deployment && stateLabels[deployment.state];

    return (
        <article
            aria-labelledby="app-version-heading"
            className="overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm"
        >
            <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
                <span className="portal-accent-icon grid size-9 shrink-0 place-items-center rounded-sm bg-teal-50 text-teal-700">
                    <IconVersions aria-hidden="true" className="size-5" stroke={1.8} />
                </span>
                <h2 id="app-version-heading" className="text-base font-bold text-slate-950">
                    App version
                </h2>
            </div>
            <dl className="grid gap-px bg-[var(--portal-border)] @lg:grid-cols-2">
                <div className="min-w-0 bg-[var(--portal-surface-raised)] px-5 py-4">
                    <dt className="text-xs font-medium text-slate-600">Current version</dt>
                    <dd className="mt-1 font-mono text-lg font-bold break-words text-slate-950">
                        {deployment ? (deployment.currentReleaseVersion ?? 'Unavailable') : 'Loading…'}
                        {deployment?.currentVersion && (
                            <span className="mt-1 block text-sm font-normal text-slate-600">
                                Commit {deployment.currentVersion}
                            </span>
                        )}
                    </dd>
                </div>
                <div className="min-w-0 bg-[var(--portal-surface-raised)] px-5 py-4">
                    <dt className="text-xs font-medium text-slate-600">Deployment status</dt>
                    <dd role="status" className="mt-1">
                        <span
                            className={`inline-flex items-center gap-2 text-sm font-semibold ${state?.tone ?? 'text-slate-600'}`}
                        >
                            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
                            {state?.label ?? 'Checking…'}
                        </span>
                        {(deployment?.targetReleaseVersion || deployment?.targetVersion) && (
                            <span className="mt-1 block text-sm break-words text-slate-600">
                                {deployment.targetReleaseVersion ? 'Target version' : 'Target commit'}{' '}
                                <code className="font-semibold">
                                    {deployment.targetReleaseVersion ?? deployment.targetVersion}
                                </code>
                                {deployment.targetReleaseVersion && deployment.targetVersion && (
                                    <>
                                        {' '}
                                        · Commit <code>{deployment.targetVersion}</code>
                                    </>
                                )}
                            </span>
                        )}
                    </dd>
                </div>
            </dl>
        </article>
    );
}
