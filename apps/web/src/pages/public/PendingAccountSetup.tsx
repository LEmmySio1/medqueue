import { NavLink } from 'react-router-dom';
import { IconBuildingHospital, IconMail, IconShieldCheck } from '@tabler/icons-react';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

/** Explains why a facility-scoped account cannot enter an operational portal until an assignment is active. */
export default function PendingAccountSetup() {
    return (
        <PublicPortalLayout>
            <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-6 py-12 sm:px-10 sm:py-16 lg:px-12">
                <section className="grid w-full overflow-hidden rounded-[1.5rem] border border-teal-950/10 bg-white shadow-[0_1.5rem_3rem_rgba(15,118,110,.08)] lg:grid-cols-[.85fr_1.15fr]">
                    <div className="bg-[linear-gradient(145deg,#073b3a,#0f766e)] p-8 text-white sm:p-12">
                        <span className="grid size-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                            <IconBuildingHospital aria-hidden="true" className="size-7" />
                        </span>
                        <p className="mt-8 font-mono text-xs uppercase tracking-[.18em] text-teal-100">
                            Account access
                        </p>
                        <h1 className="mt-3 text-balance text-4xl font-extrabold leading-tight sm:text-5xl">
                            Your workspace is almost ready.
                        </h1>
                        <p className="mt-6 max-w-md text-base leading-7 text-teal-50 sm:text-lg">
                            Your account has been created, but it has not yet been assigned to an active facility.
                        </p>
                    </div>
                    <div className="p-8 sm:p-12">
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            Pending account setup
                        </p>
                        <h2 className="mt-3 text-2xl font-extrabold text-teal-950 sm:text-3xl">
                            Contact your administrator to finish setup.
                        </h2>
                        <p className="mt-4 max-w-xl leading-7 text-slate-600">
                            An administrator needs to assign your account to a facility before you can access
                            operational tools. This keeps facility information available only to authorized care teams.
                        </p>
                        <div className="mt-8 grid gap-4 sm:grid-cols-2">
                            <article className="rounded-xl border border-teal-100 bg-teal-50/60 p-5">
                                <IconShieldCheck aria-hidden="true" className="size-6 text-teal-700" />
                                <h3 className="mt-4 font-extrabold text-teal-950">Access stays protected</h3>
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                    Facility assignment is required before operational access is available.
                                </p>
                            </article>
                            <article className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                                <IconMail aria-hidden="true" className="size-6 text-teal-700" />
                                <h3 className="mt-4 font-extrabold text-slate-900">Need help?</h3>
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                    Contact your facility administrator or the MedQueue Flow support team.
                                </p>
                            </article>
                        </div>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <NavLink
                                to="/contact"
                                className="rounded bg-teal-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                Contact support
                            </NavLink>
                            <NavLink
                                to="/logout"
                                className="rounded border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            >
                                Sign out
                            </NavLink>
                        </div>
                    </div>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
