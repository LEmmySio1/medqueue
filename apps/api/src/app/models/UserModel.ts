import { and, eq, isNull, sql } from 'drizzle-orm';
import { dbConnection } from '../../database/database.ts';
import { person, roles, userRoles, users } from '../../database/migrations/schema.ts';
import type { PersonEntity, UserEntity, UserRoleEntity } from '../../database/entities.ts';
import { CrudModel, type PageOptions, type PaginatedResult } from './CrudModel.ts';
import type { InferSelectModel } from 'drizzle-orm';

/** A user row without credential material; the generic helpers below never return `password_hash`. */
export type SafeUserRow = Omit<InferSelectModel<typeof users>, 'passwordHash'>;

function withoutPasswordHash(row: InferSelectModel<typeof users>): SafeUserRow {
    const { passwordHash: _passwordHash, ...safe } = row;
    return safe;
}

export type AccessRole = 'root' | 'admin' | 'doctor' | 'nurse' | 'staff' | 'patient';
export const AccessRoleArr = ['root', 'admin', 'doctor', 'nurse', 'staff', 'patient'];

export interface AuthenticatedUser {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
    sessionVersion: number;
    passwordHash: string;
    profileCompleted: boolean;
    role: AccessRole;
}

const UserFields = {
    email: users.emailAddress,
    firstName: person.firstName,
    lastName: person.lastName,
    sessionVersion: users.sessionVersion,
    passwordHash: users.passwordHash,
    profileCompleted: sql<boolean>`coalesce(users.profile_completed, true)`,
    role: roles.code,
    userId: users.id,
};

export default class UserModel {
    private static readonly crud = new CrudModel(users, users.id);

    /**
     * Finds an authenticated user using a Drizzle predicate across user, person, and role tables.
     *
     * @remarks Related database tables: `users`, `person`, `user_roles`, and `roles`.
     * @param {ReturnType<typeof and>} where A Drizzle predicate defining the user and role match.
     * @returns {Promise<AuthenticatedUser | undefined>} An authenticated-user projection, or `undefined` when no match exists.
     * @example
     * const user = await UserModel.find(and(eq(users.emailAddress, 'patient@example.test')));
     */
    static async find(where: ReturnType<typeof and>): Promise<AuthenticatedUser | undefined> {
        const [user] = await dbConnection
            .select(UserFields)
            .from(users)
            .innerJoin(person, eq(users.personId, person.id))
            .innerJoin(userRoles, eq(userRoles.userId, users.id))
            .innerJoin(roles, eq(userRoles.roleId, roles.id))
            .where(and(where, isNull(userRoles.deletedAt)))
            .orderBy(users.id)
            .limit(1);

        if (!user) {
            return undefined;
        }

        return { ...user, role: user.role as AccessRole };
    }

    /**
     * Finds an active, non-deleted user by email address.
     *
     * @remarks Related database tables: `users`, `person`, `user_roles`, and `roles`.
     * @param {string} email The email address supplied for authentication.
     * @returns {Promise<AuthenticatedUser | undefined>} The authenticated user, or `undefined` when unavailable.
     * @example
     * const user = await UserModel.findByEmail(email);
     */
    static async findByEmail(email: string): Promise<AuthenticatedUser | undefined> {
        return UserModel.find(
            and(
                sql`lower(${users.emailAddress}) = ${email.toLowerCase()}`,
                eq(users.isActive, true),
                isNull(users.deletedAt),
            ),
        );
    }

    /**
     * Finds an active user only when the requested role is currently assigned.
     *
     * @remarks Related database tables: `users`, `person`, `user_roles`, and `roles`.
     * @param {number} userId The user ID carried by the authenticated JWT subject.
     * @param {AccessRole} role The role that must be assigned to the user.
     * @returns {Promise<AuthenticatedUser | undefined>} The authenticated user, or `undefined` when the role is not valid for the user.
     * @example
     * const user = await UserModel.findByIdAndRole(userId, 'doctor');
     */
    static async findByIdAndRole(userId: number, role: AccessRole): Promise<AuthenticatedUser | undefined> {
        return UserModel.find(
            and(
                eq(users.id, userId),
                eq(users.isActive, true),
                isNull(users.deletedAt),
                eq(roles.code, role),
                isNull(userRoles.deletedAt),
            ),
        );
    }

    /** Finds an active user with one currently assigned role for refresh-token reauthentication. */
    static async findActiveById(userId: number): Promise<AuthenticatedUser | undefined> {
        return UserModel.find(and(eq(users.id, userId), eq(users.isActive, true), isNull(users.deletedAt)));
    }

