import { expect, test, vi } from 'vitest';

type RequestHandler = (request: { url(): string; continue(): void; abort(): void }) => void;
const page = vi.hoisted(() => ({
    calls: [] as string[],
    handler: undefined as RequestHandler | undefined,
}));
vi.mock('puppeteer', () => ({
    default: {
        launch: vi.fn(async () => ({
            newPage: async () => ({
                setJavaScriptEnabled: async (enabled: boolean) => page.calls.push(`javascript:${enabled}`),
                setRequestInterception: async (enabled: boolean) => page.calls.push(`intercept:${enabled}`),
                on: (event: string, handler: RequestHandler) => {
                    page.calls.push(`on:${event}`);
                    page.handler = handler;
                },
                setContent: async () => page.calls.push('content'),
                pdf: async () => new Uint8Array([37, 80, 68, 70]),
            }),
            close: async () => page.calls.push('close'),
        })),
    },
}));
const { renderHtmlPdf } = await import('../../src/app/services/HtmlPdf.ts');

test('SEC-04: template PDFs render with JavaScript off and requests intercepted before content loads', async () => {
    await renderHtmlPdf('<p>x</p><script>document.body.innerText="JS-RAN"</script>');
    expect(page.calls.indexOf('javascript:false')).toBeGreaterThanOrEqual(0);
    expect(page.calls.indexOf('intercept:true')).toBeGreaterThanOrEqual(0);
    expect(page.calls.indexOf('javascript:false')).toBeLessThan(page.calls.indexOf('content'));
    expect(page.calls.indexOf('on:request')).toBeLessThan(page.calls.indexOf('content'));
    expect(page.calls.at(-1)).toBe('close');
});

test.each([
    ['https://169.254.169.254/latest/meta-data/', 'abort'],
    ['http://localhost:3711/api/root/overview', 'abort'],
    ['file:///C:/Windows/win.ini', 'abort'],
    ['data:image/png;base64,AAAA', 'continue'],
    ['about:blank', 'continue'],
])('SEC-04: a render request to %s is %sed', (url, expected) => {
    let outcome = '';
    page.handler!({
        url: () => url,
        continue: () => {
            outcome = 'continue';
        },
        abort: () => {
            outcome = 'abort';
        },
    });
    expect(outcome).toBe(expected);
});
