# Handover Arsitektur — Multi-Project Content Calendar & Visual Reference Studio

- **Tanggal:** 2026-12-17
- **Pemilik / Author:** Alexander (`Hades/Main`)
- **Base Commit (`main`):** `ca4bf13` (sudah merge bersih `origin/IT-kantor` `8464857` + seluruh upgrade Poster v7 / Typography / Social Publish / Educational This-or-That `P-358`–`P-372`, 0 konflik, `24/24` test lulus, `tsc --noEmit` & `dist-server.mjs` OK)
- **Status Fitur:** **Tahap Perencanaan Selesai — Siap Eksekusi (Belum Mulai Coding)**
- **Catatan Penting Sebelum Mulai:**
  1. Baca `AGENTS.md` di root workspace. Semua entri baru di `progress.md` wajib ditandai `- Oleh: Alexander (Hades/Main)`.
  2. Migrasi DB `0062`–`0066` baru saja masuk dari `IT-kantor` (belum dijalankan di DB produksi `hades`). **Jangan menyentuh DB produksi tanpa konfirmasi eksplisit user.** Nomor migrasi baru untuk fitur ini wajib **`0067_multi_project_content_calendar.sql`**.
  3. Di produksi (`hades`), Hermes Flow (`flow-api.service`) berjalan di `http://127.0.0.1:8090` dengan akun aktif **`acc2`** (auto-failover aktif).

---

## 1. Masalah Saat Ini (Root Cause)

Saat ini sistem Kalender Konten v2–v7 dan render poster AI (`Nano Banana 3` via Hermes Flow) sudah terisolasi per SE (`se_email`), tetapi **belum terisolasi per proyek (`project_id`)**:

1. **Database:** `sales_os.se_content_slots` dan `sales_os.media_render_queue` belum memiliki kolom `project_id`, sehingga user yang berpindah dari Proyek A ke Proyek B melihat kalender & hasil render yang sama.
2. **Aset Visual Hardcoded:** 65 foto referensi (`rv2-*.jpg` di `public/brand/ref-pack-v2/rv2/`), logo PNG (`logo-the-park.png`), palet warna (`Deep Emerald + Gold`), dan nomor WA (`0882-0073-92379`) masih hardcoded untuk **The Park Townhouse Sukoharjo**.
3. **Fact Bank Hardcoded:** `server/verified-campaign-facts.ts` (`OFFICIAL_CONTACT`, `CAMPAIGN_FACT_BANK`, `COHERENT_CAMPAIGN_BUNDLES`) dan deskripsi arsitektur di `server/special-poster-engine.ts` (`SCENE_ZONE_CATALOG`) hanya berisi data & ciri arsitektur The Park.

**Target Fitur:**
Setiap proyek (The Park, Tegalyoso, Jomboran, Green Gumulan, maupun proyek/tenant baru) memiliki:
- Kalender konten, brief, caption, dan fakta kampanye yang **100% terisolasi per `project_id`** (diambil dari unit/harga asli & 99 Surat Cinta proyek tersebut).
- Form upload **Foto Referensi per Zona POV** + **Brand Kit** (Logo PNG transparan, Warna Primer & Aksen, WA Resmi, Nama Kontak, Instagram, Alamat Galeri).
- Hasil poster & carousel AI yang **setia 100% pada arsitektur asli foto yang diunggah**, konsisten 1 identitas brand per proyek, kelas agensi, dan **tidak generik**.

---

## 2. Arsitektur 4 Pilar (Kunci Kualitas, Konsistensi, & Anti-Generik)

```mermaid
flowchart TD
    UI["1. UI Form Proyek<br/>Upload Foto per Zona POV +<br/>Logo PNG + Warna Brand + WA"] --> DNA["2. Auto-Vision DNA Extractor<br/>(Jalan 1x saat upload via 9router)<br/>Ekstrak ciri arsitektur objektif tiap foto"]
    DNA --> DB["3. DB Multi-Project Terisolasi (0067)<br/>project_reference_assets +<br/>project_brand_kits +<br/>se_content_slots (by project_id)"]
    DB --> ENG["4. Parameterized Engine v7<br/>ProjectVisualContext + Dynamic Fact Bank +<br/>Smart Zone Filter + 5 Sumbu Anti-Generik +<br/>Continuous Learning Registry (TL-001..TL-008)"]
    ENG --> FLOW["5. Hermes Flow Auto-Upload<br/>public/brand/project-refs/proj_{id}_{zone}_{n}.jpg<br/>-> Nano Banana 3 (Single-Ref Smooth) + Logo PNG Proyek"]
```

