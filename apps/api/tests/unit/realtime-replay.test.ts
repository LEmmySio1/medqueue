import { beforeEach, expect, test, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';

const calls: { sql: string; params: unknown[] }[] = [];
let rows: Record<string, unknown>[] = [];
const execute = vi.fn(async (query: unknown) => {
    calls.push(new PgDialect().sqlToQuery(query as never));
    return { rows };
});
vi.mock('../../src/database/database.ts', () => ({ dbConnection: { execute }, pgPool: {} }));
vi.mock('../../src/app/models/UserModel.ts', () => ({ default: { findByIdAndRole: vi.fn() } }));
const { replayRealtimeEvents } = await import('../../src/app/services/RealtimeEventService.ts');

const root = { userId: 1, role: 'root' } as never;
const eventRow = (seq: number, id: string) => ({
    id,
    seq,
    eventType: 'appointment.updated',
    action: 'updated',
    scope: 'root',
    facilityId: null,
    subjectUserId: null,
    resourceType: 'appointment',
    resourceId: '1',
    invalidates: ['root.appointments'],
    occurredAt: new Date('2026-12-05T00:00:00Z'),
});

beforeEach(() => {
    calls.length = 0;
    rows = [];
});

test('replay orders by seq and filters with a bigint cursor', async () => {
    await replayRealtimeEvents(root, '41');
    expect(calls[0].sql).toMatch(/seq > \$1::bigint/);
    expect(calls[0].sql).toMatch(/order by seq asc/);
    expect(calls[0].params[0]).toBe('41');
});

test.each([
    ['abc'],
    ['-5'],
    ['0'],
    ['1.5'],
    ['00012'],
    ['4f9d2c1e-8a3b-4c7d-9e1f-2a6b5c4d3e2f'],
    ['1; drop table x'],
    ['9'.repeat(30)],
])('malformed Last-Event-ID %s is treated as no cursor without throwing', async (cursor) => {
    await expect(replayRealtimeEvents(root, cursor)).resolves.toEqual([]);
    expect(calls[0].sql).not.toMatch(/seq >/);
});

test('missing Last-Event-ID replays without a cursor', async () => {
    await replayRealtimeEvents(root, undefined);
    expect(calls[0].sql).not.toMatch(/seq >/);
});

test('each replayed event carries its seq as a numeric string id, kept in seq order', async () => {
    rows = [eventRow(7, '4f9d2c1e-8a3b-4c7d-9e1f-2a6b5c4d3e2f'), eventRow(8, '5a9d2c1e-8a3b-4c7d-9e1f-2a6b5c4d3e2f')];
    const result = await replayRealtimeEvents(root, '6');
    expect(result.map((item) => item.seq)).toEqual(['7', '8']);
    for (const item of result) expect(item.seq).toMatch(/^[1-9]\d*$/);
});
