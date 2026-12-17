import { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import {
    CategoryScale,
    Chart as ChartJS,
    Filler,
    Legend,
    LineElement,
    LinearScale,
    PointElement,
    Tooltip,
} from 'chart.js';
import { useNavigate, useParams } from 'react-router-dom';
import { request, session } from '../../api.ts';
import { EmailAddress, LoadingState, Notice } from './index.ts';

ChartJS.register(CategoryScale, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip);

type Member = { name: string; email: string; role?: string; specialization?: string };
type Facility = {
    name: string;
    address: string;
    cityMunicipality?: string;
    province?: string;
    mobileNumber: string;
    landlineNumber: string;
    email: string;
    openTime: string;
    closingTime: string;
    isActive: boolean;
    facilityType: string;
    organization: string;
    totalAppointments: number;
    confirmed: number;
    cancelled: number;
    completed: number;
    totalUsers: number;
    totalSchedules: number;
    trend: Array<{ month: string; completed: number }>;
    admins: Member[];
    doctors: Member[];
    team: Member[];
};

/** Displays a scope-safe facility record with its operational totals and care-team directory. */
export default function FacilityDetailPage({ scope }: { scope: 'root' | 'admin' }) {
    const { facilityId } = useParams();
    const navigate = useNavigate();
    const [facility, setFacility] = useState<Facility | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!facilityId) return;
        request<{ data: Facility }>(`/${scope}/facilities/${facilityId}`, { token: session()?.token })
            .then((result) => setFacility(result.data))
            .catch((reason: Error) => setError(reason.message));
    }, [facilityId, scope]);
    if (error) return <Notice tone="danger">{error}</Notice>;
    if (!facility) return <LoadingState label="Loading facility" />;
    const metrics = [
        ['Appointments', facility.totalAppointments],
        ['Confirmed', facility.confirmed],
        ['Cancelled', facility.cancelled],
        ['Completed', facility.completed],
        ['Total users', facility.totalUsers],
        ['Schedules plotted', facility.totalSchedules],
    ];
    const members = [...facility.admins, ...facility.doctors, ...facility.team];
    return (
        <div className="space-y-6">
            <section className="portal-page-header">
                <div className="portal-page-header-content flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            {scope === 'root' ? 'Network facility' : 'Facility operations'}
                        </p>
                        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">{facility.name}</h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                            {facility.address}, {facility.cityMunicipality}, {facility.province}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate(scope === 'root' ? '/root/facilities' : '/')}
                        className="min-h-10 rounded border border-slate-700 bg-slate-700 px-4 py-2 text-sm font-bold text-white hover:border-slate-800 hover:bg-slate-800"
                    >
                        Back to facilities
                    </button>
                </div>
            </section>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {metrics.map(([label, value]) => (
                    <article key={String(label)} className="rounded border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">{label}</p>
                        <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">{value}</p>
                    </article>
                ))}
            </section>
            <div className="grid gap-6 xl:grid-cols-[1.4fr_.6fr]">
                <section className="rounded border border-slate-200 bg-white p-6 shadow-sm">
                    <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">Current year</p>
                    <h2 className="mt-1 text-xl font-extrabold text-slate-900">Completed appointments</h2>
                    <div className="mt-5 h-72">
                        {facility.trend.length ? (
                            <Line
                                data={{
                                    labels: facility.trend.map((item) => item.month),
                                    datasets: [
                                        {
                                            label: 'Completed appointments',
                                            data: facility.trend.map((item) => item.completed),
                                            borderColor: '#0f766e',
                                            backgroundColor: 'rgba(15,118,110,.12)',
                                            fill: true,
                                            tension: 0.35,
                                        },
                                    ],
                                }}
                                options={{
                                    maintainAspectRatio: false,
                                    responsive: true,
                                    plugins: { legend: { display: false } },
                                }}
                            />
                        ) : (
                            <p className="grid h-full place-items-center text-sm text-slate-500">
                                No completed appointments are recorded this year.
                            </p>
                        )}
                    </div>
                </section>
                <section className="rounded border border-slate-200 bg-white p-6 shadow-sm">
                    <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">Facility details</p>
                    <dl className="mt-4 grid gap-3 text-sm">
                        <div>
                            <dt className="font-bold text-slate-500">Type</dt>
                            <dd>{facility.facilityType}</dd>
                        </div>
                        <div>
                            <dt className="font-bold text-slate-500">Organization</dt>
                            <dd>{facility.organization}</dd>
                        </div>
                        <div>
                            <dt className="font-bold text-slate-500">Hours</dt>
                            <dd>
                                {facility.openTime}–{facility.closingTime}
                            </dd>
                        </div>
                        <div>
                            <dt className="font-bold text-slate-500">Contact</dt>
                            <dd>
                                {facility.email}
                                <br />
                                {facility.mobileNumber}
                            </dd>
                        </div>
                    </dl>
                </section>
            </div>
            <section className="rounded border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-6">
                    <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">Assigned care team</p>
                    <h2 className="mt-1 text-xl font-extrabold text-slate-900">Admins, doctors, nurses, and staff</h2>
                </div>
                {members.length ? (
                    <ul className="divide-y divide-slate-100">
                        {members.map((member) => (
                            <li
                                key={`${member.role ?? member.specialization}-${member.email}`}
                                className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
                            >
                                <div>
                                    <p className="font-bold text-slate-900">{member.name}</p>
                                    <EmailAddress email={member.email} />
                                </div>
                                <span className="rounded border border-teal-100 bg-teal-50 px-2 py-1 text-xs font-bold text-teal-800">
                                    {member.specialization ?? member.role}
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="p-6 text-sm text-slate-500">No active care-team assignments are recorded.</p>
                )}
            </section>
        </div>
    );
}
