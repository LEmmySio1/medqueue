import { assert, test } from 'vitest';
import { validatePatientProfile as validateApi } from '../../../api/src/app/services/PatientProfile.ts';
import { validatePatientProfile as validateWeb } from '../../src/utils/patientProfile.ts';

const valid = {
    firstName: ' Maria ',
    middleName: '',
    lastName: 'Santos',
    dateOfBirth: '1990-02-28',
    gender: 'female',
    nationality: '',
    country: 'PH',
    religion: '',
    address: '',
    cityMunicipality: '',
    province: '',
    mobileNumber: '+639123456789',
};

test('profile validation accepts a complete patient-owned person record', () => {
    assert.deepEqual(validateWeb(valid), {});
    const result = validateApi(valid);
    assert.equal(result.errors, undefined);
    assert.equal(result.data.firstName, 'Maria');
    assert.equal(result.data.middleName, null);
});

test('both boundaries reject invalid date, contact number, and required identity', () => {
    const invalid = { ...valid, firstName: '', dateOfBirth: '2025-02-30', mobileNumber: 'abc' };
    const webErrors = validateWeb(invalid);
    const apiErrors = validateApi(invalid).errors;
    for (const field of ['firstName', 'dateOfBirth', 'mobileNumber']) {
        assert.ok(webErrors[field]);
        assert.ok(apiErrors[field]);
    }
});

test('API rejects non-string fields and unsupported gender', () => {
    const result = validateApi({ ...valid, address: { unexpected: true }, gender: 'other' });
    assert.ok(result.errors.address);
    assert.ok(result.errors.gender);
});
