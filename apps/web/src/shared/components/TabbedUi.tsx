import { useRef, type KeyboardEvent, type ReactNode } from 'react';

/**
 * Defines the tab Item type.
 * @example
 * const value: TabItem = undefined as TabItem;
 */

export type TabItem<T extends string> = {
    /**
     * Represents value.
     * @type {T}
     * @example
     * value: undefined
     */
    value: T;
    /**
     * Represents label.
     * @type {ReactNode}
     * @example
     * label: undefined
     */
    label: ReactNode;
    /**
     * Represents disabled.
     * @type {boolean | undefined}
     * @example
     * disabled: undefined
     */
    disabled?: boolean;
};

/**
 * Defines the tabbed Ui Props type.
 * @example
 * const value: TabbedUiProps = undefined as TabbedUiProps;
 */

type TabbedUiProps<T extends string> = {
    /**
     * Represents id.
     * @type {string}
     * @example
     * id: undefined
     */

    id: string;

    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */

    label: string;

    /**
     * Represents items.
     * @type {readonly TabItem<T>[]}
     * @example
     * items: undefined
     */

    items: readonly TabItem<T>[];

    /**
     * Represents value.
     * @type {T}
     * @example
     * value: undefined
     */

    value: T;

    /**
     * Represents on Change.
     * @type {(value: T) => void}
     * @example
     * onChange: undefined
     */

    onChange: (value: T) => void;

    /**
     * Represents variant.
     * @type {"surface" | "underline" | undefined}
     * @example
     * variant: undefined
     */

    variant?: 'surface' | 'underline';

    /**
     * Represents class Name.
     * @type {string | undefined}
     * @example
     * className: undefined
     */

    className?: string;

    /**
     * Makes each tab occupy an equal share of the available tab-list width.
     */
    fullWidth?: boolean;
};

/** Renders a keyboard-accessible controlled tab list with standardized clinical styling. @example <TabbedUi id="appointment-status" label="Appointment Status" items={tabs} value={status} onChange={setStatus} /> */
export function TabbedUi<T extends string>({
    id,
    label,
    items,
    value,
    onChange,
    variant = 'underline',
    className = '',
    fullWidth = false,
}: TabbedUiProps<T>) {
    /**
     * Stores buttons for the current UI state or rendering flow.
     * @type {import("react").RefObject<(HTMLButtonElement | null)[]>}
     * @example
     * const buttons = value;
     */

    const buttons = useRef<Array<HTMLButtonElement | null>>([]);

    /**
     * Performs the move Focus operation.
     * @param event - KeyboardEvent<HTMLButtonElement>, used as input for event.
     * @param index - number, used as input for index.
     * @returns (event: KeyboardEvent<HTMLButtonElement>, index: number) => void, the result of the operation.
     * @example
     * moveFocus()
     */

    const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        /**
         * Stores enabled for the current UI state or rendering flow.
         * @type {number[]}
         * @example
         * const enabled = value;
         */

        const enabled = items
            .map((item, itemIndex) => (item.disabled ? -1 : itemIndex))
            .filter((itemIndex) => itemIndex >= 0);

        /**
         * Stores current for the current UI state or rendering flow.
         * @type {number}
         * @example
         * const current = value;
         */

        const current = enabled.indexOf(index);
        if (current < 0) return;

        /**
         * Stores key for the current UI state or rendering flow.
         * @type {string}
         * @example
         * const key = value;
         */

        const key = event.key;

        /**
         * Stores next Index for the current UI state or rendering flow.
         * @type {number | undefined}
         * @example
         * const nextIndex = value;
         */

        const nextIndex =
            key === 'Home'
                ? enabled[0]
                : key === 'End'
                  ? enabled[enabled.length - 1]
                  : key === 'ArrowRight'
                    ? enabled[(current + 1) % enabled.length]
                    : key === 'ArrowLeft'
                      ? enabled[(current - 1 + enabled.length) % enabled.length]
                      : undefined;
        if (nextIndex === undefined) return;
        event.preventDefault();
        buttons.current[nextIndex]?.focus();
        onChange(items[nextIndex].value);
    };

    /**
     * Stores is Underline for the current UI state or rendering flow.
     * @type {boolean}
     * @example
     * const isUnderline = value;
     */

    const isUnderline = variant === 'underline';
    return (
        <div
            role="tablist"
            data-tabbed-ui={variant}
            aria-label={label}
            className={`tabbed-ui tabbed-ui--${variant} ${isUnderline ? `flex border-b border-slate-200 ${fullWidth ? 'w-full' : ''}` : 'flex gap-1 overflow-x-auto rounded-[3px] border border-teal-100 bg-teal-50 p-1'} ${className}`}
        >
            {items.map((item, index) => {
                /**
                 * Stores selected for the current UI state or rendering flow.
                 * @type {boolean}
                 * @example
                 * const selected = value;
                 */

                const selected = item.value === value;
                return (
                    <button
                        key={item.value}
                        ref={(element) => {
                            buttons.current[index] = element;
                        }}
                        type="button"
                        role="tab"
                        id={`${id}-tab-${item.value}`}
                        aria-controls={`${id}-panel-${item.value}`}
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        disabled={item.disabled}
                        onKeyDown={(event) => moveFocus(event, index)}
                        onClick={() => onChange(item.value)}
                        className={
                            isUnderline
                                ? `border-b-2 px-4 py-3 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 ${fullWidth ? 'min-w-0 flex-1' : ''} ${selected ? 'border-teal-700 bg-teal-700 text-white' : 'border-transparent text-slate-600 hover:text-teal-800'}`
                                : `min-h-10 shrink-0 rounded-[3px] px-4 py-2 text-xs font-bold text-teal-900 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 ${selected ? 'bg-teal-700 text-white shadow-sm' : ''}`
                        }
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
}

/** Associates a controlled panel with a TabbedUi item and renders it only while selected. @example <TabbedPanel id="details" value="summary" selectedValue={tab}>...</TabbedPanel> */
export function TabbedPanel<T extends string>({
    id,
    value,
    selectedValue,
    children,
    className = '',
}: {
    /**
     * Represents id.
     * @type {string}
     * @example
     * id: undefined
     */

    id: string;

    /**
     * Represents value.
     * @type {T}
     * @example
     * value: undefined
     */

    value: T;

    /**
     * Represents selected Value.
     * @type {T}
     * @example
     * selectedValue: undefined
     */

    selectedValue: T;

    /**
     * Represents children.
     * @type {ReactNode}
     * @example
     * children: undefined
     */

    children: ReactNode;

    /**
     * Represents class Name.
     * @type {string | undefined}
     * @example
     * className: undefined
     */

    className?: string;
}) {
    if (value !== selectedValue) return null;
    return (
        <section
            id={`${id}-panel-${value}`}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${value}`}
            className={className}
        >
            {children}
        </section>
    );
}
