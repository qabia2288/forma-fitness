# Contributing to Forma

Thank you for considering a contribution.

## Before opening an issue

- Search existing issues for the same problem or request.
- Include the app version, platform, device/OS version, and clear reproduction steps.
- Describe expected and actual behavior.
- Remove personal information from screenshots and logs.

## Development setup

Requirements: Node.js 22.13 or newer and npm.

```bash
npm ci
npm run typecheck
npm test
npm run build
```

Android development also requires Android Studio and the Android SDK. iOS development requires macOS and Xcode. HealthKit and Health Connect need native development or release builds; Expo Go is not sufficient.

## Pull requests

- Keep changes focused and explain the user-visible impact.
- Add or update tests for behavior changes.
- Update documentation when storage, authentication, permissions, or backup behavior changes.
- Do not commit `.env` files, credentials, signing keys, real user data, or health records.
- Do not weaken Supabase RLS or disable email confirmation to make a test pass.
- Report which checks you ran and any device checks that remain outstanding.

## Scope

Forma is a work in progress. Check [Known limitations](docs/KNOWN-LIMITATIONS.md) before proposing work that depends on unsupported sync, native backup, or health-platform behavior.
