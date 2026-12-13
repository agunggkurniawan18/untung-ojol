# 06: Scan screenshot riwayat ojol → Konfirmasi scan → simpan

**What to build:** Dari Beranda, driver memilih screenshot riwayat Gojek/Grab dari galeri. Aplikasi
mengirim gambar ke layanan vision, menerima baris transaksi, dan menampilkannya di layar **Konfirmasi
scan**: tiap baris bisa dicentang/dibatalkan, nominal dan kategorinya bisa dibetulkan, duplikat ditandai
dan tidak dicentang otomatis. Satu tombol menyimpan semua baris terpilih. Tidak ada yang tersimpan tanpa
persetujuan.

**Blocked by:** 02

**Status:** done

- [ ] Memilih gambar menampilkan loading yang jelas, lalu daftar draf; membatalkan tidak menyimpan apa pun
- [ ] Nominal `Rp 12.500`, `12500`, dan format bertitik semuanya terbaca benar; arah pemasukan/pengeluaran benar
- [ ] Baris yang `external_ref`-nya sudah ada, atau tanggal+nominal+judul sama, otomatis tidak tercentang dan diberi label "Sudah tercatat"
- [ ] Baris yang gagal dibaca tetap tampil dengan peringatan dan tidak tercentang
- [ ] Menyimpan N baris terpilih menulis semuanya dalam satu transaksi database
- [ ] Tanpa API key: pesan jelas + tombol menuju Pengaturan; tanpa internet: pesan offline; key salah: pesan 401/403
- [ ] Seluruh alur inti tetap bisa dipakai tanpa API key
- [ ] Unit test menutup normalisasi baris scan, fallback kategori, dan dedupe


## Result

Screenshot scan: pick image, downscale, Gemini structured output (with plain-text retry), draft normalisation, duplicate flagging, Konfirmasi scan screen, one-batch save. Explicit no-key/auth/rate/offline/empty states.
