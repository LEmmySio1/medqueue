/**
 * Performs the label operation.
 * @param value - string, used as input for value.
 * @returns (value: string) => string, the result of the operation.
 * @example
 * label()
 */
const label = (value: string) => value.replace(/^./, (character) => character.toUpperCase());

/** Displays an appointment status with a semantic icon. @example <RootStatus value="pending" /> */
export default function RootStatus({
    value,
}: {
    /**
     * Represents value.
     * @type {unknown}
     * @example
     * value: undefined
     */
    value: unknown;
}) {
    /**
     * Stores status for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const status = value;
     */

    const status = String(value ?? 'pending');

    /**
     * Stores colors for the current UI state or rendering flow.
     * @type {Record<string, string>}
     * @example
     * const colors = value;
     */

    const colors: Record<string, string> = {
        pending: 'text-amber-800',
        confirmed: 'text-sky-700',
        ongoing: 'text-teal-700',
        completed: 'text-emerald-700',
        cancelled: 'text-red-700',
    };
    return (
        <span className={`inline-flex items-center gap-2 font-medium ${colors[status] ?? 'text-slate-700'}`}>
            <span aria-hidden="true">{status === 'completed' ? '✓' : status === 'cancelled' ? '×' : '●'}</span>
            {label(status)}
        </span>
    );
}
