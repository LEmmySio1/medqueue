import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const target = resolve(process.argv[2] || '../../secrets/crypto.txt');
mkdirSync(dirname(target), { recursive: true });
// Exclusive creation prevents accidental destruction of an existing database key.
try {
    writeFileSync(target, `${randomBytes(32).toString('hex')}\n`, { flag: 'wx', mode: 0o600 });
    console.info(
        'Created the encryption key file. Restrict access to the API service identity and keep a secure recovery copy.',
    );
} catch (error) {
    console.error(
        error.code === 'EEXIST' ? 'Key file already exists; it was not replaced.' : 'Could not create the key file.',
    );
    process.exitCode = 1;
}
