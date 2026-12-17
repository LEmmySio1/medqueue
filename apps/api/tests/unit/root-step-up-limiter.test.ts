import { expect, test, vi } from 'vitest';
import type { Request, Response } from 'express';
import { PasswordHelper } from '@medqueue/utils';

const state = vi.hoisted(() => ({ executed: 0 }));
vi.mock('../../src/database/database.ts', () => ({
    dbConnection: {
        execute: async () => {
            state.executed += 1;
            return { rows: [] };
        },
    },
}));
const { default: RootPortalController } = await import('../../src/app/controllers/RootPortalController.ts');

/** Calls the restore handler as one root user and returns status, Retry-After and whether the database was reached. */
async function restore(rootUserId: number, passwordHash: string, currentPassword: string) {
    let status = 200;
    const headers: Record<string, string> = {};
    const response = {
        status(code: number) {
            status = code;
            return response;
        },
        set(name: string, value: string) {
            headers[name.toLowerCase()] = value;
            return response;
        },
        json() {
            return response;
        },
        send() {
            return response;
        },
    } as unknown as Response;
    const request = {
        params: { kind: 'patients', id: '77' },
        body: { currentPassword },
        authenticatedUser: { userId: rootUserId, role: 'root', passwordHash },
    } as unknown as Request;
    const before = state.executed;
    await RootPortalController.restoreDirectoryRecord(request, response);
    return { status, retryAfter: headers['retry-after'], reachedDatabase: state.executed > before };
}

test('SEC-16: five wrong root step-up passwords lock that root user with 429 + Retry-After, even for the right password', async () => {
    const hash = await PasswordHelper.hash('Correct-root-pass-1');
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const wrong = await restore(9001, hash, 'Wrong-root-pass-1');
        expect(wrong.status).toBe(400);
        expect(wrong.reachedDatabase).toBe(false);
    }
    const locked = await restore(9001, hash, 'Correct-root-pass-1');
    expect(locked.status).toBe(429);
    expect(Number(locked.retryAfter)).toBeGreaterThan(0);
    expect(locked.reachedDatabase).toBe(false);

    const otherRoot = await restore(9002, hash, 'Correct-root-pass-1');
    expect(otherRoot.status).not.toBe(429);
    expect(otherRoot.reachedDatabase).toBe(true);
});