    /**
     * Determines whether a string is one of the supported application roles.
     *
     * @remarks Related database table: none. This method validates an in-memory role list.
     * @param {string} role The role value to validate.
     * @returns {boolean} `true` when the value is an allowed access role.
     * @example
     * const isValidRole = UserModel.isRole(role);
     */
    static isRole(role: string) {
        return AccessRoleArr.includes(role);
    }

    /**
     * Creates the linked person, user, and role-assignment records together.
     * The foreign keys are derived from the records created in this transaction.
     *
     * @remarks Related database tables: `person`, `users`, and `user_roles`.
     * @param {PersonEntity} personValues Values for the new `person` record.
     * @param {UserEntity} userValues Values for the new `users` record; `personId` is assigned by this method.
     * @param {UserRoleEntity} userRoleValues Values for the new `user_roles` record; `userId` is assigned by this method.
     * @returns {Promise<number>} The inserted `user_roles.id`.
     * @example
     * const userRoleId = await UserModel.create(personValues, userValues, { roleId, createdAt: new Date() });
     */
    static async create(
        personValues: PersonEntity,
        userValues: UserEntity,
        userRoleValues: UserRoleEntity,
    ): Promise<number> {
        return dbConnection.transaction(async (transaction) => {
            const [savedPerson] = await transaction.insert(person).values(personValues).returning({ id: person.id });
            if (!savedPerson) {
                transaction.rollback();
            }
            const [savedUser] = await transaction
                .insert(users)
                .values({ ...userValues, personId: savedPerson.id })
                .returning({ id: users.id });
            if (!savedUser) {
                transaction.rollback();
            }

            const [savedUserRole] = await transaction
                .insert(userRoles)
                .values({ ...userRoleValues, userId: savedUser.id })
                .returning({ id: userRoles.id });

            if (!savedUserRole) {
                transaction.rollback();
            }

            return savedUserRole.id;
        });
    }

    /**
     * Lists all user rows in ascending primary-key order.
     *
     * @remarks Related database table: `users`.
     * @returns {Promise<Array<InferSelectModel<typeof users>>>} All user rows.
     * @see CrudModel.findAll
     * @example
     * const users = await UserModel.findAll();
     */
    static async findAll(): Promise<SafeUserRow[]> {
        return (await this.crud.findAll()).map(withoutPasswordHash);
    }
    /**
     * Lists one bounded page of user rows.
     *
     * @remarks Related database table: `users`.
     * @param {PageOptions} options Optional pagination values with numeric `page` and `pageSize` fields.
     * @returns {Promise<PaginatedResult<InferSelectModel<typeof users>>>} User rows and pagination metadata.
     * @see CrudModel.findPaginated
     * @example
     * const page = await UserModel.findPaginated({ page: 1, pageSize: 25 });
     */
    static async findPaginated(options?: PageOptions): Promise<PaginatedResult<SafeUserRow>> {
        const page = await this.crud.findPaginated(options);
        return { ...page, data: page.data.map(withoutPasswordHash) };
    }
    /**
     * Finds a user row by its primary key.
     *
     * @remarks Related database table: `users`.
     * @param {number} id The user primary-key value.
     * @returns {Promise<InferSelectModel<typeof users> | undefined>} The matching user row, if it exists.
     * @see CrudModel.findById
     * @example
     * const user = await UserModel.findById(userId);
     */
    static async findById(id: number): Promise<SafeUserRow | undefined> {
        const row = await this.crud.findById(id);
        return row ? withoutPasswordHash(row) : undefined;
    }
    /**
     * Updates selected columns of a user row.
     *
     * @remarks Related database table: `users`.
     * @param {number} id The user primary-key value.
     * @param {Partial<UserEntity>} values The user columns to change.
     * @returns {Promise<InferSelectModel<typeof users> | undefined>} The updated row, or `undefined` when the user does not exist.
     * @see CrudModel.update
     * @example
     * const user = await UserModel.update(userId, { displayName: 'Ava Cruz' });
     */
    static async update(id: number, values: Partial<UserEntity>): Promise<SafeUserRow | undefined> {
        const row = await this.crud.update(id, values);
        return row ? withoutPasswordHash(row) : undefined;
    }
    /**
     * Physically deletes a user row by its primary key.
     *
     * @remarks Related database table: `users`.
     * @param {number} id The user primary-key value.
     * @returns {Promise<boolean>} `true` when a user row was deleted.
     * @see CrudModel.deleteById
     * @example
     * const deleted = await UserModel.deleteById(userId);
     */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
