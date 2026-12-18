# Handoff: otomasi iklan video The Park Townhouse

Tanggal pencatatan: 18 Desember 2026  
Status: sebagian. Jalur draf sudah dipasang di Hermes, tetapi pilot otomatis 60 detik belum dibuat dan hasil belum siap dipublikasikan.

## 1. Tujuan pengguna

Membangun alur produksi iklan properti yang dapat dijalankan dari Hermes, dengan The Park Townhouse sebagai proyek pertama. Alur yang diharapkan:

1. Mengambil informasi yang dapat dipertanggungjawabkan dari knowledge Developer Sales OS dan menggunakan 99 Surat Cinta sebagai inspirasi tema.
2. Menggunakan model yang tersedia melalui 9Router untuk menyusun konsep iklan, hook, urutan adegan, prompt visual, narasi, dan subtitle.
3. Memakai Google Flow melalui panel kanan pada browser/VNC khusus video untuk membuat gambar adegan dan referensi karakter, tanpa mengganggu Flow lama untuk foto dan carousel.
4. Menjaga kesinambungan orang, pakaian, tempat, cahaya, dan aksi antaradegan. Foto harus mendukung cerita yang sama, bukan kumpulan gambar yang tidak berhubungan.
5. Membuat pengisi suara perempuan yang anggun, hangat, natural, dan cocok untuk iklan properti menggunakan Gemini TTS dengan suara Aoede.
6. Menggabungkan gambar, gerakan/animasi 2D, narasi, dan subtitle menjadi iklan yang hidup dan menjual. Gagasan awal pengguna dijelaskan dalam `storytelling-2d-architecture.md`; lokasi tepat file perlu dicari lagi jika dibutuhkan.
7. Menghasilkan video Instagram Reels portrait **9:16, 1080 × 1920, 60 detik**. Penyebutan landscape sebelumnya telah dikoreksi oleh pengguna. Jangan memakai ukuran carousel 4:5 untuk video ini.
8. Membuat subtitle di bagian bawah, minimalis dan profesional, dengan transisi halus, tanpa shadow, outline, atau kotak. Keterbacaan tetap harus diperiksa pada gambar terang dan gelap.
9. Menghasilkan satu video end-to-end untuk ditinjau pengguna setelah jalurnya aman dan siap.

### Arah kreatif iklan

Pengguna tidak meminta cerita fiksi semata. Iklan harus memiliki alur yang jelas dan mengarah pada penawaran properti:

- Mulai dengan hook dan pain point calon pembeli.
- Bergerak dari suasana yang berat atau gelap menuju harapan dan solusi.
- Perkenalkan The Park Townhouse sebagai solusi dengan visual dan klaim yang benar-benar didukung sumber.
- Tunjukkan bukti yang sesuai dengan cluster, tipe unit, dan fasilitas yang benar.
- Tutup dengan ajakan bertindak yang relevan tanpa klaim palsu.

Pembagian detik dan naskah final belum disepakati atau diuji. Lakukan penyesuaian kreatif sebelum produksi, bukan sekadar mengisi 60 detik dengan jeda atau gambar statis.

## 2. Batas yang harus dijaga

- Flow lama untuk foto, carousel, akun, dan scheduler tidak boleh terganggu. Pengguna secara khusus meminta jalur video yang terpisah.
- Login akun Google Flow video dilakukan pengguna melalui website Hermes. Jangan meminta atau menyimpan kata sandi Google.
- Jangan mencetak, menyalin ke dokumen, atau meng-commit API key Gemini maupun rahasia lainnya. Kunci Gemini sudah dikonfigurasi di lingkungan server pada pekerjaan sebelumnya; jangan menganggap semua proses otomatis memuat env yang sama.
- Pembuatan Flow dapat menghabiskan kredit. Minta persetujuan eksplisit pada UI sebelum menjalankan pekerjaan berbayar. Jangan mengulang pengiriman ketika status klik atau biaya belum pasti.
- Saat pemeriksaan terakhir, `HERMES_MEDIA_PAUSED=true` pada env aplikasi utama. Pengaman ini dipertahankan. Jangan mengubah `.env`, melewati pengaman, atau mengaktifkan antrean lama tanpa persetujuan eksplisit pengguna dan analisis dampaknya. Form pilihan pengaman sebelumnya dibatalkan; itu bukan persetujuan.
- Pengguna meminta agar pengerjaan dihentikan sementara setelah handoff ini. Jangan menjalankan render atau melanjutkan implementasi sampai ada instruksi baru.
- Worktree memiliki banyak perubahan dan file yang bukan bagian tugas ini. Jangan mereset, membersihkan, memformat ulang, atau meng-commit semua perubahan secara massal.

