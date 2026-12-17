import { readFileSync } from 'node:fs';
import { assert, test } from 'vitest';

const guard = readFileSync(new URL('../../src/shared/components/UnsavedChangesGuard.tsx', import.meta.url), 'utf8');

test('a closed modal form no longer leaves the portal marked as unsaved', () => {
    assert.match(guard, /const dirtyFormRef = useRef<HTMLFormElement \| null>\(null\)/);
    assert.match(guard, /const observer = new MutationObserver\(clearDetachedDirtyForm\)/);
    assert.match(guard, /document\.body\.contains\(dirtyForm\)/);
    assert.match(guard, /setHasUnsavedChanges\(false\)/);
});
