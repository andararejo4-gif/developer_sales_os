# Plan Video v2 — Megah, Nyambung, Menjual (Soft Selling)

Tanggal: 2026-12-03 · Dasar: pilot `pilot_MAX_GOLDEN_KE_BLUE_20261203.mp4` (P-195), kode `server/video-director/*`.
Status: DIKERJAKAN 2026-12-03 — P-196 (T0-T3, T6, T8-T11) dan P-197 (§9 A1-A9) selesai di kode lokal; deploy dan pilot menunggu izin user. Arsitektur (99% tepat) = JANGAN diubah.

## 1. Diagnosa pilot (12 frame, 25 dtk)

| # | Temuan | Akar masalah di kode |
|---|--------|----------------------|
| 1 | Klip 1 dan klip 3 hampir identik (sudut jalan sama, gedung sama, hanya lebih gelap) | Format `GOLDEN_KE_BLUE` pakai `STREET_ROW` 2x + referensi sama `ref-nagoya-row.jpg`. Mode Bahan menyalin komposisi render, jadi frame sama = shot sama. 5 dari 35 format mengulang frame. |
| 2 | Kamera nyaris diam (frame 1-5 hampir sama); "crane-up" klip 3 tidak terjadi | Referensi gambar mengunci komposisi; prompt kamera ada di tengah prompt panjang (±200 kata) kalah oleh blok kunci arsitektur. |
| 3 | "Golden hour" tampak siang datar: langit pucat, tanpa sinar matahari menyapu, jendela mati | Resep cahaya terlalu umum; tidak menyebut sumber cahaya nyata (downlight soffit, uplight, lampu jendela), rasio kontras, warna langit. |
| 4 | Hero fasad frontal datar (elevasi lurus), bukan low-angle megah | Tidak ada aturan sudut 3/4, tinggi lensa, foreground; render arsitek frontal → video ikut frontal. |
| 5 | Tidak ada hook detik pertama; tidak ada manusia/skala; cerita = 3 gambar indah, bukan alur | Format tidak punya "tulang cerita" (hook → perjalanan → payoff) dan tidak ada aturan transisi antarklip. |
| 6 | Subtitle kecil, tipis, kontras rendah di atas paving terang | Ukuran/posisi composer; tidak ada safe-zone Reels. |

## 2a. Celah utama: tuning cahaya poster TIDAK dipakai video

User sudah tuning cahaya megah untuk carousel/poster: `server/visual-bible.ts:118-126` (SKY majestic: teal-blue → rose/copper → molten gold, sinar matahari, tepi awan rim-lit; LUXURY LIGHTING: rim light atap, jendela amber, wall-washer, soffit LED, paving basah, HDR, "never grey, pale or muddy") dan `server/poster-engine.ts:63,70,454,458` (blue hour sapphire-teal + pita amber-rose).
`server/video-director/cinematography.ts` `LIGHTS` menulis resep sendiri yang jauh lebih lemah (1 kalimat umum). Hasil: langit pucat, warna kusam.

Keputusan: satu sumber kebenaran. `LIGHTS` video mengimpor blok SKY + LUXURY LIGHTING dari visual-bible (bukan menyalin), versi ringkas (tetap kata kunci inti: gradasi langit, jendela amber, rim light, paving basah) di prompt video Bahan.
Target warna (user 2026-12-03): gradasi langit tegas, tiap warna jenuh dan tajam, kontras hangat (amber/gold) vs dingin (teal/sapphire) terpisah jelas.

Lapisan tambahan 0 kredit di composer: grading akhir ffmpeg (saturasi/vibrance +, kurva kontras S lembut, `unsharp` ringan, upscale lanczos 720→1080) — mengangkat output Omni 720p yang cenderung lembut. Diuji dengan re-compose pilot lama (0 kredit) sebelum apa pun.

## 2. Prinsip "megah" (sinematografi properti kelas atas)

