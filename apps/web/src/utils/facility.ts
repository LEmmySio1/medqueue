import type { FacilityOption } from '../pages/admin/shared/facilityLocation';

const facilityNameOrder = new Intl.Collator('en-PH', { numeric: true, sensitivity: 'base' });
const startsWithDigit = /^\d/;

/** Sorts facility names alphabetically, then digit-led names, with natural numbering in both groups. */
export function compareFacilityNames(first: { name: string }, second: { name: string }): number {
    const firstName = first.name.trim();
    const secondName = second.name.trim();
    const groupOrder = Number(startsWithDigit.test(firstName)) - Number(startsWithDigit.test(secondName));
    return groupOrder || facilityNameOrder.compare(firstName, secondName);
}

/**
 * Performs the facility Search Text operation.
 * @param facility - FacilityOption, used as input for facility.
 * @returns (facility: FacilityOption) => string, the result of the operation.
 * @example
 * facilitySearchText()
 */

const facilitySearchText = (facility: FacilityOption) =>
    `${facility.name ?? ''} ${facility.address ?? ''} ${facility.cityMunicipality ?? ''}`.trim();

/** Filters facilities by name, address, or city/municipality for combobox search. */
export function filterFacilities(facilities: FacilityOption[], query: string) {
    /**
     * Stores term for the current module operation.
     * @type {string}
     * @example
     * const term = value;
     */

    const term = query.trim().toLowerCase();
    if (!term) return facilities;
    return facilities.filter((facility) => facilitySearchText(facility).toLowerCase().includes(term));
}
