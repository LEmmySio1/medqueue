import { assert, test } from 'vitest';
import { facilityIdForOperator, shouldSeedVitals } from '../../src/database/heavy-load-seed-plan.ts';

test('heavy-load operator assignments continue across insert batches', () => {
    const facilities = Array.from({ length: 1_000 }, (_, index) => index + 1);

    assert.equal(facilityIdForOperator(facilities, 0), 1);
    assert.equal(facilityIdForOperator(facilities, 499), 500);
    assert.equal(facilityIdForOperator(facilities, 500), 501);
    assert.equal(facilityIdForOperator(facilities, 999), 1_000);
    assert.equal(facilityIdForOperator(facilities, 1_000), 1);
});

test('heavy-load clinical appointments receive vitals through completion', () => {
    assert.equal(shouldSeedVitals('ongoing'), true);
    assert.equal(shouldSeedVitals('completed'), true);
    assert.equal(shouldSeedVitals('confirmed'), false);
    assert.equal(shouldSeedVitals('cancelled'), false);
    assert.equal(shouldSeedVitals('pending'), false);
    assert.equal(shouldSeedVitals('referred'), false);
    assert.equal(shouldSeedVitals(null), false);
});
