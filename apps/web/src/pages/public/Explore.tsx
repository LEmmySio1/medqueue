import { NavLink } from 'react-router-dom';
import { session } from '../../api';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';
import { portalPathForRole } from './portal';

/**
 * Stores capabilities for the current UI state or rendering flow.
 * @type {readonly [{ readonly number: "01"; readonly eyebrow: "For Patients"; readonly title: "Find a place to start."; readonly description: "Search doctors and active care facilities, compare the available directory details, and find a service that fits your next step."; readonly details: readonly ["Doctor and facility search", "Specialty and location context", "Clear result details"]; readonly accent: "Find Care"; }, { readonly number: "02"; readonly eyebrow: "For Patients"; readonly title: "Plan your next visit."; readonly description: "Choose an active facility and an available doctor schedule, request an appointment, then review or manage your visits in one place."; readonly details: readonly ["Schedule-aware booking", "Appointment status and history", "Conflict and cancellation guidance"]; readonly accent: "Appointments"; }, { readonly number: "03"; readonly eyebrow: "For Care Teams"; readonly title: "Work from the right facility context."; readonly description: "Authorized teams can search the current facility’s appointments, patients, and assigned colleagues with access shaped by their role."; readonly details: readonly ["Role-aware operational search", "Facility-scoped information", "Daily appointment and schedule views"]; readonly accent: "Facility Operations"; }]}
 * @example
 * const capabilities = value;
 */

const capabilities = [
    {
        number: '01',
        eyebrow: 'For Patients',
        title: 'Find a place to start.',
        description:
            'Search doctors and active care facilities, compare the available directory details, and find a service that fits your next step.',
        details: ['Doctor and facility search', 'Specialty and location context', 'Clear result details'],
        accent: 'Find Care',
    },
    {
        number: '02',
        eyebrow: 'For Patients',
        title: 'Plan your next visit.',
        description:
            'Choose an active facility and an available doctor schedule, request an appointment, then review or manage your visits in one place.',
        details: ['Schedule-aware booking', 'Appointment status and history', 'Conflict and cancellation guidance'],
        accent: 'Appointments',
    },
    {
        number: '03',
        eyebrow: 'For Care Teams',
        title: 'Work from the right facility context.',
        description:
            'Authorized teams can search the current facility’s appointments, patients, and assigned colleagues with access shaped by their role.',
        details: [
            'Role-aware operational search',
            'Facility-scoped information',
            'Daily appointment and schedule views',
        ],
        accent: 'Facility Operations',
    },
] as const;

/**
 * Renders the public overview of current MedQueue capabilities and clearly labels product direction.
 *
 * @returns The public Explore route with progressive capability sections.
 * @example
 * <Explore />
 */
