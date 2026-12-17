/**
 * Stores instant Date Format for the current module operation.
 * @type {Intl.DateTimeFormat}
 * @example
 * const instantDateFormat = value;
 */

const instantDateFormat = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: env.timeZone,
});

/**
 * Stores clock Format for the current module operation.
 * @type {Intl.DateTimeFormat}
 * @example
 * const clockFormat = value;
 */

const clockFormat = new Intl.DateTimeFormat('en-PH', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
});

/**
 * Stores instant Date Time Format for the current module operation.
 * @type {Intl.DateTimeFormat}
 * @example
 * const instantDateTimeFormat = value;
 */

const instantDateTimeFormat = new Intl.DateTimeFormat('en-PH', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: env.timeZone,
});

const localDateFor = (date: Date): string | undefined => {
    const parts = instantDateFormat
        .formatToParts(date)
        .reduce<Record<string, string>>((result, part) => ({ ...result, [part.type]: part.value }), {});
    return parts.year && parts.month && parts.day ? `${parts.year}-${parts.month}-${parts.day}` : undefined;
};

/** Formats a date-only API value without shifting its calendar day. @example formatDisplayDate('2026-09-23') // '2026-09-23' */
export function formatDisplayDate(value: string | null | undefined, fallback = 'Date Unavailable'): string {
    /**
     * Stores calendar Day for the current module operation.
     * @type {string | undefined}
     * @example
     * const calendarDay = value;
     */

    const calendarDay = value?.match(
        /^(\d{4}-\d{2}-\d{2})(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/,
    )?.[1];
    if (!calendarDay) return fallback;

    /**
     * Stores date for the current module operation.
     * @type {Date}
     * @example
     * const date = value;
     */

    const date = new Date(`${calendarDay}T00:00:00Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== calendarDay ? fallback : calendarDay;
}

/** Formats an instant as YYYY-MM-DD in the configured local calendar. @example formatDisplayInstantDate('2026-09-22T17:00:00Z') */
export function formatDisplayInstantDate(value: string | null | undefined, fallback = 'Date Unavailable'): string {
    if (!value) return fallback;

    /**
     * Stores date for the current module operation.
     * @type {Date}
     * @example
     * const date = value;
     */

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : (localDateFor(date) ?? fallback);
}

/** Formats an API timestamp as YYYY-MM-DD with a 12-hour clock in the configured timezone. @example formatDisplayInstantDateTime('2026-09-24T03:15:00Z') */
export function formatDisplayInstantDateTime(value: string | null | undefined, fallback = 'Date Unavailable'): string {
    if (!value) return fallback;

    /**
     * Stores date for the current module operation.
     * @type {Date}
     * @example
     * const date = value;
     */

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return fallback;
    const localDate = localDateFor(date);
    return localDate ? `${localDate} · ${instantDateTimeFormat.format(date)}` : fallback;
}

/** Formats a database clock value as a 12-hour time. @example formatDisplayTime('13:30:00') // '1:30 PM' */
export function formatDisplayTime(value: string | null | undefined, fallback = 'Time Pending'): string {
    /**
     * Stores match for the current module operation.
     * @type {RegExpMatchArray | null | undefined}
     * @example
     * const match = value;
     */

    const match = value?.match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/);
    if (!match) return fallback;

    /**
     * Stores hour for the current module operation.
     * @type {number}
     * @example
     * const hour = value;
     */

    const hour = Number(match[1]);

    /**
     * Stores minute for the current module operation.
     * @type {number}
     * @example
     * const minute = value;
     */

    const minute = Number(match[2]);
    if (hour > 23 || minute > 59 || (match[3] && Number(match[3]) > 59)) return fallback;
    return clockFormat.format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}

/** Combines a calendar date and optional clock time for an appointment summary. @example formatDisplayDateTime('2026-09-23', '13:30') */
export function formatDisplayDateTime(date: string | null | undefined, time: string | null | undefined): string {
    /**
     * Stores day for the current module operation.
     * @type {string}
     * @example
     * const day = value;
     */

    const day = formatDisplayDate(date);
    return time ? `${day} · ${formatDisplayTime(time)}` : day;
}
import { env } from '../config/env.ts';
