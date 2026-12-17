import { formatDisplayDate, formatDisplayTime } from './dateTime';

export type SkippedDutyReason = 'retained-closed-session' | 'existing-session' | 'other-facility-session';
export type SkippedDuty = {
    date: string;
    timeIn: string;
    timeOut: string;
    reason: SkippedDutyReason;
    conflictTimeIn?: string;
    conflictTimeOut?: string;
};
export type SkippedDutyReport = { skippedDates?: SkippedDuty[]; skippedTotal?: number };

const REASONS: Record<SkippedDutyReason, string> = {
    'retained-closed-session': 'an earlier closed session that still has booked visits',
    'existing-session': "another open session of this doctor's",
    'other-facility-session': 'duty at another facility',
};

/** One readable line for a skipped weekly-duty day. @example describeSkippedDuty(item) */
export function describeSkippedDuty(item: SkippedDuty): string {
    const range = `${formatDisplayTime(item.timeIn)} to ${formatDisplayTime(item.timeOut)}`;
    const conflict =
        item.conflictTimeIn && item.conflictTimeOut
            ? ` (${formatDisplayTime(item.conflictTimeIn)} to ${formatDisplayTime(item.conflictTimeOut)})`
            : '';
    return `${formatDisplayDate(item.date)}, ${range}: overlaps ${REASONS[item.reason] ?? 'an existing session'}${conflict}.`;
}

/** Lines for the skipped-dates notice plus a count of dates the server did not list; empty when nothing was skipped. */
export function skippedDutySummary(report: SkippedDutyReport | null | undefined) {
    const items = Array.isArray(report?.skippedDates) ? report.skippedDates : [];
    const total = Math.max(Number(report?.skippedTotal ?? items.length) || 0, items.length);
    return { lines: items.map(describeSkippedDuty), more: total - items.length, total };
}
