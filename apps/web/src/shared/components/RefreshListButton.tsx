import { actionButtonClass } from './actionButtonClass';
import { useRealtimeHealth } from '../../realtime/RealtimeProvider.tsx';

/** Renders a labeled control that reloads the current list. @example <RefreshListButton onClick={refresh} /> */
export function RefreshListButton({ onClick, loading = false }: { onClick: () => void; loading?: boolean }) {
    const streamState = useRealtimeHealth();
    // Admin and root shells provide one portal-wide fallback so every route has
    // the same recovery action instead of duplicating it in list control bars.
    if (streamState) return null;

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={loading}
            aria-label="Refresh list while live updates reconnect"
            title="Live updates are unavailable. Refresh this list."
            className={`${actionButtonClass('secondary')} shrink-0`}
        >
            <IconRefresh
                aria-hidden="true"
                className={`size-5 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`}
            />
            <span>Refresh</span>
        </button>
    );
}
import { IconRefresh } from '@tabler/icons-react';
