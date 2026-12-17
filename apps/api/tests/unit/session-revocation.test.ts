import { randomBytes } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import UserModel from '../../src/app/models/UserModel.ts';
import { requireAuthenticatedUser, requireRoles } from '../../src/app/middleware/Authenticate.ts';
import { createAccessToken } from '../../src/app/services/JwtService.ts';

vi.mock('../../src/database/database.ts', () => ({ dbConnection: {} }));
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

test('accepts a current signed access token and rejects it after the session version changes', async () => {
    vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'));
    const token = createAccessToken(1, 'root', {
        session_version: 0,
        first_name: '',
        last_name: '',
        email: '',
    });
    const user = {
        userId: 1,
        role: 'root' as const,
        sessionVersion: 0,
        firstName: '',
        lastName: '',
        email: '',
        passwordHash: '',
        profileCompleted: true,
    };
    const lookup = vi.spyOn(UserModel, 'findByIdAndRole').mockResolvedValue(user);
    const request = { headers: { authorization: 'Bearer ' + token } };
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await Reflect.apply(requireAuthenticatedUser, undefined, [request, response, next]);
    expect(next).toHaveBeenCalledTimes(1);

    lookup.mockResolvedValue({ ...user, sessionVersion: 1 });
    await Reflect.apply(requireAuthenticatedUser, undefined, [{ ...request }, response, next]);
    expect(response.status).toHaveBeenCalledWith(401);
    expect(next).toHaveBeenCalledTimes(1);
});

test('propagates session lookup failures through both authentication guards', async () => {
    vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'));
    const token = createAccessToken(1, 'root', { session_version: 0, first_name: '', last_name: '', email: '' });
    const failure = new Error('lookup unavailable');
    vi.spyOn(UserModel, 'findByIdAndRole').mockRejectedValue(failure);
    for (const guard of [requireAuthenticatedUser, requireRoles('root')]) {
        const next = vi.fn();
        const response = { status: vi.fn() };
        await expect(
            Reflect.apply(guard, undefined, [{ headers: { authorization: 'Bearer ' + token } }, response, next]),
        ).rejects.toBe(failure);
        expect(response.status).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    }
});
