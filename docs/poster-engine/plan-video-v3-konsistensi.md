# Rencana Video v3 — Konsistensi (Arsitektur, Suara, Cerita)

Status: RENCANA 2026-12-03 (P-198), menunggu keputusan user (§6). Dasar: kritik user atas video sistem
`raka slot-d3-s2` (Osaka, GOLDEN_KE_BLUE) dibanding pilot 1 Nagoya yang disukai.

## 1. Diagnosis (terukur, bukan tebakan)

| Klip | Kata user | Penyebab nyata |
|---|---|---|
| 1 | arsitektur bagus, suara jelek, ada tulisan jalan | Mode Bahan MENYALIN komposisi referensi `ref-osaka-unit` (bahkan orang berjalannya) → arsitektur tepat. Tulisan "Cluster Osaka, koridor Jl…" = nama tempat di prompt dibaca Omni sebagai teks (SUDAH diperbaiki, deploy 11:25). Suara: Omni membuat suara baru tiap klip (ketiganya wanita, F0 190-203 Hz, warna suara beda). |
| 2 | suara & tabebuia bagus, rumah tidak sesuai konsep | Referensi `ref-osaka-tokyo-boulevard` = foto boulevard/tembok, rumah hampir tak terlihat → Omni MENGARANG rumah (atap perisai abu-abu, bukan mono-pitch ivory). Referensi yang tidak menampilkan rumah dengan jelas = tidak ada kunci arsitektur. |
| 3 | masuk ke dalam bagus, suasana tidak dapat, interior diragukan, cerita menggantung | Referensi interior siang hari → prompt "senja hangat" kalah, hasil terang datar. Narasi klip 3 "Di dalam, hari ditutup dengan tenang." tidak menjawab hook klip 1, tidak ada penutup → langsung outro. |
| Pilot 1 (disukai) | konsisten | 3 klip memakai referensi Nagoya yang SAMA jenis/gayanya (row, diamond, row), semua senja → rumah & cahaya identik antar klip. |

Pelajaran inti: **di mode Bahan, referensi = komposisi + arsitektur + cahaya**. Prompt hanya mengatur gerak kamera
dan suasana. Jadi konsistensi ditentukan oleh PEMILIHAN REFERENSI, bukan oleh kalimat prompt.

## 2. Sumber kebenaran: Drive arsitek (WAJIB untuk setiap klip)

Folder `THE PARK TOWNHOUSE` (`11jYy2OCgx6hdNKJ3uyr1L_DU4YNw1IzD`), bisa diunduh publik dari server:
- Nagoya `CLUSTER NAGOYA/CLUSTER NAGOYA/RENDERING/FOTO`: ±17 render (katalog, tipe Gold/Plat/Diamond, B-06 + manusia,
  gerbang golden hour, clubhouse senja) + subfolder 27-11, 28-11, 30-11, 1-12.
- Osaka & Tokyo `KAWASAN/FOTO`: ±16 render (view Osaka 1/2, Tokyo 1, boulevard, gate Osaka/Tokyo, view dalam,
  "Kompleks Townhouse Modern Saat Senja") + subfolder 26-11, 30-11, siteplan 2-12.
- Interior: 25-11 (5), 30-11 (12: dapur, dapur lurus, kamar tidur, ruang tamu, ruang makan, laundry, KM, taman+kolam),
  2-12 (3: ruang makan, laundry).
Sekarang terpakai hanya 16 aset (P-195). Sisanya belum dikenal sistem.

## 3. Perubahan yang direncanakan

### R1. Pustaka Referensi v2 (katalog bertag) — inti perbaikan arsitektur
- Skrip sinkron `scripts/sync_architect_refs.ts` (server): daftar file Drive → unduh → simpan `public/brand/ref-pack/`
  → unggah ke project Flow (nama stabil `ref-<cluster>-<id>.jpg`). Jalan ulang bila arsitek menambah render.
- Katalog `server/video-director/ref-catalog.ts`, tiap referensi diberi tag (diisi sekali, dicek mata):
  `cluster`, `tipe` (Gold/Plat/Diamond/-), `ruang` (fasad/jalan/gerbang/aerial/clubhouse/ruang tamu/dapur/…),
  `komposisi` (eye-level jalan, hero 3/4, aerial, frontal), `cahaya` (siang/golden/blue/malam),
  `rumahJelas` (ya/tidak), `orang` (ya/tidak).
