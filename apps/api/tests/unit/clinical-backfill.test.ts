import { assert, test } from 'vitest';
import { parseBackfillArguments } from '../../src/database/clinical-backfill.ts';

test('backfills default to a dry run and bounded batches', () => {
    assert.deepEqual(parseBackfillArguments([]), { apply: false, rotate: false, batchSize: 100 });
    assert.deepEqual(parseBackfillArguments(['--rotate', '--batch-size=25']), {
        apply: false,
        rotate: true,
        batchSize: 25,
    });
});

test('write mode requires maintenance and verified-backup acknowledgements', () => {
    assert.throws(() => parseBackfillArguments(['--apply']), /stop all database writers/);
    assert.throws(() => parseBackfillArguments(['--apply', '--backup-confirmed']), /maintenance-confirmed/);
    assert.equal(parseBackfillArguments(['--apply', '--backup-confirmed', '--maintenance-confirmed']).apply, true);
});

test('unknown flags and invalid batch sizes fail before a database connection', () => {
    for (const args of [
        ['--aply'],
        ['--batch-size=0'],
        ['--batch-size=501'],
        ['--batch-size=1.5'],
        ['--batch-size=abc'],
    ]) {
        assert.throws(() => parseBackfillArguments(args));
    }
});
