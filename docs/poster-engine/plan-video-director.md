# Rencana: AI Video Director untuk Google Flow (2026-12-02)

## Kenapa
Video belum pernah sukses di produksi (0 DONE, 10 FAILED, 17 CANCELLED) dan arsitekturnya berbeda dari carousel:
3 adegan hardcode, teks-saja tanpa referensi fasad, tanpa planner/persona/funnel, tanpa QC, narasi harga basi
("enam ratus lima puluh jutaan"), klaim clubhouse untuk semua cluster, teks AI di gerbang.

## Riset skill (github.com/anthropics/skills)
- Tidak ada skill khusus prompt video/storyboard/sinematografi.
- Dipakai sebagai pola: **skill-creator** (tangkap tujuan -> SKILL.md + references -> evals with-skill vs baseline -> nilai -> iterasi)
  dan **brand-guidelines** (identitas dikunci sebagai aturan tetap). Kita membangun skill sendiri: `flow-video-director`.

## Fakta Google Flow (dicek 2026-12-02, tanpa render)
- Mode video punya sub-mode **Frame** (frame awal/akhir -> video) dan **Bahan** (ingredients/referensi gambar).
- Model: Omni 1.2 Flash, Veo 3.1 Lite (Omni 1.1, Veo 3.1 Fast/Quality dihentikan 5 Des 2026).
- Klip 8 detik, 720p, 9:16.

## Keputusan user
- Narasi: suara bawaan Flow/Omni.
- Durasi: menyesuaikan konsep, 18-30 detik (3 klip ~22-24 dtk atau 4 klip ~30 dtk, dipotong rapi oleh composer).
- Boleh cek Flow tanpa render (sudah).

## Arsitektur target (sejajar dengan carousel)
```
slot kalender (brief, cluster, persona, funnel)
  -> Video Director (LLM + cadangan deterministik)  -> storyboard JSON (beat emosi, shot, kamera, naskah VO per klip)
  -> carousel slot yang sudah LOLOS QC               -> frame awal per klip (konsistensi arsitektur)
  -> Prompt compiler (template tetap, batas panjang)  -> Hermes/Flow mode Frame (fallback: Bahan + ref-fasad)
  -> QC video (sampling frame -> vision: fasad cocok, tanpa teks AI, tanpa artefak) -> ulang klip yang gagal saja
  -> Composer ffmpeg: trim sesuai storyboard, teks/harga dari pricelist, logo outro, subtitle = naskah VO
```

### 1. Video Bible (satu sumber kebenaran)
- Reuse `BUILDING_BIBLE`, `ARCHITECTURE_LOCK`, `ref-fasad-*.jpg` dari carousel.
- Fakta cluster: clubhouse HANYA Nagoya; Osaka/Tokyo koridor Jl. Jenderal Sudirman; unit/LT dari pricelist Desember.
- Larangan: teks/huruf/signage buatan AI, bentuk/warna rumah lain, harga di gambar, orang menghadap kamera dekat (wajah AI).

### 2. Director: storyboard dulu
- Alur 3 babak per funnel: Hook (0-3 dtk, masalah/keinginan persona) -> Nilai/bukti (ruang, fasilitas, rasa tinggal) -> CTA (survei).
- Tiap klip: tujuan emosi, shot (dolly-in, slow push, crane, parallax, orbit pelan), frame awal (slide carousel mana), naskah VO Bahasa Indonesia <= 20 kata (muat 8 dtk), tanpa angka harga di VO kecuali dari pricelist.
- Persona & funnel menentukan hook dan nada (P1 keluarga, P2 pengusaha, dst.).

### 3. Prompt compiler (template Flow)
`SUBJEK & KUNCI ARSITEKTUR | KAMERA | GERAK | CAHAYA | SUASANA/EMOSI | AUDIO (VO persis + ambience) | LARANGAN` — panjang dibatasi, tanpa instruksi teks di video.

