# ADR-0004: On-device OCR as a keyless scan provider

Date: 2026-12-13
Status: accepted

## Context

Cloud scanning needs an account and a key. The driver may not have — or want — a Gemini, DeepSeek
or OpenRouter account, and a scan feature that silently requires one is a scan feature that never
gets used. ML Kit ships a bundled on-device text recogniser on Android, and the project now builds
installable APKs through EAS, so a native module is no longer a blocker the way it was in ADR-0002.

## Decision

Add `ondevice` as a fourth scan provider, selected in Pengaturan and labelled "Di HP":

- `@infinitered/react-native-mlkit-text-recognition` (an Expo module, ML Kit `text-recognition`
  16.0.1, fully offline) reads the image on the phone. No key, no network, image never leaves the
  device.
- A pure module (`src/core/scan/ocr`) turns OCR lines into transaction candidates: cluster lines
  into horizontal bands, attach amount-less bands to the nearest amount band below them (title
  above amount), then pull amount, time, date and title out of each band with validated regexes.
- The result feeds the exact same pipeline as cloud scan: `normalizeScanRows` → `markDuplicates` →
  Konfirmasi scan. Nothing is saved before confirmation.
- Receipts return a single expense row, preferring a line containing `TOTAL`/`JUMLAH`, otherwise
  the largest amount on the page.

## Consequences

- A driver without any API account can still scan, offline, for free.
- Accuracy is lower than a vision model: numbers and times are usually right, titles get truncated,
  and dense layouts can merge rows. The confirmation screen is what makes this safe, and the copy
  says so plainly.
- The app now contains native code, so Expo Go no longer runs it; development and testing happen on
  EAS preview APKs. That trade is worth it for a keyless path.
- The parsing rules are pure and unit-tested, so tuning for another app's layout is a test + a
  small heuristics change, not a rewrite.
