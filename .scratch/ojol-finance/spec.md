# Spec — Untung Ojol v1

Status: ready-for-agent · Feature slug: `ojol-finance` · Tracker: local markdown

## Problem Statement

Seorang driver ojek online bekerja 8–12 jam sehari dan uangnya bergerak cepat: order masuk ke saldo
aplikasi, tunai masuk ke tangan, lalu habis untuk bensin, kuota, makan, parkir, servis, dan setoran.
Yang dia rasakan sekarang:

- Dia tahu **berapa yang masuk**, tapi tidak tahu **berapa yang benar-benar tinggal**. Uang terasa
  habis walau ordernya ramai, karena bensin dan servis tidak pernah dihitung sebagai biaya kerja.
- Mencatat butuh waktu dan tangan: aplikasi keuangan biasa meminta kategori, akun, tanggal, catatan —
  enam ketukan untuk satu transaksi, dikerjakan sambil menunggu order. Akhirnya tidak dicatat.
- Transaksi online sebenarnya sudah tercatat di aplikasi ojol, tapi bentuknya screenshot dan riwayat
  yang panjang. Menyalinnya manual satu per satu terlalu mahal.
- Dia tidak punya cara menjawab pertanyaan yang paling berguna: **jam berapa kerja paling
  menghasilkan**, dan **apakah hari ini sudah cukup** dibanding target.

## Solution

Satu aplikasi Android, bahasa Indonesia, offline, tanpa login, yang menampilkan satu angka besar di
depan: **untung hari ini**. Di bawahnya target harian, saldo tunai dan saldo aplikasi, lalu daftar
transaksi hari ini.

Menambah transaksi = dua ketukan: tombol besar `+`, pilih Pemasukan/Pengeluaran/Cairkan, ketik
nominal di keypad besar, pilih kategori sekali sentuh, simpan. Kategori sudah berisi istilah ojol
(Bensin, Setoran, Kuota, Servis & Oli).

Transaksi online tidak disalin manual: driver memilih **screenshot riwayat** Gojek/Grab (atau memfoto
struk bensin/servis), aplikasi membacanya menjadi baris-baris transaksi, dan menampilkannya di layar
**Konfirmasi scan** untuk dicentang, dibetulkan, lalu disimpan sekaligus. Tidak pernah auto-simpan.

Manajemen waktu menyatu dengan uang, bukan kalender terpisah: satu tombol **Mulai shift** / **Stop**,
lalu **Rp/jam** dihitung otomatis, ditambah grafik **jam emas** yang menunjukkan jam mana yang paling
worth it.

## User Stories

