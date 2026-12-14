# Dependency security audit

Last reviewed: 2026-12-14

## Result

The initial lockfile audit reported 26 advisories: 20 moderate, 5 high, and 1 critical.

A non-breaking `npm audit fix` refreshed semver-compatible transitive dependencies in `package-lock.json`. The resulting audit reported 19 advisories: 16 moderate, 3 high, and 0 critical. The lockfile refresh was verified with `npm ci`; the project CI separately runs typecheck, tests, and the web export.

## Why the remaining findings were not force-upgraded

The remaining findings are concentrated in the Expo / React Native CLI, build, and code-generation dependency tree, including @expo/cli, Zod, @react-native/dev-middleware, glob, and minimatch. npm audit flags them in the installed dependency graph; this does not by itself establish that each vulnerable path is bundled into the shipped app, so assess the affected tool usage rather than assuming zero exposure. npm's suggested fixes are incompatible with this baseline: Expo 52.0.49 is an older SDK line than this project's Expo SDK 55, while React Native 0.89.0 is a major jump from 0.83.2. The remaining high findings also include Zod <4.6.6, while the current Expo CLI dependency expects Zod 3.x. Applying these as blanket overrides or downgrades could break the Expo toolchain.

Do not run `npm audit fix --force` as a blanket release fix. Reassess the advisories when compatible Expo and React Native patches are available, and validate any targeted override against native builds and device behavior.

## Rechecking

Run:

```bash
npm ci
npm audit
npm run typecheck
npm test
npm run build
```

GitHub Actions uploads the JSON audit report as a short-lived workflow artifact and fails the build if any critical advisory is present. High and moderate findings remain visible in the artifact for maintainer review. The audit count is time-sensitive and should be rechecked before each public release.
