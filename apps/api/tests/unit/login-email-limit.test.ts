import { expect, test, vi } from 'vitest';

vi.mock('../../src/database/database.ts', () => ({ dbConnection: {} }));
const findByEmail = vi.fn(async () => null);
vi.mock('../../src/app/models/UserModel.ts', () => ({ default: { findByEmail }, UserModel: { findByEmail } }));
const { default: AuthController } = await import('../../src/app/controllers/AuthController.ts');

function fakeResponse() {
    const headers: Record<string, string> = {};
    const res = {
        statusCode: 200,
        headers,
        body: undefined as unknown,
        set(name: string, value: string) {
            headers[name] = value;
            return res;
        },
        status(code: number) {
            res.statusCode = code;
            return res;
        },
        json(payload: unknown) {
            res.body = payload;
            return res;
        },
        cookie: () => res,
        clearCookie: () => res,
    };
    return res;
}
const attempt = async (email: string, password = 'Wrong-password-1') => {
    const res = fakeResponse();
    await AuthController.login({ body: { email, password }, ip: '10.0.0.1', headers: {} } as never, res as never);
    return res;
};

test('an email longer than 255 characters gets 400 and never reaches the user lookup', async () => {
    findByEmail.mockClear();
    const res = await attempt(`${'a'.repeat(256)}@x.test`);
    expect(res.statusCode).toBe(400);
    expect(findByEmail).not.toHaveBeenCalled();
});

test('five wrong passwords for one email in different case and padding lock it, others stay open', async () => {
    const variants = ['lock@x.test', 'LOCK@x.test', ' Lock@X.test ', 'lock@X.TEST', 'LoCk@x.test'];
    for (const email of variants) expect((await attempt(email)).statusCode).toBe(400);
    const locked = await attempt('lock@x.test');
    expect(locked.statusCode).toBe(429);
    expect(Number(locked.headers['Retry-After'])).toBeGreaterThan(0);
    expect((await attempt('other@x.test')).statusCode).toBe(400);
});
