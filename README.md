# Forma

**A workout and fitness journal for recording training, nutrition, and personal progress.**

Forma is a React Native / Expo app with a web build. It focuses on making everyday logging straightforward: record a workout, keep a simple food diary, and review the entries you have actually made.

> **Project status:** Work in progress. This is not a store-ready release. Read [Known limitations](docs/KNOWN-LIMITATIONS.md) before relying on the app.

## Features

- **Daily overview:** selected day, recent activity, workout continuation, steps, water, food entries, and subjective check-ins.
- **Workout journal:** quick-start plans (Full Body, Upper Body, and Legs), exercise search across 38 exercises and 6 muscle groups, sets with weight and reps, rest timer, workout history, and editing or deleting sets.
- **Nutrition diary:** meals and snacks, calories, optional macronutrients, recently used foods, editing, and undo for deletions.
- **Progress:** recorded workouts, training activity summaries, and body-weight entries. The app does not label a body weight as “good” or “bad”.
- **Gym Rush:** an optional short arcade mini-game. Its score does not change workout records or recommendations.
- **Appearance and preferences:** light and dark themes, personal step and water goals, rest duration, and optional health-data import.
- **Health integrations:** read access to supported HealthKit / Health Connect data where configured and permitted. Health data is not a medical diagnosis.
- **Data storage:** SQLite-based journal storage, migrations, and repository tests. Web account and guest storage behavior is documented in [Authentication](docs/AUTH.md) and [Account sync](docs/ACCOUNT-SYNC.md).

## Screenshots and preview

Screenshots and preview assets are maintained in the `assets/` and `preview/` directories where applicable. The project is still being tested; do not treat screenshots or a successful web export as proof that every native device flow has been verified.

## Tech stack

- React Native 0.83
- Expo SDK 55
- React 19
- TypeScript
- SQLite / Expo SQLite
- Supabase authentication and web account storage
- Zustand and React Native Paper

## Getting started

### Requirements

- Node.js 22.13 or newer
- npm
- Android Studio and Android SDK for Android builds
- macOS and Xcode for iOS builds

### Install and validate

```bash
npm ci
npm run typecheck
npm test
```

### Run on Android

```bash
npm run android
npm start
```

### Run on iOS

On macOS with Xcode installed:

```bash
npm run ios
npm start
```

HealthKit and Health Connect require a native development or release build. Expo Go is not sufficient for those native integrations.

### Build the web version

```bash
npm run build
```

The static web export is written to `dist/`. For a local preview:

```bash
npm run preview:build
npm run preview:serve
```

The local preview server is for development, not a production backend.

## Configuration

The app uses public client-side Supabase configuration. You can provide it through:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

A publishable key is intended for client applications; it is **not** a substitute for server-side credentials. Never commit a Supabase service-role key, database password, SMTP credential, signing key, or other secret.

Review [docs/AUTH.md](docs/AUTH.md) before configuring authentication or deploying the web build. Public registration and password recovery require a properly configured email provider; do not disable email confirmation as a workaround.

## Project documentation

- [Authentication and hosting](docs/AUTH.md)
- [Account sync](docs/ACCOUNT-SYNC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Backup and restore](docs/BACKUP.md)
- [Dependency security audit](docs/DEPENDENCY-AUDIT.md)
- [Device test matrix](docs/DEVICE-TEST-MATRIX.md)
- [Gym Rush](docs/GYM_RUSH.md)
- [Known limitations](docs/KNOWN-LIMITATIONS.md)
- [Release baseline](docs/RELEASE-BASELINE.md)
- [Product decisions](docs/PRODUCT.md)

A Russian getting-started note is available in [START-HERE_RU.md](START-HERE_RU.md).

## Testing and CI

GitHub Actions runs the following checks on pushes to `main` and pull requests:

1. Install dependencies with `npm ci`.
2. Run TypeScript checks with `npm run typecheck`.
3. Run automated tests with `npm test`.
4. Build the web export with `npm run build`.

These checks do not replace testing on physical Android and iOS devices. See [docs/DEVICE-TEST-MATRIX.md](docs/DEVICE-TEST-MATRIX.md) for outstanding manual checks.

## Privacy and safety notes

- Health-related values are user-provided or imported from supported platform APIs; the app is not a medical device and does not diagnose conditions.
- The app does not prescribe diets or automatically increase training weights.
- Do not use the app as a substitute for professional medical advice.
- Review the platform permissions and the data-storage documentation before using real personal data.

## Open-source license

Forma is distributed under the [MIT License](LICENSE). Third-party assets and dependencies may have their own licenses; see the notices included with those materials and their upstream projects.

## AI-assisted development

The application code, interface, and original visual assets were created by the repository owner with assistance from OpenAI Codex. The repository owner is responsible for reviewing and maintaining the project. Third-party dependencies, fonts, and icon materials retain their own upstream licenses and notices.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before contributing and [SECURITY.md](SECURITY.md) before reporting a vulnerability. Before opening a pull request:

- explain the problem and expected behavior;
- include steps to reproduce bugs;
- add or update tests when behavior changes;
- run `npm run typecheck`, `npm test`, and `npm run build`.

Please do not include personal health data, credentials, or private account information in issues, screenshots, logs, or pull requests.
