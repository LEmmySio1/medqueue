import { assert, test } from 'vitest';
import {
    isUnassignedFacilityUser,
    portalReturnPath,
    shouldShowPublicPortalLink,
} from '../../src/pages/public/portal.ts';

test('saved sign-in paths stay within the signed-in role portal', () => {
    assert.equal(portalReturnPath('patient', '/root'), '/patient');
    assert.equal(
        portalReturnPath('patient', '/patient/appointments?status=pending'),
        '/patient/appointments?status=pending',
    );
    assert.equal(portalReturnPath('doctor', '/root/users'), '/admin');
    assert.equal(portalReturnPath('root', '/admin?facilityId=554'), '/admin?facilityId=554');
    assert.equal(portalReturnPath('patient', '/patient/../root'), '/patient');
});

test('shows the public portal link to patients and root users regardless of facility assignment', () => {
    assert.isTrue(shouldShowPublicPortalLink({ role: 'patient', facilityAssigned: false }));
    assert.isTrue(shouldShowPublicPortalLink({ role: 'root', facilityAssigned: false }));
});

test('hides the public portal link for unassigned facility users', () => {
    assert.isFalse(shouldShowPublicPortalLink({ role: 'doctor', facilityAssigned: false }));
});

test('treats only unassigned facility roles as pending setup accounts', () => {
    assert.isTrue(isUnassignedFacilityUser({ role: 'nurse', facilityAssigned: false }));
    assert.isFalse(isUnassignedFacilityUser({ role: 'patient', facilityAssigned: false }));
    assert.isFalse(isUnassignedFacilityUser({ role: 'root', facilityAssigned: false }));
});

test('shows the public portal link for assigned facility users', () => {
    assert.isTrue(shouldShowPublicPortalLink({ role: 'staff', facilityAssigned: true }));
});
