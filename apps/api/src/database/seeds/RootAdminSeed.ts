import { dbConnection } from '../database.ts';
import { person, userRoles, users } from '../migrations/schema.ts';
import type { PersonEntity, UserEntity } from '../entities.ts';
import { and, eq } from 'drizzle-orm';
import { PasswordHelper } from '@medqueue/utils';
import { SeedLogger } from '../../lib/SeedLogger.ts';

/**
 * Creates the root administrator person, user, and role assignment when absent.
 *
 * @remarks Related database tables: `person`, `users`, and `user_roles`.
 * @returns {Promise<boolean>} `true` after the seed operation finishes or is skipped.
 * @example
 * await AdminSeed();
 */
export async function RootAdminSeed(): Promise<boolean> {
    const emailAddress = 'root@medqueue.dev';
    const hasUser = await dbConnection.select().from(users).where(eq(users.emailAddress, emailAddress)).limit(1);
    const password = process.env.ROOT_SEED_PASSWORD;
    if (!hasUser.length && (!password || password.trim().length < 12)) {
        throw new Error('Set ROOT_SEED_PASSWORD to at least 12 characters to create the root account.');
    }
    const hasPerson = await dbConnection
        .select()
        .from(person)
        .where(and(eq(person.firstName, 'Administrator'), eq(person.lastName, 'Administrator')))
        .limit(1);
    let personId = 0;
    SeedLogger.warning('Administrator', 'checking root administrator records.');
    if (hasPerson.length === 0) {
        SeedLogger.warning('Administrator', 'creating person profile.');
        const p: { insertedId: number }[] = (await dbConnection
            .insert(person)
            .values({
                firstName: 'Administrator',
                lastName: 'Administrator',
                dateOfBirth: '2026-01-01',
                country: 'PH',
                createdAt: new Date(),
                updatedAt: new Date(),
            } as unknown as PersonEntity)
            .returning({ insertedId: person.id })) as unknown as { insertedId: number }[];
        if (p.length > 0) {
            personId = p[0].insertedId;
            SeedLogger.success('Administrator', 'person profile created.');
        } else {
            SeedLogger.failure('Administrator', 'person profile creation returned no record; stage skipped.');
            return true;
        }
    } else {
        SeedLogger.warning('Administrator', 'person profile already exists; keeping existing record.');
        personId = hasPerson[0].id;
    }
    if (personId > 0 && hasUser.length === 0) {
        SeedLogger.warning('Administrator', 'creating account.');
        const hashPwd = await PasswordHelper.hash(password!);
        const admin = await dbConnection
            .insert(users)
            .values({
                emailAddress,
                passwordHash: hashPwd,
                isActive: true,
                displayName: 'Administrator',
                createdAt: new Date().toISOString(),
                personId: Number(personId),
            } as unknown as UserEntity)
            .returning({ insertedId: users.id });
        if (admin.length > 0) {
            SeedLogger.success('Administrator', 'account created.');
            const userRole = await dbConnection
                .insert(userRoles)
                .values({
                    userId: admin[0].insertedId,
                    roleId: 1,
                    createdAt: new Date(),
                })
                .returning();
            if (userRole.length > 0) {
                SeedLogger.success('Administrator', 'role assignment created.');
            }
        }
    } else {
        SeedLogger.warning('Administrator', 'account already exists; keeping existing record.');
    }
    return true;
}
