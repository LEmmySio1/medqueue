/**
 * Covers retained list content while a refreshed request is pending.
 *
 * @example
 * <section className="relative">{refreshing && <ListLoadingOverlay />}</section>
 */
export function ListLoadingOverlay({ label = 'Refreshing list' }: { label?: string }) {
    return (
        <div
            className="absolute inset-0 z-10 grid place-items-center bg-white/70 backdrop-blur-[1px]"
            role="status"
            aria-live="polite"
            aria-label={label}
        >
            <div className="flex items-center gap-3 rounded bg-white px-4 py-3 text-sm font-bold text-teal-900 shadow-sm">
                <span className="size-5 animate-spin rounded-full border-2 border-teal-200 border-t-teal-700 motion-reduce:animate-none" />
                {label}
            </div>
        </div>
    );
}
