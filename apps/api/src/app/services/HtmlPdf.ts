import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer';

const windowsBrowserFallbacks = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

type PdfBrowserCandidateOptions = {
    platform?: NodeJS.Platform;
    configuredExecutablePath?: string;
    pathExists?: (path: string) => boolean;
};

/** Selects the configured or available browser executables for server-side PDF rendering. */
export function pdfBrowserExecutableCandidates({
    platform = process.platform,
    configuredExecutablePath = process.env.PUPPETEER_EXECUTABLE_PATH,
    pathExists = existsSync,
}: PdfBrowserCandidateOptions = {}): Array<string | undefined> {
    if (configuredExecutablePath) return [configuredExecutablePath];

    if (platform !== 'win32') return [undefined];

    return [undefined, ...windowsBrowserFallbacks.filter(pathExists)];
}

/** Renders a self-contained report document to a print-ready PDF. */
export async function renderHtmlPdf(html: string): Promise<Buffer> {
    let lastLaunchError: unknown;
    let browser: Awaited<ReturnType<typeof puppeteer.launch>> | undefined;

    for (const executablePath of pdfBrowserExecutableCandidates()) {
        try {
            browser = await puppeteer.launch({
                headless: true,
                executablePath,
                args: ['--no-sandbox', '--disable-setuid-sandbox'],
            });
            break;
        } catch (error) {
            lastLaunchError = error;
        }
    }

    if (!browser) throw lastLaunchError;

    try {
        const page = await browser.newPage();
        // Templates are written by facility admins: no script and no network access while rendering.
        await page.setJavaScriptEnabled(false);
        await page.setRequestInterception(true);
        page.on('request', (pending) => {
            if (pending.url().startsWith('data:') || pending.url() === 'about:blank') void pending.continue();
            else void pending.abort();
        });
        await page.setContent(html, { waitUntil: 'domcontentloaded' });
        return Buffer.from(
            await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: { top: '16mm', right: '14mm', bottom: '16mm', left: '14mm' },
            }),
        );
    } finally {
        await browser.close();
    }
}
