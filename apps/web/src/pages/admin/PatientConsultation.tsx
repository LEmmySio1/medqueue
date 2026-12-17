import ReferralAppointmentTag from '../../shared/components/ReferralAppointmentTag';
import { useEffect, useState } from 'react';
import { useRealtimeInvalidation } from '../../realtime/RealtimeProvider';
import { Link, useParams } from 'react-router-dom';
import { request, saveAppointmentVitals, session, type AppointmentVitals } from '../../api';
import AppointmentVitalsDialog from '../../shared/components/AppointmentVitalsDialog';
import { actionButtonClass } from '../../shared/components/actionButtonClass';
import { ConfirmDialog, LoadingState, Notice, RecordDetailGrid, RecordDetailSection } from '../../shared/components';
import ConsultationOutcomeContent from '../../shared/components/ConsultationOutcomeContent';
import { formatDisplayDateTime, formatDisplayInstantDateTime } from '../../utils/dateTime';
import { previousAllergiesLabel } from '../../utils/previousAllergies';
import ConsultationRichTextEditor from './ConsultationRichTextEditor';
import { TabbedPanel, TabbedUi } from '../../shared/components/TabbedUi';

/**
 * Defines the consultation Outcome type.
 * @example
 * const value: ConsultationOutcome = undefined as ConsultationOutcome;
 */

type ConsultationOutcome = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents diagnosis.
     * @type {string}
     * @example
     * diagnosis: undefined
     */

    diagnosis: string;

    /**
     * Represents prescription.
     * @type {string}
     * @example
     * prescription: undefined
     */

    prescription: string;

    /**
     * Represents created At.
     * @type {string | null}
     * @example
     * createdAt: undefined
     */

    createdAt: string | null;

    /**
     * Represents updated At.
     * @type {string | null}
     * @example
     * updatedAt: undefined
     */

    updatedAt: string | null;
};

/**
 * Defines the history Outcome type.
 * @example
 * const value: HistoryOutcome = undefined as HistoryOutcome;
 */

type HistoryOutcome = ConsultationOutcome & {
    /**
     * Represents appointment Id.
     * @type {number}
     * @example
     * appointmentId: undefined
     */

    appointmentId: number;

    /**
     * Represents reference Code.
     * @type {string | null}
     * @example
     * referenceCode: undefined
     */

    referenceCode: string | null;

    /**
     * Represents appointment Date.
     * @type {string}
     * @example
     * appointmentDate: undefined
     */

    appointmentDate: string;

    /**
     * Represents appointment Time.
     * @type {string | null}
     * @example
     * appointmentTime: undefined
     */

    appointmentTime: string | null;

    /**
     * Represents doctor First Name.
     * @type {string}
     * @example
     * doctorFirstName: undefined
     */

    doctorFirstName: string;

    /**
     * Represents doctor Last Name.
     * @type {string}
     * @example
     * doctorLastName: undefined
     */

    doctorLastName: string;

    /**
     * Represents doctor Specialization.
     * @type {string | null}
     * @example
     * doctorSpecialization: undefined
     */

    doctorSpecialization: string | null;
};

/**
 * Defines the consultation type.
 * @example
 * const value: Consultation = undefined as Consultation;
 */

type Consultation = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */

    id: number;

    /**
     * Represents patient User Id.
     * @type {number}
     * @example
     * patientUserId: undefined
     */

    patientUserId: number;

    /**
     * Represents status.
     * @type {"completed" | "ongoing"}
     * @example
     * status: undefined
     */

    status: 'ongoing' | 'completed' | 'referred';

    /**
     * Represents reference Code.
     * @type {string | null}
     * @example
     * referenceCode: undefined
     */

    referenceCode: string | null;

    /** The optional concern the patient supplied while booking this appointment. */
    patientComplaints: string | null;

    /**
     * Represents outcome Id.
     * @type {number | null}
     * @example
     * outcomeId: undefined
     */

    outcomeId: number | null;

    /**
     * Represents diagnosis.
     * @type {string | null}
     * @example
     * diagnosis: undefined
     */

    diagnosis: string | null;

    /**
     * Represents prescription.
     * @type {string | null}
     * @example
     * prescription: undefined
     */

    prescription: string | null;

    /**
     * Represents created At.
     * @type {string | null}
     * @example
     * createdAt: undefined
     */

    createdAt: string | null;

    /**
     * Represents updated At.
     * @type {string | null}
     * @example
     * updatedAt: undefined
     */

    updatedAt: string | null;
};

