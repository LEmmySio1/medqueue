/** Minimal notification fields needed to choose an in-app destination. */
export type NotificationLike = {
    type: string;
    resourceType: string;
    resourceId: string;
    facilityId?: number | string | null;
};

/** Maps a notification to an in-app route, or undefined when none applies. @example notificationDestination(item, 'patient', false) */
export function notificationDestination(item: NotificationLike, role: string | undefined, facilityPortal: boolean) {
    const facility = item.facilityId ? { facilityId: String(item.facilityId) } : undefined;
    if (facilityPortal && item.resourceType === 'facility-request' && facility) {
        return `/tools/facility-requests?${new URLSearchParams({ ...facility, requestId: item.resourceId })}`;
    }
    if (item.resourceType === 'referral') {
        if (role === 'patient') return '/patient/referrals';
        if (facilityPortal && role === 'doctor' && facility) return `/referrals?${new URLSearchParams(facility)}`;
    }
    if (role === 'patient') {
        if (item.type.startsWith('file.')) return '/patient/files';
        if (['appointment.completed', 'appointment.outcome-ready'].includes(item.type)) return '/patient/outcomes';
        if (
            [
                'appointment.confirmed',
                'appointment.started',
                'appointment.delayed',
                'appointment.cancelled',
                'appointment.updated',
                'appointment.relocation-closed',
            ].includes(item.type)
        )
            return '/patient/appointments';
    }
    if (facilityPortal && facility && role !== 'patient' && role !== 'root') {
        if (item.type.startsWith('file.')) return `/tools/files?${new URLSearchParams(facility)}`;
        if (
            item.type.startsWith('appointment.') &&
            /^\d+$/.test(item.resourceId) &&
            item.type !== 'appointment.relocation'
        ) {
            return `/appointments/${item.resourceId}?${new URLSearchParams(facility)}`;
        }
    }
    if (item.type === 'appointment.relocation' && /^\d+$/.test(item.resourceId)) {
        if (role === 'patient') return `/patient/appointment-changes?appointmentId=${item.resourceId}`;
        if (facilityPortal && facility && (role === 'doctor' || role === 'staff' || role === 'admin')) {
            return `/appointment-changes?${new URLSearchParams({ ...facility, appointmentId: item.resourceId })}`;
        }
    }
}
