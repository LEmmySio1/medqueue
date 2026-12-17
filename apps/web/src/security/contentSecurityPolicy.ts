/**
 * Reviewed source directives for the production portal Content Security Policy.
 *
 * @example
 * const header = createProductionContentSecurityPolicy(
 *     'https://api.medqueue.example',
 *     'https://reports.medqueue.example/csp',
 * );
 */
export const productionContentSecurityPolicyDirectives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' https://static.cloudflareinsights.com",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' blob: data:",
    "connect-src 'self' __CSP_API_ORIGIN__",
    'report-uri __CSP_REPORT_URI__',
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-src 'self'",
    'upgrade-insecure-requests',
] as const;

/**
 * Creates the enforced production header value using one approved API origin.
 *
 * @param apiOrigin The HTTPS origin derived from the deployed `VITE_API_URL`.
 * @param reportUri The approved HTTPS endpoint for privacy-safe CSP violation reports.
 * @returns The production Content Security Policy header value.
 * @example
 * createProductionContentSecurityPolicy('https://api.medqueue.example', 'https://reports.medqueue.example/csp');
 */
export function createProductionContentSecurityPolicy(apiOrigin: string, reportUri: string): string {
    const normalizedOrigin = new URL(apiOrigin).origin;
    const reportUrl = new URL(reportUri);

    if (normalizedOrigin !== apiOrigin || !apiOrigin.startsWith('https://')) {
        throw new Error('The production CSP API origin must be one exact HTTPS origin without a path.');
    }

    if (reportUrl.protocol !== 'https:' || reportUrl.username || reportUrl.password || reportUrl.hash) {
        throw new Error('The CSP report endpoint must be an HTTPS URL without credentials or a fragment.');
    }

    return productionContentSecurityPolicyDirectives
        .map((directive) => directive.replace('__CSP_API_ORIGIN__', apiOrigin).replace('__CSP_REPORT_URI__', reportUri))
        .join('; ');
}

/** Creates the strict local policy used by Vite to surface production-like violations during development. */
export function createDevelopmentContentSecurityPolicy(apiUrl: string, portalOrigin: string): string {
    const apiOrigin = new URL(apiUrl).origin;
    const portal = new URL(portalOrigin);
    const websocketOrigin = `${portal.protocol === 'https:' ? 'wss:' : 'ws:'}//${portal.host}`;
    return [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "script-src 'self'",
        "style-src 'self' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        `img-src 'self' blob: data: ${apiOrigin}`,
        `connect-src 'self' ${apiOrigin} ${websocketOrigin}`,
        "worker-src 'self'",
        "manifest-src 'self'",
        "frame-src 'self'",
    ].join('; ');
}

/** Creates the narrow CSP used only by the isolated email-editor document. */
export function createEmailEditorContentSecurityPolicy(apiOrigin: string, reportUri: string): string {
    const policy = createProductionContentSecurityPolicy(apiOrigin, reportUri);
    return policy
        .replace("frame-ancestors 'none'", "frame-ancestors 'self'")
        .replace(
            "style-src 'self' https://fonts.googleapis.com",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        );
}

/** Creates the local equivalent of the email-editor policy, including Vite's HMR websocket. */
export function createDevelopmentEmailEditorContentSecurityPolicy(apiUrl: string, portalOrigin: string): string {
    return createDevelopmentContentSecurityPolicy(apiUrl, portalOrigin)
        .replace("frame-ancestors 'none'", "frame-ancestors 'self'")
        .replace(
            "style-src 'self' https://fonts.googleapis.com",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        );
}
