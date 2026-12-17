import { appointmentBookingWindow } from '@medqueue/utils/src/helpers/appointmentSlots.ts';
import { useEffect, useMemo, useState } from 'react';
import { ApiRequestError, createStaffAppointment, request, session } from '../../../api';
import { useRealtimeInvalidation } from '../../../realtime/RealtimeProvider';
import { formatDisplayDate, formatDisplayTime } from '../../../utils/dateTime';
import SearchableDropdown from '../../../shared/components/SearchableDropdown';
import { FormLabelText, Notice } from '../../../shared/components';
import { actionButtonClass } from '../../../shared/components/actionButtonClass';

/**
 * Defines the patient type.
 * @example
 * const value: Patient = undefined as Patient;
 */

type Patient = {
    /**
     * Represents id.
     * @type {number}
     * @example
     * id: undefined
     */
    id: number;
    /**
     * Represents first Name.
     * @type {string}
     * @example
     * firstName: undefined
     */
    firstName: string;
    /**
     * Represents last Name.
     * @type {string}
     * @example
     * lastName: undefined
     */
    lastName: string;
    /**
     * Represents email.
     * @type {string}
     * @example
     * email: undefined
     */
    email: string | null;
};

/**
 * Defines the slot type.
 * @example
 * const value: Slot = undefined as Slot;
 */

type Slot = {
    /**
     * Represents schedule Id.
     * @type {number}
     * @example
     * scheduleId: undefined
     */

    scheduleId: number;
    slotKey: string;
    durationMinutes: number;

    /**
     * Represents scheduled Date.
     * @type {string}
     * @example
     * scheduledDate: undefined
     */

    scheduledDate: string;

    /**
     * Represents time In.
     * @type {string}
     * @example
     * timeIn: undefined
     */

    timeIn: string;

    /**
     * Represents doctor Id.
     * @type {number}
     * @example
     * doctorId: undefined
     */

    doctorId: number;

    /**
     * Represents first Name.
     * @type {string}
     * @example
     * firstName: undefined
     */

    firstName: string;

    /**
     * Represents last Name.
     * @type {string}
     * @example
     * lastName: undefined
     */

    lastName: string;

    /**
     * Represents specialization.
     * @type {string}
     * @example
     * specialization: undefined
     */

    specialization: string;
};

/**
 * Defines the patient Result type.
 * @example
 * const value: PatientResult = undefined as PatientResult;
 */

type PatientResult = {
    /**
     * Represents rows.
     * @type {Patient[]}
     * @example
     * rows: undefined
     */
    rows: Patient[];
};

/**
 * Performs the facility Id operation.
 * @returns () => string, the result of the operation.
 * @example
 * facilityId()
 */

const facilityId = () => sessionStorage.getItem('medqueue_active_facility') ?? '';

/**
 * Performs the today operation.
 * @returns () => string, the result of the operation.
 * @example
 * today()
 */

const today = () => appointmentBookingWindow().from;

const emptyRegistration = { firstName: '', lastName: '', email: '', dateOfBirth: '' };

