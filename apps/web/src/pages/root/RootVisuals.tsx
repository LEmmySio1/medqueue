import { useEffect, useState } from 'react';
import { IconAdjustments, IconBuilding, IconMoonStars, IconWorld } from '@tabler/icons-react';
import { request, session } from '../../api.ts';
import { Notice } from '../../shared/components/Notice.tsx';
import { type PortalVisuals, usePortalVisuals } from '../../shared/components/usePortalVisuals.ts';

const visualControls = [
    {
        key: 'showAdminPageHeaders',
        title: 'Show administrator page headers',
        description: 'Keep title bands visible across facility operations. Dashboard and Search always remain visible.',
        scope: 'Administrator portal',
        Icon: IconBuilding,
    },
    {
        key: 'showRootPageHeaders',
        title: 'Show root page headers',
        description:
            'Keep title bands visible across network-wide administration. Dashboard and Search always remain visible.',
        scope: 'Root portal',
        Icon: IconWorld,
    },
    {
        key: 'themeSwitchingEnabled',
        title: 'Enable theme switching',
        description: 'Make light and dark theme controls available in the top bar and Account Settings.',
        scope: 'Administrator and root portals',
        Icon: IconMoonStars,
    },
] as const satisfies ReadonlyArray<{
    key: keyof PortalVisuals;
    title: string;
    description: string;
    scope: string;
    Icon: typeof IconAdjustments;
}>;

/** Lets root users control shared administrator and root portal presentation. */
export default function RootVisuals() {
    const current = session()!;
    const { visuals, setVisuals } = usePortalVisuals();
    const [draft, setDraft] = useState<PortalVisuals>(visuals);
    const [persistent, setPersistent] = useState(false);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        setDraft(visuals);
    }, [visuals]);
    useEffect(() => {
        void request<{ data: { persistent: boolean } }>('/portal/visuals', { token: current.token })
            .then(({ data }) => setPersistent(data.persistent))
            .catch(() => setPersistent(false));
    }, [current.token]);

    const save = async () => {
        setSaving(true);
        setNotice('');
        try {
            await request('/root/visuals', { token: current.token, method: 'PUT', body: draft });
            setVisuals(draft);
            setNotice('Visual settings saved for administrator and root portals.');
        } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Unable to save visual settings.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <section aria-labelledby="visuals-heading" className="space-y-6">
            <header className="portal-page-header">
                <div className="portal-page-header-content">
                    <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Portal controls</p>
                    <h1 id="visuals-heading" className="mt-1 text-balance text-3xl font-extrabold">
                        Visuals
                    </h1>
                    <p className="mt-2 text-pretty text-sm text-slate-600">
                        Set shared presentation controls for administrator and root portal sessions.
                    </p>
                </div>
            </header>
            {!persistent && (
                <Notice tone="warning">
                    Configure <code>PORTAL_VISUALS_PATH</code> before saving these deployment-wide settings.
                </Notice>
            )}
            {notice && (
                <Notice tone={notice.startsWith('Visual settings saved') ? 'success' : 'danger'}>{notice}</Notice>
            )}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-100 text-teal-800">
                            <IconAdjustments aria-hidden="true" className="size-5" />
                        </span>
                        <div>
                            <h2 className="text-balance text-base font-extrabold text-slate-900">
                                Operational portal appearance
                            </h2>
                            <p className="mt-1 text-pretty text-sm text-slate-600">
                                Changes apply to all active administrator and root sessions after saving.
                            </p>
                        </div>
                    </div>
                    <span
                        className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-bold ${
                            persistent ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                        }`}
                    >
                        {persistent ? 'Persistent storage ready' : 'Storage configuration required'}
                    </span>
                </div>
                <div className="divide-y divide-slate-200 px-5 sm:px-6">
                    {visualControls.map(({ key, title, description, scope, Icon }) => {
                        const enabled = draft[key];
                        return (
                            <label key={key} className="flex cursor-pointer items-start gap-4 py-5">
                                <span
                                    className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                                        enabled ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    <Icon aria-hidden="true" className="size-5" />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-extrabold text-slate-900">{title}</span>
                                    <span className="mt-1 block text-pretty text-sm leading-6 text-slate-600">
                                        {description}
                                    </span>
                                    <span className="mt-2 inline-flex rounded bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                                        {scope}
                                    </span>
                                </span>
                                <span className="mt-1 shrink-0">
                                    <input
                                        type="checkbox"
                                        className="peer sr-only"
                                        checked={draft[key]}
                                        onChange={(event) =>
                                            setDraft((currentDraft) => ({
                                                ...currentDraft,
                                                [key]: event.target.checked,
                                            }))
                                        }
                                    />
                                    <span
                                        aria-hidden="true"
                                        className={`flex h-7 w-12 items-center rounded-full p-1 shadow-inner transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-teal-800/20 ${
                                            enabled ? 'bg-teal-700' : 'bg-slate-300'
                                        }`}
                                    >
                                        <span
                                            className={`size-5 rounded-full bg-white shadow-sm transition-transform ${
                                                enabled ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                        />
                                    </span>
                                </span>
                            </label>
                        );
                    })}
                </div>
                <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <p className="text-pretty text-sm text-slate-600">
                        {persistent
                            ? 'Save when you are ready to apply the revised portal presentation.'
                            : 'Set PORTAL_VISUALS_PATH to enable deployment-wide saves.'}
                    </p>
                    <button
                        type="button"
                        onClick={() => void save()}
                        disabled={saving || !persistent}
                        className="min-h-10 shrink-0 rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                    >
                        {saving ? 'Saving…' : 'Save visual settings'}
                    </button>
                </div>
            </section>
        </section>
    );
}
