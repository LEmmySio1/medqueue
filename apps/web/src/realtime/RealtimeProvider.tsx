import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { handleAuthorizationFailure, request, type NotificationItem, type Session } from '../api.ts';
import { isAuthorizationFailureStatus } from '../utils/authRedirect.ts';

type NotificationState = {
    items: NotificationItem[];
    unread: number;
    refresh: () => Promise<void>;
    markRead: (id: string) => Promise<void>;
    markAllRead: () => Promise<void>;
    streamState: 'connecting' | 'healthy' | 'reconnecting' | 'offline';
};
const NotificationContext = createContext<NotificationState | undefined>(undefined);
const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3711/api';
const reconnectDelay = (attempt: number) => Math.min(30_000, 800 * 2 ** attempt) + Math.round(Math.random() * 400);
const isEditing = () => {
    const active = document.activeElement as HTMLElement | null;
    return Boolean(active?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName ?? ''));
};

/** Owns one scoped SSE stream, bounded reconnects, deduplication, and safe stale-view refreshes. */
export function RealtimeProvider({ session: current, children }: { session: Session; children: React.ReactNode }) {
    const [snapshot, setSnapshot] = useState<{ items: NotificationItem[]; unread: number }>({ items: [], unread: 0 });
    const [streamState, setStreamState] = useState<'connecting' | 'healthy' | 'reconnecting' | 'offline'>(() =>
        import.meta.env.VITE_REALTIME_ENABLED === 'false' ? 'offline' : 'connecting',
    );
    const lastId = useRef(localStorage.getItem('medqueue_realtime_last_event') ?? '');
    const seen = useRef(new Set<string>());
    const refreshTimer = useRef<number | undefined>(undefined);
    const refresh = async () => {
        const response = await request<{ data: { items: NotificationItem[]; unread: number } }>('/notifications', {
            token: current.token,
        });
        setSnapshot(response.data);
    };
    useEffect(() => {
        void refresh().catch(() => undefined);
    }, [current.token]);
    useEffect(() => {
        const heartbeat = () =>
            void request('/presence', {
                method: 'POST',
                token: current.token,
                body: { facilityId: sessionStorage.getItem('medqueue_active_facility') || undefined },
            }).catch(() => undefined);
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') heartbeat();
        };
        heartbeat();
        document.addEventListener('visibilitychange', onVisibilityChange);
        const interval = window.setInterval(heartbeat, 5 * 60_000);
        return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.clearInterval(interval);
        };
    }, [current.token]);
    useEffect(() => {
        if (import.meta.env.VITE_REALTIME_ENABLED === 'false') return;
        const controller = new AbortController();
        let stopped = false;
        let attempt = 0;
        let retryTimer: number | undefined;
        const scheduleRefresh = () => {
            if (refreshTimer.current) return;
            refreshTimer.current = window.setTimeout(() => {
                refreshTimer.current = undefined;
                // Never discard a form while it is being edited. Pages can present their
                // own saved-state feedback and will refresh on the next invalidation.
                window.dispatchEvent(
                    new CustomEvent(isEditing() ? 'medqueue-realtime-stale' : 'medqueue-realtime-invalidated'),
                );
            }, 1_000);
        };
        const connect = async (): Promise<void> => {
            try {
                const response = await fetch(`${apiUrl}/realtime/stream`, {
                    headers: {
                        Accept: 'text/event-stream',
                        Authorization: `Bearer ${current.token}`,
                        ...(lastId.current ? { 'Last-Event-ID': lastId.current } : {}),
                    },
                    signal: controller.signal,
                });
                if (isAuthorizationFailureStatus(response.status)) {
                    handleAuthorizationFailure();
                    return;
                }
                if (!response.ok || !response.body) throw new Error('Realtime stream unavailable.');
                attempt = 0;
                setStreamState('healthy');
                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                while (!stopped) {
                    const chunk = await reader.read();
                    if (chunk.done) break;
                    buffer += decoder.decode(chunk.value, { stream: true });
                    const frames = buffer.split('\n\n');
                    buffer = frames.pop() ?? '';
                    for (const frame of frames) {
                        // The server ends the oldest of a user's streams with this frame (per-user cap). Do not
                        // reconnect: tabs would otherwise supersede each other forever. A page load starts afresh.
                        if (/^event:\s*superseded$/m.test(frame)) {
                            stopped = true;
                            setStreamState('offline');
                            controller.abort();
                            return;
                        }
                        const id = frame.match(/^id:\s*(.+)$/m)?.[1];
                        const data = frame.match(/^data:\s*(.+)$/m)?.[1];
                        if (!id || !data || seen.current.has(id)) continue;
                        seen.current.add(id);
                        if (seen.current.size > 200) seen.current.delete(seen.current.values().next().value!);
                        lastId.current = id;
                        localStorage.setItem('medqueue_realtime_last_event', id);
                        const event = JSON.parse(data) as { invalidates?: string[] };
                        if (event.invalidates?.includes('notifications')) void refresh().catch(() => undefined);
                        if (event.invalidates?.some((key) => key !== 'notifications')) scheduleRefresh();
                    }
                }
                if (!stopped) throw new Error('Realtime stream closed.');
            } catch {
                if (!stopped) {
                    setStreamState('reconnecting');
                    retryTimer = window.setTimeout(() => void connect(), reconnectDelay(Math.min(attempt++, 5)));
                }
            }
        };
        void connect();
        return () => {
            stopped = true;
            controller.abort();
            if (retryTimer) window.clearTimeout(retryTimer);
            if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
        };
    }, [current.token]);
    const value = useMemo<NotificationState>(
        () => ({
            ...snapshot,
            streamState,
            refresh,
            markRead: async (id) => {
                await request(`/notifications/${id}/read`, { method: 'POST', token: current.token });
                await refresh();
            },
            markAllRead: async () => {
                await request('/notifications/read-all', { method: 'POST', token: current.token });
                await refresh();
            },
        }),
        [snapshot, current.token, streamState],
    );
    return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
export const useNotifications = () => {
    const value = useContext(NotificationContext);
    if (!value) throw new Error('Notifications must be used within RealtimeProvider.');
    return value;
};

/** Returns the current portal SSE health when rendered inside a realtime provider. */
export const useRealtimeHealth = () => useContext(NotificationContext)?.streamState;

/** Refreshes a mounted page loader after a safe, non-editing realtime invalidation. */
export function useRealtimeInvalidation(onInvalidate: () => void) {
    const callback = useRef(onInvalidate);
    useEffect(() => {
        callback.current = onInvalidate;
    }, [onInvalidate]);
    useEffect(() => {
        const refresh = () => callback.current();
        window.addEventListener('medqueue-realtime-invalidated', refresh);
        return () => window.removeEventListener('medqueue-realtime-invalidated', refresh);
    }, []);
}
