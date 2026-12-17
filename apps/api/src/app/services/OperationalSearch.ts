import type { AccessRole } from '../models/UserModel.ts';

export const operationalSearchCategories = {
    doctor: ['appointment', 'patient', 'staff', 'nurse'],
    nurse: ['appointment', 'patient', 'doctor', 'specialization'],
    staff: ['appointment', 'patient', 'doctor', 'specialization', 'nurse'],
    admin: ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff'],
    root: ['appointment', 'patient', 'doctor', 'specialization', 'nurse', 'staff'],
    patient: [],
} as const satisfies Record<AccessRole, readonly string[]>;

export type OperationalSearchCategory = (typeof operationalSearchCategories)['root'][number];

/** Rejects unsupported categories before facility-scoped operational queries run. */
export function canSearchCategory(role: AccessRole, category: string): boolean {
    return (operationalSearchCategories[role] as readonly string[]).includes(category);
}
