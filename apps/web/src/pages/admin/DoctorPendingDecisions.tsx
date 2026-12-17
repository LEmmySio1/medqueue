import { Link } from 'react-router-dom';
import { IconChevronRight } from '@tabler/icons-react';

/** Lists decisions awaiting the doctor at the active facility. @example <DoctorPendingDecisions summary={{ referrals: 1, changes: 0 }} /> */
export default function DoctorPendingDecisions({ summary }: { summary?: { referrals: number; changes: number } }) {
    if (!summary || (!summary.referrals && !summary.changes)) return null;
    const rows = [
        { count: summary.referrals, label: 'Incoming referral', path: '/referrals' },
        { count: summary.changes, label: 'Appointment change', path: '/appointment-changes' },
    ].filter(({ count }) => count > 0);

    return (
        <section
            aria-labelledby="doctor-action-needed"
            className="mt-7 rounded-lg border border-slate-200 bg-white shadow-sm"
        >
            <header className="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <h2 id="doctor-action-needed" className="text-balance font-extrabold text-slate-900">
                    Action needed
                </h2>
                <p className="mt-1 text-sm text-slate-500">Decisions awaiting your response at this facility.</p>
            </header>
            {rows.length > 0 && (
                <ul className="divide-y divide-[var(--portal-border)]">
                    {rows.map(({ count, label, path }) => (
                        <li key={path}>
                            <Link
                                to={path}
                                className="group flex min-h-11 items-center justify-between gap-3 px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700"
                            >
                                <span className="text-[var(--portal-accent,var(--color-clinical))] group-hover:underline">
                                    {count} {label.toLowerCase()}
                                    {count === 1 ? '' : 's'} to review
                                </span>
                                <IconChevronRight
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-[var(--portal-muted-text)]"
                                />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
