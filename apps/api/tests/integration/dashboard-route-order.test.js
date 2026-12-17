import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

test('concrete dashboard overview routes register before the legacy role parameter route', () => {
    const routes = readFileSync(new URL('../../src/routes/ResourceRoutes.ts', import.meta.url), 'utf8');
    const legacyRole = routes.indexOf("Router.add('GET', '/dashboard/:role'");
    const roleOverview = routes.indexOf("Router.add('GET', '/dashboard/overview'");
    const adminOverview = routes.indexOf("Router.add('GET', '/dashboard/admin/overview'");

    assert.ok(legacyRole > 0);
    assert.ok(roleOverview > 0 && roleOverview < legacyRole);
    assert.ok(adminOverview > 0 && adminOverview < legacyRole);
});
