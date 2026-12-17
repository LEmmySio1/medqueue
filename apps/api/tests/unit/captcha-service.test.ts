import { beforeEach, describe, expect, test } from 'vitest';
import { consumeCaptcha, createCaptchaChallenge, verifyCaptcha } from '../../src/app/services/CaptchaService.ts';

function solve(prompt: string): { left: number; right: number; answer: string } {
    const [, left, right] = /(\d+) \+ (\d+)/.exec(prompt) as RegExpExecArray;
    return { left: Number(left), right: Number(right), answer: String(Number(left) + Number(right)) };
}

describe('captcha token (SEC captcha hardening)', () => {
    beforeEach(() => {
        process.env.CAPTCHA_SECRET = 'x'.repeat(40);
    });

    test('token payload carries no answer field and does not reveal the sum', () => {
        const { prompt, token } = createCaptchaChallenge();
        const { left, right, answer } = solve(prompt);
        const decoded = Buffer.from(token.split('.')[0], 'base64url').toString('utf8');
        const payload = JSON.parse(decoded) as Record<string, unknown>;
        expect(payload).not.toHaveProperty('answer');
        expect(decoded).not.toContain(`"${answer}"`);
        expect(decoded).not.toMatch(new RegExp(`:${left + right}[,}]`));
    });

    test('non-numeric and over-long answers are rejected', () => {
        const { token } = createCaptchaChallenge();
        expect(verifyCaptcha(token, 'abc')).toBe(false);
        expect(verifyCaptcha(token, '12345')).toBe(false);
        expect(verifyCaptcha(token, '')).toBe(false);
        expect(verifyCaptcha(token, 42)).toBe(false);
    });

    test('the correct answer verifies, with padding tolerated', () => {
        const { prompt, token } = createCaptchaChallenge();
        expect(verifyCaptcha(token, ` ${solve(prompt).answer} `)).toBe(true);
    });

    test('three wrong answers burn the token so the correct answer is refused', () => {
        const { prompt, token } = createCaptchaChallenge();
        const { answer } = solve(prompt);
        const wrong = String(Number(answer) + 1);
        for (let i = 0; i < 3; i += 1) expect(consumeCaptcha(token, wrong)).toBe(false);
        expect(consumeCaptcha(token, answer)).toBe(false);
    });

    test('one wrong answer followed by the right one still succeeds', () => {
        const { prompt, token } = createCaptchaChallenge();
        const { answer } = solve(prompt);
        expect(consumeCaptcha(token, String(Number(answer) + 1))).toBe(false);
        expect(consumeCaptcha(token, answer)).toBe(true);
    });

    test('a tampered token is rejected', () => {
        const { prompt, token } = createCaptchaChallenge();
        expect(verifyCaptcha(`${token}x`, solve(prompt).answer)).toBe(false);
    });
});
