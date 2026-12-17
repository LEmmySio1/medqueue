import assert from 'node:assert/strict';
import { test } from 'vitest';
import Router from '../../src/lib/Router.ts';

test('mounts each supported method with the registered handler', () => {
    const handler = () => {};
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const) {
        Router.add(method, '/method-test', handler);
        const layer = Router.makeRouter().stack.find(
            (entry) =>
                entry.route?.path === '/method-test' &&
                entry.route.stack.some((item: { method?: string }) => item.method === method.toLowerCase()),
        );
        assert.equal(layer?.route?.stack[0].handle, handler);
    }
});
