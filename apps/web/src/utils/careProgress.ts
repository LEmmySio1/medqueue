/** Labels reception state without treating confirmation or vitals as proof of arrival. */
export function intakeProgress(visit: { status: string; arrivedAt?: string | null; hasRecordedVitals?: boolean }) {
    if (visit.status !== 'confirmed') return visit.status;
    if (!visit.arrivedAt) return 'Arrival not recorded';
    return visit.hasRecordedVitals ? 'Ready for doctor' : 'Awaiting intake';
}

/** Next step follows consent and booking state, not a guessed destination appointment status. */
export function referralNextStep(referral: {
    status: string;
    patient_accepted_at: string | null;
    doctor_accepted_at: string | null;
    facility_id: number;
    destination_facility_id: number;
    destination_appointment_id: string | null;
}) {
    if (referral.status === 'pending') {
        if (!referral.doctor_accepted_at && !referral.patient_accepted_at)
            return 'Waiting for receiving doctor and patient approval';
        if (!referral.doctor_accepted_at) return 'Waiting for receiving doctor approval';
        if (!referral.patient_accepted_at) return 'Waiting for patient approval';
        return 'Refresh to check the handoff result';
    }
    if (referral.status !== 'accepted') return 'No further action on this referral';
    if (referral.facility_id === referral.destination_facility_id)
        return 'Handoff complete · Original appointment retained';
    return referral.destination_appointment_id
        ? 'Destination appointment linked · Check its current status'
        : 'Patient needs to book at the receiving facility';
}
