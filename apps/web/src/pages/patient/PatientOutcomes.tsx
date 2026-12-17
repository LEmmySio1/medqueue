import { useEffect, useMemo, useState } from 'react';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { useNavigate } from 'react-router-dom';
import { request, session } from '../../api';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';
import { Notice, StatusChip, TableSkeletonRows } from '../../shared/components';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
import { standardTableClassName } from '../../routes/pagePresentation';

type CompletedAppointment = {
    id: number;
    referenceCode: string;
    appointmentDate: string;
    appointmentTime: string | null;
    facilityName: string;
    doctorFirstName: string;
    doctorLastName: string;
};

/** Lists the signed-in patient's completed appointments and available care outcomes. */
export default function PatientOutcomes() {
    const navigate = useNavigate();
    const [appointments, setAppointments] = useState<CompletedAppointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));

    useEffect(() => {
        const token = session()?.token;
        if (!token) return;
        request<{ data: Array<CompletedAppointment & { status: string }> }>('/appointments/mine', { token })
            .then(
                (result) => (
                    setError(''),
                    setAppointments(result.data.filter((appointment) => appointment.status === 'completed'))
                ),
            )
            .catch((cause: Error) => setError(cause.message || 'Unable to load completed appointments.'))
            .finally(() => setLoading(false));
    }, [refreshKey]);

    const completedAppointments = useMemo(
        () =>
            [...appointments].sort((left, right) => {
                const leftDate = `${left.appointmentDate}T${left.appointmentTime ?? '00:00:00'}`;
                const rightDate = `${right.appointmentDate}T${right.appointmentTime ?? '00:00:00'}`;
                return rightDate.localeCompare(leftDate);
            }),
        [appointments],
    );

    return (
        <PatientDashboardLayout>
            <section className="patient-appointments-workspace mb-6 flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                            Your care record
                        </p>
                        <h1 className="mt-1 text-balance text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                            Outcomes
                        </h1>
                        <p className="mt-1 text-pretty text-sm text-slate-500">
                            Review completed visits, recorded findings, and care instructions.
                        </p>
                    </div>
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-right">
                        <p className="text-[10px] font-bold uppercase tracking-[.12em] text-emerald-700">
                            Completed visits
                        </p>
                        <p className="mt-0.5 text-xl font-extrabold text-emerald-900">{completedAppointments.length}</p>
                    </div>
                </div>
                {error && <Notice tone="danger">{error}</Notice>}
                <div className="patient-appointments-scroll min-h-0 flex-1 overflow-x-auto overflow-y-auto">
                    <table className={standardTableClassName}>
                        <thead className="bg-slate-50">
                            <tr>
                                <th>Reference</th>
                                <th>Completed visit</th>
                                <th>Facility</th>
                                <th>Doctor</th>
                                <th>Outcome</th>
                            </tr>
                        </thead>
                        <tbody aria-busy={loading}>
                            {loading ? (
                                <TableSkeletonRows columns={5} />
                            ) : completedAppointments.length ? (
                                completedAppointments.map((appointment) => (
                                    <tr key={appointment.id} className="transition-colors hover:bg-teal-50/40">
                                        <td className="whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate(
                                                        `/patient/outcomes/${encodeURIComponent(appointment.referenceCode)}`,
                                                    )
                                                }
                                                className="text-sm font-bold text-teal-700 underline decoration-teal-300 underline-offset-4 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                                            >
                                                {appointment.referenceCode}
                                            </button>
                                        </td>
                                        <td className="whitespace-nowrap">
                                            <p className="font-semibold text-slate-800">
                                                {formatDisplayDate(appointment.appointmentDate)}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {formatDisplayTime(appointment.appointmentTime)}
                                            </p>
                                        </td>
                                        <td>{appointment.facilityName}</td>
                                        <td className="whitespace-nowrap">
                                            Dr. {appointment.doctorFirstName} {appointment.doctorLastName}
                                        </td>
                                        <td>
                                            <StatusChip tone="success">Completed</StatusChip>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">
                                        No completed appointments yet. Completed visits will appear here when your care
                                        team closes them.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </PatientDashboardLayout>
    );
}
