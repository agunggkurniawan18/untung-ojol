# ADR-0002: Scan via cloud vision, always behind a confirmation screen

Date: 2026-12-13
Status: accepted

## Context

Recording transactions is where every finance app loses its user. The driver's transactions already
exist as text — inside the Gojek/Grab riwayat screen and on paper receipts — so scanning is the
feature that decides whether this app survives contact with a real workday.

Two ways to read an image:

1. **On-device OCR (ML Kit).** Needs a development build; the machine we build on has no Android SDK,
   so every iteration costs a cloud build. Reading a dense, coloured, scrolled app screenshot with
   raw OCR then reassembling rows into amounts, dates and order ids is parse work we would have to
   write and maintain ourselves.
2. **Cloud vision with a structured JSON response (Gemini Flash).** Understands the screenshot as a
   whole, returns typed rows, no native code, works in Expo Go. Costs one network round trip and
   requires an API key.

## Decision

Use cloud vision, called directly from the app with the driver's own API key held in
`expo-secure-store`. The model is asked for a strict JSON array of candidate rows; the app turns them
into **draf scan** and shows them on a **Konfirmasi scan** screen. Nothing is written until the
driver presses Save. Rows whose `external_ref` already exists — or whose day + amount + title
already exist — are pre-flagged as duplicates.

The parsing rules (amount normalisation, date resolution, direction, category guess, duplicate
detection) live in framework-free TypeScript, so they are unit-tested without network or device. The
network call is a thin adapter around them.

## Consequences

- Scan needs internet and a valid key; both failures must be visible, not silent.
- What leaves the phone is one image the driver chose, plus nothing else. No account, no history,
  no identifiers beyond the image.
- A personal API key inside a personal app is acceptable here. If this ever becomes multi-user the
  key must move behind a proxy — that is a new ADR, not a tweak.
- On-device OCR stays possible later: it would replace the adapter, not the domain rules.
