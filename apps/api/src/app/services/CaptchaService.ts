import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

type CaptchaPayload = { proof: string; expiresAt: number; nonce: string };
const secret = () => process.env.CAPTCHA_SECRET?.trim() || process.env.JWT_SECRET?.trim() || '';
const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');
// The token is readable by the client, so it carries a keyed proof of the answer, never the answer itself.
const proofOf = (nonce: string, answer: number) => sign(`answer:${nonce}:${answer}`);
const sameText = (left: string, right: string) =>
    left.length === right.length && timingSafeEqual(Buffer.from(left), Buffer.from(right));

/** Creates a short-lived signed arithmetic challenge without persisting personal data. */
export function createCaptchaChallenge(): { prompt: string; token: string } {
    if (!secret()) throw new Error('CAPTCHA_SECRET or JWT_SECRET must be configured.');
    const left = randomInt(11, 90);
    const right = randomInt(11, 90);
    const nonce = randomUUID();
    const payload = Buffer.from(
        JSON.stringify({
            proof: proofOf(nonce, left + right),
            expiresAt: Date.now() + 300_000,
            nonce,
        } satisfies CaptchaPayload),
    ).toString('base64url');
    return { prompt: `What is ${left} + ${right}?`, token: `${payload}.${sign(payload)}` };
}

function isSignedAndFresh(token: string): boolean {
    const [payload, signature, ...extra] = token.split('.');
    if (!payload || !signature || extra.length || !secret() || !sameText(signature, sign(payload))) return false;
    try {
        return (
            (JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as CaptchaPayload).expiresAt > Date.now()
        );
    } catch {
        return false;
    }
}

/** Verifies an answer against an unexpired challenge token. */
export function verifyCaptcha(token: unknown, answer: unknown): boolean {
    if (typeof token !== 'string' || typeof answer !== 'string' || !secret()) return false;
    const [payload, signature, ...extra] = token.split('.');
    if (!payload || !signature || extra.length) return false;
    const expected = sign(payload);
    if (!sameText(signature, expected)) return false;
    const trimmed = answer.trim();
    if (!/^\d{1,4}$/.test(trimmed)) return false;
    try {
        const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as CaptchaPayload;
        return (
            typeof decoded.nonce === 'string' &&
            typeof decoded.proof === 'string' &&
            decoded.expiresAt > Date.now() &&
            sameText(decoded.proof, proofOf(decoded.nonce, Number(trimmed)))
        );
    } catch {
        return false;
    }
}

const maxWrongAnswers = 3;
const usedChallenges = new Map<string, { expiresAt: number; wrongAnswers: number; spent: boolean }>();

/**
 * Verifies a challenge and burns it, so one solved answer cannot be replayed within its five-minute lifetime.
 * A challenge also expires after three wrong answers, so the small answer space cannot be guessed against one token.
 */
export function consumeCaptcha(token: unknown, answer: unknown): boolean {
    if (typeof token !== 'string') return false;
    const now = Date.now();
    for (const [used, state] of usedChallenges) if (state.expiresAt <= now) usedChallenges.delete(used);
    const state = usedChallenges.get(token);
    if (state && (state.spent || state.wrongAnswers >= maxWrongAnswers)) return false;
    if (!verifyCaptcha(token, answer)) {
        // Only a correctly signed, unexpired token is tracked; forged strings must not grow the map.
        if (isSignedAndFresh(token))
            usedChallenges.set(token, {
                expiresAt: now + 300_000,
                wrongAnswers: (state?.wrongAnswers ?? 0) + 1,
                spent: false,
            });
        return false;
    }
    usedChallenges.set(token, { expiresAt: now + 300_000, wrongAnswers: state?.wrongAnswers ?? 0, spent: true });
    return true;
}
