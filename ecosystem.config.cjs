const path = require('node:path');

const apiDirectory = path.join(__dirname, 'apps', 'api');

module.exports = {
    apps: [
        {
            name: 'medqueue-api',
            cwd: apiDirectory,
            script: './dist/index.js',
            node_args: '--env-file=./dist/.env',
            env_production: {
                NODE_ENV: 'production',
            },
            autorestart: true,
            restart_delay: 5000,
            max_restarts: 10,
            min_uptime: '10s',
            kill_timeout: 10000,
            listen_timeout: 10000,
            time: true,
        },
        {
            name: 'medqueue-expiry-worker',
            cwd: apiDirectory,
            script: './dist/app/workers/appointmentExpiry.js',
            node_args: '--env-file=./dist/.env --experimental-strip-types',
            env_production: {
                NODE_ENV: 'production',
            },
            autorestart: true,
            restart_delay: 5000,
            max_restarts: 10,
            min_uptime: '10s',
            kill_timeout: 10000,
            time: true,
        },
    ],
};
