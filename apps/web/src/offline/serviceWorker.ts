/** Browser service-worker lifecycle helpers. @example registerServiceWorker({ onUpdateReady }) */
export type ServiceWorkerCallbacks = {
    onInstalling?: () => void;
    onUpdateReady?: (registration: ServiceWorkerRegistration) => void;
    onControllerChange?: () => void;
    onFailure?: () => void;
};

/** Registers the production worker, or the explicitly enabled development worker, without delaying application startup. */
export function registerServiceWorker(callbacks: ServiceWorkerCallbacks = {}) {
    if (
        (!import.meta.env.PROD && import.meta.env.VITE_ENABLE_SERVICE_WORKER !== 'true') ||
        !('serviceWorker' in navigator)
    )
        return;
    const register = async () => {
        try {
            const registration = await navigator.serviceWorker.register('/service-worker.js', { scope: '/' });
            const inspect = () => {
                if (registration.waiting) callbacks.onUpdateReady?.(registration);
            };
            registration.addEventListener('updatefound', () => {
                callbacks.onInstalling?.();
                registration.installing?.addEventListener('statechange', inspect);
            });
            inspect();
            navigator.serviceWorker.addEventListener('controllerchange', () => callbacks.onControllerChange?.());
        } catch {
            callbacks.onFailure?.();
        }
    };
    if (document.readyState === 'complete') {
        void register();
    } else {
        window.addEventListener('load', () => void register(), { once: true });
    }
}
/** Activates a waiting update only after the user chooses to reload. */
export function activateUpdate(registration: ServiceWorkerRegistration) {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    registration.waiting?.postMessage({ type: 'MEDQUEUE_SKIP_WAITING' });
}
/** Removes only this origin's MedQueue worker and application-shell caches. */
export async function refreshApplicationFiles() {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
        registrations
            .filter(
                (registration) =>
                    new URL(registration.scope).origin === window.location.origin &&
                    new URL(registration.scope).pathname === '/',
            )
            .map((registration) => registration.unregister()),
    );
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('medqueue-shell-')).map((name) => caches.delete(name)));
    window.location.reload();
}
