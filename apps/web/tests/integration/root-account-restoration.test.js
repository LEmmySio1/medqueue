import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('inactive root directories offer password-confirmed account restoration', () => {
    const dialog = read('../../src/pages/root/RootDirectoryRestoreDialog.tsx');
    const controller = read('../../../api/src/app/controllers/RootPortalController.ts');
    const routes = read('../../../api/src/routes/ResourceRoutes.ts');

    assert.match(dialog, /You are about to restore access to/);
    assert.match(dialog, /Current root password/);
    assert.match(dialog, /body: \{ currentPassword \}/);
    assert.match(controller, /static async restoreDirectoryRecord/);
    assert.match(controller, /update users set is_active = true, deleted_at = null/);
    assert.match(controller, /update doctors set is_active = true, deleted_at = null/);
    assert.match(routes, /POST', '\/root\/:kind\/:id\/restore'/);
    assert.match(read('../../src/pages/root/RootDoctors.tsx'), /onSelect=\{active \?/);
    assert.match(read('../../src/pages/root/RootPatients.tsx'), /onSelect=\{status === 'active' \?/);
});

test('root can load and update retained inactive directory records without restoring them', () => {
    const controller = read('../../../api/src/app/controllers/RootPortalController.ts');
    assert.match(controller, /directoryAccount\(kind, id, true\)/);
    assert.match(controller, /update users set display_name\s*=[\s\S]*?where id = \$\{id\} returning id/);
});

test('the root account editor uses an optional shared gender dropdown', () => {
    const dialog = read('../../src/pages/root/RootRecordEditDialog.tsx');
    const dropdown = read('../../src/shared/components/SearchableDropdown.tsx');

    assert.match(dialog, /ariaLabel="Gender"/);
    assert.match(dialog, /required=\{false\}/);
    assert.match(dialog, /sm:grid-cols-3/);
    assert.match(dropdown, /required = true/);
    assert.match(dropdown, /\{ value: '', label: 'None' \}/);
});
