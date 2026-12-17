import { useEffect, useState, type ReactNode } from 'react';
import { IconPill, IconStethoscope } from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';
import { LoadingState, Notice, RecordDetailSection, StatusChip } from '../../shared/components';
import ConsultationOutcomeContent from '../../shared/components/ConsultationOutcomeContent';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';

type Details = Record<string, string | number | boolean | null>;

/** Shows a completed self-owned appointment with outcome information as the primary content. */
export default function PatientOutcomeDetails() {
    const { referenceCode = '' } = useParams();
    const navigate = useNavigate();
    const [details, setDetails] = useState<Details | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const token = session()?.token;
        if (!token || !referenceCode) return;
        request<{ data: Details }>(`/appointments/mine/${encodeURIComponent(referenceCode)}`, { token })
            .then((result) => {
                if (result.data.status !== 'completed') {
                    setError('This appointment does not have a completed care outcome.');
                    return;
                }
                setDetails(result.data);
            })
            .catch((cause: Error) => setError(cause.message));
    }, [referenceCode]);

    const vitalSigns = [
        { label: 'Heart rate', value: details?.heartRate ? `${details.heartRate} bpm` : '—' },
        { label: 'Blood pressure', value: details?.bloodPressure ?? '—' },
        { label: 'Oxygen saturation', value: details?.bloodOxygenLevel ? `${details.bloodOxygenLevel}%` : '—' },
        { label: 'Temperature', value: details?.temperature ? `${details.temperature} °C` : '—' },
        { label: 'Weight', value: details?.weight ? `${details.weight} kg` : '—' },
        { label: 'Blood glucose', value: details?.bloodGlucose ?? '—' },
        { label: 'Allergies or sensitivities', value: details?.allergies ?? '—', fullWidth: true },
    ];

    return (
        <PatientDashboardLayout>
            <section>
                <button
                    type="button"
                    onClick={() => navigate('/patient/outcomes')}
                    className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-bold text-teal-800 underline underline-offset-4 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                    ← Back to outcomes
                </button>
                {!details && !error && <LoadingState label="Loading care outcome" />}
                {error && (
                    <div className="mt-4">
                        <Notice tone="danger">{error}</Notice>
                    </div>
                )}
                {details && (
                    <article className="mt-4">
                        <header>
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-700">
                                        Medical record
                                    </p>
                                    <h1 className="mt-1 text-balance text-2xl font-extrabold text-slate-950 sm:text-3xl">
                                        Care outcome
                                    </h1>
                                    <p className="mt-2 font-mono text-xs font-semibold text-slate-500">
                                        Reference {referenceCode}
                                    </p>
                                </div>
                                <StatusChip tone="success">Completed</StatusChip>
                            </div>
                            <div className="mt-5 grid gap-3 sm:grid-cols-3">
                                <Metric
                                    label="Visit date"
                                    value={formatDisplayDate(String(details.appointmentDate))}
                                    detail={formatDisplayTime(String(details.appointmentTime ?? ''))}
                                />
                                <Metric label="Care location" value={String(details.facilityName ?? '—')} />
                                <Metric
                                    label="Care team"
                                    value={details.doctorName ? `Dr. ${details.doctorName}` : '—'}
                                />
                            </div>
                        </header>
                        <div className="mt-6">
                            <section className="border-l-4 border-emerald-300 bg-emerald-50/60 px-5 py-4 sm:px-6 sm:py-5">
                                <div className="flex items-center gap-2 text-emerald-800">
                                    <IconPill size={21} aria-hidden="true" />
                                    <span className="text-xs font-bold uppercase tracking-[.14em]">
                                        Clinical outcome
                                    </span>
                                </div>
                                <div className="mt-5">
                                    <MedicalRecordFields
                                        items={[
                                            {
                                                label: 'Diagnosis',
                                                value: (
                                                    <ConsultationOutcomeContent
                                                        value={details.diagnosis}
                                                        fallback="No diagnosis was recorded."
                                                        inline
                                                    />
                                                ),
                                                fullWidth: true,
                                            },
                                            {
                                                label: 'Prescription and care instructions',
                                                value: (
                                                    <ConsultationOutcomeContent
                                                        value={details.prescription}
                                                        fallback="No prescription or care instructions were recorded."
                                                        inline
                                                    />
                                                ),
                                                fullWidth: true,
                                            },
                                        ]}
                                    />
                                </div>
                            </section>
                            <div className="mt-5 space-y-6">
                                <RecordDetailSection eyebrow="Appointment" title="Visit details">
                                    <MedicalRecordFields
                                        items={[
                                            {
                                                label: 'Reference code',
                                                value: details.referenceCode ?? '—',
                                                emphasis: 'standard',
                                            },
                                            { label: 'Specialization', value: details.specialization ?? '—' },
                                            {
                                                label: 'Visit type',
                                                value: details.isFollowup ? 'Follow-up' : 'Initial visit',
                                            },
                                            {
                                                label: 'Patient concern',
                                                value: details.patientComplaints ?? '—',
                                                fullWidth: true,
                                            },
                                            {
                                                label: 'Facility note',
                                                value: details.notes ?? '—',
                                                fullWidth: true,
                                            },
                                        ]}
                                    />
                                </RecordDetailSection>
                                <RecordDetailSection eyebrow="Clinical intake" title="Recorded vitals">
                                    <MedicalRecordFields items={vitalSigns} />
                                </RecordDetailSection>
                            </div>
                            <p className="mt-5 flex items-center gap-2 text-sm text-slate-600">
                                <IconStethoscope size={18} aria-hidden="true" /> Contact your care facility if you need
                                help understanding your care instructions.
                            </p>
                        </div>
                    </article>
                )}
            </section>
        </PatientDashboardLayout>
    );
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
    return (
        <div className="border-l-2 border-slate-200 pl-3">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
            {detail && <p className="text-sm text-slate-500">{detail}</p>}
        </div>
    );
}

function MedicalRecordFields({
    items,
}: {
    items: Array<{ label: string; value: ReactNode; fullWidth?: boolean; emphasis?: 'standard' | 'metric' | 'code' }>;
}) {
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
