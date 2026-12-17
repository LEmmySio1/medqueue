import { useState } from 'react';
import { IconMenu2 } from '@tabler/icons-react';
import { NavLink, useLocation } from 'react-router-dom';
import { session, signOut } from '../../api.ts';
import AccountMenu from '../components/AccountMenu.tsx';
import SidebarAccountAvatar from '../components/SidebarAccountAvatar.tsx';
import TimeGreeting from '../components/TimeGreeting.tsx';
import NavigationIcon from '../components/NavigationIcon.tsx';
import { beginRoutePresentation } from '../../routes/routePresentationEvents.ts';
import { RealtimeProvider } from '../../realtime/RealtimeProvider.tsx';
import NotificationBell from '../components/NotificationBell.tsx';
import { AnnouncementAlerts } from '../components/AnnouncementAlerts.tsx';
import { UnsavedChangesGuard } from '../components/UnsavedChangesGuard.tsx';
import ThemeSwitch from '../components/ThemeSwitch.tsx';
import { usePortalVisuals } from '../components/usePortalVisuals.ts';
import PortalBreadcrumbs from '../components/PortalBreadcrumbs.tsx';
import { RealtimeFallbackRefresh } from '../components/RealtimeFallbackRefresh.tsx';

/**
 * Stores navigation for the current UI state or rendering flow.
 * @type {readonly [readonly ['Dashboard', '/root', 'dashboard'], readonly ['Search', '/root/search', 'search'], readonly ['Appointments', '/root/appointments', 'appointments'], readonly ['Facilities', '/root/facilities', 'facilities'], readonly ['Patients', '/root/patients', 'patients'], readonly ['Users', '/root/users', 'users'], readonly ['Staff', '/root/staffs', 'members'], readonly ['Clinicians', '/root/clinicians', 'doctors'], readonly ['Specializations', '/root/specializations', 'specializations'], readonly ['Schedules', '/root/doctor-schedules', 'calendar'], readonly ['Reports', '/root/reports', 'reports']]}
 * @example
 * const navigation = value;
 */

const navigation = [
    ['Dashboard', '/root', 'dashboard'],
    ['Search', '/root/search', 'search'],
    ['Appointments', '/root/appointments', 'appointments'],
    ['Announcements', '/root/announcements', 'announcements'],
    ['Organizations', '/root/organizations', 'hierarchy-2'],
    ['Facilities', '/root/facilities', 'facilities'],
    ['Patients', '/root/patients', 'patients'],
    ['Users', '/root/users', 'users'],
    ['Staff', '/root/staffs', 'members'],
    ['Clinicians', '/root/clinicians', 'doctors'],
    ['Specializations', '/root/specializations', 'specializations'],
    ['Schedules', '/root/doctor-schedules', 'calendar'],
    ['Tools', '/root/tools', 'tools'],
] as const;

