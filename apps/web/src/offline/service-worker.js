/* Generated at build time from this reviewed worker source. */
const CACHE_NAME = '__CACHE_NAME__';
const PRECACHE = __PRECACHE__;
const CACHE_NAMESPACE = 'medqueue-shell-';
const sensitivePath = /\/(?:api|files?|reports?|downloads?|uploads?|avatars?)(?:\/|$)/i;
function canCacheRequest(request) {
    const url = new URL(request.url);
    return (
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        request.credentials === 'same-origin' &&
        !request.headers.has('authorization') &&
        !request.headers.has('range') &&
        !sensitivePath.test(url.pathname)
    );
}
function canCacheResponse(response) {
    const cacheControl = response.headers.get('cache-control')?.toLowerCase() ?? '';
    return (
        response.ok &&
        response.type !== 'opaque' &&
        !cacheControl.includes('no-store') &&
        !cacheControl.includes('private')
    );
}
self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
});
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((names) =>
                Promise.all(
                    names
                        .filter((name) => name.startsWith(CACHE_NAMESPACE) && name !== CACHE_NAME)
                        .map((name) => caches.delete(name)),
                ),
            ),
    );
    self.clients.claim();
});
self.addEventListener('message', (event) => {
    if (event.data?.type === 'MEDQUEUE_SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (!canCacheRequest(request)) return;
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(
                async () =>
                    (await caches.match('/index.html')) ?? (await caches.match('/')) ?? caches.match('/offline.html'),
            ),
        );
        return;
    }
    event.respondWith(
        caches.match(request).then(
            (cached) =>
                cached ??
                fetch(request).then((response) => {
                    if (!canCacheResponse(response) || response.bodyUsed) return response;
                    try {
                        const cacheResponse = response.clone();
                        void caches
                            .open(CACHE_NAME)
                            .then((cache) => cache.put(request, cacheResponse))
                            .catch(() => undefined);
                    } catch {
                        // A response already claimed by the browser remains usable for this request, but is not cacheable.
                    }
                    return response;
                }),
        ),
    );
});
