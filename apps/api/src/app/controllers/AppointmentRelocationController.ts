import { appointmentBookingWindow } from '@medqueue/utils';
import type { Request, Response } from 'express';
import { z } from 'zod';
import Model from '../models/AppointmentRelocationModel.ts';
import { ScheduleError } from '../models/DoctorSchedulePresetModel.ts';
import { scheduleDate } from '../services/DoctorSchedulePlan.ts';
const creation = z.object({
    appointmentId: z.coerce.number().int().positive(),
    date: z.string().refine((v) => !!scheduleDate(v) && v <= appointmentBookingWindow().to),
    time: z
        .string()
        .regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/)
        .transform((value) => value.slice(0, 5)),
    reason: z.enum(['overtime', 'cancellation', 'referral', 'other']),
    note: z.string().trim().max(500).default(''),
});
async function handle(res: Response, fn: () => Promise<unknown>, status = 200) {
    try {
        res.setHeader('Cache-Control', 'no-store');
        res.status(status).json({ data: await fn() });
    } catch (error) {
        if (error instanceof ScheduleError) {
            res.status(error.status).json({ message: error.message });
            return;
        }
        throw error;
    }
}
/** Appointment change endpoints enforce patient ownership, doctor identity and active facility assignments. */
export default class AppointmentRelocationController {
    static async options(req: Request, res: Response) {
        const f = z.coerce.number().int().positive().optional().safeParse(req.query.facilityId);
        if (!f.success) {
            res.status(400).json({ message: 'Choose a facility.' });
            return;
        }
        const appointment = z.coerce.number().int().positive().optional().safeParse(req.query.appointmentId);
        if (!appointment.success) {
            res.status(400).json({ message: 'Choose a valid appointment.' });
            return;
        }
        await handle(res, () => Model.options(req.authenticatedUser!, f.data, appointment.data));
    }
    static async list(req: Request, res: Response) {
        const f = z.coerce.number().int().positive().optional().safeParse(req.query.facilityId);
        if (!f.success) {
            res.status(400).json({ message: 'Choose a facility.' });
            return;
        }
        await handle(res, () => Model.list(req.authenticatedUser!, f.data));
    }
    static async create(req: Request, res: Response) {
        const body = creation.safeParse(req.body);
        if (!body.success) {
            res.status(400).json({
                message: 'Choose a visit, available time and reason; keep the note within 500 characters.',
            });
            return;
        }
        await handle(res, () => Model.create(req.authenticatedUser!, body.data), 201);
    }
    static async respond(req: Request, res: Response) {
        const id = z.uuid().safeParse(req.params.id),
            body = z.object({ action: z.enum(['accept', 'decline', 'cancel']) }).safeParse(req.body);
        if (!id.success || !body.success) {
            res.status(400).json({ message: 'Choose a valid proposal and decision.' });
            return;
        }
        await handle(res, () => Model.respond(req.authenticatedUser!, id.data, body.data.action));
    }
}
