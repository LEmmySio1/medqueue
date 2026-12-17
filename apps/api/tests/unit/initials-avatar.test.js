import { assert, expect, test } from 'vitest';
import { initialsAvatarSeed, initialsAvatarSvg, initialsFromSeed } from '../../src/app/services/InitialsAvatar.ts';

test('initials avatars derive two initials from a full name or a single name', () => {
    assert.equal(initialsFromSeed('Maria Santos'), 'MS');
    assert.equal(initialsFromSeed('maria'), 'MA');
    assert.equal(initialsFromSeed('  José  Rizal  '), 'JR');
});

test('initials avatar seeds normalize safe names and reject invalid input', () => {
    assert.equal(initialsAvatarSeed('  Maria   Santos '), 'Maria Santos');
    assert.equal(initialsAvatarSeed('   '), undefined);
    assert.equal(initialsAvatarSeed([]), undefined);
    assert.equal(initialsAvatarSeed('x'.repeat(121)), undefined);
});

test('initials avatars are SVG images and never interpolate markup from the seed', () => {
    const seed = initialsAvatarSeed('<script>alert(1)</script>');
    assert.ok(seed);
    const svg = initialsAvatarSvg(seed);
    assert.match(svg, /^<svg /);
    assert.match(svg, />SA<\/text><\/svg>$/);
    expect(svg).not.toMatch(/<script>/);
});
