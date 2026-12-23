# Iklan Video The Park Townhouse — Progres Penyesuaian & Arsitektur

Terakhir diperbarui: 2026-12-18 21:55 WIB
Status keseluruhan: **sebagian** — kode & uji selesai, pilot berbayar 60 detik berhenti di adegan 4 karena kuota Nano Banana 3 akun Flow video habis (reset ±2026-12-19 10:50 WIB).

Dokumen ini melengkapi `handofads.md` (handoff awal) dan `progress.md` (P-390 sampai P-397).

---

## 1. Tujuan & Output yang Diharapkan

### Tujuan kreatif
Iklan video properti 60 detik untuk The Park Townhouse dengan strategi emosi:
**edukasi dulu → cahaya solusi → bukti → ajakan lembut (marketing di akhir)** — penonton merasa "ini kasusku" lalu solusi menempel di akhir.

### Output akhir yang diharapkan
Satu job produksi selesai (`state: completed`) berisi:
1. `ad.mp4` — 1080 × 1920 (9:16), 30 fps, H.264 + AAC 48 kHz stereo, durasi 60.000 dtk, tanpa musik, gerak foto pelan (push_in / pan_left / pan_right / zoom_out / drift_up), narasi TTS satu model untuk seluruh video.
2. `ad.srt` — 10 cue subtitle, satu per adegan, sinkron dengan audio adegan.
3. `qa/contact-sheet.jpg` — lembar kontak QA kiri referensi rv2 vs kanan hasil Flow per adegan.
4. Semua adegan memakai **referensi arsitektur rv2** yang benar-benar sesuai shot + cahaya (arsitektur tidak berubah dari referensi), karakter & alur konsisten (satu alur jalan kaki), dan transisi cahaya hanya di adegan REVEAL.
5. Tautan unduhan di UI Hermes (`/video`, `/subtitle`, `/qa`).

### Struktur 10 adegan yang disepakati (contoh pilot)
| # | Role | Shot | Cahaya | Referensi |
| --- | --- | --- | --- | --- |
| 1–4 | EDU | GATE, STREET_ROW, FACADE_HERO, GARAGE_ENTRY | BLUE_HOUR | rv2-N37, N38, N30, N10 |
| 5–7 | EDU | INTERIOR_LIVING, INTERIOR_KITCHEN, TERRACE | BRIGHT_INTERIOR | rv2-I09, I16, I15 |
| 8 | REVEAL | GATE | GOLDEN_HOUR | rv2-N14 |
| 9 | PROOF | CLUBHOUSE | GOLDEN_HOUR | rv2-N15 |
| 10 | CTA | FACADE_HERO | GOLDEN_HOUR | rv2-N09 |

Aturan role: EDU tanpa nama brand/hard-sell; fase marketing (REVEAL/PROOF/CTA) wajib menyebut brand dengan lembut; CTA wajib ajakan lembut; narasi ≤ 12 kata & ≤ 64 karakter (agar subtitle Playfair muat 2 baris).

---

## 2. Arsitektur Fitur

