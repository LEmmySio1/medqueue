import { assert, test } from 'vitest';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClinicalCipher, loadClinicalKey } from '../../src/app/services/ClinicalEncryption.ts';

const context = 'appointment_outcomes.diagnosis';

test('the bundled key-generation script creates strong keys and refuses replacement', () => {
    const directory = mkdtempSync(join(tmpdir(), 'medqueue-keygen-'));
    const file = join(directory, 'secrets', 'crypto.txt');
    const script = fileURLToPath(new URL('../../scripts/generate-encryption-key.mjs', import.meta.url));
    try {
        assert.equal(spawnSync(process.execPath, [script, file]).status, 0);
        const first = readFileSync(file, 'utf8');
        assert.match(first.trim(), /^[a-f0-9]{64}$/);
        assert.equal(spawnSync(process.execPath, [script, file]).status, 1);
        assert.equal(readFileSync(file, 'utf8'), first);
    } finally {
        rmSync(directory, { recursive: true });
    }
});

test('clinical encryption round trips Unicode, structured notes, and empty text', () => {
    const cipher = createClinicalCipher(randomBytes(32), 'test-v1');
    for (const value of ['', 'Clinical note — 患者', JSON.stringify({ type: 'doc', content: [] })]) {
        const encrypted = cipher.encrypt(value, context);
        assert.equal(cipher.decrypt(encrypted, context), value);
        assert.notEqual(encrypted, value);
    }
});

test('identical values receive independent random nonces', () => {
    const cipher = createClinicalCipher(randomBytes(32), 'test-v1');
    assert.notEqual(cipher.encrypt('same', context), cipher.encrypt('same', context));
});

test('encrypted records survive recreating the cipher with the persisted key', () => {
    const key = randomBytes(32);
    const encrypted = createClinicalCipher(key, 'test-v1').encrypt('persistent', context);
    assert.equal(createClinicalCipher(key, 'test-v1').decrypt(encrypted, context), 'persistent');
});

test('wrong keys, key IDs, and column contexts fail closed', () => {
    const key = randomBytes(32);
    const cipher = createClinicalCipher(key, 'test-v1');
    const encrypted = cipher.encrypt('private', context);
    assert.throws(
        () => createClinicalCipher(randomBytes(32), 'test-v1').decrypt(encrypted, context),
        /could not be decrypted/,
    );
    assert.throws(() => createClinicalCipher(key, 'test-v2').decrypt(encrypted, context), /could not be decrypted/);
    assert.throws(() => cipher.decrypt(encrypted, 'appointment_outcomes.prescription'), /could not be decrypted/);
});

test('tampered and malformed envelopes never fall back to plaintext', () => {
    const cipher = createClinicalCipher(randomBytes(32), 'test-v1');
    const encrypted = cipher.encrypt('private', context);
    const parts = encrypted.split(':');
    for (const index of [1, 2, 3, 4, 5]) {
        const tampered = [...parts];
        tampered[index] = index === 1 ? '2' : (tampered[index][0] === 'a' ? 'b' : 'a') + tampered[index].slice(1);
        assert.throws(() => cipher.decrypt(tampered.join(':'), context), /could not be decrypted/);
    }
    for (const malformed of ['mqenc:', `${encrypted}:extra`, 'mqenc:1:test-v1:00:00:gg']) {
        assert.throws(() => cipher.decrypt(malformed, context), /could not be decrypted/);
    }
    assert.equal(cipher.decrypt('Legacy clinical note', context), 'Legacy clinical note');
});

test('rotation reads retained old keys and writes only with the active key', () => {
    const old = randomBytes(32);
    const ciphertext = createClinicalCipher(old, 'old').encrypt('clinical', context);
    const rotated = createClinicalCipher(randomBytes(32), 'new', { old });
    assert.equal(rotated.decrypt(ciphertext, context), 'clinical');
    assert.match(rotated.encrypt('clinical', context), /^mqenc:1:new:/);
    assert.throws(() => createClinicalCipher(old, 'old', { old }), /previous/);
});

test('key files require exactly 256 bits of hexadecimal key material', () => {
    const directory = mkdtempSync(join(tmpdir(), 'medqueue-key-test-'));
    const file = join(directory, 'crypto.txt');
    try {
        const key = randomBytes(32);
        writeFileSync(file, `${key.toString('hex')}\n`);
        assert.deepEqual(loadClinicalKey(file), key);
        for (const invalid of ['', 'a'.repeat(63), 'z'.repeat(64), 'a'.repeat(66)]) {
            writeFileSync(file, invalid);
            assert.throws(() => loadClinicalKey(file), /64 hexadecimal/);
        }
        assert.throws(() => loadClinicalKey(join(directory, 'missing')), /cannot be read/);
        assert.throws(() => loadClinicalKey(''), /required/);
    } finally {
        rmSync(directory, { recursive: true });
    }
});
