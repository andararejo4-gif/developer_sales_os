# Rencana penyamaan input dan posisi popup

Status: rencana berdasarkan inspeksi kode, belum diimplementasikan. Berlaku untuk input pada seluruh role dan kedua mode. Popup harus selalu terlihat pada viewport saat dibuka dari posisi scroll mana pun. Pada mobile, panel masuk dari bawah viewport ke atas; panel dan kontrol tetap terlihat, bukan ditempatkan di akhir halaman.

## Temuan input lead

| Bagian | Mode lanjutan (`PipelinePage.tsx`) | Mode sederhana (`SimpleLeadWizardModal.tsx`) |
| --- | --- | --- |
| Identitas | Nama, WhatsApp, domisili; ketiganya bertanda wajib pada form | Nama dan WhatsApp wajib; domisili belum tersedia |
| Asal | Sumber dengan pilihan lainnya, kode konten/iklan | Sumber pilihan cepat; belum ada sumber bebas atau kode konten |
| Minat dan pembayaran | Unit/cluster dan skema pembayaran, keduanya punya opsi lainnya | Pilih unit proyek dan harga otomatis, skema terbatas; belum ada opsi bebas |
| Kualifikasi | Budget, Authority, Need, Timeline masing-masing skor 0–3 dan keterangan kustom | Belum tersedia |
| Persona | Kode persona, profil dan kustom | Belum tersedia |
| Catatan dan simpan | Catatan; payload mengirim skor BANT, persona dan `reanalyze: true`; form menyimpan draft di browser | Catatan dan tanggal tindak lanjut; dapat langsung simpan setelah langkah 1; payload belum mengirim data lanjutan |

Kedua jalur memakai `POST /api/pipeline/leads`, tetapi payload, pilihan, validasi, default, harga dan perilaku analisis berbeda. Tahap `stage` dikelola di state mode lanjutan; perlu dipastikan mana yang dapat dipilih saat membuat lead dan mana yang hanya dipakai saat edit. Jangan menyamakan data dengan menebak nilai atau menambahkan data palsu. Tanggal tindak lanjut dan harga otomatis sederhana perlu dipertahankan jika memang didukung server.

## Alur wizard lead yang diusulkan

1. **Informasi dasar:** nama, WhatsApp, domisili; validasi dan pesan mengikuti aturan form lanjutan dan API.
2. **Sumber dan minat:** sumber, opsi lainnya, kode konten, unit/cluster dan opsi lainnya; pilihan proyek dan harga sesuai data proyek aktif.
3. **Pembayaran dan tindak lanjut:** skema pembayaran beserta opsi lainnya, tanggal/rencana follow-up yang sudah ada di sederhana.
4. **Kualifikasi BANT:** Budget, Authority, Need, Timeline beserta skor, keterangan dan opsi lainnya. Pisahkan menjadi sublangkah jika tidak muat di layar kecil.
5. **Persona dan catatan:** template persona, semua dimensi profil dan persona kustom, catatan.
6. **Periksa dan simpan:** ringkasan, kembali ke bagian yang perlu diedit, kirim sekali; tunjukkan proses, error dan hasil.

Langkah merupakan pengelompokan awal; pecah lagi jika konten tidak muat pada viewport kecil. Navigasi `Kembali`/`Selanjutnya` tetap terlihat di atas safe area dan keyboard. Pertahankan isi saat berpindah langkah, beri indikator progres dan fokus pada judul langkah. Izinkan scroll internal bila teks besar, keyboard atau layar kecil membuat isi tidak muat; jangan memotong field demi menghindari scroll. Konfirmasi sebelum menutup draft yang telah diubah. Pastikan validasi field wajib, kustom dan aturan penyimpanan selaras dengan mode lanjutan; jangan menjadikan field opsional wajib tanpa memeriksa aturan aktual.

## Akar masalah posisi popup yang perlu dibuktikan

