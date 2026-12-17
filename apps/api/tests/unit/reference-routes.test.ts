import { expect, test } from 'vitest';
import Router from '../../src/lib/Router.ts';
import ResourceRoutes from '../../src/routes/ResourceRoutes.ts';
import { requireAuthenticatedUser } from '../../src/app/middleware/Authenticate.ts';

test('registers only the approved reference lists and explicit user creation under resources', () => {
    ResourceRoutes();
    const routes = Router.getRoutes().filter(({ path }) => path.startsWith('/resources/'));
    expect(routes.map(({ method, path }) => [method, path])).toEqual([
        ['GET', '/resources/countries'],
        ['GET', '/resources/specializations'],
        ['POST', '/resources/users'],
    ]);
    expect(
        routes
            .filter(({ method }) => method === 'GET')
            .every(({ callbacks }) => callbacks[0] === requireAuthenticatedUser),
    ).toBe(true);
});
