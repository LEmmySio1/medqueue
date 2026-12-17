import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    IconBell,
    IconBuilding,
    IconCalendar,
    IconClock,
    IconFileText,
    IconInfoCircle,
    IconTemplate,
    IconUser,
} from '@tabler/icons-react';
import { useNotifications } from '../../realtime/RealtimeProvider.tsx';
import { loadNotificationHistory, session, type NotificationItem } from '../../api';
import { TabbedPanel, TabbedUi } from './TabbedUi';
import { formatDisplayInstantDateTime } from '../../utils/dateTime';
import { notificationDestination } from '../../utils/notificationDestination';
import { requestPortalNavigation } from '../../utils/portalNavigation';

const notificationTabs = [
    { value: 'unread', label: 'Unread' },
    { value: 'all', label: 'All notifications' },
] as const;
type NotificationView = (typeof notificationTabs)[number]['value'];
type HistoryPage = Awaited<ReturnType<typeof loadNotificationHistory>>['data'];

function NotificationTypeIcon({ type, resourceType }: { type: string; resourceType: string }) {
    const kind = type.split('.')[0] || resourceType;
    const Icon =
        kind === 'appointment'
            ? IconCalendar
            : kind === 'file'
              ? IconFileText
              : kind === 'template'
                ? IconTemplate
                : kind === 'schedule'
                  ? IconClock
                  : kind === 'facility' || kind === 'directory-record'
                    ? IconBuilding
                    : kind === 'patient' || kind === 'facility-member'
                      ? IconUser
                      : IconInfoCircle;

    return <Icon aria-hidden="true" className="size-4" />;
}