/** Lets facility staff create a pending appointment for a facility patient or a same-day walk-in. @example <StaffAppointmentForm onCreated={refresh} /> */
export default function StaffAppointmentForm({
    onCreated,
}: {
    /**
     * Represents on Created.
     * @type {() => void}
     * @example
     * onCreated: undefined
     */
    onCreated: () => void;
}) {
    /**
     * Stores [facility Version, set Facility Version] for the current UI state or rendering flow.
     * @type {[number, import("react").Dispatch<import("react").SetStateAction<number>>]}
     * @example
     * const [facilityVersion, setFacilityVersion] = value;
     */

    const [facilityVersion, setFacilityVersion] = useState(0);

    /**
     * Stores [patients, set Patients] for the current UI state or rendering flow.
     * @type {[Patient[], import("react").Dispatch<import("react").SetStateAction<Patient[]>>]}
     * @example
     * const [patients, setPatients] = value;
     */

    const [patients, setPatients] = useState<Patient[]>([]);

    /**
     * Stores [patient Id, set Patient Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [patientId, setPatientId] = value;
     */

    const [patientId, setPatientId] = useState('');

    /**
     * Stores [date, set Date] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [date, setDate] = value;
     */

    const [date, setDate] = useState(today());

    /**
     * Stores [slots, set Slots] for the current UI state or rendering flow.
     * @type {[Slot[], import("react").Dispatch<import("react").SetStateAction<Slot[]>>]}
     * @example
     * const [slots, setSlots] = value;
     */

    const [slots, setSlots] = useState<Slot[]>([]);
    const [availabilityRevision, setAvailabilityRevision] = useState(0);
    useRealtimeInvalidation(() => setAvailabilityRevision((revision) => revision + 1));

    /**
     * Stores [slot Id, set Slot Id] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [slotId, setSlotId] = value;
     */

    const [slotId, setSlotId] = useState('');

    /**
     * Stores [patient Complaints, set Patient Complaints] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [patientComplaints, setPatientComplaints] = value;
     */

    const [patientComplaints, setPatientComplaints] = useState('');
    const [isFollowup, setIsFollowup] = useState(false);

    /**
     * Stores [notice, set Notice] for the current UI state or rendering flow.
     * @type {[string, import("react").Dispatch<import("react").SetStateAction<string>>]}
     * @example
     * const [notice, setNotice] = value;
     */

    const [notice, setNotice] = useState('');

    /**
     * Stores [notice Tone, set Notice Tone] for the current UI state or rendering flow.
     * @type {["success" | "danger", import("react").Dispatch<import("react").SetStateAction<"success" | "danger">>]}
     * @example
     * const [noticeTone, setNoticeTone] = value;
     */

    const [noticeTone, setNoticeTone] = useState<'success' | 'danger'>('success');

    /**
     * Stores [saving, set Saving] for the current UI state or rendering flow.
     * @type {[boolean, import("react").Dispatch<import("react").SetStateAction<boolean>>]}
     * @example
     * const [saving, setSaving] = value;
     */

    const [saving, setSaving] = useState(false);
    const [walkIn, setWalkIn] = useState(false);
    const [patientSource, setPatientSource] = useState('facility');
    const [registration, setRegistration] = useState(emptyRegistration);
    const [patientSearch, setPatientSearch] = useState('');
    const [availabilityStatus, setAvailabilityStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    useEffect(() => {
        /**
         * Performs the sync Facility operation.
         * @returns () => void, the result of the operation.
         * @example
         * syncFacility()
         */

        const syncFacility = () => {
            setPatients([]);
            setPatientId('');
            setPatientSearch('');
            setRegistration(emptyRegistration);
            setSlotId('');
            setSlots([]);
            setAvailabilityStatus('loading');
            setPatientComplaints('');
            setIsFollowup(false);
            setFacilityVersion((version) => version + 1);
        };
        window.addEventListener('medqueue-facility-change', syncFacility);
        return () => window.removeEventListener('medqueue-facility-change', syncFacility);
    }, []);
    useEffect(() => {
        /**
         * Stores controller for the current UI state or rendering flow.
         * @type {AbortController}
         * @example
         * const controller = value;
         */

        const controller = new AbortController();
        const timer = window.setTimeout(
            () =>
                request<{
                    /**
                     * Represents data.
                     * @type {PatientResult}
                     * @example
                     * data: undefined
                     */
                    data: PatientResult;
                }>(
                    `/admin/directory/patients?${new URLSearchParams({ facilityId: facilityId(), page: '1', pageSize: '100', search: patientSearch.trim() })}`,
                    { token: session()?.token ?? '', signal: controller.signal },
                )
                    .then((result) => {
                        if (!controller.signal.aborted) setPatients(result.data.rows);
                    })
                    .catch(() => {
                        if (!controller.signal.aborted) setPatients([]);
                    }),
            250,
        );
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [facilityVersion, patientSearch]);
    useEffect(() => {
        const controller = new AbortController();
        request<{
            /**
             * Represents data.
             * @type {Slot[]}
             * @example
             * data: undefined
             */
            data: Slot[];
        }>(`/directory/availability?slotView=individual&facilityId=${facilityId()}&from=${date}&to=${date}`, {
            token: session()?.token ?? '',
            signal: controller.signal,
        })
            .then((result) => {
                if (controller.signal.aborted) return;
                setAvailabilityStatus('ready');
                setSlots(result.data);
                setSlotId((current) => (result.data.some((slot) => slot.slotKey === current) ? current : ''));
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setSlots([]);
                setAvailabilityStatus('failed');
            });
        return () => controller.abort();
    }, [date, facilityVersion, availabilityRevision]);

    /**
     * Stores selected Slot for the current UI state or rendering flow.
     * @type {Slot | undefined}
     * @example
     * const selectedSlot = value;
     */

    const selectedSlot = slots.find((slot) => slot.slotKey === slotId);

    /**
     * Stores patient Options for the current UI state or rendering flow.
     * @type {{ value: string; label: string; description: string; }[]}
     * @example
     * const patientOptions = value;
     */

    const patientOptions = useMemo(
        () =>
            patients.map((patient) => ({
                value: String(patient.id),
                label: `${patient.firstName} ${patient.lastName}`,
                description: patient.email ?? 'Registered at the desk',
            })),
        [patients],
    );

    /**
     * Stores slot Options for the current UI state or rendering flow.
     * @type {{ value: string; label: string; description: string; }[]}
     * @example
     * const slotOptions = value;
     */

    const slotOptions = useMemo(
        () =>
            slots.map((slot) => ({
                value: slot.slotKey,
                label: `Dr. ${slot.firstName} ${slot.lastName}`,
                description: `${slot.specialization} · ${formatDisplayDate(slot.scheduledDate)} · ${formatDisplayTime(slot.timeIn)}`,
            })),
        [slots],
    );

    /**
     * Performs the submit operation.
     * @param event - import("react").FormEvent<HTMLFormElement>, used as input for event.
     * @returns (event: React.FormEvent<HTMLFormElement>) => Promise<void>, the result of the operation.
     * @example
     * submit()
     */

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (saving) return;
        const register = walkIn && patientSource !== 'facility';
        if ((!register && !patientId) || !selectedSlot) {
            setNotice('Choose A Patient And An Available Doctor Schedule.');
            setNoticeTone('danger');
            return;
        }
        if (
            register &&
            (!registration.dateOfBirth ||
                (patientSource === 'online'
                    ? !registration.email.trim()
                    : !registration.firstName.trim() || !registration.lastName.trim()))
        ) {
            setNotice('Enter the required patient details.');
            setNoticeTone('danger');
            return;
        }
        const submittedFacility = facilityId();
        try {
            setSaving(true);

            const result = await createStaffAppointment(session()?.token ?? '', {
                facilityId: Number(submittedFacility),
                walkIn,
                ...(register
                    ? {
                          walkInPatient:
                              patientSource === 'online'
                                  ? { email: registration.email, dateOfBirth: registration.dateOfBirth }
                                  : {
                                        firstName: registration.firstName,
                                        lastName: registration.lastName,
                                        dateOfBirth: registration.dateOfBirth,
                                    },
                      }
                    : { patientUserId: Number(patientId) }),
                doctorId: selectedSlot.doctorId,
                appointmentDate: date,
                appointmentTime: selectedSlot.timeIn,
                patientComplaints,
                isFollowup,
            });
            if (facilityId() !== submittedFacility) return;
            setNotice(
                walkIn
                    ? `Walk-in ${result.data.referenceCode} · ${result.data.facilityName} · ${formatDisplayDate(date)}, ${formatDisplayTime(selectedSlot.timeIn)}. Awaiting confirmation. Give the patient this reference and time.`
                    : result.message,
            );
            setRegistration(emptyRegistration);
            setNoticeTone('success');
            setPatientId('');
            setSlotId('');
            setSlots([]);
            setPatientComplaints('');
            setIsFollowup(false);
            setDate(today());
            setAvailabilityRevision((revision) => revision + 1);
            onCreated();
        } catch (error) {
            if (facilityId() !== submittedFacility) return;
            if (error instanceof ApiRequestError && [409, 422].includes(error.status)) {
                setSlotId('');
                setSlots([]);
                setAvailabilityRevision((revision) => revision + 1);
            }
            setNotice(error instanceof Error ? error.message : 'Unable To Create Appointment.');
            setNoticeTone('danger');
        } finally {
            setSaving(false);
        }
    };
    return (
        <form
            data-unsaved-changes={Boolean(
                patientId ||
                slotId ||
                patientComplaints.trim() ||
                isFollowup ||
                Object.values(registration).some((value) => value.trim()),
            )}
            noValidate
            onSubmit={(event) => void submit(event)}
            className="self-start rounded border border-slate-200 bg-white p-5 shadow-sm"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-extrabold text-slate-900">{walkIn ? 'Register Walk-in' : 'Create Appointment'}</h2>
                <button
                    type="button"
                    disabled={saving}
                    className={actionButtonClass('secondary', 'compact')}
                    onClick={() => {
                        setWalkIn(!walkIn);
                        setPatientSource('facility');
                        setRegistration(emptyRegistration);
                        setPatientSearch('');
                        setPatientId('');
                        setNotice('');
                        setSlotId('');
                        if (date !== today()) {
                            setSlots([]);
                            setAvailabilityStatus('loading');
                            setDate(today());
                        }
                    }}
                >
                    {walkIn ? 'Standard booking' : 'Register Walk-in'}
                </button>
            </div>
            <p className="mt-1 text-sm leading-6 text-slate-500">
                {walkIn
                    ? 'Choose an available time today for the patient at the desk.'
                    : 'Create a pending appointment for an existing patient at this facility.'}
            </p>
            {notice && (
                <div className="mt-4">
                    <Notice tone={noticeTone}>{notice}</Notice>
                </div>
            )}
            {walkIn && (
                <div className="mt-4">
                    <p className="mb-1 text-sm font-bold">Patient record</p>
                    <SearchableDropdown
                        ariaLabel="Patient record"
                        placeholder="Choose a patient record"
                        searchPlaceholder="Search record types"
                        options={[
                            { value: 'facility', label: 'Existing facility patient' },
                            { value: 'online', label: 'Patient with an online account' },
                            { value: 'new', label: 'New patient without an online account' },
                        ]}
                        value={patientSource}
                        onChange={(source) => {
                            setPatientSource(source);
                            setRegistration(emptyRegistration);
                            setPatientId('');
                        }}
                        disabled={saving}
                    />
                </div>
            )}
            {!walkIn || patientSource === 'facility' ? (
                <>
                    {walkIn && (
                        <label className="mt-4 block text-sm font-bold">
                            Search facility patients
                            <input
                                type="search"
                                value={patientSearch}
                                disabled={saving}
                                maxLength={100}
                                onChange={(event) => {
                                    setPatientSearch(event.target.value);
                                    setPatientId('');
                                }}
                                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                            />
                        </label>
                    )}
                    <label className="mt-4 block text-sm font-bold">
                        <FormLabelText required>Patient</FormLabelText>
                    </label>
                    <SearchableDropdown
                        options={patientOptions}
                        value={patientId}
                        onChange={setPatientId}
                        placeholder="Choose A Patient"
                        searchPlaceholder="Search Patients By Name Or Email"
                        disabled={saving || patientOptions.length === 0}
                    />
                </>
            ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {(patientSource === 'online'
                        ? ([{ key: 'email', label: 'Account email', type: 'email' }] as const)
                        : ([
                              { key: 'firstName', label: 'First name', type: 'text' },
                              { key: 'lastName', label: 'Last name', type: 'text' },
                          ] as const)
                    ).map(({ key, label, type }) => (
                        <label key={key} className="text-sm font-bold">
                            <FormLabelText required>{label}</FormLabelText>
                            <input
                                type={type}
                                required
                                value={registration[key]}
                                maxLength={255}
                                disabled={saving}
                                onChange={(event) => setRegistration({ ...registration, [key]: event.target.value })}
                                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                            />
                        </label>
                    ))}
                    <label className="text-sm font-bold">
                        <FormLabelText required>Date of birth</FormLabelText>
                        <input
                            type="date"
                            required
                            value={registration.dateOfBirth}
                            max={today()}
                            disabled={saving}
                            onChange={(event) => setRegistration({ ...registration, dateOfBirth: event.target.value })}
                            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                        />
                    </label>
                </div>
            )}
            <label className="mt-4 block text-sm font-bold">
                <FormLabelText required>Appointment Date</FormLabelText>
                <input
                    type="date"
                    max={appointmentBookingWindow().to}
                    disabled={saving || walkIn}
                    min={today()}
                    value={date}
                    onChange={(event) => {
                        setSlots([]);
                        setAvailabilityStatus('loading');
                        setSlotId('');
                        setDate(event.target.value);
                    }}
                    className="mt-1.5 w-full rounded border border-slate-300 px-3 py-2.5"
                />
            </label>
            <label className="mt-4 block text-sm font-bold">
                <FormLabelText required>Available Doctor Schedule</FormLabelText>
            </label>
            <SearchableDropdown
                options={slotOptions}
                value={slotId}
                onChange={setSlotId}
                placeholder="Choose An Available Doctor"
                searchPlaceholder="Search Doctor Or Specialization"
                disabled={saving || slotOptions.length === 0}
            />
            {walkIn && availabilityStatus === 'failed' && (
                <div className="mt-2">
                    <Notice tone="danger">Could not load available times.</Notice>
                    <button
                        type="button"
                        className={actionButtonClass('secondary', 'compact')}
                        onClick={() => setAvailabilityRevision((revision) => revision + 1)}
                    >
                        Retry availability
                    </button>
                </div>
            )}
            {walkIn && availabilityStatus === 'ready' && !slotOptions.length && (
                <p role="status" className="mt-2 text-sm text-slate-600">
                    No same-day times are currently available. Check with the facility or arrange a later visit.
                </p>
            )}
            <label className="mt-4 block text-sm font-bold">
                <FormLabelText optional>Patient Complaints</FormLabelText>
                <textarea
                    value={patientComplaints}
                    onChange={(event) => setPatientComplaints(event.target.value)}
                    disabled={saving}
                    maxLength={2000}
                    rows={3}
                    placeholder="Record the patient's stated concern, if available."
                    className="mt-1.5 w-full resize-y rounded border border-slate-300 px-3 py-2.5"
                />
            </label>
            <label className="mt-4 flex items-start gap-2 text-sm font-bold text-slate-800">
                <input
                    type="checkbox"
                    checked={isFollowup}
                    onChange={(event) => setIsFollowup(event.target.checked)}
                    disabled={saving}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                    Follow-up appointment
                    <span className="mt-0.5 block font-normal text-slate-500">
                        Mark this when the visit continues a previous course of care.
                    </span>
                </span>
            </label>
            <button
                type="submit"
                disabled={saving || (walkIn && !selectedSlot)}
                className={`mt-5 ${actionButtonClass('primary')}`}
            >
                {saving ? 'Creating…' : walkIn ? 'Book Walk-in' : 'Create Appointment'}
            </button>
        </form>
    );
}