```
Knowledge DSOS + 99 Surat Cinta
        │
        ▼
[Planner 9Router] server/ad-prompt-planner.ts  (bundle: /opt/hermes-dashboard/video-ad-planner.mjs)
        │  plan JSON: title, scenes[sceneRole, shotType, light, motion, durationSec,
        │  narration, subtitle, imagePrompt, videoPrompt, educationPoint, referenceKey/File,
        │  referenceArchitecture], continuity{character,route,lightRule,cameraRule}, ttsModel
        ▼
[Metadata + Resolver] server/ad-ref-metadata.ts + server/ad-reference-resolver.ts
        │  metadata jujur 66 rv2 (scenes, light, interior, scale, zone, architecture)
        │  resolver ketat: shot harus ada, interior wajib BRIGHT_INTERIOR, eksterior light persis,
        │  cluster cocok/ANY/OsakaTokyo, tipe beda → Infinity; menu shot per cluster+tipe
        ▼
[Hermes API] server/video_ad_routes.py → server/video_ad_production.py
        │  _validate(plan, confirm_paid=True) → lock → worker thread
        │
        ├─ Fase 1: SEMUA narasi dibuat dulu (server/video_ad_voice.py)
        │     model dikunci 1 untuk seluruh video; cache berprofil meta.json
        │     (text, voice, model, style_sha256, duration, loudness);
        │     cek anomali durasi/tempo → regenerate sekali model sama (use_cache=False);
        │     total narasi > 60 dtk → gagal sebelum Flow
        │
        ├─ Fase 2: Flow per adegan (server/video_flow.py, Chrome terisolasi Xvfb :98 / CDP :9223)
        │     prompt panel chat kanan flow.google.com; lampiran rv2 + gen-<sha256 frame sebelumnya>;
        │     find_reusable(prompt, references) → pakai ulang output asli tanpa biaya;
        │     submit berbayar hanya jika belum ada output cocok;
        │     verifikasi 1 turn selesai dengan prompt unik, unduh original (kualitas 'original')
        │
        ├─ Fase 3: lembar kontak QA (PIL 360×640, kiri referensi vs kanan hasil)
        │
        └─ Fase 4: komposer (server/video_ad_composer.py) → ad.mp4, ad.srt, 1080×1920 60 dtk
        ▼
[Hermes UI] server/hermes_settings_video.js — status job, model narasi, ringkasan adegan
[role/poin edukasi/fidelity arsitektur], tautan unduh video, subtitle, lembar kontak QA.
```

### Komponen & tanggung jawab
- **Planner** (`server/ad-prompt-planner.ts` → bundle `video-ad-planner.mjs`): minta JSON rencana ke 9Router; prompt memuat strategi emosi, `SHOT_GUIDE` ringkas, menu shot+light, aturan cahaya/continuity/brand/CTA; retry 2× dengan umpan balik penolakan; `max_tokens: 16384`; guard narasi ≤ 64 karakter; `brandTerms` membuang akhiran lokasi.
- **Metadata & resolver** (`server/ad-ref-metadata.ts`, `server/ad-reference-resolver.ts`): sumber kebenaran 66 render rv2; tidak mengarang shot yang tidak ada (mis. `DETAIL` tidak tersedia, `AERIAL` hanya Osaka/Tokyo); blok `architecture` EN dipakai untuk fidelity prompt.
- **Voice** (`server/video_ad_voice.py`): satu model per job, tanpa fallback model di tengah video; model: `gemini-3.8-flash-tts` (utama), `gemini-3.8-flash-lite-tts`, `gemini-3.1-flash-tts-preview` (sementara), `edge-tts` (gratis sementara, voice `id-ID-GadisNeural`, rate −8%); retry 429/503 mengikuti `RetryInfo.retryDelay`; kuota harian (`per day`/`perday`) → `VoiceQuotaError`; output PCM (`audio/l16`) dikonversi ke WAV via ffmpeg; audio senyap ditolak (`max_db < -50`).
- **Produksi** (`server/video_ad_production.py`): validasi ketat, kunci job, `_check_pause()` dari `HERMES_MEDIA_PAUSED`, lampiran kedua `gen-<sha256[:24]><ext>` (0600) dari frame asli sebelumnya, reuse Flow per prompt+referensi, lembar kontak QA, `_public` menambah `tts` & `qa_url`.
- **Flow** (`server/video_flow.py`): otomasi panel kanan Flow di profil terpisah (`~/.local/share/flow-video`); validasi nama file referensi (anti-traversal), `find_reusable(prompt, references=...)` mencocokkan referensi, verifikasi hasil: cari turn dengan prompt sama yang selesai; retry Flow membuat baris prompt duplikat → kini memilih satu-satunya turn selesai (bukan wajib 1 baris).
- **Komposer** (`server/video_ad_composer.py`): gerak foto pelan + hold berbobot durasi, subtitle Playfair putih bawah tanpa shadow/outline/kotak, validasi WAV PCM (`_wav_duration`).
- **Rute & UI** (`server/video_ad_routes.py`, `server/hermes_settings_video.js`): `kind: video|subtitle|qa`; status produksi menampilkan model/voice, ringkasan role, poin edukasi, fidelity arsitektur, tautan QA.
- **Isolasi** (tidak boleh disentuh): VNC/Flow lama `:99`/`:5900`/`:6080`, CDP `:9222`, flow-api `:8090`, `/opt/flow-service`. Video memakai Xvfb `:98`, x11vnc `:5901`, noVNC `:6081` (`/vnc-video/`), CDP `:9223`, profil `~/.local/share/flow-video`, modul `/opt/hermes-dashboard/video_flow.py` + `video_ad_*.py`.
- **Keamanan `.env`**: pilot hanya membalik `HERMES_MEDIA_PAUSED=true` → `false` sementara lewat wrapper dengan `trap restore`, backup `.env` di `/home/Hades01/backup-video-ad-20261218-1645/developer-sales-os-api.env.pre-pilot2`, lalu selalu restore dan verifikasi sha256 `07f34cb2a9318fa2a6aeda48340ad9e553ddb4ffe0c90650856f33502a039c5e` + mode 600.

