import { formatDisplayInstantDateTime } from '../../utils/dateTime';

/** Shows recorded milestones only; legacy events are never inferred from updated_at. */
export default function AppointmentTimeline({ details }: { details: Record<string, unknown> }) {
    const milestones = [
        ['Requested', 'requestedAt'],
        ['Arrived', 'arrivedAt'],
        ['Intake first recorded', 'intakeRecordedAt'],
        ['Consultation started', 'consultationStartedAt'],
        ['Consultation completed', 'consultationCompletedAt'],
        ['Cancelled', 'cancelledAt'],
    ]
        .flatMap(([label, key]) =>
            typeof details[key] === 'string' && Number.isFinite(Date.parse(details[key] as string))
                ? [{ label, time: details[key] as string }]
                : [],
        )
        .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
    if (!milestones.length) return null;
    return (
        <section aria-label="Visit timeline" className="my-5 rounded border border-slate-200 bg-white p-4">
            <h2 className="text-balance font-bold text-slate-900">Visit timeline</h2>
            <p className="mt-1 text-sm text-slate-600">
                Recorded events only. Confirmation and other historical events may not have a recorded time.
            </p>
            <ol className="mt-3 grid gap-3 sm:grid-cols-2">
                {milestones.map((event) => (
                    <li key={event.label} className="border-l-2 border-teal-600 pl-3 text-sm">
                        <p className="font-semibold">{event.label}</p>
                        <time dateTime={event.time} className="tabular-nums text-slate-600">
                            {formatDisplayInstantDateTime(event.time)}
                        </time>
                        {event.label === 'Intake first recorded' && typeof details.vitalsRecordedBy === 'string' && (
                            <p className="text-slate-600">{details.vitalsRecordedBy}</p>
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
