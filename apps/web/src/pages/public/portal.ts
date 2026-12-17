import type { Session } from '../../api';
import { isSafeAuthReturnPath } from '../../utils/authRedirect';

/** Resumes a saved path within the signed-in account's portal. @example portalReturnPath('patient', '/patient/appointments') */
export function portalReturnPath(role: string, path: string | null): string {
    const home = portalPathForRole(role);
    if (home === '/' || !isSafeAuthReturnPath(path) || path.includes('\\')) return home;
    const pathname = new URL(path, 'http://localhost').pathname;
    const matches = (base: string) => pathname === base || pathname.startsWith(base + '/');
    return matches(home) || (home === '/root' && matches('/admin')) ? path : home;
}

/** Returns the role-appropriate portal path for an authenticated public-page visitor. */
export function portalPathForRole(role: string): '/' | '/admin' | '/patient' | '/root' {
    switch (role.toLowerCase()) {
        case 'patient':
            return '/patient';
        case 'root':
            return '/root';
        case 'admin':
        case 'doctor':
        case 'nurse':
        case 'staff':
            return '/admin';
        default:
            return '/';
    }
}

/** Returns whether a facility-scoped account is signed in but has no active facility assignment. */
export function isUnassignedFacilityUser(current: Pick<Session, 'role' | 'facilityAssigned'>): boolean {
    return !current.facilityAssigned && ['admin', 'doctor', 'nurse', 'staff'].includes(current.role.toLowerCase());
}

/** Returns whether a signed-in visitor can use the public navigation's portal link. */
export function shouldShowPublicPortalLink(current: Pick<Session, 'role' | 'facilityAssigned'>): boolean {
    return !isUnassignedFacilityUser(current);
}