---

## 3. Yang Sudah Selesai

### Kode & deploy (18 Des 2026)
| File | Perubahan | md5 terdeploy |
| --- | --- | --- |
| `server/ad-ref-metadata.ts` | metadata jujur 66 rv2 + blok fidelity EN | lokal |
| `server/ad-reference-resolver.ts` | resolver ketat + `availableAdShots` | lokal |
| `server/ad-prompt-planner.ts` | role EDU/REVEAL/PROOF/CTA, continuity, guard brand/hard-sell/cahaya/CTA/narasi 64, retry 2×, `brandTerms` | bundle `2ba50a4c6423179bfc28ffe73bb697a2` |
| `server/video_ad_voice.py` | satu model per job, cache berprofil, loudness, retry RPM benar, dukungan 3.1 preview (PCM→WAV), `edge-tts` gratis | `a7a235460565719d5e454599248fe736` |
| `server/video_ad_production.py` | validasi baru, `voice_for(model)`, prompt fidelity+continuity, lampiran `gen-*`, QA sheet, anomali narasi | `63cbc2965112d758e16a4912ce071c44` |
| `server/video_flow.py` | referensi `gen-*`, reuse cocok referensi, validasi nama, turn selesai unik (tahan retry duplikat) | `8383c362c5d646c2ff55b5f2f84e22af` |
| `server/video_ad_routes.py` | route `/qa` (`image/jpeg`) | `0afa73ddf50089a85a6dff15d4ebb6b5` |
| `server/hermes_settings_video.js` | UI status/QA/ringkasan role/edukasi/fidelity | `f6bbdd44e1b5f4d1e6d3be5bc33baf54` |
| `tmp_uploads/pilot2_exec.py` | skrip pilot (bukan produksi): model edge-tts, polling status | lokal |

- Vendor `edge-tts` dipasang di `/opt/hermes-dashboard/vendor` (16 MB) — dependensi baru, alasan: TTS gratis sementara saat kuota Gemini habis.
- Semua unit layanan `active`: Hermes + flow-video/flow lama + 10 unit; `hermes-dashboard` sudah di-restart setelah deploy terakhir.
- Tes: bun planner/resolver 18 lulus + tsc bersih; Python 49 tes lulus di staging `/tmp/video-ad-verify` (termasuk 8 tes voice).
- Backup kode: `/home/Hades01/backup-video-ad-20261218-1645`, `...-1800`, `...-1730`, `...-2055`, `...-2140`.

