import { NavLink } from 'react-router-dom';
import NavigationIcon from './NavigationIcon.tsx';
import NotificationBell from './NotificationBell.tsx';

/** Shared navigation for authenticated patient pages. @example <PatientNavigation /> */
export default function PatientNavigation() {
    /**
     * Performs the link Class operation.
     * @param { isActive } - { isActive: boolean; }, used as input for { is Active }.
     * @returns ({ isActive }: { isActive: boolean; }) => string, the result of the operation.
     * @example
     * linkClass()
     */

    const linkClass = ({
        isActive,
    }: {
        /**
         * Represents is Active.
         * @type {boolean}
         * @example
         * isActive: undefined
         */
        isActive: boolean;
    }) =>
        `inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-bold transition-colors ${
            isActive ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:bg-slate-50'
        }`;

    return (
        <nav aria-label="Patient navigation" className="relative z-20 border-b border-slate-200 bg-white px-5 lg:px-12">
            <div className="mx-auto flex max-w-7xl items-center gap-1 py-2">
                <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
                    <NavLink to="/patient" end className={linkClass}>
                        <NavigationIcon name="search" />
                        Find Care
                    </NavLink>
                    <NavLink to="/patient/our-network" className={linkClass}>
                        <NavigationIcon name="facilities" />
                        Our Network
                    </NavLink>
                    <NavLink to="/patient/appointments" className={linkClass}>
                        <NavigationIcon name="appointments" />
                        Appointments
                    </NavLink>
                    <NavLink to="/patient/appointment-changes" className={linkClass}>
                        <NavigationIcon name="calendar" />
                        Appointment Changes
                    </NavLink>
                    <NavLink to="/patient/referrals" className={linkClass}>
                        <NavigationIcon name="doctors" />
                        Referrals
                    </NavLink>
                    <NavLink to="/patient/outcomes" className={linkClass}>
                        <NavigationIcon name="outcomes" />
                        Outcomes
                    </NavLink>
                    <NavLink to="/patient/files" className={linkClass}>
                        <NavigationIcon name="files" />
                        Shared Files
                    </NavLink>
                </div>
                <NotificationBell />
            </div>
        </nav>
    );
}
