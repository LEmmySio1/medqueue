import { assert, test } from 'vitest';
import { isAuthorizationFailureStatus, isSafeAuthReturnPath } from '../../src/utils/authRedirect.ts';

test('accepts same-origin protected destinations for post-login return', () => {
    assert.isTrue(isSafeAuthReturnPath('/admin/appointments?status=confirmed'));
    assert.isTrue(isSafeAuthReturnPath('/root/patients/42#history'));
});

test('rejects external and account-entry destinations for post-login return', () => {
    assert.isFalse(isSafeAuthReturnPath('//untrusted.example'));
    assert.isFalse(isSafeAuthReturnPath('https://untrusted.example'));
    assert.isFalse(isSafeAuthReturnPath('/login'));
    assert.isFalse(isSafeAuthReturnPath('/logout'));
    assert.isFalse(isSafeAuthReturnPath(null));
});

test('recognizes expired and forbidden authenticated requests as authorization failures', () => {
    assert.isTrue(isAuthorizationFailureStatus(401));
    assert.isTrue(isAuthorizationFailureStatus(403));
    assert.isFalse(isAuthorizationFailureStatus(400));
    assert.isFalse(isAuthorizationFailureStatus(500));
});
