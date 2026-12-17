import { useNavigate } from 'react-router-dom';
import { TabbedUi } from '../../shared/components/TabbedUi.tsx';

type FacilityManagementTab = 'facilities' | 'types';

const tabs = [
    { value: 'facilities', label: 'Facilities' },
    { value: 'types', label: 'Facility Types' },
] as const;

/** Switches between the root facility directory and its shared type catalog. */
export default function RootFacilityManagementTabs({ value }: { value: FacilityManagementTab }) {
    const navigate = useNavigate();

    return (
        <TabbedUi
            id="root-facility-management"
            label="Facility management"
            items={tabs}
            value={value}
            onChange={(nextValue) =>
                navigate(nextValue === 'facilities' ? '/root/facilities' : '/root/facilities/types')
            }
        />
    );
}
