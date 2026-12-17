import { useEffect, useState } from 'react';
import { request, session } from '../../api.ts';

export type PortalVisuals = {
    showAdminPageHeaders: boolean;
    showRootPageHeaders: boolean;
    themeSwitchingEnabled: boolean;
};

const defaults: PortalVisuals = { showAdminPageHeaders: true, showRootPageHeaders: true, themeSwitchingEnabled: true };
type PortalVisualsListener = (visuals: PortalVisuals) => void;

let activePortalVisuals = defaults;
const portalVisualsListeners = new Set<PortalVisualsListener>();

/** Publishes new deployment-wide portal visuals to every mounted portal consumer. */
export function setPortalVisuals(visuals: PortalVisuals) {
    activePortalVisuals = { ...visuals };
    portalVisualsListeners.forEach((listener) => listener(activePortalVisuals));
}

/** Subscribes a portal consumer to visual setting changes made during the active session. */
export function subscribePortalVisuals(listener: PortalVisualsListener) {
    portalVisualsListeners.add(listener);
    return () => {
        portalVisualsListeners.delete(listener);
    };
}

/** Loads deployment-wide visual controls for administrator and root portal sessions. */
export function usePortalVisuals(scope?: 'admin' | 'root') {
    const current = session();
    const currentToken = current?.token;
    const operational = current?.role === 'root' || current?.role === 'admin';
    const [visuals, setVisuals] = useState<PortalVisuals>(activePortalVisuals);

    useEffect(() => subscribePortalVisuals((next) => setVisuals(next)), []);

    useEffect(() => {
        if (!operational || !currentToken) return;
        void request<{ data: { visuals: PortalVisuals } }>('/portal/visuals', { token: currentToken })
            .then(({ data }) => setPortalVisuals(data.visuals))
            .catch(() => setPortalVisuals(defaults));
    }, [currentToken, operational]);

    useEffect(() => {
        if (!operational || !scope) return;
        const showPageHeaders = scope === 'admin' ? visuals.showAdminPageHeaders : visuals.showRootPageHeaders;
        document.documentElement.dataset.portalPageHeaders = showPageHeaders ? 'shown' : 'hidden';
        return () => {
            delete document.documentElement.dataset.portalPageHeaders;
        };
    }, [operational, scope, visuals.showAdminPageHeaders, visuals.showRootPageHeaders]);

    return { visuals, setVisuals: setPortalVisuals, operational };
}
