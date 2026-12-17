import { actionButtonClass } from '../../shared/components/actionButtonClass';
import { appointmentBookingWindow } from '@medqueue/utils/src/helpers/appointmentSlots.ts';
import { useEffect, useMemo, useState } from 'react';
import { ApiRequestError, request } from '../../api';
import SearchableDropdown from '../../shared/components/SearchableDropdown';
import { Notice } from '../../shared/components';
import Modal from '../../shared/components/Modal';
import { formatDisplayDate, formatDisplayTime } from '../../utils/dateTime';
import FacilityCombobox from '../admin/shared/FacilityCombobox.tsx';
import type { FacilityOption } from '../admin/shared/facilityLocation';

type Slot = {
    scheduleId: number;
    slotKey: string;
    durationMinutes: number;
    scheduledDate: string;
    timeIn: string;
    doctorId: number;
    firstName: string;
    lastName: string;
    specialization: string;
};

const emptySlots: Slot[] = [];

type Doctor = {
    id: number;
    firstName: string;
    lastName: string;
    specialization: string;
};

export type PatientBookingContext = {
    /** Accepted referral used to link a separately scheduled destination visit. */
    referralId?: string;
    preferredDate?: string;
    preferredTime?: string;
    followUp?: boolean;
    facilityId: string;
    doctorId: string;
    source: 'doctor' | 'facility' | 'specialization' | null;
};

export type PatientAppointmentDraft = {
    id: number;
    facilityId: number;
    doctorId: number;
    appointmentDate: string;
    appointmentTime: string | null;
    patientComplaints?: string | null;
    isFollowup: boolean | null;
};

