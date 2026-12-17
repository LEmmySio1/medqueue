/** Runs bounded transient-data cleanup at startup and hourly, without overlapping runs. */
export function startRetentionCleanup(cleanup: () => Promise<void>, log: Pick<Console, 'error'> = console): () => void {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
        try {
            await cleanup();
        } catch {
            log.error('Expired operational data cleanup failed; retrying in one hour.');
        } finally {
            if (!stopped) {
                timer = setTimeout(() => void run(), 60 * 60 * 1000);
                timer.unref();
            }
        }
    };
    void run();
    return () => {
        stopped = true;
        if (timer) clearTimeout(timer);
    };
}
