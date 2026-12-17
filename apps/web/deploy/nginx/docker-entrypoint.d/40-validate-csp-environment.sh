#!/bin/sh
set -eu

case "${CSP_HEADER_NAME}" in
    Content-Security-Policy|Content-Security-Policy-Report-Only) ;;
    *)
        echo 'CSP_HEADER_NAME must be Content-Security-Policy or Content-Security-Policy-Report-Only.' >&2
        exit 1
        ;;
esac

if ! printf '%s' "${CSP_API_ORIGIN}" | grep -Eq '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$|^http://(localhost|127\.0\.0\.1)(:[0-9]{1,5})?$'; then
    echo 'CSP_API_ORIGIN must be one HTTPS DNS origin, or a localhost HTTP origin for local development.' >&2
    exit 1
fi

if ! printf '%s' "${CSP_REPORT_URI}" | grep -Eq '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$|^http://(localhost|127\.0\.0\.1)(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$'; then
    echo 'CSP_REPORT_URI must be an HTTPS URL, or a localhost HTTP URL for local development.' >&2
    exit 1
fi

case "${CSP_UPGRADE_INSECURE_REQUESTS}" in
    ''|upgrade-insecure-requests) ;;
    *)
        echo 'CSP_UPGRADE_INSECURE_REQUESTS must be empty or upgrade-insecure-requests.' >&2
        exit 1
        ;;
esac
