/**
 * Defines the facility Option type.
 * @example
 * const value: FacilityOption = undefined as FacilityOption;
 */
export type FacilityOption = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents name.
     * @type {string}
     * @example
     * name: undefined
     */

    name: string;

    /**
     * Represents address.
     * @type {string | null | undefined}
     * @example
     * address: undefined
     */

    address?: string | null;

    /**
     * Represents city Municipality.
     * @type {string | null | undefined}
     * @example
     * municipality: undefined
     */

    cityMunicipality?: string | null;

    /**
     * Represents province.
     * @type {string | null | undefined}
     * @example
     * province: undefined
     */

    province?: string | null;
};

/** Builds a concise facility location without repeating municipality/city text already contained in the address. */
export const displayLocation = (facility: FacilityOption) => {
    /**
     * Stores address for the current module operation.
     * @type {string | undefined}
     * @example
     * const address = value;
     */

    const address = facility.address?.trim();

    /**
     * Stores municipality Or City for the current module operation.
     * @type {string | undefined}
     * @example
     * const municipalityOrCity = value;
     */

    const municipalityOrCity = facility.cityMunicipality?.trim();

    /**
     * Stores province for the current module operation.
     * @type {string | undefined}
     * @example
     * const province = value;
     */

    const province = facility.province?.trim();
    if (address) {
        /**
         * Stores contains Locality for the current module operation.
         * @type {boolean | "" | undefined}
         * @example
         * const containsLocality = value;
         */

        const containsLocality =
            municipalityOrCity && address.toLocaleLowerCase().includes(municipalityOrCity.toLocaleLowerCase());
        return containsLocality ? address : [address, municipalityOrCity].filter(Boolean).join(', ');
    }
    return (
        [municipalityOrCity, province]
            .filter((part, index, parts) => part && parts.indexOf(part) === index)
            .join(', ') || 'Location Unavailable'
    );
};
