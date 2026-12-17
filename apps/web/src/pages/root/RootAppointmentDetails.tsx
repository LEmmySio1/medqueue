import ConsultationOutcomeContent from '../../shared/components/ConsultationOutcomeContent';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import { LoadingState, Notice, RecordDetailSection } from '../../shared/components';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
type Details = Record<string, string | number | boolean | null>;
/** Shows one network-wide appointment record. */
export default function RootAppointmentDetails() {
    const { appointmentId = '' } = useParams();
    const navigate = useNavigate();
    const [details, setDetails] = useState<Details | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        const token = session()?.token;
        if (!token || !appointmentId) return;
        request<{ data: Details }>(`/root/appointments/${appointmentId}`, { token })
            .then((r) => setDetails(r.data))
            .catch((e: Error) => setError(e.message));
    }, [appointmentId]);
    return (
        <main className="w-full">
            <section className="portal-page-header">
                <div className="portal-page-header-content flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Medical record</p>
                        <h1 className="mt-1 text-3xl font-extrabold">Appointment record</h1>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate('/root/appointments')}
                        className="rounded bg-slate-700 px-4 py-2 text-sm font-bold text-white"
                    >
                        Back to appointments
                    </button>
                </div>
            </section>
            {!details && !error && <LoadingState label="Loading appointment details" />}
            {error && <Notice tone="danger">{error}</Notice>}
            {details && (
                <article className="pt-6">
                    <div className="space-y-8">
                        <RecordDetailSection eyebrow="Appointment" title="Visit summary">
                            <MedicalRecordFields
                                items={[
                                    { label: 'Reference code', value: details.referenceCode ?? '—' },
                                    { label: 'Status', value: String(details.status ?? '—').toUpperCase() },
                                    { label: 'Patient', value: details.patient ?? '—' },
                                    { label: 'Facility', value: details.facilityName ?? '—' },
                                    { label: 'Appointed doctor', value: details.appointedDoctor ?? '—' },
                                    {
                                        label: 'Date',
                                        value: formatDisplayDate(
                                            typeof details.appointmentDate === 'string'
                                                ? details.appointmentDate
                                                : null,
                                        ),
                                    },
                                    {
                                        label: 'Time',
                                        value: formatDisplayTime(
                                            typeof details.appointmentTime === 'string'
                                                ? details.appointmentTime
                                                : null,
                                        ),
                                    },
                                ]}
                            />
                        </RecordDetailSection>
                        <RecordDetailSection eyebrow="Clinical intake" title="Recorded vitals">
                            <MedicalRecordFields
                                items={[
                                    {
                                        label: 'Heart rate',
                                        value: details.heartRate ? `${details.heartRate} bpm` : '—',
                                    },
                                    { label: 'Blood pressure', value: details.bloodPressure ?? '—' },
                                    {
                                        label: 'Oxygen saturation',
                                        value: details.bloodOxygenLevel ? `${details.bloodOxygenLevel}%` : '—',
                                    },
                                    {
                                        label: 'Temperature',
                                        value: details.temperature ? `${details.temperature} °C` : '—',
                                    },
                                    { label: 'Weight', value: details.weight ? `${details.weight} kg` : '—' },
                                    { label: 'Blood glucose', value: details.bloodGlucose ?? '—' },
                                    { label: 'Recorded by', value: details.vitalsRecordedBy ?? 'Not recorded' },
                                    {
                                        label: 'Allergies or sensitivities',
                                        value: details.allergies ?? '—',
                                        fullWidth: true,
                                    },
                                ]}
                            />
                        </RecordDetailSection>
                        {(details.diagnosis || details.prescription) && (
                            <RecordDetailSection eyebrow="Clinical outcome" title="Consultation outcome">
                                <MedicalRecordFields
                                    items={[
                                        {
                                            label: 'Diagnosis',
                                            value: <ConsultationOutcomeContent value={details.diagnosis} inline />,
                                            fullWidth: true,
                                        },
                                        {
                                            label: 'Prescription',
                                            value: <ConsultationOutcomeContent value={details.prescription} inline />,
                                            fullWidth: true,
                                        },
                                    ]}
                                />
                            </RecordDetailSection>
                        )}
                        {(details.cancelReason || details.rescheduleReason) && (
                            <RecordDetailSection eyebrow="Workflow" title="Appointment changes">
                                <MedicalRecordFields
                                    items={[
                                        ...(details.cancelReason
                                            ? [
                                                  {
                                                      label: 'Cancellation reason',
                                                      value: details.cancelReason,
                                                      fullWidth: true,
                                                  },
                                              ]
                                            : []),
                                        ...(details.rescheduleReason
                                            ? [
                                                  {
                                                      label: 'Reschedule reason',
                                                      value: details.rescheduleReason,
                                                      fullWidth: true,
                                                  },
                                              ]
                                            : []),
                                    ]}
                                />
                            </RecordDetailSection>
                        )}
                    </div>
                </article>
            )}
        </main>
    );
}

function MedicalRecordFields({ items }: { items: Array<{ label: string; value: ReactNode; fullWidth?: boolean }> }) {
    return (
        <dl className="grid gap-x-8 sm:grid-cols-2">
            {items.map(({ label, value, fullWidth }) => (
                <div key={label} className={`py-3 ${fullWidth ? 'sm:col-span-2' : ''}`}>
                    <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                    <dd className="mt-1 break-words text-sm font-semibold leading-6 text-slate-900">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
