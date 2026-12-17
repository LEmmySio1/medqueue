# Authentication and sessions

## Purpose

Establish account sessions and account-security settings.

## Evidence

- [apps/api/src/app/controllers/AuthController.ts](../../../apps/api/src/app/controllers/AuthController.ts)
- [apps/api/src/app/services/JwtService.ts](../../../apps/api/src/app/services/JwtService.ts)

### Architecture decisions

- [0075-remember-token-column-name.md](../../../docs/adr/0075-remember-token-column-name.md)
- [0119-rotating-refresh-tokens-and-remembered-sessions.md](../../../docs/adr/0119-rotating-refresh-tokens-and-remembered-sessions.md)

## Requirements

### Requirement: Password sign-in

The API SHALL verify credentials through the existing password-hash helper before issuing a signed access token.

#### Scenario: Accepted credentials

- **WHEN** a valid account submits its password
- **THEN** the response includes session information without its password hash

### Requirement: Refresh rotation

The API SHALL use HttpOnly refresh cookies, store refresh-token hashes, enforce expiration, and rotate accepted refresh tokens.

#### Scenario: Valid refresh

- **WHEN** a valid unexpired refresh cookie is submitted
- **THEN** a new access token and refresh cookie are issued

### Requirement: Account recheck and logout

Refresh SHALL recheck active account state. Logout SHALL clear the refresh state and increment the account session version, so every access JWT issued before the logout is refused by the protected-route session check. Logout SHALL accept either a valid access token or the refresh cookie and SHALL always clear the cookie.

#### Scenario: Disabled account

- **WHEN** a disabled account requests a refreshed session
- **THEN** refresh is refused

#### Scenario: Logout revokes outstanding access tokens

- **WHEN** a signed-in user logs out
- **THEN** a later request with the previously issued access token receives 401

### Requirement: Sign-in attempt limiting and enumeration resistance

The API SHALL limit failed sign-ins per normalized (trimmed, lower-case) email, never per IP address, because public traffic reaches the API through a shared proxy address. Five failures within 15 minutes SHALL lock that email for 15 minutes with HTTP 429, a Retry-After header and the same generic message for every email ("Too many sign-in attempts. Try again later."), even for a correct password. A successful sign-in SHALL clear the counter. Unknown emails and wrong passwords SHALL return the same 400 message and SHALL both perform a bcrypt comparison. A flood of failures for other emails SHALL NOT evict an active lock. Passwords SHALL be 8 to 256 characters.

#### Scenario: Locked email

- **WHEN** an email has five failed sign-ins within 15 minutes
- **THEN** the next sign-in for that email, in any letter case, returns 429 with Retry-After

#### Scenario: Unknown email

- **WHEN** an unregistered email signs in
- **THEN** the response matches a wrong password for a registered email

### Requirement: Current-password verification limits

The change-password endpoint SHALL limit wrong current-password attempts per signed-in user (five in 15 minutes, then 429 with Retry-After). A successful password change SHALL increment the session version and clear refresh state.

#### Scenario: Password change revokes sessions

- **WHEN** a user changes their password
- **THEN** earlier access tokens and the refresh cookie are refused

### Requirement: Single-use human verification

Public registration and contact forms SHALL accept a signed, unexpired challenge answer only once (consumeCaptcha). A replayed solved challenge SHALL be refused.

#### Scenario: Replayed challenge

- **WHEN** a solved challenge token is submitted a second time
- **THEN** the request is refused

### Requirement: Live-update connection cap

An account SHALL hold at most five concurrent live-update (server-sent event) connections. Opening a sixth SHALL close the oldest after sending a final frame `event: superseded` with data `{"reason":"superseded"}` and no event id. Clients SHALL stop reconnecting when they receive that frame, so tabs do not close each other in a loop.

#### Scenario: Sixth connection

- **WHEN** a user with five open streams opens another
- **THEN** the oldest stream receives the superseded frame and closes, and the new stream stays open

### Requirement: Write requests carry an object body

Write requests (POST, PUT, PATCH, DELETE) SHALL reach handlers with a plain-object body. A missing body SHALL become an empty object so handler validation answers 400, never 500; a JSON array or scalar body SHALL be refused with 400.

#### Scenario: Bodyless write

- **WHEN** a signed-in user sends a POST or DELETE with no body to a route that needs a facility
- **THEN** the response is 400, not 500

### Requirement: Personal settings

Authenticated accounts SHALL use protected password-change and theme endpoints for their own settings.

#### Scenario: Theme save

- **WHEN** a user saves an allowed account theme
- **THEN** the setting belongs to that authenticated account

### Requirement: Remembered refresh and idle-session semantics

Login SHALL create one opaque refresh session per user, store only its SHA-256 hash/expiry/persistence flag, and issue a scoped HttpOnly SameSite=Lax cookie with Secure in production HTTPS. Remember me SHALL control persistence within the validated lifetime. Logout/password changes SHALL revoke refresh state; startup restoration and one authenticated retry SHALL follow the current client refresh policy.

#### Scenario: Remembered refresh and idle-session semantics

- **WHEN** a user signs in again or changes their password
- **THEN** the previous refresh session is superseded or revoked without exposing the raw token in JSON
