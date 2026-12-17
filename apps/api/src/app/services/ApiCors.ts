import cors from 'cors';
/** Creates the credentialed CORS middleware for API routes. */
export function apiCors(origins = process.env.CORS_ORIGIN ?? 'http://localhost:3710') {
    return cors({ origin: origins.split(',').map((origin) => origin.trim()), credentials: true });
}
