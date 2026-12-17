# ADR 0076: Scoped report template rendering

## Status

Accepted.

## Decision

Every downloadable report has a dedicated seeded template definition with the `report_document` data contract. Facility report endpoints read the selected facility's assigned template, while root report endpoints read the matching database-wide root definition. Report contexts provide only an authorized title, summary, and escaped report rows; the variable catalog further narrows each `rows` collection to the authorized fields for that template slug. The same slug-aware collection schema also covers the legacy network report definitions displayed in Template Manager. The render context preserves those structured row fields, while retaining the legacy `line` field so existing templates continue to render. Existing role checks, selected-patient requirements, and private in-memory PDF delivery remain unchanged.

Seeded email and report defaults include a relevant derived portal URL where navigation is useful. The renderer derives these URLs from `PUBLIC_APP_URL`; template authors never supply a portal URL. New report slugs are added conflict-safely so seeding provisions missing templates without overwriting existing root edits or facility customizations.

## Consequences

- Report styling and copy are managed through the existing Template Manager instead of legacy hard-coded report modules.
- A deployment must run the template seed before newly added report definitions are available.
- The Template Manager list uses a fixed-height scroll surface, and dark mode explicitly styles checkbox and radio controls for readable selection states.
