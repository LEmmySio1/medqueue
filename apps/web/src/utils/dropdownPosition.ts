/**
 * Defines the dropdown Placement type.
 * @example
 * const value: DropdownPlacement = undefined as DropdownPlacement;
 */
export type DropdownPlacement = 'up' | 'down' | 'auto';

/**
 * Defines the dropdown Alignment type.
 * @example
 * const value: DropdownAlignment = undefined as DropdownAlignment;
 */

export type DropdownAlignment = 'left' | 'right' | 'auto';

/**
 * Defines the rectangle type.
 * @example
 * const value: Rectangle = undefined as Rectangle;
 */

type Rectangle = {
    /**
     * Represents left.
     * @type {number}
     * @example
     * left: undefined
     */
    left: number;
    /**
     * Represents right.
     * @type {number}
     * @example
     * right: undefined
     */
    right: number;
    /**
     * Represents top.
     * @type {number}
     * @example
     * top: undefined
     */
    top: number;
    /**
     * Represents bottom.
     * @type {number}
     * @example
     * bottom: undefined
     */
    bottom: number;
};

/**
 * Keeps a fixed dropdown popup inside the visible viewport while honoring explicit alignment when possible.
 *
 * @example calculateDropdownPopupPosition({ trigger, popupWidth: 280, popupHeight: 320, viewportWidth: 1280, viewportHeight: 720 })
 */
export function calculateDropdownPopupPosition({
    trigger,
    popupWidth,
    popupHeight,
    viewportWidth,
    viewportHeight,
    placement = 'auto',
    align = 'auto',
    gutter = 16,
    gap = 8,
}: {
    /**
     * Represents trigger.
     * @type {Rectangle}
     * @example
     * trigger: undefined
     */

    trigger: Rectangle;

    /**
     * Represents popup Width.
     * @type {number}
     * @example
     * popupWidth: undefined
     */

    popupWidth: number;

    /**
     * Represents popup Height.
     * @type {number}
     * @example
     * popupHeight: undefined
     */

    popupHeight: number;

    /**
     * Represents viewport Width.
     * @type {number}
     * @example
     * viewportWidth: undefined
     */

    viewportWidth: number;

    /**
     * Represents viewport Height.
     * @type {number}
     * @example
     * viewportHeight: undefined
     */

    viewportHeight: number;

    /**
     * Represents placement.
     * @type {DropdownPlacement | undefined}
     * @example
     * placement: undefined
     */

    placement?: DropdownPlacement;

    /**
     * Represents align.
     * @type {DropdownAlignment | undefined}
     * @example
     * align: undefined
     */

    align?: DropdownAlignment;

    /**
     * Represents gutter.
     * @type {number | undefined}
     * @example
     * gutter: undefined
     */

    gutter?: number;

    /**
     * Represents gap.
     * @type {number | undefined}
     * @example
     * gap: undefined
     */

    gap?: number;
}) {
    /**
     * Stores available Width for the current module operation.
     * @type {number}
     * @example
     * const availableWidth = value;
     */

    const availableWidth = Math.max(1, viewportWidth - gutter * 2);

    /**
     * Stores width for the current module operation.
     * @type {number}
     * @example
     * const width = value;
     */

    const width = Math.min(popupWidth, availableWidth);

    /**
     * Stores right Aligned Left for the current module operation.
     * @type {number}
     * @example
     * const rightAlignedLeft = value;
     */

    const rightAlignedLeft = trigger.right - width;

    /**
     * Stores left Aligned Left for the current module operation.
     * @type {number}
     * @example
     * const leftAlignedLeft = value;
     */

    const leftAlignedLeft = trigger.left;

    /**
     * Stores should Align Right for the current module operation.
     * @type {boolean}
     * @example
     * const shouldAlignRight = value;
     */

    const shouldAlignRight =
        align === 'right' ||
        (align === 'auto' && leftAlignedLeft + width > viewportWidth - gutter && rightAlignedLeft >= gutter);

    /**
     * Stores left for the current module operation.
     * @type {number}
     * @example
     * const left = value;
     */

    const left = Math.min(
        Math.max(shouldAlignRight ? rightAlignedLeft : leftAlignedLeft, gutter),
        viewportWidth - gutter - width,
    );

    /**
     * Stores below for the current module operation.
     * @type {number}
     * @example
     * const below = value;
     */

    const below = Math.max(0, viewportHeight - trigger.bottom - gap);

    /**
     * Stores above for the current module operation.
     * @type {number}
     * @example
     * const above = value;
     */

    const above = Math.max(0, trigger.top - gap);

    /**
     * Stores direction for the current module operation.
     * @type {"up" | "down"}
     * @example
     * const direction = value;
     */

    const direction = placement === 'auto' ? (below >= popupHeight || below >= above ? 'down' : 'up') : placement;

    /**
     * Stores available Height for the current module operation.
     * @type {number}
     * @example
     * const availableHeight = value;
     */

    const availableHeight = direction === 'down' ? below : above;

    /**
     * Stores height for the current module operation.
     * @type {number}
     * @example
     * const height = value;
     */

    const height = Math.min(popupHeight, availableHeight);

    /**
     * Stores top for the current module operation.
     * @type {number}
     * @example
     * const top = value;
     */

    const top = direction === 'down' ? trigger.bottom + gap : Math.max(gutter, trigger.top - gap - height);

    return { left, top, maxHeight: Math.max(1, availableHeight), direction };
}