/**
 * Defines the consultation Response type.
 * @example
 * const value: ConsultationResponse = undefined as ConsultationResponse;
 */

type ConsultationResponse = {
    /**
     * Represents current.
     * @type {Consultation}
     * @example
     * current: undefined
     */
    current: Consultation & AppointmentVitals;
    /**
     * Represents history.
     * @type {HistoryOutcome[]}
     * @example
     * history: undefined
     */
    history: HistoryOutcome[];
};

/** Renders the doctor-only consultation workspace for an ongoing or completed appointment. @example <PatientConsultation /> */
export default function PatientConsultation() {
    /**
     * Stores { patient Id, appointment Id } for the current UI state or rendering flow.
     * @type {Readonly<Partial<{ patientId: string; appointmentId: string; }>>}
     * @example
     * const { patientId, appointmentId } = value;
     */

    const { patientId, appointmentId } = useParams<{
        /**
         * Represents patient Id.
         * @type {string}
         * @example
         * patientId: undefined
         */
        patientId: string;
        /**
         * Represents appointment Id.
         * @type {string}
         * @example
         * appointmentId: undefined
         */
        appointmentId: string;
    }>();

    /**
     * Stores [facility Id, set Facility Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [facilityId, setFacilityId] = value;
     */

    const [facilityId, setFacilityId] = useState(() => sessionStorage.getItem('medqueue_active_facility') ?? '');

    /**
     * Stores [tab, set Tab] for the current UI state or rendering flow.
     * @type {["current" | "history", import("react").Dispatch<import("react").SetStateAction<"current" | "history">>]}
     * @example
     * const [tab, setTab] = value;
     */

    const [tab, setTab] = useState<'current' | 'history'>('current');

    /**
     * Stores [data, set Data] for the current UI state or rendering flow.
     * @type {[ConsultationResponse | null, import("react").Dispatch<import("react").SetStateAction<ConsultationResponse | null>>]}
     * @example
     * const [data, setData] = value;
     */

    const [data, setData] = useState<ConsultationResponse | null>(null);
    const [vitalsDialogKey, setVitalsDialogKey] = useState<string | null>(null);
    const consultationKey = `${facilityId}:${appointmentId}`;

    /**
     * Stores [diagnosis, set Diagnosis] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [diagnosis, setDiagnosis] = value;
     */

    const [diagnosis, setDiagnosis] = useState('');

    /**
     * Stores [prescription, set Prescription] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [prescription, setPrescription] = value;
     */

    const [prescription, setPrescription] = useState('');
    const [savedNotes, setSavedNotes] = useState({ diagnosis: '', prescription: '' });

    /**
     * Stores [loading, set Loading] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [loading, setLoading] = value;
     */

    const [loading, setLoading] = useState(true);

    /**
     * Stores [saving, set Saving] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [saving, setSaving] = value;
     */

    const [saving, setSaving] = useState(false);

    /**
     * Stores [error, set Error] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [error, setError] = value;
     */

    const [error, setError] = useState('');

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [confirm Edit, set Confirm Edit] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [confirmEdit, setConfirmEdit] = value;
     */

    const [confirmEdit, setConfirmEdit] = useState(false);

    /**
     * Stores token for the current UI state or rendering flow.
     * @type {string | undefined}
     * @example
     * const token = value;
     */

    const token = session()?.token;

    /**
     * Performs the load operation.
     * @param signal - AbortSignal | undefined, used as input for signal.
     * @returns (signal?: AbortSignal) => Promise<void>, the result of the operation.
     * @example
     * load()
     */

    const load = async (signal?: AbortSignal, quiet = false) => {
        if (!appointmentId || !facilityId || !token) {
            setData(null);
            setLoading(false);
            return;
        }
        if (!quiet) setLoading(true);
        setError('');
        try {
            /**
             * Stores result for the current UI state or rendering flow.
             * @type {{ data: ConsultationResponse; }}
             * @example
             * const result = value;
             */

            const result = await request<{
                /**
                 * Represents data.
                 * @type {ConsultationResponse}
                 * @example
                 * data: undefined
                 */
                data: ConsultationResponse;
            }>(`/doctor/appointments/${appointmentId}/consultation?${new URLSearchParams({ facilityId })}`, {
                token,
                signal,
            });
            if (signal?.aborted || sessionStorage.getItem('medqueue_active_facility') !== facilityId) return;
            setData(result.data);
            const notes = {
                diagnosis: result.data.current.diagnosis ?? '',
                prescription: result.data.current.prescription ?? '',
            };
            setSavedNotes(notes);
            setDiagnosis(notes.diagnosis);
            setPrescription(notes.prescription);
        } catch (requestError) {
            if (!signal?.aborted)
                setError(requestError instanceof Error ? requestError.message : 'Unable To Load Consultation.');
        } finally {
            if (!signal?.aborted) setLoading(false);
        }
    };
    // Live refresh without a spinner; skipped while notes or the vitals dialog hold unsaved input.
    useRealtimeInvalidation(() => {
        const dirty = diagnosis !== savedNotes.diagnosis || prescription !== savedNotes.prescription;
        if (dirty || vitalsDialogKey || loading) return;
        void load(undefined, true);
    });

    useEffect(() => {
        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();
        void load(controller.signal);
        return () => controller.abort();
    }, [appointmentId, facilityId, token]);
    useEffect(() => {
        /**
         * Performs the sync Facility operation.
         * @returns () => void, the result of the operation.
         * @example
         * syncFacility()
         */

        const syncFacility = (event: Event) => {
            if (event instanceof StorageEvent && event.key !== 'medqueue_active_facility') return;
            const next = sessionStorage.getItem('medqueue_active_facility') ?? '';
            if (next === facilityId) return;
            setData(null);
            setDiagnosis('');
            setPrescription('');
            setSavedNotes({ diagnosis: '', prescription: '' });
            setNotice('');
            setConfirmEdit(false);
            setFacilityId(next);
        };
        window.addEventListener('medqueue-facility-change', syncFacility);
        window.addEventListener('medqueue:facility-change', syncFacility);
        window.addEventListener('storage', syncFacility);
        return () => {
            window.removeEventListener('medqueue-facility-change', syncFacility);
            window.removeEventListener('medqueue:facility-change', syncFacility);
            window.removeEventListener('storage', syncFacility);
        };
    }, [facilityId]);

    /**
     * Performs the save operation.
     * @returns () => Promise<void>, the result of the operation.
     * @example
     * save()
     */

    const save = async () => {
        if (!appointmentId || !facilityId || !token || saving) return;
        setSaving(true);
        setError('');
        try {
            /**
             * Stores result for the current UI state or rendering flow.
             * @type {{ message: string; }}
             * @example
             * const result = value;
             */

            const result = await request<{
                /**
                 * Represents message.
                 * @type {string}
                 * @example
                 * message: undefined
                 */
                message: string;
            }>(`/doctor/appointments/${appointmentId}/consultation`, {
                method: 'PUT',
                token,
                body: { facilityId: Number(facilityId), diagnosis, prescription },
            });
            if (sessionStorage.getItem('medqueue_active_facility') !== facilityId) return;
            setSavedNotes({ diagnosis, prescription });
            setNotice(result.message);
            setConfirmEdit(false);
            await load();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Unable To Save Consultation Outcome.');
        } finally {
            setSaving(false);
        }
    };

    /**
     * Performs the submit operation.
     * @param event - import("react").FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: React.FormEvent<HTMLFormElement>) => void, the result of the operation.
     * @example
     * submit()
     */

    const submit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (data?.current.outcomeId) setConfirmEdit(true);
        else void save();
    };

    /**
     * Stores current Outcome for the current UI state or rendering flow.
     * @type {{ id: number; diagnosis: string; prescription: string; createdAt: string | null; updatedAt: string | null; } | null}
     * @example
     * const currentOutcome = value;
     */

    const currentOutcome = data?.current.outcomeId
        ? {
              id: data.current.outcomeId,
              diagnosis: data.current.diagnosis ?? '',
              prescription: data.current.prescription ?? '',
              createdAt: data.current.createdAt,
              updatedAt: data.current.updatedAt,
          }
        : null;

    return (
        <section
            className="w-full"
            data-unsaved-changes={
                data?.current.status === 'ongoing' &&
                (diagnosis !== savedNotes.diagnosis || prescription !== savedNotes.prescription)
            }
        >
            <section className="portal-page-header">
                <div className="portal-page-header-content flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs uppercase tracking-[.18em] text-teal-700">Clinical Workspace</p>
                        <h1 className="text-3xl font-extrabold text-teal-950">Patient Consultation</h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                            Review the active visit and securely record its diagnosis and prescription.
                        </p>
                    </div>
                    <Link
                        to="/todays-appointments"
                        className="rounded border border-teal-700 bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:border-teal-800 hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                        Back To Today’s Appointments
                    </Link>
                </div>
            </section>
            <div className="mt-7 rounded border border-teal-100 bg-white p-6 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Active Consultation</p>
                <ReferralAppointmentTag appointmentId={appointmentId ?? ''} facilityId={facilityId} />
                <Link to="/referrals" className="mt-3 inline-block rounded text-sm font-bold text-teal-800 underline">
                    Refer this patient or review shared notes
                </Link>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700">
                    You are the attending doctor for this visit. Review the patient’s stated concern, then record the
                    diagnosis and prescription before completing the consultation.
                </p>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                    <ConsultationDetail label="Patient record" value={`Patient #${patientId ?? '—'}`} />
                    <ConsultationDetail
                        label="Appointment reference"
                        value={data?.current.referenceCode ?? appointmentId ?? '—'}
                    />
                </dl>
            </div>
            <TabbedUi
                id="consultation-records"
                label="Consultation Records"
                value={tab}
                onChange={setTab}
                variant="underline"
                className="mt-6"
                items={[
                    { value: 'current', label: 'Current Consultation' },
                    { value: 'history', label: 'History' },
                ]}
            />
            {!facilityId && (
                <div className="mt-5">
                    <Notice tone="warning">Choose an assigned facility to view this consultation.</Notice>
                </div>
            )}
            {error && (
                <div className="mt-5">
                    <Notice tone="danger">{error}</Notice>
                </div>
            )}
            {notice && (
                <div className="mt-5">
                    <Notice tone="success">{notice}</Notice>
                </div>
            )}
            {loading ? (
                <LoadingState label="Loading Consultation" />
            ) : (
                <TabbedPanel
                    id="consultation-records"
                    value="current"
                    selectedValue={tab}
                    className="mt-5 rounded border border-slate-200 bg-white p-6"
                >
                    {data && (
                        <RecordDetailSection eyebrow="Clinical intake" title="Recorded vitals" className="mb-5">
                            {data.current.hasRecordedVitals ? (
                                <RecordDetailGrid
                                    items={[
                                        {
                                            label: 'Heart rate',
                                            value:
                                                data.current.heartRate == null ? '—' : `${data.current.heartRate} bpm`,
                                        },
                                        { label: 'Blood pressure', value: data.current.bloodPressure ?? '—' },
                                        {
                                            label: 'Oxygen saturation',
                                            value:
                                                data.current.bloodOxygenLevel == null
                                                    ? '—'
                                                    : `${data.current.bloodOxygenLevel}%`,
                                        },
                                        {
                                            label: 'Temperature',
                                            value:
                                                data.current.temperature == null
                                                    ? '—'
                                                    : `${data.current.temperature} °C`,
                                        },
                                        {
                                            label: 'Weight',
                                            value: data.current.weight == null ? '—' : `${data.current.weight} kg`,
                                        },
                                        { label: 'Blood glucose', value: data.current.bloodGlucose ?? '—' },
                                        {
                                            label: 'Allergies or sensitivities',
                                            value: data.current.allergies ?? '—',
                                            fullWidth: true,
                                        },
                                        ...(data.current.previousAllergies
                                            ? [
                                                  {
                                                      label: previousAllergiesLabel(data.current.previousAllergies),
                                                      value: data.current.previousAllergies.text,
                                                      fullWidth: true,
                                                  },
                                              ]
                                            : []),
                                    ]}
                                />
                            ) : (
                                <p className="text-sm text-slate-600">Vitals have not been recorded for this visit.</p>
                            )}
                            {data.current.status === 'ongoing' && token && appointmentId && (
                                <div className="mt-4">
                                    <button
                                        type="button"
                                        className={actionButtonClass('primary')}
                                        onClick={() => setVitalsDialogKey(consultationKey)}
                                    >
                                        {data.current.hasRecordedVitals ? 'Update vitals' : 'Record vitals'}
                                    </button>
                                    {vitalsDialogKey === consultationKey && (
                                        <AppointmentVitalsDialog
                                            selected={data.current}
                                            onClose={() =>
                                                setVitalsDialogKey((key) => (key === consultationKey ? null : key))
                                            }
                                            onSave={async (values) => {
                                                const result = await saveAppointmentVitals(
                                                    'doctor',
                                                    appointmentId,
                                                    Number(facilityId),
                                                    token,
                                                    values,
                                                );
                                                if (sessionStorage.getItem('medqueue_active_facility') !== facilityId)
                                                    return;
                                                setData((previous) =>
                                                    previous?.current.id === data.current.id
                                                        ? {
                                                              ...previous,
                                                              current: { ...previous.current, ...result.data },
                                                          }
                                                        : previous,
                                                );
                                                setNotice(result.message);
                                            }}
                                        />
                                    )}
                                </div>
                            )}
                        </RecordDetailSection>
                    )}
                    {data &&
                        (data.current.status === 'completed' || data.current.status === 'referred' ? (
                            currentOutcome ? (
                                <OutcomeSummary outcome={currentOutcome} />
                            ) : (
                                <Notice tone="warning">No consultation outcome was recorded.</Notice>
                            )
                        ) : (
                            <OutcomeForm
                                outcome={currentOutcome}
                                patientComplaints={data?.current.patientComplaints ?? null}
                                diagnosis={diagnosis}
                                prescription={prescription}
                                saving={saving}
                                onDiagnosis={setDiagnosis}
                                onPrescription={setPrescription}
                                onSubmit={submit}
                            />
                        ))}
                </TabbedPanel>
            )}
            {!loading && (
                <TabbedPanel id="consultation-records" value="history" selectedValue={tab}>
                    <History data={data?.history ?? []} />
                </TabbedPanel>
            )}
            <ConfirmDialog
                isOpen={confirmEdit}
                title="Edit Consultation Outcome?"
                description="This will change the patient’s recorded diagnosis and prescription. Review the clinical details before saving."
                confirmLabel="Save Changes"
                tone="warning"
                icon="!"
                confirmDisabled={saving}
                onCancel={() => setConfirmEdit(false)}
                onConfirm={() => void save()}
            />
        </section>
    );
} /**
 * Renders the consultation Detail interface.
 * @param { label, value } - { label: string; value: string; }, used as input for { label, value }.
 * @returns ({ label, value }: { label: string; value: string; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <ConsultationDetail />
 */

