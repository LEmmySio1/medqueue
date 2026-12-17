import { NavLink } from 'react-router-dom';
import { IconCompass, IconLogin, IconSearch } from '@tabler/icons-react';
import { session } from '../../api';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';
import { portalPathForRole } from './portal';

/** Displays the public MedQueue Flow landing page. @example <Home /> */
export default function Home() {
    const current = session();

    return (
        <PublicPortalLayout>
            <main className="flex flex-1 flex-col">
                <section className="relative mx-auto grid w-full max-w-7xl flex-1 gap-12 overflow-hidden px-6 py-16 sm:px-10 sm:py-20 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:px-12">
                    <div>
                        <p className="inline-flex items-center gap-2 rounded-full border border-teal-700/15 bg-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-800 shadow-sm">
                            <span className="size-1.5 rounded-full bg-teal-500" aria-hidden="true" /> Care that connects
                        </p>
                        <h1 className="mt-6 max-w-3xl text-balance text-5xl font-extrabold leading-[1.04] tracking-tight text-teal-950 sm:text-6xl lg:text-7xl">
                            A clearer route to the right care.
                        </h1>
                        <p className="mt-6 max-w-xl text-lg leading-8 text-slate-700 sm:text-xl">
                            MedQueue Flow is designed to connect patients, providers, and care teams across hospitals,
                            RHUs, barangay clinics, and other care sites—so people can find services, coordinate next
                            steps, and plan care with greater confidence.
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <NavLink
                                to="/explore"
                                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-teal-700"
                            >
                                <IconCompass aria-hidden="true" className="size-4" />
                                Explore Capabilities
                            </NavLink>
                            <NavLink
                                to="/find-care"
                                className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-sky-900/15 transition hover:-translate-y-0.5 hover:bg-sky-800"
                            >
                                <IconSearch aria-hidden="true" className="size-4" />
                                Start Searching
                            </NavLink>
                            {current ? (
                                <NavLink
                                    to={portalPathForRole(current.role)}
                                    reloadDocument={portalPathForRole(current.role) === '/admin'}
                                    className="inline-flex items-center gap-2 rounded-lg bg-clinical px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-teal-800"
                                >
                                    <IconCompass aria-hidden="true" className="size-4" />
                                    Go To Portal
                                </NavLink>
                            ) : (
                                <NavLink
                                    to="/login"
                                    className="inline-flex items-center gap-2 rounded-lg bg-clinical px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-teal-800"
                                >
                                    <IconLogin aria-hidden="true" className="size-4" />
                                    Sign In
                                </NavLink>
                            )}
                        </div>
                    </div>
                    <div className="relative overflow-hidden rounded-[1.75rem] border border-white bg-white/90 p-5 shadow-[0_2rem_5rem_rgba(15,118,110,.15)] backdrop-blur sm:p-7">
                        <div className="flex items-center justify-between">
                            <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                                Your care pathway
                            </p>
                            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800">
                                In view
                            </span>
                        </div>
                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                            <article className="rounded-2xl border border-teal-100 bg-teal-50/70 p-4">
                                <p className="text-2xl text-teal-700">01</p>
                                <h2 className="mt-3 font-bold text-teal-950">Find Care</h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Discover specialists and services across hospitals, RHUs, barangay clinics, and
                                    more.
                                </p>
                            </article>
                            <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                                <p className="text-2xl text-teal-700">02</p>
                                <h2 className="mt-3 font-bold text-teal-950">Care Coordination</h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Designed to keep care handoffs visible from primary care to higher-level facilities.
                                </p>
                            </article>
                            <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                                <p className="text-2xl text-teal-700">03</p>
                                <h2 className="mt-3 font-bold text-teal-950">Network Capacity</h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Designed to give authorized teams a timely view of appointments and available
                                    capacity.
                                </p>
                            </article>
                            <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                                <p className="text-2xl text-teal-700">04</p>
                                <h2 className="mt-3 font-bold text-teal-950">Care Continuity</h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Give patients a clearer route from finding care to their next appointment.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
