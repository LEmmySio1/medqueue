import { afterEach, expect, test } from 'vitest';
import type { PortalVisuals } from '../../src/shared/components/usePortalVisuals.ts';

const values = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
        getItem: (key: string) => values.get(key) ?? null,
        removeItem: (key: string) => values.delete(key),
        setItem: (key: string, value: string) => values.set(key, value),
    },
});

const { setPortalVisuals, subscribePortalVisuals } = await import('../../src/shared/components/usePortalVisuals.ts');

const defaults: PortalVisuals = {
    showAdminPageHeaders: true,
    showRootPageHeaders: true,
    themeSwitchingEnabled: true,
};

afterEach(() => setPortalVisuals(defaults));

test('publishes saved visual settings to every mounted portal consumer', () => {
    const received: PortalVisuals[] = [];
    const unsubscribe = subscribePortalVisuals((visuals) => received.push(visuals));
    const changed = { ...defaults, showRootPageHeaders: false, themeSwitchingEnabled: false };

    setPortalVisuals(changed);
    unsubscribe();

    expect(received).toEqual([changed]);
});
