import { expect, test, vi } from 'vitest';

vi.mock('../../src/database/database.ts', () => ({ dbConnection: {} }));
const { safeHtml } = await import('../../src/app/controllers/AnnouncementController.ts');

const asset = '/api/announcement-assets/12345678-1234-1234-1234-123456789012.png';

/** Asserts the SEC-01 invariants: no event handler attribute, no script or data URL, no script/svg/style element. */
function expectInert(output: string) {
    expect(output).not.toMatch(/\son[a-z]+\s*=/i);
    expect(output).not.toMatch(/(?:href|src)\s*=\s*["']?\s*(?:javascript|data):/i);
    expect(output).not.toMatch(/<\s*(?:script|svg|style|math|animate)\b/i);
}

test.each([
    ['<p/onmouseover=alert(1)>x</p>'],
    ['<a href="jav&#x61;script:alert(1)">a</a>'],
    ['<a href="java&#9;script:alert(1)">a</a>'],
    ['<a href="java\tscript:alert(1)">a</a>'],
    ['<img src=x onerror=alert(1)>'],
    [`<img src="javascript:alert(1)/${asset}">`],
    ['<scr<script>x</script>ipt>alert(1)</script>'],
    ['<svg><a href="https://x"><animate attributeName=href values=javascript:alert(1)>'],
    ['<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>'],
    [`<a href='https://x" onmouseover="alert(1)'>q</a>`],
    ['<p style="color:#fff;background:url(javascript:1)">s</p>'],
    ['<img src="https://x/a.png" alt="&quot;onerror=alert(1)">'],
])('SEC-01 server sanitizer neutralises %s', (input) => {
    expectInert(safeHtml(input) ?? '');
});

test('SEC-01 event handler on a slash-separated tag is dropped and the text kept', () => {
    expect(safeHtml('<p/onmouseover=alert(1)>x</p>')).toBe('<p>x</p>');
});

test('SEC-01 obfuscated javascript links keep the text but lose the href', () => {
    for (const href of ['jav&#x61;script:alert(1)', 'java&#9;script:alert(1)', 'java\tscript:alert(1)']) {
        const output = safeHtml(`<a href="${href}">a</a>`) ?? '';
        expect(output).toContain('>a</a>');
        expect(output).not.toContain('href');
    }
});

test('SEC-01 unsafe images are dropped, including a javascript URL that ends in an asset path', () => {
    expect(safeHtml('<img src=x onerror=alert(1)>') ?? '').not.toContain('<img');
    expect(safeHtml(`<img src="javascript:alert(1)/${asset}">`) ?? '').not.toContain('<img');
});

test('SEC-01 server style keeps only the allowlisted declarations', () => {
    expect(safeHtml('<p style="color:#fff;background:url(javascript:1)">s</p>')).toBe('<p style="color: #fff">s</p>');
});

test('SEC-01 an attribute-looking alt value stays inside alt', () => {
    const output = safeHtml(`<img src="${asset}" alt="&quot;onerror=alert(1)">`) ?? '';
    expect(output).toContain('<img');
    expect(output).toContain(`src="${asset}"`);
    expectInert(output);
});

test('SEC-11 remote https images are dropped and only own announcement assets are kept', () => {
    expect(safeHtml('<p>a<img src="https://x/a.png"></p>') ?? '').not.toContain('<img');
    expect(safeHtml('<img src="//evil.test/a.png">') ?? '').not.toContain('<img');
    expect(safeHtml(`<img src="${asset}">`) ?? '').toContain(asset);
});

test('SEC-01 allowed markup survives', () => {
    const link = safeHtml('<a href="https://x.test/?a=1&amp;b=2" title="t">ok</a>') ?? '';
    expect(link).toContain('href="https://x.test/?a=1&amp;b=2"');
    expect(link).not.toContain('&amp;amp;');
    expect(link).toContain('title="t"');
    expect(safeHtml('<a href="mailto:a@b.test">m</a>')).toContain('href="mailto:a@b.test"');
    expect(safeHtml('<table><tbody><tr><td colspan="2">c</td></tr></tbody></table>')).toContain('colspan="2"');
    expect(safeHtml(`<img src="${asset}">`)).toContain(`src="${asset}"`);
});

test('SEC-01 oversized input is rejected and pathological input finishes quickly', () => {
    expect(safeHtml('a'.repeat(20_001))).toBeUndefined();
    const started = performance.now();
    safeHtml('<a'.repeat(9999));
    expect(performance.now() - started).toBeLessThan(100);
});
