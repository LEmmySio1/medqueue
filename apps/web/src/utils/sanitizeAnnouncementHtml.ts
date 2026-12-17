import { env } from '../config/env.ts';

/**
 * Allowlist HTML sanitizer for announcement content (SEC-01).
 * The markup is parsed into an inert document with DOMParser, then rebuilt node by node from an allowlist of
 * elements and attributes. Nothing from the parsed tree is copied by reference, so unknown attributes, event
 * handlers, styles and unsafe URL schemes can never survive, whatever the source encoding tricks are.
 */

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

/** Elements removed together with their content. Any other unknown element is unwrapped to its text. */
const DROP_WITH_CONTENT = new Set([
    'script',
    'style',
    'iframe',
    'frame',
    'frameset',
    'object',
    'embed',
    'form',
    'svg',
    'math',
    'template',
    'noscript',
    'textarea',
    'select',
    'title',
    'head',
    'link',
    'meta',
    'base',
    'applet',
]);

const VOID_TAGS = new Set(['br', 'img', 'col']);
const SAFE_LINK = /^(?:https?:|mailto:|tel:)/i;
const SAFE_ASSET_IMAGE = /^\/api\/announcement-assets\/[a-f0-9-]{36}\.(?:jpe?g|png|webp|gif)$/i;
const MAX_DEPTH = 40;

/** Decoded attribute values can hide a scheme behind tabs, newlines or control characters. */
function normalizeUrl(value: string): string {
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200d\ufeff]/g, '');
}

function isSafeLink(value: string): boolean {
    return SAFE_LINK.test(normalizeUrl(value));
}

function isSafeImage(value: string): boolean {
    return SAFE_ASSET_IMAGE.test(value.trim());
}

/**
 * Display address for a stored announcement image path. Content keeps the relative `/api/announcement-assets/...`
 * path (the server accepts only that), but the portal host does not serve `/api/`, so the browser loads it from the
 * API origin. Anything that is not exactly one of our own upload paths is returned unchanged.
 * @example announcementAssetDisplayUrl('/api/announcement-assets/<id>.png') // 'https://api.example/api/announcement-assets/<id>.png'
 */
export function announcementAssetDisplayUrl(path: string): string {
    const trimmed = path.trim();
    if (!SAFE_ASSET_IMAGE.test(trimmed)) return path;
    try {
        return `${new URL(env.apiUrl, window.location.href).origin}${trimmed}`;
    } catch {
        return trimmed;
    }
}

function positiveInteger(value: string | null, max: number): string | null {
    if (value === null || !/^\d{1,4}$/.test(value)) return null;
    const parsed = Number(value);
    return parsed >= 1 && parsed <= max ? String(parsed) : null;
}

const HEX_COLOR = /^#[0-9a-f]{3,8}$/i;
const TEXT_ALIGN = /^(?:left|center|right|justify)$/i;
const FONT_FAMILY = /^(?:Arial|Georgia|Helvetica|Times New Roman)$/i;
const FONT_SIZE = /^(?:12|14|16|18|20|24)px$/i;
const STYLE_RULES: Array<[string, RegExp]> = [
    ['color', HEX_COLOR],
    ['background-color', HEX_COLOR],
    ['text-align', TEXT_ALIGN],
    ['font-family', FONT_FAMILY],
    ['font-size', FONT_SIZE],
];

/** Rebuilds a style attribute from validated values only; nothing from the source text is copied. */
function safeStyle(value: string | null): string {
    if (!value) return '';
    const declared = new Map<string, string>();
    for (const declaration of value.split(';')) {
        const separator = declaration.indexOf(':');
        if (separator < 0) continue;
        declared.set(
            declaration.slice(0, separator).trim().toLowerCase(),
            declaration
                .slice(separator + 1)
                .trim()
                .replace(/^(["'])(.*)\1$/, '$2'),
        );
    }
    return STYLE_RULES.flatMap(([name, pattern]) => {
        const setting = declared.get(name);
        return setting && pattern.test(setting) ? [`${name}: ${setting}`] : [];
    }).join('; ');
}

function copyAllowedAttributes(source: Element, target: Element): boolean {
    const tag = source.tagName.toLowerCase();
    const style = safeStyle(source.getAttribute('style'));
    if (style) target.setAttribute('style', style);
    if (tag === 'a') {
        const href = source.getAttribute('href');
        if (href !== null && isSafeLink(href)) {
            target.setAttribute('href', href.trim());
            target.setAttribute('rel', 'noopener noreferrer nofollow');
        }
        const title = source.getAttribute('title');
        if (title) target.setAttribute('title', title);
    } else if (tag === 'img') {
        const src = source.getAttribute('src') ?? '';
        if (!isSafeImage(src)) return false;
        target.setAttribute('src', announcementAssetDisplayUrl(src));
        target.setAttribute('alt', source.getAttribute('alt') ?? '');
        target.setAttribute('loading', 'lazy');
    } else if (tag === 'td' || tag === 'th') {
        const colspan = positiveInteger(source.getAttribute('colspan'), 100);
        const rowspan = positiveInteger(source.getAttribute('rowspan'), 100);
        if (colspan) target.setAttribute('colspan', colspan);
        if (rowspan) target.setAttribute('rowspan', rowspan);
    } else if (tag === 'col') {
        const span = positiveInteger(source.getAttribute('span'), 100);
        if (span) target.setAttribute('span', span);
    }
    return true;
}

function rebuildChildren(source: Node, target: Node, output: Document, depth: number) {
    if (depth > MAX_DEPTH) return;
    source.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
            target.appendChild(output.createTextNode(child.textContent ?? ''));
            return;
        }
        if (child.nodeType !== 1) return;
        const element = child as Element;
        const tag = element.tagName.toLowerCase();
        if (DROP_WITH_CONTENT.has(tag)) return;
        if (!ALLOWED_TAGS.has(tag)) {
            rebuildChildren(element, target, output, depth + 1);
            return;
        }
        const clean = output.createElement(tag);
        if (!copyAllowedAttributes(element, clean)) return;
        if (!VOID_TAGS.has(tag)) rebuildChildren(element, clean, output, depth + 1);
        target.appendChild(clean);
    });
}

/** Returns sanitized HTML safe to render with dangerouslySetInnerHTML. Returns '' when no DOM is available. */
export function sanitizeAnnouncementHtml(html: string): string {
    if (typeof DOMParser === 'undefined') return '';
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const output = document.implementation.createHTMLDocument('');
    const container = output.createElement('div');
    rebuildChildren(parsed.body, container, output, 0);
    return container.innerHTML;
}

/** Plain-text excerpt derived from the sanitized markup. */
export function announcementPlainText(html: string): string {
    if (typeof DOMParser === 'undefined') return '';
    const parsed = new DOMParser().parseFromString(
        sanitizeAnnouncementHtml(html).replace(/<[^>]*>/g, ' '),
        'text/html',
    );
    return (parsed.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}
