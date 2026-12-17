import { assert, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { rootDirectoryLabelForKind } from '../../src/pages/root/shared/rootDirectoryLabels.ts';

test('root staff editor uses the complete staff account label', () => {
    const title = `Edit ${rootDirectoryLabelForKind('staff').replace(/^./, (letter) => letter.toUpperCase())} Account`;
    assert.equal(title, 'Edit Staff Account');
    const dialog = readFileSync(new URL('../../src/pages/root/RootRecordEditDialog.tsx', import.meta.url), 'utf8');
    assert.match(dialog, /title=\{`Edit \$\{accountTitle\}`\}/);
    assert.match(dialog, /\$\{kindLabel\.slice\(1\)\} Account/);
});
