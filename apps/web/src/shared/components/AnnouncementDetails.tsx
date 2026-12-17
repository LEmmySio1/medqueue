import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { request, session } from '../../api.ts';
import { formatDisplayInstantDateTime } from '../../utils/dateTime.ts';
import {
    AnnouncementCard,
    AnnouncementScopeBadge,
    AnnouncementTypeIcon,
    type Announcement,
} from './AnnouncementCard.tsx';
import { LoadingState } from './LoadingState.tsx';
import { Notice } from './Notice.tsx';

/** Displays one protected announcement with its complete sanitized content. */
export function AnnouncementDetails({
    scope,
    backPath = scope === 'root' ? '/root/announcements' : '/announcements',
    activeFacilityOnly = false,
}: {
    scope: 'admin' | 'root';
    /** Browser route used to return to the list; it may differ from the API authorization scope. */
    backPath?: string;
    /** Keeps a root account in the administrator portal's active facility read scope. */
    activeFacilityOnly?: boolean;
}) {
    const { announcementId } = useParams();
    const current = session()!;
    const [announcement, setAnnouncement] = useState<Announcement | null>(null);
    const [error, setError] = useState('');
    const apiBase = scope === 'root' ? '/root/announcements' : '/admin/announcements';

    useEffect(() => {
        const id = Number(announcementId);
        if (!Number.isSafeInteger(id) || id <= 0) {
            setError('Announcement not found.');
            return;
        }
        const facilityId =
            scope === 'admin' || activeFacilityOnly ? (sessionStorage.getItem('medqueue_active_facility') ?? '') : '';
        if ((scope === 'admin' || activeFacilityOnly) && !facilityId) {
            setError('Choose an active facility before viewing an announcement.');
            return;
        }
        const queryParameters = new URLSearchParams();
        if (facilityId) queryParameters.set('facilityId', facilityId);
        const query = queryParameters.size ? `?${queryParameters.toString()}` : '';
        void request<{ data: Announcement }>(`${apiBase}/${id}${query}`, { token: current.token })
            .then((result) => setAnnouncement(result.data))
            .catch((caught) => setError(caught instanceof Error ? caught.message : 'Unable to load the announcement.'));
    }, [activeFacilityOnly, announcementId, apiBase, current.token, scope]);

    return (
        <section className="space-y-6">
            <Link
                to={backPath}
                className="inline-flex items-center gap-2 rounded border border-slate-700 bg-slate-700 px-3 py-2 text-sm font-bold text-white shadow-sm hover:border-slate-800 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
                <span aria-hidden="true">←</span> Back to announcements
            </Link>
            {error && <Notice tone="danger">{error}</Notice>}
            {!error && !announcement && <LoadingState label="Loading announcement" />}
            {announcement && (
                <>
                    <header className="rounded-xl border border-teal-100 bg-teal-50 p-6 shadow-sm">
                        <div className="flex flex-wrap items-start gap-4">
                            <div className="grid size-12 place-items-center rounded-full bg-white text-teal-800 shadow-sm">
                                <AnnouncementTypeIcon type={announcement.type} className="size-6" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-bold text-teal-800">{announcement.typeName}</p>
                                    <AnnouncementScopeBadge announcement={announcement} />
                                </div>
                                <h1 className="mt-1 text-balance text-3xl font-extrabold text-slate-950">
                                    {announcement.title}
                                </h1>
                                <p className="mt-3 text-pretty text-sm text-slate-600">
                                    Published {formatDisplayInstantDateTime(announcement.publishedAt)}
                                    {announcement.facilityName
                                        ? ` for ${announcement.facilityName}`
                                        : ' for the MedQueue Flow network'}
                                </p>
                            </div>
                        </div>
                    </header>
                    <AnnouncementCard announcement={announcement} token={current.token} />
                </>
            )}
        </section>
    );
}
