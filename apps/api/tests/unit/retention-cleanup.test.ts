import { afterEach, describe, expect, it, vi } from 'vitest';
import { startRetentionCleanup } from '../../src/app/services/RetentionCleanup.ts';

afterEach(() => vi.useRealTimers());

describe('transient-data cleanup lifecycle', () => {
    it('runs immediately, never overlaps, and stops scheduling after shutdown', async () => {
        vi.useFakeTimers();
        let finish!: () => void;
        const cleanup = vi.fn(
            () =>
                new Promise<void>((resolve) => {
                    finish = resolve;
                }),
        );
        const stop = startRetentionCleanup(cleanup);
        expect(cleanup).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);
        expect(cleanup).toHaveBeenCalledTimes(1);
        finish();
        await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
        expect(cleanup).toHaveBeenCalledTimes(2);
        stop();
        finish();
        await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);
        expect(cleanup).toHaveBeenCalledTimes(2);
    });

    it('retries failures without logging database errors or parameters', async () => {
        vi.useFakeTimers();
        const cleanup = vi
            .fn()
            .mockRejectedValueOnce(new Error('private database parameters'))
            .mockResolvedValue(undefined);
        const log = { error: vi.fn() };
        const stop = startRetentionCleanup(cleanup, log);
        await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
        expect(cleanup).toHaveBeenCalledTimes(2);
        expect(log.error).toHaveBeenCalledWith('Expired operational data cleanup failed; retrying in one hour.');
        stop();
        expect(vi.getTimerCount()).toBe(0);
    });
});
