import { expect, test, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';

const captured: string[] = [];
const render = (query: unknown) => new PgDialect().sqlToQuery(query as never).sql;
const execute = vi.fn(async (query: unknown) => {
    captured.push(render(query));
    return { rows: [{ ok: 1 }] };
});
vi.mock('../../src/database/database.ts', () => ({
    dbConnection: { execute, transaction: async (cb: (tx: unknown) => unknown) => cb({ execute }) },
}));
vi.mock('../../src/app/services/NotificationService.ts', () => ({ createNotification: vi.fn(async () => {}) }));
vi.mock('../../src/app/services/RealtimeEventService.ts', () => ({ recordRealtimeEvent: vi.fn(async () => 'e') }));
vi.mock('../../src/app/services/ClinicalEncryption.ts', () => ({
    encryptClinical: (value: unknown) => value,
    decryptClinicalResult: (result: unknown) => result,
}));
const { default: PortalController } = await import('../../src/app/controllers/PortalController.ts');

function call(handler: (req: never, res: never) => Promise<unknown>, request: Record<string, unknown>) {
    const res = {
        statusCode: 200,
        body: undefined as unknown,
        status(code: number) {
            res.statusCode = code;
            return res;
        },
        json(payload: unknown) {
            res.body = payload;
            return res;
        },
    };
    return handler(request as never, res as never).then(() => res);
}
const root = { userId: 1, role: 'root' };

test.each([
    ['stopSchedulePreset', { params: { presetId: '3' } }],
    ['setScheduleClosed via closeSchedule', { params: { scheduleId: '3' } }],
    ['deleteSchedule', { params: { scheduleId: '3' } }],
])('SEC-05 %s returns 400, not 500, when the body is missing', async (name, base) => {
    const handler = name.startsWith('stop')
        ? PortalController.stopSchedulePreset
        : name.startsWith('delete')
          ? PortalController.deleteSchedule
          : ((PortalController as unknown as Record<string, (req: never, res: never) => Promise<unknown>>)
                .closeSchedule ?? (PortalController as never));
    expect(typeof handler).toBe('function');
    const res = await call(handler.bind(PortalController) as never, { ...base, authenticatedUser: root });
    expect(res.statusCode).toBe(400);
});

test.each(['confirmAppointment', 'cancelAppointment'] as const)(
    'SEC-03 %s refuses a doctor who neither is appointed nor attends the visit (403, no update)',
    async (method) => {
        captured.length = 0;
        execute.mockImplementation(async (query: unknown) => {
            const text = render(query);
            captured.push(text);
            if (/as handled/.test(text)) return { rows: [{ id: 5, handled: false }] };
            return { rows: [{ ok: 1 }] };
        });
        const res = await call(PortalController[method].bind(PortalController) as never, {
            params: { appointmentId: '5' },
            body: { facilityId: 2 },
            authenticatedUser: { userId: 9, role: 'doctor' },
        });
        expect(res.statusCode).toBe(403);
        expect(captured.some((text) => /update appointments a set status/.test(text))).toBe(false);
    },
);

test.each(['confirmAppointment', 'cancelAppointment'] as const)(
    'SEC-03 %s keeps referralVisitAccess in the UPDATE for a handling doctor',
    async (method) => {
        captured.length = 0;
        execute.mockImplementation(async (query: unknown) => {
            const text = render(query);
            captured.push(text);
            if (/as handled/.test(text)) return { rows: [{ id: 5, handled: true }] };
            return { rows: [{ ok: 1 }] };
        });
        await call(PortalController[method].bind(PortalController) as never, {
            params: { appointmentId: '5' },
            body: { facilityId: 2 },
            authenticatedUser: { userId: 9, role: 'doctor' },
        });
        const update = captured.find((text) => /update appointments a set status/.test(text));
        expect(update).toMatch(/care_referrals referral/);
    },
);

test('SEC-03 admin is not restricted by doctor scope', async () => {
    captured.length = 0;
    execute.mockImplementation(async (query: unknown) => {
        captured.push(render(query));
        return { rows: [{ ok: 1 }] };
    });
    await call(PortalController.confirmAppointment.bind(PortalController) as never, {
        params: { appointmentId: '5' },
        body: { facilityId: 2 },
        authenticatedUser: { userId: 3, role: 'admin' },
    });
    expect(captured.some((text) => /as handled/.test(text))).toBe(false);
});
