export const portalNavigationEvent = 'medqueue-portal-navigation';

/** Gives the portal's unsaved-changes guard a chance to defer programmatic navigation. @example requestPortalNavigation(() => navigate('/referrals')) */
export function requestPortalNavigation(proceed: () => void) {
    const event = new CustomEvent(portalNavigationEvent, { cancelable: true, detail: proceed });
    if (window.dispatchEvent(event)) proceed();
}
