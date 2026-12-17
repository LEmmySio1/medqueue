import type { Request, Response } from 'express';
import UserModel, { type AuthenticatedUser } from '../models/UserModel.ts';
import type { HttpResponse } from '@medqueue/utils';
import { MakeHttpResponse, PasswordHelper } from '@medqueue/utils';
import { createAccessToken, getBearerToken, verifyAccessToken } from '../services/JwtService.ts';
import { dbConnection } from '../../database/database.ts';
import { users } from '../../database/migrations/schema.ts';
import { and, eq, sql } from 'drizzle-orm';
import { createCaptchaChallenge } from '../services/CaptchaService.ts';
import { logLoginEvent } from '../services/OperationalMonitoring.ts';
import { createHash, randomBytes } from 'node:crypto';
import { loginLimiter, normalizeLoginEmail, passwordChangeLimiter } from '../middleware/FailedAttemptLimiter.ts';

// A real bcrypt hash of a random value, compared when an email is unknown so response time does not reveal accounts.
let decoyPasswordHash: Promise<string> | undefined;
const decoyHash = () => (decoyPasswordHash ??= PasswordHelper.hash(randomBytes(24).toString('base64url')));
const maxPasswordLength = 256;

const refreshCookieName = 'medqueue_refresh';
const configuredRefreshLifetimeDays = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS ?? 30);
const rememberedRefreshLifetimeDays = Number.isFinite(configuredRefreshLifetimeDays)
    ? Math.min(90, Math.max(1, configuredRefreshLifetimeDays))
    : 30;

const hashRefreshToken = (token: string) => createHash('sha256').update(token).digest('hex');
const refreshCookieOptions = (remember: boolean) => ({
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    ...(remember ? { maxAge: rememberedRefreshLifetimeDays * 24 * 60 * 60 * 1000 } : {}),
});

const hasFacilityAssignment = async (user: AuthenticatedUser) => {
    if (user.role === 'root' || user.role === 'patient') return true;
    const assignment =
        user.role === 'doctor'
            ? await dbConnection.execute(
                  sql`select 1 from doctors d join doctor_facilities df on df.doctor_id = d.id where d.user_id = ${user.userId} and d.is_active = true and df.is_active = true limit 1`,
              )
            : await dbConnection.execute(
                  sql`select 1 from staff_facilities where user_id = ${user.userId} and is_active = true limit 1`,
              );
    return assignment.rows.length > 0;
};

const accessTokenFor = async (user: AuthenticatedUser) =>
    createAccessToken(user.userId, user.role, {
        session_version: user.sessionVersion,
        first_name: user.firstName,
        last_name: user.lastName,
        email: user.email,
        profile_completed: user.profileCompleted,
        facility_assigned: await hasFacilityAssignment(user),
    });

export default class AuthController {
    /** Issues an expiring challenge used by public account forms. */
    public static captcha(_req: Request, res: Response): void {
        MakeHttpResponse(res, 'Human-verification challenge loaded.', false, createCaptchaChallenge(), 200);
    }
    /** Returns the signed-in user's saved portal color theme. */
    public static async theme(req: Request, res: Response): Promise<void> {
        const [user] = await dbConnection
            .select({ theme: users.theme })
            .from(users)
            .where(eq(users.id, req.authenticatedUser!.userId))
            .limit(1);
        MakeHttpResponse(res, 'Theme loaded.', false, { theme: user?.theme === 'dark' ? 'dark' : 'light' }, 200);
    }

    /** Saves a validated portal color theme for the signed-in user only. */
    public static async saveTheme(req: Request, res: Response): Promise<void> {
        const theme = (req.body as { theme?: unknown }).theme;
        if (theme !== 'light' && theme !== 'dark') {
            MakeHttpResponse(res, 'Choose either the light or dark theme.', true, null, 400);
            return;
        }
        await dbConnection
            .update(users)
            .set({ theme, updatedAt: new Date() })
            .where(eq(users.id, req.authenticatedUser!.userId));
        MakeHttpResponse(res, 'Theme saved.', false, { theme }, 200);
    }

