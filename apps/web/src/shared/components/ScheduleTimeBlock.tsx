import { useState } from 'react';
import { calculateAppointmentSlots } from '@medqueue/utils/src/helpers/appointmentSlots.ts';
import { formatDisplayTime } from '../../utils/dateTime';
/** Previews calculated patient appointment times within a duty block. @example <ScheduleTimeBlock mode="duration" /> */
export default function ScheduleTimeBlock({
    mode,
    initial,
}: {
    mode: 'duration' | 'capacity' | 'duty';
    initial?: { timeIn: string; timeOut: string; appointmentMinutes?: number; maxSlot?: number };
}) {
    const [start, setStart] = useState(initial?.timeIn ?? ''),
        [end, setEnd] = useState(initial?.timeOut ?? ''),
        [durationValue, setDurationValue] = useState(String(initial?.appointmentMinutes ?? 30)),
        [capacityValue, setCapacityValue] = useState(String(initial?.maxSlot ?? 6));
    const value = mode === 'duration' ? durationValue : capacityValue;
    const setValue = mode === 'duration' ? setDurationValue : setCapacityValue;
    const result = mode === 'duty' ? null : calculateAppointmentSlots(start, end, mode, Number(value));
    const input = 'min-h-11 min-w-0 w-full rounded border border-slate-200 bg-white px-3 text-sm tabular-nums';
    return (
        <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
                <label className="grid min-w-0 gap-1.5 text-xs font-bold text-slate-600">
                    Time In
                    <input
                        required
                        name="timeIn"
                        type="time"
                        step="60"
                        value={start}
                        onChange={(event) => setStart(event.target.value)}
                        className={input}
                    />
                </label>
                <label className="grid min-w-0 gap-1.5 text-xs font-bold text-slate-600">
                    Time Out
                    <input
                        required
                        name="timeOut"
                        type="time"
                        step="60"
                        value={end}
                        onChange={(event) => setEnd(event.target.value)}
                        className={input}
                    />
                </label>
            </div>
            {mode === 'duty' ? (
                <p className="text-xs text-slate-600">
                    This block appears on the duty calendar and offers no appointment times.
                </p>
            ) : (
                <>
                    <label className="grid min-w-0 gap-1.5 text-xs font-bold text-slate-600">
                        {mode === 'duration' ? 'Minutes per appointment' : 'Maximum patients in this block'}
                        <input
                            required
                            name="bookingValue"
                            type="number"
                            min="1"
                            step="1"
                            value={value}
                            onChange={(event) => setValue(event.target.value)}
                            className={input}
                        />
                    </label>
                    <output className="rounded bg-teal-50 p-3 text-sm text-teal-900" aria-live="polite">
                        {result ? (
                            <>
                                <span className="block font-bold">
                                    {result.capacity} appointments · {result.minutes} minutes each
                                </span>
                                <span className="mt-1 block text-xs">
                                    {result.unusedMinutes} unallocated minutes. Planned duration; consultations may run
                                    longer.
                                </span>
                                <span className="mt-1 block text-xs">
                                    {result.starts
                                        .slice(0, 8)
                                        .map((time) => formatDisplayTime(time))
                                        .join(', ')}
                                    {result.starts.length > 8 ? '…' : ''}
                                </span>
                            </>
                        ) : (
                            'Enter a valid time range and a duration or patient capacity that fits this block.'
                        )}
                    </output>
                </>
            )}
        </div>
    );
}
