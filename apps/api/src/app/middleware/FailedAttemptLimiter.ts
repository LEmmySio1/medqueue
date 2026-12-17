/**
 * In-memory failed-attempt limiter keyed by an account identifier (normalized email or user id), never by IP:
 * public traffic arrives through cloudflared and Nginx, so every visitor shares one request address.
 *
 * @remarks State is per API process. The API runs as a single process; a multi-instance deployment would need a
 * shared store to keep the same guarantee.
 */
export type FailedAttemptLimiter = {
    /** Seconds the caller must wait, or 0 when another attempt is allowed. */
    retryAfterSeconds: (key: string) => number;
    recordFailure: (key: string) => void;
    clear: (key: string) => void;
};

type AttemptState = { failures: number; windowStartedAt: number; lockedUntil: number };

export function createFailedAttemptLimiter(options: {
    maxFailures: number;
    windowMs: number;
    lockoutMs: number;
    maxTrackedKeys?: number;
    now?: () => number;
}): FailedAttemptLimiter {
    const { maxFailures, windowMs, lockoutMs, maxTrackedKeys = 10_000, now = Date.now } = options;
    const states = new Map<string, AttemptState>();

    const prune = (current: number) => {
        for (const [key, state] of states) {
            if (state.lockedUntil <= current && state.windowStartedAt + windowMs <= current) states.delete(key);
        }
        // Bound memory against a flood of random addresses. Unlocked counters go first (oldest first) so a flood
        // of throwaway emails cannot evict, and so lift, the lock on the account actually being guessed.
        for (const [key, state] of states) {
            if (states.size < maxTrackedKeys) return;
            if (state.lockedUntil <= current) states.delete(key);
        }
        for (const key of states.keys()) {
            if (states.size < maxTrackedKeys) return;
            states.delete(key);
        }
    };

    return {
        retryAfterSeconds(key) {
            const state = states.get(key);
            const current = now();
            if (!state || state.lockedUntil <= current) return 0;
            return Math.ceil((state.lockedUntil - current) / 1000);
        },
        recordFailure(key) {
            const current = now();
            if (states.size >= maxTrackedKeys) prune(current);
            const previous = states.get(key);
            const fresh = !previous || previous.windowStartedAt + windowMs <= current;
            const failures = (fresh ? 0 : previous.failures) + 1;
            states.set(key, {
                failures,
                windowStartedAt: fresh ? current : previous.windowStartedAt,
                lockedUntil: failures >= maxFailures ? current + lockoutMs : 0,
            });
        },
        clear(key) {
            states.delete(key);
        },
    };
}

const envNumber = (name: string, fallback: number) => {
    const value = Number(process.env[name]);
    return Number.isFinite(value) && value > 0 ? value : fallback;
};

/** Sign-in limiter: five wrong passwords for one email within 15 minutes lock that email for 15 minutes. */
export const loginLimiter = createFailedAttemptLimiter({
    maxFailures: envNumber('LOGIN_MAX_FAILURES', 5),
    windowMs: 15 * 60_000,
    lockoutMs: 15 * 60_000,
});

/** Limits current-password guesses on the change-password endpoint, per signed-in user id. */
export const passwordChangeLimiter = createFailedAttemptLimiter({
    maxFailures: 5,
    windowMs: 15 * 60_000,
    lockoutMs: 15 * 60_000,
});

/** Normalizes an email so case and padding variants share one counter. */
export const normalizeLoginEmail = (email: string) => email.trim().toLowerCase();
