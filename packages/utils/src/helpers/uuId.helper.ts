import { Buffer } from 'buffer';
import { randomUUID } from 'node:crypto';
import { uuidv7 } from 'uuidv7';

const binaryValue = (): Uint8Array<ArrayBuffer> | Buffer<ArrayBuffer> => {
    return Buffer.from(randomUUID(), 'utf8');
};

const stringValue = (): string => {
    return randomUUID().toString();
};

const toString = (uuid: Uint8Array<ArrayBuffer> | Buffer<ArrayBuffer>): string => {
    return Buffer.from(uuid).toString('utf8');
};

const fromString = (uuid: string): Uint8Array<ArrayBuffer> | Buffer<ArrayBuffer> => {
    return Buffer.from(uuid, 'utf8');
};

const random = {
    binary: binaryValue,
    string: stringValue,
    v7: () => uuidv7(),
};

export const UuIdHelper = {
    random,
    toString,
    fromString,
};
