import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

if (process.env.PUPPETEER_SKIP_DOWNLOAD === 'true') {
    console.log('Skipping Puppeteer Chrome download because PUPPETEER_SKIP_DOWNLOAD=true.');
    process.exit(0);
}

const require = createRequire(import.meta.url);
const manifestPath = require.resolve('puppeteer/package.json');
const { bin } = require(manifestPath);
const cliPath = resolve(dirname(manifestPath), bin);
const result = spawnSync(process.execPath, [cliPath, 'browsers', 'install', 'chrome'], {
    stdio: 'inherit',
});

if (result.error) {
    console.error('Could not start the Puppeteer Chrome installer:', result.error.message);
}

process.exit(result.status ?? 1);
