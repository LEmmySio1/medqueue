import type { Request, Response } from 'express';
import { z } from 'zod';
import Model, { FacilityRequestError } from '../models/FacilityRequestModel.ts';
import { scheduleDate } from '../services/DoctorSchedulePlan.ts';

const facility = z.coerce.number().int().positive();
const category = z.enum(['leave', 'off_day', 'schedule_conflict', 'update', 'other']);
const requestStatus = z.enum(['open', 'in_review', 'resolved', 'declined']);
const date = z.string().refine((value) => !!scheduleDate(value) && value >= '0001-01-01');
export const facilityRequestInput = z
    .object({
        facilityId: facility,
        category,
        subject: z.string().trim().min(1).max(120),
        message: z.string().trim().min(1).max(2000),
        startsOn: date.optional(),
        endsOn: date.optional(),
    })
    .strict()
    .refine(
        (value) =>
            (!value.startsOn && !value.endsOn) ||
            (!!value.startsOn && !!value.endsOn && value.endsOn >= value.startsOn),
    );
const replyInput = z
    .object({
        facilityId: facility,
        message: z.string().trim().min(1).max(2000),
        status: requestStatus.optional(),
    })
    .strict();
async function handle(res: Response, work: () => Promise<unknown>, status = 200) {
    res.setHeader('Cache-Control', 'no-store');
    try {
        res.status(status).json({ data: await work() });
    } catch (error) {
        if (error instanceof FacilityRequestError) {
            res.status(error.status).json({ message: error.message });
            return;
        }
        throw error;
    }
}
/** Validates facility request boundaries before sender/admin authorization. */
export default class FacilityRequestController {
    static async list(req: Request, res: Response) {
        const query = z
            .object({
                facilityId: facility,
                page: z.coerce.number().int().min(1).max(10000).default(1),
                category: category.optional(),
                status: z.union([requestStatus, z.literal('active')]).optional(),
            })
            .safeParse(req.query);
        if (!query.success) {
            res.status(400).json({ message: 'Choose a facility and valid request filters.' });
            return;
        }
        const { facilityId, page, ...filters } = query.data;
        await handle(res, () => Model.list(req.authenticatedUser!, facilityId, page, filters));
    }
    static async detail(req: Request, res: Response) {
        const f = facility.safeParse(req.query.facilityId),
            id = z.uuid().safeParse(req.params.id);
        if (!f.success || !id.success) {
            res.status(400).json({ message: 'Choose a valid facility request.' });
            return;
        }
        await handle(res, () => Model.detail(req.authenticatedUser!, f.data, id.data));
    }
    static async create(req: Request, res: Response) {
        const input = facilityRequestInput.safeParse(req.body);
        if (!input.success) {
            res.status(400).json({
                message:
                    'Enter a category, subject (up to 120 characters), message (up to 2,000 characters), and a valid optional date range.',
            });
            return;
        }
        await handle(res, () => Model.create(req.authenticatedUser!, input.data), 201);
    }
    static async reply(req: Request, res: Response) {
        const input = replyInput.safeParse(req.body),
            id = z.uuid().safeParse(req.params.id);
        if (!input.success || !id.success) {
            res.status(400).json({ message: 'Enter a reply of up to 2,000 characters and a valid request status.' });
            return;
        }
        await handle(
            res,
            () =>
                Model.reply(
                    req.authenticatedUser!,
                    input.data.facilityId,
                    id.data,
                    input.data.message,
                    input.data.status,
                ),
            201,
        );
    }
}
