/** Reads the Postgres SQLSTATE from a driver error or from the error Drizzle wraps around it. */
export function databaseErrorCode(error: unknown): string | undefined {
    const candidate = error as { code?: unknown; cause?: { code?: unknown } } | null;
    const code = candidate?.code ?? candidate?.cause?.code;
    return typeof code === 'string' ? code : undefined;
}

/** True when the error is a unique-constraint violation (SQLSTATE 23505). */
export const isUniqueViolation = (error: unknown): boolean => databaseErrorCode(error) === '23505';
