# 09: Pengaturan — target, API key, export/import cadangan

**What to build:** Layar Pengaturan berisi target harian, pemasangan API key scan (disimpan aman, tidak
pernah ditampilkan utuh), nama model scan, tombol **Export** yang membagikan satu file JSON, tombol
**Import** yang memulihkan data dari file itu, dan versi aplikasi. Impor menolak file asing atau versi
yang tidak didukung tanpa merusak data yang ada.

**Blocked by:** 02

**Status:** done

- [ ] API key tersimpan di secure store, hanya bisa diganti/dihapus, dan tidak pernah masuk log
- [ ] Export menghasilkan file `untung-ojol-YYYY-MM-DD.json` yang bisa dibagikan ke aplikasi lain
- [ ] Import dari file hasil export memulihkan dompet, kategori, transaksi, shift, dan pengaturan
- [ ] File asing, JSON rusak, atau versi tak dikenal ditolak dengan pesan spesifik dan data lama utuh
- [ ] Banner "sudah lama tidak mencadangkan" muncul bila `last_export_at` lebih dari 7 hari
- [ ] Round-trip export → import menghasilkan saldo dan untung yang identik (unit test)


## Result

Pengaturan: target harian, scan API key in secure storage (masked), model, JSON export via share sheet, import with destructive confirmation and typed rejections, stale-backup banner.