    public static async changePassword(req: Request, res: Response): Promise<void> {
        const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        const limiterKey = String(req.authenticatedUser!.userId);
        const retryAfter = passwordChangeLimiter.retryAfterSeconds(limiterKey);
        if (retryAfter > 0) {
            res.set('Retry-After', String(retryAfter));
            MakeHttpResponse(res, 'Too many incorrect attempts. Try again later.', true, null, 429);
            return;
        }
        if (newPassword.length < 8 || newPassword.length > maxPasswordLength) {
            MakeHttpResponse(res, 'New password must be 8 to 256 characters.', true, null, 400);
            return;
        }
        const [user] = await dbConnection
            .select({ id: users.id, passwordHash: users.passwordHash })
            .from(users)
            .where(eq(users.id, req.authenticatedUser!.userId))
            .limit(1);
        if (!user || !(await PasswordHelper.verify(currentPassword, user.passwordHash))) {
            passwordChangeLimiter.recordFailure(limiterKey);
            MakeHttpResponse(res, 'Current password is incorrect.', true, null, 400);
            return;
        }
        passwordChangeLimiter.clear(limiterKey);
        await dbConnection
            .update(users)
            .set({
                sessionVersion: sql`${users.sessionVersion} + 1`,
                passwordHash: await PasswordHelper.hash(newPassword),
                rememberToken: null,
                rememberTokenExpiresAt: null,
                rememberTokenPersistent: false,
                updatedAt: new Date(),
            })
            .where(eq(users.id, user.id));
        MakeHttpResponse(res, 'Password changed successfully.', false, null, 200);
    }
    /**
     * Authenticates a user and responds with a signed access token.
     *
     * @remarks Related database tables: `users`, `person`, `user_roles`, and `roles`, accessed through `UserModel`.
     * @param req {Request<{},{},{email?: string; password?: string}>} The Express request containing login credentials.
     * @param res {Response<HttpResponse>} The Express response used to return the authentication result.
     * @returns {Promise<Response<HttpResponse>>} The JSON authentication response.
     * @example
     * await AuthController.login(request, response);
     */
    public static async login(req: Request, res: Response): Promise<Response<HttpResponse>> {
        const body = (req.body ?? {}) as { email?: unknown; password?: unknown; remember?: unknown };
        const { remember } = body;
        if (typeof body.email !== 'string' || typeof body.password !== 'string' || !body.email || !body.password) {
            return MakeHttpResponse(res, 'Email and password are required.', true, null, 400);
        }
        const password = body.password;
        const email = normalizeLoginEmail(body.email);
        const retryAfter = loginLimiter.retryAfterSeconds(email);
        if (retryAfter > 0) {
            res.set('Retry-After', String(retryAfter));
            return MakeHttpResponse(res, 'Too many sign-in attempts. Try again later.', true, null, 429);
        }
        if (email.length > 255 || password.length > maxPasswordLength) {
            // An oversized email is never a real account; keying a counter on it would let one request store 100 KB.
            if (email.length <= 255) loginLimiter.recordFailure(email);
            return MakeHttpResponse(res, 'Invalid email or password.', true, null, 400);
        }
        const user: AuthenticatedUser | null | undefined = (await UserModel.findByEmail(email)) as
            AuthenticatedUser | null | undefined;
        if (!user || !user.userId) await PasswordHelper.verify(password, await decoyHash());
        if (user && user.userId) {
            const verify = await PasswordHelper.verify(password, user.passwordHash);
            if (verify) {
                const refreshToken = randomBytes(48).toString('base64url');
                const [updated] = await dbConnection
                    .update(users)
                    .set({
                        lastLoginAt: new Date(),
                        rememberToken: hashRefreshToken(refreshToken),
                        rememberTokenExpiresAt: new Date(
                            Date.now() + rememberedRefreshLifetimeDays * 24 * 60 * 60 * 1000,
                        ),
                        rememberTokenPersistent: remember === true,
                        updatedAt: new Date(),
                    })
                    .where(and(eq(users.id, user.userId), eq(users.sessionVersion, user.sessionVersion)))
                    .returning({ id: users.id });
                if (!updated) return MakeHttpResponse(res, 'Sign in again.', true, null, 401);
                loginLimiter.clear(email);
                res.cookie(refreshCookieName, refreshToken, refreshCookieOptions(remember === true));
                logLoginEvent(user.userId);
                return MakeHttpResponse(res, 'Login successful', false, await accessTokenFor(user), 200);
            }
        }
        loginLimiter.recordFailure(email);
        // Use one message for unknown accounts and wrong passwords so sign-in never reveals which emails exist.
        return MakeHttpResponse(res, 'Invalid email or password.', true, null, 400);
    }

