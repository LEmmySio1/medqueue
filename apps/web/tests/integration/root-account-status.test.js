import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('root account directories separate active and inactive records', () => {
    for (const path of [
        '../../src/pages/root/RootUsers.tsx',
        '../../src/pages/root/RootPatients.tsx',
        '../../src/pages/root/RootStaff.tsx',
    ]) {
        const source = read(path);
        assert.match(source, /label: 'Active'/);
        assert.match(source, /label: 'Inactive'/);
        assert.match(source, /active: String\(status === 'active'\)/);
    }
});

test('root clinician workspace includes inactive doctor and nurse directories', () => {
    const source = read('../../src/pages/root/RootMedicalProfessionals.tsx');
    assert.match(source, /label: 'Inactive Doctors'/);
    assert.match(source, /label: 'Inactive Nurses'/);
    assert.match(source, /active=\{false\}/);
});

test('root account tabs omit redundant activity columns and case role labels', () => {
    for (const path of [
        '../../src/pages/root/RootUsers.tsx',
        '../../src/pages/root/RootStaff.tsx',
        '../../src/pages/root/RootDoctors.tsx',
        '../../src/pages/root/RootNurses.tsx',
    ]) {
        assert.match(read(path), /hiddenColumns=/);
    }
    assert.match(read('../../src/pages/root/shared/displayRootDirectoryCellValue.ts'), /key === 'role'/);
});

test('changing the root Users status tab closes actions opened for the prior account state', () => {
    const source = read('../../src/pages/root/RootUsers.tsx');
    assert.match(source, /const changeStatus = \(nextStatus: 'active' \| 'inactive'\) =>/);
    assert.match(source, /setEditing\(null\);/);
    assert.match(source, /setDeleting\(null\);/);
    assert.match(source, /onChange=\{changeStatus\}/);
});

test('inactive staff and clinician rows retain editing while hiding facility counts', () => {
    for (const path of [
        '../../src/pages/root/RootStaff.tsx',
        '../../src/pages/root/RootDoctors.tsx',
        '../../src/pages/root/RootNurses.tsx',
    ]) {
        const source = read(path);
        assert.match(source, /'facilityCount'/);
        assert.match(source, /variant="info" onClick=\{\(\) => setEditing\(row\)\}/);
    }
});

test('root users can filter the directory by role with the shared dropdown', () => {
    const source = read('../../src/pages/root/RootUsers.tsx');
    assert.match(source, /SearchableDropdown/);
    assert.match(source, /ariaLabel="Filter by user type"/);
    assert.match(source, /\{ role: userType \}/);
});

test('retirement requires the current root password in the dialog and API', () => {
    const dialog = read('../../src/pages/root/RootDirectoryDeleteDialog.tsx');
    const controller = read('../../../api/src/app/controllers/RootPortalController.ts');
    assert.match(dialog, /Current root password/);
    assert.match(dialog, /body: \{ currentPassword \}/);
    assert.match(controller, /Current root password is incorrect/);
    // SEC-16: retirement goes through the rate-limited root step-up helper, which keeps the verify call.
    const helper = /async function confirmRootPassword\([\s\S]*?\n\}/.exec(controller)?.[0] ?? '';
    assert.match(helper, /PasswordHelper\.verify\(currentPassword, request\.authenticatedUser!\.passwordHash\)/);
    assert.match(helper, /passwordChangeLimiter\.retryAfterSeconds/);
    assert.match(helper, /429/);
    const retire = /static async softDeleteDirectoryRecord[\s\S]*?\n {4}\}/.exec(controller)?.[0] ?? '';
    assert.match(retire, /await confirmRootPassword\(request, response, currentPassword\)/);
    assert.match(controller, /await directoryAccount\(kind, id\)/);
    assert.ok(!/const role = kind\.slice\(0, -1\);/.test(controller));
});

test('the searchable dropdown supports an explicit optional empty choice', () => {
    const source = read('../../src/shared/components/SearchableDropdown.tsx');
    assert.match(source, /emptyOptionLabel\?: string/);
    assert.match(source, /\{ value: '', label: emptyOptionLabel \}/);
});