### Pilar 1 — Form Upload Terstruktur per Zona POV + Auto-Vision DNA Extractor (1x saat Upload)
Agar arsitektur proyek baru **tidak pernah melenceng atau tercampur dengan The Park**:
- User mengunggah foto ke **slot zona POV terstruktur** (bukan upload acak tanpa label):
  - **Wajib minimal:** `FASAD_UTAMA` (1–3 foto) + `Logo Resmi PNG` (transparan).
  - **Opsional (memperkaya variasi):** `JALAN_CLUSTER`, `INTERIOR_LIVING`, `INTERIOR_KITCHEN_BEDROOM`, `TAMAN_COURTYARD`, `GERBANG_FASILITAS`.
- **Auto-Vision DNA Extractor (hemat token — hanya jalan 1x saat foto diunggah, hasilnya disimpan di DB):**
  - Begitu foto diunggah, backend memanggil Vision LLM (`9router`) untuk mengekstrak `extracted_visual_dna` secara objektif (jumlah lantai, bentuk atap, warna dinding, aksen material, jenis jendela/carport, gaya arsitektur).
  - Contoh:
    - *The Park:* `"2-story modern tropical townhouse, asymmetric single-slope roof, teak wood soffit, white & charcoal facade, stone accents"`
    - *Proyek B (Scandinavian):* `"1-story modern Scandinavian house, pitched charcoal gable roof, crisp white stucco, natural stone pillar, open carport"`
  - Saat render poster, **prompt fidelity menggunakan `extracted_visual_dna` milik foto yang terpilih**, bukan deskripsi hardcoded The Park. Hasilnya: **foto referensi & teks prompt sinkron 100%**, nol halusinasi lantai/atap.

### Pilar 2 — Isolasi Penuh per `project_id` & Dynamic Fact Bank
- **Database (`db/migrations/0067_multi_project_content_calendar.sql`):**
  1. `ALTER TABLE sales_os.se_content_slots ADD COLUMN IF NOT EXISTS project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo';`
     - Perbarui unique constraint/index agar menyertakan `(se_email, project_id, slot_id)` tanpa merusak data lama The Park.
  2. `ALTER TABLE sales_os.media_render_queue ADD COLUMN IF NOT EXISTS project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo';`
     - Tambah index `(se_email, project_id, slot_id)`.
  3. Tabel baru `sales_os.project_reference_assets`:
     - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
     - `project_id TEXT NOT NULL`
     - `scene_zone TEXT NOT NULL` (`FASAD_UTAMA` | `JALAN_CLUSTER` | `INTERIOR_LIVING` | `INTERIOR_KITCHEN_BEDROOM` | `TAMAN_COURTYARD` | `GERBANG_FASILITAS`)
     - `file_name TEXT NOT NULL` (format: `proj_<slug>_<zone>_<ts>.jpg`)
     - `file_path TEXT NOT NULL` (`public/brand/project-refs/<file_name>`)
     - `public_url TEXT NOT NULL` (`/brand/project-refs/<file_name>`)
     - `extracted_visual_dna TEXT NOT NULL DEFAULT ''`
     - `orientation TEXT NOT NULL DEFAULT 'portrait'` (`portrait` | `landscape`)
     - `is_active BOOLEAN NOT NULL DEFAULT TRUE`
     - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
  4. Tabel baru `sales_os.project_brand_kits`:
     - `project_id TEXT PRIMARY KEY`
     - `brand_name TEXT NOT NULL`
     - `tagline TEXT NOT NULL DEFAULT ''`
     - `logo_url TEXT NOT NULL DEFAULT ''`
     - `logo_file_path TEXT NOT NULL DEFAULT ''`
     - `primary_hex TEXT NOT NULL DEFAULT '#0B3B2E'`
     - `accent_hex TEXT NOT NULL DEFAULT '#D4AF37'`
     - `whatsapp_number TEXT NOT NULL DEFAULT ''`
     - `whatsapp_name TEXT NOT NULL DEFAULT ''`
     - `instagram_handle TEXT NOT NULL DEFAULT ''`
     - `gallery_address TEXT NOT NULL DEFAULT ''`
     - `price_segment TEXT NOT NULL DEFAULT 'PREMIUM'` (`PREMIUM` | `MENENGAH` | `SUBSIDI`)
     - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Dynamic Fact Bank per Proyek:**
  - Buat `buildDynamicCampaignBundlesForProject(projectContext)` di `server/verified-campaign-facts.ts` yang menarik data riil proyek dari:
    - `sales_os.units` (harga termurah, tipe unit, luas tanah/bangunan, sisa unit tersedia),
    - `sales_os.project_stage_outputs` (99 Surat Cinta & Playbook proyek tersebut),
    - `project_brand_kits` (WA resmi, alamat galeri, brand name).
  - **Backward compatibility 100%:** Jika `project_id === 'the-park-sukoharjo'` dan belum ada override di DB, otomatis fallback ke `OFFICIAL_CONTACT`, `COHERENT_CAMPAIGN_BUNDLES`, dan `SCENE_ZONE_CATALOG` (65 `rv2-*.jpg`) yang sudah teruji.

