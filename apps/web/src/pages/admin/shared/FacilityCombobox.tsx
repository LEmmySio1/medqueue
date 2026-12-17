import SearchableDropdown from '../../../shared/components/SearchableDropdown.tsx';
import { displayLocation, type FacilityOption } from './facilityLocation';

/** Searchable facility selector shared by admin and patient workflows. */
export default function FacilityCombobox({
    facilities,
    value,
    onChange,
    showAddress = true,
    showSelectedAddress = showAddress,
    placement = 'auto',
    align = 'auto',
    searchPlaceholder = 'Search By Facility Name Or Address',
}: {
    /**
     * Represents facilities.
     * @type {FacilityOption[]}
     * @example
     * facilities: undefined
     */

    facilities: FacilityOption[];

    /**
     * Represents value.
     * @type {string}
     * @example
     * value: undefined
     */

    value: string;

    /**
     * Represents on Change.
     * @type {(value: string) => void}
     * @example
     * onChange: undefined
     */

    onChange: (value: string) => void;

    /**
     * Represents show Address.
     * @type {boolean | undefined}
     * @example
     * showAddress: undefined
     */

    showAddress?: boolean;

    /**
     * Represents show Selected Address.
     * @type {boolean | undefined}
     * @example
     * showSelectedAddress: undefined
     */

    showSelectedAddress?: boolean;

    /**
     * Represents placement.
     * @type {"up" | "down" | "auto" | undefined}
     * @example
     * placement: undefined
     */

    placement?: 'up' | 'down' | 'auto';

    /**
     * Represents align.
     * @type {"auto" | "left" | "right" | undefined}
     * @example
     * align: undefined
     */

    align?: 'auto' | 'left' | 'right';

    /**
     * Represents search Placeholder.
     * @type {string | undefined}
     * @example
     * searchPlaceholder: undefined
     */

    searchPlaceholder?: string;
}) {
    return (
        <SearchableDropdown
            options={facilities.map((facility) => ({
                value: String(facility.id),
                label: facility.name,
                description: showAddress ? `Location: ${displayLocation(facility)}` : undefined,
                selectedDescription: showSelectedAddress ? displayLocation(facility) : '',
                searchText: `${facility.address ?? ''} ${facility.cityMunicipality ?? ''} ${facility.province ?? ''}`,
            }))}
            value={value}
            onChange={onChange}
            placeholder="Choose A Facility"
            searchPlaceholder={searchPlaceholder}
            placement={placement}
            align={align}
        />
    );
}
