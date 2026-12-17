import type { Request, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';
import { consumeCaptcha } from '../services/CaptchaService.ts';
import { sendSupportContactEmail } from '../services/EmailService.ts';

const rateLimitWindowMs = 15 * 60 * 1000;
const rateLimitMaximum = 3;
const submissions = new Map<string, number[]>();
const globalSubmissionMaximum = 30;
const GLOBAL_KEY = '*';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_TRACKED_KEYS = 10_000;

const recentSubmissions = (key: string, now: number) =>
    (submissions.get(key) ?? []).filter((submittedAt) => submittedAt > now - rateLimitWindowMs);

/** Counts one submission against the sender's email and the global cap; records nothing when either is full. */
const withinRateLimits = (emailKey: string) => {
    const now = Date.now();
    const global = recentSubmissions(GLOBAL_KEY, now);
    const sender = recentSubmissions(emailKey, now);
    if (global.length >= globalSubmissionMaximum || sender.length >= rateLimitMaximum) return false;
    for (const key of submissions.keys()) {
        if (submissions.size <= MAX_TRACKED_KEYS) break;
        if (key !== GLOBAL_KEY) submissions.delete(key);
    }
    submissions.set(GLOBAL_KEY, [...global, now]);
    submissions.set(emailKey, [...sender, now]);
    return true;
};

/** Handles privacy-conscious public support requests without disclosing the configured support mailbox. */
export default class ContactController {
    /** Validates and forwards a public contact request to SUPPORT_EMAIL. */
    static async create(request: Request, response: Response): Promise<void> {
        const body = request.body as {
            name?: unknown;
            email?: unknown;
            subject?: unknown;
            message?: unknown;
            website?: unknown;
            captchaToken?: unknown;
            captchaAnswer?: unknown;
        };
        if (typeof body.website === 'string' && body.website.trim()) {
            MakeHttpResponse(response, 'Your message has been sent.', false, null, 202);
            return;
        }

        const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const subject = typeof body.subject === 'string' ? body.subject.trim().replace(/\s+/g, ' ') : '';
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (
            !name ||
            name.length > 100 ||
            !emailPattern.test(email) ||
            !subject ||
            subject.length > 160 ||
            !message ||
            message.length > 5000
        ) {
            MakeHttpResponse(
                response,
                'Provide your name, a valid email address, a concise subject, and a message.',
                true,
                null,
                400,
            );
            return;
        }
        if (!consumeCaptcha(body.captchaToken, body.captchaAnswer)) {
            MakeHttpResponse(response, 'Complete the human verification before sending your message.', true, null, 400);
            return;
        }
        if (!withinRateLimits(`email:${email}`)) {
            MakeHttpResponse(response, 'Please wait a few minutes before sending another message.', true, null, 429);
            return;
        }
        if (!(await sendSupportContactEmail(email, name, subject, message))) {
            MakeHttpResponse(response, 'Support email is not configured. Please try again later.', true, null, 503);
            return;
        }
        MakeHttpResponse(
            response,
            'Your message has been sent. Our support team will reply by email.',
            false,
            null,
            202,
        );
    }
}
