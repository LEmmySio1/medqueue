import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronRight } from '@tabler/icons-react';
import { loadAppointmentChangeProposals, loadReferrals, loadUpcomingPatientVisits } from '../../api';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { formatDisplayDateTime } from '../../utils/dateTime';
import { patientCanRespondToProposal, patientProposalAction } from '../../utils/patientVisitActions';

const previewLimit = 3;
const appointmentsPath = '/patient/appointments';
const referralsPath = '/patient/referrals';
const changesPath = '/patient/appointment-changes';
const linkFocus =
    'rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';

type OverviewRow = {
    id: string;
    title: string;
    detail?: string;
    path: string;
    group: 'appointments' | 'referrals' | 'appointment changes';
};

function OverviewList({ title, rows }: { title: string; rows: OverviewRow[] }) {
    if (!rows.length) return null;
    const more = new Set(rows.slice(previewLimit).map((row) => row.group));
    const routes = { appointments: appointmentsPath, referrals: referralsPath, 'appointment changes': changesPath };

    return (
        <div className="min-w-0 rounded border border-[var(--portal-border)] px-3">
            <h3 className="px-1 py-3 text-sm font-bold">{title}</h3>
            <ul className="divide-y divide-[var(--portal-border)] border-t border-[var(--portal-border)]">
                {rows.slice(0, previewLimit).map((row) => (
                    <li key={row.id}>
                        <Link
                            to={row.path}
                            className={`${linkFocus} group flex min-h-11 items-center justify-between gap-2 px-1 py-2 text-sm`}
                        >
                            <span className="min-w-0">
                                <span className="block break-words font-semibold tabular-nums text-[var(--portal-accent,var(--color-clinical))] group-hover:underline">
                                    {row.title}
                                </span>
                                {row.detail && (
                                    <span className="block break-words text-xs text-[var(--portal-muted-text)]">
                                        {row.detail}
                                    </span>
                                )}
                            </span>
                            <IconChevronRight
                                aria-hidden="true"
                                className="size-4 shrink-0 text-[var(--portal-muted-text)]"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
            {more.size > 0 && (
                <div className="flex flex-wrap gap-x-3 border-t border-[var(--portal-border)]">
                    {[...more].map((group) => (
                        <Link
                            key={group}
                            to={routes[group]}
                            className={`${linkFocus} inline-flex min-h-10 items-center px-1 text-xs font-semibold text-[var(--portal-accent,var(--color-clinical))] underline underline-offset-4`}
                        >
                            View all {group}
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}

/** Summarizes upcoming visits and decisions for the signed-in patient. @example <PatientVisitOverview token={token} /> */
export default function PatientVisitOverview({ token }: { token: string }) {
    const [overview, setOverview] = useState<{
        visits: Awaited<ReturnType<typeof loadUpcomingPatientVisits>>['data'];
        referrals: Awaited<ReturnType<typeof loadReferrals>>['data'];
        changes: Awaited<ReturnType<typeof loadAppointmentChangeProposals>>['data'];
        incomplete: boolean;
    } | null>(null);
    const [refresh, setRefresh] = useState(0);
    useRealtimeInvalidation(() => setRefresh((n) => n + 1));

    useEffect(() => {
        const controller = new AbortController();
        void Promise.allSettled([
            loadUpcomingPatientVisits(token, controller.signal),
            loadReferrals(token, undefined, controller.signal),
            loadAppointmentChangeProposals(token, undefined, controller.signal),
        ]).then(([visits, referrals, changes]) => {
            if (controller.signal.aborted) return;
            setOverview({
                visits: visits.status === 'fulfilled' ? visits.value.data : [],
                referrals: referrals.status === 'fulfilled' ? referrals.value.data : [],
                changes: changes.status === 'fulfilled' ? changes.value.data : [],
                incomplete: [visits, referrals, changes].some((result) => result.status === 'rejected'),
            });
        });
        return () => controller.abort();
    }, [token, refresh]);

    if (!overview) return null;
    const visitRows = (status: 'confirmed' | 'pending'): OverviewRow[] =>
        overview.visits
            .filter((visit) => visit.status === status)
            .map((visit) => ({
                id: `visit-${visit.id}`,
                title: formatDisplayDateTime(visit.appointmentDate, visit.appointmentTime),
                detail: visit.facilityName,
                path: visit.referenceCode
                    ? `${appointmentsPath}/${encodeURIComponent(visit.referenceCode)}`
                    : appointmentsPath,
                group: 'appointments',
            }));
    const confirmed = visitRows('confirmed');
    const waiting: OverviewRow[] = [
        ...visitRows('pending'),
        ...overview.changes
            .filter((change) => patientProposalAction(change) === 'Waiting for doctor')
            .map((change): OverviewRow => ({
                id: `change-${change.id}`,
                title: 'Time change awaiting doctor',
                detail: change.facility,
                path: changesPath,
                group: 'appointment changes',
            })),
        ...overview.referrals
            .filter(
                (referral) =>
                    referral.status === 'pending' && referral.patient_accepted_at && !referral.doctor_accepted_at,
            )
            .map((referral): OverviewRow => ({
                id: `referral-${referral.id}`,
                title: 'Referral awaiting doctor',
                detail: referral.destinationFacility,
                path: referralsPath,
                group: 'referrals',
            })),
    ];
    const actions: OverviewRow[] = [
        ...overview.changes.filter(patientCanRespondToProposal).map((change): OverviewRow => ({
            id: `change-${change.id}`,
            title: 'Review appointment change',
            detail: formatDisplayDateTime(change.date, change.time),
            path: changesPath,
            group: 'appointment changes',
        })),
        ...overview.referrals
            .filter((referral) => referral.status === 'pending' && !referral.patient_accepted_at)
            .map((referral): OverviewRow => ({
                id: `referral-${referral.id}`,
                title: 'Review referral',
                detail: referral.destinationFacility,
                path: referralsPath,
                group: 'referrals',
            })),
        ...overview.referrals
            .filter(
                (referral) =>
                    referral.status === 'accepted' &&
                    referral.facility_id !== referral.destination_facility_id &&
                    !referral.destination_appointment_id,
            )
            .map((referral): OverviewRow => ({
                id: `referral-${referral.id}`,
                title: 'Book referred visit',
                detail: referral.destinationFacility,
                path: referralsPath,
                group: 'referrals',
            })),
    ];
    const hasRows = confirmed.length > 0 || waiting.length > 0 || actions.length > 0;
    if (!hasRows && !overview.incomplete) return null;

    return (
        <section
            aria-labelledby="patient-visit-overview"
            className="mt-6 space-y-3 rounded border border-[var(--portal-border)] bg-[var(--portal-surface)] p-4"
        >
            <h2 id="patient-visit-overview" className="text-balance text-lg font-bold">
                Your visits and next steps
            </h2>
            {hasRows && (
                <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
                    <OverviewList title="Upcoming confirmed" rows={confirmed} />
                    <OverviewList title="Waiting for confirmation" rows={waiting} />
                    <OverviewList title="Action needed" rows={actions} />
                </div>
            )}
            {overview.incomplete && (
                <p role="status" className="text-sm text-[var(--portal-muted-text)]">
                    Some visit updates could not be loaded.
                </p>
            )}
        </section>
    );
}
