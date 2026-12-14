# Forma — authentication and web hosting

Supabase project: Forma (`bztmfmtjhibefdeelkce`), eu-central-1.

## Web implementation

The public web export is a static Expo React Native Web app. It does not call `/api/preview` or rely on a developer computer. The welcome screen offers registration, login, and device-local guest mode. Supabase manages Email/Password registration, confirmation, session persistence/refresh, logout and password recovery. Web email requests explicitly redirect to the current origin. PKCE is preserved: open email links in the same browser, or confirm the email and sign in manually elsewhere.

Authenticated web and native diaries are stored in `public.forma_diaries`. Each row contains an owned SQLite snapshot encoded as base64, a revision and timestamp. RLS permits authenticated users to SELECT/INSERT/UPDATE only their own `auth.uid()` row; anonymous users have no table permissions. User-editable metadata never grants access. The publishable key is public; service-role keys, SMTP credentials and database passwords are absent.

The browser uses sql.js 1.14.1 to run the existing validated repositories and transactions. Every operation reads the latest snapshot. Read-only transactions do not upload. Writes use compare-and-swap on revision, preventing silent overwrites between devices. A conflict is reported and the user refreshes before retrying. A failed upload is never reported as saved. Per-account queues, generation guards and remounted UI prevent stale responses from populating another profile. Workouts, diary, weight, routines and game records share this storage. There is an 8 MiB encoded snapshot limit per account; this is an initial per-user storage design, not a normalized analytics backend.

Guests use their own browser's IndexedDB or on-device SQLite and never access a shared guest server database. No automatic import from legacy preview SQLite or guest records occurs. Native accounts use isolated in-memory Expo SQLite transactions against the same cloud snapshot; auth sessions remain in SecureStore. Old account-specific phone files can be imported additively after an explicit action in settings. See ACCOUNT-SYNC.md for online requirements and verification limits.

## Hosting and configuration

`npm ci`, `npm run typecheck`, `npm test`, `npm run build`.

The build copies the pinned sql.js WASM engine into `dist`; all static assets are hosted together. `.openai/hosting.json` identifies the Sites project and `dist` export. The production origin is `https://forma-fitness.calmfly4.chatgpt.site`.

On 2026-10-09, the authenticated dashboard was updated and verified: Site URL is `https://forma-fitness.calmfly4.chatgpt.site/`; the same exact redirect was added to the allowlist; localhost remains a development callback. Minimum password length is 12 and email confirmation stays enabled.

## Remaining email setup

Custom SMTP has not been configured. Default Supabase SMTP only sends to organization-member addresses, so arbitrary visitors cannot complete registration or recovery until a mail provider is connected. Do not disable confirmation to bypass this. Configure sender/domain and SMTP credentials in the dashboard, then test registration, email link, login, recovery and logout using a controlled address outside the organization. Never send credentials in chat.

## Verification

TypeScript and the current 65-test CI suite pass (verified 2026-12-14). Earlier test-count references in this document describe historical checkpoints, not the current suite. Tests include persistence through reload, atomic rollback on failure, and two-device revision conflicts. The live database confirms RLS is enabled, three ownership policies exist, and anonymous SELECT is denied. Supabase security advisor reports no missing RLS; leaked-password protection is a paid-plan feature still disabled. Actual public registration and recovery email delivery remain blocked on SMTP. Signed-in browser synchronization still requires an end-to-end test with a user-controlled account.
