import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { assert, test } from 'vitest';
import {
    createProductionContentSecurityPolicy,
    createDevelopmentContentSecurityPolicy,
    createDevelopmentEmailEditorContentSecurityPolicy,
    createEmailEditorContentSecurityPolicy,
    productionContentSecurityPolicyDirectives,
} from '../../src/security/contentSecurityPolicy.ts';

const nginxTemplate = fileURLToPath(new URL('../../deploy/nginx/default.conf.template', import.meta.url));

test('production CSP is restrictive and uses one exact API origin', () => {
    const policy = createProductionContentSecurityPolicy(
        'https://api.medqueue.example',
        'https://reports.medqueue.example/csp',
    );

    assert.include(policy, "connect-src 'self' https://api.medqueue.example");
    assert.include(policy, "script-src 'self' https://static.cloudflareinsights.com");
    assert.include(policy, 'report-uri https://reports.medqueue.example/csp');
    assert.include(policy, "object-src 'none'");
    assert.include(policy, "base-uri 'self'");
    assert.include(policy, "frame-ancestors 'none'");
    assert.include(policy, "form-action 'self'");
    assert.notInclude(policy, "'unsafe-inline'");
    assert.notInclude(policy, "'unsafe-eval'");
    assert.isFalse(policy.split('; ').some((directive) => directive.split(' ').includes('https:')));
    assert.isFalse(policy.split('; ').some((directive) => directive.split(' ').includes('*')));
});

test('local CSP allows the configured API and Vite websocket but reports inline styles', () => {
    const policy = createDevelopmentContentSecurityPolicy('http://localhost:3711/api', 'http://localhost:3710');

    assert.include(policy, "connect-src 'self' http://localhost:3711 ws://localhost:3710");
    assert.include(policy, "style-src 'self' https://fonts.googleapis.com");
    assert.notInclude(policy, "'unsafe-inline'");
});

test('email editor CSP isolates its inline-style exception to the same-origin frame', () => {
    const policy = createEmailEditorContentSecurityPolicy(
        'https://api.medqueue.example',
        'https://reports.medqueue.example/csp',
    );
    const localPolicy = createDevelopmentEmailEditorContentSecurityPolicy(
        'http://localhost:3711/api',
        'http://localhost:3710',
    );

    assert.include(policy, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com");
    assert.include(policy, "frame-ancestors 'self'");
    assert.include(localPolicy, "connect-src 'self' http://localhost:3711 ws://localhost:3710");
});

test('production CSP rejects non-origin API configuration', () => {
    assert.throws(() =>
        createProductionContentSecurityPolicy('http://api.medqueue.example', 'https://reports.example/csp'),
    );
    assert.throws(() =>
        createProductionContentSecurityPolicy('https://api.medqueue.example/api', 'https://reports.example/csp'),
    );
    assert.throws(() =>
        createProductionContentSecurityPolicy('https://api.medqueue.example', 'http://reports.example/csp'),
    );
});

test('Nginx serves the reviewed policy for routes and offline fallback responses', async () => {
    const template = await readFile(nginxTemplate, 'utf8');

    assert.include(template, 'add_header ${CSP_HEADER_NAME}');
    assert.include(template, '${CSP_API_ORIGIN}');
    assert.include(template, 'try_files $uri $uri/ /index.html');
    for (const directive of productionContentSecurityPolicyDirectives) {
        assert.include(
            template,
            directive
                .replace('__CSP_API_ORIGIN__', '${CSP_API_ORIGIN}')
                .replace('__CSP_REPORT_URI__', '${CSP_REPORT_URI}')
                .replace('upgrade-insecure-requests', '${CSP_UPGRADE_INSECURE_REQUESTS}'),
        );
    }
});
