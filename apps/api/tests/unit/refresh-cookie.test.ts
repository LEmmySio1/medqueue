import { beforeEach, expect, test, vi } from 'vitest';

let storedRow: Record<string, unknown> | undefined;
const chain = { from: () => chain, where: () => chain, limit: async () => (storedRow ? [storedRow] : []) };
vi.mock('../../src/database/database.ts', () => ({ dbConnection: { select: () => chain } }));
vi.mock('../../src/app/models/UserModel.ts', () => ({
    default: { findActiveById: vi.fn(async () => null) },
    UserModel: {},
}));
const { default: AuthController } = await import('../../src/app/controllers/AuthController.ts');

function run() {
    const cleared: unknown[] = [];
    const res = {
        statusCode: 200,
        status(code: number) {
            res.statusCode = code;
            return res;
        },
        json: () => res,
        set: () => res,
        cookie: () => res,
        clearCookie: (...args: unknown[]) => {
            cleared.push(args);
            return res;
        },
    };
    return AuthController.refresh(
        { cookies: { medqueue_refresh: 'x', refresh_token: 'x' } } as never,
        res as never,
    ).then(() => ({ res, cleared }));
}

beforeEach(() => {
    storedRow = undefined;
});

test('SEC-07 an unknown (rotated-away) refresh cookie gets 401 without a clearing Set-Cookie', async () => {
    const { res, cleared } = await run();
    expect(res.statusCode).toBe(401);
    expect(cleared).toHaveLength(0);
});

test('SEC-07 an expired but matching refresh cookie is still cleared', async () => {
    storedRow = { id: 1, expiresAt: new Date(Date.now() - 1000), persistent: false };
    const { res, cleared } = await run();
    expect(res.statusCode).toBe(401);
    expect(cleared).toHaveLength(1);
});
