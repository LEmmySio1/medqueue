import { randomUUID } from 'node:crypto';
import type { dbConnection } from '../../database/database.ts';

type Tx = Parameters<Parameters<typeof dbConnection.transaction>[0]>[0];
/** Anything that can open a transaction or savepoint: the connection itself or an open transaction. */
type SavepointExecutor = Pick<Tx, 'transaction'>;

/** Unique index created by migration 20261205150000_appointment_reference_code_unique. */
export const REFERENCE_CODE_INDEX = 'appointments_reference_code_unique';
const MAX_ATTEMPTS = 5;

/** Ten uppercase hexadecimal characters, matching the existing reference-code format. */
export function newReferenceCode(): string {
    return randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
}

/** True for a unique violation on the reference-code index, from the driver or the error Drizzle wraps around it. */
export function isReferenceCodeCollision(error: unknown): boolean {
    const candidate = error as {
        code?: unknown;
        constraint?: unknown;
        cause?: { code?: unknown; constraint?: unknown };
    };
    const code = candidate?.code ?? candidate?.cause?.code;
    const constraint = candidate?.constraint ?? candidate?.cause?.constraint;
    return code === '23505' && constraint === REFERENCE_CODE_INDEX;
}

/**
 * Runs `insert` with a fresh reference code and retries with a new code when the unique index rejects it.
 * Each attempt runs in its own savepoint, so a collision never aborts the caller's surrounding transaction.
 *
 * @example
 * const created = await insertWithReferenceCode(tx, (referenceCode, scope) =>
 *     scope.insert(appointments).values({ ...values, referenceCode }).returning());
 */
export async function insertWithReferenceCode<T>(
    executor: SavepointExecutor,
    insert: (referenceCode: string, scope: Tx) => Promise<T>,
): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await executor.transaction((scope) => insert(newReferenceCode(), scope));
        } catch (error) {
            if (!isReferenceCodeCollision(error) || attempt >= MAX_ATTEMPTS) throw error;
        }
    }
}
