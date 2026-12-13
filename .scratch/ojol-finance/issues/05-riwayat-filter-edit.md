# 05: Riwayat — dikelompokkan per hari, filter, cari, edit, hapus

**What to build:** Tab Riwayat menampilkan semua transaksi dikelompokkan per hari dengan untung harian di
kepala grup. Driver bisa memfilter berdasarkan jenis (Pemasukan/Pengeluaran/Cairkan), mencari lewat
catatan, membuka satu transaksi untuk diedit, dan menghapusnya dengan konfirmasi.

**Blocked by:** 02

**Status:** done

- [ ] Grup harian urut terbaru dulu, masing-masing menampilkan pemasukan, pengeluaran, dan untung hari itu
- [ ] Filter jenis dan pencarian catatan bisa dikombinasikan dan hasilnya benar
- [ ] Edit nominal, kategori, dompet, atau tanggal menyimpan hasil yang benar dan memperbarui saldo
- [ ] Mengubah tanggal memindahkan transaksi ke `local_date` yang baru
- [ ] Hapus meminta konfirmasi dan tidak bisa dibatalkan tanpa mencatat ulang
- [ ] Ribuan transaksi tetap responsif (daftar virtual, tidak memuat ulang seluruh tabel per render)
- [ ] Integration test menutup query filter/pencarian dan update tanggal lewat adapter `node:sqlite`


## Result

Riwayat tab: day-grouped SectionList, kind filter plus note search, per-day untung, empty state; pure filter/grouping helpers tested.
