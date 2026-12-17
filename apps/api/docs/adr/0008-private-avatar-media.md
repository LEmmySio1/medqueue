# ADR 0008: Serve Profile Avatars Through an Authenticated Media Route

## Status

Accepted

## Context

Profile photos are personal data. A static uploads mount would disclose storage layout and allow unscoped image access, while sending arbitrary originals would make rendering sizes unpredictable.

## Decision

The API accepts one image for the token subject at `POST /api/account/avatar`, validates it with Sharp, and creates 64px, 128px, and 256px square JPEG renditions in the API-owned avatar directory. `users.avatar_url` contains only an opaque API URL. `GET /api/avatars/:assetId` requires the configured web origin, a valid bearer token, and an exact match with the requesting user's current stored URL before returning one requested supported size.

## Consequences

Avatar storage is not public or addressable by filesystem path. The API process needs write access to the ignored avatar directory, and web clients fetch avatar bytes with their authorization header rather than using an unauthenticated image URL.
