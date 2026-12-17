# ADR 0119: Rotating Refresh Tokens and Remembered Sessions

## Status

Accepted

## Context

The portal previously stored a single short-lived bearer JWT in browser storage. An expired token always ended a session, and the unused `users.remember_token` field could not safely support a remembered-device experience. Users need uninterrupted activity on trusted devices without making long-lived bearer JWTs available to browser JavaScript.

## Decision

Access JWTs remain short-lived. Login now creates an opaque 48-byte refresh token, stores only its SHA-256 hash, expiry, and persistence flag in `users`, and gives the raw value to the browser only as an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/auth`. The concise **Remember me** label makes that cookie persistent for the configured 1-to-90-day window; an unchecked choice is a browser-session cookie. A refresh rotates the opaque value and issues a new access JWT. Only one refresh token is active per user, so a new sign-in supersedes the prior refresh session.

The web app keeps access JWTs in memory and restores the session from the refresh cookie before route guards run. It renews access tokens one minute before expiry and retries one authenticated JSON request after an authorization failure. Middleware compares each access JWT with the stored user session version. Logout and password changes increment this version and clear the refresh token in the same update. A refresh rotation succeeds only while its original token still matches the stored token. Account Settings retains the user-controlled idle timeout, and the API enables credentialed CORS only for its configured origins.

## Consequences

Apply the session-version migration before activating the API update. Existing access tokens lack the version claim and will require a refresh or sign-in. Deploy the API and web together. The migration adds a defaulted column and preserves existing users and refresh cookies. Production must use HTTPS so remembered cookies receive the `Secure` attribute, and `CORS_ORIGIN` must name only trusted portal origins. The raw refresh token is never returned in JSON, logged, or exposed to browser storage, but a device compromise still requires the user to sign out or change their password to revoke its session.

## Verification

Run API and web builds plus web lint. Verify normal login ends at browser close, remembered login survives a browser restart, access-token refresh rotates the cookie, logout and password change prevent another refresh, and an expired refresh session redirects a protected route to login.