function ConsultationDetail({
    label,
    value,
}: {
    /**
     * Represents label.
     * @type {string}
     * @example
     * label: undefined
     */
    label: string;
    /**
     * Represents value.
     * @type {string}
     * @example
     * value: undefined
     */
    value: string;
}) {
    return (
        <div className="rounded border border-slate-100 bg-slate-50 p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 font-mono text-sm font-bold text-slate-800">{value}</dd>
        </div>
    );
} /**
 * Renders the outcome Form interface.
 * @param {
    outcome,
    patientComplaints,
    diagnosis,
    prescription,
    saving,
    onDiagnosis,
    onPrescription,
    onSubmit,
} - { outcome: ConsultationOutcome | null; patientComplaints: string | null; diagnosis: string; prescription: string; saving: boolean; onDiagnosis: (value: string) => void; onPrescription: (value: string) => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; }, used as input for {
    outcome,
    patientComplaints,
    diagnosis,
    prescription,
    saving,
    on Diagnosis,
    on Prescription,
    on Submit,
}.
 * @returns ({ outcome, diagnosis, prescription, saving, onDiagnosis, onPrescription, onSubmit, }: { outcome: ConsultationOutcome | null; diagnosis: string; prescription: string; saving: boolean; onDiagnosis: (value: string) => void; onPrescription: (value: string) => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <OutcomeForm />
 */

