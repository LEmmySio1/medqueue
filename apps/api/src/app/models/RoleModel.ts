import { and } from 'drizzle-orm';
import type { RoleEntity } from '../../database/entities.ts';
import { dbConnection } from '../../database/database.ts';
import { roles } from '../../database/migrations/schema.ts';
import { CrudModel } from './CrudModel.ts';

export default class RoleModel {
    private static readonly crud = new CrudModel(roles, roles.id);

    /**
     * Finds one role matching a Drizzle predicate.
     *
     * @remarks Related database table: `roles`.
     * @param where {ReturnType<typeof and>} A Drizzle `and` predicate, such as `eq(roles.code, 'doctor')`.
     * @returns A promise resolving to the role, or `undefined` when no role matches.
     * @example
     * const role = await RoleModel.find(eq(roles.code, 'doctor'));
     */
    static async find(where: ReturnType<typeof and>): Promise<RoleEntity | undefined> {
        const [role] = await dbConnection.select().from(roles).where(where).limit(1);
        if (!role) {
            return undefined;
        }
        return role as RoleEntity;
    }

    /**
     * Lists roles, optionally filtered by a Drizzle predicate.
     *
     * @remarks Related database table: `roles`.
     * @param where {ReturnType<typeof and> | null} An optional filter predicate. Omit it to list all roles.
     * @returns A promise resolving to the matching roles.
     * @example
     * const roles = await RoleModel.findAll();
     */
    static async findAll(where: ReturnType<typeof and> | null = null): Promise<RoleEntity[]> {
        let allRoles: RoleEntity[] = [];
        const query = dbConnection.select().from(roles);
        if (where) {
            allRoles = await query.where(where);
        }
        return allRoles as RoleEntity[];
    }

    /** Lists `roles` rows by page. @remarks Related database table: `roles`. @param options {PageOptions} Pagination values. @returns Rows and metadata. @see CrudModel.findPaginated @example `await RoleModel.findPaginated({ page: 1 })` */
    static readonly findPaginated = this.crud.findPaginated.bind(this.crud);
    /** Finds a `roles` row. @remarks Related database table: `roles`. @param id {number} Role ID. @returns The matching row. @see CrudModel.findById @example `await RoleModel.findById(roleId)` */
    static readonly findById = this.crud.findById.bind(this.crud);
    /** Inserts a `roles` row. @remarks Related database table: `roles`. @param values {RoleEntity} Role values. @returns The inserted row. @see CrudModel.create @example `await RoleModel.create({ code: 'doctor', name: 'Doctor' })` */
    static readonly create = this.crud.create.bind(this.crud);
    /** Updates a `roles` row. @remarks Related database table: `roles`. @param id {number} Role ID. @param values {Partial<RoleEntity>} Changes to persist. @returns The updated row. @see CrudModel.update @example `await RoleModel.update(roleId, { name: 'Doctor' })` */
    static readonly update = this.crud.update.bind(this.crud);
    /** Deletes a `roles` row. @remarks Related database table: `roles`. @param id {number} Role ID. @returns Whether the row was deleted. @see CrudModel.deleteById @example `await RoleModel.deleteById(roleId)` */
    static readonly deleteById = this.crud.deleteById.bind(this.crud);
}
