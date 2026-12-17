# ADR 0059: Template isolation and managed file delivery

## Status

Accepted.

## Context

Templates must be customizable without granting database, network, filesystem, or unescaped HTML interpolation capabilities. Facility teams need independent customizations while root manages database-wide defaults. User files must be delivered without exposing storage paths or making private clinical material public.

## Decision

System template definitions use stable immutable slugs. The development seed runner restores missing protected facility definitions and root definitions through separate conflict-safe seed stages; neither overwrites an existing definition or facility customization. Every seeded definition explicitly sets black text on its outer document element so its authored content remains legible in the Template Manager canvas regardless of inherited portal color. A following reconciliation stage assigns every missing facility definition to every facility without altering its independent content. Facility definitions are copied into one persistent assignment per facility, including automatically through the database trigger and the root facility-creation transaction. Facility updates never change global definitions; reset restores the latest root-approved definition version and records an audit revision. Root-only global templates have no facility context.

Transactional email renders only Template Manager definitions. Patient registration uses the root-managed `welcome-patient` definition and root facility registration uses `welcome-facility`; newly created facility members and doctor schedules use the independent `welcome-member` and `work-schedules` assignments for the authorized facility. Root portal appointment notifications use the root-managed `network-appointment-reminder` definition, while operational portal notifications use only the `appointment-reminder` assignment owned by the active authorized facility. Only an active-facility administrator or staff member may trigger an operational notification, and only for a confirmed selected appointment. Delivery is deliberately best-effort for registration, membership, and schedule creation, so missing configuration, a missing template, or provider failure cannot undo the successful domain change. Missing appointment templates prevent the explicitly requested notification; static source-code markup is not a delivery fallback.

The renderer supports only escaped variables, approved `if` blocks, and approved `each` collections from a declared data contract. It has no raw HTML variables, helpers, JavaScript, queries, network access, or filesystem access. Previews use fixture data; live contexts are constructed only after authorization.

Uploads use UUID storage names and database logical keys. Non-template files are stored under `src/public/uploads/files`; template assets are stored under `src/public/uploads/templates`. The server verifies bounded file signatures, MIME/extension agreement, size and active-file quotas before storing content. It atomically renames a temporary upload when its storage is on the same volume and uses copy-then-remove only when the filesystem reports a cross-volume move (`EXDEV`). Managed-file delivery first resolves a database record and requires the owner, root, or a per-file recipient grant; root may access every file. Root may grant a download permission to any active network account without facility context, while an operational grant requires both an authorized active facility and an eligible recipient. A successful grant or revoke is not rolled back when its secondary inbox/realtime notification fails. The API uses `private, no-store`. Public template images are the narrow exception: only administrators and root users may upload them to the template bucket, and the dedicated asset route delivers every image in that bucket inline without authentication so saved template HTML can render it, including older template assets with a legacy private access flag. JSON, JSONP, Office, and other browser-risky files force attachment and `nosniff`.

File removal is a soft delete: the API records `deleted_at` and `deleted_by_user_id`, then excludes that record from all normal list and download paths. Only root can list, restore, or review a deleted file. Permanent deletion is root-only and removes the stored content together with the database record; the portal requires an explicit confirmation before every destructive action and before downloading deleted content.

Allowed MIME categories are runtime policy stored in a persistent JSON file at `UPLOAD_POLICY_PATH`, not in the database. Default categories cover PDF, Word, OpenDocument text, RTF, Excel and OpenDocument spreadsheets, PowerPoint and OpenDocument presentations, CSV/TSV, TIFF scans, DICOM, XML clinical documents, HL7 v2 messages, and the existing image, text, JSON, video, and audio types. Root edits categories and MIME values through a validated, syntax-colored, line-numbered JSON editor with one fixed-height scroll surface rather than generic nested object fields. The API reports persistent policy storage as unavailable when the path is absent or points to a directory. Every accepted type has extension-specific content verification; ZIP containers are accepted only for the expected Office or OpenDocument package structures.

## Consequences

- Deployments must apply the template/file migration and ensure the managed upload directories and upload-policy storage are writable.
- Generated reports remain private in memory per ADR 0046 and are never uploaded as public files.
- File owners can grant and revoke individual download permissions. Lists separate owned files from files shared with the current user; sharing never grants deletion or ownership.
- Product teams must add a data contract before adding a template use case.
- Operational email delivery cannot read a root template or another facility's template assignment.
