# 02: Catat transaksi manual — pemasukan, pengeluaran, cairkan

**What to build:** Driver bisa mencatat pemasukan dan pengeluaran dalam dua ketukan dari tombol `+`:
keypad angka besar dengan format rupiah hidup, chip kategori sekali sentuh, pemilih dompet, catatan
opsional, dan tanggal default hari ini. Mode ketiga, `Cairkan`, memindahkan uang dari Saldo Aplikasi ke
Tunai tanpa mengubah untung. Saldo kedua dompet tampil dan langsung berubah setelah disimpan. Daftar
transaksi hari ini muncul di Beranda dengan tombol hapus.

**Blocked by:** 01

**Status:** done

- [ ] Menambah pemasukan menaikkan saldo dompet yang dipilih dan menaikkan pemasukan hari ini
- [ ] Menambah pengeluaran menurunkan saldo dompet dan menurunkan untung hari ini
- [ ] `Cairkan` mengurangi Saldo Aplikasi, menambah Tunai, dan **tidak** mengubah pemasukan/pengeluaran/untung
- [ ] Nominal tidak bisa disimpan kalau nol atau kosong; tidak ada desimal
- [ ] Nominal tampil `Rp 1.250.000` saat diketik
- [ ] Transaksi tersimpan bertahan setelah aplikasi ditutup dan dibuka lagi
- [ ] Menghapus transaksi mengembalikan saldo dan untung ke nilai sebelumnya
- [ ] Unit test menutup: saldo turunan, cairkan bukan pemasukan, dan tanggal lokal saat insert


## Result

Quick-add modal (Pemasukan/Pengeluaran/Cairkan) with a big keypad, category chips, wallet picker, date stepper; manual entry through one batch insert path.
