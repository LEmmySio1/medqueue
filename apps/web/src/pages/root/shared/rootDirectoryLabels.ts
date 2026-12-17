const rootDirectoryLabels: Record<string, string> = {
    appointments: 'appointment',
    doctors: 'doctor',
    facilities: 'Facility',
    nurses: 'nurse',
    patients: 'patient',
    staff: 'staff',
    users: 'user',
};

/** Returns the singular, human-readable label for a root directory resource. */
export const rootDirectoryLabelForKind = (kind: string) => rootDirectoryLabels[kind] ?? kind;
