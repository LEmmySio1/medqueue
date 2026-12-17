/** Pure service-worker cache policy helpers. @example canCacheResponse(request, response) */
export const CACHE_NAMESPACE = 'medqueue-shell-';

const sensitivePath = /\/(?:api|files?|reports?|downloads?|uploads?|avatars?)(?:\/|$)/i;

/** Returns whether a request is limited to a public, same-origin application asset. */
export function canCacheRequest(request: Pick<Request, 'method' | 'url' | 'headers' | 'credentials'>, origin: string) {
    const url = new URL(request.url);
    return (
        request.method === 'GET' &&
        url.origin === origin &&
        request.credentials === 'same-origin' &&
        !request.headers.has('authorization') &&
        !request.headers.has('range') &&
        !sensitivePath.test(url.pathname)
    );
}

/** Returns whether a successful public response may enter Cache Storage. */
export function canCacheResponse(response: Pick<Response, 'ok' | 'type' | 'headers'>) {
    const cacheControl = response.headers.get('cache-control')?.toLowerCase() ?? '';
    return (
        response.ok &&
        response.type !== 'opaque' &&
        !cacheControl.includes('no-store') &&
        !cacheControl.includes('private')
    );
}

/** Returns cache names belonging only to older MedQueue application shells. */
export function obsoleteCacheNames(names: readonly string[], currentName: string) {
    return names.filter((name) => name.startsWith(CACHE_NAMESPACE) && name !== currentName);
}
