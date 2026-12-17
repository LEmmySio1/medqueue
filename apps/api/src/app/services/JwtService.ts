import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { AccessRole } from '../models/UserModel.ts';
import UserModel from '../models/UserModel.ts';

export interface AuthTokenPayload extends JwtPayload {
    sub: string;
    role: AccessRole;
    session_version: number;
    profile_completed?: boolean;
    facility_assigned?: boolean;
}

/**
 * Reads and validates the secret used to sign or verify JWTs.
 *
 * @remarks Related database table: none. This method reads process configuration only.
 * @returns {string} A JWT secret of at least 32 characters.
 * @throws {Error} When `JWT_SECRET` is missing or too short.
 * @example
 * const secret = getJwtSecret();
 */
function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
    return secret;
}

/**
 * Signs a short-lived access token for an authenticated user.
 *
 * @remarks Related database tables: none directly; the `userId` and `role` originate from `users` and `roles`.
 * @param userId {number} The authenticated user's primary key.
 * @param role {AccessRole} The user's assigned application role.
 * @param details {{ first_name: string; last_name: string; email: string }} User claims included in the token.
 * @returns {string} A signed HS256 JWT.
 * @example
 * const token = createAccessToken(userId, 'patient', { first_name: 'Ava', last_name: 'Cruz', email: 'ava@example.test' });
 */
export function createAccessToken(
    userId: number,
    role: AccessRole,
    details: {
        session_version: number;
        first_name: string;
        last_name: string;
        email: string;
        profile_completed?: boolean;
        facility_assigned?: boolean;
    },
): string {
    return jwt.sign({ role, ...details }, getJwtSecret(), {
        algorithm: 'HS256',
        audience: 'medqueue-api',
        expiresIn: (process.env.JWT_EXPIRES_IN ?? '15m') as SignOptions['expiresIn'],
        issuer: 'medqueue-api',
        subject: String(userId),
    });
}

/**
 * Verifies a JWT's signature, issuer, audience, and role claim.
 *
 * @remarks Related database table: none directly; role validation uses the application's supported role list.
 * @param token {string} The raw bearer-token value without the `Bearer` prefix.
 * @returns {AuthTokenPayload} The validated token claims.
 * @throws {JsonWebTokenError} When the token or its payload is invalid.
 * @example
 * const claims = verifyAccessToken(token);
 */
export function verifyAccessToken(token: string): AuthTokenPayload {
    const payload = jwt.verify(token, getJwtSecret(), {
        algorithms: ['HS256'],
        audience: 'medqueue-api',
        issuer: 'medqueue-api',
    });
    if (
        typeof payload === 'string' ||
        typeof payload.sub !== 'string' ||
        typeof payload.role !== 'string' ||
        !Number.isSafeInteger(payload.session_version) ||
        !UserModel.isRole(payload.role.toLowerCase())
    ) {
        throw new jwt.JsonWebTokenError('Invalid token payload.');
    }
    return payload as AuthTokenPayload;
}

/**
 * Extracts a single bearer token from an HTTP Authorization header.
 *
 * @remarks Related database table: none. This method only parses an HTTP header.
 * @param authorization {string | undefined} The incoming Authorization header value.
 * @returns {string | undefined} The token when the header has the `Bearer <token>` form.
 * @example
 * const token = getBearerToken(request.headers.authorization);
 */
export function getBearerToken(authorization?: string): string | undefined {
    const [scheme, token, ...extra] = authorization?.trim().split(/\s+/) ?? [];
    return scheme?.toLowerCase() === 'bearer' && token && extra.length === 0 ? token : undefined;
}