1. **Twilight is king**: blue hour + SEMUA lampu interior & taman menyala = shot paling menjual. Rasio: langit biru tua jenuh vs jendela amber hangat (kontras warna komplementer).
2. **Cahaya bertujuan (motivated)**: sebut sumbernya — downlight di soffit kayu, uplight menyapu dinding stucco, lampu taman di bawah tabebuia, cahaya jendela tumpah ke paving. Paving basah tipis = pantulan lampu (kesan mahal, tanpa ubah desain).
3. **Sudut**: 3/4 (dua sisi bangunan terlihat) > frontal. Low-angle lensa 1 m, 24 mm, verticals tegak. Atap mono-pitch dipotret ke arah naiknya = rumah terasa menjulang.
4. **Lapisan kedalaman**: foreground (cabang tabebuia / lampu bollard / rumput) – midground rumah – background langit. Gerak kamera melewati foreground = parallax = mahal.
5. **Skala manusia**: satu siluet dari belakang (berjalan ke pintu) membuat rumah terasa besar dan "bisa jadi kamu".
6. **Satu gerak per klip, tapi gerak yang terlihat**: push-in, rising crane, orbit 3/4, reveal dari balik foreground. Diam total hanya untuk shot detail.
7. **Grading konsisten** satu video satu palet (warm ivory + teak + deep teal sky), kontras lembut, highlight tidak pecah.

## 3. Jalur inti TETAP: Bahan + referensi arsitek asli (P-195) — tidak diganti

Keputusan user 2026-12-03: jalur P-195 (Flow mode Bahan + 16 render arsitek dari Drive, `ARCHITECT_REFERENCES` + `resolveReference`) sudah ±99% tepat arsitekturnya dan WAJIB dipakai. Tidak ada tahap "buat gambar dulu". Semua tuning dilakukan DI ATAS jalur ini:

1. **Prompt video** (bukan referensi): cahaya dari tuning `visual-bible.ts`, urutan prompt CAMERA → ACTION → LIGHT → lock → AVOID agar gerak kamera tidak kalah.
2. **Variasi sudut lewat pilihan referensi + format**: render berbeda per klip (row / unit Gold-Plat-Diamond / gate / clubhouse / interior). Klip 1 & 3 pilot kembar karena keduanya `STREET_ROW` + `ref-nagoya-row.jpg` → aturan: satu referensi maksimal sekali per video.
3. **Grading composer** 0 kredit (§2a).

Tidak diubah: `ARCHITECT_REFERENCES`, `resolveReference`, `VIDEO_ARCHITECTURE_LOCK`, `VIDEO_INTERIOR_LOCK`, unggah aset di Flow `ac76e6ca`, mode Bahan di `flow_engine.py`.

Ide "keyframe-first" (relight still lalu Flow Frame) DIBATALKAN sebagai jalur utama: berisiko menggeser arsitektur. Hanya dipertimbangkan lagi bila user minta, mis. untuk 1 shot time-lapse senja→malam.

## 4. Alur cerita: tulang 3 babak per video

Setiap format wajib mengisi 3 peran, bukan 3 gambar bebas:

| Klip | Peran | Aturan |
|------|-------|--------|
| 1 HOOK (0–3 dtk) | Gambar paling kuat + gerak sejak frame 1 | Twilight hero / reveal dari balik foreground / time-lapse lampu menyala. Narasi = pertanyaan atau kalimat yang membuka rasa ingin tahu. |
| 2 PERJALANAN | Penonton "masuk" | Skala berbeda dari klip 1 (wide→medium, eksterior→ambang pintu/interior). Arah gerak meneruskan klip 1 (kanan→kanan; maju→maju). |
| 3 PAYOFF | Perasaan memiliki | Interior hangat / siluet tiba di rumah / crane-up penutup. Kalimat penutup persona (`PERSONA_MEANING.endLine`). |

