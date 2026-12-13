# 04: Shift — mulai/stop, durasi berjalan, Rp/jam

**What to build:** Satu tombol `Mulai shift` di Beranda memulai sesi kerja. Selama berjalan, durasi dan
Rp/jam terlihat dan terus diperbarui. `Stop` menutup shift. Transaksi yang dicatat selama shift berjalan
otomatis masuk ke shift itu, dan Rp/jam dihitung dari untung shift dibagi durasinya. Shift yang sedang
berjalan selamat dari aplikasi ditutup atau HP mati.

**Blocked by:** 02

**Status:** done

- [ ] Hanya boleh ada satu shift terbuka; memulai shift kedua ditolak dengan pesan jelas
- [ ] Durasi berjalan tanpa harus menutup aplikasi (tick per menit cukup)
- [ ] Rp/jam = untung shift / jam; menampilkan `—` bila durasi < 10 menit
- [ ] Transaksi dari hari lain tidak ikut terhitung walau tercatat saat shift
- [ ] Setelah stop, ringkasan shift (durasi, untung, Rp/jam) tetap terlihat di Beranda
- [ ] Unit test menutup perhitungan durasi, atribusi shift, dan ambang 10 menit


## Result

Shift start/stop on Beranda, live duration, Rp/jam with the 10-minute floor, last shift summary, one-open-shift invariant tested.