## 3. Status ringkas

| Bagian | Status terakhir | Batas penting |
| --- | --- | --- |
| VNC dan profil Flow video | Sudah dibuat terpisah; pengguna sudah login dan verifikasi | Tetap terpisah dari Flow lama |
| Panel kanan Flow | Pengiriman prompt gambar terisolasi dan pengambilan preview sudah pernah diuji | Lampiran referensi belum terotomasi; file asli belum terunduh otomatis |
| Knowledge dan 99 Surat Cinta | Tersedia sebagai sumber brief | Klaim dan kesesuaian sumber tetap perlu ditinjau |
| Planner 9Router | Live menghasilkan rencana 10 adegan pada pengujian terakhir | Kualitas cerita tidak otomatis terjamin |
| Gemini TTS Aoede | Pernah diuji live menghasilkan WAV; dipakai jalur video iklan | Tidak berarti semua TTS lain di seluruh aplikasi telah dipindahkan |
| Komposer | Ada, menerima gambar atau video serta WAV, menargetkan 1080 × 1920 dan 60 detik | Alur otomatis saat ini memasok gambar preview statis, bukan klip video |
| Subtitle | SRT dan teks tertanam per adegan tersedia | Sinkronisasi per adegan, bukan per kata; kontras belum dijamin pada semua gambar |
| Job produksi draf dan UI Hermes | Kode, rute, dan UI draf dipasang di server | Produksi diblokir oleh jeda media; UI baru belum diperiksa visual setelah login |
| Referensi arsitektur | Katalog/manifest tersedia dan pernah dipakai pada pilot manual | Foto belum dilampirkan otomatis ke setiap prompt Flow; akurasi 90–99% belum diukur |
| Pilot otomatis 60 detik | Belum dibuat | Perlu referensi, kualitas gambar, keputusan pengaman, eksekusi, dan review |

## 4. Lingkungan dan lokasi penting

- Workspace lokal: `C:\Users\user\myproject\andaraos\developer_sales_os`.
- Server yang digunakan pada sesi ini: SSH alias `hades`.
- Hermes: `/opt/hermes-dashboard/` di server, layanan systemd `hermes-dashboard`, aplikasi di port lokal 8100.
- Panel Hermes: `https://hermes.giivepro.com/#/settings`.
- Browser/CDP Flow khusus video: port lokal `9223` pada server.
- Jalur VNC khusus video yang dipakai panel: `/vnc-video/`.
- Direktori job Flow video terisolasi: `~/.local/share/flow-video/jobs` pada user server.
- Direktori audio TTS iklan: `/opt/hermes-dashboard/data/video-ad-voice/`.
- Direktori job produksi iklan: `/opt/hermes-dashboard/data/video-ad-production/`.
- Env aplikasi utama yang juga memuat status `HERMES_MEDIA_PAUSED`: `/home/Hades01/developer-sales-os-api/.env`. Perlakukan seluruh isi file sebagai rahasia dan jangan menampilkannya.
- Hasil pilot manual terdahulu: `~/nagoya-reel-1218/nagoya-pilot.mp4` dan `~/nagoya-reel-1218/reel.srt` di server.
- Referensi handover pekerjaan sebelumnya: `progress.md`, entri P-384 sampai P-389. P-388 mencatat keadaan sebelum integrasi P-389, jadi statusnya harus dibaca bersama P-389, bukan sebagai keadaan terbaru yang berdiri sendiri.

