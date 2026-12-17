import { IconBuildingHospital } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadPreviouslyVisitedFacilities } from '../../api';
import { Notice } from '../../shared/components';

/** Shows shortcuts to facilities from completed visits. @example <PreviouslyVisitedFacilities token={token} onBook={openBooking} /> */
export default function PreviouslyVisitedFacilities({
    token,
    onBook,
}: {
    token: string;
    onBook: (facilityId: number) => void;
}) {
    const [facilities, setFacilities] = useState<Array<{ id: number; name: string }>>([]);
    const [error, setError] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        loadPreviouslyVisitedFacilities(token, controller.signal)
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                setFacilities(data);
                setError(false);
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setFacilities([]);
                setError(true);
            });
        return () => controller.abort();
    }, [token]);

    if (error) return <Notice tone="warning">Unable to load your previously visited facilities.</Notice>;
    if (!facilities.length) return null;

    return (
        <section
            className="mt-6 rounded border border-[var(--portal-border)] bg-[var(--portal-surface)] shadow-sm"
            aria-labelledby="previously-visited-facilities"
        >
            <h2
                id="previously-visited-facilities"
                className="border-b border-[var(--portal-border)] px-4 py-3 text-lg font-bold text-balance sm:px-5"
            >
                Previously Visited Facilities
            </h2>
            <ul className="divide-y divide-[var(--portal-border)]">
                {facilities.map((facility) => (
                    <li
                        key={facility.id}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5"
                    >
                        <Link
                            to={`/patient/our-network/facility/${facility.id}`}
                            className="inline-flex min-w-0 max-w-full items-center gap-3 rounded font-semibold text-[var(--portal-accent,var(--color-clinical))] hover:underline focus-visible:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                        >
                            <span className="grid size-9 shrink-0 place-items-center rounded bg-clinical/10">
                                <IconBuildingHospital size={18} aria-hidden="true" />
                            </span>
                            <span className="min-w-0 break-words">{facility.name}</span>
                        </Link>
                        <button
                            type="button"
                            aria-label={`Book at ${facility.name}`}
                            className="min-h-10 shrink-0 rounded bg-clinical px-3 text-sm font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                            onClick={() => onBook(facility.id)}
                        >
                            Book now
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
