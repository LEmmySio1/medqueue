import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { request, session } from '../../api.ts';
import { EmailAddress, LoadingState, Notice, Pagination, StatusChip, UserAvatar } from '../../shared/components';
import { formatDisplayDate, formatDisplayDateTime } from '../../utils/dateTime.ts';

type DoctorDetails = {
    profile: {
        id: number;
        name: string;
        email: string;
        specialization: string;
        facilityNames: string;
        avatarUrl?: string | null;
    };
    patients: {
        rows: {
            id: number;
            name: string;
            email: string;
            lastAppointmentDate: string;
            appointmentCount: number;
            facilityNames: string;
        }[];
        page: number;
        total: number;
        totalPages: number;
    };
    recentAppointments: {
        id: number;
        referenceCode: string;
        appointmentDate: string;
        appointmentTime: string | null;
        status: string;
        patientName: string;
        facilityName: string;
    }[];
    metrics: {
        patientsAttended: number;
        appointmentsAppointed: number;
        appointmentsAttended: number;
        currentSchedules: number;
    };
};

/** Displays a root-authorized doctor's network-wide activity as a dedicated detail page. @example <RootDoctor /> */
export default function RootDoctor() {
    const { doctorId } = useParams();
    const [details, setDetails] = useState<DoctorDetails | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [patientPage, setPatientPage] = useState(1);
    const [patientSearch, setPatientSearch] = useState('');
    const doctorKey = doctorId ?? '';
    const canLoad = Boolean(doctorId && session()?.token);

    useEffect(() => {
        if (!canLoad) return;
        const controller = new AbortController();
        const params = new URLSearchParams({ page: String(patientPage), pageSize: '20', search: patientSearch });
        request<{ data: DoctorDetails }>(`/root/doctors/${encodeURIComponent(doctorKey)}?${params}`, {
            token: session()!.token,
            signal: controller.signal,
        })
            .then((response) => setDetails(response.data))
            .catch((reason: Error) => {
                if (!controller.signal.aborted) setError(reason.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [canLoad, doctorKey, patientPage, patientSearch]);

    if (!canLoad)
        return (
            <section>
                <Notice tone="danger">Doctor details could not be loaded.</Notice>
                <Link to="/root/doctors" className="mt-4 inline-block text-sm font-bold text-teal-800 hover:underline">
                    Back to doctors
                </Link>
            </section>
        );

    if (loading) return <LoadingState label="Loading doctor" />;
    if (error || !details)
        return (
            <section>
                <Notice tone="danger">{error || 'Doctor details could not be loaded.'}</Notice>
                <Link to="/root/doctors" className="mt-4 inline-block text-sm font-bold text-teal-800 hover:underline">
                    Back to doctors
                </Link>
            </section>
        );

    const { profile, patients, recentAppointments, metrics } = details;
    const metricCards = [
        ['Patients attended', metrics.patientsAttended, 'Unique care recipients'],
        ['Appointments appointed', metrics.appointmentsAppointed, 'Booked under this provider'],
        ['Appointments attended', metrics.appointmentsAttended, 'Completed clinical encounters'],
        ['Current schedules', metrics.currentSchedules, 'Active availability entries'],
    ];
    return (
        <section>
            <Link to="/root/doctors" className="text-sm font-bold text-teal-800 hover:underline">
                ← Doctors
            </Link>
            <header className="portal-page-header mt-4">
                <div className="border-b border-teal-900/10 bg-teal-950 px-6 py-3 text-teal-50 sm:px-8">
                    <p className="font-mono text-xs font-medium uppercase tracking-[0.16em]">Network provider record</p>
                </div>
                <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[auto_1fr] lg:items-center">
                    <UserAvatar
                        avatarUrl={profile.avatarUrl ?? undefined}
                        name={profile.name}
                        size="md"
                        token={session()?.token}
                    />
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-balance text-3xl font-extrabold text-slate-900 sm:text-4xl">
                                Dr. {profile.name}
                            </h1>
                            <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-teal-900">
                                Network provider
                            </span>
                        </div>
                        <p className="mt-2 text-pretty text-base font-semibold text-teal-800">
                            {profile.specialization}
                        </p>
                        <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
                            <div>
                                <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-500">
                                    Professional email
                                </dt>
                                <dd className="mt-1 break-all text-sm font-semibold text-slate-800">{profile.email}</dd>
                            </div>
                            <div>
                                <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-500">
                                    Active facilities
                                </dt>
                                <dd className="mt-1 text-sm font-semibold text-slate-800">
                                    {profile.facilityNames || 'None assigned'}
                                </dd>
                            </div>
                        </dl>
                    </div>
                </div>
            </header>
            <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Doctor activity metrics">
                {metricCards.map(([label, value, description]) => (
                    <article
                        key={label}
                        className="border-l-4 border-l-teal-600 rounded border-slate-200 bg-white p-5 shadow-sm"
                    >
                        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            {label}
                        </p>
                        <p className="mt-2 text-3xl font-extrabold tabular-nums text-teal-950">{value}</p>
                        <p className="mt-1 text-xs text-slate-600">{description}</p>
                    </article>
                ))}
            </section>
            <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
                <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 bg-teal-50/50 px-5 py-4">
                        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-teal-700">
                            Clinical history
                        </p>
                        <h2 className="mt-1 text-lg font-extrabold text-teal-950">Patients attended</h2>
                        <p className="mt-1 text-sm text-slate-600">Patients this doctor attended across the network.</p>
                    </div>
                    <div className="border-b border-slate-100 p-4">
                        <label className="block text-sm font-bold text-slate-800" htmlFor="attended-patient-search">
                            Search patients
                        </label>
                        <input
                            id="attended-patient-search"
                            value={patientSearch}
                            onChange={(event) => {
                                setPatientSearch(event.target.value);
                                setPatientPage(1);
                            }}
                            placeholder="Name or email"
                            className="mt-2 min-h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm text-slate-900"
                        />
                    </div>
                    {patients.rows.length ? (
                        <ul className="divide-y divide-slate-100">
                            {patients.rows.map((patient) => (
                                <li
                                    key={patient.id}
                                    className="flex items-center justify-between gap-4 border-l-2 border-transparent p-4 transition-colors hover:border-teal-500 hover:bg-teal-50/40"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-bold text-slate-900">{patient.name}</p>
                                        <EmailAddress email={patient.email} />
                                        <p className="truncate text-xs text-slate-500">{patient.facilityNames}</p>
                                    </div>
                                    <div className="shrink-0 text-right text-xs text-slate-600">
                                        <p className="font-mono tabular-nums font-bold text-teal-800">
                                            {patient.appointmentCount} visits
                                        </p>
                                        <p className="mt-1">
                                            Last seen {formatDisplayDate(patient.lastAppointmentDate)}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="p-5 text-sm text-slate-600">
                            {patientSearch
                                ? 'No attended patients match this search.'
                                : 'No attended patients are recorded.'}
                        </p>
                    )}
                    {patients.total > 0 && (
                        <div className="border-t border-slate-100 p-4">
                            <Pagination
                                page={patients.page}
                                totalPages={patients.totalPages}
                                onPageChange={setPatientPage}
                                totalLabel={`${patients.total} attended patients`}
                            />
                        </div>
                    )}
                </section>
                <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 bg-teal-50/50 px-5 py-4">
                        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-teal-700">
                            Encounter register
                        </p>
                        <h2 className="mt-1 text-lg font-extrabold text-teal-950">Recent appointments</h2>
                        <p className="mt-1 text-sm text-slate-600">
                            The five most recent appointments across the network.
                        </p>
                    </div>
                    {recentAppointments.length ? (
                        <ul className="divide-y divide-slate-100">
                            {recentAppointments.map((appointment) => (
                                <li
                                    key={appointment.id}
                                    className="flex items-center justify-between gap-4 border-l-2 border-transparent p-4 transition-colors hover:border-teal-500 hover:bg-teal-50/40"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-bold text-slate-900">{appointment.patientName}</p>
                                        <p className="mt-1 truncate text-xs text-slate-500">
                                            {appointment.referenceCode} ·{' '}
                                            {formatDisplayDateTime(
                                                appointment.appointmentDate,
                                                appointment.appointmentTime,
                                            )}
                                        </p>
                                        <p className="mt-1 truncate text-xs text-slate-500">
                                            {appointment.facilityName}
                                        </p>
                                    </div>
                                    <StatusChip tone="info">{appointment.status}</StatusChip>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="p-5 text-sm text-slate-600">No appointments are recorded.</p>
                    )}
                </section>
            </div>
        </section>
    );
}
