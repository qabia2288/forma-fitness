# Architecture

Forma is a React Native / Expo / TypeScript fitness journal. The app supports a local guest journal and optional Supabase accounts.

## Runtime and state

- React Native and Expo provide the application runtime and platform integrations.
- Zustand holds UI/application state; it is not the durable source of truth.
- SQLite repositories own structured journal data and use transactions for writes.
- Shared domain logic is used across the native app and the web preview where supported.

## Storage and accounts

- Native builds keep the journal in on-device SQLite.
- Web guest data is stored locally in the browser using IndexedDB-backed storage.
- Signed-in web accounts use Supabase snapshots with row-level security (RLS) and revision checks.
- Account synchronization is not a full offline-first sync engine: there is no realtime transport or durable offline mutation queue.
- The web backup flow exports JSON. Native backup import/export is not currently available, and JSON backups are not encrypted.

See [AUTH.md](AUTH.md), [ACCOUNT-SYNC.md](ACCOUNT-SYNC.md), and [BACKUP.md](BACKUP.md) for the current behavior and limitations.

## Health integrations

- HealthKit and Health Connect are optional native integrations.
- Permissions are requested after the app explains the relevant data access.
- Health data is read/imported; the app does not write journal data back to the health platforms.
- Device-level permissions and compatibility still require testing on physical devices.

## Web preview

The web preview is a development/testing path. It uses a local preview server and substitutes supported storage/crypto adapters. It is not a production backend and must not be deployed as one.

## Reliability and release status

Automated tests cover selected domain and repository behavior. They do not replace physical-device testing, accessibility review, end-to-end account/sync testing, or store compliance review.

Known limitations and release checks are tracked in [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) and [RELEASE-BASELINE.md](RELEASE-BASELINE.md).