/** Root-only workspace shell for database-wide system administration. @example <RootShell><RootDashboard /></RootShell> */
export default function RootDashboardLayout({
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
    const { visuals } = usePortalVisuals('root');
    const location = useLocation();

    /**
     * Stores [collapsed, set Collapsed] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [collapsed, setCollapsed] = value;
     */

    const [collapsed, setCollapsed] = useState(
        () => localStorage.getItem('medqueue_root_sidebar_collapsed') === 'true',
    );

    /**
     * Stores [mobile Open, set Mobile Open] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [mobileOpen, setMobileOpen] = value;
     */

    const [mobileOpen, setMobileOpen] = useState(false);

    /**
     * Stores [logging Out, set Logging Out] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [loggingOut, setLoggingOut] = value;
     */

    const [loggingOut, setLoggingOut] = useState(false);

    /**
     * Performs the logout operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * logout()
     */

    const logout = async () => {
        setLoggingOut(true);
        await signOut();
    };
    return (
        <RealtimeProvider session={current}>
            <div className="root-portal-shell portal-shell h-dvh overflow-hidden bg-slate-50 text-ink">
                <UnsavedChangesGuard />
                {mobileOpen && (
                    <button
                        aria-label="Close Navigation"
                        className="fixed inset-0 z-40 bg-slate-950/55 lg:hidden"
                        onClick={() => setMobileOpen(false)}
                    />
                )}
                <aside
                    className={`fixed inset-y-0 left-0 z-50 flex ${collapsed ? 'w-20' : 'w-64'} flex-col overflow-hidden bg-[#103c43] p-4 text-teal-50 shadow-2xl transition-[width,transform] duration-200 motion-reduce:transition-none ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
                >
                    <div className="mb-8 flex items-center gap-3 px-1">
                        <span className="portal-logo grid h-10 w-10 shrink-0 place-items-center rounded bg-teal-300 text-lg font-black text-teal-950">
                            M
                        </span>
                        {!collapsed && (
                            <div>
                                <p className="font-extrabold">MedQueue</p>
                                <p className="font-mono text-[10px] uppercase tracking-widest text-teal-200">
                                    root command
                                </p>
                            </div>
                        )}
                        <button
                            aria-label="Close Navigation"
                            className="ml-auto text-xl lg:hidden"
                            onClick={() => setMobileOpen(false)}
                        >
                            ×
                        </button>
                    </div>
                    <nav
                        aria-label="Root Main Navigation"
                        className={`portal-sidebar-scroll min-h-0 w-full flex-1 overflow-y-auto ${collapsed ? 'space-y-3 px-0 py-3' : 'space-y-1.5 px-1 pb-4'}`}
                    >
                        {navigation.map(([item, path, icon]) => (
                            <NavLink
                                key={path}
                                to={path}
                                end={path === '/root'}
                                onClick={() => {
                                    if (location.pathname !== path) beginRoutePresentation();
                                    setMobileOpen(false);
                                }}
                                title={collapsed ? item : undefined}
                                className={({ isActive }) =>
                                    `flex w-full items-center gap-3 rounded px-3 py-2.5 text-sm font-normal transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-200 ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-teal-50 text-teal-950' : 'text-teal-100 hover:bg-white/10'}`
                                }
                            >
                                <span>
                                    <NavigationIcon name={icon} />
                                </span>
                                {!collapsed && <span>{item}</span>}
                            </NavLink>
                        ))}
                    </nav>
                    <div className={`-mx-4 -mb-4 mt-4 bg-[#0d343a] ${collapsed ? 'ps-0 pt-4 pb-4 pe-4' : 'p-4'}`}>
                        <div className="flex items-center gap-3 px-4">
                            <SidebarAccountAvatar name={current.name} token={current.token} />
                            {!collapsed && (
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold">{current.name}</p>
                                    <p className="truncate text-xs text-teal-100">{current.email}</p>
                                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-teal-200">
                                        Root Access
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </aside>
                <main className={`flex h-dvh min-w-0 flex-col overflow-hidden ${collapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
                    <header className="portal-topbar z-30 flex h-16 shrink-0 items-center justify-between px-5 lg:px-9">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                aria-label="Toggle Sidebar"
                                onClick={() => {
                                    if (window.innerWidth < 1024) {
                                        setMobileOpen(true);
                                        return;
                                    }
                                    setCollapsed((value) => {
                                        const next = !value;
                                        localStorage.setItem('medqueue_root_sidebar_collapsed', String(next));
                                        return next;
                                    });
                                }}
                                className="portal-sidebar-toggle group inline-flex h-10 items-center gap-2 rounded border border-teal-700 bg-teal-700 px-3 text-sm font-semibold text-white shadow-sm transition hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                <IconMenu2
                                    aria-hidden="true"
                                    className="h-5 w-5 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none"
                                />
                            </button>
                            <div>
                                <p className="font-mono text-[10px] uppercase tracking-[.18em] text-teal-700">
                                    System Administration
                                </p>
                                <p className="text-sm font-bold">
                                    <TimeGreeting name={current.name.split(' ')[0]} />
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-5">
                            <RealtimeFallbackRefresh />
                            {visuals.themeSwitchingEnabled && <ThemeSwitch />}
                            <NotificationBell />
                            <AccountMenu
                                user={current}
                                profilePath="/root/profile"
                                accountPath="/root/account-settings"
                                loggingOut={loggingOut}
                                onLogout={logout}
                            />
                        </div>
                    </header>
                    <div className="z-10 shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-9">
                        <PortalBreadcrumbs scope="root" />
                    </div>
                    <div className="portal-page min-h-0 w-full flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-9">
                        <AnnouncementAlerts />
                        {children}
                    </div>
                </main>
            </div>
        </RealtimeProvider>
    );
}
