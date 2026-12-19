This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Agent skills

### Issue tracker

Issues live as GitHub issues on `agunggkurniawan18/untung-ojol`, operated with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` at the root plus `docs/adr/`. See `docs/agents/domain.md`.

## Project shape

`Untung Ojol` — offline-first finance tracker for an Indonesian ojol driver. Read `CONTEXT.md`
before touching money logic: the glossary (untung, cairkan, dompet, shift, draf scan) is load-bearing.

- `src/core/` — pure domain. No React, no Expo, no I/O, no ambient clock. Unit-tested with Vitest.
- `src/data/` — SQL and migrations behind a `Db` interface; production uses `expo-sqlite`, tests use
  `node:sqlite`.
- `src/app/` — Expo Router screens only.
- `src/ui/` — presentational components and theme tokens.
- `src/services/` — I/O adapters (scan HTTP, secure storage, file export).

Money is integer rupiah. Balances are derived, never stored. See `docs/adr/`.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

This project uses **pnpm** (`.npmrc` sets `node-linker=hoisted` for Metro compatibility).

```bash
pnpm install
npx expo install <package>  # ALWAYS use instead of pnpm add for Expo packages — resolves SDK-compatible versions
npx expo start              # dev server
npx tsc --noEmit            # typecheck
pnpm test                   # vitest (core + data)
npx expo lint               # lint
npx expo-doctor             # dependency/config diagnosis
npx expo export -p android  # JS bundle gate; no Android SDK needed
```

Run typecheck, tests, and lint before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `npx eas-cli@latest <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`. This machine has no Android SDK, so the practical path is EAS Build.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