export default function Explore() {
    /**
     * Stores current for the current UI state or rendering flow.
     * @type {import("../../api").Session | null}
     * @example
     * const current = value;
     */

    const current = session();

    /**
     * Stores workspace for the current UI state or rendering flow.
     * @type {"/admin" | "/patient"}
     * @example
     * const workspace = value;
     */

    const workspace = current ? portalPathForRole(current.role) : '/login';

    return (
        <PublicPortalLayout>
            <main className="relative isolate flex-1 overflow-clip bg-[#eaf7f4] text-ink">
                <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
                    <span className="explore-parallax-slow absolute -right-52 -top-48 block aspect-square w-[min(65vw,52rem)] rounded-full border border-teal-700/15 shadow-[0_0_0_5rem_rgba(153,246,228,.12),0_0_0_10rem_rgba(153,246,228,.09)]" />
                    <span className="explore-parallax-fast absolute -bottom-64 -left-44 block aspect-square w-[min(60vw,45rem)] rounded-full bg-[radial-gradient(circle,rgba(45,212,191,.16),rgba(45,212,191,0)_68%)]" />
                    <span className="explore-parallax-slow absolute inset-0 block bg-[linear-gradient(rgba(15,118,110,.045)_1px,transparent_1px),linear-gradient(90deg,rgba(15,118,110,.045)_1px,transparent_1px)] bg-[size:5rem_5rem] [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_72%,transparent)]" />
                </div>
                <div className="relative z-[1]">
                    <section className="relative mx-auto flex min-h-[min(88svh,820px)] max-w-7xl flex-col justify-center px-6 py-24 sm:px-10 lg:px-16">
                        <p className="font-mono text-xs font-bold uppercase tracking-[.22em] text-teal-800">
                            Explore MedQueue Flow
                        </p>
                        <h1 className="mt-6 max-w-4xl text-5xl font-extrabold leading-[1.08] tracking-tight text-teal-950 sm:text-6xl lg:text-7xl">
                            A clearer journey through care.
                        </h1>
                        <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-700 sm:text-xl">
                            From discovering a doctor to planning a visit, MedQueue Flow brings patients and authorized
                            care teams closer to the information they need.
                        </p>
                        <div className="mt-10 flex flex-wrap gap-3">
                            <a
                                href="#what-you-can-do"
                                className="rounded bg-clinical px-6 py-3 text-sm font-bold text-white hover:bg-teal-800"
                            >
                                See What You Can Do
                            </a>
                            {!current && (
                                <NavLink
                                    to="/register"
                                    className="rounded border border-teal-300 bg-white px-6 py-3 text-sm font-bold text-teal-900 hover:bg-teal-50"
                                >
                                    Create Care Account
                                </NavLink>
                            )}
                        </div>
                        <p className="mt-16 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[.18em] text-teal-800">
                            <span aria-hidden="true">↓</span> Scroll To Explore
                        </p>
                    </section>

                    <div
                        id="what-you-can-do"
                        className="relative scroll-mt-20 border-y border-teal-100 bg-white/80 px-6 py-5 text-center backdrop-blur-sm"
                    >
                        <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-teal-800">
                            Available Today · Connected By Design
                        </p>
                    </div>

                    {capabilities.map((capability, index) => (
                        <section
                            key={capability.number}
                            className={`mx-auto grid min-h-[72vh] max-w-7xl gap-10 px-6 py-20 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-20 lg:px-16 ${index % 2 ? 'lg:[&>div:first-child]:order-2' : ''}`}
                        >
                            <div
                                className="explore-card-reveal relative flex min-h-80 flex-col overflow-hidden rounded border border-teal-700/15 bg-gradient-to-br from-white/90 to-teal-100/80 p-8 shadow-[0_2rem_4rem_rgba(15,118,110,.08)] after:absolute after:-bottom-28 after:-right-20 after:aspect-square after:w-80 after:rounded-full after:border after:border-teal-700/20 after:shadow-[0_0_0_3rem_rgba(15,118,110,.045),0_0_0_6rem_rgba(15,118,110,.035)] after:content-['']"
                                aria-hidden="true"
                            >
                                <span className="font-mono text-xs font-bold uppercase tracking-[.2em] text-teal-800">
                                    {capability.eyebrow}
                                </span>
                                <span className="relative my-auto text-[clamp(7rem,18vw,13rem)] font-extrabold leading-none tracking-[-.08em] text-teal-700/20">
                                    {capability.number}
                                </span>
                                <span className="relative mt-auto inline-flex w-fit rounded border border-teal-200 bg-white/90 px-4 py-2 text-sm font-extrabold text-teal-900 shadow-sm">
                                    {capability.accent}
                                </span>
                            </div>
                            <div className="explore-copy-reveal">
                                <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-teal-800">
                                    {capability.eyebrow} / {capability.number}
                                </p>
                                <h2 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight text-teal-950 sm:text-4xl">
                                    {capability.title}
                                </h2>
                                <p className="mt-5 max-w-xl text-base leading-8 text-slate-700">
                                    {capability.description}
                                </p>
                                <ul className="mt-7 space-y-3">
                                    {capability.details.map((detail) => (
                                        <li
                                            key={detail}
                                            className="flex items-start gap-3 text-sm font-semibold text-slate-800"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-100 text-xs font-extrabold text-teal-800"
                                            >
                                                ✓
                                            </span>
                                            {detail}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </section>
                    ))}

                    <section className="border-y border-teal-100 bg-teal-950 px-6 py-20 text-white sm:px-10 lg:px-16">
                        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20">
                            <div>
                                <p className="font-mono text-xs font-bold uppercase tracking-[.2em] text-teal-200">
                                    What We Are Building Toward
                                </p>
                                <h2 className="mt-5 text-3xl font-extrabold leading-tight sm:text-4xl">
                                    A more connected care network.
                                </h2>
                            </div>
                            <div className="space-y-7 text-sm leading-7 text-teal-50/90 sm:text-base">
                                <p>
                                    Referral coordination between levels of care and broader network-capacity visibility
                                    are product goals, not services currently available in this portal.
                                </p>
                                <p>
                                    As those workflows are built, patient privacy and facility authorization remain part
                                    of the design—not optional extras.
                                </p>
                            </div>
                        </div>
                    </section>

                    <section className="px-6 py-20 text-center sm:px-10">
                        <p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-teal-800">
                            Your Next Step
                        </p>
                        <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold text-teal-950 sm:text-4xl">
                            Ready to find your path?
                        </h2>
                        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-700">
                            Open your care workspace to search, book, and stay on top of your appointments.
                        </p>
                        <div className="mt-8 flex flex-wrap justify-center gap-3">
                            <NavLink
                                to={workspace}
                                reloadDocument={workspace === '/admin'}
                                className="rounded bg-clinical px-6 py-3 text-sm font-bold text-white hover:bg-teal-800"
                            >
                                {current ? 'Open Workspace' : 'Sign In'}
                            </NavLink>
                            <NavLink
                                to="/"
                                className="rounded border border-teal-300 bg-white px-6 py-3 text-sm font-bold text-teal-900 hover:bg-teal-50"
                            >
                                Back To Home
                            </NavLink>
                        </div>
                    </section>
                </div>
            </main>
        </PublicPortalLayout>
    );
}
