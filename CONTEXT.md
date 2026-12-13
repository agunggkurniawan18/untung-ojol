# CONTEXT — Untung Ojol

Personal finance tracker for an Indonesian ride-hailing (ojol) driver. Single user, one Android
phone, offline-first, Indonesian UI copy.

## What this product is for

Not "expense logging". The number that matters is **untung**: what is actually left after fuel,
setoran, and the running cost of the motorbike, divided by the hours worked. Every screen exists to
make that one number obvious and to make logging it take two taps.

## Glossary

Use these words exactly. Left column is the term as it appears in code and UI.

| Term | Meaning |
| --- | --- |
| **Untung** | Net profit for a period: `pemasukan − pengeluaran`. Transfers are never part of it. |
| **Pemasukan** | Money earned: order, tip, bonus. Increases a dompet. |
| **Pengeluaran** | Money spent: bensin, servis, kuota, setoran, makan. Decreases a dompet. |
| **Cairkan** | Move money from Saldo Aplikasi to Tunai. A transfer, **not** pemasukan. |
| **Dompet** | Where money currently sits. Two of them: `tunai` and `saldo_aplikasi`. |
| **Saldo Aplikasi** | Money still held by Gojek/Grab (belum cair). Real money, not yet in hand. |
| **Tunai** | Cash in hand. |
| **Shift** | A work session: start time, optional end time. Income recorded while a shift runs is attributed to it. |
| **Rp/jam** | `untung` for a shift divided by its duration in hours. The core efficiency number. |
| **Target harian** | The untung the driver wants per day. Default Rp 150.000, configurable. |
| **Jam emas** | Hours of the day with the highest average untung. Drives "kapan kerja paling worth it". |
| **Draf scan** | A transaction candidate extracted from a screenshot or receipt, not yet saved. |
| **Konfirmasi scan** | The screen where draf scan are checked, edited, deselected, then saved. Never auto-saved. |
| **external_ref** | Identifier of the source order/transaction from the scanned app. Used to refuse duplicates. |
| **Periode** | The day/week/month a summary covers. Days are local device days, `YYYY-MM-DD`. |

## Invariants

1. Money is stored as **integer rupiah**. No floats, no cents. IDR has no minor unit in practice.
2. Balances are **derived** from transactions on every read. No stored balance column, so no drift.
3. A transfer changes two dompet balances and contributes **zero** to pemasukan, pengeluaran, untung.
4. A transaction's `local_date` is fixed at insert time from the device timezone and never recomputed.
5. Nothing from a scan is written until the driver confirms it on the Konfirmasi scan screen.
6. Financial data never leaves the device except as a file the driver exports deliberately, or as an
   image the driver sends to the scan service.

## Categories (seeded)

Pemasukan: `Order Gojek`, `Order Grab`, `Tip & Bonus`, `Lain-lain`.
Pengeluaran: `Bensin`, `Servis & Oli`, `Kuota & Data`, `Parkir`, `Makan & Minum`, `Setoran`,
`Cicilan`, `Cuci Motor`, `Lain-lain`.

Categories are user-extendable later; the seeded set is the vocabulary the scan parser is allowed to
guess from.
