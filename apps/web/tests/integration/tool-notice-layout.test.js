import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const toolNoticeSources = [
    '../../src/shared/components/FileManager.tsx',
    '../../src/shared/components/ReportWorkspace.tsx',
    '../../src/shared/components/TemplateManager.tsx',
].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'));

test('tool notice spacing mounts only when feedback exists', () => {
    toolNoticeSources.forEach((source) => {
        expect(source).toContain('notice && (');
        expect(source).toContain('<div className="mt-6" aria-live="polite">');
        expect(source).not.toContain('{notice && <Notice');
    });
});