Aturan kesinambungan (dicek kode, `checkStoryboard`):
- Tidak boleh ada `frame` + `reference` + crop yang sama dua kali dalam satu video.
- Skala shot wajib berubah tiap klip (WIDE / MEDIUM / CLOSE / INTERIOR).
- Waktu hanya maju (golden → blue → night; pagi → siang), tidak mundur.
- Arah gerak tidak bertabrakan (lateral kiri lalu kanan dilarang berurutan).
- Match-cut: aksi akhir klip N = awal klip N+1 (mis. siluet sampai pintu → pintu terbuka dari dalam).
- 3 narasi dibaca berurutan harus membentuk 1 kalimat cerita utuh (diperiksa LLM proofreader yang sudah ada).
- Rotasi 7 hari tetap; tambahan: hook pembuka juga tidak boleh sama 7 hari.

## 5. Perubahan kode (berurutan, kecil)

| Tahap | File | Isi | Biaya uji |
|-------|------|-----|-----------|
| T1 | `cinematography.ts` | `LIGHTS` impor blok SKY + LUXURY LIGHTING dari `visual-bible.ts` (tuning user); frame baru `FACADE_3Q_LOW`, `REVEAL_FOREGROUND`, `THRESHOLD` (ambang pintu); `scale` per frame | 0 |
| T2 | `formats.ts` | Tambah `role: HOOK/JOURNEY/PAYOFF`; perbaiki 5 format yang mengulang frame (`GOLDEN_KE_BLUE`, `KOLAM_PAGI`, `MINI_GOLF`, +2); tulis ulang hook klip 1 semua format | 0 |
| T3 | `director.ts` | `checkStoryboard` + aturan kesinambungan §4; satu referensi maks sekali per video; urutan prompt: CAMERA → ACTION → LIGHT → lock ringkas → AVOID | 0 |
| T6 | `tests/video-director.test.ts` | Tes: tak ada klip kembar, skala berubah, waktu maju, prompt video ≤ 100 kata | 0 |
| T7 | `video-composer.ts` | Subtitle lebih besar (±6% tinggi layar), safe-zone Reels (atas 12%, bawah 20%), fade 0.3 dtk antarklip bila tidak ada match-cut | 0 (re-compose) |
| T0 | `video-composer.ts` | Grading akhir (saturasi, kontras, ketajaman, upscale 1080) diuji ke pilot lama | 0 (re-compose) |
| P2 | Pilot video | `GOLDEN_KE_BLUE` v2 3 klip, Bahan + referensi arsitek, prompt cahaya baru | 72 kredit, izin user |

`HERMES_MEDIA_PAUSED=true` tetap sampai user setuju hasil P2.

## 6. Contoh hasil target: `GOLDEN_KE_BLUE` v2 (Nagoya Diamond)

1. **HOOK** — `FACADE_HERO` ref `ref-nagoya-diamond.jpg`, golden hour majestic sky, slow push-in. Lampu soffit & jendela menyala satu per satu. VO: "Ada saat ketika sebuah rumah mulai bercerita."
2. **PERJALANAN** — `STREET_ROW` ref `ref-nagoya-row.jpg`, lateral track dari balik cabang tabebuia, blue hour, siluet berjalan ke pintu kayu, paving basah memantulkan lampu. VO: "Lampu taman menyala, langkah melambat dengan sendirinya."
3. **PAYOFF** — `INTERIOR_LIVING` dari ambang pintu, warm evening, gimbal maju ke ruang double-height. VO: "Ketenangan yang layak kamu miliki." → outro logo.

## 7. Risiko

- Referensi Bahan mendominasi komposisi → gerak kamera bisa tetap kecil; diukur di P2 (frame awal vs akhir tiap klip harus beda jelas).
- Suara Omni per klip bisa beda warna suara antarklip → cek di P2; cadangan: VO satu kali di composer (keputusan user).
- Jendela lock `08:00–09:00 WIB` Flow (`lane: scheduled`) tetap berlaku untuk pilot.

