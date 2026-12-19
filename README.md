# Untung Ojol

Offline-first finance tracker for an Indonesian ojek online driver. One number matters: **untung** —
what is left after bensin, setoran, and the running cost of the bike, divided by the hours worked.

![The app screens](docs/preview/screens.png)

Read `CONTEXT.md` first: the glossary (untung, cairkan, dompet, shift, draf scan) is load-bearing.
Decisions live in `docs/adr/`. Work is tracked in [Issues](https://github.com/agunggkurniawan18/untung-ojol/issues).

## Run it on an Android phone

The app depends on a native OCR module (ML Kit), so **Expo Go cannot run it**. Build an APK and
install that:

```bash
pnpm install
npx eas-cli@latest build --profile preview -p android   # produces an installable APK
```

No Android SDK or Xcode is needed locally — EAS builds in the cloud. See `eas.json`.

## Scan

Scanning screenshots and receipts either runs on the device or calls a vision model from the phone
with your own key. Four providers are supported, switchable in Pengaturan:

- **Di HP** — ML Kit text recognition on the device. No key, no account, no internet, image never
  leaves the phone. Lower accuracy than a vision model; the confirmation screen is mandatory.
- **Gemini** (`gemini-2.5-flash`) — free daily quota. Key from Google AI Studio.
- **Gratis (OpenRouter)** — same OpenAI-compatible shape, free vision models such as
  `nvidia/nemotron-3.5-super-vl:free`. Key from `openrouter.ai/keys`, daily rate limit, no cost.
- **DeepSeek** (`deepseek-flash`) — OpenAI-compatible, image via base64 `image_url`, billed per use.
  Key from `platform.deepseek.com`.

1. Open **Pengaturan → Layanan scan**, pick the provider.
2. Paste that provider's key in **API key** (stored in `expo-secure-store`).
3. From Beranda, tap **Scan riwayat ojol**, pick a screenshot of Gojek/Grab riwayat, then check the
   drafts on **Konfirmasi scan** before saving.

Everything else works with no key and no internet.

## Commands

```bash
pnpm test                   # vitest: pure core + real SQL through node:sqlite
npx tsc --noEmit            # typecheck
npx expo lint               # lint
npx expo export -p android  # bundle gate, no device or SDK required
```

## Export

- **JSON** (`Pengaturan → Export / bagikan cadangan`) is the full backup: wallets, categories,
  transactions, shifts, settings. Import restores it wholesale.
- **Excel** (`Pengaturan → Export ke Excel (.xlsx)`) is for reading and reporting: sheet
  `Transaksi` (one row per transaction, amounts as real numbers with a rupiah format, expenses
  negative, cairkan marked as a transfer) and sheet `Ringkasan Harian` (income, expense, untung,
  cairkan, count per day, plus a TOTAL row). Opens in Excel, LibreOffice, and Google Sheets.

The workbook is written by a small OOXML generator in `src/core/export` (zip via `fflate`), so
there is no native module and no server involved.

## Shape

| Path | Holds |
| --- | --- |
| `src/core/` | Pure domain: money, periods, ledger, shift, scan normalisation, dedupe, backup. No React, no I/O, clock injected. |
| `src/data/` | Migrations and SQL behind a small `Db` interface; `expo-sqlite` in the app, `node:sqlite` in tests. |
| `src/services/` | I/O adapters: Gemini vision, image prep, secure key, file export/import. |
| `src/state/` | Zustand store (ledger + scan drafts). |
| `src/ui/` | Theme tokens, primitives, parts, the transaction form. |
| `src/app/` | Expo Router screens only. |

Money is integer rupiah. Balances are derived from transactions on every read, never stored.

## License

MIT — see [LICENSE](LICENSE).
