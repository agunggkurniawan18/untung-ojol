# 01: Fondasi aplikasi — shell, tema, database lokal, seam uji

**What to build:** Aplikasi bisa dibuka di Expo Go, membuat database lokalnya sendiri, dan menampilkan
kerangka navigasi bertema gelap dengan tab Beranda / Riwayat / Statistik, tombol `+` besar, serta layar
kosong yang jujur ("Belum ada transaksi hari ini"). Semua dompet dan kategori ojol sudah ter-seed saat
database pertama kali dibuat, dan data bertahan setelah aplikasi ditutup.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] `pnpm install`, `npx tsc --noEmit`, `npx expo export -p android` semuanya hijau
- [ ] Database dibuat dengan migrasi `user_version`; membuka aplikasi dua kali tidak menduplikasi seed
- [ ] Dompet `tunai` dan `saldo_aplikasi` serta 13 kategori dari `CONTEXT.md` ada setelah migrasi
- [ ] Navigasi tab + route modal `+` bisa dibuka dan ditutup tanpa error
- [ ] Tema gelap kontras tinggi terpusat di satu modul token (warna, spasi, tipografi, radius)
- [ ] `pnpm test` berjalan dan minimal memverifikasi migrasi + seed lewat adapter `node:sqlite`


## Result

Expo SDK 58 + expo-router shell, dark theme tokens, SQLite via a portable Db seam, migrations + seed, tab navigation, 81 unit/integration tests.