## 5. Yang sudah dikerjakan

### 5.1 Akun dan lingkungan Flow video

- Dibuat profil, display, CDP, dan VNC terpisah untuk pekerjaan video.
- Hermes memiliki bagian akun Google Flow video dengan mekanisme tambah akun, login melalui VNC, dan verifikasi.
- Pengguna sudah melakukan login dan menyatakan verifikasi tercatat.
- Pada pekerjaan awal, VNC dan API tanpa autentikasi diuji ditolak. Status login dapat berubah, jadi periksa ulang melalui panel sebelum produksi berikutnya.
- Generator Flow lama tidak sengaja dipindahkan ke profil video dan tidak boleh diganti oleh jalur ini.

### 5.2 Pengiriman prompt dan hasil Flow

Modul `server/video_flow.py` menyediakan pengiriman prompt ke panel kanan Flow video, pemeriksaan status, daftar hasil, dan unduhan hasil yang terikat ke prompt/job.

Pengaman yang sudah ada antara lain:

- Konfirmasi `confirm_paid` harus diberikan secara eksplisit sebelum submit.
- Editor harus tersedia, unik, dan kosong sebelum prompt dimasukkan.
- Status input atau start yang tidak pasti dicatat; jangan mengirim ulang otomatis.
- Hasil diikat ke prompt dan token hasil sebelum diunduh.
- Respons yang menyebut gambar atau foto selesai dapat dikenali.

Uji sebelumnya menghasilkan satu gambar dan batch dua gambar dengan izin. Preview batch pernah diunduh. Pengambilan otomatis yang tersedia untuk alur produksi saat ini adalah **preview**, bukan jaminan file asli. Pada pengujian sebelumnya preview berukuran 288 × 512; itu tidak cukup sebagai dasar klaim kualitas 1080p meskipun hasil komposer berukuran 1080 × 1920.

Temuan eksplorasi panel: tombol `Tambahkan bahan ke kotak perintah` menampilkan opsi `Upload media` dan daftar media. Kontrol ini baru diperiksa; belum diimplementasikan sebagai lampiran referensi otomatis yang terbukti bekerja. Jangan menganggap menyebut referensi dalam prompt sama dengan melampirkan foto.

### 5.3 Knowledge proyek dan sumber ide

- `server/ad-property-knowledge.ts`, `server/ad-property-knowledge-cli.ts`, dan `server/hermes_video_property.py` menyediakan topik dan brief iklan.
- `src/lib/kb/the-park-facts.ts` berisi fakta proyek beserta sumber, status, dan sebagian masa berlaku.
- `src/lib/love-letter/points-data` adalah sumber 99 Surat Cinta pada implementasi knowledge.
- Pada pemeriksaan P-385, knowledge terpusat kosong sehingga sistem memakai fallback 37 fakta; viewer Surat Cinta memuat 99 poin, sedangkan stage DB versi 4 berisi 83 poin. Ini adalah hasil pemeriksaan saat itu, bukan jaminan kondisi data saat pekerjaan dilanjutkan.
- Periksa kembali fakta yang memiliki masa berlaku, terutama harga atau promo. Jangan mengarang harga, fasilitas, testimoni, jaminan, atau klaim lokasi.
- Clubhouse berada di Nagoya. Jangan menggambarkannya seolah berada di cluster lain; periksa kembali fakta yang digunakan untuk setiap adegan.

### 5.4 Planner iklan dan 9Router

