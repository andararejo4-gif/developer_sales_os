# Rencana penyesuaian tampilan mode sederhana

Status: audit kode lintas role dan pengamatan live SE; pemeriksaan visual role lain belum dilakukan. Acuan produksi: `hades`, frontend `/var/www/developer-sales-os/`. Kode lokal perlu dibandingkan dengan versi live sebelum implementasi.

## Acuan desain yang tersedia

- `src/index.css`: `se-mobile-header-wash` memakai lapisan radial dan gradasi hijau; `se-m3-hero` memakai gradasi hijau gelap; `se-clay-card` dan `se-clay-tile` memakai permukaan putih, border tipis, highlight dan bayangan lembut; `se-clay-cta` untuk aksi utama. Glass dibatasi untuk navigasi, top bar dan elemen fokus.
- `MobileBottomNav.tsx`: dock mengambang dengan safe area dan indikator aktif digunakan kedua mode. Jumlah dan isi item bergantung role; item tengah Pipeline mendapat perlakuan khusus bila ada lima item.
- `GlassySidebarNavHost.tsx` dan `SimpleSidebarNav.tsx`: shell serta ikon 3D sudah dipakai; verifikasi perilaku indikator aktif dan accordion pada kedua mode.
- `SimpleAttendancePage.tsx`: contoh halaman sederhana yang sudah memakai hero dan kartu clay. Ini bukan bukti semua halaman lain sudah selaras.

## Pemetaan role dan halaman prioritas

| Role | Navigasi mobile sederhana | Area yang perlu diaudit |
| --- | --- | --- |
| SE | Beranda, Rute, Pipeline, Absen, Lainnya | Pipeline sederhana, KPI & Laporan, FieldOps dengan GPS dan Log Call, menu Lainnya |
| TL | Beranda, Absen, Pipeline, Tim, Lainnya | Pipeline sederhana, absensi sederhana, Tim dan laporan |
| SM / Sales Manager | Dasbor, Tim, Pipeline, Komisi, Lainnya | Pipeline, Tim, laporan dan komisi; periksa normalisasi role `SALES_MANAGER` karena kondisi beberapa halaman menyebut `SM` |
| Admin / IT / Direksi | Hari Ini, Pricelist, Brosur, Lainnya | Beranda, berkas dan pembayaran, unit, pengguna dan menu Lainnya |
| Digital Marketing | Analitik, Bank Konten | `SimpleDmPages.tsx`; pastikan navigasi Bank Konten membuka halaman yang dimaksud |
| Sales Partner | Hari Ini, Lead, Brosur, Lainnya | Portal, Pipeline, pricelist, brosur dan menu Lainnya |
| Referral Partner / Clipper / Landowner | Hari Ini, Brosur, Surat Cinta, Lainnya | Portal masing-masing, konten dan menu Lainnya; bandingkan dengan navigasi desktop |

`SUPERADMIN` dan `SUPERADMIN_IT` punya konfigurasi navigasi sederhana, tetapi tidak tercantum dalam `SIMPLE_LAYOUT_ROLES`; jangan anggap mode sederhana aktif untuk keduanya tanpa memeriksa alur autentikasi dan normalisasi role.

## Kesenjangan awal dari kode

### Pengamatan live SE — 23 Desember 2026

- Pada viewport 390×844, beranda sederhana sudah menampilkan background gradasi hijau, kartu ringkasan lembut dan dock glass. Pipeline sederhana menggunakan panel dan kartu dengan garis lebih tegas; tombol `Input Lead Baru` terbungkus tiga baris di antara aksi lain.
- Pipeline lanjutan pada viewport yang sama menampilkan header dengan ikon dan badge, tombol yang tersusun menurut ruang tersedia, serta ringkasan dalam grid dua kolom. Kartu sederhana tetap membutuhkan aksi Detail, Pindah Tahap, Chat WA dan Telepon; pertahankan informasi dan alurnya saat menyesuaikan visual.
- `Lainnya` SE membuka sheet dengan fitur dan akun. Status aktif dock, daftar pipeline dan muat halaman terlihat; belum memverifikasi aksi yang mengubah data, dark mode, setiap state maupun role lain.
- Membuka `/pengaturan` langsung mengarah ke dashboard mode lanjutan pada sesi ini; mode sederhana dikembalikan lewat sidebar. Perilaku ini perlu ditelusuri sebelum menyimpulkan penyebab atau mengubah navigasi.
- Prioritas SE: rapikan tata letak aksi pada lebar kecil; selaraskan permukaan, radius, bayangan dan hirarki header/kartu dengan pola lanjutan; periksa agar dock tidak menutup aksi terakhir saat scroll.
- Pemeriksaan lanjutan 390×844: sheet `Lainnya` memakai latar putih ke hijau, ikon 3D dalam grid tiga kolom dan area scroll. KPI & Laporan memakai panel dengan border tegas, dua tab yang terbungkus dua baris dan formulir kanal dua kolom; state daftar posting kosong terlihat. Tab dapat berpindah tanpa menyimpan data.
- Absensi membuka `FieldOpsModal` dengan hero gelap, tiga tab Absensi, GPS & Foto dan Log Call; ketiganya dapat dibuka. Header masih menyebut AI Guide meski tab yang terlihat hanya tiga; cek ketepatan label dan kondisi `hideAiGuide` sebelum mengubah teks. GPS, kamera, check-in dan pencatatan tidak dijalankan.
- Dark mode Pipeline terlihat memakai permukaan gelap dan mempertahankan struktur; sebagian tombol terlihat cokelat/hijau tua. Evaluasi kontras terukur dan konsistensi status masih diperlukan. Tema terang dikembalikan setelah pemeriksaan.

