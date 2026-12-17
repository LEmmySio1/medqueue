import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendRootComposedEmail } from '../../src/app/services/EmailService.ts';

const originalApiKey = process.env.RESEND_API_KEY;
const originalFrom = process.env.EMAIL_FROM;

afterEach(() => {
    vi.unstubAllGlobals();
    if (originalApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalApiKey;
    if (originalFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = originalFrom;
});

describe('root-composed email delivery', () => {
    it('reports provider rejections as unavailable instead of throwing an unhandled error', async () => {
        process.env.RESEND_API_KEY = 'test-key';
        process.env.EMAIL_FROM = 'MedQueue Flow <no-reply@example.com>';
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })));

        await expect(sendRootComposedEmail('recipient@example.com', 'Test subject', '<p>Test body</p>')).resolves.toBe(
            false,
        );
    });

    it('reports provider network failures as unavailable instead of throwing an unhandled error', async () => {
        process.env.RESEND_API_KEY = 'test-key';
        process.env.EMAIL_FROM = 'MedQueue Flow <no-reply@example.com>';
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network unavailable')));

        await expect(sendRootComposedEmail('recipient@example.com', 'Test subject', '<p>Test body</p>')).resolves.toBe(
            false,
        );
    });
});
