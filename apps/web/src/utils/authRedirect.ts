/**
 * Returns whether a pending post-login path stays within the application and avoids account-entry routes.
 *
 * @example
 * isSafeAuthReturnPath('/admin/appointments?status=confirmed');
 */
export function isSafeAuthReturnPath(path: string | null): path is string {
    return Boolean(path && path.startsWith('/') && !path.startsWith('//') && path !== '/login' && path !== '/logout');
}

/** Returns whether an authenticated request was rejected because its authorization is no longer valid. */
export function isAuthorizationFailureStatus(status: number): boolean {
    return status === 401 || status === 403;
}