1. `SimplePipelinePage.tsx` dan `SimpleDmPages.tsx` memakai header/kartu `bg-white border-2 border-warmborder`; bandingkan terhadap permukaan clay dan hero mode lanjutan sebelum mengganti.
2. Audit `SimpleSeKpiAndReportPage.tsx`, `SimpleCommissionCrudPage.tsx`, `SimpleLeadWizardModal.tsx`, dan halaman bersama yang dibuka dari mode sederhana: hierarki kartu, judul, tombol, form, modal, loading, kosong dan error.
3. Desktop memakai `getUxNavForRole`; mobile memakai `SIMPLE_NAV_BY_ROLE`. Susunan dan label tidak selalu sama: contohnya SE punya Rute di dock mobile, sementara desktop menampilkan KPI & Laporan sebagai menu utama. Catat apakah perbedaan memang disengaja sebelum mengubah navigasi.
4. SE memakai `FieldOpsModal`, TL memakai `SimpleAttendancePage`; jangan menyatukan keduanya tanpa memetakan GPS, foto, log panggilan dan hak akses.
5. Kelas forest dibatasi selector tema; pastikan diterapkan di semua role dan dark mode sebelum memakai ulang kelas desain.

## Hasil pemeriksaan kode lintas role

Pemeriksaan lanjutan: beranda TL, SM dan role lain memakai `TodayPage` dan `TaskCard`; permukaan ringkasan diselaraskan dengan clay dan target sentuh aksi tugas diperbesar. Indikator dock diperbaiki untuk Rute SE, portal Landowner dan halaman yang berada di Lainnya. Pilihan aktif pada halaman sederhana diselaraskan ke warna hijau; dialog Bank Konten dibatasi tingginya agar bisa discroll. Audit ini berbasis kode dan bukan bukti visual seluruh kombinasi role, tema dan kondisi data.

| Cakupan | Komponen dan pola yang ditemukan | Arah penyesuaian |
| --- | --- | --- |
| Semua role sederhana | Shell `forest-role-theme` dipasang di `App.tsx`; dock dan sheet mobile dipakai bersama. CSS forest juga mengubah warna beberapa kelas umum pada light/dark. | Utamakan perbaikan di komponen halaman; periksa selector global sebelum menambah styling agar mode lanjutan tidak berubah. |
| SE, TL, SM | Pipeline khusus `SimplePipelinePage`; header, filter, kartu dan aksi memakai border tebal. Wizard lead juga memakai panel, input dan tombol bergaya lama. | Selaraskan hero, permukaan dan aksi; periksa wizard, state error, filter dan semua langkah lead. |
| SE | `SimpleSeKpiAndReportPage` memakai header, form, daftar dan tab dengan border tebal. | Sesuaikan bersama hierarki laporan, state kosong, edit dan form; pertahankan tab dan validasi. |
| TL | `SimpleAttendancePage` sudah memakai hero dan kartu clay; SE memakai `FieldOpsModal` bersama. | Jadikan pola TL sebagai salah satu acuan, evaluasi kesesuaian tiap state absensi. |
| SM | `SimpleCommissionCrudPage` memakai header, panel aturan, form angka dan status sukses/error dengan border tebal. | Selaraskan panel dan input; jangan ubah perhitungan, validasi atau penyimpanan komisi. |
| Digital Marketing | `SimpleDmPages` mencakup analitik dan bank konten, termasuk loading/error, unggahan, progres dan antrean. | Sesuaikan header, metrik, daftar, area unggah dan setiap status; pertahankan fungsi unggah. Dock `kalender` membuka view `kalender` dengan tab `bank`, yang pada mode sederhana merender bank konten DM. |
| Admin, IT, Direksi, partner, Clipper, Landowner | Banyak view memakai komponen bersama mode lanjutan; shell dan navigasi berbeda per role. `MobileMoreSheet` berisi bagian role dan modul bersama. | Inventarisasi view yang benar-benar muncul untuk setiap role sebelum menyentuh komponen bersama. Selaraskan hanya perbedaan yang teramati dan hindari mengubah alur produksi bersama. |