1. Sebagai driver, saya ingin melihat untung hari ini sebagai satu angka besar, supaya saya langsung tahu kondisi hari ini tanpa menghitung.
2. Sebagai driver, saya ingin melihat pemasukan dan pengeluaran hari ini terpisah, supaya saya bisa memeriksa dari mana angka untung itu datang.
3. Sebagai driver, saya ingin menambah pemasukan dalam dua ketukan, supaya saya tetap mencatat walaupun sedang menunggu order.
4. Sebagai driver, saya ingin menambah pengeluaran dalam dua ketukan, supaya bensin dan parkir tidak lolos dari catatan.
5. Sebagai driver, saya ingin memilih kategori ojol sekali sentuh (Bensin, Servis & Oli, Kuota & Data, Parkir, Makan & Minum, Setoran, Cicilan, Cuci Motor, Lain-lain), supaya saya tidak mengetik apa pun.
6. Sebagai driver, saya ingin memasukkan nominal lewat keypad angka besar, supaya tidak salah ketik dan bisa dilakukan satu tangan.
7. Sebagai driver, saya ingin melihat nominal terformat `Rp 1.250.000` saat mengetik, supaya saya yakin jumlahnya benar sebelum menyimpan.
8. Sebagai driver, saya ingin menyimpan transaksi tanpa memilih tanggal (default hari ini), supaya alurnya tetap dua ketukan.
9. Sebagai driver, saya ingin mengubah tanggal transaksi kalau saya mencatat kemarin, supaya catatan yang telat tetap benar.
10. Sebagai driver, saya ingin melihat saldo Tunai dan saldo Aplikasi secara terpisah, supaya saya tahu berapa uang yang benar-benar ada di tangan.
11. Sebagai driver, saya ingin mencatat "Cairkan" saat menarik saldo aplikasi ke tunai, supaya perpindahan itu tidak dihitung sebagai pemasukan baru.
12. Sebagai driver, saya ingin aplikasi menolak "Cairkan" ke dompet yang sama, supaya saya tidak membuat data sampah.
13. Sebagai driver, saya ingin menetapkan target untung harian (default Rp 150.000), supaya saya tahu kapan hari ini sudah cukup.
14. Sebagai driver, saya ingin melihat sisa menuju target harian, supaya saya tahu perlu berapa order lagi.
15. Sebagai driver, saya ingin melihat ringkasan 7 hari terakhir sebagai strip kecil, supaya saya tahu apakah minggu ini lebih baik dari minggu lalu.
16. Sebagai driver, saya ingin memulai shift dengan satu tombol, supaya jam kerja saya tercatat tanpa saya pikirkan.
17. Sebagai driver, saya ingin menghentikan shift dengan satu tombol, supaya durasi kerja hari itu tersimpan.
18. Sebagai driver, saya ingin melihat durasi shift berjalan, supaya saya sadar sudah berapa lama saya di jalan.
19. Sebagai driver, saya ingin melihat Rp/jam dari shift berjalan, supaya saya bisa memutuskan lanjut atau pulang.
20. Sebagai driver, saya ingin shift yang sedang berjalan tetap berjalan walau aplikasi ditutup atau HP mati, supaya saya tidak kehilangan jam kerja.
21. Sebagai driver, saya ingin transaksi yang dicatat saat shift berjalan otomatis masuk ke shift itu, supaya Rp/jam-nya akurat.
22. Sebagai driver, saya ingin melihat riwayat transaksi per hari dikelompokkan, supaya saya bisa menelusuri hari tertentu.
23. Sebagai driver, saya ingin memfilter riwayat berdasarkan jenis (pemasukan/pengeluaran/cairkan), supaya saya cepat menemukan yang saya cari.
24. Sebagai driver, saya ingin mencari riwayat berdasarkan catatan, supaya transaksi lama bisa ditemukan lagi.
25. Sebagai driver, saya ingin mengedit transaksi yang salah, supaya saya tidak perlu menghapus lalu mencatat ulang.
26. Sebagai driver, saya ingin menghapus transaksi dengan konfirmasi, supaya salah tekan tidak merusak catatan.
27. Sebagai driver, saya ingin memotret atau memilih screenshot riwayat transaksi ojol, supaya transaksi online masuk tanpa saya ketik satu per satu.
28. Sebagai driver, saya ingin aplikasi membaca screenshot itu menjadi baris transaksi (tanggal, jam, nominal, arah, judul), supaya saya hanya perlu memeriksa.
29. Sebagai driver, saya ingin memfoto struk bensin/servis, supaya pengeluaran kertas juga tercatat.
30. Sebagai driver, saya ingin melihat hasil scan di layar Konfirmasi scan sebelum disimpan, supaya data yang salah tidak masuk.
31. Sebagai driver, saya ingin mencentang atau membatalkan centang tiap baris hasil scan, supaya saya bisa membuang baris yang salah baca.
32. Sebagai driver, saya ingin mengubah nominal dan kategori tiap baris hasil scan, supaya koreksi kecil tidak perlu mengulang scan.
33. Sebagai driver, saya ingin baris yang sudah pernah tercatat ditandai duplikat dan tidak dicentang otomatis, supaya saya tidak mencatat dua kali.
34. Sebagai driver, saya ingin menyimpan semua baris terpilih dalam satu kali simpan, supaya scan 20 order tidak berarti 20 ketukan.
35. Sebagai driver, saya ingin tahu kalau scan gagal karena tidak ada internet, supaya saya tidak menunggu tanpa kepastian.
36. Sebagai driver, saya ingin tahu kalau API key scan belum diisi dan diarahkan ke Pengaturan, supaya saya bisa memperbaikinya sendiri.
37. Sebagai driver, saya ingin bisa terus memakai aplikasi tanpa scan walaupun belum punya API key, supaya fitur opsional tidak memblokir fitur inti.
38. Sebagai driver, saya ingin melihat grafik jam emas (untung rata-rata per jam dalam sehari), supaya saya tahu jam berapa sebaiknya narik.
39. Sebagai driver, saya ingin melihat untung minggu ini dan bulan ini, supaya saya bisa menilai performa, bukan cuma perasaan.
40. Sebagai driver, saya ingin rata-rata untung per hari kerja, supaya target harian saya realistis.
41. Sebagai driver, saya ingin mengekspor semua data ke satu file JSON, supaya saya punya cadangan kalau HP hilang.
42. Sebagai driver, saya ingin mengimpor file JSON hasil ekspor, supaya data saya kembali setelah ganti HP.
43. Sebagai driver, saya ingin impor menolak file yang bukan format Untung Ojol, supaya data lama tidak rusak.
44. Sebagai driver, saya ingin aplikasi mengingatkan kalau sudah lama tidak mencadangkan, supaya saya tidak lengah.
45. Sebagai driver, saya ingin data saya tidak pernah dikirim ke mana pun kecuali gambar yang saya pilih untuk discan, supaya saya tenang soal privasi.
46. Sebagai driver, saya ingin aplikasi tetap berfungsi tanpa sinyal, supaya saya bisa mencatat di basement mall atau di jalan.
47. Sebagai driver, saya ingin tampilan gelap dengan kontras tinggi dan huruf besar, supaya terbaca di bawah matahari dan tidak menyilaukan malam.
48. Sebagai driver, saya ingin setiap layar kosong menjelaskan apa yang harus dilakukan, supaya aplikasi tidak terasa rusak saat pertama dibuka.
49. Sebagai driver, saya ingin aplikasi terbuka cepat walau sudah berisi ribuan transaksi, supaya tidak ada jeda saat saya mau mencatat.
50. Sebagai driver, saya ingin semua uang dalam rupiah bulat tanpa desimal, supaya angka tidak terlihat asing.

