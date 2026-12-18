# Blueprint Arsitektur & Kapasitas Server v2.0: 100 Cloudphone AI Agent & Stateless Video Clipper

**Dirancang oleh:** Abiyyu Abdiffatir Al Majid  
**Tanggal:** 4 Desember 2026  
**Orkestrator & AI:** Hermes + 9Router (di `hades`, terhubung ke Contabo via Tailscale)  
**Target Worker Node:** Contabo Cloud VPS 8 ($18,65/bln · `300 GB SSD`) vs Cloud VPS 12 ($33,30/bln · `400 GB SSD`) — **Region EU ($0 tambahan), Bayar Bulanan, No Setup Fee**  
**Basis Data:** Pengukuran langsung server `hades` (`phone-01..05`, `/opt/video-clipper-agy`) · Kurs $1 = Rp 16.000

---

## 1. Ringkasan Eksekutif & Keunggulan atas Arsitektur Awal

Arsitektur ini dirancang untuk menjalankan **100 akun AI Agent (TikTok & Instagram) + Video Clipper & Editor Agent** secara ultra-ringan, *stateless*, dan terisolasi penuh dari server produksi utama `developer_sales_os` (`hades`).

| Dimensi | Arsitektur Awal (GeeLark / Monolit) | Arsitektur Final v2.0 (Hermes + 9Router + Stateless Contabo) |
|---|---|---|
| **Orkestrator & AI** | n8n + Caddy + Google Sheets + API LLM terpisah (~Rp 240 rb/bln) | **Hermes** (orkestrator pusat) + **9Router** (AI gateway tunggal di `hades`) |
| **Perlindungan Server `developer_sales_os`** | Beban menumpuk di `hades`, berisiko wajib upgrade & ganggu CRM/ERP | **Hemat biaya server `developer_sales_os`** (tidak perlu upgrade `hades`), **Zero Blast Radius**, bebaskan >10 GB disk `hades` |
| **Cloud Phone Engine** | Sewa GeeLark 100 profil = **Rp 7,36 jt/bln** | Self-hosted **Redroid 11 Headless-Lite + Sidecar Proxy** = **Rp 298–533 rb/bln** (hemat >92%, No Setup Fee) |
| **Penyimpanan Video** | Arsip video & variasi menumpuk di disk server (30–60+ GB) | **Stateless GDrive Pipeline:** Contabo hanya ruang proses sementara (2–5 GB) + *on-the-fly hash variation* |
| **Pola 100 Akun** | Jadwal kaku tanpa sensor beban | **100 akun/hari** (Rolling Queue 2 HP, `06.30–22.30 WIB`) + **Adaptive Rest** (AI otomatis istirahatkan sebagian akun saat traffic padat, **maks 1× libur/minggu per akun**) |

---

## 2. Topologi 2-Node Terisolasi + Stateless Google Drive

- **Node 1 (`hades` — Produksi Inti):** Menjalankan `Hermes`, `9Router`, `developer-sales-os-api`, `andarasales`, `andara-erp`, dan Postgres. Tetap ringan dan tidak terganggu spike Redroid/FFmpeg.
- **Private Mesh (`Tailscale / WireGuard`):** Menghubungkan `hades` ↔ Contabo tanpa membuka port internal ke publik.
- **Node 2 (`Contabo Worker` — EU, $0 add-on):** 100% fokus menjalankan:
  1. **Cloudphone Farm (`phone-01..100`)**: Rolling Queue 2 slot (`06.30–22.30 WIB`), `redroid/redroid:11.0.0_houdini` mode Headless-Lite + sidecar `sing-box` + kontrol `uiautomator2`.
  2. **Stateless Video Clipper (`/tmp/clipper-job-*`)**: Aktif `22.30–06.30 WIB` (`clipper_worker.py` + FFmpeg `-threads 3`, `nice -n 19`).
- **Google Drive (Gudang Media Permanen):** `01_RAW_INBOX` (trigger bahan mentah) → `02_READY_OUTPUT` (video master final + MD5) → `99_ARCHIVE_RAW` (arsip bahan selesai edit).

---

## 3. Alur Stateless Media Pipeline & Pengamannya

1. **Trigger:** Tim upload bahan mentah ke GDrive `01_RAW_INBOX` → watcher mendeteksi `file_id` baru.
2. **Edit Ephemeral:** Download ke `/tmp/clipper-job-<id>/` → minta edit plan ke **9Router** → FFmpeg render (22.30–06.30 WIB).
3. **Upload & Verify:** Upload ke GDrive `02_READY_OUTPUT` → wajib **Verify-Before-Delete** (cek `file_id` + `md5Checksum` cocok).
4. **Hapus Lokal:** `rm -rf /tmp/clipper-job-<id>/`, pindahkan bahan ke `99_ARCHIVE_RAW`, lapor `file_id` ke Hermes.
5. **On-the-Fly Hash Variation:** Simpan cache ringan **5–10 video master aktif minggu ini (~300 MB, TTL 7 hari)** agar tidak kena *GDrive download quota*. Saat `phone-XX` posting: buat 1 variasi MD5 (3–5 dtk) → `adb push` → post → hapus dari `/tmp/` & `/sdcard/DCIM/` di dalam Redroid.

