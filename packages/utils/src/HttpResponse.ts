import type { Response } from 'express';
import type { HttpResponse } from './types.ts';

export function MakeHttpResponse(
    response: Response,
    message: string,
    error: boolean = false,
    data: any | null,
    status: number = 200,
): Response<HttpResponse> {
    return response.status(status).json({
        message,
        status,
        error,
        data,
    } as HttpResponse);
}
