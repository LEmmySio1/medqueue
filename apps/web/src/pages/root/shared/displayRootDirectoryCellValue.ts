import { formatDisplayDate, formatDisplayInstantDate, formatDisplayTime } from '../../../utils/dateTime.ts';

/**
 * Formats a root-directory cell value without leaking raw boolean or date representations.
 *
 * @param key - The directory field key used to choose date formatting.
 * @param value - The raw API value to render.
 * @returns A safe, readable string representation.
 * @example
 * displayRootDirectoryValue('createdAt', '2026-09-26');
 */
export const displayRootDirectoryCellValue = (key: string, value: unknown) => {
    if (key === 'role' && typeof value === 'string') {
        return value.replace(/^./, (character) => character.toUpperCase());
    }
    if (typeof value === 'boolean') return value ? 'Active' : 'Inactive';
    if (typeof value === 'string' && key.toLowerCase().includes('date')) return formatDisplayDate(value);
    if (typeof value === 'string' && key.toLowerCase().includes('time')) return formatDisplayTime(value);
    if (typeof value === 'string' && key.endsWith('At')) return formatDisplayInstantDate(value);
    return String(value ?? '—');
};
