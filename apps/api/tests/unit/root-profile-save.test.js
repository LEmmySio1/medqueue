import { beforeEach, expect, test, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import Controller from '../../src/app/controllers/RootPortalController.ts';
import { dbConnection as db } from '../../src/database/database.ts';

vi.mock('../../src/database/database.ts', () => ({
    dbConnection: { execute: vi.fn(), transaction: vi.fn() },
}));

beforeEach(() => vi.resetAllMocks());

async function save(fields) {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await Controller.updateDirectoryProfile(
        {
            params: { kind: 'doctors', id: '1' },
            body: {
                firstName: 'QA',
                lastName: 'Doctor',
                email: 'qa@example.test',
                ...fields,
            },
        },
        response,
    );
    return response.status.mock.calls[0][0];
}

test.each([{}, { dateOfBirth: '' }, { dateOfBirth: '   ' }, { dateOfBirth: '2000-02-29' }])(
    'saves a profile with %j',
    async (fields) => {
        db.execute
            .mockResolvedValueOnce({ rows: [{ id: 1, personId: 1 }] })
            .mockResolvedValueOnce({ rows: [{ email: 'qa@example.test' }] })
            .mockResolvedValueOnce({ rows: [] });
        const execute = vi.fn();
        db.transaction.mockImplementation((fn) => fn({ execute }));
        expect(await save(fields)).toBe(200);
        const query = new PgDialect().sqlToQuery(execute.mock.calls[1][0]);
        const param = query.sql.match(/date_of_birth=coalesce\(\$(\d+), date_of_birth\)/);
        expect(query.params[Number(param[1]) - 1]).toBe(fields.dateOfBirth?.trim() || null);
    },
);

test.each([{ dateOfBirth: '2001-02-29' }, { dateOfBirth: false }, { newPassword: 'short' }])(
    'rejects invalid input before writing',
    async (fields) => {
        expect(await save(fields)).toBe(400);
        expect(db.execute).not.toHaveBeenCalled();
    },
);
