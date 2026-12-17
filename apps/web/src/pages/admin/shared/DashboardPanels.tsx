import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { DashboardOverview } from './DashboardData';
import { formatDisplayDate, formatDisplayTime } from '../../../utils/dateTime';

/**
 * Defines the appointment type.
 * @example
 * const value: Appointment = undefined as Appointment;
 */

type Appointment = DashboardOverview['appointments'][number];

/**
 * Defines the schedule type.
 * @example
 * const value: Schedule = undefined as Schedule;
 */

type Schedule = DashboardOverview['schedules'][number];

/** Renders the concise heading used by each role-specific operational workspace. @example <DashboardHeading eyebrow="Clinical Workspace" title="My Practice Today" description="..." /> */
export function DashboardHeading({
    eyebrow,
    title,
    description,
}: {
    /**
     * Represents eyebrow.
     * @type {string}
     * @example
     * eyebrow: undefined
     */

    eyebrow: string;

    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents description.
     * @type {string}
     * @example
     * description: undefined
     */

    description: string;
}) {
    return (
        <section className="portal-page-header portal-page-header--persistent">
            <div className="portal-page-header-content">
                <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">{eyebrow}</p>
                <h1 className="mt-1 text-3xl font-extrabold text-slate-900">{title}</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
            </div>
        </section>
    );
}

/** Bounded dashboard surface with a title, context, and helpful empty state. @example <DashboardPanel title="Today" detail="Current facility" /> */
export function DashboardPanel({
    title,
    detail,
    children,
    empty = 'Nothing is scheduled right now.',
    headerAction,
}: {
    /**
     * Represents title.
     * @type {string}
     * @example
     * title: undefined
     */

    title: string;

    /**
     * Represents detail.
     * @type {string}
     * @example
     * detail: undefined
     */

    detail: string;

    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */

    children?: ReactNode;

    /**
     * Represents empty.
     * @type {string | undefined}
     * @example
     * empty: undefined
     */

    empty?: string;

    /**
     * Represents header Action.
     * @type {ReactNode}
     * @example
     * headerAction: undefined
     */

    headerAction?: ReactNode;
}) {
    return (
        <section className="flex h-96 min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm xl:h-[clamp(16rem,calc(100vh-27.5rem),34rem)]">
            <header className="border-b border-slate-100 bg-slate-50/70 p-5">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-balance font-extrabold text-slate-900">{title}</h2>
                    {headerAction}
                </div>
                <p className="mt-1 text-sm text-slate-500">{detail}</p>
            </header>
            <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto [scrollbar-width:thin]">
                {children ?? <p className="p-5 text-sm text-slate-500">{empty}</p>}
            </div>
        </section>
    );
}

/** Returns the layout class for role-specific dashboard panel groups. */
export const dashboardGridClass = 'min-h-0';

/** Displays appointment rows without duplicating patient details outside the approved role scope. @example <AppointmentRows appointments={data.appointments} /> */
export function AppointmentRows({
    appointments,
    showDoctor = true,
    showDate = false,
    showStatus = false,
}: {
    /**
     * Represents appointments.
     * @type {{ id: number; appointmentDate: string; appointmentTime: string | null; status: string; patientFirstName: string; patientLastName: string; doctorFirstName: string; doctorLastName: string; }[]}
     * @example
     * appointments: undefined
     */

    appointments: Appointment[];

    /**
     * Represents show Doctor.
     * @type {boolean | undefined}
     * @example
     * showDoctor: undefined
     */

    showDoctor?: boolean;

    /**
     * Represents show Date.
     * @type {boolean | undefined}
     * @example
     * showDate: undefined
     */

    showDate?: boolean;

    /**
     * Represents show Status.
     * @type {boolean | undefined}
     * @example
     * showStatus: undefined
     */

    showStatus?: boolean;
}) {
    if (!appointments.length) return null;
    return (
        <>
            {appointments.map((appointment) => (
                <Link
                    key={appointment.id}
                    to={`/appointments/${appointment.id}`}
                    className="flex items-center justify-between gap-4 p-4 text-sm transition-colors hover:bg-teal-50/60 focus-visible:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700"
                >
                    <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">
                            {appointment.patientFirstName} {appointment.patientLastName}
                        </p>
                        {showDate && (
                            <p className="mt-1 text-slate-500">{formatDisplayDate(appointment.appointmentDate)}</p>
                        )}
                        {showStatus && (
                            <p className="mt-1 text-xs font-bold capitalize text-teal-700">{appointment.status}</p>
                        )}
                        {showDoctor && (
                            <p className="mt-1 truncate text-slate-500">
                                Dr. {appointment.doctorFirstName} {appointment.doctorLastName}
                            </p>
                        )}
                    </div>
                    <p className="shrink-0 text-right font-mono text-xs text-slate-600">
                        {formatDisplayTime(appointment.appointmentTime)}
                    </p>
                </Link>
            ))}
        </>
    );
}

/** Displays next sessions at the selected facility. @example <ScheduleRows schedules={data.schedules} /> */
export function ScheduleRows({
    schedules,
    includeDoctor = false,
}: {
    /**
     * Represents schedules.
     * @type {{ id: number; scheduledDate: string; timeIn: string; timeOut: string; firstName: string; lastName: string; specialization: string; }[]}
     * @example
     * schedules: undefined
     */
    schedules: Schedule[];
    /**
     * Represents include Doctor.
     * @type {boolean | undefined}
     * @example
     * includeDoctor: undefined
     */
    includeDoctor?: boolean;
}) {
    if (!schedules.length) return null;
    return (
        <>
            {schedules.map((schedule) => (
                <div key={schedule.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                    <div>
                        <p className="font-bold text-slate-900">
                            {includeDoctor
                                ? `Dr. ${schedule.firstName} ${schedule.lastName}`
                                : formatDisplayDate(schedule.scheduledDate)}
                        </p>
                        <p className="mt-1 text-slate-500">
                            {includeDoctor ? formatDisplayDate(schedule.scheduledDate) : schedule.specialization}
                        </p>
                    </div>
                    <p className="shrink-0 font-mono text-xs text-slate-600">
                        {formatDisplayTime(schedule.timeIn)} – {formatDisplayTime(schedule.timeOut)}
                    </p>
                </div>
            ))}
        </>
    );
}