const relativeTime = (value: string) => {
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
    return minutes < 1
        ? 'Just now'
        : minutes < 60
          ? `${minutes}m ago`
          : minutes < 1_440
            ? `${Math.floor(minutes / 60)}h ago`
            : `${Math.floor(minutes / 1_440)}d ago`;
};
/** Renders the portal inbox and can link to facility requests. @example <NotificationBell /> */
export default function NotificationBell({ facilityRequests = false }: { facilityRequests?: boolean }) {
    const { items, unread, markAllRead, markRead } = useNotifications();
    const navigate = useNavigate();
    const { token, role } = session() ?? {};
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<NotificationView>('unread');
    const [history, setHistory] = useState<HistoryPage | null>(null);
    const [historyError, setHistoryError] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [marking, setMarking] = useState(false);
    const [actionError, setActionError] = useState(false);
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const historyRequest = useRef<AbortController | null>(null);
    const loadHistory = useCallback((accessToken: string | undefined, beforeId?: string) => {
        if (!accessToken || historyRequest.current) return;
        const controller = new AbortController();
        historyRequest.current = controller;
        return loadNotificationHistory(accessToken, controller.signal, beforeId)
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                setHistory((previous) =>
                    beforeId && previous ? { ...data, items: [...previous.items, ...data.items] } : data,
                );
                setHistoryError(false);
            })
            .catch(() => {
                if (!controller.signal.aborted) setHistoryError(true);
            })
            .finally(() => {
                if (historyRequest.current !== controller) return;
                historyRequest.current = null;
                setLoadingMore(false);
            });
    }, []);
    useEffect(() => {
        if (open && view === 'all') void loadHistory(token);
        return () => {
            historyRequest.current?.abort();
            historyRequest.current = null;
        };
    }, [open, view, token, loadHistory]);
    useEffect(() => {
        const close = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setOpen(false);
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && root.current?.contains(document.activeElement)) {
                setOpen(false);
                trigger.current?.focus();
            }
        };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('keydown', escape);
        };
    }, []);

    const changeView = (next: NotificationView) => {
        setHistory(null);
        setHistoryError(false);
        setLoadingMore(false);
        setView(next);
    };
    const more = () => {
        setHistoryError(false);
        if (history) setLoadingMore(true);
        void loadHistory(token, history?.nextBeforeId ?? undefined);
    };
    const acknowledge = async (item?: NotificationItem) => {
        setMarking(true);
        setActionError(false);
        try {
            await (item ? markRead(item.id) : markAllRead());
            const readAt = new Date().toISOString();
            setHistory(
                (previous) =>
                    previous && {
                        ...previous,
                        items: previous.items.map((entry) =>
                            !entry.readAt && (!item || entry.id === item.id) ? { ...entry, readAt } : entry,
                        ),
                    },
            );
        } catch {
            setActionError(true);
        } finally {
            setMarking(false);
        }
    };
    const focusActiveTab = () => document.getElementById(`${id}-tab-${view}`)?.focus();
    const visible = view === 'unread' ? items : (history?.items ?? []);

    return (
        <div ref={root} className="relative">
            <button
                type="button"
                ref={trigger}
                aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
                aria-expanded={open}
                aria-controls={id}
                onClick={() => {
                    if (!open) {
                        changeView('unread');
                        setActionError(false);
                    }
                    setOpen(!open);
                }}
                className="notification-bell-trigger relative grid h-9 w-9 min-h-9 place-items-center rounded-full border border-[#9ed5ce] bg-[#d9f3ee] p-0 text-clinical shadow-[0_2px_6px_rgba(15,118,110,.12)] transition hover:-translate-y-px hover:border-clinical hover:bg-[#bfe8e0] hover:shadow-[0_4px_12px_rgba(15,118,110,.2)] aria-expanded:border-clinical aria-expanded:bg-[#bfe8e0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
                <IconBell aria-hidden="true" className="h-5 w-5" />
                {unread > 0 && (
                    <span
                        aria-hidden="true"
                        className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white"
                    >
                        {unread > 9 ? '9+' : unread}
                    </span>
                )}
            </button>
            {open && (
                <section
                    id={id}
                    aria-label="Notifications"
                    className="notification-bell-panel absolute right-0 top-12 z-50 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-teal-950/10 bg-white shadow-[0_18px_48px_rgba(15,54,60,.2)]"
                >
                    <header className="notification-bell-header flex items-center justify-between border-b border-teal-950/10 bg-[#103c43] px-4 py-3 text-white">
                        <div>
                            <h2 className="font-bold">Notifications</h2>
                            <p className="text-xs text-teal-100">Facility and account activity</p>
                        </div>
                        {unread > 0 && (
                            <button
                                type="button"
                                disabled={marking || loadingMore || (view === 'all' && !history && !historyError)}
                                onClick={() => {
                                    focusActiveTab();
                                    void acknowledge();
                                }}
                                className="rounded px-2 py-1 text-xs font-semibold text-teal-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                            >
                                Mark all read
                            </button>
                        )}
                    </header>
                    <TabbedUi
                        id={id}
                        label="Notification views"
                        items={notificationTabs}
                        value={view}
                        onChange={(next) => {
                            if (next !== view && !marking) changeView(next);
                        }}
                        fullWidth
                    />
                    {actionError && (
                        <p role="alert" className="px-4 py-2 text-sm">
                            Unable to mark notifications as read. Try again.
                        </p>
                    )}
                    <TabbedPanel
                        id={id}
                        value={view}
                        selectedValue={view}
                        className="max-h-[min(28rem,60dvh)] overflow-y-auto"
                    >
                        {!visible.length && !historyError && (
                            <p role="status" className="px-4 py-8 text-center text-sm text-slate-500">
                                {view === 'unread'
                                    ? 'You’re all caught up.'
                                    : history
                                      ? 'No notifications yet.'
                                      : 'Loading notifications…'}
                            </p>
                        )}
                        {visible.length > 0 && (
                            <ul aria-live="polite">
                                {visible.map((item) => {
                                    const destination = notificationDestination(item, role, facilityRequests);
                                    const content = (
                                        <span className="flex gap-3">
                                            <span
                                                className="notification-item-icon mt-0.5 grid size-8 shrink-0 place-items-center rounded-full"
                                                aria-hidden="true"
                                            >
                                                <NotificationTypeIcon
                                                    type={item.type}
                                                    resourceType={item.resourceType}
                                                />
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className={`mt-3 h-2 w-2 shrink-0 rounded-full ${item.readAt ? 'bg-slate-300' : 'bg-teal-500'}`}
                                            />
                                            <span className="min-w-0">
                                                <span className="block break-words text-sm font-bold text-slate-800">
                                                    {item.title}
                                                </span>
                                                <span className="mt-0.5 block break-words text-sm text-slate-600">
                                                    {item.body}
                                                </span>
                                                <time
                                                    className="mt-1 block text-xs text-slate-500"
                                                    dateTime={item.createdAt}
                                                    title={formatDisplayInstantDateTime(item.createdAt)}
                                                >
                                                    {item.readAt ? 'Read' : 'Unread'} · {relativeTime(item.createdAt)}
                                                </time>
                                            </span>
                                        </span>
                                    );
                                    return (
                                        <li
                                            key={item.id}
                                            className={`border-b border-slate-100 last:border-0 ${item.readAt ? '' : 'bg-teal-50/60'}`}
                                        >
                                            {destination || !item.readAt ? (
                                                <button
                                                    type="button"
                                                    disabled={marking || loadingMore}
                                                    onClick={() => {
                                                        if (destination) {
                                                            requestPortalNavigation(async () => {
                                                                if (!item.readAt) await acknowledge(item);
                                                                setOpen(false);
                                                                navigate(destination);
                                                            });
                                                        } else {
                                                            focusActiveTab();
                                                            if (!item.readAt) void acknowledge(item);
                                                        }
                                                    }}
                                                    className="w-full px-4 py-3 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                                                >
                                                    {content}
                                                </button>
                                            ) : (
                                                <div className="px-4 py-3">{content}</div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {view === 'all' && historyError && (
                            <p role="alert" className="px-4 py-2 text-sm">
                                Unable to load notification history.
                            </p>
                        )}
                        {view === 'all' && (history?.nextBeforeId || historyError) && (
                            <button
                                type="button"
                                disabled={loadingMore || marking}
                                onClick={more}
                                className="m-2 rounded px-3 py-2 text-sm font-semibold text-[var(--portal-accent,var(--color-clinical))] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loadingMore ? 'Loading…' : historyError ? 'Try again' : 'Load older notifications'}
                            </button>
                        )}
                    </TabbedPanel>
                </section>
            )}
        </div>
    );
}
