/** Displays the shared loading indicator used by data-backed views. @example <LoadingState label="Loading" /> */
export function LoadingState({
    label = 'Loading records',
}: {
    /**
     * Represents label.
     * @type {string | undefined}
     * @example
     * label: undefined
     */
    label?: string;
}) {
    return (
        <div
            className="flex min-h-36 items-center justify-center gap-3 text-sm font-bold text-slate-600"
            role="status"
            aria-live="polite"
        >
            <span
                className="h-[1.4rem] w-[1.4rem] animate-spin rounded-full border-[3px] border-[#cbece7] border-t-clinical motion-reduce:animate-none"
                aria-hidden="true"
            />
            <span className="portal-preloader-label">{label}</span>
        </div>
    );
}
