import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    createDevelopmentContentSecurityPolicy,
    createDevelopmentEmailEditorContentSecurityPolicy,
} from './src/security/contentSecurityPolicy.ts';

const webRoot = fileURLToPath(new URL('.', import.meta.url));

async function filesIn(directory: string): Promise<string[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    return (
        await Promise.all(
            entries.map(async (entry) =>
                entry.isDirectory() ? filesIn(join(directory, entry.name)) : [join(directory, entry.name)],
            ),
        )
    ).flat();
}

async function workerSource(precache: string[]) {
    const source = await readFile(join(webRoot, 'src/offline/service-worker.js'), 'utf8');
    return source
        .replace('__CACHE_NAME__', `medqueue-shell-${revisionFor(precache)}`)
        .replace('__PRECACHE__', JSON.stringify(precache));
}

function revisionFor(paths: string[]) {
    return paths
        .join('|')
        .split('')
        .reduce((hash, character) => (Math.imul(31, hash) + character.charCodeAt(0)) | 0, 0)
        .toString(36)
        .replace('-', 'n');
}

/** Serves a development worker and emits a revisioned production worker from the same reviewed source. */
function applicationShellWorker(): Plugin {
    return {
        name: 'medqueue-application-shell-worker',
        configureServer(server) {
            server.middlewares.use('/service-worker.js', async (_request, response, next) => {
                try {
                    response.statusCode = 200;
                    response.setHeader('Content-Type', 'application/javascript; charset=utf-8');
                    response.setHeader('Cache-Control', 'no-cache');
                    response.end(await workerSource(['/', '/index.html', '/offline.html']));
                } catch (error) {
                    next(error);
                }
            });
        },
        async closeBundle() {
            const dist = join(webRoot, 'dist');
            const paths = (await filesIn(dist))
                .map((path) => `/${relative(dist, path).split(sep).join('/')}`)
                .filter((path) => path !== '/service-worker.js');
            const precache = paths.filter(
                (path) => path === '/index.html' || path === '/offline.html' || path.startsWith('/assets/'),
            );
            await writeFile(join(dist, 'service-worker.js'), await workerSource(precache));
        },
    };
}

/** Applies the sandboxed editor's narrower CSP only to its dedicated development document. */
function emailEditorCsp(policyHeader: string, policy: string): Plugin {
    return {
        name: 'medqueue-email-editor-csp',
        configureServer(server) {
            server.middlewares.use('/email-editor.html', (_request, response, next) => {
                response.setHeader(policyHeader, policy);
                next();
            });
        },
    };
}

export default defineConfig(({ mode }) => {
    const variables = loadEnv(mode, webRoot, 'VITE_');
    const port = Number(variables.VITE_PORT ?? 3713);
    const localCspHeader =
        variables.VITE_LOCAL_CSP_MODE === 'enforce' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only';
    const portalOrigin = `http://localhost:${port}`;
    // A same-origin path such as `/api` is forwarded by the development proxy below.
    const apiUrl = new URL(variables.VITE_API_URL ?? 'http://localhost:3711/api', portalOrigin).href;
    const sameOriginApiPath = variables.VITE_API_URL?.startsWith('/')
        ? variables.VITE_API_URL.replace(/\/$/, '')
        : null;
    const devApiProxyTarget = variables.VITE_DEV_API_PROXY_TARGET ?? 'http://localhost:3711';
    return {
        // Keep mode-specific browser settings next to this workspace even when Vite is invoked elsewhere.
        envDir: webRoot,
        base: '/',
        plugins: [
            react(),
            tailwindcss(),
            applicationShellWorker(),
            emailEditorCsp(localCspHeader, createDevelopmentEmailEditorContentSecurityPolicy(apiUrl, portalOrigin)),
        ],
        build: {
            rollupOptions: {
                input: {
                    main: join(webRoot, 'index.html'),
                    emailEditor: join(webRoot, 'email-editor.html'),
                },
            },
        },
        server: {
            port,
            strictPort: true,
            // Development only: lets embedded browsers that block cross-port requests reach the local API.
            proxy: sameOriginApiPath ? { [sameOriginApiPath]: { target: devApiProxyTarget } } : undefined,
            headers: {
                [localCspHeader]: createDevelopmentContentSecurityPolicy(apiUrl, portalOrigin),
            },
        },
    };
});
