const TEMPLATE_STYLE_PROPERTIES = new Set([
    'color',
    'background-color',
    'text-align',
    'font-family',
    'font-size',
    'font-weight',
    'font-style',
    'line-height',
    'text-decoration',
    'padding',
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'margin',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'border',
    'border-top',
    'border-right',
    'border-bottom',
    'border-left',
    'border-collapse',
    'border-radius',
    'width',
    'max-width',
    'height',
    'vertical-align',
]);
/** Template style values: plain tokens only (no url(), expression(), quotes, backslashes, or semicolons). */
const TEMPLATE_STYLE_VALUE = /^[#\w\s.,%()+-]{1,120}$/;

function safeStyle(value: string, mode: SanitizeMode): string {
    if (mode === 'template') {
        const kept: string[] = [];
        for (const declaration of value.split(';')) {
            const separator = declaration.indexOf(':');
            if (separator < 1) continue;
            const name = declaration.slice(0, separator).trim().toLowerCase();
            const style = declaration.slice(separator + 1).trim();
            if (
                TEMPLATE_STYLE_PROPERTIES.has(name) &&
                TEMPLATE_STYLE_VALUE.test(style) &&
                !/url\(|expression|import|javascript|var\(|\/\*/i.test(style)
            )
                kept.push(`${name}: ${style}`);
        }
        return kept.join('; ');
    }
    const property = (name: string, pattern: RegExp) =>
        value.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*(${pattern.source})\\s*(?=;|$)`, 'i'))?.[1];
    const styles = [
        ['color', property('color', /#[0-9a-f]{3,8}/i)],
        ['background-color', property('background-color', /#[0-9a-f]{3,8}/i)],
        ['text-align', property('text-align', /left|center|right|justify/i)],
        ['font-family', property('font-family', /Arial|Georgia|Helvetica|Times New Roman/i)],
        ['font-size', property('font-size', /12px|14px|16px|18px|20px|24px/i)],
    ].filter(([, style]) => style) as Array<[string, string]>;
    return styles.map(([name, style]) => `${name}: ${style}`).join('; ');
}

/** Images may only come from this application's own announcement uploads (never a third-party origin). */
const ANNOUNCEMENT_IMAGE = /^\/api\/announcement-assets\/[a-f0-9-]{36}\.(?:jpe?g|png|webp|gif)$/i;
const TEMPLATE_ASSET_PATH = /^\/api\/template-assets\/[A-Za-z0-9-]{1,64}$/;

/** Origins this deployment serves template assets from; no other host is ever accepted. */
function ownOrigins(): string[] {
    return [process.env.PUBLIC_APP_URL, process.env.PUBLIC_API_URL].flatMap((value) => {
        try {
            return value ? [new URL(value).origin] : [];
        } catch {
            return [];
        }
    });
}

/** Template images: announcement uploads, or this deployment's own template assets (relative or on its own origin). */
function isSafeTemplateImageSource(source: string): boolean {
    if (ANNOUNCEMENT_IMAGE.test(source) || TEMPLATE_ASSET_PATH.test(source)) return true;
    try {
        const url = new URL(source);
        return (
            !url.search &&
            !url.hash &&
            !url.username &&
            ownOrigins().includes(url.origin) &&
            TEMPLATE_ASSET_PATH.test(url.pathname)
        );
    } catch {
        return false;
    }
}

const isSafeImageSource = (source: string, mode: SanitizeMode) =>
    mode === 'template' ? isSafeTemplateImageSource(source) : ANNOUNCEMENT_IMAGE.test(source);

/** Template links may also point at the server-supplied portal URL variables, which render as http(s) URLs. */
const PORTAL_LINK_TOKEN = /^\{\{\s*portal\.[A-Za-z]+Url\s*\}\}(?:[/?#][^\s"'<>{}]*)?$/;

export type SanitizeMode = 'announcement' | 'template';

const ALLOWED_TAGS = new Set([
    'p',
    'br',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'strike',
    'code',
    'mark',
    'ul',
    'ol',
    'li',
    'a',
    'img',
    'h1',
    'h2',
    'h3',
    'blockquote',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'colgroup',
    'col',
]);
const TEMPLATE_EXTRA_TAGS = [
    'div',
    'span',
    'main',
    'header',
    'footer',
    'section',
    'h4',
    'h5',
    'h6',
    'hr',
    'small',
    'sup',
    'sub',
    'caption',
];
const VOID_TAGS = new Set(['br', 'img', 'col', 'hr']);
const DROP_WITH_CONTENT =
    /<(script|style|iframe|frame|frameset|object|embed|form|svg|math|template|noscript|textarea|select|title|head|applet)\b[\s\S]*?<\/\1\s*>/gi;
const TAG_PATTERN = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>/g;
const ATTRIBUTE_PATTERN = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const escapeText = (value: string) =>
    value
        .replace(/&(?!#?\w+;)/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
const escapeAttribute = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };

/** Decodes the entities an attacker could use to disguise a scheme, so checks run on what a browser would see. */
const decodeEntities = (value: string) =>
    value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
        if (body[0] === '#') {
            const code = body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
            return Number.isSafeInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
        }
        return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
    });

/** Links need a safe scheme in the decoded value once control characters and zero-width characters are removed. */
const isSafeLink = (decoded: string) =>
    !/[\s"'<>]/.test(decoded.trim()) &&
    /^(?:https?:|mailto:|tel:)/i.test(decoded.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200d\ufeff]/g, ''));

const spanValue = (value: string) => /^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= 100;

function allowedAttributes(tag: string, attributes: string, mode: SanitizeMode): string {
    const output: string[] = [];
    for (const match of attributes.matchAll(ATTRIBUTE_PATTERN)) {
        const name = match[1].toLowerCase();
        const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
        if (name === 'style') {
            const style = safeStyle(value, mode);
            if (style) output.push(`style="${style}"`);
        } else if (
            tag === 'a' &&
            name === 'href' &&
            (isSafeLink(value) || (mode === 'template' && PORTAL_LINK_TOKEN.test(value.trim())))
        ) {
            output.push(`href="${escapeAttribute(value)}"`);
        } else if (tag === 'a' && name === 'title') {
            output.push(`title="${escapeAttribute(value)}"`);
        } else if (tag === 'img' && name === 'src' && isSafeImageSource(value, mode)) {
            output.push(`src="${escapeAttribute(value)}"`);
        } else if (tag === 'img' && name === 'alt') {
            output.push(`alt="${escapeAttribute(value)}"`);
        } else if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan') && spanValue(value)) {
            output.push(`${name}="${value}"`);
        } else if (mode === 'template' && tag === 'table' && name === 'role' && value === 'presentation') {
            output.push('role="presentation"');
        } else if (tag === 'col' && name === 'span' && spanValue(value)) {
            output.push(`span="${value}"`);
        }
    }
    if (tag === 'a') output.push('rel="noopener noreferrer nofollow"');
    if (tag === 'img') {
        if (!output.some((entry) => entry.startsWith('src='))) return '';
        output.push('loading="lazy"');
    }
    return output.length ? ` ${output.join(' ')}` : '';
}

/**
 * Rebuilds announcement markup from an allowlist: only known tags and attributes are re-emitted, and all other
 * text is escaped, so no input spelling (slashes, entities, tabs, case) can introduce executable content.
 */
export function sanitizeHtml(value: unknown, mode: SanitizeMode): string | undefined {
    if (typeof value !== 'string' || value.length > (mode === 'template' ? 100_000 : 20_000)) return undefined;
    const source = value
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<![a-z][^>]*>/gi, '')
        .replace(DROP_WITH_CONTENT, '');
    let output = '';
    let cursor = 0;
    for (const match of source.matchAll(TAG_PATTERN)) {
        output += escapeText(source.slice(cursor, match.index));
        cursor = match.index + match[0].length;
        const closing = match[1] === '/';
        const tag = match[2].toLowerCase();
        if (!ALLOWED_TAGS.has(tag) && !(mode === 'template' && TEMPLATE_EXTRA_TAGS.includes(tag))) continue;
        if (closing) {
            if (!VOID_TAGS.has(tag)) output += `</${tag}>`;
            continue;
        }
        const attributes = allowedAttributes(tag, match[3], mode);
        if (tag === 'img' && !attributes) continue;
        output += `<${tag}${attributes}>`;
    }
    output += escapeText(source.slice(cursor));
    return output.trim() || undefined;
}

/** Sanitizes announcement markup. */
export const safeHtml = (value: unknown): string | undefined => sanitizeHtml(value, 'announcement');

/** Sanitizes email and report template markup, keeping `{{variable}}` tokens and portal link tokens intact. */
export const safeTemplateHtml = (value: unknown): string | undefined => sanitizeHtml(value, 'template');
