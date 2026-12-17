import { useEffect, useState } from 'react';
/** Displays actual elapsed consultation time without enforcing a cutoff. @example <ConsultationTiming startedAt={startedAt} minutes={30}/> */
export default function ConsultationTiming({ startedAt, minutes }: { startedAt: string | null; minutes: number }) {
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(interval);
    }, []);
    const started = startedAt ? Date.parse(startedAt) : NaN;
    if (!Number.isFinite(started))
        return (
            <p className="mt-2 text-xs text-slate-500">
                {minutes} planned minutes · Consultation continues until completed.
            </p>
        );
    const elapsed = Math.max(0, Math.floor((now - started) / 60000));
    return (
        <p className="mt-2 text-sm font-bold text-teal-800">
            {elapsed} minutes elapsed · {minutes} planned
            {elapsed > minutes ? ' · ' + (elapsed - minutes) + ' minutes overtime' : ''}
        </p>
    );
}