### Pilot & data terkini
- **Pilot-1** (`d13b5eae7a3e42528424ca48ab45a280`): selesai 10/10 original, `ad.mp4` 60.000 dtk — dipakai sebagai dasar evaluasi user (feedback: POV/suara berubah, terlalu marketing, arsitektur melenceng).
- **Pilot-2** (arsitektur baru, plan "Surat Cinta: Gerbang Tenang", 10 adegan):
  - Narasi `edge-tts` 10/10 berhasil, gratis, ter-cache di `/opt/hermes-dashboard/data/video-ad-voice/` (durasi 4–5 dtk).
  - Adegan 1–3 Flow selesai **original**:
    - 1: flow job `1499747d8a6a4842b30d97ef9fb69ece` (sempat error, retry sukses) → `.../1499747d8a6a4842b30d97ef9fb69ece-a10e7eedfa9936bd.jpg`
    - 2: flow job `1ff7f344ce424e3d971a22a7aa7a8b61`
    - 3: flow job `59e6cb5e7fe64406985461e162d126cc`
  - Adegan 4: prompt terkirim (flow job `2a27fed325814769b071c5481a12d498`, ref `rv2-N10.jpg` + `gen-0142d88f1c0f9872932aa818.jpg`), tertahan di dialog konfirmasi Flow: *"You requested 1 image, which will use your last remaining Nano Banana 3 image for this 24-hour window (resets in about 13 hours)…"* dengan pilihan **Generate 1 image with Nano Banana 3** / **Switch to Nano Banana 2.1** / **Switch to Nano Banana 2 Lite**.
  - Adegan 5–10: narasi siap, belum dikirim ke Flow.
  - Job produksi terakhir: `583009d81caa4c108e8b074eb7627ddb` (failed di adegan 4, tidak ada submit baru setelah dialog).
  - `.env` aman: sha256 `07f34cb2…`, `HERMES_MEDIA_PAUSED=true`, mode 600; tmux `pilot2` berakhir.

### Kuota & temuan operasional
- Kuota harian free tier Gemini TTS: `gemini-3.8-flash-tts` habis lebih dulu, `gemini-3.8-flash-lite-tts` habis (limit 10 req/hari), `gemini-3.1-flash-tts-preview` habis setelah 3 narasi sukses (8 request terpakai) — semua reset ±2026-12-19 15:00 WIB.
- Kuota Flow: **per akun Google Flow**, model Nano Banana 3, jendela 24 jam. Profil video memakai akun `akunkomando` (terpisah dari Flow utama `/opt/flow-service` yang punya `acc1`, `acc2`, `acc3`, `yanaaalexandro`). Hari ini `akunkomando` sudah 13 gambar asli sukses (10 pilot-1 + 3 pilot-2) → Flow menyatakan tinggal 1 gambar; reset ±2026-12-19 10:50 WIB.
- Flow menghasilkan error generasi sesekali ("Terjadi error. Coba lagi."); klik retry sekali berhasil, tetapi membuat baris prompt duplikat → sudah ditangani di `video_flow.py`.
- Pipeline selalu membuat **satu gambar per prompt, satu prompt per adegan, berurutan** (10 prompt) — bukan batch banyak gambar sekaligus.
- Sampel audio untuk user: `C:\Users\user\Downloads\narasi-adegan1-3.1-preview.wav`, `narasi-adegan1-3.8-lite.wav`, `narasi-adegan1-edge-gadis.wav`.
- Hasil adegan 1 (untuk tinjau): `C:\Users\user\AppData\Local\Temp\flow-scene1.jpg`.

---

## 4. Yang Belum Selesai / Terblokir