## Implementation Decisions

**Runtime & platform**

- Expo SDK 58 (React Native 0.88, React 19.3), Expo Router file routes under `src/app`, TypeScript strict, pnpm with `node-linker=hoisted`.
- Target: **Expo Go on Android**. Only Expo Go-bundled modules are allowed: `expo-sqlite`, `expo-secure-store`, `expo-image-picker`, `expo-image-manipulator`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-haptics`. No native code, no prebuild, no EAS build in v1.
- Dark-only UI (matching `userInterfaceStyle: "dark"`), high contrast, money at 40–48sp, tabular numerals, 44dp minimum touch targets, Indonesian copy everywhere.
- Verification gate per ticket: `tsc --noEmit`, `vitest run`, `expo lint`, and `expo export -p android` (proves the whole graph bundles without a device).

**Data model (SQLite, single file, `PRAGMA user_version` migrations)**

- `wallets(id TEXT PK, name TEXT, kind TEXT CHECK(kind IN ('tunai','saldo')), sort INT, archived INT DEFAULT 0, opening_balance INT DEFAULT 0)`. Seeded: `tunai` (Tunai), `saldo_aplikasi` (Saldo Aplikasi).
- `categories(id TEXT PK, name TEXT, direction TEXT CHECK(direction IN ('in','out')), icon TEXT, system INT, sort INT)`. Seeded per `CONTEXT.md`.
- `transactions(id TEXT PK, kind TEXT CHECK(kind IN ('income','expense','transfer')), amount INT NOT NULL CHECK(amount > 0), wallet_id TEXT NOT NULL, wallet_to TEXT, category_id TEXT, occurred_at INT NOT NULL, local_date TEXT NOT NULL, note TEXT, source TEXT CHECK(source IN ('manual','scan_screenshot','scan_receipt')), external_ref TEXT, shift_id TEXT, created_at INT NOT NULL)`.
  - `CHECK (kind <> 'transfer' OR (wallet_to IS NOT NULL AND wallet_to <> wallet_id))`
  - `CHECK (kind = 'transfer' OR wallet_to IS NULL)`
  - Partial unique index on `external_ref` where `external_ref IS NOT NULL`.
  - Index on `(local_date, occurred_at)` and on `shift_id`.
- `shifts(id TEXT PK, started_at INT NOT NULL, ended_at INT, note TEXT)` plus a partial unique index guaranteeing at most one open shift: `CREATE UNIQUE INDEX one_open_shift ON shifts(ended_at) WHERE ended_at IS NULL` is not expressible in SQLite (NULLs are distinct), so the invariant is enforced in the repository with a transaction and covered by a test.
- `settings(key TEXT PK, value TEXT NOT NULL)`: JSON-encoded `target_harian`, `gemini_model`, `last_export_at`, `opening_balance:<wallet>`.
- Money is integer rupiah everywhere. `local_date` is `YYYY-MM-DD` computed once from the device timezone at insert and never recomputed.

**Domain core (`src/core`, pure, clock injected)**

- `money`: `formatRupiah`, `formatRupiahShort` (`Rp 1,2 jt`), `parseRupiahText` (handles `Rp 1.250.000`, `1.250.000`, `1250000`, `Rp1,2jt`, `150rb`).
- `period`: `localDateOf(epochMs, tzOffsetMinutes)`, `startOfWeek`, `addDays`, `dayRange`, `monthRange`, `formatDayLabel` (`Hari ini`, `Kemarin`, `Sen, 12 Des`).
- `ledger`: `balances(transactions, wallets)` → per-wallet integer (income adds, expense subtracts, transfer moves), `summarize(transactions, range)` → `{ income, expense, untung, transferTotal, count }`, `dailySeries(transactions, days)` → array of per-day summaries, `hourlyUntung(transactions)` → 24 buckets.
- `shift`: `shiftDurationMs(shift, now)`, `shiftUntung(shift, transactions)`, `perHour(untung, durationMs)` (returns `null` under 10 minutes so we never show a wild number).
- `scan`: `normalizeScanRows(raw, ctx)` where `ctx = { today, tzOffsetMinutes, categories, wallets }` returns `ScanDraft[]` with `amount`, `kind`, `categoryId | null`, `occurredAt`, `localDate`, `title`, `externalRef`, `confidence`, `warnings[]`. Tolerant: unknown category → `Lain-lain` + warning; unparseable amount → row kept but `errors[]` set, defaulting to deselected.
- `dedupe`: `markDuplicates(drafts, existing)` flags a draft when its `externalRef` exists, or when day + amount + kind + normalized title all match an existing row.
- `backup`: `buildExport(snapshot)` → `{ app: 'untung-ojol', version: 1, exportedAt, wallets, categories, transactions, shifts, settings }`; `parseExport(json)` → validated snapshot or a typed error (`Bukan file Untung Ojol`, `Versi file tidak didukung`, `File rusak`).

**Data layer (`src/data`)**

- `Db` interface: `exec(sql)`, `run(sql, params)` → `{ changes }`, `all<T>(sql, params)`, `first<T>(sql, params)`, plus `transaction(fn)`.
- Production adapter wraps `expo-sqlite` (`openDatabaseAsync`, `withTransactionAsync`); test adapter wraps `node:sqlite` `DatabaseSync`.
- Repositories expose intent, not SQL: `listTransactions({from,to,kind,query,limit})`, `insertTransactions(rows)` (single SQL transaction, used by both manual save and scan save), `updateTransaction`, `deleteTransaction`, `walletBalances`, `getOpenShift`, `startShift`, `endShift`, `getSettings`, `setSetting`, `replaceAll(snapshot)` for import.
- No stored balance column: balances are always derived from transactions, so they cannot drift.

**Application state**

- One zustand store holds `wallets`, `categories`, `transactions` (loaded once, the dataset is personal-scale), `openShift`, `settings`, `status`. Derived values (untung, balances, Rp/jam) are computed through `src/core` in selectors, never stored.
- Writes go to SQLite first, then update the in-memory store with the returned rows; a failed write must surface an error and leave the UI unchanged.

**Scan pipeline (`src/services`)**

- Pick an image (`expo-image-picker`: library or camera), downscale to max width 1440 px, JPEG 0.85 via `expo-image-manipulator`, base64.
- `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `x-goog-api-key`, `generationConfig: { responseMimeType: 'application/json', responseSchema: {...} }` asking for `{ transactions: [{ date, time, amount, direction, title, order_id, confidence }] }`, plus prompt context: today's date, timezone offset, allowed category names, "return an empty array if unreadable".
- Default model `gemini-2.5-flash`, stored in settings so it can be changed without a release. If the API rejects the schema (400), retry once as plain text and extract the first JSON array from the response — API drift must not break scanning silently.
- Every row becomes a `ScanDraft`, passes through `dedupe`, and lands on **Konfirmasi scan**. Nothing is written before the driver presses `Simpan N transaksi`.
- Failure states are explicit and actionable: no key (link to Pengaturan), 401/403 (key salah), network (offline), unreadable (tidak ada transaksi terbaca).

