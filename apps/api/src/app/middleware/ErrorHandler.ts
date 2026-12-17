import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';

/**
 * Converts uncaught Express errors into the API's standard error response.
 *
 * @remarks Related database table: none. Errors may originate from any persistence operation.
 * @param error {Error} The error passed by Express.
 * @param req {Request} The request that produced the error.
 * @param res {Response} The response used to send the standardized error payload.
 * @param next {NextFunction} The Express continuation callback; it is unused because this handler completes the response.
 * @returns {Response} The JSON error response.
 * @example
 * app.use(ErrorHandler);
 */
const ErrorHandler: ErrorRequestHandler = (error: Error, req: Request, res: Response, next: NextFunction) => {
    if ('type' in error) {
        if (error.type === 'entity.parse.failed')
            return MakeHttpResponse(res, 'Malformed request body.', true, null, 400);
        if (error.type === 'entity.too.large')
            return MakeHttpResponse(res, 'Request body is too large.', true, null, 413);
    }
    const databaseCode =
        (error as { code?: string; cause?: { code?: string } }).code ??
        (error as { cause?: { code?: string } }).cause?.code;
    if (databaseCode === '23514')
        return MakeHttpResponse(res, 'One of the submitted values is outside the allowed range.', true, null, 400);
    if (error.message === 'Requested resource not found') {
        return MakeHttpResponse(res, error.message, true, null, 404);
    }

    // Database errors can retain query parameters containing patient information.
    console.error(`Unhandled API error (${error.name}) for ${req.method} ${req.path}.`);
    if (error.name === 'ClinicalDecryptionError') {
        // A key mismatch is an operator problem, not a transient fault; say so without exposing data.
        return MakeHttpResponse(
            res,
            'This record’s clinical details cannot be read with the configured encryption key. Ask an administrator to check the key configuration.',
            true,
            null,
            500,
        );
    }
    return MakeHttpResponse(res, 'An unexpected server error occurred.', true, null, 500);
};

export default ErrorHandler;
