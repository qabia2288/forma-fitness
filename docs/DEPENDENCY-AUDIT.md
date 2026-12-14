# Dependency security audit

Last reviewed: 2026-12-14

## Result

The initial lockfile audit reported 26 advisories: 20 moderate, 5 high, and 1 critical.

A non-breaking `npm audit fix` refreshed semver-compatible transitive dependencies in `package-lock.json`. The resulting audit reported 19 advisories: 16 moderate, 3 high, and 0 critical. The lockfile refresh was verified with `npm ci`; the project CI separately runs typecheck, tests, and the web export.

## Why the remaining findings were not force-upgraded

The remaining findings are concentrated in the Expo / React Native toolchain, including the Expo CLI, Zod, and React Native build/code-generation dependencies. npm's suggested complete fixes require major framework changes (Expo 52 or React Native 0.89), which do not match this project's Expo SDK 55 / React Native 0.83 compatibility baseline.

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

GitHub Actions uploads the JSON audit report as a short-lived workflow artifact. The audit count is time-sensitive and should be rechecked before each public release.
