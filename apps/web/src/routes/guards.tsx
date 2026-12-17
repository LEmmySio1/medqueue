import { lazy, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
    consumeSessionExpired,
    handleSessionExpired,
    hasCompletedPatientProfile,
    saveReturnPath,
    session,
} from '../api';
import { LoadingState } from '../shared/components';
import { isUnassignedFacilityUser, portalPathForRole } from '../pages/public/portal';
import { adminDashboardRoles } from './constants';

/**
 * Stores admin Shell for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<({ children }: { children: React.ReactNode; }) => import("react").JSX.Element>}
 * @example
 * const AdminShell = value;
 */

const AdminShell = lazy(() => import('../shared/layouts/./AdminDashboardLayout'));

/**
 * Stores root Shell for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<({ children }: { children: React.ReactNode; }) => import("react").JSX.Element>}
 * @example
 * const RootShell = value;
 */

const RootShell = lazy(() => import('../shared/layouts/./RootDashboardLayout'));

/**
 * Stores admin Dashboard Home for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const AdminDashboardHome = value;
 */

const AdminDashboardHome = lazy(() => import('../pages/admin/AdminDashboardHome'));

/**
 * Stores doctor Dashboard Home for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const DoctorDashboardHome = value;
 */

const DoctorDashboardHome = lazy(() => import('../pages/admin/DoctorDashboardHome'));

/**
 * Stores nurse Dashboard Home for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const NurseDashboardHome = value;
 */

const NurseDashboardHome = lazy(() => import('../pages/admin/NurseDashboardHome'));

/**
 * Stores staff Dashboard Home for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const StaffDashboardHome = value;
 */

const StaffDashboardHome = lazy(() => import('../pages/admin/StaffDashboardHome'));

/**
 * Stores facility Header for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element | null>}
 * @example
 * const FacilityHeader = value;
 */

const FacilityHeader = lazy(() => import('../pages/admin/FacilityHeader'));

/**
 * Stores patient Dashboard for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const PatientDashboard = value;
 */

const PatientDashboard = lazy(() => import('../pages/patient/PatientAppointments.tsx'));

/** Loads patient referrals within the patient portal only. */
const PatientReferrals = lazy(() => import('../pages/patient/PatientReferrals'));
const PatientAppointmentChanges = lazy(() => import('../pages/patient/PatientAppointmentChanges'));
const PatientAppointmentDetails = lazy(() => import('../pages/patient/PatientAppointmentDetails.tsx'));
const PatientOutcomes = lazy(() => import('../pages/patient/PatientOutcomes.tsx'));
const PatientOutcomeDetails = lazy(() => import('../pages/patient/PatientOutcomeDetails.tsx'));

/**
 * Stores patient Account Settings Layout for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const PatientAccountSettingsLayout = value;
 */

const PatientAccountSettingsLayout = lazy(() => import('../pages/patient/./PatientAccountSettings'));

/**
 * Stores patient Home for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element | null>}
 * @example
 * const PatientHome = value;
 */

const PatientHome = lazy(() => import('../pages/patient/PatientHome'));
const PatientNetwork = lazy(() => import('../pages/patient/OurNetwork'));
const PatientFacilityInfo = lazy(() => import('../pages/patient/FacilityInfo'));
const PatientSharedFiles = lazy(() => import('../pages/patient/SharedFiles'));

/** Keeps protected pages from resuming with a JWT that expired while the browser paused the tab. */
function useProtectedSessionMonitor(setAuthenticated: (authenticated: boolean) => void) {
    useEffect(() => {
        const redirectExpiredSession = () => {
            if (session()) return;
            setAuthenticated(false);
            handleSessionExpired();
            window.location.replace('/login');
        };
        const recheckWhenVisible = () => {
            if (document.visibilityState === 'visible') redirectExpiredSession();
        };

        redirectExpiredSession();
        const timer = window.setInterval(redirectExpiredSession, 15000);
        window.addEventListener('storage', redirectExpiredSession);
        window.addEventListener('focus', redirectExpiredSession);
        window.addEventListener('pageshow', redirectExpiredSession);
        document.addEventListener('visibilitychange', recheckWhenVisible);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('storage', redirectExpiredSession);
            window.removeEventListener('focus', redirectExpiredSession);
            window.removeEventListener('pageshow', redirectExpiredSession);
            document.removeEventListener('visibilitychange', recheckWhenVisible);
        };
    }, [setAuthenticated]);
}

/**
 * Stores patient Profile for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const PatientProfile = value;
 */

