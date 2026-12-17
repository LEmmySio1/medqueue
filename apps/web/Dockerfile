FROM node:22-alpine AS build

WORKDIR /workspace

ARG VITE_API_URL=https://api-medqueue.napps.fyi/api
ENV VITE_API_URL=$VITE_API_URL

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/utils/package.json packages/utils/package.json

RUN corepack enable && pnpm install --frozen-lockfile --filter @medqueue/web...

COPY apps/web apps/web
COPY packages/utils packages/utils

RUN pnpm --filter @medqueue/web build:prod

FROM nginx:1.27-alpine

ENV CSP_API_ORIGIN=https://api.example.invalid
ENV CSP_REPORT_URI=https://reports.example.invalid/csp
ENV CSP_HEADER_NAME=Content-Security-Policy-Report-Only
ENV CSP_UPGRADE_INSECURE_REQUESTS=upgrade-insecure-requests

COPY apps/web/deploy/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY apps/web/deploy/nginx/docker-entrypoint.d/40-validate-csp-environment.sh /docker-entrypoint.d/40-validate-csp-environment.sh
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html

RUN chmod +x /docker-entrypoint.d/40-validate-csp-environment.sh
