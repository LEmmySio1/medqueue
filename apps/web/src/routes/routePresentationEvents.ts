/**
 * Stores navigation Start Event for the current module operation.
 * @type {"medqueue:navigation-start"}
 * @example
 * const navigationStartEvent = value;
 */
const navigationStartEvent = 'medqueue:navigation-start';

/** Starts the shared route preloader before a link changes the current URL. @example beginRoutePresentation() */
export function beginRoutePresentation() {
    window.dispatchEvent(new Event(navigationStartEvent));
}

/** Registers a callback for route-preloader start signals. @example listenForRoutePresentation(() => setLoading(true)) */
export function listenForRoutePresentation(listener: EventListener) {
    window.addEventListener(navigationStartEvent, listener);
    return () => window.removeEventListener(navigationStartEvent, listener);
}
