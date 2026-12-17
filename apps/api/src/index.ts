import { clinicalCipher } from './app/services/ClinicalEncryption.ts';
import 'dotenv/config';
import { apiCors } from './app/services/ApiCors.ts';
import type { Request, Response } from 'express';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import Router from './lib/Router.ts';
import { UrlHelper } from '@medqueue/utils';
import { requireObjectBody } from './app/middleware/RequestBody.ts';
import ResourceRoutes from './routes/ResourceRoutes.ts';
import ErrorHandler from './app/middleware/ErrorHandler.ts';
import { createOpenApiDocument } from './openapi.ts';
import { cleanupExpiredOperationalData, startRealtimeListener } from './app/services/RealtimeEventService.ts';
import { startRetentionCleanup } from './app/services/RetentionCleanup.ts';
import { logOperationalEvent } from './app/services/OperationalMonitoring.ts';

clinicalCipher(); // Refuse to serve requests without a valid persistent encryption key.
// Presence check only: the captcha needs a signing secret, so fail at startup instead of with a 500 on GET /auth/captcha.
if (!process.env.CAPTCHA_SECRET?.trim() && !process.env.JWT_SECRET?.trim())
    throw new Error('CAPTCHA_SECRET or JWT_SECRET must be configured.');
const app = express();

app.disable('x-powered-by');
app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(helmet());

/**
 * Rejects any request that is not directed at the API namespace.
 *
 * @remarks Related database table: none. This boundary prevents the API server from serving non-API pages or content.
 * @param req {Request} The incoming request.
 * @param res {Response} The response used to send an empty not-found result.
 * @param next {express.NextFunction} The callback that continues API request handling.
 * @returns {void} Nothing; a non-API request ends immediately.
 * @example
 * app.use(apiNamespaceOnly);
 */
app.use((req: Request, res: Response, next: express.NextFunction) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
        next();
        return;
    }

    res.status(404).end();
});

app.use('/api', apiCors());
app.use(cookieParser());
app.use(express.json({ limit: '100kb', type: 'application/json' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use('/api', requireObjectBody);

/**
 * Returns the minimal public liveness response used by the web portal.
 *
 * @remarks Related database table: none. This endpoint deliberately does not query persistence or expose service details.
 * @param _req {Request} The incoming health-check request.
 * @param res {Response} The response used to send the liveness result.
 * @returns {void} Nothing; a JSON response is sent.
 * @example
 * app.get('/api/health', healthHandler);
 */
app.get('/api/health', (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store').status(200).json({ status: 'ok' });
});

ResourceRoutes();

app.use('/api', (req, res, next) => {
    res.on('finish', () => {
        if (req.authenticatedUser) {
            const body = req.body as { facilityId?: unknown } | undefined;
            const facilityId = Number(body?.facilityId ?? req.query.facilityId);
            logOperationalEvent({
                actorUserId: req.authenticatedUser.userId,
                facilityId: Number.isSafeInteger(facilityId) && facilityId > 0 ? facilityId : undefined,
                method: req.method,
                path: req.path,
                statusCode: res.statusCode,
                body,
                params: req.params,
                query: req.query,
            });
        }
    });
    next();
});

const port = Number(process.env.PORT ?? 3711);
const swaggerPort = Number(process.env.SWAGGER_PORT ?? 3001);
const swaggerEnabled = process.env.SWAGGER_ENABLED === 'true' || process.env.NODE_ENV !== 'production';
const apiProtocol = process.env.HTTP_PROTOCOL ?? 'http';
const apiDomain = process.env.DOMAIN_NAME ?? 'localhost';
const openApiDocument = createOpenApiDocument(`${apiProtocol}://${apiDomain}:${port}`);

const swaggerApp = express();
swaggerApp.disable('x-powered-by');
swaggerApp.use(helmet());
swaggerApp.get('/api-docs/openapi.json', (_req: Request, res: Response) => res.json(openApiDocument));
swaggerApp.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
        customSiteTitle: 'MedQueue Flow API Reference',
    }),
);

app.use('/api', Router.makeRouter());
/**
 * Converts unmatched API paths into an Express error.
 *
 * @remarks Related database table: none. This middleware only handles routing failures.
 * @param req {express.Request} The unmatched request.
 * @param res {express.Response} The response, unused because error middleware sends it.
 * @param next {express.NextFunction} The callback used to forward the not-found error.
 * @returns {void} Nothing; the error is passed to the error handler.
 * @example
 * app.use(notFoundHandler);
 */
app.use((req, res, next) => {
    return next(new Error('Requested resource not found'));
});
app.use(ErrorHandler);

let apiServer: ReturnType<typeof app.listen> | undefined;
let swaggerServer: ReturnType<typeof swaggerApp.listen> | undefined;
let stopRealtimeListener: (() => Promise<void>) | undefined;
const stopRetentionCleanup = startRetentionCleanup(cleanupExpiredOperationalData);

apiServer = app.listen(port, () => {
    console.log(`API Server is running on ${UrlHelper.make()}`);
});
if (process.env.REALTIME_ENABLED !== 'false') {
    void startRealtimeListener()
        .then((stop) => {
            stopRealtimeListener = stop;
        })
        .catch(() => console.error('Realtime listener unavailable; requests remain available.'));
}
if (swaggerEnabled) {
    swaggerServer = swaggerApp.listen(swaggerPort, () =>
        console.log(`Swagger UI is available at http://localhost:${swaggerPort}/api-docs`),
    );
}

/**
 * Gracefully closes the HTTP server after a termination signal.
 *
 * @remarks Related database table: none. This function only manages the HTTP server lifecycle.
 * @param signal {string} The operating-system signal that initiated shutdown.
 * @returns {void} Nothing; the process exits when the server closes.
 * @example
 * shutdown('SIGTERM');
 */
const shutdown = (signal: string): void => {
    console.log(`Received ${signal}; closing API and Swagger servers.`);
    let pendingServers = 0;
    let hasError = false;
    const closeServer = (server: ReturnType<typeof app.listen> | undefined): void => {
        if (!server) return;
        pendingServers += 1;
        server.close((error) => {
            hasError ||= Boolean(error);
            pendingServers -= 1;
            if (pendingServers === 0) process.exit(hasError ? 1 : 0);
        });
    };

    stopRetentionCleanup();
    void stopRealtimeListener?.().catch(() => undefined);
    closeServer(apiServer);
    closeServer(swaggerServer);
    if (pendingServers === 0) process.exit(0);
};
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
