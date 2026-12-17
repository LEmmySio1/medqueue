import type { Request, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';
import { readPortalVisuals, writePortalVisuals, type PortalVisuals } from '../services/PortalVisuals.ts';

/** Reads and changes root-managed visual controls for operational portal shells. */
export default class PortalVisualsController {
    static async show(_request: Request, response: Response): Promise<void> {
        MakeHttpResponse(response, 'Portal visual settings retrieved.', false, await readPortalVisuals(), 200);
    }

    static async save(request: Request, response: Response): Promise<void> {
        try {
            await writePortalVisuals(request.body as PortalVisuals);
            MakeHttpResponse(response, 'Portal visual settings saved.', false, null, 200);
        } catch (error) {
            MakeHttpResponse(
                response,
                error instanceof Error ? error.message : 'Portal visual settings could not be saved.',
                true,
                null,
                400,
            );
        }
    }
}