- `server/ad-prompt-planner.ts` dan `server/ad-prompt-cli.ts` menyusun storyboard dari brief.
- Kontrak rencana mencakup judul, `characterReferences`, dan `scenes`; setiap adegan memiliki `hook`, `imagePrompt`, `videoPrompt`, `narration`, dan `subtitle`.
- Prompt meminta alur kronologis masalah, solusi/bukti, dan CTA, orientasi portrait 9:16, kesinambungan visual, satu gerakan kamera dalam prompt video, serta klaim berdasarkan fakta yang diberikan.
- Subtitle disamakan dengan narasi per adegan. Prompt meminta narasi singkat, maksimal 12 kata per adegan; ini adalah arahan model, bukan jaminan deterministik.
- Default jumlah adegan pada panel draf diubah menjadi 10, tetap dapat dipilih 1 sampai 10. Narasi di panel dapat diedit dan subtitle diperbarui mengikuti narasi.
- Planner sempat mengembalikan `Respons AI tidak selesai.` untuk 10 adegan. Pengujian live memperlihatkan permintaan dengan `max_tokens: 8192` dapat menyelesaikan rencana. Batas itu kemudian ditambahkan ke request planner dan bundle baru dipasang di server sebagai `/opt/hermes-dashboard/video-ad-planner.mjs`.
- Verifikasi live terakhir menghasilkan 10 adegan dan lolos validasi input produksi. Pengujian ini membuktikan respons dan bentuk data, bukan kualitas iklan, ketepatan semua klaim, atau kesinambungan visual hasil Flow.

### 5.5 Narasi Gemini TTS

- `server/video_ad_voice.py` menggunakan model `gemini-3.8-flash-tts` dan suara `Aoede` untuk jalur iklan ini.
- Arahan suara: perempuan dewasa, hangat, elegan, natural dalam bahasa Indonesia, artikulasi jelas, tempo menengah-lambat, tidak berlebihan.
- Uji live terdahulu menghasilkan WAV PCM 24 kHz mono dan SRT. Pengguna juga sudah mendengarkan sampel TTS dan menyukainya.
- File audio dan subtitle disimpan pada direktori privat per job. Jangan tulis API key di handoff, log, atau source code.
- Jangan mengklaim semua fitur text-to-speech aplikasi sudah memakai Aoede. Yang terbukti di sini adalah jalur narasi iklan video yang dijelaskan di atas.

### 5.6 Komposer dan subtitle

`server/video_ad_composer.py` menyediakan fungsi Python dan CLI internal untuk menerima adegan berurutan, masing-masing dengan path visual, WAV, dan teks subtitle.

Perilaku saat ini:

- Target default 60 detik, 1080 × 1920, 30 fps, output MP4 H.264/AAC dan file SRT.
- Total WAV yang lebih panjang dari target ditolak. Jika total WAV lebih pendek, sisa waktu dibagi sama rata menjadi jeda setelah adegan; ini belum merupakan penyuntingan ritme profesional dan dapat membuat iklan terasa lambat.
- Subtitle memakai teks putih di bagian bawah, maksimal dua baris, tanpa shadow, outline, atau kotak. Ada fade in/out sekitar 0,25 detik atau lebih pendek untuk narasi yang sangat singkat.
- SRT dibuat satu cue per WAV/adegan, bukan alignment per kata. Durasi cue mengikuti WAV dan tidak mengklaim timing kata yang belum diukur.
- Visual yang tidak sesuai rasio dipertahankan dalam frame dengan latar versi blur, bukan dipotong paksa sebagai visual utama. Hasil ini harus ditinjau terhadap kebutuhan desain dan akurasi fasad.
- Komposer dapat menerima klip video pendek dan menahan frame terakhir, tetapi job Flow otomatis sekarang menghasilkan gambar preview, bukan klip bergerak.
- Contoh render lima detik 1080 × 1920 dengan fasad dan subtitle pernah dibuat dan diperiksa visual. Contoh itu bukan video iklan 60 detik dan bukan bukti bahwa setiap latar memiliki kontras yang cukup.
- Belum ada animasi 2D/camera motion yang tervalidasi untuk menghidupkan setiap gambar di alur draf saat ini. `videoPrompt` ada dalam rencana, tetapi job produksi saat ini mengirim `imagePrompt`, bukan merender `videoPrompt` sebagai klip.

### 5.7 Orkestrasi produksi draf

`server/video_ad_production.py` menghubungkan rencana, TTS, Flow video, dan komposer sebagai job privat. `server/video_ad_routes.py` memasang API terautentikasi pada Hermes.

Alur yang diimplementasikan:

