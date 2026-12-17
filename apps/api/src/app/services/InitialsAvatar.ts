const initialsPalette = ['#0f766e', '#0f4c52', '#0369a1', '#7c3aed', '#be123c', '#b45309'] as const;

const maxSeedLength = 120;

const escapeXml = (value: string): string =>
    value.replace(
        /[&<>'"]/g,
        (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[character]!,
    );

/** Normalizes a requested initials-avatar seed or returns undefined when it is not safe to render. */
export const initialsAvatarSeed = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    const seed = value.normalize('NFC').trim().replace(/\s+/g, ' ');
    return seed.length > 0 && seed.length <= maxSeedLength && /[\p{L}\p{N}]/u.test(seed) ? seed : undefined;
};

/** Derives at most two display initials from the first two letter-or-number words in a seed. */
export const initialsFromSeed = (seed: string): string => {
    const words = seed.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (words.length > 1)
        return words
            .slice(0, 2)
            .map((word) => Array.from(word)[0])
            .join('')
            .toLocaleUpperCase();
    return Array.from(words[0] ?? '')
        .slice(0, 2)
        .join('')
        .toLocaleUpperCase();
};

const colorForSeed = (seed: string): string => {
    let hash = 2166136261;
    for (const character of seed) {
        hash ^= character.codePointAt(0)!;
        hash = Math.imul(hash, 16777619);
    }
    return initialsPalette[(hash >>> 0) % initialsPalette.length];
};

/** Produces a deterministic, standalone SVG initials avatar with no external asset dependency. */
export const initialsAvatarSvg = (seed: string): string => {
    const initials = escapeXml(initialsFromSeed(seed));
    const background = colorForSeed(seed);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="Initials avatar"><title>Initials avatar</title><rect width="128" height="128" rx="64" fill="${background}"/><text x="64" y="68" fill="#ffffff" font-family="Arial, sans-serif" font-size="52" font-weight="700" text-anchor="middle" dominant-baseline="middle">${initials}</text></svg>`;
};