- `App.tsx` menempatkan halaman dalam `.dsos-page-transition`; anak langsung memakai animasi `dsosPageEnter` dengan `transform` dan `animation-fill-mode: both`. `#dashboard-scroll-container` juga memakai `contain: layout style`. Ancestor seperti ini dapat membentuk containing block untuk elemen `position: fixed` sehingga popup di dalam halaman mengikuti kontainer atau scroll, bukan viewport. Ini hipotesis berbasis kode, perlu dibuktikan pada tiap jalur.
- `SimpleLeadWizardModal` dan dialog detail/edit/pindah tahap Pipeline menggunakan `fixed inset-0` di dalam pohon halaman. Dialog edit Bank Konten, pratinjau absensi dan sejumlah modal di `ContentBankPage`, `CrmPipelineView`, dan `PipelinePage` juga perlu diperiksa.
- `CustomDropdown` sudah menggunakan `createPortal`; jadikan referensi integrasi, sambil memeriksa susunan layer agar dropdown tetap di atas dialog.

## Rencana implementasi

1. Inventaris semua pintu masuk tambah/edit lead: tombol Pipeline, shortcut Beranda/sidebar, `pipeline?tab=new`, alur CRM, dan mode serta role yang menggunakannya. Catat bentuk input, endpoint, payload, validasi, draft dan kapan form dibuka. Bedakan form halaman yang memang sengaja inline dari input popup; petakan keduanya terhadap aturan user.
2. Bandingkan field, seluruh pilihan, kondisi kustom dan payload lanjutan dengan sederhana serta kontrak API. Gunakan logika validasi, katalog, persona dan BANT yang sama jika dapat dipakai bersama; jangan duplikasi rumus atau mengubah hak akses, project ID, analisis AI, atau data historis. Pastikan `reanalyze`, nilai custom, tahap, harga dan follow-up ditangani sesuai kontrak.
3. Buat wizard bertahap di atas satu model draft. Simpan isi antar langkah dan, bila menerapkan draft browser seperti mode lanjutan, pisahkan per akun dan proyek; tangani reset setelah berhasil dan saat pengguna membatalkan. Uji tidak ada pengiriman ganda atau hilangnya data.
4. Jadikan komponen dialog bersama memakai React portal ke `document.body`, atau root overlay yang berada di luar kontainer scroll/animasi. Overlay menutup viewport, panel slide dari bawah pada mobile dan terpusat pada desktop. Gunakan `dvh`, safe area dan area isi yang dapat discroll; tetapkan urutan layer untuk dock, dropdown dan modal bertingkat.
5. Terapkan aturan viewport untuk setiap **popup input**, mulai dari tambah/edit/pindah tahap Pipeline, Bank Konten dan CRM, kemudian inventaris popup input seluruh role seperti eskalasi, data proyek, unit, pengguna, transaksi dan laporan. Periksa tiap komponen serta dependensi sebelum menyentuhnya; jangan memindahkan halaman atau sheet non-input secara massal.
6. Pastikan aksesibilitas: fokus awal, fokus tetap di dialog, Escape dan tombol tutup, kembalikan fokus ke pemicu, kunci scroll latar dengan cleanup, reduced motion, dan perilaku ketika keyboard terbuka. Jangan menutup atau mengirim form tanpa tindakan pengguna.
7. Verifikasi di viewport 320/334, 375/390 dan desktop, light/dark, keyboard terbuka, halaman pada posisi atas/tengah/bawah, dari setiap pintu masuk dan role relevan. Cocokkan payload dan hasil tersimpan dengan mode lanjutan, termasuk opsi kustom, BANT, persona, kasus error dan draft; periksa popup lain pada posisi scroll berbeda. Jalankan typecheck/build serta tes relevan, lalu deploy dan push sesuai instruksi sesi setelah pemeriksaan.

## Batas audit awal

Daftar modal di atas contoh yang ditemukan melalui pencarian, belum inventaris lengkap semua role. Belum ada data uji yang dibuat atau perubahan implementasi. PWA pernah menampilkan aset lama setelah deploy; pastikan versi yang diuji benar sebelum menyimpulkan hasil.
