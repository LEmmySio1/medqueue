#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
    echo "Run with sudo: sudo bash $0" >&2
    exit 1
fi
command -v nginx >/dev/null
source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
backup_dir=$(mktemp -d /var/backups/medqueue-nginx.XXXXXXXX)
targets=(
    /etc/nginx/conf.d/medqueue.conf
    /etc/nginx/snippets/medqueue-web-security.conf
    /etc/cloudflared/config.yml.example
)

for target in "${targets[@]}"; do
    if [[ -e $target || -L $target ]]; then
        cp -a --parents -- "$target" "$backup_dir/"
    fi
done

rollback() {
    for target in "${targets[@]}"; do
        rm -f -- "$target"
        if [[ -e $backup_dir$target || -L $backup_dir$target ]]; then
            cp -a -- "$backup_dir$target" "$target"
        fi
    done
    echo "Restored previous files; backup: $backup_dir" >&2
}
trap rollback ERR

install -d -m 755 /etc/nginx/snippets /etc/cloudflared /var/www/medqueue/web
install -m 644 "$source_dir/medqueue.conf" "${targets[0]}"
install -m 644 "$source_dir/medqueue-web-security.conf" "${targets[1]}"
install -m 644 "$source_dir/cloudflared.yml.example" "${targets[2]}"
nginx -t
systemctl reload nginx
trap - ERR
echo "Nginx configured. Previous files: $backup_dir"
echo "Cloudflare example installed; no tunnel service or DNS changes made."