1. Periksa persetujuan biaya dan status jeda media.
2. Validasi rencana, narasi, dan subtitle yang muat maksimal dua baris.
3. Buat WAV Aoede untuk setiap adegan sebelum mengirim prompt Flow, lalu tolak jika total narasi melebihi 60 detik.
4. Kirim prompt gambar 9:16 per adegan secara berurutan ke Flow video.
5. Tunggu status dan hasil yang terikat ke prompt. Bila ada beberapa hasil dari prompt yang sama, ambil hasil pertama yang telah melalui pemeriksaan ikatan hasil; kualitasnya tetap ditandai preview.
6. Rakit gambar preview, WAV, dan subtitle menjadi video draf dan SRT.
7. Sediakan status dan tautan unduhan setelah selesai.

Pengaman job:

- Job diserialkan dengan lock dan status disimpan di direktori privat.
- Status input atau klik Flow yang tidak pasti tidak dicoba ulang otomatis.
- Job yang terhenti atau terdampak restart ditandai gagal; pengguna perlu memeriksa Flow dan biaya sebelum memulai ulang.
- Hasil API tidak memberi pengguna pilihan path lokal bebas.
- Status jeda diperiksa dari environment proses dan env aplikasi utama. Jika status tidak tersedia atau tidak valid, produksi diblokir.

Rute yang dipasang:

- `POST /api/video-ad/production` untuk membuat job dengan `plan` dan `confirm_paid`.
- `GET /api/video-ad/production/{job_id}` untuk status.
- `GET /api/video-ad/production/{job_id}/video` dan `/subtitle` untuk file setelah selesai.

Rute memerlukan autentikasi Hermes. Pemeriksaan tanpa login pada status route menghasilkan HTTP 401.

### 5.8 Panel Hermes

Salinan sumber panel yang dikerjakan ada di `server/hermes_settings_video.js`; file yang dipakai server berada di `/opt/hermes-dashboard/static/js/pages/settings.js`.

Panel pengaturan memiliki bagian Rencana Iklan Video. Setelah rencana dibuat, tersedia kontrol `Buat video draf`, konfirmasi bahwa setiap adegan dapat memakai kredit, status per adegan, pembaruan status, dan tautan video/SRT jika job selesai. Panel juga menyatakan bahwa hasil saat ini memakai preview dan referensi foto belum dilampirkan.

Jika respons pengiriman tidak pasti, tombol tidak langsung diaktifkan kembali; periksa Flow sebelum memuat ulang dan mencoba lagi agar tidak membuat job/biaya ganda.

Batas verifikasi: sintaks JavaScript diperiksa dengan `node --check`, tetapi tampilan baru belum diperiksa langsung setelah login. Browser pemeriksaan yang dibuka hanya mencapai layar login Hermes; tidak ada kredensial yang dimasukkan.

## 6. Pilot manual yang sudah ada

Pilot terdahulu dibuat secara manual, sebelum integrasi draf 60 detik:

- File server: `~/nagoya-reel-1218/nagoya-pilot.mp4` dan `reel.srt`.
- Durasi 22,52 detik, portrait 720 × 1280, H.264/AAC menurut pemeriksaan `ffprobe`.
- Memakai dua foto detail Flow, render Nagoya dan interior dari katalog, serta empat WAV Aoede.
- Foto Flow yang berhasil diambil saat itu masih preview 288 × 512.
- Naskah pilot ditulis manual karena planner 9Router saat itu mengembalikan respons tidak selesai. Masalah batas output planner diperbaiki dan diuji kemudian, tetapi pilot ini tidak dibuat ulang.
- Pengguna menilai rangkaian foto kurang kronologis, kurang tertata, dan kurang hidup. Pilot ini bukan hasil akhir dan tidak memenuhi permintaan baru 60 detik.

## 7. Referensi arsitektur dan carousel

Pengguna ingin kemiripan visual arsitektur per cluster setinggi mungkin, dengan target aspiratif 90–99%. **Angka ini belum diukur dan tidak boleh diklaim sudah tercapai.**

Sumber yang sudah ditemukan:

