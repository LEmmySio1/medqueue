export const demoRoleCodes = ['admin', 'doctor', 'nurse', 'staff', 'patient'] as const;
export type DemoRoleCode = (typeof demoRoleCodes)[number];

export const demoRoleCounts: Readonly<Record<DemoRoleCode, number>> = {
    admin: 5,
    doctor: 20,
    nurse: 40,
    staff: 5,
    patient: 100,
};
const demoEmailDomain = 'medueue.dev';

const toEmailName = (value: string): string =>
    value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') || 'clinician';

/** Creates a role-prefixed, name-based, and unique email address for a local demo account. */
export const createDemoUserEmailAddress = (
    roleCode: DemoRoleCode,
    firstName: string,
    lastName: string,
    sequence: number,
): string => `${roleCode}.${toEmailName(`${firstName}.${lastName}`)}.${sequence}@${demoEmailDomain}`;

/** Builds the fixed, role-complete local demo-user plan. */
export const createDemoUserPlan = (): { userCount: number; roles: DemoRoleCode[] } => {
    const roles = demoRoleCodes.flatMap((roleCode) => Array.from({ length: demoRoleCounts[roleCode] }, () => roleCode));
    return { userCount: roles.length, roles };
};