Catatan percabangan: `SALES_MANAGER` terdaftar untuk layout dan navigasi sederhana, tetapi kondisi Pipeline dan Komisi menyebut `SM`; perlu menelusuri normalisasi role dari sesi sebelum menyimpulkan role tersebut memakai halaman berbeda. `SUPERADMIN` dan `SUPERADMIN_IT` tidak ada di `SIMPLE_LAYOUT_ROLES`, sehingga cabang komisi sederhana untuk keduanya tidak otomatis dapat dicapai.

Hipotesis redirect `/pengaturan`: `fetchUxPrefs()` memperbarui mode secara asinkron, sementara efek saat mode belum sederhana mengalihkan view `settings` ke dashboard. Verifikasi urutan pemuatan diperlukan sebelum perubahan; observasi sebelumnya belum membuktikan sebabnya.

## Urutan implementasi yang diusulkan

1. Pipeline dan wizard lead SE/TL/SM: aksi mobile tidak terjepit, permukaan dan hierarki selaras, lalu state loading/kosong/error dan dark mode.
2. KPI SE dan komisi SM: header, tab, kartu, form serta status; periksa pesan validasi dan alur simpan.
3. Analitik dan Bank Konten DM: metrik, koneksi, daftar, unggah, progres dan error.
4. Halaman bersama role lain: inventarisasi penggunaan aktual dan sesuaikan hanya jika perbedaan desain terkonfirmasi; verifikasi dampak mode lanjutan.
5. Periksa dock, sheet, sidebar dan jarak akhir konten bersama pada 360 dan 390 px, desktop serta dark mode. Uji alur tiap role dengan akun berwenang saat tahap verifikasi tersedia.

## Tahapan pelaksanaan

1. **Baseline:** cocokkan build live dengan sumber yang tersedia; inventarisasi halaman per role dan titik masuk mobile/desktop. Gunakan akun yang memang tersedia dan berwenang; jangan mengubah data produksi saat audit.
2. **Audit visual dan perilaku:** ambil bukti mode sederhana dan lanjutan pada viewport 360×800 dan 390×844, lalu desktop. Periksa background, gradasi, hero, kartu, jarak, tipografi, ikon, tombol, filter, sheet, modal, indikator aktif, scrolling, safe area dan dark mode. Catat kondisi kosong, loading, error dan keyboard bila tersedia.
3. **Matriks halaman:** untuk setiap role/menu catat komponen, acuan lanjutan, perbedaan, dampak, prioritas, screenshot dan status verifikasi. Tandai halaman bersama agar perubahan tidak dihitung dua kali. Role atau kondisi yang belum bisa diakses harus ditandai belum diverifikasi.
4. **Spesifikasi:** tetapkan hierarki hero → ringkasan → aksi → detail, variasi kartu/CTA dan aturan responsif berdasarkan komponen yang sudah ada. Pertahankan menu, urutan kerja dan hak akses kecuali perubahan disetujui secara khusus.
5. **Implementasi bertahap:** shell dan komponen bersama terlebih dahulu; Pipeline serta halaman DM berikutnya; lalu absensi, KPI, komisi dan halaman khusus role. Hindari perubahan global tanpa memeriksa halaman lanjutan yang ikut memakai kelas tersebut.
6. **Penerimaan:** per role cek navigasi dan aksi utama, state halaman, tidak ada konten tertutup dock, kontras dan target sentuh; bandingkan screenshot sebelum/sesudah. Jalankan typecheck/build dan pemeriksaan yang sesuai; verifikasi live setelah deploy bila deploy diminta.

## Risiko dan keputusan terbuka

- Audit ini berdasarkan kode, belum membuktikan tampilan aktual atau seluruh alur live.
- Role dan data contoh dibutuhkan untuk membandingkan seluruh halaman serta kondisi kosong/error secara aman.
- Mengubah kelas global berpotensi mengubah mode lanjutan; prioritaskan pemakaian komponen yang ada dan lingkup perubahan yang jelas.