function OutcomeForm({
    outcome,
    patientComplaints,
    diagnosis,
    prescription,
    saving,
    onDiagnosis,
    onPrescription,
    onSubmit,
}: {
    /**
     * Represents outcome.
     * @type {ConsultationOutcome | null}
     * @example
     * outcome: undefined
     */

    outcome: ConsultationOutcome | null;

    /** The optional concern the patient supplied while booking this appointment. */
    patientComplaints: string | null;

    /**
     * Represents diagnosis.
     * @type {string}
     * @example
     * diagnosis: undefined
     */

    diagnosis: string;

    /**
     * Represents prescription.
     * @type {string}
     * @example
     * prescription: undefined
     */

    prescription: string;

    /**
     * Represents saving.
     * @type {boolean}
     * @example
     * saving: undefined
     */

    saving: boolean;

    /**
     * Represents on Diagnosis.
     * @type {(value: string) => void}
     * @example
     * onDiagnosis: undefined
     */

    onDiagnosis: (value: string) => void;

    /**
     * Represents on Prescription.
     * @type {(value: string) => void}
     * @example
     * onPrescription: undefined
     */

    onPrescription: (value: string) => void;

    /**
     * Represents on Submit.
     * @type {(event: React.FormEvent<HTMLFormElement>) => void}
     * @example
     * onSubmit: undefined
     */

    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
    return (
        <form
            onSubmit={onSubmit}
            className="space-y-5 rounded-[3px] border border-teal-100 bg-gradient-to-br from-white via-white to-teal-50/50 p-1 sm:p-2"
        >
            <div className="rounded-[3px] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="text-xs font-extrabold uppercase tracking-[.15em] text-teal-700">
                            Clinical Record
                        </p>
                        <h2 className="mt-1 text-xl font-extrabold text-teal-950">
                            {outcome ? 'Edit Consultation Outcome' : 'Record Consultation Outcome'}
                        </h2>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                            Record the patient’s stated concern alongside the required diagnosis and prescription.
                        </p>
                    </div>
                    <span className="rounded-[3px] bg-teal-100 px-3 py-1 text-xs font-extrabold text-teal-800">
                        Secure Draft
                    </span>
                </div>
                <div className="mt-6 space-y-5">
                    <section
                        aria-labelledby="patient-complaints-heading"
                        className="rounded border border-slate-200 bg-slate-50 p-4 shadow-sm"
                    >
                        <p className="text-xs font-extrabold uppercase tracking-[.15em] text-teal-700">Patient input</p>
                        <h3 id="patient-complaints-heading" className="mt-1 text-base font-extrabold text-teal-950">
                            Patient complaints
                        </h3>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                            {patientComplaints || 'No complaint was provided when this appointment was booked.'}
                        </p>
                    </section>
                    <ConsultationRichTextEditor
                        label="Diagnosis"
                        value={diagnosis}
                        disabled={saving}
                        onChange={onDiagnosis}
                    />
                    <ConsultationRichTextEditor
                        label="Prescription"
                        value={prescription}
                        disabled={saving}
                        onChange={onPrescription}
                    />
                </div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                    <p className="text-xs leading-5 text-slate-500">Clinical notes are stored as structured content.</p>
                    <button
                        type="submit"
                        disabled={saving}
                        className="rounded-[3px] border border-teal-800 bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {saving ? 'Saving…' : outcome ? 'Review And Save Changes' : 'Save Outcome'}
                    </button>
                </div>
            </div>
        </form>
    );
} /**
 * Renders the outcome Summary interface.
 * @param { outcome } - { outcome: ConsultationOutcome; }, used as input for { outcome }.
 * @returns ({ outcome }: { outcome: ConsultationOutcome; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <OutcomeSummary />
 */

function OutcomeSummary({
    outcome,
}: {
    /**
     * Represents outcome.
     * @type {ConsultationOutcome}
     * @example
     * outcome: undefined
     */
    outcome: ConsultationOutcome;
}) {
    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-extrabold text-teal-950">Consultation Outcome</h2>
                <p className="mt-1 text-sm text-slate-600">
                    Recorded {formatDisplayInstantDateTime(outcome.createdAt)}.
                </p>
            </div>
            <OutcomeFields diagnosis={outcome.diagnosis} prescription={outcome.prescription} />
        </div>
    );
} /**
 * Renders the history interface.
 * @param { data } - { data: HistoryOutcome[]; }, used as input for { data }.
 * @returns ({ data }: { data: HistoryOutcome[]; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <History />
 */

