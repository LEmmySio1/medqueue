import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AccessRole, AuthenticatedUser } from '../models/UserModel.ts';
import UserModel from '../models/UserModel.ts';
import { getBearerToken, verifyAccessToken } from '../services/JwtService.ts';

declare global {
    namespace Express {
        interface Request {
            authenticatedUser?: AuthenticatedUser;
        }
    }
}

/**
 * Validates an access token and confirms that the token subject is still an active user with the claimed role.
 *
 * @remarks This is deliberately a database-backed check: a correctly signed token must not retain access after a
 * user is disabled, deleted, or loses the assigned role.
 */
export const requireAuthenticatedUser: RequestHandler = async (
    request: Request,
    response: Response,
    next: NextFunction,
): Promise<void> => {
    const token = getBearerToken(request.headers.authorization);
    if (!token) {
        response.status(401).json({ message: 'Authentication is required.' });
        return;
    }

    let claims: ReturnType<typeof verifyAccessToken>;
    try {
        claims = verifyAccessToken(token);
    } catch {
        response.status(401).json({ message: 'Authentication is required.' });
        return;
    }

    const userId = Number(claims.sub);
    if (!Number.isSafeInteger(userId) || userId < 1) {
        response.status(401).json({ message: 'Authentication is required.' });
        return;
    }

    const user = await UserModel.findByIdAndRole(userId, claims.role);
    if (!user || user.sessionVersion !== claims.session_version) {
        response.status(401).json({ message: 'Authentication is required.' });
        return;
    }

    request.authenticatedUser = user;
    next();
};

/**
 * Restricts a route to authenticated users with at least one of the specified roles.
 *
 * @param allowedRoles Application roles permitted to execute the route.
 * @returns Express middleware that rejects unauthenticated or unauthorized requests.
 */
export function requireRoles(...allowedRoles: AccessRole[]): RequestHandler {
    return async (request: Request, response: Response, next: NextFunction): Promise<void> => {
        await requireAuthenticatedUser(request, response, () => {
            if (!request.authenticatedUser || !allowedRoles.includes(request.authenticatedUser.role)) {
                response.status(403).json({ message: 'You do not have permission to perform this action.' });
                return;
            }
            next();
        });
    };
}
