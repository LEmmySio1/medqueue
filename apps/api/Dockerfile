FROM node:22-bookworm-slim

WORKDIR /workspace

# Chromium supplies the browser needed for authorized PDF exports. The API uses
# its explicit PUPPETEER_EXECUTABLE_PATH instead of downloading a browser during
# dependency installation.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends chromium \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/api/scripts/installPuppeteerChrome.mjs apps/api/scripts/installPuppeteerChrome.mjs
COPY packages/utils/package.json packages/utils/package.json
# The API postinstall honors this while Chromium above is used at runtime.
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN pnpm install --frozen-lockfile

COPY apps/api apps/api
COPY packages/utils packages/utils
RUN pnpm --filter @medqueue/utils build \
    && pnpm --filter @medqueue/api build

WORKDIR /workspace/apps/api
ENV NODE_ENV=production
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

RUN mkdir -p src/public/uploads /data \
    && chown -R node:node /workspace /data

USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
