import type { NextFunction, Request, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';

const bodyMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Guarantees that `request.body` is a plain object on write requests.
 *
 * @remarks Express 5 leaves `request.body` undefined when no JSON body was sent, so a handler that reads
 * `request.body.facilityId` would throw a TypeError and answer 500. With this guard a missing body becomes `{}`, which
 * handlers already reject with their own 400 validation message, and a JSON array or scalar is refused with 400.
 * Register it once, after `express.json()` and before the routes (`app.use('/api', requireObjectBody)`).
 */
export function requireObjectBody(request: Request, response: Response, next: NextFunction): void {
    if (!bodyMethods.has(request.method)) {
        next();
        return;
    }
    const body: unknown = request.body;
    if (body === undefined || body === null) {
        request.body = {};
    } else if (typeof body !== 'object' || Array.isArray(body)) {
        MakeHttpResponse(response, 'Send a JSON object as the request body.', true, null, 400);
        return;
    }
    next();
}