- Aturan pemilihan:
  1. Klip yang menampilkan rumah HANYA boleh memakai referensi `rumahJelas=ya` dari cluster yang sama
     (boulevard/tembok/siteplan tidak boleh untuk shot rumah).
  2. FRAME & gerak kamera di prompt diambil dari `komposisi` referensi (tidak memaksa "low-angle hero" pada foto jalan),
     karena Bahan menyalin komposisi.
  3. Cahaya klip = cahaya referensi (atau tetangga terdekat). Urutan waktu storyboard dibangun dari cahaya referensi
     yang tersedia, bukan sebaliknya.
  4. Satu video = satu cluster + satu tipe rumah, referensi eksterior sebisa mungkin satu "keluarga" render
     (seperti pilot 1).
- Pemeriksa baru: format/storyboard yang butuh referensi yang tidak ada (mis. interior malam) ditolak saat tes.

### R2. Interior & suasana
- Semua render interior = siang. Maka interior hanya dipakai dengan cahaya siang/pagi (BRIGHT_INTERIOR/SOFT_MORNING),
  ditempatkan SEBELUM adegan senja dalam urutan waktu, atau sebagai babak "siang yang lapang".
- Format yang menuntut "interior malam" diubah alurnya (mis. interior siang → teras senja → fasad malam).
- Interior pakai render terbaru (30-11/2-12) dan dicocokkan: ruang tamu, ruang makan, dapur, kamar tidur, taman+kolam.
- Suasana interior dihidupkan lewat aksi kecil yang tidak mengubah desain (tirai bergerak, uap teh, cahaya matahari
  bergeser), bukan mengubah jam.

### R3. Suara narator konsisten (perlu keputusan §6.1)
- Opsi A — Suara sistem (TTS) 1 suara tetap: Omni hanya membuat suasana ("no speech"), narasi dibuat TTS sekali per
  video, ditempel composer; subtitle presisi dari waktu TTS. Konsistensi 100%, bisa pilih suara pria/wanita.
- Opsi B — Tetap suara Omni: prompt mengunci profil suara yang sama di setiap klip + QC otomatis (nada & durasi);
  klip menyimpang dirender ulang (24 kredit/klip). Konsistensi membaik, tidak dijamin (tiap klip model mengarang ulang).

### R4. Cerita tidak menggantung
- Tiap format punya pasangan HOOK → PAYOFF: klip 3 wajib menjawab janji/pertanyaan klip 1 dan menutup dengan
  ajakan lembut yang DIUCAPKAN (mis. "Dan semua itu menunggumu pulang, di sini.").
- Penulis narasi LLM diberi peran klip 3 = "penutup yang menjawab hook + undangan lembut"; pemeriksa menolak klip 3
  yang hanya deskripsi.
- Kalimat penutup (endLine) muncul di kartu akhir sebagai gema kalimat terakhir, bukan kalimat baru.

### R5. QC otomatis sebelum dirakit (0 kredit kecuali ulang)
- Per klip: (a) teks/tulisan di frame (model vision murah via OpenRouter, 2-3 frame), (b) rumah cocok dengan referensi
  (vision: bandingkan frame vs referensi), (c) suara: ada narasi di detik 0.5-6, tanpa musik.
- Gagal → render ulang klip itu 1x (24 kredit); gagal lagi → slot FAILED dengan alasan jelas, tidak dikirim.

## 4. Yang TIDAK diubah
Jalur Flow mode Bahan + referensi arsitek, transisi dissolve/fadeblack, backsound sistem + outro pad, subtitle Poppins,
kartu akhir, grading, larangan musik Omni, larangan nama diri di prompt.

## 5. Urutan kerja & biaya
1. R1 sinkron + tag katalog (0 kredit; tag dicek mata dari lembar kontak, user konfirmasi).
2. R2 + R4 ubah format & penulis narasi + tes (0 kredit).
3. R3 sesuai keputusan (A: integrasi TTS, uji 0 kredit di laptop dengan klip lama; B: profil suara + QC).
4. R5 QC otomatis (biaya vision ±Rp beberapa ratus/video).
5. Pilot ulang 1 video sistem (72 kredit + kemungkinan ulang 24), cluster Nagoya & Osaka masing-masing 1 bila diizinkan.

## 6. Keputusan user
1. Suara: Opsi A (TTS sistem, suara tetap) atau Opsi B (tetap Omni + QC)? Pria atau wanita?
2. Interior hanya siang (sesuai render arsitek) — setuju?
3. Klip 3 boleh mengucapkan undangan lembut (tanpa harga) agar cerita tertutup — setuju?