### 4. QC & composer
- QC: 3 frame per klip -> vision bandingkan ke referensi fasad + deteksi teks/artefak; gagal -> ulang klip itu (maks 1x), lalu FAILED untuk ditinjau.
- Composer: durasi akhir 18-30 dtk sesuai storyboard (bukan 7,5 dtk tetap), subtitle dari naskah VO yang sama, harga & CTA dari pricelist (`ENTRY_PRICE_LABEL`), outro 2 logo; gagal compose = FAILED (tidak diam-diam kirim klip mentah).

### 5. Skill `flow-video-director` (pola skill-creator)
- `.claude/skills/flow-video-director/SKILL.md` + `references/` (video-bible.md, cinematography.md, emotion-arcs.md, flow-constraints.md) + `evals/evals.json`.
- Kode runtime memakai isi yang sama dari `server/video-director/*` (satu sumber, tidak dobel).

### 6. Evaluasi sebelum kredit dibakar
- ~10 brief uji (persona x cluster x funnel): storyboard & prompt dinilai rubrik (konsistensi arsitektur, alur emosi, fakta, bebas teks AI, muat 8 dtk) — Director baru vs prompt sekarang.
- 1 pilot penuh di produksi (Frame + Omni 1.2 Flash vs Veo 3.1 Lite 1 klip masing-masing untuk memilih model), ditinjau user, baru `HERMES_MEDIA_PAUSED=false`.

## Urutan kerja
1. Video Bible + storyboard schema + Director (LLM + cadangan) + prompt compiler + tes unit.
2. Ubah Hermes/flow_engine: dukung mode Frame (unggah frame awal) & Bahan; backup file di /opt/flow-service dulu.
3. QC video + composer berbasis storyboard.
4. Skill + evals; bandingkan dengan prompt lama.
5. Pilot 1 video (izin user untuk kredit), review, lalu buka jeda.

## Tambahan permintaan user (2026-12-02): soft selling, variasi harian, kualitas sinematik

### A. Doktrin soft selling (wajib di setiap video)
- Jual perasaan & momen, bukan spesifikasi: "rasa pulang", "pagi yang tenang", "anak main dengan aman" — fitur (garasi dalam, one-gate RFID, smart lock, clubhouse) muncul sebagai bagian cerita, tidak disebut sebagai daftar.
- Penonton jadi "tokoh utama" (POV / future pacing tersirat): ia membayangkan hidupnya di sana tanpa disuruh.
- Narasi Omni: 1 kalimat reflektif per klip (<= 15 kata), TANPA harga, TANPA "beli sekarang/promo/diskon". Harga & info hanya di caption/teks akhir yang halus.
- CTA lembut di akhir: undangan, bukan tekanan (mis. "Ada rumah yang menunggu ceritamu." + logo). Kelangkaan tidak diucapkan.
- Makna terselubung per persona: P1 tumbuh-kembang anak & rasa aman; P2 privasi, prestise, ruang kerja; P3 pulang lelah disambut tenang; P4 pulang kampung / orang tua aman; P5 cucu berkunjung, hidup tanpa repot; P6 anak mandiri yang tetap terlindungi.

### B. Perpustakaan format harian (rotasi, tidak berulang dalam 7 hari)
| Format | Inti cerita | Cluster |
|---|---|---|
| POV Pulang | first-person: gerbang RFID terbuka -> garasi -> lampu rumah hangat menyambut | semua |
| Pagi Pertama | cahaya pagi masuk jendela, kopi di meja, tirai bergerak pelan | semua |
| Golden -> Blue Hour | fasad sama dari sore ke malam, jendela menyala hangat | semua |
| Detail Sensorik (ASMR visual) | makro tekstur kayu, smart lock berbunyi klik, air kolam beriak | semua (kolam: Nagoya) |
| Momen Keluarga Tanpa Wajah | siluet/tangan/dari belakang: anak berlari di koridor, makan malam | semua |
| Sore di Clubhouse | kolam, gym, mini golf — santai | Nagoya saja |
| Reveal Koridor | drone/crane naik memperlihatkan deretan rumah & jalan | Osaka/Tokyo (koridor Sudirman), Nagoya (Tentara Pelajar) |
| Malam Tenang | blue hour, jalan lengang, satpam & CCTV sebagai rasa aman | semua |
| Hujan Sore di Teras | hujan, teh hangat, garasi dalam = tidak kehujanan | semua |
| Kontras Halus | dari "sempit & terburu-buru" (simbolik, tanpa menjelekkan) ke lapang & tenang | semua |
- Setiap video menyimpan "signature" (format, resep cahaya, gerak kamera utama, persona) di `render_meta`, seperti carousel, agar rotasi terjaga.

