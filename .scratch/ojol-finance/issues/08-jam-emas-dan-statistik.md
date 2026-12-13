# 08: Statistik — jam emas, minggu/bulan, rata-rata per hari kerja

**What to build:** Tab Statistik menunjukkan jam emas: 24 batang untung per jam dalam sehari, sehingga
driver tahu jam berapa kerja paling menghasilkan. Di bawahnya ringkasan minggu ini dan bulan ini, serta
rata-rata untung per hari kerja (hari yang ada pemasukannya).

**Blocked by:** 04, 05

**Status:** done

- [ ] Grafik 24 jam memakai lebar relatif terhadap jam terbaik dan menandai jam terbaik
- [ ] Transaksi tanpa jam (mis. hasil struk) tidak mengacaukan grafik
- [ ] Ringkasan minggu dan bulan memakai awal minggu Senin dan batas bulan kalender lokal
- [ ] Rata-rata per hari kerja membagi dengan jumlah hari yang punya pemasukan, bukan jumlah hari kalender
- [ ] Bulan tanpa data menampilkan empty state yang menjelaskan, bukan grafik nol tanpa konteks
- [ ] Unit test menutup bucketing per jam, batas minggu/bulan, dan pembagi hari kerja


## Result

Statistik tab: minggu/bulan switch, jam emas chart with best-hour callout, average untung per working day, empty state when a period has no income.
