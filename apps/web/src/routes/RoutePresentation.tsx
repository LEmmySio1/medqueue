import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LoadingState } from '../shared/components';
import { pageTitleFor } from './pagePresentation';
import { listenForRoutePresentation } from './routePresentationEvents';

/**
 * Announces and briefly covers every in-app URL transition while updating the browser title.
 *
 * @example
 * <RoutePresentation />
 */
export function RoutePresentation() {
    /**
     * Stores location for the current UI state or rendering flow.
     * @type {import("react-router-dom").Location<any>}
     * @example
     * const location = value;
     */

    const location = useLocation();

    /**
     * Stores route Key for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const routeKey = value;
     */

    const routeKey = `${location.pathname}${location.search}${location.hash}`;

    /**
     * Stores previous Route Key for the current UI state or rendering flow.
     * @type {import("react").RefObject<string | null>}
     * @example
     * const previousRouteKey = value;
     */

    const previousRouteKey = useRef<string | null>(null);

    /**
     * Stores [is Loading, set Is Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [isLoading, setIsLoading] = value;
     */

    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        /**
         * Performs the show Preloader operation.
         * @returns () => void, the result of the operation.
         * @example
         * showPreloader()
         */

        const showPreloader = () => setIsLoading(true);
        return listenForRoutePresentation(showPreloader);
    }, []);

    useEffect(() => {
        const isAdminBasename = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');
        document.title = pageTitleFor(location.pathname, isAdminBasename);
        if (previousRouteKey.current === null) {
            previousRouteKey.current = routeKey;
            return;
        }
        previousRouteKey.current = routeKey;
        setIsLoading(true);

        /**
         * Stores timer for the current UI state or rendering flow.
         * @type {number}
         * @example
         * const timer = value;
         */

        const timer = window.setTimeout(() => setIsLoading(false), 350);
        return () => window.clearTimeout(timer);
    }, [location.pathname, routeKey]);

    if (!isLoading) return null;
    return (
        <div
            className="portal-loading-overlay fixed inset-0 z-[300] grid place-items-center"
            role="status"
            aria-live="polite"
            aria-label="Loading page"
        >
            <LoadingState label="Loading Page" />
        </div>
    );
}
