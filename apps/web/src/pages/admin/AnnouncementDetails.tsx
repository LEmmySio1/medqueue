import { AnnouncementDetails } from '../../shared/components/AnnouncementDetails.tsx';
import { session } from '../../api.ts';

/** Facility-scoped announcement detail route. */
export default function AdminAnnouncementDetails() {
    const isRoot = session()?.role === 'root';
    return (
        <AnnouncementDetails scope={isRoot ? 'root' : 'admin'} backPath="/announcements" activeFacilityOnly={isRoot} />
    );
}
