# Laporan Harian — 8 Desember 2026

Proyek: Developer Sales OS (Andara Rejo Makmur)
Oleh: IT-kantor
Referensi: `progress.md` P-255 … P-258

## 1. Ringkasan

| # | Pekerjaan | Entri | Status |
|---|---|---|---|
| 1 | KSO pemilik lahan: kavling, multi-landowner, akun otomatis | P-255 | Selesai |
| 2 | Halaman publik proyek: badge stok, brosur WA, form reservasi | P-256 | Selesai |
| 3 | Skema komisi mitra + persetujuan + sinkron unit | P-257 | Sebagian |
| 4 | UX sederhana untuk 13 peran | P-258 | Sebagian |

## 2. Rincian Pekerjaan

### 2.1 KSO Pemilik Lahan (P-255)
- Dropdown kode kavling diambil dari siteplan proyek (`/api/v2/kso/projects/:id/siteplan`).
- Satu proyek dapat memiliki lebih dari satu pemilik lahan; form Catat Termin memilih kontrak/landowner.
- `upsertKsoAgreement` membuat akun `LANDOWNER` otomatis beserta password (hash bcrypt) saat kontrak ditautkan; email berrole lain ditolak.
- Respons API menyertakan `accountCreated`.

### 2.2 Halaman Publik Proyek (P-256)
- Badge unit: tersedia (hijau), terjual (merah), booking (amber), hold.
- Tombol `Minta Brosur via WhatsApp` mengarah ke 0882-0073-92379.
- Section live diganti form `Pesan Reservasi Unit`; kiriman `intent: RESERVASI` masuk `stage=BOOKING`.
- Pemilik lead reservasi: supervisor SE pemilik link `k` (via `smart_links.created_by`), fallback `seRef`/round-robin.

### 2.3 Skema Komisi Mitra & Sinkron Unit (P-257)
- `PUT /api/partner-config`: SM/Admin/Direksi menyimpan langsung; SE membuat pengajuan `server_approvals` tipe `PARTNER_SCHEME`; role lain 403.
- Endpoint baru `POST /api/approvals/reject` dan `POST /api/units/sync` (upsert `project_units`).
- Bug rate komisi kembali ke 1,75/0,5 diperbaiki: penyebab double-encode jsonb, kini memakai `sql.json`.
- Feed publik menerima `priceCash6/12/24`; Unit Inventori punya tombol `Sinkronkan Unit`.

### 2.4 UX Sederhana 13 Peran (P-258)
Endpoint baru:
- `GET /api/today-tasks` — tugas harian per peran, cache 60 detik.
- `GET /api/approvals` — pengajuan PENDING/APPROVED_1 untuk role approver.
- `GET/PUT /api/ux-progress` — mode `simple|advanced` + progres wizard di `app_state_kv`.

Antarmuka:
- Beranda `Hari Ini` (kartu tugas + panduan setup) sebagai halaman awal.
- Sidebar maksimal 6 menu utama, sisanya di `Lainnya`; Mode Lanjutan tetap menyimpan seluruh menu lama.
- Halaman bertab: Produk & Harga, Berkas & Pembayaran, Persetujuan, Panduan, Pengaturan.
- Navigasi bawah mobile mengikuti peran.
- Tombol `Kembali ke Tampilan Sederhana` di sidebar lama dan Panel Superadmin di sidebar sederhana.

Cakupan peran: SE, TL, SM, SALES_MANAGER, ADMIN, DIREKSI, IT, DIGITAL_MARKETING, SALES_PARTNER, REFERRAL_PARTNER, LANDOWNER, CLIPPER, SUPERADMIN, SUPERADMIN_IT.

Sumber tugas per peran:
- Marketing: lead 7 hari, lead belum direspons, kampanye AKTIF, konten `UNDER_REVIEW`.
- Mitra: lead `referral_leads` + pencairan `partner_withdrawals` per email mitra.
- Clipper: konten `creator_content_metrics` + `clipper_view_logs` belum divalidasi.
- Pemilik lahan: settlement `kso_settlements` (join `kso_agreements.landowner_email`) + milestone ≤30 hari.
- Superadmin: persetujuan, jumlah proyek `projects_registry`, pengguna aktif.

## 3. Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `bun run typecheck` | exit 0 (diulang setelah 13 peran) |
| `bun run build` | exit 0 (`built in 2.70s`) |
| Uji query baru ke DB lokal | semua OK (marketing: lead 7 hari = 1, kampanye = 3, konten review = 1) |
| Backend restart | PID 24008 start 18:02:00 > mtime `server/index.ts` 16:21:49; `/api/health` 200 |

## 4. Catatan & Risiko

- `pipeline_leads.project_id` berisi `proj-the-park-01` sedangkan proyek aktif `the-park-sukoharjo`; query lead tidak difilter `project_id` (cakupan lewat peran).
- `referral_leads`, `partner_withdrawals`, `kso_settlements`, `kso_legal_milestones` masih kosong di DB lokal → kartu mitra/landowner tampil 0.
- `referral_leads.partner_email` harus berisi email mitra; bila terisi nama, hitungan 0.
- `POST /api/approvals/reject` belum menyimpan `reason` walau klien mewajibkannya.
- Wizard setup hanya menyimpan centang di `app_state_kv`, belum ada data demo.

## 5. Langkah Berikutnya

1. UAT browser per peran (SE, SM, Marketing, Sales Partner, Superadmin) — backend sudah memuat kode terbaru.
2. Deploy ke `contabo-vps` setelah UAT lolos.
3. Fase 4: data demo, konfirmasi aksi destruktif/soft delete, modal glossary dari topbar, event `ux_nav_click`, persistensi `reason` penolakan.
