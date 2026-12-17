import { describe, expect, it } from 'vitest';
import { pdfBrowserExecutableCandidates } from '../../src/app/services/HtmlPdf.ts';

describe('pdfBrowserExecutableCandidates', () => {
    it('uses an explicitly configured browser without fallback candidates', () => {
        expect(
            pdfBrowserExecutableCandidates({
                platform: 'win32',
                configuredExecutablePath: 'D:\\Browsers\\chrome.exe',
                pathExists: () => true,
            }),
        ).toEqual(['D:\\Browsers\\chrome.exe']);
    });

    it('tries installed Edge after Puppeteer default browser on Windows', () => {
        expect(
            pdfBrowserExecutableCandidates({
                platform: 'win32',
                configuredExecutablePath: '',
                pathExists: (path) => path.includes('(x86)'),
            }),
        ).toEqual([undefined, 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe']);
    });

    it('does not add Windows fallback browsers on other platforms', () => {
        expect(
            pdfBrowserExecutableCandidates({
                platform: 'linux',
                configuredExecutablePath: '',
                pathExists: () => true,
            }),
        ).toEqual([undefined]);
    });
});
