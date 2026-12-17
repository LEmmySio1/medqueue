import FacilityDetailPage from '../../shared/components/FacilityDetailPage.tsx';
/** Shows a database-wide facility record to root users. */
export default function RootFacility() {
    return <FacilityDetailPage scope="root" />;
}
