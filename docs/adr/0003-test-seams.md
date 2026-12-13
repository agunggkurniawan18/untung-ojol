# ADR-0003: Two test seams — pure domain core and a portable `Db` interface

Date: 2026-12-13
Status: accepted

## Context

There is no Android emulator on the build machine, so anything that needs a device is untestable
here. The expensive logic in this app is arithmetic about money (balances, untung, Rp/jam, jam emas),
parsing of scanned rows, and the SQL that feeds them. The screens are mostly composition.

## Decision

Keep two seams, and no more:

1. **`src/core/**` — pure TypeScript.** No React, no Expo, no I/O, no `Date.now()` inside; time is
   passed in. Money math, period bucketing, scan normalisation, dedupe, export/import validation.
   Tested with Vitest.
2. **`src/data/**` — SQL behind a minimal `Db` interface** (`exec`, `run`, `all`, `first`). Production
   binds it to `expo-sqlite`; tests bind it to `node:sqlite` (Node 22 ships it), so migrations and
   queries are exercised as real SQL.

Screens are not unit-tested in v1. Instead the whole app must typecheck and produce a Metro bundle
(`expo export -p android`) before a ticket is called done.

## Consequences

- Red-green TDD is practical for every rule that can be wrong about money.
- The `Db` interface must stay thin. If it grows into an ORM, the seam has failed.
- A regression that only shows up visually can still slip through; the bundle build is the safety
  net, and component tests can be added later without moving these seams.