function History({
    data,
}: {
    /**
     * Represents data.
     * @type {HistoryOutcome[]}
     * @example
     * data: undefined
     */
    data: HistoryOutcome[];
}) {
    return (
        <div className="mt-5 rounded border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-extrabold text-teal-950">Facility Consultation History</h2>
            <p className="mt-1 text-sm text-slate-600">
                Recorded outcomes for this patient at the active facility, newest first.
            </p>
            <ol className="mt-6 space-y-6 border-l-2 border-teal-100 pl-6">
                {data.length ? (
                    data.map((outcome) => <HistoryItem key={outcome.id} outcome={outcome} />)
                ) : (
                    <li className="text-sm text-slate-600">No recorded consultation outcomes at this facility.</li>
                )}
            </ol>
        </div>
    );
} /**
 * Renders the history Item interface.
 * @param { outcome } - { outcome: HistoryOutcome; }, used as input for { outcome }.
 * @returns ({ outcome }: { outcome: HistoryOutcome; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <HistoryItem />
 */

function HistoryItem({
    outcome,
}: {
    /**
     * Represents outcome.
     * @type {HistoryOutcome}
     * @example
     * outcome: undefined
     */
    outcome: HistoryOutcome;
}) {
    return (
        <li className="relative">
            <span
                className="absolute -left-[1.95rem] top-1 h-3 w-3 rounded-full border-2 border-white bg-teal-600 ring-1 ring-teal-200"
                aria-hidden="true"
            />
            <p className="text-sm font-extrabold text-teal-950">
                {formatDisplayDateTime(outcome.appointmentDate, outcome.appointmentTime)}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-800">
                Dr. {outcome.doctorFirstName} {outcome.doctorLastName}
                {outcome.doctorSpecialization ? ` · ${outcome.doctorSpecialization}` : ''}
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {outcome.referenceCode ?? `Appointment #${outcome.appointmentId}`} · Created{' '}
                {formatDisplayInstantDateTime(outcome.createdAt)}
            </p>
            <div className="mt-3">
                <OutcomeFields diagnosis={outcome.diagnosis} prescription={outcome.prescription} compact />
            </div>
        </li>
    );
} /**
 * Renders the outcome Fields interface.
 * @param {
    diagnosis,
    prescription,
    compact = false,
} - { diagnosis: string; prescription: string; compact?: boolean; }, used as input for {
    diagnosis,
    prescription,
    compact = false,
}.
 * @returns ({ diagnosis, prescription, compact, }: { diagnosis: string; prescription: string; compact?: boolean; }) => import("react").JSX.Element, the rendered React element.
 * @example
 * <OutcomeFields />
 */

function OutcomeFields({
    diagnosis,
    prescription,
    compact = false,
}: {
    /**
     * Represents diagnosis.
     * @type {string}
     * @example
     * diagnosis: undefined
     */

    diagnosis: string;

    /**
     * Represents prescription.
     * @type {string}
     * @example
     * prescription: undefined
     */

    prescription: string;

    /**
     * Represents compact.
     * @type {boolean | undefined}
     * @example
     * compact: undefined
     */

    compact?: boolean;
}) {
    return (
        <dl className={compact ? 'space-y-3 text-sm' : 'grid gap-4 sm:grid-cols-2'}>
            <div className="rounded border border-slate-100 bg-slate-50 p-4">
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Diagnosis</dt>
                <dd className="mt-2">
                    <ConsultationOutcomeContent value={diagnosis} />
                </dd>
            </div>
            <div className="rounded border border-slate-100 bg-slate-50 p-4">
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Prescription</dt>
                <dd className="mt-2">
                    <ConsultationOutcomeContent value={prescription} />
                </dd>
            </div>
        </dl>
    );
}
