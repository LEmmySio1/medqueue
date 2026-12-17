# ADR 0130: Light TipTap document surfaces

## Status

Accepted.

## Decision

All TipTap authoring and read-only content surfaces use the shared `tiptap-document` treatment: a white page, dark base text, and a light color scheme. The treatment applies even when a signed-in patient, facility, or root portal uses dark mode. Template variable insertion uses a TipTap text node rather than an HTML-string insertion so template tokens remain literal escaped syntax.

Report templates add the `tiptap-report-document` boundary. They do not load or offer portal-colored text formatting, normalize legacy inline color markup when loaded, and force office-document black for rendered report text.

Seeded template definitions retain an explicit black text style for their rendered HTML and PDF output. The root appointment report compares its optional status filter as text, avoiding a PostgreSQL enum parameter-resolution failure when the browser supplies a status string.

The idempotent seed detects the invalid `{{true}}` and `{{null}}` placeholders left by legacy editor flows and restores only that malformed default or facility assignment to its canonical protected definition. It does not replace valid author customizations.

## Consequences

- Authors see the same readable page treatment for reports/templates, announcements, clinical rich text, and root mail composition.
- Template samples reject only genuinely undeclared variables; variable tokens inserted from the catalog are preserved as text.
- The report route remains parameterized and root-only while accepting the existing optional status filter.
