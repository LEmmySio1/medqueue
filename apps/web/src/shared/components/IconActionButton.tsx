/** Renders an accessible icon-only table or modal action. @example <IconActionButton icon="×" label="Close" onClick={close} /> */
export function IconActionButton({
    icon,
    label,
    danger = false,
    onClick,
    disabled = false,
}: {
    /**
     * Represents icon.
     * @type {string}
     * @example
     * icon: undefined
     */

    icon: string;

    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */

    label: string;

    /**
     * Represents danger.
     * @type {boolean | undefined}
     * @example
     * danger: undefined
     */

    danger?: boolean;

    /**
     * Represents on Click.
     * @type {() => void}
     * @example
     * onClick: undefined
     */

    onClick: () => void;

    /**
     * Represents disabled.
     * @type {boolean | undefined}
     * @example
     * disabled: undefined
     */

    disabled?: boolean;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={onClick}
            disabled={disabled}
            className={`mr-1 inline-grid h-7 w-7 place-items-center rounded border text-base leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                danger
                    ? 'border-red-700 bg-red-700 text-white hover:border-red-800 hover:bg-red-800'
                    : 'border-slate-700 bg-slate-700 text-white hover:border-slate-800 hover:bg-slate-800'
            }`}
        >
            {icon}
        </button>
    );
}