const PatientProfile = lazy(() => import('../pages/patient/PatientProfile'));

/**
 * Stores home for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const Home = value;
 */

const Home = lazy(() => import('../pages/public/Home'));

/**
 * Stores login for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const Login = value;
 */

const Login = lazy(() => import('../pages/public/Login'));
const PendingAccountSetup = lazy(() => import('../pages/public/PendingAccountSetup'));

/**
 * Stores not Found for the current UI state or rendering flow.
 * @type {import("react").LazyExoticComponent<() => import("react").JSX.Element>}
 * @example
 * const NotFound = value;
 */

const NotFound = lazy(() => import('../pages/public/NotFound'));

/** Redirects unauthenticated users to the sign-in page. */
export function LoginRedirect() {
    useEffect(() => {
        if (!consumeSessionExpired()) saveReturnPath();
        window.location.replace('/login');
    }, []);
    return null;
}

/** Guards the administrator-side workspace and lets root inherit administrator access. */
export function AdminOnly({
    children,
}: {
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return current ? (
        adminDashboardRoles.includes(current.role) ? (
            <Protected>{children}</Protected>
        ) : (
            <NotFound />
        )
    ) : (
        <LoginRedirect />
    );
}

/** Renders the public home page regardless of session state. */
export function RootRoute() {
    /**
     * Stores pathname for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const pathname = value;
     */

    const pathname = window.location.pathname.replace(/\/+$/, '') || '/';

    /**
     * Stores role for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const role = value;
     */

    const role = session()?.role.toLowerCase();
    if (pathname === '/') return <Home />;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
        if (!role) return <LoginRedirect />;
        if (role === 'root' || role === 'admin')
            return (
                <AdminOnly>
                    <AdminDashboardHome />
                </AdminOnly>
            );
        if (role === 'doctor')
            return (
                <RoleProtected roles={['doctor']}>
                    <DoctorDashboardHome />
                </RoleProtected>
            );
        if (role === 'nurse')
            return (
                <RoleProtected roles={['nurse']}>
                    <NurseDashboardHome />
                </RoleProtected>
            );
        if (role === 'staff')
            return (
                <RoleProtected roles={['staff']}>
                    <StaffDashboardHome />
                </RoleProtected>
            );
        return <NotFound />;
    }
    return <Home />;
}

/** Restricts a page to root users and renders the independent root workspace. @example <RootOnly><RootDashboard /></RootOnly> */
export function RootOnly({
    children,
}: {
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return current?.role.toLowerCase() === 'root' ? (
        <RootWorkspace>{children}</RootWorkspace>
    ) : current ? (
        <NotFound />
    ) : (
        <LoginRedirect />
    );
} /**
 * Renders the root Workspace interface.
 * @param { children } - { children: React.ReactNode; }, used as input for { children }.
 * @returns ({ children }: { children: React.ReactNode; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <RootWorkspace />
 */

function RootWorkspace({
    children,
}: {
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores [authenticated, set Authenticated] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [authenticated, setAuthenticated] = value;
     */

    const [authenticated, setAuthenticated] = useState(() => !!session());
    useProtectedSessionMonitor(setAuthenticated);
    return authenticated ? <RootShell>{children}</RootShell> : <Navigate to="/login" replace />;
}

/** Handles unknown routes without replacing the address being displayed. */
export function RouteFallback() {
    return <NotFound />;
}

/** Shows the public sign-in page regardless of existing session state. */
export function LoginEntry() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    useEffect(() => {
        consumeSessionExpired();
    }, []);
    return current ? (
        <AccountEntryRedirect role={current.role} />
    ) : window.location.pathname.startsWith('/admin/') ? (
        <LoginRedirect />
    ) : (
        <Login />
    );
}

/** Shows the temporary account landing page only to signed-in facility users without an active assignment. */
export function PendingAccountSetupRoute() {
    const current = session();
    if (!current) return <LoginRedirect />;
    if (!isUnassignedFacilityUser(current)) return <Navigate to={portalPathForRole(current.role)} replace />;
    return <PendingAccountSetup />;
}

/** Prevents authenticated users from reopening account-entry pages. */
export function PublicAccountEntry({
    children,
}: {
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return current ? <AccountEntryRedirect role={current.role} /> : children;
} /**
 * Renders the account Entry Redirect interface.
 * @param { role } - { role: string; }, used as input for { role }.
 * @returns ({ role }: { role: string; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <AccountEntryRedirect />
 */

function AccountEntryRedirect({
    role,
}: {
    /**
     * Represents role.
     * @type {string}
     * @example
     * role: undefined
     */
    role: string;
}) {
    useEffect(() => {
        window.location.replace(portalPathForRole(role));
    }, [role]);
    return (
        <main className="grid min-h-screen place-items-center bg-mint">
            <LoadingState label="Opening Your Portal" />
        </main>
    );
}

/** Restricts the patient Find Care page to patient accounts. */
export function PatientOnly() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientHome />
    );
}

