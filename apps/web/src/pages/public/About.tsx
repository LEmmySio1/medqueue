import { NavLink } from 'react-router-dom';
import PublicPortalLayout from '../../shared/layouts/PublicPortalLayout';

/** Explains how MedQueue Flow supports safer, more connected care coordination. @example <About /> */
export default function About() {
    return (
        <PublicPortalLayout>
            <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-12 sm:py-16 lg:px-12">
                <section className="grid gap-10 rounded-[1.5rem] border border-teal-950/10 bg-[linear-gradient(135deg,#f4fffc,#e1f5f0)] p-7 shadow-sm sm:p-10 lg:grid-cols-[1.15fr_.85fr] lg:items-end">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            About MedQueue Flow
                        </p>
                        <h1 className="mt-3 max-w-3xl text-balance text-4xl font-extrabold leading-tight text-teal-950 sm:text-5xl">
                            Care coordination should feel connected, not confusing.
                        </h1>
                        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-700">
                            MedQueue Flow is a care coordination portal built to help patients find participating
                            services, arrange appointments, and understand their next step—while giving authorized care
                            teams the timely information they need to support each handoff.
                        </p>
                    </div>
                    <aside className="rounded-2xl border border-white bg-white/90 p-6 shadow-sm">
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Our focus</p>
                        <p className="mt-3 text-xl font-extrabold leading-7 text-teal-950">
                            Clear pathways between people, services, and care teams.
                        </p>
                    </aside>
                </section>
                <section className="grid gap-5 py-12 md:grid-cols-3">
                    {[
                        ['For patients', 'Find care options, manage appointments, and keep your care journey moving.'],
                        [
                            'For care teams',
                            'Coordinate work through role-authorized tools that respect facility and patient boundaries.',
                        ],
                        [
                            'For networks',
                            'Support timely care handoffs across participating hospitals, RHUs, barangay clinics, and other care sites.',
                        ],
                    ].map(([title, copy]) => (
                        <article
                            key={title}
                            className="self-start rounded border border-slate-200 bg-white p-6 shadow-sm"
                        >
                            <h2 className="text-lg font-extrabold text-teal-950">{title}</h2>
                            <p className="mt-3 leading-7 text-slate-700">{copy}</p>
                        </article>
                    ))}
                </section>
                <section className="rounded-[1.5rem] border border-teal-200 bg-teal-50 p-7 sm:p-9">
                    <h2 className="text-2xl font-extrabold text-teal-950">
                        Built around privacy and accountable access
                    </h2>
                    <p className="mt-3 max-w-3xl leading-7 text-slate-700">
                        MedQueue Flow is not a replacement for emergency services or professional clinical advice. It is
                        a secure coordination experience: patients access their own records, facility teams work within
                        their active assignments, and network oversight remains separately authorized.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                        <NavLink
                            to="/find-care"
                            className="rounded bg-clinical px-5 py-3 text-sm font-bold text-white transition hover:bg-teal-800"
                        >
                            Find care
                        </NavLink>
                        <NavLink
                            to="/privacy"
                            className="rounded border border-teal-200 bg-white px-5 py-3 text-sm font-bold text-teal-800 transition hover:bg-teal-100"
                        >
                            Read our privacy policy
                        </NavLink>
                    </div>
                </section>
            </main>
        </PublicPortalLayout>
    );
}
