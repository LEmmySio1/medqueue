import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = resolve(workspaceRoot, 'production');
const apiOutputDirectory = resolve(outputDirectory, 'api');
const webOutputDirectory = resolve(outputDirectory, 'web');
const apiDirectory = resolve(workspaceRoot, 'apps/api');
const webDirectory = resolve(workspaceRoot, 'apps/web');
const utilsDirectory = resolve(workspaceRoot, 'packages/utils');

function runPnpm(args) {
    const command =
        process.platform === 'win32' ? resolve(process.env.APPDATA, 'npm/node_modules/pnpm/pnpm.exe') : 'pnpm';
    const result = spawnSync(command, args, {
        cwd: workspaceRoot,
        stdio: 'inherit',
    });

    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`pnpm ${args.join(' ')} exited with code ${result.status}`);
}

await rm(outputDirectory, { recursive: true, force: true });
await runPnpm(['--filter', '@medqueue/utils', 'build']);
await runPnpm(['--filter', '@medqueue/api', 'build:prod']);
await runPnpm(['--filter', '@medqueue/web', 'build:prod']);
const apiManifest = JSON.parse(await readFile(resolve(apiDirectory, 'package.json'), 'utf8'));
const { version } = JSON.parse(await readFile(resolve(apiDirectory, 'dist/release.json'), 'utf8'));
const { '@medqueue/utils': _utils, ...externalDependencies } = apiManifest.dependencies;
await mkdir(resolve(apiOutputDirectory, 'scripts'), { recursive: true });
const deploymentEnvironmentExample = (await readFile(resolve(apiDirectory, '.env.example'), 'utf8')).replace(
    '../../secrets/crypto.txt',
    './secrets/crypto.txt',
);

await Promise.all([
    cp(
        resolve(apiDirectory, 'scripts/generate-encryption-key.mjs'),
        resolve(apiOutputDirectory, 'scripts/generate-encryption-key.mjs'),
    ),
    writeFile(resolve(apiOutputDirectory, '.env.example'), deploymentEnvironmentExample),
    cp(resolve(apiDirectory, 'dist'), resolve(apiOutputDirectory, 'dist'), { recursive: true }),
    cp(resolve(apiDirectory, 'src/database/migrations'), resolve(apiOutputDirectory, 'migrations'), {
        recursive: true,
    }),
    cp(utilsDirectory, resolve(apiOutputDirectory, 'node_modules/@medqueue/utils'), {
        recursive: true,
        filter: (source) => !source.includes('node_modules'),
    }),
    cp(utilsDirectory, resolve(apiOutputDirectory, 'vendor/medqueue-utils'), {
        recursive: true,
        filter: (source) => !source.includes('node_modules'),
    }),
    cp(resolve(webDirectory, 'dist'), webOutputDirectory, { recursive: true }),
]);

const deploymentManifest = {
    name: '@medqueue/api-deployment',
    version,
    private: true,
    type: 'module',
    engines: {
        node: '>=22.0.0',
    },
    dependencies: {
        '@medqueue/utils': 'file:./vendor/medqueue-utils',
        ...externalDependencies,
    },
    scripts: {
        'db:migrate':
            'node --env-file=dist/.env ./node_modules/drizzle-kit/bin.cjs migrate --config=drizzle.config.cjs',
        'prod:db:seed': 'node --env-file=dist/.env --experimental-strip-types ./dist/database/production-seeder.js',
        'crypto:migrate': 'node --env-file=dist/.env ./dist/database/encrypt-clinical-data.js',
        'crypto:keygen': 'node scripts/generate-encryption-key.mjs ./secrets/crypto.txt',
        'pm2:start': 'pm2 start ecosystem.config.cjs --env production',
        'pm2:reload': 'pm2 reload ecosystem.config.cjs --env production --update-env',
        'pm2:stop': 'pm2 stop ecosystem.config.cjs',
        'pm2:delete': 'pm2 delete ecosystem.config.cjs',
        'pm2:status': 'pm2 status',
        'pm2:logs': 'pm2 logs medqueue-api medqueue-expiry-worker',
    },
};

const drizzleConfig = `module.exports = {\n    out: './migrations',\n    dialect: 'postgresql',\n    dbCredentials: {\n        url: process.env.DATABASE_URL,\n    },\n    schemaFilter: ['public'],\n};\n`;

const ecosystemConfig = `const path = require('node:path');\n\nconst apiDirectory = __dirname;\n\nmodule.exports = {\n    apps: [\n        {\n            name: 'medqueue-api',\n            cwd: apiDirectory,\n            script: './dist/index.js',\n            node_args: '--env-file=./dist/.env',\n            env_production: { NODE_ENV: 'production' },\n            autorestart: true,\n            restart_delay: 5000,\n            max_restarts: 10,\n            min_uptime: '10s',\n            kill_timeout: 10000,\n            listen_timeout: 10000,\n            time: true,\n        },\n        {\n            name: 'medqueue-expiry-worker',\n            cwd: apiDirectory,\n            script: './dist/app/workers/appointmentExpiry.js',\n            node_args: '--env-file=./dist/.env --experimental-strip-types',\n            env_production: { NODE_ENV: 'production' },\n            autorestart: true,\n            restart_delay: 5000,\n            max_restarts: 10,\n            min_uptime: '10s',\n            kill_timeout: 10000,\n            time: true,\n        },\n    ],\n};\n`;

await Promise.all([
    writeFile(resolve(apiOutputDirectory, 'package.json'), `${JSON.stringify(deploymentManifest, null, 2)}\n`),
    writeFile(resolve(apiOutputDirectory, 'drizzle.config.cjs'), drizzleConfig),
    writeFile(resolve(apiOutputDirectory, 'ecosystem.config.cjs'), ecosystemConfig),
]);