/** Restricts the patient network directory to completed patient profiles. */
export function PatientOnlyNetwork() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientNetwork />
    );
}

/** Restricts patient facility details to completed patient profiles. */
export function PatientOnlyFacilityInfo() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientFacilityInfo />
    );
}

/** Restricts the patient appointment page to patient accounts. */
export function PatientOnlyAppointments() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientDashboard />
    );
}

/** Restricts referrals to patients with completed profiles, without adding an administrator shell. @example <PatientOnlyReferrals /> */
export function PatientOnlyReferrals() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientReferrals />
    );
}

/** Restricts appointment change decisions to the signed-in patient. @example <PatientOnlyAppointmentChanges /> */
export function PatientOnlyAppointmentChanges() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientAppointmentChanges />
    );
}
/** Restricts a patient-owned appointment detail record to completed patient sessions. */
export function PatientOnlyAppointmentDetails() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientAppointmentDetails />
    );
}

/** Restricts the patient outcomes register to completed, self-owned appointments. */
export function PatientOnlyOutcomes() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientOutcomes />
    );
}

/** Restricts a completed patient outcome detail record to patient sessions. */
export function PatientOnlyOutcomeDetails() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientOutcomeDetails />
    );
}

/** Restricts the patient shared-file workspace to patient accounts. */
export function PatientOnlySharedFiles() {
    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientSharedFiles />
    );
}

/** Restricts the personal profile editor to signed-in patients. @example <PatientOnlyProfile /> */
export function PatientOnlyProfile() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return !current ? <LoginRedirect /> : current.role.toLowerCase() === 'patient' ? <PatientProfile /> : <NotFound />;
}

/** Restricts patient account settings to patient accounts. */
export function PatientOnlyAccountSettings() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();
    return !current ? (
        <LoginRedirect />
    ) : current.role.toLowerCase() !== 'patient' ? (
        <NotFound />
    ) : !hasCompletedPatientProfile() ? (
        <Navigate to="/patient/profile" replace />
    ) : (
        <PatientAccountSettingsLayout />
    );
}

/** Monitors a protected view and routes expired sessions through the logout reload. */
export function Protected({
    children,
}: {
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores [authenticated, set Authenticated] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [authenticated, setAuthenticated] = value;
     */

    const [authenticated, setAuthenticated] = useState(() => !!session());
    useProtectedSessionMonitor(setAuthenticated);
    const current = session();
    if (current && isUnassignedFacilityUser(current)) return <Navigate to="/pending-account-setup" replace />;
    return authenticated ? (
        <AdminShell>
            <FacilityHeader />
            {children}
        </AdminShell>
    ) : (
        <Navigate to="/login" replace />
    );
}

/** Applies role-based authorization to administrator-side pages. */
export function RoleProtected({
    roles,
    children,
    inheritRoot = true,
}: {
    /**
     * Represents roles.
     * @type {string[]}
     * @example
     * roles: undefined
     */
    roles: string[];
    inheritRoot?: boolean;
    /**
     * Represents children.
     * @type {import("react").ReactNode}
     * @example
     * children: undefined
     */
    children: React.ReactNode;
}) {
    /**
     * Stores role for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const role = value;
     */

    const role = session()?.role;
    return !role ? (
        <LoginRedirect />
    ) : roles.includes(role) || (inheritRoot && role === 'root' && roles.includes('admin')) ? (
        <Protected>{children}</Protected>
    ) : (
        <NotFound />
    );
}

/** Clears dashboard state and performs the full logout reload. */
export function LogoutRoute() {
    /**
     * Stores authenticated for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const authenticated = value;
     */

    const authenticated = !!session();
    useEffect(() => {
        localStorage.removeItem('medqueue_dashboard_session');
        sessionStorage.removeItem('medqueue_active_facility');
        sessionStorage.removeItem('medqueue_dashboard_return_path');
        window.location.replace('/');
    }, []);
    if (!authenticated) return null;
    return (
        <main className="grid min-h-screen place-items-center bg-mint">
            <LoadingState label="Signing Out" />
        </main>
    );
}