    /** Revokes the matching session and clears the browser refresh cookie. */
    public static async logout(request: Request, response: Response): Promise<void> {
        const bearer = getBearerToken(request.headers.authorization);
        const refreshToken = request.cookies?.[refreshCookieName];
        let claims: ReturnType<typeof verifyAccessToken> | undefined;
        if (bearer) {
            try {
                claims = verifyAccessToken(bearer);
            } catch {
                // An expired access token can still sign out through its refresh cookie.
            }
        }
        const userId = Number(claims?.sub);
        const condition =
            claims && Number.isSafeInteger(userId) && userId > 0
                ? and(eq(users.id, userId), eq(users.sessionVersion, claims.session_version))
                : typeof refreshToken === 'string' && refreshToken
                  ? eq(users.rememberToken, hashRefreshToken(refreshToken))
                  : undefined;
        if (condition) {
            await dbConnection
                .update(users)
                .set({
                    sessionVersion: sql`${users.sessionVersion} + 1`,
                    rememberToken: null,
                    rememberTokenExpiresAt: null,
                    rememberTokenPersistent: false,
                    updatedAt: new Date(),
                })
                .where(condition);
        }
        response.clearCookie(refreshCookieName, refreshCookieOptions(false));
        MakeHttpResponse(response, 'Logout successful.', false, null, 200);
    }

    /** Rotates a valid HttpOnly refresh cookie and returns a new short-lived access token. */
    public static async refresh(req: Request, res: Response): Promise<Response<HttpResponse>> {
        const refreshToken = req.cookies?.[refreshCookieName];
        if (typeof refreshToken !== 'string' || !refreshToken) {
            res.clearCookie(refreshCookieName, refreshCookieOptions(false));
            return MakeHttpResponse(res, 'Sign in is required.', true, null, 401);
        }
        const [stored] = await dbConnection
            .select({
                id: users.id,
                expiresAt: users.rememberTokenExpiresAt,
                persistent: users.rememberTokenPersistent,
            })
            .from(users)
            .where(eq(users.rememberToken, hashRefreshToken(refreshToken)))
            .limit(1);
        if (!stored || !stored.expiresAt || stored.expiresAt <= new Date()) {
            // An unknown token is usually a second tab that lost the rotation race; clearing here would erase the
            // newer cookie the winning tab just received and sign the user out everywhere.
            if (stored) res.clearCookie(refreshCookieName, refreshCookieOptions(false));
            return MakeHttpResponse(res, 'Sign in is required.', true, null, 401);
        }
        const user = await UserModel.findActiveById(stored.id);
        if (!user) {
            await dbConnection
                .update(users)
                .set({
                    rememberToken: null,
                    rememberTokenExpiresAt: null,
                    rememberTokenPersistent: false,
                    updatedAt: new Date(),
                })
                .where(and(eq(users.id, stored.id), eq(users.rememberToken, hashRefreshToken(refreshToken))));
            res.clearCookie(refreshCookieName, refreshCookieOptions(false));
            return MakeHttpResponse(res, 'Sign in is required.', true, null, 401);
        }
        const nextRefreshToken = randomBytes(48).toString('base64url');
        const [rotated] = await dbConnection
            .update(users)
            .set({
                rememberToken: hashRefreshToken(nextRefreshToken),
                rememberTokenExpiresAt: new Date(Date.now() + rememberedRefreshLifetimeDays * 24 * 60 * 60 * 1000),
                updatedAt: new Date(),
            })
            .where(
                and(
                    eq(users.id, user.userId),
                    eq(users.sessionVersion, user.sessionVersion),
                    eq(users.rememberToken, hashRefreshToken(refreshToken)),
                ),
            )
            .returning({ id: users.id });
        if (!rotated) return MakeHttpResponse(res, 'Sign in is required.', true, null, 401);
        res.cookie(refreshCookieName, nextRefreshToken, refreshCookieOptions(stored.persistent));
        return MakeHttpResponse(res, 'Session refreshed.', false, await accessTokenFor(user), 200);
    }
}
