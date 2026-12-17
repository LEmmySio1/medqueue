import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { hasCompletedPatientProfile, session, signOut } from '../../api.ts';
import { LoadingState } from '../components';
import AccountMenu from '../components/AccountMenu.tsx';
import PatientNavigation from '../components/PatientNavigation.tsx';
import TimeGreeting from '../components/TimeGreeting.tsx';
import { RealtimeProvider } from '../../realtime/RealtimeProvider.tsx';

/** Shared patient header, navigation, and sign-out surface. @example <PatientShell><PatientHome /></PatientShell> */
export default function PatientDashboardLayout({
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
     * @type {import("../../api.ts").Session | null}
     * @example
     * const current = value;
     */

    const current = session();

    /**
     * Stores [logging Out, set Logging Out] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loggingOut, setLoggingOut] = value;
     */

    const [loggingOut, setLoggingOut] = useState(false);
    if (!current) return null;
    const profileComplete = hasCompletedPatientProfile();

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
            <div className="patient-portal-shell min-h-screen bg-slate-50 text-ink">
                <header className="patient-portal-topbar sticky top-0 z-30 flex min-h-20 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur lg:px-12">
                    <NavLink
                        to="/patient"
                        aria-label="MedQueue Flow — Patient Home"
                        className="flex min-w-0 items-center gap-3 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
                    >
                        <span
                            className="grid h-11 w-11 shrink-0 place-items-center rounded bg-gradient-to-br from-teal-200 to-teal-300 text-xl font-extrabold text-teal-950 shadow-[inset_0_0_0_1px_rgba(15,118,110,.15)]"
                            aria-hidden="true"
                        >
                            M
                        </span>
                        <span className="min-w-0">
                            <span className="block truncate text-base font-extrabold leading-tight tracking-tight text-teal-950 sm:text-lg">
                                MedQueue Flow
                            </span>
                            <span className="block text-[10px] font-bold uppercase leading-5 tracking-[.13em] text-teal-700 sm:text-xs">
                                Connected Care Network
                            </span>
                        </span>
                    </NavLink>
                    <div className="flex shrink-0 items-center gap-4">
                        {profileComplete && (
                            <p className="hidden text-right text-sm font-semibold text-slate-700 md:block">
                                <TimeGreeting name={current.name.split(' ')[0]} />
                            </p>
                        )}
                        {profileComplete ? (
                            <>
                                <AccountMenu
                                    user={current}
                                    profilePath="/patient/profile"
                                    accountPath="/patient/account-settings"
                                    loggingOut={loggingOut}
                                    onLogout={logout}
                                />
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => void logout()}
                                className="rounded bg-slate-700 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
                            >
                                Sign out
                            </button>
                        )}
                    </div>
                </header>
                {profileComplete && <PatientNavigation />}
                <main className="patient-portal-main mx-auto max-w-7xl p-5 lg:p-10">{children}</main>
                {loggingOut && (
                    <div className="fixed inset-0 z-[200] grid place-items-center bg-slate-950/30 backdrop-blur-sm">
                        <LoadingState label="Signing Out" />
                    </div>
                )}
            </div>
        </RealtimeProvider>
    );
}
