import { AnnouncementManagement } from '../../shared/components/AnnouncementManagement.tsx';
import { session } from '../../api.ts';

/** Facility administrator workspace for creating and scheduling announcements. */
export default function Announcements() {
    const isRoot = session()?.role === 'root';
    return (
        <AnnouncementManagement
            scope={isRoot ? 'root' : 'admin'}
            detailPath="/announcements"
            activeFacilityOnly={isRoot}
        />
    );
}
