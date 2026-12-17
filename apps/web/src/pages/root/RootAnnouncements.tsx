import { AnnouncementManagement } from '../../shared/components/AnnouncementManagement.tsx';

/** Network administrator workspace for network-wide and facility-targeted announcements. */
export default function RootAnnouncements() {
    return <AnnouncementManagement scope="root" />;
}
