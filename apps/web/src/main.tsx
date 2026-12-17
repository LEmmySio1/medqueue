import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import CookieNotice from './shared/components/CookieNotice';
import './app.css';
import { loadPortalTheme, restoreSession, startSessionRefresh } from './api.ts';
import { OfflineProvider } from './offline/OfflineProvider.tsx';

/**
 * Defines the URL basename used when the operational workspace is mounted below `/admin`.
 *
 * @example
 * const isAdminRoute = pathname.startsWith(dashboardBasePath);
 */
export const dashboardBasePath = '/admin';

/**
 * Stores is Invalid Nested Root Path for the current UI state or rendering flow.
 * @type {boolean}
 * @example
 * const isInvalidNestedRootPath = value;
 */

const isInvalidNestedRootPath =
    window.location.pathname === `${dashboardBasePath}/root` ||
    window.location.pathname.startsWith(`${dashboardBasePath}/root/`);

/**
 * Stores router Base Path for the current UI state or rendering flow.
 * @type {"/admin" | undefined}
 * @example
 * const routerBasePath = value;
 */

const routerBasePath =
    !isInvalidNestedRootPath &&
    (window.location.pathname === dashboardBasePath || window.location.pathname.startsWith(`${dashboardBasePath}/`))
        ? dashboardBasePath
        : undefined;

const render = () =>
    createRoot(document.getElementById('root')!).render(
        <StrictMode>
            <BrowserRouter basename={routerBasePath}>
                <OfflineProvider>
                    <CookieNotice />
                    <App />
                </OfflineProvider>
            </BrowserRouter>
        </StrictMode>,
    );

// Renew a remembered session before route guards decide whether protected content is available.
void restoreSession()
    .then((currentSession) => {
        if (!currentSession) return;
        startSessionRefresh(currentSession);
        return loadPortalTheme(currentSession.token).catch(() => undefined);
    })
    .finally(render);
