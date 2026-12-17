import { IconCircleCheckFilled, IconRefresh } from '@tabler/icons-react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { env } from '../config/env.ts';
import { activateUpdate, registerServiceWorker, type ServiceWorkerCallbacks } from './serviceWorker.ts';
type OfflineState = {
    online: boolean;
    apiOnline: boolean | null;
    update: ServiceWorkerRegistration | null;
    dismissUpdate: () => void;
};
const OfflineContext = createContext<OfflineState | null>(null);

const apiHealthUrl = `${env.apiUrl.replace(/\/$/, '')}/health`;
const publicPortalPaths = new Set([
    '/',
    '/about',
    '/agreement',
    '/contact',
    '/explore',
    '/find-care',
    '/login',
    '/our-network',
    '/privacy',
    '/register',
]);

async function isApiOnline() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    try {
        const response = await fetch(apiHealthUrl, { cache: 'no-store', signal: controller.signal });
        return response.ok;
    } catch {
        return false;
    } finally {
        window.clearTimeout(timeout);
    }
}

/** Shares browser connection and safe worker-update state. @example <OfflineProvider><Routes /></OfflineProvider> */
export function OfflineProvider({ children }: { children: React.ReactNode }) {
    const [online, setOnline] = useState(() => navigator.onLine);
    const [apiOnline, setApiOnline] = useState<boolean | null>(null);
    const [update, setUpdate] = useState<ServiceWorkerRegistration | null>(null);
    useEffect(() => {
        let active = true;
        const checkApi = async () => {
            const reachable = await isApiOnline();
            if (active) setApiOnline(reachable);
        };
        const onlineHandler = () => {
            setOnline(true);
            void checkApi();
        };
        const offlineHandler = () => {
            setOnline(false);
            setApiOnline(false);
        };
        window.addEventListener('online', onlineHandler);
        window.addEventListener('offline', offlineHandler);
        const callbacks: ServiceWorkerCallbacks = { onUpdateReady: setUpdate };
        registerServiceWorker(callbacks);
        if (navigator.onLine) void checkApi();
        return () => {
            active = false;
            window.removeEventListener('online', onlineHandler);
            window.removeEventListener('offline', offlineHandler);
        };
    }, []);
    const value = useMemo(
        () => ({ online, apiOnline, update, dismissUpdate: () => setUpdate(null) }),
        [online, apiOnline, update],
    );
    return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}
/** Renders shared non-blocking connectivity and update notices. @example <OfflineNotices /> */
export function OfflineNotices() {
    const state = useContext(OfflineContext);
    const location = useLocation();
    const [showApiOnline, setShowApiOnline] = useState(false);
    useEffect(() => {
        if (!state?.online || state.apiOnline !== true || state.update) {
            setShowApiOnline(false);
            return;
        }
        setShowApiOnline(true);
        const timer = window.setTimeout(() => setShowApiOnline(false), 5_000);
        return () => window.clearTimeout(timer);
    }, [state?.online, state?.apiOnline, state?.update]);
    if (!state || publicPortalPaths.has(location.pathname)) return null;
    return (
        <div
            className="fixed bottom-4 right-4 z-[300] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2"
            aria-live="polite"
        >
            {(!state.online || state.apiOnline === false) && (
                <div
                    role="status"
                    className="rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950 shadow-sm"
                >
                    {!state.online
                        ? 'You’re offline. Live information and changes are unavailable.'
                        : 'API unavailable. Live information may be out of date.'}
                </div>
            )}
            {showApiOnline && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 shadow-sm"
                >
                    <IconCircleCheckFilled aria-hidden="true" className="size-4 text-emerald-600" />
                    API online
                </div>
            )}
            {state.update && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-full border border-teal-200 bg-white p-1 pl-3 text-sm font-semibold text-slate-700 shadow-sm"
                >
                    <span>New version available</span>
                    <button
                        type="button"
                        onClick={() => activateUpdate(state.update!)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-clinical px-3 py-1.5 font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        <IconRefresh aria-hidden="true" className="size-4" />
                        Update
                    </button>
                    <button
                        type="button"
                        onClick={state.dismissUpdate}
                        className="rounded-full px-2 py-1.5 font-bold text-slate-600 transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        Later
                    </button>
                </div>
            )}
        </div>
    );
}
