import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
    calculateDropdownPopupPosition,
    type DropdownAlignment,
    type DropdownPlacement,
} from '../../utils/dropdownPosition';

/**
 * Defines the searchable Dropdown Option type.
 * @example
 * const value: SearchableDropdownOption = undefined as SearchableDropdownOption;
 */

export type SearchableDropdownOption = {
    /**
     * Represents value.
     * @type {string}
     * @example
     * value: undefined
     */

    value: string;

    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */

    label: string;

    /**
     * Represents description.
     * @type {string | undefined}
     * @example
     * description: undefined
     */

    description?: string;

    /**
     * Represents selected Description.
     * @type {string | undefined}
     * @example
     * selectedDescription: undefined
     */

    selectedDescription?: string;

    /**
     * Represents search Text.
     * @type {string | undefined}
     * @example
     * searchText: undefined
     */

    searchText?: string;
};

/**
 * Renders a searchable dropdown whose popup stays within the visible viewport.
 * @example <SearchableDropdown options={options} value={value} onChange={setValue} placeholder="Choose An Option" searchPlaceholder="Search Options" />
 */
export default function SearchableDropdown({
    options,
    value,
    onChange,
    selectedValues,
    onToggle,
    placeholder,
    searchPlaceholder,
    emptyMessage = 'No Options Found.',
    disabled = false,
    variant = 'default',
    ariaLabel,
    disabledReason = 'Choose A Facility First.',
    triggerClassName = '',
    emptyOptionLabel,
    required = true,
    onSearchChange,
    inlinePanel = false,
    placement = 'down',
}: {
    onSearchChange?: (query: string) => void;
    inlinePanel?: boolean;
    /**
     * Represents options.
     * @type {SearchableDropdownOption[]}
     * @example
     * options: undefined
     */

    options: SearchableDropdownOption[];

    /**
     * Represents value.
     * @type {string}
     * @example
     * value: undefined
     */

    value: string;

    /**
     * Represents on Change.
     * @type {(value: string) => void}
     * @example
     * onChange: undefined
     */

    onChange: (value: string) => void;

    /** Selected values when the dropdown is used as a persistent multi-select. */
    selectedValues?: string[];

    /** Toggles one value when the dropdown is used as a persistent multi-select. */
    onToggle?: (value: string) => void;

    /**
     * Represents placeholder.
     * @type {string}
     * @example
     * placeholder: undefined
     */

    placeholder: string;

    /**
     * Represents search Placeholder.
     * @type {string}
     * @example
     * searchPlaceholder: undefined
     */

    searchPlaceholder: string;

    /**
     * Represents empty Message.
     * @type {string | undefined}
     * @example
     * emptyMessage: undefined
     */

    emptyMessage?: string;

    /**
     * Represents placement.
     * @type {DropdownPlacement | undefined}
     * @example
     * placement: undefined
     */

    placement?: DropdownPlacement;

    /**
     * Represents disabled.
     * @type {boolean | undefined}
     * @example
     * disabled: undefined
     */

    disabled?: boolean;

    /**
     * Represents variant.
     * @type {'default' | 'integrated' | undefined}
     * @example
     * variant: undefined
     */

    variant?: 'default' | 'integrated';

    /**
     * Represents align.
     * @type {DropdownAlignment | undefined}
     * @example
     * align: undefined
     */

    align?: DropdownAlignment;

    /**
     * Represents aria Label.
     * @type {string | undefined}
     * @example
     * ariaLabel: undefined
     */

    ariaLabel?: string;

    /**
     * Represents disabled Reason.
     * @type {string | undefined}
     * @example
     * disabledReason: undefined
     */

    disabledReason?: string;

    /** Additional classes applied directly to the trigger button. */
    triggerClassName?: string;

    /** Label for an explicit empty option when this field is optional. */
    emptyOptionLabel?: string;

    /** Whether choosing an option is required. Optional fields begin with a None choice. */
    required?: boolean;
}) {
    /**
     * Stores [open, set Open] for the current UI state or rendering flow.
     * @type {[boolean, import('react').Dispatch<import('react').SetStateAction<boolean>>]}
     * @example
     * const [open, setOpen] = value;
     */

    const [open, setOpen] = useState(false);

    /**
     * Stores [search, set Search] for the current UI state or rendering flow.
     * @type {[string, import('react').Dispatch<import('react').SetStateAction<string>>]}
     * @example
     * const [search, setSearch] = value;
     */

    const [search, setSearch] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);

    /**
     * Stores root for the current UI state or rendering flow.
     * @type {import('react').RefObject<HTMLDivElement | null>}
     * @example
     * const root = value;
     */

    const root = useRef<HTMLDivElement>(null);

    /**
     * Stores popup for the current UI state or rendering flow.
     * @type {import('react').RefObject<HTMLDivElement | null>}
     * @example
     * const popup = value;
     */

    const popup = useRef<HTMLDivElement>(null);
    const [popupPosition, setPopupPosition] = useState<{ direction: 'up' | 'down'; maxHeight: number } | null>(null);

    /**
     * Stores trigger for the current UI state or rendering flow.
     * @type {import('react').RefObject<HTMLButtonElement | null>}
     * @example
     * const trigger = value;
     */

    const trigger = useRef<HTMLButtonElement>(null);

    useLayoutEffect(() => {
        if (!open || inlinePanel || placement === 'down') return;

        const positionPopup = () => {
            if (!trigger.current || !popup.current) return;
            const { width, height } = popup.current.getBoundingClientRect();
            const { direction, maxHeight } = calculateDropdownPopupPosition({
                trigger: trigger.current.getBoundingClientRect(),
                popupWidth: width,
                popupHeight: height,
                viewportWidth: window.innerWidth,
                viewportHeight: window.innerHeight,
                placement,
                gap: 4,
            });
            setPopupPosition((previous) =>
                previous?.direction === direction && previous.maxHeight === maxHeight
                    ? previous
                    : { direction, maxHeight },
            );
        };

        positionPopup();
        window.addEventListener('resize', positionPopup);
        window.addEventListener('scroll', positionPopup, true);
        return () => {
            window.removeEventListener('resize', positionPopup);
            window.removeEventListener('scroll', positionPopup, true);
        };
    }, [open, inlinePanel, placement]);

    /**
     * Stores popup Id for the current UI state or rendering flow.
     * @type {string}
     * @example
     * const popupId = value;
     */

    const popupId = useId();

    /**
     * Stores selected for the current UI state or rendering flow.
     * @type {SearchableDropdownOption | undefined}
     * @example
     * const selected = value;
     */

    const normalizedOptions =
        !required && !options.some((option) => option.value === '')
            ? [emptyOptionLabel ? { value: '', label: emptyOptionLabel } : { value: '', label: 'None' }, ...options]
            : options;
    const selected = normalizedOptions.find((option) => option.value === value);
    const isMultiSelect = selectedValues !== undefined && onToggle !== undefined;
    const selectedCount = selectedValues?.length ?? 0;

    /**
     * Stores filtered for the current UI state or rendering flow.
     * @type {SearchableDropdownOption[]}
     * @example
     * const filtered = value;
     */

    const filtered = normalizedOptions.filter((option) =>
        `${option.label} ${option.description ?? ''} ${option.searchText ?? ''}`
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
    );

    const closeDropdown = (restoreFocus = false) => {
        setOpen(false);
        setPopupPosition(null);
        if (restoreFocus) trigger.current?.focus();
    };

    const chooseOption = (option: SearchableDropdownOption) => {
        if (isMultiSelect) {
            onToggle(option.value);
            return;
        }
        onChange(option.value);
        setSearch('');
        onSearchChange?.('');
        closeDropdown(true);
    };

    const moveActiveOption = (direction: 1 | -1) => {
        if (!filtered.length) return;
        setActiveIndex((current) => (current + direction + filtered.length) % filtered.length);
    };

    useEffect(() => {
        /**
         * Performs the close operation.
         * @param event - MouseEvent, used as input for event.
         * @returns (event: MouseEvent) => void, the result of the operation.
         * @example
         * close()
         */

        const close = (event: MouseEvent) => {
            /**
             * Stores target for the current UI state or rendering flow.
             * @type {Node}
             * @example
             * const target = value;
             */

            const target = event.target as Node;
            if (!root.current?.contains(target) && !popup.current?.contains(target)) closeDropdown();
        };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);

    return (
        <div ref={root} className={`shared-dropdown relative ${variant === 'integrated' ? 'h-full' : 'mt-1.5'}`}>
            <button
                type="button"
                aria-label={ariaLabel ?? placeholder}
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? popupId : undefined}
                title={disabled ? disabledReason : undefined}
                ref={trigger}
                onClick={() => {
                    setOpen((current) => {
                        if (!current) {
                            setSearch('');
                            onSearchChange?.('');
                            setActiveIndex(
                                Math.max(
                                    0,
                                    normalizedOptions.findIndex((option) => option.value === value),
                                ),
                            );
                        }
                        return !current;
                    });
                }}
                onKeyDown={(event) => {
                    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                    event.preventDefault();
                    setSearch('');
                    onSearchChange?.('');
                    setActiveIndex(
                        Math.max(
                            0,
                            normalizedOptions.findIndex((option) => option.value === value),
                        ),
                    );
                    setOpen(true);
                }}
                className={`shared-dropdown__trigger shared-dropdown__trigger--${variant} flex w-full items-center justify-between gap-3 text-left transition disabled:cursor-not-allowed ${variant === 'integrated' ? 'h-full border-0 px-4 text-sm font-bold text-teal-800 outline-none' : 'rounded border border-slate-300 bg-white px-3 py-2.5 text-ink shadow-sm hover:border-clinical focus:border-clinical focus:outline-none focus:ring-4 focus:ring-teal-800/10 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400'} ${triggerClassName}`}
            >
                <span className={`shared-dropdown__value ${selected || selectedCount ? 'min-w-0' : 'text-slate-500'}`}>
                    {isMultiSelect ? (
                        selectedCount ? (
                            `${selectedCount} ${selectedCount === 1 ? 'specialization' : 'specializations'} selected`
                        ) : (
                            placeholder
                        )
                    ) : selected ? (
                        <>
                            <strong className="shared-dropdown__label block truncate text-sm text-slate-800">
                                {selected.label}
                            </strong>
                            {(selected.selectedDescription ?? selected.description) && (
                                <small className="shared-dropdown__description mt-0.5 block truncate text-xs font-normal text-slate-500">
                                    {selected.selectedDescription ?? selected.description}
                                </small>
                            )}
                        </>
                    ) : (
                        placeholder
                    )}
                </span>
                <span
                    className={`shared-dropdown__chevron h-2 w-2 shrink-0 border-b-2 border-r-2 transition ${open ? '-translate-y-0.6 rotate-[225deg]' : 'translate-y-[-2px] rotate-45'}`}
                    aria-hidden="true"
                />
            </button>
            {open && (
                <div
                    id={popupId}
                    role={isMultiSelect ? 'group' : 'listbox'}
                    ref={popup}
                    aria-label={ariaLabel ?? placeholder}
                    className={`shared-dropdown-panel flex flex-col overflow-hidden rounded border border-slate-200 bg-white shadow-[0_14px_30px_rgba(23,52,58,.16)] ${inlinePanel ? 'mt-1 w-full' : `absolute left-0 z-[100] max-h-[min(20rem,calc(100vh-2rem))] min-w-full max-w-[calc(100vw-2rem)] ${popupPosition?.direction === 'up' ? 'bottom-[calc(100%+0.25rem)]' : 'top-[calc(100%+0.25rem)]'}`}`}
                    style={popupPosition ? { maxHeight: `min(20rem, ${popupPosition.maxHeight}px)` } : undefined}
                >
                    <div className="shrink-0 border-b border-slate-100 p-2">
                        <input
                            autoFocus
                            role="combobox"
                            aria-label={searchPlaceholder}
                            aria-autocomplete="list"
                            aria-controls={popupId}
                            aria-expanded="true"
                            aria-activedescendant={
                                filtered[activeIndex] ? `${popupId}-option-${activeIndex}` : undefined
                            }
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                onSearchChange?.(event.target.value);
                                setActiveIndex(0);
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Escape') {
                                    event.stopPropagation();
                                    closeDropdown(true);
                                }
                                if (event.key === 'ArrowDown') {
                                    event.preventDefault();
                                    moveActiveOption(1);
                                }
                                if (event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    moveActiveOption(-1);
                                }
                                if (event.key === 'Home' && filtered.length) {
                                    event.preventDefault();
                                    setActiveIndex(0);
                                }
                                if (event.key === 'End' && filtered.length) {
                                    event.preventDefault();
                                    setActiveIndex(filtered.length - 1);
                                }
                                if (event.key === 'Enter' && filtered[activeIndex]) {
                                    event.preventDefault();
                                    chooseOption(filtered[activeIndex]);
                                }
                            }}
                            placeholder={searchPlaceholder}
                            className="shared-dropdown__search w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-clinical focus:ring-4 focus:ring-teal-800/10"
                        />
                    </div>
                    <div className="max-h-64 min-h-0 overflow-y-auto p-1">
                        {filtered.length ? (
                            filtered.map((option, index) => {
                                const isSelected = isMultiSelect
                                    ? selectedValues.includes(option.value)
                                    : option.value === value;
                                const optionContent = (
                                    <>
                                        <strong className="shared-dropdown__option-label block max-w-full truncate text-sm text-slate-800">
                                            {option.label}
                                        </strong>
                                        {option.description && (
                                            <small className="shared-dropdown__option-description mt-0.5 block max-w-full truncate text-xs text-slate-500">
                                                {option.description}
                                            </small>
                                        )}
                                    </>
                                );
                                return isMultiSelect ? (
                                    <label
                                        key={option.value}
                                        className={`shared-dropdown__option flex min-w-full cursor-pointer items-center gap-3 whitespace-nowrap border-b border-[var(--portal-border)] bg-white px-3 py-2.5 text-left text-slate-700 transition last:border-b-0 hover:bg-teal-50 ${
                                            isSelected ? 'bg-teal-50 text-teal-900' : ''
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => onToggle(option.value)}
                                            className="size-4 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                                        />
                                        <span className="min-w-0 flex-1">{optionContent}</span>
                                    </label>
                                ) : (
                                    <button
                                        type="button"
                                        id={`${popupId}-option-${index}`}
                                        role="option"
                                        aria-selected={isSelected}
                                        data-highlighted={index === activeIndex}
                                        key={option.value}
                                        onMouseMove={() => setActiveIndex(index)}
                                        onFocus={() => setActiveIndex(index)}
                                        onClick={() => chooseOption(option)}
                                        className={`shared-dropdown__option block min-w-full whitespace-nowrap border-b border-[var(--portal-border)] bg-white px-3 py-2.5 text-left text-slate-700 transition last:border-b-0 hover:bg-teal-50 ${
                                            isSelected || index === activeIndex ? 'bg-teal-50 text-teal-900' : ''
                                        }`}
                                    >
                                        {optionContent}
                                    </button>
                                );
                            })
                        ) : (
                            <p className="shared-dropdown__empty p-4 text-center text-sm text-slate-500">
                                {emptyMessage}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
