# ADR-0001: Local-first SQLite, no backend, no accounts

Date: 2026-12-13
Status: accepted

## Context

The driver works on the street: patchy signal, a cheap Android phone, one user, and financial data
nobody else needs to see. A backend would mean accounts, hosting, a sync protocol, and a login
screen — all of it friction in front of the two-tap entry flow, and all of it a privacy liability.

## Decision

All data lives in an on-device SQLite database (`expo-sqlite`). There is no server, no account, no
sync and no telemetry. The driver backs up by exporting a JSON file and restores by importing one.
Data access goes through a small `Db` interface so the same SQL and migrations can run under
`node:sqlite` in tests (see ADR-0003).

## Consequences

- The app is fully usable with no network. Only the scan feature needs one.
- Losing the phone loses the data unless the driver exported recently. The export/import ticket is
  therefore not optional polish.
- Multi-device or multi-driver support would need a real migration plan later; nothing in the schema
  prevents it (all rows carry stable string ids).
