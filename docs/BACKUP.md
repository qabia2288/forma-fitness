# Journal backups

Settings → Backup provides browser JSON download and file import with a preview and explicit Add records action. Native file export/import is explicitly unavailable; no native picker or sharing dependency was added.

Version 1 includes all completed workouts, all persisted diary days (nutrition, water, activity, check-ins), body-weight records and custom routine plans. It intentionally excludes active workouts, authentication, profile/goals/theme settings, outbox events, legacy game balances and mini-game results. It reads the full tables rather than the bounded summary lists.

The importer accepts only the forma-journal format and version 1, up to 8 MiB UTF-8. Runtime validation checks shapes, finite ranges, dates, known exercises, targets, references and duplicate identifiers. It reconstructs approved fields and discards unknown fields; exported workouts use a neutral userId, and imported workouts receive the current data scope's owner. Passwords/tokens and account session state are never queried or exported.

Restore is additive and transactional. Existing workout/plan IDs and diary/weight dates are skipped, without overwriting current records or merging partially populated dates. Counts represent top-level imported/skipped records. An active workout, changed account or a set-ID conflict aborts restoration. Web snapshot optimistic concurrency continues to protect against newer edits on another device. The file is unencrypted and the UI states this.

Validation: the current CI suite contains 65 tests (verified 2026-12-14). Focused backup tests cover including end-to-end export/import using real SQLite repositories, account isolation and ownership rebinding, duplicate import, preservation of existing weight, corrupt/oversized file rejection, unknown-field stripping and transactional conflict rollback. TypeScript and production build checked separately. Browser file-picker/download and visual interaction were not verified this turn: the required managed-preview control-browser capability is unavailable.
