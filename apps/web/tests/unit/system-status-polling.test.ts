import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { pollSystemStatus } from '../../src/pages/root/systemStatusPolling.ts';

const tab = Object.assign(new EventTarget(), { hidden: false });
const browser = new EventTarget();

beforeEach(() => {
    vi.useFakeTimers();
    tab.hidden = false;
    vi.stubGlobal('document', tab);
    vi.stubGlobal('window', Object.assign(browser, { setTimeout, clearTimeout }));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

test('refreshes in place after a failed poll and immediately when the tab becomes visible', async () => {
    const load = vi
        .fn<() => Promise<{ data: number }>>()
        .mockResolvedValueOnce({ data: 6 })
        .mockRejectedValueOnce(new Error('Network unavailable'))
        .mockResolvedValue({ data: 4 });
    const show = vi.fn();
    const showError = vi.fn();
    const stop = pollSystemStatus(load, show, showError);

    try {
        await vi.advanceTimersByTimeAsync(0);
        expect(show).toHaveBeenLastCalledWith(6);
        await vi.advanceTimersByTimeAsync(15_000);
        expect(showError).toHaveBeenCalledTimes(1);
        expect(show).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(15_000);
        expect(show).toHaveBeenLastCalledWith(4);

        tab.hidden = true;
        tab.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(30_000);
        expect(load).toHaveBeenCalledTimes(3);

        tab.hidden = false;
        tab.dispatchEvent(new Event('visibilitychange'));
        expect(load).toHaveBeenCalledTimes(4);
    } finally {
        stop();
    }
});

test('avoids overlapping reads and discards a pending result after leaving the page', async () => {
    const pending = Promise.withResolvers<{ data: string }>();
    const load = vi.fn<(signal: AbortSignal) => Promise<{ data: string }>>(() => pending.promise);
    const show = vi.fn();
    const showError = vi.fn();
    const stop = pollSystemStatus(load, show, showError);

    browser.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(load).toHaveBeenCalledTimes(1);

    stop();
    expect(load.mock.calls[0][0].aborted).toBe(true);
    pending.resolve({ data: '1.2.3' });
    browser.dispatchEvent(new Event('online'));
    tab.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(show).not.toHaveBeenCalled();
    expect(showError).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
});

test('times out a stalled read and retries', async () => {
    const load = vi
        .fn<(signal: AbortSignal) => Promise<{ data: string }>>()
        .mockImplementationOnce(
            (signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
        )
        .mockResolvedValue({ data: '1.2.3' });
    const show = vi.fn();
    const showError = vi.fn();
    const stop = pollSystemStatus(load, show, showError);

    try {
        await vi.advanceTimersByTimeAsync(10_000);
        expect(showError).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(15_000);
        expect(show).toHaveBeenLastCalledWith('1.2.3');
    } finally {
        stop();
    }
});
