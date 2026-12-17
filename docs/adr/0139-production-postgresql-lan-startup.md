# ADR 0139: Wait for the production LAN before starting PostgreSQL

## Status

Accepted

## Context

The Linux production PostgreSQL 16 cluster had a specific LAN address configured
alongside localhost, TLS enabled, and a SCRAM-only LAN authentication rule. The
running cluster nevertheless listened only on loopback. Restarting it after the
LAN was available restored the configured listener. Starting before the address
is available can leave the cluster serving local clients without its LAN socket.

## Decision

Install the cluster-specific systemd drop-in from
`deploy/linux/postgresql-network.conf`. It wants and starts after
`network-online.target`, with the network manager's wait-online service enabled.
Retain the existing specific-address listener, subnet-limited TLS/SCRAM rule,
database privileges, credentials, and local API access. Do not expose PostgreSQL
through the public tunnel. Document connection fields, certificate verification,
restart impact, validation, and rollback in the Linux deployment README.

## Consequences

Database startup waits for network readiness. Operators must maintain stable LAN
addressing and a functioning wait-online service. Restarting the database briefly
interrupts active connections. The live listener, LAN TLS handshake, authenticated
read-only query through the LAN address, and API health were verified on
2026-11-03; reboot behavior remains untested. The current self-signed certificate
supports encryption; verified server identity requires trusted certificate
provisioning and client verification configuration.
