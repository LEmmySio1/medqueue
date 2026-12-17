import type { Request, RequestHandler, Response } from 'express';
import { MakeHttpResponse, PasswordHelper } from '@medqueue/utils';
import type { PersonEntity, UserEntity, UserRoleEntity } from '../../database/entities.ts';
import { isUniqueViolation } from '../../lib/DatabaseErrors.ts';
import UserModel from '../models/UserModel.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Handles administrative user provisioning through UserModel's person/user/role transaction.
 */
export default class UserController {
    public static readonly create: RequestHandler = async (request: Request, response: Response): Promise<void> => {
        const body = request.body as unknown;
        if (!isRecord(body) || !isRecord(body.person) || !isRecord(body.user) || !isRecord(body.userRole)) {
            MakeHttpResponse(response, 'person, user, and userRole objects are required.', true, null, 400);
            return;
        }

        const person = { ...body.person };
        const user = { ...body.user };
        const userRole = { ...body.userRole };
        if (
            'id' in person ||
            'id' in user ||
            'personId' in user ||
            'passwordHash' in user ||
            'id' in userRole ||
            'userId' in userRole
        ) {
            MakeHttpResponse(response, 'Linked record IDs are assigned by the server.', true, null, 400);
            return;
        }

        const password = user.password;
        const emailAddress = user.emailAddress;
        const displayName = user.displayName;
        const roleId = userRole.roleId;
        if (
            typeof password !== 'string' ||
            password.length < 12 ||
            typeof emailAddress !== 'string' ||
            !/^\S+@\S+\.\S+$/.test(emailAddress) ||
            typeof displayName !== 'string' ||
            !displayName.trim() ||
            typeof roleId !== 'number' ||
            !Number.isSafeInteger(roleId) ||
            roleId < 1
        ) {
            MakeHttpResponse(
                response,
                'Provide a valid email, display name, 12-character password, and roleId.',
                true,
                null,
                400,
            );
            return;
        }

        user.emailAddress = emailAddress.trim().toLowerCase();
        delete user.password;
        delete user.createdAt;
        delete user.updatedAt;

        let userRoleId;
        try {
            userRoleId = await UserModel.create(
                person as PersonEntity,
                {
                    ...user,
                    passwordHash: await PasswordHelper.hash(password),
                    isActive: true,
                    createdAt: new Date(),
                } as UserEntity,
                userRole as UserRoleEntity,
            );
        } catch (error) {
            if (!isUniqueViolation(error)) throw error;
            MakeHttpResponse(response, 'That email address is already in use.', true, null, 409);
            return;
        }
        MakeHttpResponse(response, 'User created.', false, { userRoleId }, 201);
    };
}