/** Shared patient appointment request modal for Find Care and the appointment register. */
export default function PatientBookingModal({
    token,
    context,
    appointment,
    onClose,
    onBooked,
}: {
    token: string;
    context: PatientBookingContext;
    appointment?: PatientAppointmentDraft | null;
    onClose: () => void;
    onBooked: () => void | Promise<void>;
}) {
    const [facilities, setFacilities] = useState<FacilityOption[]>([]);
    const [facility, setFacility] = useState(appointment ? String(appointment.facilityId) : context.facilityId);
    const [selectedDoctorId, setSelectedDoctorId] = useState(
        appointment ? String(appointment.doctorId) : context.doctorId,
    );
    const [schedule, setSchedule] = useState('');
    const [bookingDate, setBookingDate] = useState(
        appointment?.appointmentDate ?? context.preferredDate ?? appointmentBookingWindow().from,
    );
    const [availabilityRevision, setAvailabilityRevision] = useState(0);
    const [availabilityResult, setAvailabilityResult] = useState<{
        query: string;
        slots: Slot[];
        nextDate?: string | null;
        failed?: boolean;
    } | null>(null);
    const query = `${facility}:${selectedDoctorId}:${bookingDate}`;
    const currentAvailability = availabilityResult?.query === query ? availabilityResult : null;
    const slots = currentAvailability?.slots ?? emptySlots;
    const nextDate = currentAvailability?.nextDate;
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [notice, setNotice] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setFacility(appointment ? String(appointment.facilityId) : context.facilityId);
        setSelectedDoctorId(appointment ? String(appointment.doctorId) : context.doctorId);
        setSchedule('');
        setBookingDate(appointment?.appointmentDate ?? context.preferredDate ?? appointmentBookingWindow().from);
    }, [appointment, context]);

    useEffect(() => {
        const controller = new AbortController();
        request<{ data: FacilityOption[] }>('/directory/facilities', { token, signal: controller.signal })
            .then((result) => {
                if (controller.signal.aborted) return;
                setFacilities(result.data);
                if (context.followUp && !result.data.some(({ id }) => String(id) === context.facilityId)) {
                    setFacility((id) => (id === context.facilityId ? '' : id));
                    setSelectedDoctorId((id) => (id === context.doctorId ? '' : id));
                    setSchedule('');
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) setFacilities([]);
            });
        return () => controller.abort();
    }, [token, context.followUp, context.facilityId, context.doctorId]);

    useEffect(() => {
        if (!facility) {
            setAvailabilityResult(null);
            setSchedule('');
            return;
        }
        const controller = new AbortController();
        const availability = (to: string) =>
            request<{ data: Slot[] }>(
                `/directory/availability?slotView=individual&facilityId=${facility}&from=${bookingDate}&to=${to}${selectedDoctorId ? '&doctorId=' + selectedDoctorId : ''}${appointment && Number(facility) === appointment.facilityId ? '&excludeAppointmentId=' + appointment.id : ''}`,
                { token, signal: controller.signal },
            );
        availability(bookingDate)
            .then(async (result) => {
                if (controller.signal.aborted) return;
                const original =
                    context.preferredDate === bookingDate && context.preferredTime
                        ? result.data.find(
                              (slot) =>
                                  String(slot.doctorId) === selectedDoctorId &&
                                  slot.timeIn.slice(0, 5) === context.preferredTime?.slice(0, 5),
                          )
                        : undefined;
                setSchedule((current) =>
                    result.data.some((slot) => slot.slotKey === current) ? current : (original?.slotKey ?? ''),
                );
                if (context.preferredDate === bookingDate && context.preferredTime && !original)
                    setNotice('The original time is unavailable. Choose another available date or time.');
                if (result.data.length || !selectedDoctorId) {
                    setAvailabilityResult({ query, slots: result.data });
                    return;
                }
                const end = appointmentBookingWindow().to;
                const later = bookingDate < end ? (await availability(end)).data : [];
                if (controller.signal.aborted) return;
                const nextDate = later.find((slot) => slot.scheduledDate > bookingDate)?.scheduledDate ?? null;
                setAvailabilityResult({ query, slots: emptySlots, nextDate });
            })
            .catch(() => {
                if (!controller.signal.aborted) setAvailabilityResult({ query, slots: emptySlots, failed: true });
            });
        return () => controller.abort();
    }, [
        facility,
        token,
        selectedDoctorId,
        bookingDate,
        appointment,
        query,
        availabilityRevision,
        context.preferredDate,
        context.preferredTime,
    ]);

    useEffect(() => {
        if (!facility) {
            setDoctors([]);
            return;
        }
        let cancelled = false;
        setDoctors([]);
        request<{ data: Doctor[] }>(`/directory/facilities/${facility}/doctors`, { token })
            .then((result) => {
                if (cancelled) return;
                setDoctors(result.data);
                if (
                    context.followUp &&
                    facility === context.facilityId &&
                    !result.data.some(({ id }) => String(id) === context.doctorId)
                ) {
                    setSelectedDoctorId((id) => (id === context.doctorId ? '' : id));
                }
            })
            .catch(() => {
                if (!cancelled) setDoctors([]);
            });
        return () => {
            cancelled = true;
        };
    }, [facility, token, context.followUp, context.facilityId, context.doctorId]);

    useEffect(() => {
        if (!facility) return;
        const refresh = () => {
            if (document.visibilityState === 'visible') setAvailabilityRevision((revision) => revision + 1);
        };
        const timer = window.setInterval(refresh, 30_000);
        window.addEventListener('focus', refresh);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', refresh);
        };
    }, [facility]);

    const availableSlots = useMemo(
        () => slots.filter((slot) => !selectedDoctorId || String(slot.doctorId) === selectedDoctorId),
        [selectedDoctorId, slots],
    );
    const doctorOptions = useMemo(
        () =>
            doctors.map((doctor) => ({
                value: String(doctor.id),
                label: `Dr. ${doctor.firstName} ${doctor.lastName}`,
                description: doctor.specialization,
                searchText: `${doctor.firstName} ${doctor.lastName} ${doctor.specialization}`,
            })),
        [doctors],
    );

    useEffect(() => {
        if (!appointment || !selectedDoctorId || schedule) return;
        const matchingSlot = slots.find(
            (slot) =>
                slot.doctorId === appointment.doctorId &&
                slot.scheduledDate === appointment.appointmentDate &&
                slot.timeIn.slice(0, 5) === appointment.appointmentTime?.slice(0, 5),
        );
        if (matchingSlot) setSchedule(matchingSlot.slotKey);
    }, [appointment, schedule, selectedDoctorId, slots]);

    const create = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!facility) {
            setNotice('Choose a facility to continue.');
            return;
        }
        if (!selectedDoctorId) {
            setNotice('Choose a doctor to continue.');
            return;
        }
        const selectedSlot = availableSlots.find((slot) => slot.slotKey === schedule);
        if (!selectedSlot) {
            setNotice('Choose an available appointment time to continue.');
            return;
        }
        const data = Object.fromEntries(new FormData(event.currentTarget));
        setNotice('');
        setSubmitting(true);
        try {
            await request(appointment ? `/appointments/mine/${appointment.id}` : '/appointments/mine', {
                method: appointment ? 'PUT' : 'POST',
                token,
                body: {
                    ...data,
                    ...(context.referralId ? { referralId: context.referralId } : {}),
                    facilityId: Number(facility),
                    doctorId: selectedSlot.doctorId,
                    appointmentDate: selectedSlot.scheduledDate,
                    appointmentTime: selectedSlot.timeIn,
                    isFollowup: data.isFollowup === 'on',
                },
            });
            await onBooked();
        } catch (cause) {
            if (cause instanceof ApiRequestError && [409, 422].includes(cause.status)) {
                setSchedule('');
                setAvailabilityResult(null);
                setAvailabilityRevision((revision) => revision + 1);
                setNotice(cause.message + ' Available times are being refreshed.');
            } else {
                setNotice(cause instanceof Error ? cause.message : 'Unable to create appointment.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            title={appointment ? 'Edit appointment' : 'Book an appointment'}
            size="large"
            onClose={onClose}
            isSubmitting={submitting}
            footerActions={
                <button type="submit" form="patient-booking-form" disabled={submitting} className={actionButtonClass()}>
                    {submitting
                        ? appointment
                            ? 'Saving changes…'
                            : 'Requesting appointment…'
                        : appointment
                          ? 'Save changes'
                          : 'Request appointment'}
                </button>
            }
        >
            <section>
                <p className="font-mono text-[10px] uppercase tracking-[.16em] text-teal-700">
                    {appointment ? 'Pending request' : 'New request'}
                </p>
                <p className="mt-1 text-pretty text-sm text-slate-600">
                    {appointment
                        ? 'Update your preferred facility, clinician, visit time, or care details before the request is confirmed.'
                        : 'Choose a facility, an available clinician, and your preferred visit time.'}
                </p>
                {context.source === 'facility' && facility && (
                    <p
                        role="status"
                        className="mt-4 rounded border border-teal-100 bg-mint/60 px-3 py-2 text-sm text-teal-900"
                    >
                        Choose a doctor and an available appointment time for the selected facility.
                    </p>
                )}
                {(context.source === 'doctor' || context.source === 'specialization') && selectedDoctorId && (
                    <p
                        role="status"
                        className="mt-4 rounded border border-teal-100 bg-mint/60 px-3 py-2 text-sm text-teal-900"
                    >
                        {context.referralId
                            ? 'Your accepted referral destination and doctor are applied. Choose an appointment time.'
                            : 'Choose an available appointment time for the selected doctor and facility.'}
                    </p>
                )}
                {notice && (
                    <div className="mt-4">
                        <Notice tone="danger">{notice}</Notice>
                    </div>
                )}
                <form id="patient-booking-form" noValidate onSubmit={create} className="mt-5 grid gap-4">
                    <label className="text-sm font-bold">
                        Facility
                        {context.referralId ? (
                            <input
                                readOnly
                                value={facilities.find((f) => String(f.id) === facility)?.name ?? 'Receiving facility'}
                                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                            />
                        ) : (
                            <FacilityCombobox
                                facilities={facilities}
                                value={facility}
                                onChange={(value) => {
                                    setAvailabilityResult(null);
                                    setFacility(value);
                                    setSelectedDoctorId('');
                                    setSchedule('');
                                }}
                            />
                        )}
                    </label>
                    <label className="text-sm font-bold">
                        Doctor
                        <SearchableDropdown
                            options={doctorOptions}
                            value={selectedDoctorId}
                            onChange={(value) => {
                                setAvailabilityResult(null);
                                setSelectedDoctorId(value);
                                setSchedule('');
                            }}
                            placeholder="Choose a doctor"
                            searchPlaceholder="Search by doctor or specialization"
                            emptyMessage={facility ? 'No doctors found.' : 'Choose a facility first.'}
                            disabled={!facility || !!context.referralId}
                        />
                    </label>
                    <label className="grid gap-1 text-sm font-bold">
                        Appointment date
                        <input
                            type="date"
                            required
                            min={appointmentBookingWindow().from}
                            max={appointmentBookingWindow().to}
                            value={bookingDate}
                            onChange={(event) => {
                                setNotice('');
                                setBookingDate(event.target.value);
                                setSchedule('');
                                setAvailabilityResult(null);
                            }}
                            className="min-h-11 min-w-0 w-full rounded border border-slate-200 px-3 text-sm"
                        />
                    </label>
                    <label className="text-sm font-bold">
                        Available appointment times
                        <SearchableDropdown
                            options={availableSlots.map((slot) => ({
                                value: slot.slotKey,
                                label: `${formatDisplayDate(slot.scheduledDate)} · ${formatDisplayTime(slot.timeIn)}`,
                                description: `Dr. ${slot.firstName} ${slot.lastName} · ${slot.specialization} · ${slot.durationMinutes} planned minutes`,
                                searchText: `${slot.firstName} ${slot.lastName} ${slot.specialization} ${slot.scheduledDate}`,
                            }))}
                            value={schedule}
                            onChange={setSchedule}
                            placeholder="Choose an available schedule"
                            searchPlaceholder="Search appointment times"
                            emptyMessage={
                                facility
                                    ? selectedDoctorId
                                        ? 'No appointment times to show.'
                                        : 'Choose a doctor first.'
                                    : 'Choose a facility first.'
                            }
                            disabled={!facility || !selectedDoctorId}
                        />
                    </label>
                    {currentAvailability?.failed && facility && selectedDoctorId && (
                        <div role="status" className="text-sm">
                            Could not check availability.{' '}
                            <button
                                type="button"
                                className="underline"
                                onClick={() => setAvailabilityRevision((value) => value + 1)}
                            >
                                Retry
                            </button>
                        </div>
                    )}
                    {nextDate !== undefined && (
                        <div role="status" className="text-sm">
                            {nextDate ? (
                                <button
                                    type="button"
                                    className="underline"
                                    onClick={() => {
                                        setNotice('');
                                        setSchedule('');
                                        setBookingDate(nextDate ?? bookingDate);
                                    }}
                                >
                                    Next available date · {formatDisplayDate(nextDate)}
                                </button>
                            ) : (
                                'No later openings within the booking window.'
                            )}
                        </div>
                    )}
                    <label className="text-sm font-bold">
                        Patient Complaints <span className="font-normal text-slate-500">(Optional)</span>
                        <textarea
                            name="patientComplaints"
                            maxLength={2000}
                            rows={3}
                            placeholder="Briefly describe your concern or symptoms."
                            defaultValue={appointment?.patientComplaints ?? ''}
                            className="mt-1.5 w-full resize-y rounded border border-slate-300 px-3 py-2.5"
                        />
                    </label>
                    <label className="flex items-start gap-2 text-sm font-bold text-slate-800">
                        <input
                            name="isFollowup"
                            type="checkbox"
                            className="mt-0.5 size-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                            defaultChecked={appointment?.isFollowup ?? context.followUp ?? false}
                        />
                        <span>
                            Follow-up appointment
                            <span className="mt-0.5 block font-normal text-slate-500">
                                Select this if this visit follows earlier care for the same concern.
                            </span>
                        </span>
                    </label>
                </form>
            </section>
        </Modal>
    );
}
