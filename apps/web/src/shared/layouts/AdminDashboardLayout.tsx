import { useEffect, useRef, useState } from 'react';
import { IconMenu2 } from '@tabler/icons-react';
import { NavLink, useLocation } from 'react-router-dom';
import { session, signOut } from '../../api.ts';
import AccountMenu from '../components/AccountMenu.tsx';
import SidebarAccountAvatar from '../components/SidebarAccountAvatar.tsx';
import TimeGreeting from '../components/TimeGreeting.tsx';
import {
    AnnouncementAlerts,
    LoadingState,
    PendingAppointmentAlert,
    PortalBreadcrumbs,
    RealtimeFallbackRefresh,
    ThemeSwitch,
    UnsavedChangesGuard,
} from '../components';
import type { NavigationIconName } from '../components/NavigationIcon.tsx';
import NavigationIcon from '../components/NavigationIcon.tsx';
import { beginRoutePresentation } from '../../routes/routePresentationEvents.ts';
import { RealtimeProvider } from '../../realtime/RealtimeProvider.tsx';
import NotificationBell from '../components/NotificationBell.tsx';
import { usePortalVisuals } from '../components/usePortalVisuals.ts';

/**
 * Defines the navigation Item type.
 * @example
 * const value: NavigationItem = undefined as NavigationItem;
 */

type NavigationItem = {
    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */
    label: string;
    /**
     * Represents href.
     * @type {string}
     * @example
     * href: undefined
     */
    href: string;
    /**
     * Represents icon.
     * @type {NavigationIconName}
     * @example
     * icon: undefined
     */
    icon: NavigationIconName;
    /**
     * Represents roles.
     * @type {string[]}
     * @example
     * roles: undefined
     */
    roles: string[];
    /** Navigates outside the `/admin` router basename when the destination belongs to another portal. */
    external?: boolean;
};

/**
 * Stores nav for the current UI state or rendering flow.
 * @type {NavigationItem[]}
 * @example
 * const nav = value;
 */

const nav: NavigationItem[] = [
    { label: 'Dashboard', href: '/', icon: 'dashboard', roles: ['root', 'admin', 'doctor', 'nurse', 'staff'] },
    { label: 'Today’s Appointments', href: '/todays-appointments', icon: 'today', roles: ['doctor', 'admin'] },
    {
        label: 'Clinical Intake',
        href: '/nursing/todays-appointments',
        icon: 'today',
        roles: ['nurse', 'staff'],
    },
    { label: 'Search', href: '/search', icon: 'search', roles: ['root', 'admin', 'doctor', 'nurse', 'staff'] },
    {
        label: 'Appointments',
        href: '/appointments',
        icon: 'appointments',
        roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
    },
    {
        label: 'Announcements',
        href: '/announcements',
        icon: 'announcements',
        roles: ['root', 'admin', 'doctor', 'nurse', 'staff'],
    },
    {
        label: 'Appointment Changes',
        href: '/appointment-changes',
        icon: 'calendar',
        roles: ['admin', 'staff', 'doctor'],
    },
    { label: 'Referrals', href: '/referrals', icon: 'doctors', roles: ['doctor'] },
    { label: 'Patients', href: '/patients', icon: 'patients', roles: ['root', 'admin', 'doctor'] },
    { label: 'Clinicians', href: '/clinicians', icon: 'doctors', roles: ['root', 'admin'] },
    { label: 'Members', href: '/members', icon: 'members', roles: ['root', 'admin'] },
    { label: 'Specializations', href: '/specializations', icon: 'specializations', roles: ['root', 'admin'] },
    { label: 'My Schedule', href: '/schedules', icon: 'calendar', roles: ['doctor'] },
    { label: 'Schedules', href: '/schedules', icon: 'calendar', roles: ['root', 'admin', 'staff'] },
    { label: 'Tools', href: '/tools', icon: 'tools', roles: ['root', 'admin', 'doctor', 'nurse', 'staff'] },
];