**Screens**

- Tabs: **Beranda**, **Riwayat**, **Statistik**, plus a dominant `+` action opening the quick-add modal and a `Scan` entry from Beranda.
- Beranda: hero untung hari ini + target progress, row of wallet balances, shift card (Mulai/Stop, durasi, Rp/jam), today's transaction list, 7-day strip.
- Quick add: segmented Pemasukan / Pengeluaran / Cairkan, numeric keypad, amount display, category chips, wallet selector, optional note, save.
- Riwayat: grouped by day with per-day untung, filter by kind, text search.
- Statistik: jam emas bar chart (24 bars, pure RN views, no chart dependency), minggu/bulan summary, rata-rata per hari kerja.
- Pengaturan: target harian, API key scan, model, export, import, versi.

## Testing Decisions

- A good test asserts behaviour a driver can observe (untung, saldo, duplikat, Rp/jam), through the module's public interface. No assertions on internal fields, SQL text, or private helpers.
- Seams: `src/core/**` with Vitest (pure, injected clock), and `src/data/**` against `node:sqlite` using the same migrations and SQL as production. No component tests in v1.
- Priority cases:
  - Cairkan never changes pemasukan, pengeluaran, or untung, and moves both balances.
  - Balances equal a hand-computed ledger over a mix of income/expense/transfer, including negative Tunai.
  - `local_date` comes from insert-time timezone, and a transaction at 23:50 stays on its own day.
  - Rp/jam is `null` under 10 minutes of shift, and ignores money from other days.
  - Scan normalisation: `Rp 12.500`, `12500`, `12,5rb`, and `-Rp12.500` (expense) all resolve correctly; unknown category falls back to `Lain-lain`; an unparseable row is kept but flagged.
  - Dedupe catches an identical `external_ref` and the same day+amount+title, and does not flag two legitimate identical top-ups on different days.
  - Export → import round-trip reproduces the same balances; a foreign or wrong-version file is rejected with the typed error.
- Prior art: none yet — this is the first suite. It sets the pattern: `src/core/*.test.ts` beside the module, `src/data/*.test.ts` using the in-memory adapter.

## Out of Scope

- Cloud sync, accounts, login, multi-device, multi-driver.
- Push notifications or break reminders (would need a native module and permission flow).
- Reading bank/e-wallet push notifications or connecting to Gojek/Grab APIs.
- Budget per category, debt/installment tracking beyond the `Cicilan` expense category, savings goals.
- iOS-specific polish, tablet layout, web build.
- Automatic background sync of the shift timer, home-screen widgets.
- ML category suggestions beyond what the scan prompt returns.

## Further Notes

- The scan feature is the only network dependency. If the API key is absent, every other screen must still work perfectly — that is an explicit acceptance criterion, not a nicety.
- A wrong scan reading silently saved is worse than no scan. The confirmation screen is the feature; the OCR is an implementation detail.
- Export is the only backup. A gentle banner after 7 days without export is worth more than a settings checkbox nobody opens.
- The `Db` seam exists so migrations and money SQL are testable on a machine with no Android SDK. Keep it thin (see ADR-0003); if it starts looking like an ORM, stop.
