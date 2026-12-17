import { calculateAppointmentSlots } from '@medqueue/utils';
export type ScheduleBlock = { timeIn: string; timeOut: string; appointmentMinutes?: number; maxSlot?: number };
export type SchedulePlan = { startsOn: string; weekdays: number[]; blocks: ScheduleBlock[]; weekly: boolean };

/** Validates real calendar dates without timezone shifts. @example scheduleDate('2026-11-02') */
export function scheduleDate(value: unknown): string | undefined {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}
/** Accepts any minute of the day and rejects empty, reversed, or overlapping duty blocks. @example schedulePlan(body) */
export function schedulePlan(body: Record<string, unknown>): SchedulePlan | undefined {
    const startsOn = scheduleDate(body.scheduledDate);
    const weekly = body.weekly === true;
    if (body.weekly !== undefined && typeof body.weekly !== 'boolean') return undefined;
    const raw =
        body.blocks !== undefined ? body.blocks : weekly ? undefined : [{ timeIn: body.timeIn, timeOut: body.timeOut }];
    if (!startsOn || !Array.isArray(raw) || raw.length < 1 || raw.length > 12) return undefined;
    const blocks: ScheduleBlock[] = [];
    const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    for (const entry of raw) {
        if (!entry || typeof entry !== 'object') return undefined;
        const { timeIn, timeOut } = entry as Record<string, unknown>;
        if (
            typeof timeIn !== 'string' ||
            typeof timeOut !== 'string' ||
            !clock.test(timeIn) ||
            !clock.test(timeOut) ||
            timeOut <= timeIn
        )
            return undefined;
        if (body.bookingMode === 'duty') {
            blocks.push({ timeIn, timeOut, maxSlot: 0 });
        } else if (body.bookingMode !== undefined) {
            if (body.bookingMode !== 'duration' && body.bookingMode !== 'capacity') return undefined;
            const result = calculateAppointmentSlots(
                timeIn,
                timeOut,
                body.bookingMode,
                Number((entry as Record<string, unknown>).value),
            );
            if (!result) return undefined;
            blocks.push({ timeIn, timeOut, appointmentMinutes: result.minutes, maxSlot: result.capacity });
        } else blocks.push({ timeIn, timeOut });
    }
    blocks.sort((a, b) => a.timeIn.localeCompare(b.timeIn));
    if (blocks.some((block, index) => index > 0 && block.timeIn < blocks[index - 1].timeOut)) return undefined;
    const weekdays = weekly ? body.weekdays : [new Date(startsOn + 'T00:00:00Z').getUTCDay()];
    if (
        !Array.isArray(weekdays) ||
        !weekdays.length ||
        weekdays.length > 7 ||
        weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6) ||
        new Set(weekdays).size !== weekdays.length
    )
        return undefined;
    return { startsOn, weekdays, blocks, weekly };
}
