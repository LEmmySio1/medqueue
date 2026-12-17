# ADR 0028: Standardize Local Demo Seed Accounts

## Status

Accepted

## Decision

Local-only demo accounts use the fixed password `123456`, with a stored password hash, shared generated first and last names, and synthetic avatar URLs. Every generated account uses a normalized, unique `<role>.<generated-full-name>.<sequence>@medueue.dev` address, making directory examples recognizable while preserving uniqueness. The marker account follows the same format; appointment seeders retain legacy-domain recognition only so existing local fixture databases remain usable. Each of the three demo organizations generates two or three facilities. The demo seed remains disabled in production and never writes the password to logs.

## Verification

Run the API development seed against a local database and validate the generated account fields.
