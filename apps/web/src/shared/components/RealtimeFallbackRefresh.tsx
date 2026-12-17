import { IconRefresh } from '@tabler/icons-react';
import { useRealtimeHealth } from '../../realtime/RealtimeProvider.tsx';

/** Provides a portal-wide recovery action only while the live-update stream is unavailable. */
export function RealtimeFallbackRefresh() {
    const streamState = useRealtimeHealth();
    if (streamState !== 'offline' && streamState !== 'reconnecting') return null;

    return (
        <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded border border-amber-700 bg-amber-600 px-3 text-sm font-bold text-white transition-colors hover:bg-amber-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
            aria-label="Live updates are unavailable. Refresh this portal page."
            title="Live updates are unavailable. Refresh this portal page."
        >
            <IconRefresh aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Refresh</span>
        </button>
    );
}