---

## 4. Estimasi Resource per Proses & Disk 100 Akun

| Proses di Contabo Worker | CPU (Rata-rata / Puncak) | RAM | Disk Lokal | Jadwal Aktif |
|---|---|---|---|---|
| OS Ubuntu + Docker + Tailscale + Watchdog | 0,1 / 0,2 vCPU | 0,7 – 0,9 GB | ~16 GB (+4 GB swap) | 24 jam |
| Contabo Worker Daemon + `uiautomator2` | 0,1 / 0,3 vCPU | 0,2 – 0,4 GB | ~1 GB | 24 jam |
| 1× Sidecar Proxy (`sing-box` + Kill-Switch) | 0,03 / 0,05 vCPU | **15 – 25 MB** | ~20 MB | Mengikuti HP aktif |
| 1× Redroid `phone-XX` (Headless-Lite) | **0,5 – 0,7 / 1,2 vCPU** | **1,1 – 1,5 GB** | **1,1 – 1,4 GB** / profil | 15–17 mnt/hari/akun |
| On-the-Fly FFmpeg Hash Variation | 1,5 – 2,0 vCPU (3–5 dtk) | ~250 MB | ~35 MB (langsung hapus) | Saat HP posting |
| Video Clipper Ephemeral + FFmpeg | **3 – 4 vCPU** (`-threads 3`) | 1,0 – 2,0 GB | **2 – 5 GB sementara** | **22.30–06.30 WIB** |

**Total Disk 100 Akun (Stateless GDrive Pipeline):** OS/Docker/Swap/Image (~21,5 GB) + 100 profil TT+IG (~110–140 GB) + scratch & cache master aktif (~2–5 GB) = **~135–165 GB** (sisa **>135 GB kosong / >45%** di VPS 8 `300 GB SSD`, **>235 GB** di VPS 12 `400 GB SSD`).

---

## 5. Jadwal 100 Akun/Hari & Mekanisme Adaptive Rest (Maks 1×/Minggu)

- **Jam Bangun (`06.30–22.30 WIB` = 16 jam / 960 menit, 4 shift × 4 jam):** Rolling Queue **2 HP paralel** (`2 × 960 = 1.920 menit-HP/hari` → 100 akun × **15–17 menit efektif/hari**; RAM ~4,6 GB / 24 GB di VPS 8, CPU <20%).
- **Jam Tidur (`22.30–06.30 WIB` = 8 jam):** Semua 100 Cloudphone OFF total; Clipper Ephemeral + FFmpeg + Laporan Harian aktif penuh.
- **Adaptive Traffic-Aware Rest (oleh Hermes):** Saat terdeteksi traffic padat (`CPU steal > 20%`, `load > 4.5`, boot Redroid >90 dtk, latency proxy tinggi, atau CAPTCHA meningkat), Hermes secara **acak** mengistirahatkan sebagian akun yang sedang antre (hanya akun dengan `rest_count_this_week == 0`, reset tiap Senin 00.00 WIB). **Aturan keras: maksimal 1× libur per minggu per akun** (minimal 6 hari aktif/minggu).

---

## 6. Perbandingan Komprehensif: Contabo Cloud VPS 8 vs Cloud VPS 12 (Bulanan EU · $0 Tambahan · No Setup Fee)

*Wajib pilih opsi **SSD** (300 GB / 400 GB) saat checkout — **jangan** pilih opsi NVMe (150 GB / 200 GB).*

| Parameter | **Cloud VPS 8 (Pemenang 100 Akun)** | **Cloud VPS 12 (Ekspansi 150–200 Akun)** |
|---|---|---|
| **Harga Asli Bulanan (EU · No Setup Fee)** | **$18,65 / bln (≈ Rp 298.000)** | **$33,30 / bln (≈ Rp 533.000)** |
| **CPU & RAM (Standard Shared)** | 8 vCPU · **24 GB RAM** | **12 vCPU** · **48 GB RAM (2×)** |
| **Storage (Wajib SSD) & Port** | **300 GB SSD** · 600 Mbit/s · 3 Snapshots | **400 GB SSD** · **800 Mbit/s** · 3 Snapshots |
| **Kapasitas Paralel Aman** | 2 HP (sangat dingin) s.d. 5–6 HP (maks) | 2–4 HP (super dingin) s.d. 8–12 HP (maks) |
| **RAM Terpakai (Rolling 2 HP)** | **~4,6 GB / 24 GB (~19%)** | **~4,6 GB / 48 GB (~10%)** |
| **Sisa Disk (100 Akun, Stateless)** | **~135–165 GB kosong (>45%)** | **~235–265 GB kosong (>58%)** |

