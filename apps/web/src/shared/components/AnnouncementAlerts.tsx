import { useEffect, useState } from 'react';
import { IconX } from '@tabler/icons-react';
import { request, session } from '../../api.ts';
import { Alert } from './Alert.tsx';
import { type Announcement, AnnouncementTypeIcon } from './AnnouncementCard.tsx';

/** Shows currently active notice and emergency announcements at the top of a portal page. */
export function AnnouncementAlerts({ facilityId }: { facilityId?: string }) {
    const current = session();
    const currentRole = current?.role;
    const currentToken = current?.token;
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [activeFacilityId, setActiveFacilityId] = useState(facilityId);

    useEffect(() => {
        if (!currentToken || (currentRole !== 'root' && currentRole !== 'admin')) return;
        const controller = new AbortController();
        const query = activeFacilityId ? `?facilityId=${encodeURIComponent(activeFacilityId)}` : '';
        void request<{ data: Announcement[] }>(`/announcements/alerts${query}`, {
            token: currentToken,
            signal: controller.signal,
        })
            .then((result) => setAnnouncements(result.data))
            .catch(() => setAnnouncements([]));
        return () => controller.abort();
    }, [activeFacilityId, currentRole, currentToken]);

    useEffect(() => {
        if (!facilityId) return;
        const refreshFacility = () =>
            setActiveFacilityId(sessionStorage.getItem('medqueue_active_facility') ?? undefined);
        window.addEventListener('medqueue-facility-change', refreshFacility);
        return () => window.removeEventListener('medqueue-facility-change', refreshFacility);
    }, [facilityId]);

    const [markingId, setMarkingId] = useState<number | null>(null);
    const [markError, setMarkError] = useState('');
    const markRead = async (id: number) => {
        if (!currentToken || markingId !== null) return;
        const query = activeFacilityId ? `?facilityId=${encodeURIComponent(activeFacilityId)}` : '';
        setMarkingId(id);
        setMarkError('');
        try {
            await request(`/announcements/${id}/read${query}`, { method: 'POST', token: currentToken });
            setAnnouncements((items) => items.filter((announcement) => announcement.id !== id));
        } catch (cause) {
            setMarkError(cause instanceof Error ? cause.message : 'Unable to mark the alert as read.');
        } finally {
            setMarkingId(null);
        }
    };
    if (!announcements.length) return null;
    return (
        <div className="portal-alert-container mb-6 w-full space-y-3">
            {markError && (
                <p role="alert" className="text-sm font-semibold text-red-700">
                    {markError}
                </p>
            )}
            {announcements.map((announcement) => (
                <Alert
                    key={announcement.id}
                    variant={announcement.type === 'emergency' ? 'danger' : 'warning'}
                    title={announcement.title}
                    icon={<AnnouncementTypeIcon type={announcement.type} className="size-5" />}
                    action={
                        <button
                            type="button"
                            aria-label="Mark alert as read"
                            title="Mark as read"
                            disabled={markingId !== null}
                            onClick={() => void markRead(announcement.id)}
                            className="grid size-8 place-items-center rounded text-lg leading-none hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
                        >
                            <IconX aria-hidden="true" className="size-5" />
                        </button>
                    }
                >
                    <span className="mr-3">{announcement.typeDescription}</span>
                </Alert>
            ))}
        </div>
    );
}
