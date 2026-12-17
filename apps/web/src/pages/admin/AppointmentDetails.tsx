import AppointmentTimeline from '../../shared/components/AppointmentTimeline';
import ConsultationOutcomeContent from '../../shared/components/ConsultationOutcomeContent';
import ConsultationTiming from '../../shared/components/ConsultationTiming';
import ReferralAppointmentTag from '../../shared/components/ReferralAppointmentTag';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { request, session } from '../../api';
import { LoadingState, Notice, RecordDetailGrid, RecordDetailSection } from '../../shared/components';
import { formatDisplayDate, formatDisplayTime, formatDisplayInstantDateTime } from '../../utils/dateTime';
import { previousAllergiesLabel } from '../../utils/previousAllergies';

type Details = Record<string, string | number | boolean | null>;
type PreviousAllergies = { text: string; recordedAt: string } | null | undefined;
const previousAllergiesOf = (details: Details): PreviousAllergies =>
    details.previousAllergies as unknown as PreviousAllergies;

/** Renders a printable, facility-authorized appointment detail page. */
export default function AppointmentDetails() {
    const { appointmentId = '' } = useParams();
    const navigate = useNavigate();
    const [details, setDetails] = useState<Details | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const facilityId = sessionStorage.getItem('medqueue_active_facility') ?? '';
    const token = session()?.token;
    const role = session()?.role;
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
    const canRecordVitals =
        ['nurse', 'staff'].includes(role ?? '') &&
        details?.appointmentDate === today &&
        ['confirmed', 'ongoing'].includes(String(details?.status ?? ''));
    const status = String(details?.status ?? '');
    const statusClassName =
        {
            confirmed: 'bg-sky-50 text-sky-800 ring-sky-200',
            ongoing: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
            completed: 'bg-slate-100 text-slate-700 ring-slate-200',
            pending: 'bg-amber-50 text-amber-800 ring-amber-200',
            cancelled: 'bg-rose-50 text-rose-800 ring-rose-200',
        }[status] ?? 'bg-slate-100 text-slate-700 ring-slate-200';

    useEffect(() => {
        if (!token || !facilityId || !appointmentId) return;
        request<{ data: Details }>(
            `/admin/appointments/${appointmentId}?facilityId=${encodeURIComponent(facilityId)}`,
            {
                token,
            },
        )
            .then((result) => setDetails(result.data))
            .catch((reason: Error) => setError(reason.message))
            .finally(() => setLoading(false));
    }, [appointmentId, facilityId, token]);

    return (
        <main className="w-full print:p-0">
            <section className="portal-page-header print:hidden">
                <div className="portal-page-header-content flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">
                            Facility operations
                        </p>
                        <h1 className="mt-1 text-balance text-3xl font-extrabold">Appointment details</h1>
                        <ReferralAppointmentTag appointmentId={appointmentId} facilityId={facilityId} />
                        {details &&
                            ['pending', 'confirmed', 'cancelled'].includes(String(details.status)) &&
                            (['admin', 'staff'].includes(session()?.role ?? '') ||
                                (session()?.role === 'doctor' && details.isCurrentDoctor === true)) && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/appointment-changes?appointmentId=' + appointmentId)}
                                    className="mt-3 rounded bg-clinical px-3 py-2 text-sm font-bold text-white"
                                >
                                    Propose another time
                                </button>
                            )}
                    </div>
                    <div className="flex gap-2">
                        {canRecordVitals ? (
                            <button
                                type="button"
                                onClick={() => navigate(`/nursing/todays-appointments?appointmentId=${appointmentId}`)}
                                className="rounded bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800"
                            >
                                Record vitals
                            </button>
                        ) : null}
                        <button
                            type="button"
                            onClick={() => navigate('/appointments')}
                            className="rounded bg-slate-700 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
                        >
                            Back to appointments
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="rounded bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
                        >
                            Print appointment
                        </button>
                    </div>
                </div>
            </section>
            {loading ? <LoadingState label="Loading appointment details" /> : null}
            {error ? <Notice tone="danger">{error}</Notice> : null}
            {details ? (
                <article className="overflow-hidden rounded-xl border border-teal-100 bg-white shadow-[0_16px_40px_rgba(15,118,110,.10)] print:border-0 print:shadow-none">
                    <header className="border-b border-teal-100 bg-gradient-to-r from-teal-50 to-white px-6 py-6 print:px-0 sm:px-8">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-teal-700">
                                    Protected facility record
                                </p>
                                <h2 className="mt-1 text-2xl font-extrabold text-teal-950">Appointment record</h2>
                                <p className="mt-2 text-sm font-semibold text-slate-600">
                                    {details.referenceCode ?? 'Reference pending'}
                                </p>
                            </div>
                            <span
                                className={`inline-flex rounded-full px-3 py-1.5 text-sm font-extrabold capitalize ring-1 ring-inset ${statusClassName}`}
                            >
                                {status || 'Status unavailable'}
                            </span>
                        </div>
                    </header>
                    <div className="space-y-5 p-6 print:p-0 sm:p-8">
                        <AppointmentTimeline details={details} />
                        <RecordDetailSection eyebrow="Appointment" title="Visit summary">
                            {details.status === 'ongoing' && (
                                <ConsultationTiming
                                    startedAt={
                                        typeof details.consultationStartedAt === 'string'
                                            ? details.consultationStartedAt
                                            : null
                                    }
                                    minutes={Number(details.durationMinutes) || 30}
                                />
                            )}
                            <RecordDetailGrid
                                items={[
                                    { label: 'Reference code', value: details.referenceCode ?? '—' },
                                    {
                                        label: 'Patient',
                                        value: `${details.patientFirstName ?? '—'} ${details.patientLastName ?? ''}`.trim(),
                                    },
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
                                    {
                                        label: 'Visit type',
                                        value: details.isFollowup ? 'Follow-up' : 'New appointment',
                                    },
                                    {
                                        label: 'Scheduled duration',
                                        value: details.durationMinutes ? `${details.durationMinutes} minutes` : '—',
                                    },
                                ]}
                            />
                        </RecordDetailSection>
                        <RecordDetailSection eyebrow="Clinical team" title="Appointed doctor">
                            <RecordDetailGrid
                                items={[
                                    {
                                        label: 'Doctor',
                                        value: `Dr. ${details.doctorFirstName ?? '—'} ${details.doctorLastName ?? ''}`.trim(),
                                    },
                                    { label: 'Specialization', value: details.doctorSpecialization ?? '—' },
                                    {
                                        label: 'Confirmed by',
                                        value:
                                            details.referralConfirmedBy ||
                                            details.confirmedBy ||
                                            (details.status === 'pending' ? 'Awaiting confirmation' : 'Not recorded'),
                                    },
                                    ...(details.referralAcceptedBy && !details.referralConfirmedBy
                                        ? [
                                              { label: 'Referral accepted by', value: details.referralAcceptedBy },
                                              {
                                                  label: 'Receiving facility',
                                                  value: details.receivingFacilityName ?? 'Not recorded',
                                              },
                                              {
                                                  label: 'Referred by',
                                                  value: details.referringDoctor ?? 'Not recorded',
                                              },
                                          ]
                                        : []),
                                    ...(details.referralConfirmedBy
                                        ? [
                                              {
                                                  label: 'Referred by',
                                                  value: details.referringDoctor ?? 'Not recorded',
                                              },
                                              {
                                                  label: 'Referral handoff completed',
                                                  value: formatDisplayInstantDateTime(
                                                      String(details.referralTransferredAt ?? ''),
                                                  ),
                                              },
                                              ...(details.confirmedBy
                                                  ? [
                                                        {
                                                            label: 'Original booking confirmed by',
                                                            value: details.confirmedBy,
                                                        },
                                                    ]
                                                  : []),
                                          ]
                                        : []),
                                ]}
                            />
                        </RecordDetailSection>
                        {(details.patientComplaints ||
                            details.notes ||
                            details.cancelReason ||
                            details.rescheduleReason) && (
                            <RecordDetailSection eyebrow="Care context" title="Visit notes">
                                <RecordDetailGrid
                                    items={[
                                        ...(details.patientComplaints
                                            ? [
                                                  {
                                                      label: 'Patient concern',
                                                      value: details.patientComplaints,
                                                      fullWidth: true,
                                                  },
                                              ]
                                            : []),
                                        ...(details.notes
                                            ? [{ label: 'Facility note', value: details.notes, fullWidth: true }]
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
                        )}
                        {details.consultationTimingReason && (
                            <RecordDetailSection eyebrow="Appointment" title="Latest consultation timing reason">
                                <p className="break-words text-sm">
                                    <span className="font-semibold capitalize">{details.consultationTimingKind}</span>
                                    {' · '}
                                    {details.consultationTimingReason}
                                </p>
                                {typeof details.consultationTimingRecordedAt === 'string' && (
                                    <p className="mt-1 text-xs text-slate-600">
                                        Recorded {formatDisplayInstantDateTime(details.consultationTimingRecordedAt)}
                                    </p>
                                )}
                            </RecordDetailSection>
                        )}
                        {(details.diagnosis || details.prescription) && (
                            <RecordDetailSection eyebrow="Clinical outcome" title="Consultation outcome">
                                <RecordDetailGrid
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
                        {(details.heartRate ||
                            details.bloodPressure ||
                            details.bloodOxygenLevel ||
                            details.temperature) && (
                            <RecordDetailSection eyebrow="Clinical intake" title="Recorded vitals">
                                <RecordDetailGrid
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
                                        ...(previousAllergiesOf(details)
                                            ? [
                                                  {
                                                      label: previousAllergiesLabel(previousAllergiesOf(details)!),
                                                      value: previousAllergiesOf(details)!.text,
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
            ) : null}
        </main>
    );
}