- **Cloud VPS 8 — Keunggulan:** Rasio harga/nilai terbaik di seluruh lini Contabo (**Rp 298 rb/bln, No Setup Fee**), RAM 24 GB & 8 vCPU terpakai <20%, sisa disk >135 GB berkat Stateless GDrive, sanggup 5–6 HP paralel, mudah di-upgrade. **Kekurangan:** SSD biasa (boot ~5–10 dtk lebih lambat dari NVMe lini Plus), wajib pilih `300 GB SSD` (bukan `150 GB NVMe`), tetap butuh disiplin auto-clean.
- **Cloud VPS 12 — Keunggulan:** Headroom raksasa (48 GB RAM, 12 vCPU, 400 GB SSD, 800 Mbit/s) siap ekspansi 150–200 akun atau 8–12 HP paralel, No Setup Fee. **Kekurangan:** Overkill untuk 100 akun mode 2 HP (~90% RAM menganggur, lebih mahal Rp 235 rb/bln), tetap shared vCPU, wajib pilih `400 GB SSD` (bukan `200 GB NVMe`).
- **Verdict Final:** **Contabo Cloud VPS 8 ($18,65/bln · `300 GB SSD`)** paling optimal untuk 100 akun pada arsitektur v2.0. Pilih **Cloud VPS 12 ($33,30/bln · `400 GB SSD`)** hanya jika menargetkan ekspansi 150–200 akun atau paralel 8–12 HP.

---

## 7. 9 Pilar Optimasi Ultra-Ringan & Anti-Ban
1. **Redroid Headless-Lite:** `540x960 @240dpi`, `fps=10`, animasi `scale=0`, Data Saver ON (jangan blokir stream video total).
2. **Transparent Sidecar Proxy (`sing-box`) + Kill-Switch:** `--network=container:proxy-XX`, 0% VPN flag, 0% DNS leak, pre-flight check `country==ID`, properti GSM Indonesia.
3. **Pre-Generate via Hermes + 9Router:** Komentar diracik sebelum `docker start phone-XX`.
4. **Daemon `uiautomator2` tanpa `scrcpy`:** Aksi ~10–15 dtk, *human jitter* ±5–15 px, jeda 45–180 dtk.
5. **Kunci Versi APK TikTok & Instagram:** Matikan auto-update agar layout UI `uiautomator2` tidak pecah.
6. **Stateless GDrive + Auto-Clean Cache & `/sdcard/`:** Hapus cache app & `/sdcard/DCIM/*` sebelum `docker stop`.
7. **Throttling FFmpeg di Shift Tidur (`22.30–06.30 WIB`):** `nice -n 19 ionice -c 3 ffmpeg -threads 3`.
8. **Pelindung Contabo:** Swap 4 GB (`swappiness=10`), limit `--memory="1700m" --cpus="1.5"`, boot timeout 90–120 dtk, + Adaptive Rest.
9. **Laporan Kesehatan Harian (23.00 WIB):** Ringkasan otomatis ke Hermes/WA (sukses/gagal, akun rest, sisa disk, status Clipper).

---

## 8. Proyeksi Biaya Bulanan & BEP (100 Akun · Komisi Rp 1,25 jt/unit)

| Komponen | Cetak Biru Awal (GeeLark) | **v2.0 · VPS 8 (EU)** | **v2.0 · VPS 12 (EU)** |
|---|---|---|---|
| Server / Cloud Phone (No Setup Fee) | Rp 7.360.000 | **Rp 298.000** ($18,65) | **Rp 533.000** ($33,30) |
| Upgrade `developer_sales_os` (`hades`) | Berisiko wajib upgrade | **Rp 0 (Dihemat)** | **Rp 0 (Dihemat)** |
| Proxy Indonesia (35–55 GB)* | Rp 2.640.000 | Rp 1.600.000 – 2.640.000 | Rp 1.600.000 – 2.640.000 |
| AI Engine | Rp 240.000 | **Terintegrasi 9Router** | **Terintegrasi 9Router** |
| **Total Rutin / Bulan** | **Rp 10.240.000** | **~Rp 1,90 – 2,94 jt** | **~Rp 2,13 – 3,17 jt** |
| **BEP** | **9 unit / bln** | **2 – 3 unit / bln** | **2 – 3 unit / bln** |

*\*Tahap lanjut: 2–4 port Mobile Proxy 4G Unlimited rotasi API (~Rp 600 rb–1 jt/bln) berpotensi menekan total biaya ke ~Rp 1,0–1,7 jt/bln (BEP 1–2 unit).*
