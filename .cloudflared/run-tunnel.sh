#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPOSITORY_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
CONFIG_PATH="$SCRIPT_DIR/config.yml"
CLOUDFLARED_CONFIG_PATH="$CONFIG_PATH"
CREDENTIALS_PATH="$SCRIPT_DIR/23a7e8f1-f776-4c1e-9f20-c15bf97a1345.json"
CLOUDFLARED_BIN="${CLOUDFLARED_BIN:-cloudflared}"

if ! command -v "$CLOUDFLARED_BIN" >/dev/null 2>&1; then
    for WINDOWS_CLOUDFLARED_BIN in \
        "/c/Program Files (x86)/cloudflared/cloudflared.exe" \
        "/c/Program Files/cloudflared/cloudflared.exe" \
        "/mnt/c/Program Files (x86)/cloudflared/cloudflared.exe" \
        "/mnt/c/Program Files/cloudflared/cloudflared.exe"; do
        if [[ -x "$WINDOWS_CLOUDFLARED_BIN" ]]; then
            CLOUDFLARED_BIN="$WINDOWS_CLOUDFLARED_BIN"
            break
        fi
    done
fi

if ! command -v "$CLOUDFLARED_BIN" >/dev/null 2>&1 && [[ ! -x "$CLOUDFLARED_BIN" ]]; then
    echo "cloudflared is not installed or is not on PATH." >&2
    exit 127
fi

if [[ "$CLOUDFLARED_BIN" == *.exe ]] && command -v wslpath >/dev/null 2>&1; then
    CLOUDFLARED_CONFIG_PATH="$(wslpath -w "$CONFIG_PATH")"
fi

if [[ ! -f "$CREDENTIALS_PATH" ]]; then
    echo "Tunnel credentials are missing: $CREDENTIALS_PATH" >&2
    echo "Download the credentials for tunnel 23a7e8f1-f776-4c1e-9f20-c15bf97a1345 before running this script." >&2
    exit 1
fi

cd "$REPOSITORY_ROOT"
exec "$CLOUDFLARED_BIN" tunnel --config "$CLOUDFLARED_CONFIG_PATH" run
