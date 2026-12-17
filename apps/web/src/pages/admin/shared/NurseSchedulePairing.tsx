import { useCallback, useEffect, useRef, useState } from 'react';
import { request, session } from '../../../api';
import { Notice } from '../../../shared/components';
import { useRealtimeInvalidation } from '../../../realtime/RealtimeProvider';
import { formatDisplayDate, formatDisplayTime } from '../../../utils/dateTime';
import { DashboardPanel } from './DashboardPanels';

type PairedSchedule = {
    scheduleId: number;
    facilityId: number;
    facilityName: string;
    scheduledDate: string;
    timeIn: string;
    timeOut: string;
    maxSlot: number;
    closed: boolean;
    doctorId: number;
    doctorName: string;
    specialization: string;
};

/** Read-only list of upcoming doctor schedules the signed-in nurse is paired with. */
export default function NurseSchedulePairing() {
    const [rows, setRows] = useState<PairedSchedule[] | null>(null);
    const [error, setError] = useState('');
    const controller = useRef<AbortController | null>(null);
    const load = useCallback(async () => {
        controller.current?.abort();
        const next = new AbortController();
        controller.current = next;
        try {
            const result = await request<{ data: PairedSchedule[] }>('/dashboard/nurse/schedules', {
                token: session()?.token,
                signal: next.signal,
            });
            if (next.signal.aborted) return;
            setRows(result.data);
            setError('');
        } catch (cause) {
            if (next.signal.aborted) return;
            setError(cause instanceof Error ? cause.message : 'Unable to load your schedule pairing.');
        }
    }, []);
    useEffect(() => {
        const start = window.setTimeout(() => void load(), 0);
        return () => {
            window.clearTimeout(start);
            controller.current?.abort();
        };
    }, [load]);
    useRealtimeInvalidation(() => void load());
    return (
        <DashboardPanel
            title="My Doctor Pairing"
            detail="Upcoming schedules (next 30 days) where you are the paired nurse."
            empty={rows ? 'You are not paired with any upcoming schedule.' : 'Loading your schedule pairing…'}
        >
            {error && (
                <div className="p-4">
                    <Notice tone="danger">
                        {error}{' '}
                        <button type="button" className="underline" onClick={() => void load()}>
                            Try again
                        </button>
                    </Notice>
                </div>
            )}
            {rows?.length
                ? rows.map((row) => (
                      <div
                          key={row.scheduleId}
                          className="grid gap-1 p-4 text-sm sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4"
                      >
                          <div>
                              <p className="font-bold text-slate-900">
                                  {formatDisplayDate(row.scheduledDate)} · {formatDisplayTime(row.timeIn)} to{' '}
                                  {formatDisplayTime(row.timeOut)}
                              </p>
                              <p className="text-slate-600">
                                  Dr. {row.doctorName} · {row.specialization} · {row.facilityName}
                              </p>
                          </div>
                          <p
                              className={`text-xs font-bold ${row.closed ? 'text-amber-800' : 'text-teal-800'}`}
                              aria-label={row.closed ? 'Schedule closed' : 'Schedule open'}
                          >
                              {row.closed ? 'Closed' : 'Open'} · {row.maxSlot} slots
                          </p>
                      </div>
                  ))
                : null}
        </DashboardPanel>
    );
}
