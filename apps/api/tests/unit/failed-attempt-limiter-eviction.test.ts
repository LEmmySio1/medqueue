import { describe, expect, test } from 'vitest';
import { createFailedAttemptLimiter } from '../../src/app/middleware/FailedAttemptLimiter.ts';

describe('failed attempt limiter eviction', () => {
    test('a flood of other emails cannot evict an active lock', () => {
        let clock = 0;
        const limiter = createFailedAttemptLimiter({
            maxFailures: 2,
            windowMs: 1000,
            lockoutMs: 5000,
            maxTrackedKeys: 10,
            now: () => clock,
        });
        limiter.recordFailure('victim@x.test');
        limiter.recordFailure('victim@x.test');
        for (let i = 0; i < 100; i += 1) limiter.recordFailure(`noise-${i}@x.test`);
        clock = 10;
        expect(limiter.retryAfterSeconds('victim@x.test')).toBe(5);
    });

    test('memory stays bounded when every tracked key is unlocked', () => {
        const limiter = createFailedAttemptLimiter({
            maxFailures: 5,
            windowMs: 1000,
            lockoutMs: 5000,
            maxTrackedKeys: 10,
        });
        for (let i = 0; i < 100; i += 1) limiter.recordFailure(`noise-${i}@x.test`);
        limiter.recordFailure('last@x.test');
        // The newest key is still tracked after the oldest unlocked ones were dropped.
        for (let i = 0; i < 4; i += 1) limiter.recordFailure('last@x.test');
        expect(limiter.retryAfterSeconds('last@x.test')).toBeGreaterThan(0);
    });
});