- `docs/poster-engine/ref-v2/manifest.json`: manifest katalog referensi The Park dari Google Drive dengan kunci seperti `N09` dan metadata nama file.
- Pada server, referensi pilot pernah dibaca dari `~/developer-sales-os-api/public/brand/ref-pack-v2/rv2/`; contoh Nagoya `N09`, `N10`, dan `N12` pernah dipakai pada pilot manual. Pastikan path dan hak akses masih benar sebelum digunakan.
- `server/video-director/bible.ts`: kunci arsitektur, daftar referensi arsitek, larangan visual, serta fakta cluster untuk director yang sudah ada. Batas durasi 18–30 detik dalam modul director lama tidak otomatis berlaku untuk permintaan iklan baru 60 detik; jangan mengubah pipeline lama tanpa kebutuhan dan persetujuan.
- `server/project-visual-kit.ts` dan tabel referensi proyek merupakan mekanisme aset proyek lain yang perlu dipertimbangkan saat memilih sumber rujukan.
- `public/brand/ref-fasad-potret.jpg` dan `public/brand/ref-fasad-baris.jpg` adalah fallback lama, bukan otomatis pengganti referensi cluster/tipe yang tepat.

Yang belum terbukti:

- Pemilihan cluster dan tipe unit yang tepat untuk setiap adegan otomatis.
- Lampiran foto referensi aktual ke prompt panel kanan Flow.
- Konsistensi karakter dengan lampiran referensi yang benar, bukan hanya deskripsi teks.
- Unduhan hasil asli beresolusi penuh, bukan thumbnail/preview.
- Metode pengukuran dan peninjauan yang dapat membuktikan persentase kemiripan arsitektur.
- Analisis dan perbaikan end-to-end generator carousel 66 foto yang diminta pengguna. Catatan P-387 menyebut carousel memilih cluster `ALL`; jangan menganggap pemilihan ini sudah benar untuk setiap cluster.

Saran langkah berikutnya: petakan foto asli berdasarkan cluster, tipe, dan zona; simpan identitas sumber pada setiap adegan; lampirkan referensi yang sesuai melalui UI Flow dan verifikasi lampiran serta hasil; lalu bandingkan hasil visual dengan sumber oleh reviewer. Jangan mencampur fasad, interior, atau fasilitas antarkluster.

## 8. Verifikasi yang benar-benar dijalankan

Pada implementasi terakhir:

- `bun test tests/ad-prompt-planner.test.ts tests/ad-property-knowledge.test.ts`: 10 tes lulus.
- Tes Python terarah `test_video_ad*.py` di server: 17 tes lulus, mencakup komposer, job produksi, dan rute.
- Tes `test_video_flow.py` di server: 10 tes lulus.
- `node --check` untuk panel pengaturan dan `py_compile` untuk modul terkait lulus.
- Hermes `systemctl is-active` mengembalikan `active` setelah restart. Pemeriksaan route tanpa login mengembalikan HTTP 401.
- Planner 9Router live yang sudah dipasang menghasilkan 10 adegan dan lolos validasi produksi.
- Pemeriksaan pengaman menunjukkan produksi dijeda oleh `HERMES_MEDIA_PAUSED`.

Jumlah 37 tes di atas adalah tes terarah, bukan seluruh test suite. Tes memakai mock pada bagian integrasi tertentu; tes tersebut tidak membuktikan satu produksi Flow/TTS/komposer 60 detik penuh. Pemeriksaan terakhir tidak menghabiskan kredit Flow baru untuk pilot 60 detik.

## 9. Pekerjaan yang belum selesai