## 8. Hook & Funnel (riset 2026-12-03)

### Temuan riset (bukti terkuat dulu)
- Studi Toluna × Meta: iklan yang menampilkan **brand + pesan inti dalam 5 detik pertama** 1,7x lebih mungkin mendorong niat beli kuat; gabungan audio + visual mengalahkan visual saja; brand muncul di beberapa adegan = 1,8x.
- Meta: video harus bisa dipahami **tanpa suara** (teks di layar wajib); "skip rate" Instagram dihitung dari tontonan yang di-skip < 3 detik → 0–3 dtk adalah penentu.
- Panjang Reels properti 15–30 dtk (sesuai `VIDEO_MIN/MAX_SEC`).
- Funnel: TOFU = cerita/rasa (bukan jualan), MOFU = bukti yang dibungkus cerita, BOFU = bukti + ajakan jelas. Satu alur besar lintas hari: dunia/rasa → bukti → undangan.
- Developer premium (BNW Dubai, Tropicana, Cheung Kong) meninggalkan bahasa "spesifikasi & fasilitas", jualan lewat gaya hidup & makna rumah — sejalan doktrin soft selling.
- Catatan: angka retensi per jenis hook di blog agensi (mis. POV 42%) tidak bisa diverifikasi; dipakai sebagai arah, bukan target.

### Temuan di kode kita (masalah nyata)
- Video di kalender HANYA muncul di slot 2 MOFU (hari ganjil) atau slot 3 BOFU (hari genap) — `content-media-worker.ts:462-469`. Tidak pernah TOFU.
- Tapi perpustakaan format: 25 TOFU, 20 MOFU, **1 BOFU** (`KUNCI_PERTAMA`). Setengah video (BOFU) dipilih dari format yang tidak cocok.
- Brief slot BOFU menyuruh "Offer Hook dengan angka resmi … CTA WA & Booking Rp5 Juta" (`:553`), sedangkan director melarang angka/booking di narasi → bertabrakan; tidak ada tempat resmi untuk harga di video.
- Tidak ada **teks hook di layar** detik 0; logo baru muncul di outro (melewati jendela 5 dtk).

### Desain hook (soft selling, tetap memikat)
Detik 0–3 = gambar terkuat + gerak sejak frame pertama + teks hook di layar (3–7 kata, besar, tanpa harga) + logo kecil The Park di pojok. Jenis hook (diputar, tidak sama 7 hari):
1. **POV**: "POV: pulang kerja, dan ini yang menyambutmu."
2. **Pertanyaan reflektif**: "Kapan terakhir pulang tanpa terburu-buru?"
3. **Rasa penasaran**: "Rumah ini paling cantik jam enam sore."
4. **Identitas persona**: "Untuk kamu yang ingin anak tumbuh di jalan yang aman."
5. **Transformasi waktu**: senja → malam, lampu menyala satu per satu (visual, teks minimal).
6. **Kontras halus**: "Bising di luar. Tenang di sini."

### Peran funnel di video
| Funnel | Tujuan | Hook | Isi 3 klip | Narasi (suara) | Teks/kartu akhir (sistem, bukan AI) |
|---|---|---|---|---|---|
| TOFU | jangkauan, rasa | POV / penasaran / transformasi | rasa & momen | reflektif, tanpa fakta | logo + "The Park Townhouse Sukoharjo" |
| MOFU | pertimbangan, bukti | pertanyaan / persona | momen yang memperlihatkan bukti nyata (garasi dalam, double-height, clubhouse Nagoya, koridor kota) | reflektif, fitur hanya sebagai bagian cerita | chip fakta 1 baris (mis. "Garasi dalam · Smart door lock") + "Survei privat via WA" |
| BOFU | aksi | identitas / undangan | penutup emosional "kunci pertama, pulang, keluarga" | tetap lembut, tanpa angka | kartu harga dari pricelist sistem ("Mulai Rp… · Booking Rp5 Juta") + tombol WA; harga hanya di kartu & caption |

