import type { Request, RequestHandler, Response } from 'express';
import { MakeHttpResponse } from '@medqueue/utils';

interface CrudResourceModel {
    findPaginated(options: { page: number; pageSize: number }): Promise<unknown>;
}

function getPage(value: unknown, fallback: number, maximum: number): number | undefined {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : undefined;
}

/** Lists paginated reference data. */
export default class CrudController {
    private readonly model: CrudResourceModel;
    private readonly resourceName: string;

    constructor(model: CrudResourceModel, resourceName: string) {
        this.model = model;
        this.resourceName = resourceName;
    }

    public readonly list: RequestHandler = async (request: Request, response: Response): Promise<void> => {
        const page = getPage(request.query.page, 1, Number.MAX_SAFE_INTEGER);
        const pageSize = getPage(request.query.pageSize, 25, 100);
        if (!page || !pageSize) {
            MakeHttpResponse(response, 'page and pageSize must be positive integers.', true, null, 400);
            return;
        }
        const result = await this.model.findPaginated({ page, pageSize });
        MakeHttpResponse(response, `${this.resourceName} retrieved.`, false, result, 200);
    };
}
