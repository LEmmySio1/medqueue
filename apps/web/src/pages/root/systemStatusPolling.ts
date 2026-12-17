const refreshIntervalMs = 15_000;
const requestTimeoutMs = 10_000;

/** Polls one status endpoint while the tab is visible. @example const stop = pollSystemStatus(load, show, showError); */
export function pollSystemStatus<T>(
    load: (signal: AbortSignal) => Promise<{ data: T }>,
    onSuccess: (data: T) => void,
    onError: () => void,
) {
    let timer: number | undefined;
    let inFlight: AbortController | undefined;
    let stopped = false;

    async function refresh() {
        if (document.hidden || inFlight || stopped) return;

        window.clearTimeout(timer);
        const controller = new AbortController();
        inFlight = controller;
        const deadline = window.setTimeout(() => controller.abort(), requestTimeoutMs);
        try {
            const { data } = await load(controller.signal);
            if (!stopped) onSuccess(data);
        } catch {
            if (!stopped) onError();
        } finally {
            window.clearTimeout(deadline);
            inFlight = undefined;
            if (!stopped && !document.hidden) {
                timer = window.setTimeout(refresh, refreshIntervalMs);
            }
        }
    }

    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    void refresh();

    return () => {
        stopped = true;
        inFlight?.abort();
        window.clearTimeout(timer);
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('online', refresh);
    };
}
