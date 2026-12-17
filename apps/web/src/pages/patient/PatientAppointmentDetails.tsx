import AppointmentTimeline from '../../shared/components/AppointmentTimeline';
import ReferralAppointmentTag from '../../shared/components/ReferralAppointmentTag';
import ConsultationOutcomeContent from '../../shared/components/ConsultationOutcomeContent';
import { useEffect, useState, type ReactNode } from 'react';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import {
    IconArrowLeft,
    IconBuildingHospital,
    IconCalendarPlus,
    IconDirections,
    IconMapPin,
    IconPill,
    IconStethoscope,
} from '@tabler/icons-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import PatientDashboardLayout from '../../shared/layouts/PatientDashboardLayout';
import { LoadingState, Notice, RecordDetailSection, StatusChip } from '../../shared/components';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
import { appointmentCalendar } from '../../utils/appointmentCalendar';
import PatientBookingModal, { type PatientBookingContext } from './PatientBookingModal';
type Details = Record<string, string | number | boolean | null>;
const statusTone = (status: string) => {
    if (status === 'completed') return 'success';
    if (status === 'pending') return 'warning';
    if (status === 'cancelled') return 'danger';
    return 'info';
};
/** Shows a patient's complete, self-owned appointment medical record. */
export default function PatientAppointmentDetails() {
    const { referenceCode = '' } = useParams();
    const navigate = useNavigate();
    const [details, setDetails] = useState<Details | null>(null);
    const [error, setError] = useState('');
    const [booking, setBooking] = useState<PatientBookingContext | null>(null);
    const token = session()?.token ?? '';
    const [refreshKey, setRefreshKey] = useState(0);
    useRealtimeInvalidation(() => setRefreshKey((value) => value + 1));
    useEffect(() => {
        if (!token || !referenceCode) return;
        const controller = new AbortController();
        request<{ data: Details }>(`/appointments/mine/${encodeURIComponent(referenceCode)}`, {
            token,
            signal: controller.signal,
        })
            .then((r) => {
                if (controller.signal.aborted) return;
                setDetails(r.data);
                setError('');
            })
            .catch((e: Error) => {
                if (!controller.signal.aborted) setError(e.message);
            });
        return () => controller.abort();
    }, [referenceCode, token, refreshKey]);
    const vital = [
        { label: 'Heart rate', value: details?.heartRate ? `${details.heartRate} bpm` : '—' },
        { label: 'Blood pressure', value: details?.bloodPressure ?? '—' },
        { label: 'Oxygen saturation', value: details?.bloodOxygenLevel ? `${details.bloodOxygenLevel}%` : '—' },
        { label: 'Temperature', value: details?.temperature ? `${details.temperature} °C` : '—' },
        { label: 'Weight', value: details?.weight ? `${details.weight} kg` : '—' },
        { label: 'Blood glucose', value: details?.bloodGlucose ?? '—' },
        { label: 'Recorded by', value: details?.vitalsRecordedBy ?? 'Not recorded' },
        { label: 'Allergies or sensitivities', value: details?.allergies ?? '—', fullWidth: true },
    ];
    const status = String(details?.status ?? '');
    const confirmed = status === 'confirmed';
    const address = typeof details?.facilityAddress === 'string' ? details.facilityAddress : '';
    const action =
        'group inline-flex min-h-10 items-center gap-2 rounded px-2 py-1.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
    const actionText =
        'inline-flex items-center gap-2 text-[var(--portal-accent,var(--color-clinical))] group-hover:underline';
    const primaryAction =
        'min-h-10 rounded bg-clinical px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
    const downloadCalendar = () => {
        if (!details) return;
        const content = appointmentCalendar(
            String(details.appointmentDate ?? ''),
            String(details.appointmentTime ?? ''),
            Number(details.durationMinutes),
            crypto.randomUUID(),
            new Date(),
        );
        if (!content) return;
        const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
        const download = document.createElement('a');
        download.href = url;
        download.download = 'appointment.ics';
        download.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return (
        <PatientDashboardLayout>
            <section>
                <Link to="/patient/appointments" className={action}>
                    <span className={actionText}>
                        <IconArrowLeft aria-hidden="true" className="size-4 shrink-0" />
                        Back to appointments
                    </span>
                </Link>
                <article className="mt-3">
                    <header className="space-y-5">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div className="min-w-0">
                                <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[var(--portal-accent,var(--color-clinical))]">
                                    Medical record
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                                    <h1 className="text-balance text-2xl font-extrabold text-[var(--portal-text)] sm:text-3xl">
                                        Appointment record
                                    </h1>
                                    {details && <StatusChip tone={statusTone(status)}>{status}</StatusChip>}
                                </div>
                                <p className="mt-2 break-words font-mono text-xs font-semibold text-[var(--portal-muted-text)]">
                                    Reference {referenceCode}
                                </p>
                                <ReferralAppointmentTag appointmentId={String(details?.id ?? '')} />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {details && ['pending', 'confirmed', 'cancelled'].includes(String(details.status)) && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigate('/patient/appointment-changes?appointmentId=' + String(details.id))
                                        }
                                        className={primaryAction}
                                    >
                                        Propose another time
                                    </button>
                                )}
                                {details && status === 'completed' && (
                                    <button
                                        type="button"
                                        className={primaryAction}
                                        onClick={() =>
                                            setBooking({
                                                facilityId: String(details.facilityId ?? ''),
                                                doctorId: String(details.doctorId ?? ''),
                                                source: 'facility',
                                                followUp: true,
                                            })
                                        }
                                    >
                                        Book a follow-up
                                    </button>
                                )}
                            </div>
                        </div>
                        {details && (
                            <dl className="grid divide-y divide-[var(--portal-border)] rounded border border-[var(--portal-border)] bg-[var(--portal-surface)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                                <Metric
                                    label="Scheduled"
                                    value={formatDisplayDate(String(details.appointmentDate))}
                                    detail={formatDisplayTime(String(details.appointmentTime ?? ''))}
                                />
                                <Metric label="Care location" value={String(details.facilityName ?? '—')} />
                                <Metric
                                    label="Care team"
                                    value={details.doctorName ? `Dr. ${details.doctorName}` : '—'}
                                />
                            </dl>
                        )}
                        {details && <AppointmentTimeline details={details} />}
                        {details && confirmed && (
                            <section
                                aria-label="Plan your visit"
                                className="rounded border border-[var(--portal-border)] bg-[var(--portal-surface)]"
                            >
                                <div className="flex items-start gap-3 p-4">
                                    <IconMapPin
                                        aria-hidden="true"
                                        className="mt-0.5 size-5 shrink-0 text-[var(--portal-accent,var(--color-clinical))]"
                                    />
                                    <div className="min-w-0 space-y-1">
                                        <h2 className="text-balance font-bold text-[var(--portal-text)]">
                                            Plan your visit
                                        </h2>
                                        {address && (
                                            <p className="break-words text-sm text-[var(--portal-muted-text)]">
                                                {address}
                                            </p>
                                        )}
                                        {details.notes && (
                                            <div className="pt-2 text-sm">
                                                <h3 className="font-semibold text-[var(--portal-text)]">
                                                    Facility instructions
                                                </h3>
                                                <p className="whitespace-pre-wrap break-words text-[var(--portal-muted-text)]">
                                                    {details.notes}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-x-2 border-t border-[var(--portal-border)] px-2 py-1 sm:px-3">
                                    {details.facilityId && (
                                        <Link
                                            className={action}
                                            to={`/patient/our-network/facility/${details.facilityId}`}
                                        >
                                            <span className={actionText}>
                                                <IconBuildingHospital aria-hidden="true" className="size-4 shrink-0" />
                                                View facility
                                            </span>
                                        </Link>
                                    )}
                                    {address && (
                                        <a
                                            className={action}
                                            href={`https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: address })}`}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <span className={actionText}>
                                                <IconDirections aria-hidden="true" className="size-4 shrink-0" />
                                                Get directions
                                            </span>
                                        </a>
                                    )}
                                    {formatDisplayTime(String(details.appointmentTime ?? ''), '') && (
                                        <button type="button" className={action} onClick={downloadCalendar}>
                                            <span className={actionText}>
                                                <IconCalendarPlus aria-hidden="true" className="size-4 shrink-0" />
                                                Add to calendar
                                            </span>
                                        </button>
                                    )}
                                </div>
                            </section>
                        )}
                    </header>
                    <div className="mt-6">
                        {!details && !error && <LoadingState label="Loading appointment details" />}
                        {error && <Notice tone="danger">{error}</Notice>}
                        {details && (
                            <div className="space-y-6">
                                <div className="space-y-6">
                                    <RecordDetailSection eyebrow="Appointment" title="Visit summary">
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
                                            ]}
                                        />
                                    </RecordDetailSection>
                                    <RecordDetailSection eyebrow="Care notes" title="Information for your visit">
                                        <MedicalRecordFields
                                            items={[
                                                {
                                                    label: 'Patient concern',
                                                    value: details.patientComplaints ?? '—',
                                                    fullWidth: true,
                                                },
                                                ...(!confirmed
                                                    ? [
                                                          {
                                                              label: 'Facility note',
                                                              value: details.notes ?? '—',
                                                              fullWidth: true,
                                                          },
                                                      ]
                                                    : []),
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
                                </div>
                                <RecordDetailSection eyebrow="Clinical intake" title="Recorded vitals">
                                    <MedicalRecordFields items={vital} />
                                </RecordDetailSection>
                                {details.diagnosis || details.prescription ? (
                                    <RecordDetailSection eyebrow="Clinical outcome" title="Care plan">
                                        <div className="flex items-center gap-2 text-teal-800">
                                            <IconPill size={19} aria-hidden="true" />
                                            <span className="text-sm font-bold">Clinical outcome</span>
                                        </div>
                                        <div className="mt-3">
                                            <MedicalRecordFields
                                                items={[
                                                    {
                                                        label: 'Diagnosis',
                                                        value: (
                                                            <ConsultationOutcomeContent
                                                                value={details.diagnosis}
                                                                inline
                                                            />
                                                        ),
                                                        fullWidth: true,
                                                    },
                                                    {
                                                        label: 'Prescription',
                                                        value: (
                                                            <ConsultationOutcomeContent
                                                                value={details.prescription}
                                                                inline
                                                            />
                                                        ),
                                                        fullWidth: true,
                                                    },
                                                ]}
                                            />
                                        </div>
                                    </RecordDetailSection>
                                ) : (
                                    <section className="border-l-4 border-dashed border-slate-300 px-5 py-4 text-sm text-slate-600">
                                        <div className="flex items-center gap-2 font-bold text-slate-800">
                                            <IconStethoscope size={19} aria-hidden="true" />
                                            Clinical outcome
                                        </div>
                                        <p className="mt-2">
                                            Your care team has not recorded an outcome for this appointment.
                                        </p>
                                    </section>
                                )}
                            </div>
                        )}
                    </div>
                </article>
            </section>
            {booking && (
                <PatientBookingModal
                    token={token}
                    context={booking}
                    onClose={() => setBooking(null)}
                    onBooked={() => navigate('/patient/appointments')}
                />
            )}
        </PatientDashboardLayout>
    );
}
function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
    return (
        <div className="min-w-0 px-4 py-3">
            <dt className="text-xs font-semibold text-[var(--portal-muted-text)]">{label}</dt>
            <dd className="mt-1 break-words text-sm font-bold text-[var(--portal-text)]">
                {value}
                {detail && (
                    <span className="block font-normal tabular-nums text-[var(--portal-muted-text)]">{detail}</span>
                )}
            </dd>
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
