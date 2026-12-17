import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import { LoadingState, Notice, UserAvatar } from '../../shared/components';
import { formatDisplayDate } from '../../utils/dateTime';

type Details = {
    profile: { name: string; email: string; avatarUrl?: string; facilityName: string };
    vitals: Array<{
        id: number;
        patientName: string;
        referenceCode: string;
        appointmentDate: string;
        heartRate: number | null;
        bloodPressure: string | null;
        bloodOxygenLevel: number | null;
        temperature: number | null;
    }>;
};
/** Displays a facility-scoped nurse profile and the facility's recorded vitals register. */
export default function Nurse() {
    const { nurseId } = useParams();
    const [data, setData] = useState<Details | null>(null);
    const [error, setError] = useState('');
    const facilityId = sessionStorage.getItem('medqueue_active_facility') ?? '';
    const token = session()?.token;
    useEffect(() => {
        if (!nurseId || !facilityId || !token) return;
        request<{ data: Details }>(`/admin/nurses/${nurseId}?facilityId=${facilityId}`, { token })
            .then((r) => setData(r.data))
            .catch((e: Error) => setError(e.message));
    }, [nurseId, facilityId, token]);
    if (error)
        return (
            <>
                <Notice tone="danger">{error}</Notice>
                <Link className="mt-4 inline-block font-bold text-teal-800" to="/nurses">
                    ← Nurses
                </Link>
            </>
        );
    if (!data) return <LoadingState label="Loading nurse" />;
    return (
        <section>
            <Link className="text-sm font-bold text-teal-800 hover:underline" to="/nurses">
                ← Nurses
            </Link>
            <header className="portal-page-header mt-4 grid gap-5 p-6 sm:grid-cols-[auto_1fr] sm:p-8">
                <UserAvatar name={data.profile.name} avatarUrl={data.profile.avatarUrl} token={token} size="md" />
                <div>
                    <p className="font-mono text-xs uppercase tracking-[.16em] text-teal-700">
                        Facility nursing record
                    </p>
                    <h1 className="mt-1 text-3xl font-extrabold text-slate-900">{data.profile.name}</h1>
                    <p className="mt-2 font-semibold text-teal-800">Assigned to {data.profile.facilityName}</p>
                    <p className="mt-1 text-sm text-slate-600">{data.profile.email}</p>
                </div>
            </header>
            <VitalsRegister rows={data.vitals} />
        </section>
    );
}
export function VitalsRegister({ rows }: { rows: Details['vitals'] }) {
    return (
        <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 bg-teal-50/50 px-5 py-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-teal-700">Clinical intake register</p>
                <h2 className="mt-1 text-lg font-extrabold text-teal-950">Vitals and patients</h2>
            </div>
            <div className="divide-y divide-slate-100">
                {rows.map((row) => (
                    <article key={row.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
                        <div>
                            <p className="font-bold text-slate-900">{row.patientName}</p>
                            <p className="text-xs text-slate-500">
                                {row.referenceCode} · {formatDisplayDate(row.appointmentDate)}
                            </p>
                        </div>
                        <p className="text-sm text-slate-700">
                            {row.heartRate ?? '—'} bpm · {row.bloodPressure ?? '—'} · {row.bloodOxygenLevel ?? '—'}% ·{' '}
                            {row.temperature ?? '—'} °C
                        </p>
                    </article>
                ))}
                {!rows.length && (
                    <p className="p-5 text-sm text-slate-600">No recorded vitals are available at this facility.</p>
                )}
            </div>
        </section>
    );
}
