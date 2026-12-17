import { expect, test, vi } from 'vitest';
import ErrorHandler from '../../src/app/middleware/ErrorHandler.ts';

test.each([
    ['entity.parse.failed', 400, 'Malformed request body.'],
    ['entity.too.large', 413, 'Request body is too large.'],
] as const)('maps %s to a fixed response', (type, status, message) => {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    Reflect.apply(ErrorHandler, undefined, [Object.assign(new Error('private body'), { type }), {}, response, vi.fn()]);
    expect(response.status).toHaveBeenCalledWith(status);
    expect(response.json).toHaveBeenCalledWith({ message, status, error: true, data: null });
});
