import type { FacilityOption } from './facilityLocation';

/**
 * Defines the facility Context Snapshot type.
 * @example
 * const value: FacilityContextSnapshot = undefined as FacilityContextSnapshot;
 */

type FacilityContextSnapshot = {
    /**
     * Represents token.
     * @type {string}
     * @example
     * token: undefined
     */

    token: string;

    /**
     * Represents facilities.
     * @type {FacilityOption[]}
     * @example
     * facilities: undefined
     */

    facilities: FacilityOption[];
};

let cachedFacilityContext: FacilityContextSnapshot | null = null;

/** Returns the signed-in user's most recently authorized facilities for a stable sidebar remount. */
export function getCachedFacilityContext(token: string | undefined) {
    /**
     * Stores snapshot for the current module operation.
     * @type {FacilityContextSnapshot | null}
     * @example
     * const snapshot = value;
     */

    const snapshot = cachedFacilityContext;
    if (!snapshot || snapshot.token !== token) return [];
    return snapshot.facilities;
}

/** Retains the latest authorized facility response only for the current browser session. */
export function cacheFacilityContext(token: string, facilities: FacilityOption[]) {
    cachedFacilityContext = { token, facilities };
}
