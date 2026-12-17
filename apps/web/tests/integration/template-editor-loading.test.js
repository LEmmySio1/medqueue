import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const emailHost = readFileSync(new URL('../../src/shared/components/EmailContentEditor.tsx', import.meta.url), 'utf8');
const emailFrame = readFileSync(new URL('../../src/email-editor.tsx', import.meta.url), 'utf8');
const templateManager = readFileSync(
    new URL('../../src/shared/components/TemplateManager.tsx', import.meta.url),
    'utf8',
);

test('template editors stay busy until selected content is inserted', () => {
    expect(emailHost).toContain("import { type ReactNode, useEffect, useRef, useState } from 'react';");
    expect(emailHost).toContain("| { type: 'email-editor:content-ready' }");
    expect(emailHost).toContain("if (event.data.type === 'email-editor:content-ready')");
    expect(emailHost).toContain('aria-busy={!contentReady}');
    expect(emailFrame).toContain('const hasPendingContent = useRef(false);');
    expect(emailFrame).toContain("post({ type: 'email-editor:content-ready' });");
    expect(templateManager).toContain('const contentReady = editor !== null;');
    expect(templateManager).toContain('Loading template content…');
});

test('email templates receive selected-template variable menus above the isolated editor', () => {
    expect(emailHost).toContain('toolbar?: ReactNode;');
    expect(emailHost).toContain('aria-label="Template variables"');
    expect(templateManager).toContain('const emailPortalLinks = selected?.variables?.filter');
    expect(templateManager).toContain('label="Portal links"');
    expect(templateManager).toContain('label="Available data"');
    expect(templateManager).toContain('toolbar={emailVariableToolbar}');
    expect(templateManager).toContain('onReady={(insert, insertContent) => {');
});

test('email editor does not reload its document after its own typing update', () => {
    expect(emailHost).toContain('const lastEditorHtml = useRef<string | null>(null);');
    expect(emailHost).toContain('html !== lastEditorHtml.current');
    expect(emailHost).toContain('lastEditorHtml.current = event.data.html;');
});

test('email variable insertion preserves the editor selection after a menu receives focus', () => {
    expect(emailFrame).toContain('const lastSelection = useRef({ from: 1, to: 1 });');
    expect(emailFrame).toContain("ref.editor?.on('selectionUpdate', rememberSelection);");
    expect(emailFrame).toContain('const { from, to } = lastSelection.current;');
    expect(emailFrame).toContain("event.data.type === 'email-editor:insert-variable'");
    expect(emailFrame).toContain('.insertContentAt(');
    expect(templateManager).toContain('onMouseDown={(event) => event.preventDefault()}');
});

test('available data presents nested object properties and repeatable collections as guided insertions', () => {
    expect(templateManager).toContain('function variableMenuTree(variables: TemplateVariable[]): VariableMenuNode[]');
    expect(templateManager).toContain('Repeat this section once for every item');
    expect(templateManager).toContain('Insert repeatable section');
    expect(templateManager).toContain('Item properties — use inside the repeatable section');
    expect(templateManager).toContain('onSelectToken={applyToken}');
    expect(templateManager).toContain('onSelectToken={insertEmailTemplateSyntax}');
    expect(emailHost).toContain("type: 'email-editor:insert-content', content");
    expect(emailFrame).toContain("type: 'email-editor:insert-content'; content: string");
});

test('editor readiness registration does not loop when its parent recreates callbacks', () => {
    expect(templateManager).toContain('const onReadyRef = useRef(onReady);');
    expect(templateManager).toContain('onReadyRef.current = onReady;');
    expect(templateManager).toContain('}, [editor]);');
    expect(emailHost).toContain('const onReadyRef = useRef(onReady);');
    expect(emailHost).toContain('onReadyRef.current?.(');
});
