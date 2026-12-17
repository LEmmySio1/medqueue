export type ObjectType =
    | Record<string, { [key: string]: ObjectType | object | boolean | string | number | Array<unknown> }>
    | { [key: string]: ObjectType | object | boolean | string | number | Array<unknown> };

export type HttpResponse = {
    status: number;
    message: string;
    data: {} | any | number;
    error: boolean;
};