### Pilar 3 — Smart Zone Filter & Auto-Sync ke Hermes Flow
- **Smart Zone Filter:**
  - `pickSpecialSceneZoneAndRef()` hanya boleh memilih dari zona yang **minimal memiliki 1 foto aktif** pada `projectVisualContext.assetsByZone`.
  - Jika Proyek B baru mengunggah `FASAD_UTAMA` dan `JALAN_CLUSTER`, sistem **tidak pernah** memilih zona `POOL_RESORT` atau `INTERIOR_LIVING` (tidak ada halusinasi fasilitas yang tidak dimiliki proyek).
- **Integrasi Hermes Flow (`hades:/opt/flow-service/flow_engine.py`):**
  - Simpan foto upload ke `/home/Hades01/developer-sales-os-api/public/brand/project-refs/`.
  - Tambahkan direktori tersebut ke daftar search path di fungsi `_find_local_ref_file()` pada `flow_engine.py`.
  - Mekanisme auto-upload referensi ke galeri Google Flow (`acc2` + failover) yang sudah berjalan otomatis mendukung semua proyek baru tanpa upload manual!

### Pilar 4 — Jaminan Tidak Generik & Kelas Agensi (Re-use 100% Mesin v7)
**Jangan menulis ulang prompt dari nol.** Pertahankan seluruh pelajaran visual yang sudah diverifikasi user:
1. **Single-Ref Smooth Art-Director Prompt** (JANGAN kembali ke Dual-Ref tempelan).
2. **NO tiny subheadline** di bawah judul utama — gunakan Bold Main Hook + angka/metrik fokus.
3. **Grand Split Curved Luxury Footer** dengan warna `primary_hex` + `accent_hex` proyek, **wajib menampilkan nomor WA resmi proyek** (`whatsapp_number`) dan alamat galeri.
4. **NO SLIDE NUMBERING** (`TL-007`) pada seluruh slide carousel.
5. **Continuous Learning Registry (`server/typography-learning.ts`, `TL-001`–`TL-008`)** & **5 Preset Tipografi (`server/typography-director.ts`)** otomatis berlaku untuk semua proyek.
6. **5 Sumbu Rotasi Anti-Generik:**
   - `4 Gaya Special Poster` × `5 Preset Tipografi` × `Zona POV Tersedia` × `Persona Otomatis Sesuai Segmen Harga Proyek` (`PREMIUM`: eksekutif/keluarga mapan; `MENENGAH/SUBSIDI`: pasangan muda/keluarga muda pekerja) × `Bundle Fakta Unik Proyek`.
7. **Educational `SPLIT_THIS_OR_THAT` (4-slide Multi-POV + Bottom Insight Bar + Anti-Mock Guard `TL-008`):** juga menerima `projectVisualContext` agar slide 1–3 memakai foto proyek aktif dan slide 4 memakai Brand Kit + WA proyek aktif.

---

## 3. Kontrak Data Inti (`ProjectVisualContext`)

Buat di file baru `server/project-visual-kit.ts`:

