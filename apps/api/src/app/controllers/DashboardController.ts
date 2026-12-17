import type { Request, Response } from 'express';
import UserModel from '../models/UserModel.ts';

/**
 * Validates a dashboard bearer token and confirms that its user retains the requested role.
 *
 * @remarks Related database tables: `users`, `person`, `user_roles`, and `roles`, read through `UserModel`.
 * @param request {Request<{role: string}>} The Express request containing the dashboard role parameter and bearer token.
 * @param response {Response} The Express response used to return authorization results.
 * @returns {Promise<void>} A promise that completes after a JSON response is sent.
 * @example
 * await authorizeDashboard(request, response);
 */
export async function authorizeDashboard(request: Request, response: Response): Promise<void> {
    const requestedRole = request.params.role;
    const role = typeof requestedRole === 'string' ? requestedRole.toLowerCase() : undefined;
    const user = request.authenticatedUser;
    if (!role || !UserModel.isRole(role) || !user || user.role !== role) {
        response.status(403).json({ message: 'You cannot access this dashboard.' });
        return;
    }
    response.json({
        user: {
            email: user.email,
            first_name: user.firstName,
            last_name: user.lastName,
            role_name: user.role,
            user_id: String(user.userId),
        },
    });
}