/** Provides the shared administrator-side shell and facility switcher. @example <AdminShell><AdminDashboardHome /></AdminShell> */
export default function AdminDashboardLayout({
    children,
}: {
    /**
     * Represents children.
     * @type {import('react').ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import('../../api.ts').Session}
     * @example
     * const current = value;
     */

    const current = session()!;
    const { visuals } = usePortalVisuals('admin');

    /**
     * Stores location for the current UI state or rendering flow.
     * @type {import('react-router-dom').Location<any>}
     * @example
     * const location = value;
     */

    const location = useLocation();

    /**
     * Stores [logging Out, set Logging Out] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loggingOut, setLoggingOut] = value;
     */

    const [loggingOut, setLoggingOut] = useState(false);

    /**
     * Stores [root Portal Loading, set Root Portal Loading] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [rootPortalLoading, setRootPortalLoading] = value;
     */

    const [rootPortalLoading, setRootPortalLoading] = useState(false);

    /**
     * Stores [collapsed, set Collapsed] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [collapsed, setCollapsed] = value;
     */

    const [collapsed, setCollapsed] = useState(
        () => localStorage.getItem('medqueue_admin_sidebar_collapsed') === 'true',
    );

    /**
     * Stores [mobile Nav Open, set Mobile Nav Open] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [mobileNavOpen, setMobileNavOpen] = value;
     */

    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    /**
     * Stores mobile Menu Button for the current UI state or rendering flow.
     * @type {import('react').RefObject<HTMLButtonElement | null>}
     * @example
     * const mobileMenuButton = value;
     */

    const mobileMenuButton = useRef<HTMLButtonElement>(null);

    /**
     * Stores mobile Close Button for the current UI state or rendering flow.
     * @type {import('react').RefObject<HTMLButtonElement | null>}
     * @example
     * const mobileCloseButton = value;
     */

    const mobileCloseButton = useRef<HTMLButtonElement>(null);

    /**
     * Stores sidebar for the current UI state or rendering flow.
     * @type {import('react').RefObject<HTMLElement | null>}
     * @example
     * const sidebar = value;
     */

    const sidebar = useRef<HTMLElement>(null);

    /**
     * Performs the close Mobile Nav operation.
     * @returns () => void, the result of the operation.
     * @example
     * closeMobileNav()
     */

    const closeMobileNav = () => {
        setMobileNavOpen(false);
        mobileMenuButton.current?.focus();
    };
    useEffect(() => {
        if (!mobileNavOpen) return;

        document.body.dataset.medqueueMobileNavOpen = 'true';
        mobileCloseButton.current?.focus();

        /**
         * Performs the on Key Down operation.
         * @param event - KeyboardEvent, used as input for event.
         * @returns (event: KeyboardEvent) => void, the result of the operation.
         * @example
         * onKeyDown()
         */

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeMobileNav();
                return;
            }
            if (event.key !== 'Tab') return;

            /**
             * Stores controls for the current UI state or rendering flow.
             * @type {HTMLElement[]}
             * @example
             * const controls = value;
             */

            const controls = Array.from(
                sidebar.current?.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])',
                ) ?? [],
            ).filter((control) => control.getClientRects().length > 0);

            /**
             * Stores first for the current UI state or rendering flow.
             * @type {HTMLElement}
             * @example
             * const first = value;
             */

            const first = controls[0];

            /**
             * Stores last for the current UI state or rendering flow.
             * @type {HTMLElement | undefined}
             * @example
             * const last = value;
             */

            const last = controls.at(-1);
            if (!first || !last) return;
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        /**
         * Stores desktop for the current UI state or rendering flow.
         * @type {MediaQueryList}
         * @example
         * const desktop = value;
         */

        const desktop = window.matchMedia('(min-width: 1024px)');

        /**
         * Performs the on Breakpoint Change operation.
         * @returns () => void, the result of the operation.
         * @example
         * onBreakpointChange()
         */

        const onBreakpointChange = () => {
            if (desktop.matches) closeMobileNav();
        };
        document.addEventListener('keydown', onKeyDown);
        desktop.addEventListener('change', onBreakpointChange);
        return () => {
            delete document.body.dataset.medqueueMobileNavOpen;
            document.removeEventListener('keydown', onKeyDown);
            desktop.removeEventListener('change', onBreakpointChange);
        };
    }, [mobileNavOpen]);

    /**
     * Performs the logout operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * logout()
     */

    const logout = async () => {
        setLoggingOut(true);
        await new Promise<void>((resolve) => window.setTimeout(resolve, 1000 + Math.floor(Math.random() * 2001)));
        await signOut();
    };

    /**
     * Performs the open Root Portal operation.
     * @param event - import("react").MouseEvent<HTMLAnchorElement, MouseEvent>, used as input for event.
     * @returns (event: React.MouseEvent<HTMLAnchorElement>) => Promise<void>, the result of the operation.
     * @example
     * openRootPortal()
     */

    const openRootPortal = async (event: React.MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        if (rootPortalLoading) return;
        setRootPortalLoading(true);
        setMobileNavOpen(false);
        await Promise.all([import('././RootDashboardLayout'), import('../../pages/root/RootDashboard.tsx')]);
        window.location.assign('/root');
    };
    return (
        <RealtimeProvider session={current}>
            <div className="admin-portal-shell portal-shell h-dvh overflow-hidden bg-slate-50 text-ink">
                <UnsavedChangesGuard />
                {mobileNavOpen && (
                    <div
                        aria-hidden="true"
                        className="fixed inset-0 z-40 bg-slate-950/55 lg:hidden"
                        onClick={closeMobileNav}
                    />
                )}
                <aside
                    ref={sidebar}
                    id="admin-mobile-navigation"
                    role={mobileNavOpen ? 'dialog' : undefined}
                    aria-modal={mobileNavOpen || undefined}
                    aria-label="Admin Navigation"
                    className={`fixed inset-y-0 left-0 z-50 flex ${collapsed ? 'w-20' : 'w-64'} flex-col overflow-hidden border-r border-teal-950/10 bg-[#103c43] p-0 text-teal-50 shadow-2xl transition-[width,transform] duration-200 motion-reduce:transition-none lg:visible lg:translate-x-0 lg:shadow-none ${mobileNavOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}
                >
                    <div className="mb-5 flex items-center gap-3 p-5 pb-0 lg:mb-3">
                        <span className="portal-logo grid h-10 w-10 shrink-0 place-items-center rounded bg-teal-300 text-lg font-black text-teal-950">
                            M
                        </span>
                        {!collapsed && (
                            <div>
                                <p className="font-extrabold tracking-tight">MedQueue</p>
                                <p className="font-mono text-[10px] uppercase tracking-widest text-teal-200">
                                    care console
                                </p>
                            </div>
                        )}
                        <button
                            ref={mobileCloseButton}
                            type="button"
                            aria-label="Close Navigation"
                            onClick={closeMobileNav}
                            className="ml-auto grid h-9 w-9 place-items-center rounded text-2xl text-teal-50 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200 lg:hidden"
                        >
                            <span aria-hidden="true">×</span>
                        </button>
                    </div>
                    <div data-sidebar-facility-slot className={`p-5 ${collapsed ? 'hidden' : 'mb-0'}`} />
                    <nav
                        aria-label="Admin Main Navigation"
                        className={`portal-sidebar-scroll min-h-0 w-full flex-1 overflow-y-auto ${collapsed ? 'space-y-3 px-0 py-3' : 'space-y-1.5 px-1 pb-4'}`}
                    >
                        <div className={collapsed ? 'block' : 'block p-2'}>
                            {nav
                                .filter((item) => item.roles.includes(current.role))
                                .map(({ label, href, icon, external }) =>
                                    external ? (
                                        <a
                                            key={href}
                                            href={href}
                                            onClick={() => setMobileNavOpen(false)}
                                            aria-label={collapsed ? label : undefined}
                                            title={collapsed ? label : undefined}
                                            className={`flex w-full items-center gap-3 rounded px-3 py-2.5 text-sm text-teal-100 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200 ${collapsed ? 'justify-center' : ''}`}
                                        >
                                            <NavigationIcon name={icon} />
                                            {!collapsed && <span>{label}</span>}
                                        </a>
                                    ) : (
                                        <NavLink
                                            key={href}
                                            to={href}
                                            end={href === '/'}
                                            onClick={() => {
                                                if (location.pathname !== href) beginRoutePresentation();
                                                setMobileNavOpen(false);
                                            }}
                                            aria-label={collapsed ? label : undefined}
                                            title={collapsed ? label : undefined}
                                            className={({ isActive }) =>
                                                `flex w-full items-center gap-3 rounded px-3 py-2.5 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200 ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-teal-50 text-teal-950 shadow-sm' : 'text-teal-100 hover:bg-white/10'}`
                                            }
                                        >
                                            <NavigationIcon name={icon} />
                                            {!collapsed && <span>{label}</span>}
                                        </NavLink>
                                    ),
                                )}
                        </div>
                    </nav>
                    <section
                        className="sticky bottom-[-1.25rem] -mx-5 -mb-5 mt-auto bg-[#0d343a] p-5"
                        aria-label="Signed-in user"
                    >
                        <div className="flex items-center gap-3 px-4 pt-2 pb-4">
                            <SidebarAccountAvatar name={current.name} token={current.token} />
                            {!collapsed && (
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-white">{current.name}</p>
                                    <p className="truncate text-xs text-teal-100">{current.email}</p>
                                    <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
                                        <p className="text-teal-200">{current.role}</p>
                                        {current.role === 'root' && (
                                            <NavLink
                                                to="/root"
                                                onClick={(event) => void openRootPortal(event)}
                                                className="rounded px-1.5 py-0.5 text-teal-100 decoration-teal-300/70 underline-offset-2 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200"
                                            >
                                                Root Portal
                                            </NavLink>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>
                </aside>
                <main className={`flex h-dvh min-w-0 flex-col overflow-hidden ${collapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
                    <header className="portal-topbar z-30 flex h-16 shrink-0 items-center justify-between px-5 lg:px-9">
                        <div className="flex min-w-0 items-center gap-3">
                            <button
                                ref={mobileMenuButton}
                                type="button"
                                aria-label="Toggle Sidebar"
                                aria-controls="admin-mobile-navigation"
                                aria-expanded={mobileNavOpen}
                                onClick={() => {
                                    if (window.innerWidth < 1024) {
                                        setMobileNavOpen(true);
                                        return;
                                    }
                                    setCollapsed((value) => {
                                        const next = !value;
                                        localStorage.setItem('medqueue_admin_sidebar_collapsed', String(next));
                                        return next;
                                    });
                                }}
                                className="portal-sidebar-toggle group inline-flex h-10 shrink-0 items-center gap-2 rounded border border-teal-700 bg-teal-700 px-3 text-sm font-semibold text-white shadow-sm transition hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                <IconMenu2
                                    aria-hidden="true"
                                    className="h-5 w-5 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none"
                                />
                            </button>
                            <div className="min-w-0">
                                <p className="font-mono text-[10px] uppercase tracking-[.18em] text-teal-700">
                                    Facility operations
                                </p>
                                <p className="truncate text-sm font-bold">
                                    <TimeGreeting name={current.name.split(' ')[0]} />
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-5">
                            <RealtimeFallbackRefresh />
                            {visuals.themeSwitchingEnabled && <ThemeSwitch />}
                            <NotificationBell facilityRequests />
                            <AccountMenu
                                user={current}
                                profilePath="/profile"
                                accountPath="/account-settings"
                                loggingOut={loggingOut}
                                onLogout={logout}
                            />
                        </div>
                    </header>
                    <div className="z-10 shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-9">
                        <PortalBreadcrumbs scope="admin" />
                    </div>
                    <div
                        key={`${location.pathname}${location.search}`}
                        className="portal-page fade-in min-h-0 w-full flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-9"
                    >
                        <AnnouncementAlerts
                            facilityId={sessionStorage.getItem('medqueue_active_facility') ?? undefined}
                        />
                        <PendingAppointmentAlert />
                        {children}
                    </div>
                    {loggingOut && (
                        <div className="portal-loading-overlay fixed inset-0 z-[200] grid place-items-center">
                            <LoadingState label="Signing out" />
                        </div>
                    )}
                    {rootPortalLoading && (
                        <div className="portal-loading-overlay fixed inset-0 z-[200] grid place-items-center">
                            <LoadingState label="Opening Root Portal" />
                        </div>
                    )}
                </main>
            </div>
        </RealtimeProvider>
    );
}