```ts
export type ProjectSceneZone =
  | 'FASAD_UTAMA'
  | 'JALAN_CLUSTER'
  | 'INTERIOR_LIVING'
  | 'INTERIOR_KITCHEN_BEDROOM'
  | 'TAMAN_COURTYARD'
  | 'GERBANG_FASILITAS';

export interface ProjectReferenceAsset {
  id: string;
  projectId: string;
  sceneZone: ProjectSceneZone;
  fileName: string;       // dikirim sebagai `reference` ke Hermes Flow
  filePath: string;       // path lokal di server
  publicUrl: string;      // URL preview di UI
  extractedVisualDna: string;
  orientation: 'portrait' | 'landscape';
}

export interface ProjectBrandKit {
  projectId: string;
  brandName: string;
  tagline: string;
  logoUrl: string;
  logoFilePath: string;
  primaryHex: string;
  accentHex: string;
  whatsappNumber: string;
  whatsappName: string;
  instagramHandle: string;
  galleryAddress: string;
  priceSegment: 'PREMIUM' | 'MENENGAH' | 'SUBSIDI';
}

export interface ProjectVisualContext {
  projectId: string;
  isDefaultThePark: boolean;
  brandKit: ProjectBrandKit;
  assetsByZone: Partial<Record<ProjectSceneZone, ProjectReferenceAsset[]>>;
  availableZones: ProjectSceneZone[];
  dynamicBundles: CoherentCampaignBundle[]; // hasil dari units + 99 Surat Cinta proyek
}
```

---

## 4. Rencana Eksekusi Bertahap (3 Fase)

### Fase 1 — Database `0067`, Backend Visual Kit, & Vision DNA Extractor
- **[NEW] `db/migrations/0067_multi_project_content_calendar.sql`**
  - Tambah `project_id` pada `sales_os.se_content_slots` & `sales_os.media_render_queue` (default `'the-park-sukoharjo'`), update index unik.
  - Buat tabel `sales_os.project_reference_assets` & `sales_os.project_brand_kits`.
- **[NEW] `server/project-visual-kit.ts`**
  - `extractVisualDnaFromImage(filePath)` — panggil Vision LLM via `9router` 1x saat upload.
  - `getProjectBrandKit(projectId)` / `upsertProjectBrandKit(projectId, input)`.
  - `listProjectReferenceAssets(projectId)` / `addProjectReferenceAsset(...)` / `deleteProjectReferenceAsset(...)`.
  - `resolveProjectVisualContext(projectId)` — gabungkan Brand Kit + Assets + Dynamic Fact Bank (fallback penuh ke The Park jika `projectId === 'the-park-sukoharjo'` dan tabel masih kosong).
- **[MODIFY] `server/index.ts`**
  - `GET /api/projects/:projectId/brand-kit`
  - `PUT /api/projects/:projectId/brand-kit` (termasuk upload Logo PNG)
  - `GET /api/projects/:projectId/reference-assets`
  - `POST /api/projects/:projectId/reference-assets` (upload foto → simpan ke `public/brand/project-refs/` → jalankan `extractVisualDnaFromImage` → simpan DB)
  - `DELETE /api/projects/:projectId/reference-assets/:assetId`

### Fase 2 — Parameterisasi Engine Poster, Fact Bank, & Worker
- **[MODIFY] `server/verified-campaign-facts.ts`**
  - Tambah `buildDynamicCampaignBundlesForProject(params)` yang menyusun bundle fakta & urgensi riil dari `units` + `project_stage_outputs` + `brandKit`.
  - Pastikan ZERO-HALUSINASI tetap ketat (tidak pernah mengarang DP 0% / bunga / cicilan fiktif).
- **[MODIFY] `server/special-poster-engine.ts`**
  - `pickSpecialSceneZoneAndRef()` & `buildSpecialCampaignPosterPrompt()` terima parameter opsional `visualContext?: ProjectVisualContext`.
  - Gunakan `visualContext.brandKit` (warna, nama brand, WA, galeri), `asset.fileName` + `asset.extractedVisualDna`, dan `Smart Zone Filter`.