Prinsip BOFU: **lembut di suara, jelas di kartu.** Harga ditulis kode dari `playbook-v1-2-knowledge` (bukan AI), sama seperti plakat poster.

### Perubahan kode tambahan
| Tahap | File | Isi |
|---|---|---|
| T8 | `formats.ts` | Tambah ≥8 format BOFU + perkuat MOFU (bukti dalam cerita); field `hookType`, `hookText` |
| T9 | `director.ts` | `pickFormat` wajib cocok funnel slot (bukan skor +1); rotasi hookType 7 hari |
| T10 | `video-composer.ts` | Teks hook 0–3 dtk + logo kecil sejak detik 0; kartu akhir per funnel (MOFU chip fakta, BOFU harga sistem) |
| T11 | `content-media-worker.ts` | Brief slot video BOFU diselaraskan: angka hanya di kartu/caption, bukan narasi |
| (keputusan user) | kalender | Opsi: jadikan video juga muncul di TOFU (Reels = format jangkauan terbaik) |

Sumber: tolunacorporate.com/what-makes-short-form-video-ads-work-meta-toluna-study · searchengineland.com (Meta native Reels ads) · stackmatix.com/blog/meta-ads-funnel-strategy · upbinger.com/blog/brand-narrative-ad-funnels · gulfnews.com (BNW brand film) · marketech-apac.com (Tropicana brand film) · zocialone.ai (skip rate & retention chart).

## 9. Revisi user 2026-12-03 (setelah re-compose v2): hook, font, transisi, audio — RENCANA

Kritik user: teks hook di layar ("Rumah ini paling cantik jam enam sore") tidak bermakna & tidak terasa hook; font & warna jelek → teks di layar HANYA subtitle. Transisi antarklip harus halus. Omni hanya boleh menghasilkan suara narator + suara suasana; backsound/musik ditambahkan sistem lewat ffmpeg, konsisten satu lagu sepanjang video.

### 9.1 Mekanisme acuan: agent video-clipper di hades (`/opt/video-clipper-agy/clipper_worker.py`)
- Transisi: `xfade=transition=<style>:duration=0.35` antarsegmen + `acrossfade` audio dengan durasi sama.
- BGM: 1 file dari `assets/bgm` (5 lagu Incompetech, katalog mood), `-stream_loop -1 -ss <offset acak>`, `volume=0.38`, `afade` out 1,2 dtk.
- Ducking: `sidechaincompress=threshold=0.05:ratio=2.8:attack=15:release=280` dengan kunci = suara narator (BGM turun saat ada suara).
- Suara: `highpass, afftdn, equalizer 3 kHz, acompressor, loudnorm=I=-14`, lalu `amix normalize=0` + `alimiter`.
- Font subtitle: Poppins ExtraBold (file font dibawa sendiri di `assets/fonts`), bukan font sistem.
Yang diadopsi: xfade+acrossfade, BGM 1 lagu + ducking sidechain, loudnorm, font dibundel. Yang TIDAK diadopsi: zoom/shake/flash/SFX keras (gaya promo, bukan soft selling premium), offset BGM acak (kita pilih offset tetap per lagu agar mulai di bagian yang enak).

### 9.2 Perbedaan penting kasus kita
Audio klip Omni = narator + suasana dalam SATU track (tidak bisa dipisah). Konsekuensi:
- Kunci ducking = audio klip difilter pita suara manusia (`highpass=250,lowpass=3500`) + `agate` agar suara jangkrik/angin yang stabil tidak membuat BGM terus turun.
- Level antarklip disamakan dulu (`loudnorm` per klip) supaya suasana & suara narator tidak naik-turun antar scene.