### C. Perpustakaan sinematografi
- Cahaya: golden hour backlight hangat; blue hour + jendela kuning hangat (hero eksterior); pagi lembut overcast; interior "bright & airy" seimbang luar-dalam; malam ambient tenang.
- Sudut: eye-level satu titik hilang (garis vertikal lurus); low-angle hero fasad; high-angle drone reveal; POV setinggi mata; over-the-shoulder; makro detail.
- Lensa (dideskripsikan): 24mm arsitektur dengan garis vertikal tegak (tanpa distorsi fisheye); 35mm natural; 85mm detail depth-of-field dangkal.
- Gerak: SATU gerak per klip — slow dolly-in, lateral tracking (parallax), crane-up reveal, slow orbit, gimbal walkthrough, atau locked-off statis dengan gerak di subjek (tirai, air, cahaya).
- Larangan visual: tulisan/huruf/signage AI, wajah close-up, distorsi garis bangunan, perubahan bentuk/warna fasad antar-klip, orang lain di jendela.

### D. Teknik Google Flow yang dipakai (riset)
- Frames to Video: frame awal = slide carousel yang lolos QC (fasad terkunci); frame akhir opsional untuk transisi terkontrol.
- Prompt merujuk input secara eksplisit dan tidak bertentangan dengannya; detail arsitektur penting DIULANG di setiap klip.
- Struktur prompt berbasis shot: [komposisi shot] [subjek & aksi] [lingkungan] [gerak kamera + waktu] [cahaya] [suasana/emosi] [audio: narasi + ambience] [larangan]; ±100-180 kata.
- Draf 360p (kredit lebih kecil) dipakai untuk QC awal bila perlu; final 720p.
- Omni 1.2 Flash: klip native sampai 15 dtk & extend dengan konteks klip sebelumnya -> durasi 18-30 dtk bisa 2 klip panjang yang menyambung, dipilih Director sesuai konsep.

Sumber riset: panduan prompt Veo (Google Cloud), blog Google Flow (Frames/Ingredients, Veo 3.1, Omni 1.1/1.2 Flash), Flow Help Center, panduan video real estate (Luxury Presence, Inman, Serhant, Property Finder), praktik fotografi arsitektur (Imagen, HomeJab, Scott Kelby).

## Status implementasi (P-193, 2026-12-02)
- Langkah 1 selesai: `server/video-director/` (bible, cinematography, 35 format, director), integrasi antrean video & composer, tes `tests/video-director.test.ts`, skill `.claude/skills/flow-video-director/SKILL.md`, eval `scripts/video_director_eval.ts`.
- Eval tanpa kredit (10 brief): lama -> baru soft selling 1.4->5.0, alur emosi 1.8->5.0, sinematografi 3.1->5.0, konsistensi arsitektur 3.0->5.0, fakta 1.3->4.9; 10 format unik; 0 pelanggaran.
- Belum: patch flow_engine mode "Bahan" (`docs/poster-engine/flow_engine_video_reference.patch`), QC frame video berbasis vision, frame awal dari carousel, pilot berbayar kredit (butuh izin user), buka `HERMES_MEDIA_PAUSED`.