1. **Referensi arsitektur:** desain dan implementasikan pemilihan cluster/tipe/zona serta lampiran foto referensi nyata pada Flow video khusus. Pastikan sumber dan hasil terikat ke adegan yang benar.
2. **Unduhan asli Flow:** cari mekanisme mendapatkan file asli dan ukur dimensi serta kualitasnya. Jangan mengganti label preview menjadi asli hanya dengan upscale.
3. **Karakter dan kesinambungan:** buat dan lampirkan referensi karakter yang dipakai konsisten. Saat ini karakter hanya dikirim sebagai deskripsi teks di prompt gambar.
4. **Kualitas cerita:** tinjau storyboard, hook tiap adegan, transisi sebab-akibat, fakta, penempatan solusi, dan CTA. Rencana 10 adegan yang lolos validasi belum otomatis berkualitas baik.
5. **Gerakan visual:** bangun atau integrasikan animasi 2D/gerak kamera yang aman terhadap geometri fasad. Saat ini gambar dalam job draf bersifat statis; prompt video belum dipakai untuk menghasilkan klip.
6. **Tempo 60 detik:** hindari mengandalkan jeda sunyi yang dibagi rata sebagai pengisi durasi. Rancang durasi adegan, napas narasi, transisi, musik/ambience jika disetujui, dan akhir yang terasa hidup.
7. **Subtitle:** periksa kontras pada konten terang/gelap dan area aman Instagram tanpa menambahkan shadow, outline, atau kotak yang dilarang pengguna. Jika diperlukan timing lebih detail, gunakan alignment yang benar-benar diukur, bukan perkiraan yang dipresentasikan sebagai presisi.
8. **UI live:** login secara sah lalu uji panel hasil, status, error, tombol, dan tampilan mobile/desktop. Uji perilaku saat job gagal dan saat halaman ditinggalkan atau dimuat ulang.
9. **Carousel:** analisis mekanisme 66 foto, pemilihan cluster `ALL`, lampiran referensi, dan akurasi hasil masing-masing cluster tanpa mengganggu generator yang sedang bekerja.
10. **Pilot 60 detik:** setelah kualitas gambar/referensi siap dan pengguna memberikan persetujuan yang diperlukan terkait biaya serta pengaman, buat satu video lengkap, ukur durasi/format, dengarkan narasi, dan tonton dari awal sampai akhir bersama pengguna.
11. **Rilis:** setelah verifikasi aktual, deploy secara terkontrol dan catat progres. Jangan klaim sudah siap produksi hanya karena kode draf terpasang.

## 10. Urutan aman saat pekerjaan dilanjutkan

1. Baca status repo, progres terbaru, dan kondisi nyata server; jangan mengandalkan handoff ini sebagai bukti kondisi layanan saat itu.
2. Pastikan persetujuan pengguna untuk melanjutkan. Pertahankan `HERMES_MEDIA_PAUSED` dan jangan memulai pekerjaan berbayar selama belum ada keputusan yang sah.
3. Selesaikan dan uji referensi arsitektur serta unduhan asli tanpa mengubah alur Flow lama.
4. Perbaiki gerakan dan ritme iklan; validasi storyboard dan klaim menggunakan knowledge serta sumber yang berlaku.
5. Uji integrasi dengan fixture dan kasus gagal, termasuk status tidak pasti, restart, hasil ganda, kualitas preview, dan subtitle terlalu panjang. Jangan mensimulasikan keberhasilan Flow sebagai hasil nyata.
6. Tinjau dampak jeda global terhadap antrean media lama. Minta persetujuan khusus sebelum mengubah env atau menjalankan pilot berbayar; jangan menyamakan persetujuan implementasi dengan persetujuan membuka antrean lain.
7. Jalankan satu pilot 60 detik setelah seluruh prasyarat terpenuhi. Catat penggunaan kredit hanya bila benar-benar terukur dari sumber yang dapat dipercaya.
8. Periksa file jadi, beri label draf bila kualitas atau arsitektur belum tervalidasi, dan sampaikan hasil beserta keterbatasannya.

## 11. Catatan biaya dan klaim

- Jumlah kredit per gambar, per batch, dan total pilot 60 detik belum terukur secara andal di handoff ini. Jangan mengarang angka.
- Resolusi file akhir 1080 × 1920 tidak mengubah preview 288 × 512 menjadi gambar asli berkualitas tinggi.
- Prompt 9:16 adalah permintaan kepada Flow, bukan bukti bahwa setiap file sumber sudah benar-benar 9:16.
- Kunci API, cookie, token, password, dan URL bertoken tidak boleh dimasukkan ke dokumen atau log.
