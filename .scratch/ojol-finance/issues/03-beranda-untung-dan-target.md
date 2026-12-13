# 03: Beranda — untung hari ini, target harian, strip 7 hari

**What to build:** Beranda menjawab "hari ini gimana?" dalam satu pandangan: angka untung hari ini
sangat besar, progres menuju target harian (default Rp 150.000, bisa diubah), pemasukan dan pengeluaran
sebagai dua angka pendukung, strip 7 hari terakhir, dan daftar transaksi hari ini.

**Blocked by:** 02

**Status:** done

- [ ] Angka untung = pemasukan − pengeluaran hari itu, dan berubah langsung setelah transaksi disimpan/dihapus
- [ ] Target harian bisa diubah dan progres menampilkan sisa atau kelebihan ("Lebih Rp 25.000 dari target")
- [ ] Hari tanpa transaksi menampilkan nol yang jelas, bukan layar kosong
- [ ] Strip 7 hari menampilkan untung per hari dan hari ini ditandai
- [ ] Format rupiah konsisten di seluruh kartu (`Rp 1.250.000`, tanpa desimal)
- [ ] Unit test menutup `summarize` dan `dailySeries`, termasuk hari kosong dan transisi bulan


## Result

Beranda hero: untung hari ini, target harian progress, masuk/keluar, 7-day strip, today list, honest empty state.
