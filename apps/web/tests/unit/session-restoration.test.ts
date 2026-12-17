import { beforeEach, expect, test, vi } from 'vitest';

const localValues = new Map<string, string>();
const sessionStorage = { removeItem: vi.fn() };
const fetchMock = vi.fn();
const legacyKey = 'medqueue_dashboard_session';

beforeEach(() => {
    vi.resetModules();
    localValues.clear();
    fetchMock.mockReset();
    vi.stubGlobal('localStorage', { removeItem: (key: string) => localValues.delete(key) });
    vi.stubGlobal('sessionStorage', sessionStorage);
    vi.stubGlobal('fetch', fetchMock);
});

test('restores through the cookie on reload and removes the legacy stored token', async () => {
    const payload = Buffer.from(JSON.stringify({ role: 'patient', exp: Math.floor(Date.now() / 1000) + 60 })).toString(
        'base64url',
    );
    const token = ['header', payload, 'signature'].join('.');
    localValues.set(legacyKey, token);
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: token })));
    const { restoreSession, session } = await import('../../src/api.ts');

    expect(session()).toBeNull();
    expect(await restoreSession()).toMatchObject({ token });
    expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/auth/refresh'),
        expect.objectContaining({ credentials: 'include', method: 'POST' }),
    );
    expect(session()?.token).toBe(token);
    expect(localValues.has(legacyKey)).toBe(false);
});

test('stays signed out when the refresh cookie has been revoked', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    const { restoreSession, session } = await import('../../src/api.ts');

    expect(await restoreSession()).toBeNull();
    expect(session()).toBeNull();
});
