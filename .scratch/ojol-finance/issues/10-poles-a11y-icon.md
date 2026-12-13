# 10: Poles — empty state, aksesibilitas, ikon & splash

**What to build:** Semua layar punya keadaan kosong, loading, dan error yang menjelaskan langkah
berikutnya. Teks tetap terbaca di bawah matahari (kontras ≥ 4,5:1), target sentuh ≥ 44dp, dan angka uang
memakai angka tabular agar tidak bergeser. Ikon adaptif Android, splash, dan nama aplikasi "Untung Ojol"
terpasang rapi.

**Blocked by:** 03, 04, 05, 06, 07, 08, 09

**Status:** ready-for-agent

- [ ] Setiap layar punya empty state yang memberi aksi, bukan teks kosong
- [ ] Semua elemen interaktif punya label aksesibilitas yang bermakna dalam bahasa Indonesia
- [ ] Kontras teks utama dan angka uang lolos pemeriksaan manual
- [ ] Tidak ada layout yang pecah pada lebar 360dp dan pada font scale 1.3
- [ ] Ikon adaptif, splash, dan nama aplikasi sesuai `app.json`; tidak ada aset demo Expo tersisa
- [ ] `tsc --noEmit`, `pnpm test`, `npx expo lint`, dan `npx expo export -p android` hijau
