import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';

test('API entry refuses to start without CAPTCHA_SECRET or JWT_SECRET (presence check, no value logged)', () => {
    const source = readFileSync(new URL('../../src/index.ts', import.meta.url), 'utf8');
    expect(source).toMatch(/!process\.env\.CAPTCHA_SECRET\?\.trim\(\) && !process\.env\.JWT_SECRET\?\.trim\(\)/);
    expect(source).toMatch(/throw new Error\('CAPTCHA_SECRET or JWT_SECRET must be configured\.'\)/);
    expect(source).not.toMatch(/console\.\w+\([^)]*(CAPTCHA_SECRET|JWT_SECRET)\]?\)/);
});
