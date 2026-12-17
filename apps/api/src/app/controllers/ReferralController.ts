import type { Request, Response } from 'express';
import { z } from 'zod';
import ReferralModel, { ReferralError } from '../models/ReferralModel.ts';

const positiveId = z.coerce.number().int().positive().max(2147483647);
const creation = z.object({
    facilityId: positiveId,
    appointmentId: positiveId,
    receiverDoctorId: positiveId,
    destinationFacilityId: positiveId.optional(),
    medications: z.string().trim().max(5000).default(''),
    symptoms: z.string().trim().min(1).max(5000),
    historySummary: z.string().trim().max(5000).default(''),
    includePreviousVitals: z.boolean().default(false),
    fileIds: z
        .array(z.uuid())
        .max(10)
        .refine((ids) => new Set(ids).size === ids.length)
        .default([]),
});

async function handle(response: Response, work: () => Promise<unknown>, status = 200) {
    try {
        response.setHeader('Cache-Control', 'no-store');
        response.status(status).json({ data: await work() });
    } catch (error) {
        if (error instanceof ReferralError) {
            response.status(error.status).json({ message: error.message });
            return;
        }
        throw error;
    }
}

/** Same-facility referral endpoints; model queries enforce participant and assignment authorization. */
export default class ReferralController {
    static async options(req: Request, res: Response) {
        const parsed = positiveId.safeParse(req.query.facilityId);
        if (!parsed.success) {
            res.status(400).json({ message: 'Choose a facility.' });
            return;
        }
        const target = positiveId.optional().safeParse(req.query.destinationFacilityId);
        if (!target.success) {
            res.status(400).json({ message: 'Choose a valid receiving facility.' });
            return;
        }
        const search = req.query.search ?? '';
        if (typeof search !== 'string' || search.length > 200) {
            res.status(400).json({ message: 'Enter up to 200 search characters.' });
            return;
        }
        await handle(res, () =>
            ReferralModel.options(req.authenticatedUser!, parsed.data, target.data ?? parsed.data, search.trim()),
        );
    }
    static async list(req: Request, res: Response) {
        const facility = positiveId.safeParse(req.query.facilityId);
        if (req.authenticatedUser!.role === 'doctor' && !facility.success) {
            res.status(400).json({ message: 'Choose a facility.' });
            return;
        }
        const appointment = positiveId.optional().safeParse(req.query.appointmentId);
        const page = positiveId.safeParse(req.query.page ?? 1);
        if (!appointment.success || !page.success || page.data > 1000000) {
            res.status(400).json({ message: 'Choose a valid appointment.' });
            return;
        }
        await handle(res, () =>
            ReferralModel.list(
                req.authenticatedUser!,
                facility.success ? facility.data : undefined,
                appointment.data,
                page.data,
            ),
        );
    }
    static async detail(req: Request, res: Response) {
        const id = z.uuid().safeParse(req.params.id);
        if (!id.success) {
            res.status(404).json({ message: 'Referral was not found.' });
            return;
        }
        await handle(res, () => ReferralModel.detail(req.authenticatedUser!, id.data));
    }
    static async create(req: Request, res: Response) {
        const parsed = creation.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({
                message:
                    'Choose a visit and receiving doctor, add symptoms, and keep text fields within 5,000 characters and documents within 10 files.',
            });
            return;
        }
        await handle(res, () => ReferralModel.create(req.authenticatedUser!, parsed.data.facilityId, parsed.data), 201);
    }
    static async respond(req: Request, res: Response) {
        const id = z.uuid().safeParse(req.params.id);
        const action = z.enum(['accept', 'decline', 'cancel']).safeParse(req.body?.action);
        if (!id.success || !action.success) {
            res.status(400).json({ message: 'Choose a valid referral decision.' });
            return;
        }
        await handle(res, () => ReferralModel.respond(req.authenticatedUser!, id.data, action.data));
    }
}
