import type { RelocationProposal } from '../api';

/** Describes the next approval for a pending patient proposal. @example patientProposalAction(proposal) */
export function patientProposalAction(
    proposal: Pick<RelocationProposal, 'status' | 'patient_accepted_at' | 'doctor_accepted_at' | 'hasPendingReferral'>,
) {
    if (proposal.status !== 'pending') return null;
    if (proposal.hasPendingReferral) return 'Resolve the pending referral first';
    if (!proposal.patient_accepted_at) return 'Your response is needed';
    if (!proposal.doctor_accepted_at) return 'Waiting for doctor';
    return null;
}

/** Returns whether a patient can respond to an active time proposal. @example patientCanRespondToProposal(proposal) */
export function patientCanRespondToProposal(proposal: RelocationProposal) {
    return proposal.isPatient && patientProposalAction(proposal) === 'Your response is needed';
}
