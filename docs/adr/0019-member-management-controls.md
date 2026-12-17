# ADR 0019: Restrict and paginate member management controls

**Status:** Accepted

## Context

Facility workforce assignments can be numerous, and allowing non-operational roles to browse or mutate them would expose unnecessary staff information. The dashboard previously loaded up to 100 member rows in one request and did not offer the existing authorized edit and removal workflows.

## Decision

The Members route, API endpoints, search control, edit action, and removal action are limited to root and administrator roles. The dashboard requests `GET /api/admin/members` in ten-row pages and sends the search query to the API, which applies it before pagination.

Member removal remains assignment-only. A doctor is removed from the selected facility through `doctor_facilities`; an administrator, nurse, or staff member is removed through `staff_facilities`. The account and assignments at other facilities remain intact.

## Consequences

Root users can choose an active facility before managing its members, while administrators remain limited to assigned facilities. Verify the dashboard with `pnpm --filter @medqueue/web build`. The API build is still subject to the repository's documented TS5096 configuration limitation.

Assigned Members rows present the facility assignment date and a human-readable role label; member email addresses remain available to authorized account workflows but are omitted from this summary list.

The member form normalizes specialization responses from either paginated (`rows`) or generic CRUD (`data`) payloads so selecting Doctor cannot produce an undefined list render.

Member provisioning begins with an email lookup on valid blur input, hydrates first and last name for existing active accounts, and preserves the existing transactional create/assignment flow. A successful response resets the form.

The lookup also returns the account's single active role, which the client applies to the form's controlled role selector.

The client captures the form reference before awaiting lookup completion, avoiding React event target lifetime issues that could prevent fields from being populated.

The Add Member form is constrained to a focused 28rem desktop panel while the assigned-member listing remains the flexible grid region.