- **[MODIFY] `server/poster-archetype-ai.ts`**
  - Terima `visualContext?: ProjectVisualContext` pada builder carousel (termasuk `SPLIT_THIS_OR_THAT` 4-slide edukasi & slide closing CTA).
  - Pastikan logo compositor menggunakan `visualContext.brandKit.logoFilePath` (fallback ke `logo-the-park-townhouse.png` hanya untuk The Park).
- **[MODIFY] `server/content-media-worker.ts`**
  - Semua query `sales_os.se_content_slots` & `sales_os.media_render_queue` wajib memfilter `project_id = ${projectId}`.
  - Kirim `visualContext` dari `resolveProjectVisualContext(projectId)` ke seluruh pipeline render.
- **[MODIFY] `hades:/opt/flow-service/flow_engine.py`** (saat deploy ke server)
  - Tambah `/home/Hades01/developer-sales-os-api/public/brand/project-refs` ke `_find_local_ref_file()`.

### Fase 3 — UI Upload Foto Referensi & Brand Kit Proyek
- **[NEW] `src/components/content/ProjectVisualKitModal.tsx`**
  - Modal bersih & mobile-first dengan 2 tab:
    1. **Foto Referensi POV:** upload per zona (`Fasad Utama` wajib, lainnya opsional), tampilkan thumbnail + hasil deteksi *Visual DNA* AI (bisa diedit manual jika perlu) + tombol hapus.
    2. **Brand Kit & Kontak Resmi:** upload Logo PNG, color picker `primaryHex` & `accentHex`, input Nomor WA Resmi, Nama Kontak, Instagram, Alamat Galeri, & Segmen Harga.
- **[MODIFY] `src/components/ContentCalendarViewer.tsx` & `src/components/content/ContentSlotOverviewPage.tsx`**
  - Kirim `projectId` aktif pada seluruh endpoint fetch/generate/regenerate slot Kalender Konten.
  - Tambah tombol **"Aset & Brand Proyek"** di header Kalender Konten (serta badge peringatan halus jika proyek non-The Park belum mengunggah foto `Fasad Utama` atau nomor WA).

---

## 5. Tiga Keputusan Desain untuk Dikonfirmasi User Sebelum Coding

Sebelum AI berikutnya mulai mengeksekusi Fase 1–3, konfirmasikan 3 poin ini ke user (jika belum dijawab):
1. **Letak UI Form Upload:** Tombol **"Aset & Brand Proyek"** di header `Kalender Konten` (rekomendasi), atau tab di `Pengaturan Produk`?
2. **Migrasi DB:** Izin membuat & menjalankan `db/migrations/0067_multi_project_content_calendar.sql` (dan kapan migrasi `0062`–`0067` boleh dijalankan di DB produksi `hades`).
3. **Storage Foto Referensi:** Simpan langsung di disk `hades` (`public/brand/project-refs/`) agar instan dibaca Hermes Flow & compositor (plus opsional backup Google Drive BYOS).

---

## 6. Checklist Verifikasi Wajib Sebelum Klaim Selesai

1. **Automated Unit Tests (`tests/content-calendar-v2.test.ts`):**
   - Uji isolasi penuh 2 proyek (`the-park-sukoharjo` vs `proyek-b-scandinavian`): nol kebocoran nomor WA, nama brand, harga, fakta, dan file referensi.
   - Uji *Smart Zone Filter*: proyek yang hanya mengunggah `FASAD_UTAMA` tidak pernah memilih zona `INTERIOR_LIVING` atau `GERBANG_FASILITAS`.
   - Uji backward compatibility: seluruh 24 test existing tetap lulus 100%.
2. **Typecheck & Build:**
   - `rtk bun test tests/content-calendar-v2.test.ts tests/content-calendar.test.ts`
   - `rtk bun run typecheck`
   - `bun build server/index.ts --target=node --outfile=dist-server.mjs; node --check dist-server.mjs`
   - `rtk bun run build`
3. **Uji Manual E2E:**
   - Buka proyek non-The Park → upload 2 foto fasad + logo PNG + nomor WA → pastikan `extracted_visual_dna` otomatis terisi.
   - Klik Generate 1 slot → pastikan render mengikuti arsitektur foto yang diunggah, memakai logo & WA proyek tersebut, dan tidak tercampur dengan The Park.
4. **Catat di `progress.md`** dengan `- Oleh: Alexander (Hades/Main)` sebelum melapor selesai.
