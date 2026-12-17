import { expect, test, vi } from 'vitest';

const state = vi.hoisted(() => ({ queries: [] as { text: string; values: unknown[] }[] }));
vi.mock('../../src/database/database.ts', async () => {
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const client = {
        query: async (config: { text: string; values?: unknown[] } | string, values?: unknown[]) => {
            const text = typeof config === 'string' ? config : config.text;
            state.queries.push({ text, values: values ?? (typeof config === 'string' ? [] : (config.values ?? [])) });
            return { rows: [], fields: [], rowCount: 0 };
        },
    };
    return { dbConnection: drizzle({ client: client as never }), pgPool: client };
});
import UserModel from '../../src/app/models/UserModel.ts';

test('DB-03: findByEmail compares lower(email) with the lowercased input, as a bound parameter', async () => {
    state.queries.length = 0;
    await UserModel.findByEmail('Fixture.User@Example.TEST');
    expect(state.queries).toHaveLength(1);
    const [{ text, values }] = state.queries;
    expect(text).toMatch(/lower\("users"\."email_address"\) = \$\d+/);
    expect(values).toContain('fixture.user@example.test');
    expect(text).not.toContain('Example.TEST');
});
