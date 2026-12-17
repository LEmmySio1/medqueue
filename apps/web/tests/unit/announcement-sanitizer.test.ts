// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { announcementPlainText, sanitizeAnnouncementHtml } from '../../src/utils/sanitizeAnnouncementHtml';

/** Drops whitespace and C0 control characters the way browsers do when resolving a URL scheme. */
const withoutControls = (value: string) =>
    Array.from(value)
        .filter((character) => character.charCodeAt(0) > 0x20)
        .join('');

/** SEC-01 invariants checked on the parsed output: no event handlers, no script/data URLs, no active elements, no url() styles. */
function expectInert(output: string) {
    const body = new DOMParser().parseFromString(`<body>${output}</body>`, 'text/html').body;
    expect(body.querySelector('script,svg,style,math,animate,iframe,object,embed')).toBeNull();
    for (const element of Array.from(body.querySelectorAll('*'))) {
        for (const attribute of Array.from(element.attributes)) {
            expect(attribute.name).not.toMatch(/^on/i);
            if (attribute.name === 'href' || attribute.name === 'src')
                expect(withoutControls(attribute.value)).not.toMatch(/^(?:javascript|data|vbscript):/i);
            // Only validated style values may remain (SEC-01: frontend keeps a safe subset).
            if (attribute.name === 'style') expect(attribute.value).not.toMatch(/url\(|expression\(|[<>"]/i);
        }
    }
}

test.each([
    ['<p/onmouseover=alert(1)>x</p>'],
    ['<a href="jav&#x61;script:alert(1)">a</a>'],
    ['<a href="java&#9;script:alert(1)">a</a>'],
    ['<a href="java\tscript:alert(1)">a</a>'],
    ['<img src=x onerror=alert(1)>'],
    ['<img src="javascript:alert(1)//api/announcement-assets/12345678-1234-1234-1234-123456789012.png">'],
    ['<svg onload=alert(1)><a href="https://x"><animate attributeName=href values=javascript:alert(1)>'],
    ['<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>'],
    [`<a href='https://x" onmouseover="alert(1)'>q</a>`],
    ['<p style="color:#fff;background:url(javascript:1)">s</p>'],
    ['<a href="data:text/html,<script>alert(1)</script>">d</a>'],
])('SEC-01 client sanitizer neutralises %s', (input) => {
    expectInert(sanitizeAnnouncementHtml(input));
});

test('SEC-01 client: event handler dropped, text kept', () => {
    const output = sanitizeAnnouncementHtml('<p/onmouseover=alert(1)>x</p>');
    expect(output).toContain('x');
    expect(output).not.toContain('onmouseover');
});

test('SEC-01 client: obfuscated javascript links keep the text and lose the href', () => {
    for (const href of ['jav&#x61;script:alert(1)', 'java&#9;script:alert(1)']) {
        const output = sanitizeAnnouncementHtml(`<a href="${href}">a</a>`);
        expect(output).toContain('>a</a>');
        expect(output).not.toContain('href');
    }
});

test('SEC-01 client: allowed markup survives', () => {
    expect(sanitizeAnnouncementHtml('<p>Hi <strong>there</strong></p>')).toContain('<strong>there</strong>');
    expect(sanitizeAnnouncementHtml('<a href="https://x.test/?a=1&amp;b=2" title="t">ok</a>')).toContain(
        'href="https://x.test/?a=1&amp;b=2"',
    );
    expect(sanitizeAnnouncementHtml('<a href="mailto:a@b.test">m</a>')).toContain('href="mailto:a@b.test"');
});

test('SEC-01 client: plain text extraction drops markup and scripts', () => {
    const text = announcementPlainText('<p>Hello</p><script>alert(1)</script>');
    expect(text).toContain('Hello');
    expect(text).not.toContain('alert');
});

test('SEC-11 drops remote images and keeps only own announcement assets', () => {
    const own = '/api/announcement-assets/12345678-1234-1234-1234-123456789012.png';
    expect(sanitizeAnnouncementHtml('<img src="https://x.test/a.png">')).not.toContain('<img');
    expect(sanitizeAnnouncementHtml('<img src="//x.test/a.png">')).not.toContain('<img');
    expect(sanitizeAnnouncementHtml(`<img src="${own}">`)).toContain(own);
});
