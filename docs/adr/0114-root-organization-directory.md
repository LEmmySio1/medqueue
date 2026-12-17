# ADR 0114: Root organization directory

**Status:** Accepted

## Context

Facilities belong to organizations, but root operators previously had no root-portal workspace to review that hierarchy or add an organization before registering a facility.

## Decision

Add the root-only **Organizations** route at `/root/organizations`, immediately before Facilities in the root sidebar. Its paginated, searchable list uses a root-authorized endpoint that returns each organization’s contact profile, active status, and aggregated facility count. The accessible large **Add Organization** modal validates and submits organization name, type, email, number, province, municipality or city, barangay, address line 1, and optional address line 2 to a root-only creation endpoint. It reuses the facility form's searchable Philippine address selectors, preserving valid province-to-municipality-to-barangay relationships before names are submitted. The API checks the bounded inputs, rejects duplicate names, uses parameterized SQL, and emits only a privacy-minimized root directory invalidation notification.

Attached `PageActions` bars now join the preceding standard portal header when headers are shown. With the visual setting disabled, the existing hidden-header treatment keeps those controls as standalone rounded toolbars, preserving admin and root behavior.

## Consequences

Organization management remains database-wide and never receives active-facility context. The facility count is computed by the API, so the browser does not infer organizational membership. The organization migration replaces the unstructured `contact_address` column with separate province, municipality-or-city, barangay, address-line-1, and optional address-line-2 columns. It preserves each legacy value in address line 1 because an unstructured address cannot be safely split automatically.

The generic root-directory dispatcher also recognizes `organizations` and returns the same root-authorized paginated query. This keeps the directory available if a deployment resolves the generic route before the dedicated endpoint while preserving the dedicated route for its explicit API contract.
