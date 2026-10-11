# Shared account diary

Both the browser and native account drivers now use the same Supabase forma_diaries snapshot row, guarded by ownership RLS. Native guests retain the existing on-device Expo SQLite file; browser guests retain IndexedDB. Account operations require connectivity on both platforms; no offline queue or realtime subscription is claimed.

The browser uses sql.js. Native account operations deserialize the cloud snapshot into a fresh isolated Expo SQLite in-memory connection, execute through a per-driver promise queue, serialize successful SQL transactions, and commit with the existing cloud revision comparison. A failed SQL transaction, offline cloud write or stale revision discards the temporary connection. No stale snapshot falls back to the previous on-device account file. Transport encoding uses portable byte/base64 functions rather than browser globals.

Returning to the foreground refreshes idle account stores. Settings has a manual Update from another device button and success/error feedback. Each repository operation already reads the current cloud snapshot. This is online consistency on reads and guarded writes, not automatic live updates while screens remain open.

Previous native account files remain intact. Settings → Backup → Transfer old phone records reads the old account-specific file directly, previews completed workouts/diary/weights/plans, then uses the existing additive import into the cloud account after user action. Existing IDs/dates are preserved, conflicts skipped, the source file retained, and active workouts/profile/game state explicitly excluded. Guest-to-account migration is not implemented.

Supabase metadata query confirmed RLS enabled, anonymous read denied, authenticated table access present and own-user SELECT/INSERT/UPDATE policies. No schema or access changes were needed. No real user's diary contents were inspected or modified during verification.

Validation: 60 tests passed. New tests exchange actual SQLite snapshots between native-style async and browser adapters, reject stale/offline transactions without retaining failed mutations, check serialized concurrent writes and portable transport at chunk boundaries. Repository tests use the Node platform driver; they do not simulate live authenticated Supabase sessions. Android JS/Hermes bundle export passed; web build/typecheck checked during publication. Actual Android/iOS device execution and signed-in two-device round trips remain unverified, as does the native legacy-file transfer UI. Managed browser preview was unavailable this turn.
