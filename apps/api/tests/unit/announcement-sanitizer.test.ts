import { expect, test, vi } from 'vitest';

vi.mock('../../src/database/database.ts', () => ({ dbConnection: {} }));
const { safeHtml } = await import('../../src/app/controllers/AnnouncementController.ts');

test.each([
    ['<p/onmouseover=alert(1)>x</p>', 'onmouseover'],
    ['<a href="jav&#x61;script:alert(1)">x</a>', 'script:'],
    ['<a href="java&#9;script:alert(1)">x</a>', 'script:'],
    ['<a href=" javascript:alert(1)">x</a>', 'javascript'],
    ['<img src=x onerror=alert(1)>', '<img'],
    ['<script>alert(1)</script>ok', 'script'],
    ['<p onclick="x">a</p>', 'onclick'],
])('strips executable content from %s', (input, forbidden) => {
    expect(safeHtml(input) ?? '').not.toContain(forbidden);
});

test('keeps allowed formatting, safe links and https images', () => {
    const out = safeHtml(
        '<p style="color:#fff">Hi <strong>there</strong> <a href="https://a.test/x?a=1&b=2">l</a></p>',
    );
    expect(out).toContain('<strong>there</strong>');
    expect(out).toContain('href="https://a.test/x?a=1&amp;b=2"');
    expect(out).toContain('style="color: #fff"');
});

test('rejects an unanchored asset path and decodes entities before checking', () => {
    expect(
        safeHtml('<img src="javascript:alert(1)//api/announcement-assets/12345678-1234-1234-1234-123456789012.png">') ??
            '',
    ).not.toContain('<img');
    expect(safeHtml('<a href="https://x.test/?a=1&amp;b=2">l</a>')).toContain('href="https://x.test/?a=1&amp;b=2"');
    expect(safeHtml('<a href="&#106;avascript:alert(1)">l</a>') ?? '').not.toContain('href');
    expect(safeHtml('<textarea>x</textarea>ok')).toBe('ok');
});

test('does not scan quadratically on unclosed tags', () => {
    const started = Date.now();
    safeHtml('<a'.repeat(9999));
    expect(Date.now() - started).toBeLessThan(150);
});
