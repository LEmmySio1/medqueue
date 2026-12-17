import { assert, test } from 'vitest';
import { directoryRoleForKind } from '../../src/app/controllers/RootPortalController.ts';

test('root account directory kinds map to their exact access roles', () => {
    assert.equal(directoryRoleForKind('staff'), 'staff');
    assert.equal(directoryRoleForKind('nurses'), 'nurse');
    assert.equal(directoryRoleForKind('patients'), 'patient');
    assert.equal(directoryRoleForKind('doctors'), null);
});
