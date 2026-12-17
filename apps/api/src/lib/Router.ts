import type { NextFunction, Request, RequestHandler, Response } from 'express';
import express from 'express';

export type RouteCallback = RequestHandler | ((req: Request, res: Response, next: NextFunction) => Promise<unknown>);
export type RouteMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RouterRoute = {
    method: RouteMethod;
    path: string;
    callbacks: RouteCallback[];
};

export default class Router {
    private static routes: RouterRoute[] = [];

    /**
     * Registers an application route for later attachment to an Express router.
     *
     * @remarks Related database table: none. This method only stores HTTP routing metadata.
     * @param method {RouteMethod} The supported HTTP verb: `GET`, `POST`, `PUT`, `PATCH`, or `DELETE`.
     * @param path {string} The route path relative to the API mount point.
     * @param callback {RouteCallback} The asynchronous Express route handler.
     * @returns {void} Nothing; the route is appended to the in-memory registry.
     * @example
     * Router.add('POST', '/auth/login', AuthController.login);
     */
    public static add(method: RouteMethod, path: string, ...callbacks: RouteCallback[]) {
        this.routes.push({
            path,
            method,
            callbacks,
        });
    }

    /**
     * Builds an Express router from all registered route definitions.
     *
     * @remarks Related database table: none. Registered callbacks may access tables when handling requests.
     * @returns {express.Router} An Express router with the registered routes attached.
     * @example
     * app.use('/api', Router.makeRouter());
     */
    public static makeRouter() {
        const router = express.Router();
        if (this.routes.length > 0) {
            this.routes.forEach((route: RouterRoute) => {
                if (route.method === 'GET') {
                    router.get(route.path, ...route.callbacks);
                }
                if (route.method === 'POST') {
                    router.post(route.path, ...route.callbacks);
                }
                if (route.method === 'PUT') {
                    router.put(route.path, ...route.callbacks);
                }
                if (route.method === 'PATCH') {
                    router.patch(route.path, ...route.callbacks);
                }
                if (route.method === 'DELETE') {
                    router.delete(route.path, ...route.callbacks);
                }
            });
        }
        return router;
    }

    /**
     * Returns the registered route metadata for documentation generation.
     *
     * @remarks Related database table: none. The returned metadata contains no request data or handler internals.
     * @returns {ReadonlyArray<RouterRoute>} A read-only view of the registered API route definitions.
     * @example
     * const routes = Router.getRoutes();
     */
    public static getRoutes(): ReadonlyArray<RouterRoute> {
        return this.routes;
    }
}
