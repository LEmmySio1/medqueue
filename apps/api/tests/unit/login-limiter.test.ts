import { describe, expect, test } from 'vitest';
import { consumeCaptcha, createCaptchaChallenge } from '../../src/app/services/CaptchaService.ts';
import { createFailedAttemptLimiter, normalizeLoginEmail } from '../../src/app/middleware/FailedAttemptLimiter.ts';

describe('failed attempt limiter', () => {
    test('locks a key after the maximum failures and unlocks after the lockout', () => {
        let clock = 0;
        const limiter = createFailedAttemptLimiter({
            maxFailures: 3,
            windowMs: 1000,
            lockoutMs: 5000,
            now: () => clock,
        });
        for (let i = 0; i < 3; i += 1) limiter.recordFailure('a@x.test');
        expect(limiter.retryAfterSeconds('a@x.test')).toBe(5);
        expect(limiter.retryAfterSeconds('b@x.test')).toBe(0);
        clock = 5001;
        expect(limiter.retryAfterSeconds('a@x.test')).toBe(0);
    });
    test('clear resets and old failures expire with the window', () => {
        let clock = 0;
        const limiter = createFailedAttemptLimiter({
            maxFailures: 2,
            windowMs: 1000,
            lockoutMs: 5000,
            now: () => clock,
        });
        limiter.recordFailure('k');
        clock = 2000;
        limiter.recordFailure('k');
        expect(limiter.retryAfterSeconds('k')).toBe(0);
        limiter.recordFailure('k');
        expect(limiter.retryAfterSeconds('k')).toBeGreaterThan(0);
        limiter.clear('k');
        expect(limiter.retryAfterSeconds('k')).toBe(0);
    });
    test('normalizes case and padding of emails', () => {
        expect(normalizeLoginEmail('  Ana@Example.TEST ')).toBe('ana@example.test');
    });
});

describe('captcha single use', () => {
    test('a solved challenge cannot be replayed', () => {
        process.env.CAPTCHA_SECRET = 'x'.repeat(40);
        const { prompt, token } = createCaptchaChallenge();
        const [, left, right] = /(\d+) \+ (\d+)/.exec(prompt) as RegExpExecArray;
        const answer = String(Number(left) + Number(right));
        expect(consumeCaptcha(token, 'wrong')).toBe(false);
        expect(consumeCaptcha(token, answer)).toBe(true);
        expect(consumeCaptcha(token, answer)).toBe(false);
    });
});