### 9.3 Rencana perubahan
| # | File | Isi |
|---|---|---|
| A1 | `director.ts` `compileClipPrompt` | AUDIO baru: narator berbicara di detik ±1–6 (+ jeda di ujung untuk transisi), suasana alami sesuai cahaya (`AMBIENCE`), dan larangan tegas: `NO music, no score, no piano, no singing, no sound effects`. Hapus "gentle cinematic piano underneath". |
| A2 | `bible.ts` | Narasi maks 12 kata (dari 15) agar suara selesai sebelum crossfade. |
| A3 | `video-composer.ts` | Transisi `xfade` 0,6 dtk antarklip: `fade` (dissolve) default; `fadeblack` bila lompatan waktu besar (golden → malam) — dipilih kode dari `LIGHT_ORDER`. Audio `acrossfade` 0,6 dtk. |
| A4 | `video-composer.ts` | Rantai audio: per klip `highpass=80` + `loudnorm` → acrossfade → BGM 1 lagu (fade-in 1 dtk, volume dasar rendah, ducking sidechain pita suara) → BGM naik lembut saat outro lalu fade-out → `loudnorm=I=-14:TP=-1.5` + `alimiter` (standar Reels). |
| A5 | `public/brand/bgm/` + katalog | 3–5 lagu tenang premium (piano/ambient/akustik), mood dipilih kode dari cahaya & emosi format (pagi = akustik ringan, senja/malam = piano hangat). Offset mulai tetap per lagu. |
| A6 | `video-composer.ts` | Hapus teks hook di layar & logo atas (sesuai "fokus subtitle saja"; brand tetap di outro). Subtitle: font dibundel di `public/brand/fonts/` (kandidat Plus Jakarta Sans / Montserrat SemiBold, lisensi OFL), putih bersih, bayangan lembut tanpa kotak, ukuran ±46 px @1080. Kartu akhir pakai font yang sama. |
| A7 | `video-composer.ts` | Waktu subtitle dari timeline NYATA (durasi klip setelah crossfade) + deteksi awal/akhir suara narator (`silencedetect` pada pita suara) → subtitle muncul tepat saat narator bicara. |
| A8 | `formats.ts` + `director.ts` | Hook = gambar pembuka terkuat + KALIMAT NARASI PERTAMA (diucapkan + jadi subtitle). Tulis ulang narasi klip 1 semua format jadi hook bermakna (lihat 9.4). `hookText` di layar dihapus; `hookType` tetap untuk rotasi. |
| A9 | `tests/video-director.test.ts` | Tes: prompt melarang musik, narasi ≤ 12 kata, pilihan transisi sesuai lompatan waktu. |
| Uji | lokal | Re-compose 0 kredit pakai klip pilot lama + 1 lagu BGM → user dengar. Catatan: klip lama masih membawa piano Omni; bersihnya baru terbukti di pilot video baru. |

### 9.4 Prinsip hook narasi (pengganti teks hook)
Hook bagus = konkret, menyentuh situasi nyata penonton, memancing "itu aku banget" atau "lalu?". Bukan klaim kosong.
- Situasi nyata: "Jam tujuh malam, macet, capek… lalu gerbang ini terbuka."
- Pertanyaan yang menyentuh: "Kapan terakhir kamu pulang tanpa buru-buru?"
- POV: "Bayangkan ini jalan pulangmu setiap sore."
- Kontras: "Di luar bising. Begitu masuk, semuanya melambat."
- Persona: "Buat kamu yang ingin anak main sepeda tanpa was-was."
Semua tanpa angka/harga, maks 12 kata, diperiksa LLM proofreader yang sudah ada.

### 9.5 Keputusan user yang dibutuhkan
1. Lisensi BGM: lagu Incompetech yang ada = CC-BY (wajib kredit "Music by Kevin MacLeod" di caption) — atau cari lagu bebas atribusi (mis. Pixabay Music).
2. Logo kecil di atas selama video: hapus (fokus subtitle) atau tetap.
