import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const organizations = readFileSync(new URL('../../src/pages/root/RootOrganizations.tsx', import.meta.url), 'utf8');
const routes = readFileSync(new URL('../../src/routes/routes.tsx', import.meta.url), 'utf8');
const rootLayout = readFileSync(new URL('../../src/shared/layouts/RootDashboardLayout.tsx', import.meta.url), 'utf8');

test('root organization directory is routed, navigable, and supports the required create workflow', () => {
    expect(routes).toContain("const RootOrganizations = lazy(() => import('../pages/root/RootOrganizations'))");
    expect(routes).toContain('path="/root/organizations"');
    expect(rootLayout).toContain("['Organizations', '/root/organizations', 'hierarchy-2']");
    expect(rootLayout.indexOf("['Organizations', '/root/organizations', 'hierarchy-2']")).toBeLessThan(
        rootLayout.lastIndexOf("['Facilities', '/root/facilities', 'facilities']"),
    );
    expect(organizations).toContain('title="Organizations"');
    expect(organizations).toContain('Add Organization');
    expect(organizations).toContain('size="large"');
    expect(organizations).toContain("useRootDirectoryRecords('organizations')");
    expect(organizations).toContain("key === 'facilityCount'");
    expect(organizations).toContain("request('/root/organizations'");
    expect(organizations).toContain('contactProvince: province');
    expect(organizations).toContain('contactMunicipalityOrCity: municipality');
    expect(organizations).toContain('contactBarangay: barangay');
    expect(organizations).toContain('name="contactAddress1"');
    expect(organizations).toContain('name="contactAddress2"');
    expect(organizations).not.toContain('name="contactAddress"');
});
