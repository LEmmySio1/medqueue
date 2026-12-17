import type { ReactNode } from 'react';

/**
 * Describes one labeled value rendered by a clinical record detail grid.
 *
 * @property label - The visible field name.
 * @property value - The rendered field value.
 * @property fullWidth - Whether the field spans the complete grid.
 * @property emphasis - The optional visual treatment for the field value.
 * @example
 * const item: RecordDetailItem = { label: 'Status', value: 'Confirmed' };
 */
export type RecordDetailItem = {
    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */

    label: string;

    /**
     * Represents value.
     * @type {ReactNode}
     * @example
     * value: undefined
     */

    value: ReactNode;

    /**
     * Represents full Width.
     * @type {boolean | undefined}
     * @example
     * fullWidth: undefined
     */

    fullWidth?: boolean;

    /**
     * Represents emphasis.
     * @type {"code" | "standard" | "metric" | undefined}
     * @example
     * emphasis: undefined
     */

    emphasis?: 'standard' | 'metric' | 'code';
};

/**
 * Converts an API-style record key into a readable field label.
 *
 * @param key - The camelCase, snake_case, or kebab-case field key.
 * @returns A title-cased display label.
 * @example
 * humanizeRecordKey('date_of_birth'); // 'Date Of Birth'
 */
export const humanizeRecordKey = (key: string) =>
    key
        .replace(/([A-Z])/g, ' $1')
        .replace(/[_-]/g, ' ')
        .replace(/^./, (character) => character.toUpperCase());

/**
 * Derives a compact, two-character patient identifier for avatar fallbacks.
 *
 * @param name - The patient's display name.
 * @returns Up to two uppercase initials, or `P` when the name is empty.
 * @example
 * patientInitials('Maria Santos'); // 'MS'
 */
export const patientInitials = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase() || 'P';
