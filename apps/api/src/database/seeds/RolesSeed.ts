import { dbConnection } from '../database.ts';
import { roles } from '../migrations/schema.ts';
import type { RoleEntity } from '../entities.ts';
import { SeedLogger } from '../../lib/SeedLogger.ts';

/**
 * Inserts the built-in application roles when the roles table has not been seeded.
 *
 * @remarks Related database table: `roles`.
 * @returns {Promise<boolean>} `true` when roles are inserted and `false` when rows already exist.
 * @example
 * await RolesSeed();
 */
export async function RolesSeed() {
    const checkRows = await dbConnection.$count(roles);
    if (checkRows > 0) {
        SeedLogger.warning('Roles', 'records already exist; skipping.');
        return false;
    }

    const roleList: RoleEntity[] = [
        {
            code: 'root',
            name: 'Root',
            description:
                'Provides database-wide oversight and root-only administration across the MedQueue Flow network; it does not use facility context.',
        },
        {
            code: 'admin',
            name: 'admin',
            description:
                'Manages members, appointments, schedules, and operational reporting for assigned facilities; access is limited to active facility assignments.',
        },
        {
            code: 'doctor',
            name: 'Doctor',
            description:
                'Provides clinical care at assigned facilities, managing their appointment queue, consultations, and authorized patient history and outcomes.',
        },
        {
            code: 'nurse',
            name: 'Nurse',
            description:
                'Supports authorized facility operations by viewing appointment and patient workflow information within active facility assignments.',
        },
        {
            code: 'staff',
            name: 'Staff',
            description:
                'Coordinates day-to-day operations at assigned facilities, including appointment and schedule workflows, without administrator or clinical authority.',
        },
        {
            code: 'patient',
            name: 'Patient',
            description:
                'Uses self-service access to maintain a personal profile and manage only their own appointments and related health information.',
        },
    ];

    SeedLogger.warning('Roles', 'creating built-in roles.');

    for (let i = 0; i < roleList.length; i++) {
        SeedLogger.warning('Roles', `creating ${roleList[i].name}.`);
        await dbConnection.insert(roles).values({
            id: i + 1,
            ...roleList[i],
        });
        SeedLogger.success('Roles', `created ${roleList[i].name}.`);
    }
    return true;
}
