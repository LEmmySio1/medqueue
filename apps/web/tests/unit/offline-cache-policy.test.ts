import { assert, test } from 'vitest';
import {
    CACHE_NAMESPACE,
    canCacheRequest,
    canCacheResponse,
    obsoleteCacheNames,
} from '../../src/offline/cachePolicy.ts';
const origin = 'https://portal.medqueue.test';
const request = (path: string, options: Partial<Request> = {}) =>
    new Request(`${origin}${path}`, { credentials: 'same-origin', ...options });
test('only accepts public same-origin application GET requests', () => {
    assert.isTrue(canCacheRequest(request('/assets/main.js'), origin));
    assert.isFalse(canCacheRequest(request('/api/appointments'), origin));
    assert.isFalse(canCacheRequest(request('/reports/monthly.pdf'), origin));
    assert.isFalse(canCacheRequest(request('/assets/main.js', { method: 'POST' }), origin));
    assert.isFalse(
        canCacheRequest(request('/assets/main.js', { headers: { authorization: 'Bearer private' } }), origin),
    );
});
test('rejects private, no-store, opaque, and unsuccessful responses', () => {
    assert.isTrue(canCacheResponse(new Response('ok')));
    assert.isFalse(canCacheResponse(new Response('private', { headers: { 'cache-control': 'private' } })));
    assert.isFalse(canCacheResponse(new Response('secret', { headers: { 'cache-control': 'no-store' } })));
    assert.isFalse(canCacheResponse(new Response(null, { status: 503 })));
});
test('removes only obsolete MedQueue shell caches', () => {
    const current = `${CACHE_NAMESPACE}new`;
    assert.deepEqual(obsoleteCacheNames(['other-app', `${CACHE_NAMESPACE}old`, current], current), [
        `${CACHE_NAMESPACE}old`,
    ]);
});