1. **Pilot-2 belum menghasilkan video**: adegan 4 menunggu konfirmasi kuota Flow; adegan 5–10 belum di Flow; belum ada `ad.mp4`/`ad.srt`/lembar kontak QA untuk arsitektur baru.
2. **Penanganan dialog konfirmasi Flow**: `video_flow.py` belum mendeteksi dialog "last remaining image / Generate 1 image with Nano Banana 3" secara otomatis; saat ini berhenti di timeout. Perlu keputusan user (tunggu reset / switch model) dan/atau dukungan klik konfirmasi eksplisit.
3. **Review visual & audio oleh user** untuk arsitektur baru (fidelity arsitektur, POV/konsistensi karakter, kualitas suara edge-tts vs Gemini, subtitle, durasi).
4. **Keputusan model TTS final**: edge-tts gratis sementara vs kembali ke Gemini 3.8 setelah kuota reset (visual Flow bisa di-reuse; audio dibuat ulang dengan model final).
5. **Keputusan model gambar final**: tetap Nano Banana 3 (tunggu reset) atau campur 2.1/2 Lite (risiko konsistensi).
6. **`progress.md`**: P-397 sudah ditambahkan; P-393/P-395/P-396 statusnya perlu dibaca bersama dokumen ini.
7. **Pembersihan**: `/tmp/pilot2_*`, `/tmp/plan_only.py`, `/tmp/tts-free`, `/tmp/tts-broken-cache`, `/tmp/edge-*.mp3`, `/tmp/video-ad-verify`, `tmp_uploads/pilot2_exec.py` (skrip sementara) belum dibersihkan.

---

## 5. Rencana Lanjutan (setelah reset / keputusan user)

1. **Setelah 10:50 WIB 19 Des (Nano Banana 3 pulih):**
   - Buka VNC `:98` (`/vnc-video/`), konfirmasi dialog adegan 4 dengan **Generate 1 image with Nano Banana 3** (atau tambah dukungan klik di `video_flow.py`), unduh hasilnya via `flow.download_output('2a27fed325814769b071c5481a12d498')`.
   - Jalankan ulang pilot (plan sama, `ttsModel='edge-tts'`): adegan 1–4 otomatis **reuse** (tanpa biaya Flow baru), adegan 5–10 dikirim berurutan (6 gambar; kuota harian cukup jika limit ≥ 7–10).
   - Atau langsung tunggu reset lalu jalankan pilot dengan pola `.env` aman yang sama.
2. **Verifikasi hasil:** `ad.mp4` (ffprobe: h264 1080×1920 30fps aac 48 kHz stereo 60.000 dtk), `ad.srt` 10 cue, `qa/contact-sheet.jpg`, tinjau fidelity arsitektur per adegan vs rv2.
3. **Unduh hasil ke `C:\Users\user\Downloads\`** untuk user.
4. **Opsional final:** setelah 15:00 WIB 19 Des (Gemini pulih), ganti `ttsModel` ke `gemini-3.8-flash-tts`, jalankan ulang plan sama → audio dibuat ulang (10 request, visual Flow di-reuse tanpa biaya baru), bandingkan, pilih final.
5. **Bersihkan** file sementara `/tmp` dan perbarui `progress.md`.

---

## 6. Lokasi Penting & Backup

- Kode server: `/opt/hermes-dashboard/` (`video_flow.py`, `video_ad_voice.py`, `video_ad_production.py`, `video_ad_composer.py`, `video_ad_routes.py`, `video-ad-planner.mjs`, `hermes_settings_video.js`, `vendor/`).
- Data: `/opt/hermes-dashboard/data/video-ad-production/<job_id>/`, `/opt/hermes-dashboard/data/video-ad-voice/<uuid>/`, `/opt/hermes-dashboard/data/video-ad-flow-refs/`, `/home/Hades01/.local/share/flow-video/jobs/`.
- Plan & wrapper pilot: `/tmp/pilot2_plan.json`, `/tmp/pilot2_exec.py`, `/tmp/pilot2_wrapper.sh`, `/tmp/pilot2.log`, `/tmp/pilot2_result.json`.
- Backup kode: `/home/Hades01/backup-video-ad-20261218-1645/` (termasuk `.env` pre-pilot), `...-1800/video_ad_voice.py`, `...-1730/video_ad_voice.py`, `...-2055/` (voice+production), `...-2140/video_flow.py`.
- Referensi repo lokal: `handofads.md`, `progress.md` (P-393 s.d. P-397), `server/ad-*.ts`, `tests/ad-*.test.ts`, `tests/test_video_ad_*.py`, `tests/test_video_flow.py`.
