# Dokumen Model Bisnis AaaS, Arsitektur Operasional & Kepatuhan Legal/Perizinan
**Platform:** Developer Sales OS (DSOS)  
**Model Bisnis:** B2B Multi-Tenant **AaaS (AI-as-a-Service / Agent-as-a-Service)** + Property Sales Operating System  
**Entitas Pengelola (Platform Provider):** PT Andara Rejo Makmur *(sesuaikan dengan nama badan hukum resmi pada Akta Pendirian)*  
**Versi Dokumen:** 1.0 · 21 Desember 2026  

---

## 1. Ringkasan Eksekutif & Posisi Produk

**Developer Sales OS (DSOS)** adalah platform perangkat lunak berbasis cloud (*multi-tenant*) dengan model **AaaS (AI-as-a-Service / Agent-as-a-Service)** yang dirancang khusus untuk perusahaan pengembang properti (*real estate developer*) di Indonesia.

Platform ini menyatukan:
1. **Tenaga Kerja & Asisten AI Terukur (AaaS):** kualifikasi prospek otomatis via WhatsApp (scoring BANT), riset pasar & kompetitor berbasis lokasi (POI), generator materi penjualan (*Surat Cinta Keunggulan*, skrip sanggahan, template konten), asisten pengetahuan produk terpusat (*Knowledge AI*), serta rekomendasi operasional berbasis aturan SLA.
2. **Sistem Operasi Penjualan & Transaksi Properti (Core OS):** manajemen multi-proyek, stok unit & skema harga, CRM pipeline, absensi GPS lapangan, persetujuan berjenjang (diskon/refund), dokumen vault pembeli terenkripsi, pengajuan KPR multi-bank, serta portal transparansi pemilik lahan (KSO) dan mitra penjualan/perujuk.

**Posisi Hukum Penting:**  
PT Andara Rejo Makmur bertindak murni sebagai **Penyedia Infrastruktur Perangkat Lunak & Layanan AI (Technology & AaaS Provider)** — **bukan** pengembang properti, **bukan** pialang/broker properti (perantara jual-beli), **bukan** lembaga pembiayaan/perbankan (KPR), dan **bukan** penyelenggara jasa sistem pembayaran (*payment gateway* / *escrow* dana konsumen).

---

## 2. Anatomi Model Bisnis AaaS (AI-as-a-Service)

Berbeda dari SaaS konvensional yang hanya menjual akses formulir/database pasif, model **AaaS** pada DSOS menggabungkan **kapasitas sistem** dan **konsumsi agen AI terukur**:

### 2.1 Pilar Pendapatan (*Revenue Streams*)
| Komponen | Mekanisme | Referensi Paket di Sistem (`PLAN_CATALOG_CONFIG`) |
|---|---|---|
| **1. Langganan Platform (Base AaaS Subscription)** | Biaya berlangganan berkala per *tenant* (perusahaan developer) sesuai kuota proyek & pengguna aktif. | • **Gold:** Rp 4.900.000 (kuota 1 proyek, 5 user, termasuk 2.500 AIC)<br>• **Platinum:** Rp 9.900.000 (kuota 3 proyek, 20 user, termasuk 5.000 AIC)<br>• **Diamond:** Rp 19.900.000 (kuota hingga 999 proyek, multi-tim skala enterprise, termasuk 12.000 AIC) |
| **2. Kredit AI Terukur (*AIC — AI Credits / Usage-Based*)** | Sistem *metered wallet* (`tenant_aic_wallets` & ledger transaksi) yang dipotong saat tenant menjalankan modul AI (riset pasar/POI, generasi materi konten, analisis WA AI, rebuild Knowledge AI, dsb.). | Top-up saldo AIC oleh IT Developer / Admin melalui invoice tagihan terverifikasi (Midtrans). |
| **3. Layanan Implementasi & Kustomisasi Enterprise *(Opsional)*** | Biaya *onboarding* migrasi data (Excel penjualan lama ke DSOS), pelatihan tim, atau integrasi ERP/SSO khusus. | Ditagihkan melalui kontrak layanan IT / *Statement of Work* (SoW) terpisah. |

### 2.2 Aliran Dana & Pemisahan Tegas Pembayaran
1. **Pendapatan Platform (B2B ke Pengelola DSOS):**  
   Pembayaran langganan paket (`Gold/Platinum/Diamond`) dan *top-up* AIC diproses melalui *payment gateway* berizin (**Midtrans** — mode produksi) ke rekening resmi PT Andara Rejo Makmur.
2. **Transaksi Properti Konsumen (P2P / B2C Milik Tenant Developer):**  
   Uang tanda jadi (*booking fee*), DP, cicilan *cash tempo*, maupun pencairan KPR adalah **transaksi langsung antara Pembeli dan Developer (Tenant)** (atau Bank penyalur KPR). DSOS **tidak pernah menampung, mengelola, atau menyalurkan dana pembelian unit rumah**; DSOS hanya mencatat status, menerbitkan dokumen administratif (SPKB/invoice pencatatan), dan mewajibkan **konfirmasi manusia (Admin/Keuangan Developer)** untuk pelunasan.

---

## 3. Peta Ekosistem Pengguna & Hubungan Hukum

Platform menerapkan isolasi data ketat per perusahaan (`tenant_id`) dengan peran berjenjang:

| Kelompok Pengguna | Peran di Sistem | Hubungan Hukum dengan Pengelola DSOS |
|---|---|---|
| **Platform Operator** | `Superadmin TI`, `Superadmin Platform` | Pengelola teknis platform, manajemen *tenant*, *override* kuota paket, dan pemeliharaan infrastruktur (tanpa mencampuri transaksi komersial tenant). |
| **Pelanggan B2B (Tenant Developer)** | `Direksi` (Owner), `SM` (Sales Manager), `TL`, `SE` (Sales Executive), `Admin`, `IT` (IT Developer), `Digital Marketing` | **Pengguna Berbayar & Pengendali Data (*Data Controller*)**. Bertanggung jawab atas kebenaran data proyek, harga, legalitas lahan/unit, dan data konsumen yang diinput. |
| **Mitra Eksternal Tenant** | `Sales Partner`, `Referral Partner`, `Clipper` | Bekerja di bawah perjanjian komisi/afiliasi milik **Tenant Developer**, bukan karyawan atau agen resmi pengelola DSOS. |
| **Mitra Lahan (KSO)** | `Landowner` | Pemilik lahan proyek KSO milik Tenant. Mendapat akses **Read-Only** terhadap progres kavling & bagi hasil, dengan **pembatasan PII** (nomor HP & data pribadi pembeli disembunyikan). |
| **Mitra Perbankan** | `Bank / BPR` | Mitra penyalur KPR yang ditunjuk oleh Tenant untuk memverifikasi berkas pengajuan KPR pembeli (SLIK, SP3K, Akad) dengan akses terbatas pada berkas terkait. |
| **Publik / Calon Pembeli** | Pengunjung `/p/<slug>` & `Customer Portal` | Subjek data yang memberikan persetujuan eksplisit (*opt-in*) saat mengisi formulir minat properti pada halaman proyek milik Tenant. |

---

## 4. Kebutuhan Legal, KBLI & Perizinan Berusaha (Indonesia)

Bagian ini menjadi acuan saat mengurus legalitas perusahaan dan perizinan melalui **OSS-RBA (Online Single Submission Risk-Based Approach)** serta instansi terkait.

### 4.1 Klasifikasi Baku Lapangan Usaha Indonesia (KBLI) yang Relevan
Pilih KBLI utama sesuai inti bisnis perangkat lunak & AaaS (konsultasikan dengan notaris untuk pencantuman di Akta & NIB):

1. **KBLI 62019 — Aktivitas Pemrograman Komputer Lainnya** *(KBLI Utama yang paling tepat)*  
   Mencakup pengembangan, penyediaan, pemeliharaan platform SaaS/AaaS, sistem CRM, otomasi AI, dan aplikasi web/mobile multi-tenant.
2. **KBLI 63122 — Portal Web dan/atau Platform Digital dengan Tujuan Komersial**  
   Relevan karena DSOS menyediakan halaman publik proyek (`/p/<slug>`), portal mitra, portal KPR bank, dan layanan berbayar berbasis langganan digital.
3. **KBLI 63111 — Aktivitas Pengolahan Data** *(Pendukung)*  
   Relevan untuk fitur pemrosesan analitik data penjualan, migrasi file Excel tenant, OCR dokumen brosur, dan *Knowledge AI* terstruktur.
4. **KBLI 62029 — Aktivitas Konsultasi Komputer dan Manajemen Fasilitas Komputer Lainnya** *(Pendukung Opsional)*  
   Jika perusahaan juga menjual jasa *onboarding*, pelatihan tim sales, atau konfigurasi integrasi ERP enterprise.

> **Penting — KBLI yang TIDAK perlu diambil (kecuali memang menjalankan bisnisnya):**  
> Hindari mencampurkan KBLI **68200 (Real Estat Atas Dasar Balas Jasa / Broker Properti)** atau **64/66 (Jasa Keuangan / Payment Gateway)** jika PT hanya menjual lisensi software & AI. Mencantumkan KBLI broker atau keuangan tanpa izin sektoral (SIUP-P4 / OJK / BI) berisiko memicu kewajiban kepatuhan sektor tersebut.

### 4.2 Daftar Perizinan & Pendaftaran Instansi
| No | Perizinan / Pendaftaran | Instansi | Status & Catatan Kepatuhan |
|---|---|---|---|
| 1 | **Akta Pendirian/Perubahan PT & SK Kemenkumham** | Notaris / AHU Kemenkumham | Pastikan maksud & tujuan pada Pasal 3 Akta memuat KBLI 62019, 63122, dan 63111. |
| 2 | **NIB (Nomor Induk Berusaha) & Sertifikat Standar** | OSS-RBA (BKPM) | Diterbitkan sesuai tingkat risiko KBLI di atas (umumnya Risiko Rendah–Menengah Rendah untuk software non-keuangan). |
| 3 | **NPWP Perusahaan, PKP (Pengusaha Kena Pajak) & Faktur Pajak** | DJP (Kemenkeu) | Langganan AaaS & top-up AIC merupakan Jasa Kena Pajak (PPN 11%/tarif berlaku) dan wajib bukti potong PPh 23 jika klien korporasi B2B. |
| 4 | **Pendaftaran PSE Lingkup Privat** | Kementerian Komunikasi dan Digital (**Komdigi**) | **Wajib** sesuai PP No. 71/2019 & Permenkominfo No. 5/2020 sebelum/saat beroperasi secara komersial di Indonesia, karena sistem mengelola akun pengguna, data pribadi pembeli, dan portal web. |
| 5 | **Pendaftaran Merek & Hak Cipta Software** | DJKI Kemenkumham | Daftarkan merek **"Developer Sales OS"** (Kelas 9 untuk software & Kelas 42 untuk layanan SaaS/AaaS) serta pencatatan Hak Cipta kode sumber & UI. |
| 6 | **Perjanjian Kerja Sama Payment Gateway** | Midtrans (berizin BI) | Pastikan akun Midtrans Production atas nama badan usaha PT resmi sesuai NIB & NPWP untuk pemrosesan tagihan langganan & AIC. |

---

## 5. Kepatuhan Pelindungan Data Pribadi (UU No. 27 Tahun 2022 / UU PDP)

Karena DSOS memproses data identitas pembeli properti (KTP, KK, NPWP, slip gaji di Dokumen Vault), nomor WhatsApp, dan koordinat GPS absensi sales, kepatuhan terhadap **UU PDP** adalah syarat mutlak:

### 5.1 Pembagian Peran Hukum Data
- **Tenant (Developer Properti) = Pengendali Data Pribadi (*Data Controller*):** menentukan tujuan pengumpulan data pembeli/lead dan wajib memiliki dasar pemrosesan yang sah (persetujuan calon pembeli / pelaksanaan perjanjian PPJB & KPR).
- **PT Andara Rejo Makmur (DSOS) = Prosesor Data Pribadi (*Data Processor*):** memproses, menyimpan, dan mengamankan data semata-mata atas instruksi Tenant melalui fitur platform, tanpa menjual atau memindahkan data lintas tenant.

### 5.2 Kontrol Teknis yang Sudah Diterapkan di Sistem (Bukti Kepatuhan)
1. **Isolasi Multi-Tenant (`tenant_id`):** seluruh query database (`sales_os.*`), Knowledge AI, dan lampiran file terisolasi ketat per tenant.
2. **Keamanan Transmisi & Penyimpanan:** enkripsi transport **TLS**, penyimpanan berkas sensitif terenkripsi (**AES-256** / *signed URL* berbatas waktu), autentikasi **TOTP 2FA**, serta hash kata sandi (`bcrypt` / `PBKDF2`).
3. **Persetujuan Eksplisit (*Opt-In*) & Anti-Spam:** formulir website publik (`/p/<slug>`) mencatat stempel persetujuan `wa_consent = OPT_IN` beserta timestamp; modul iklan otomatis mengecualikan kontak yang *opt-out*.
4. **Minimasi Data (*Data Minimization*):** Portal Pemilik Lahan (KSO) hanya menampilkan status unit & nilai bagi hasil tanpa nomor HP atau data pribadi pembeli.
5. **Jejak Audit (*Audit Log 100%*):** mencatat setiap perubahan data kritis, eskalasi diskon/refund, dan akses impersonasi dukungan (`Bantu Akun`) secara kronologis.

---

## 6. Tata Kelola Khusus AaaS & Integrasi Pihak Ketiga

Untuk memitigasi risiko hukum dari penggunaan **AI**, **WhatsApp**, dan **Peta/Lokasi**:

1. **Prinsip *Human-in-the-Loop* (Tanggung Jawab Output AI):**  
   Kontrak B2B harus menyatakan bahwa output AI (rekomendasi harga, skor BANT, skrip penjualan, OCR dokumen) bersifat **asistensi/rekomendasi**. Keputusan final harga jual, persetujuan diskon/refund, penerbitan SPKB, dan verifikasi transfer **wajib melalui otorisasi manusia** (SE/SM/Admin/Direksi).
2. **Penggunaan WhatsApp (Baileys Engine) & Anti-Spam:**  
   Nomor WhatsApp yang ditautkan adalah milik masing-masing akun/tenant. Syarat & Ketentuan wajib melarang penggunaan platform untuk pesan massal tanpa izin (*spam*) serta membebaskan pengelola DSOS dari sanksi pemblokiran nomor akibat kebijakan pihak penyedia layanan perpesanan.
3. **Sumber Daya AI & API Eksternal:**  
   Pastikan penggunaan model AI komersial (mis. Gemini API / OpenAI / penyedia LLM berbayar) menggunakan paket API komersial resmi yang tidak melatih ulang model memakai data rahasia tenant.

---

## 7. Daftar Dokumen Legal & Kontrak yang Harus Disiapkan

Berikut paket dokumen hukum yang perlu disusun bersama konsultan hukum/notaris sebelum skala komersial penuh:

1. **Syarat & Ketentuan Penggunaan (*Terms of Service / ToS*):** mengatur hak lisensi AaaS, batas penggunaan wajar (*fair use*), mekanisme saldo AIC (non-refundable setelah terpakai), larangan penyalahgunaan data/spam, dan batasan tanggung jawab (*limitation of liability*).
2. **Kebijakan Privasi (*Privacy Policy*) sesuai UU PDP:** menjelaskan jenis data yang diproses (data akun, GPS absensi, lead/pembeli, dokumen KPR), tujuan pemrosesan, pihak ketiga sub-prosesor (cloud VPS, database, Midtrans, penyedia API AI/peta), jangka waktu retensi, serta kanal permintaan penghapusan data. *(Pastikan tautan di halaman `/privacy-policy` dan `/terms` selalu selaras dengan praktik aktual).*
3. **Perjanjian Pemrosesan Data (*Data Processing Agreement / DPA*):** lampiran wajib pada kontrak B2B dengan setiap Developer agar jelas batas tanggung jawab antara Pengendali Data (Developer) dan Prosesor Data (DSOS).
4. **Perjanjian Langganan B2B & SLA (*Master Subscription Agreement*):** memuat harga paket (`Gold/Platinum/Diamond`), mekanisme penagihan otomatis/berkala, masa tenggang (*grace period*), prosedur pembatalan langganan, dan target *uptime* layanan.
5. **SOP Penanganan Insiden Data Pribadi (*Data Breach Response SOP*):** prosedur notifikasi tertulis maksimal **3×24 jam** kepada Tenant dan otoritas sesuai kewajiban Pasal 46 UU PDP jika terjadi kebocoran data.
6. **Disclaimer Kontrak Ekosistem (KSO, Mitra & Bank):** klausul bahwa perhitungan bagi hasil KSO, komisi mitra, dan status KPR pada DSOS adalah **alat bantu pencatatan administratif** yang tunduk pada perjanjian fisik/akta asli antara Developer dan mitra terkait.

---

## 8. Matriks Risiko Hukum & Mitigasi

| Area Risiko | Potensi Masalah Hukum | Mitigasi Teknis & Legal |
|---|---|---|
| **Dianggap Menampung Dana Properti (Escrow Ilegal)** | Regulasi BI / OJK terkait pengumpulan dana publik. | DSOS tidak menerima uang booking/DP pembeli; seluruh transaksi unit langsung ke rekening resmi Developer, dan DSOS hanya memproses biaya langganan B2B + AIC via Midtrans. |
| **Kebocoran Data KTP / Slip Gaji Pembeli** | Sanksi administratif & denda UU PDP. | Isolasi `tenant_id`, enkripsi AES-256 + TLS, TOTP 2FA, signed URL berbatas waktu, dan DPA yang jelas. |
| **Kesalahan Informasi Harga/Promo oleh AI** | Gugatan konsumen atas salah harga atau janji pemasaran. | *Guardrail* karantina fakta produk, disclaimer *Human-in-the-Loop*, serta persetujuan berjenjang SM/Direksi untuk diskon/refund. |
| **Sengketa Perhitungan Komisi / Bagi Hasil KSO** | Klaim pemilik lahan atau mitra terhadap penyedia aplikasi. | Portal Landowner bersifat *Read-Only*, tidak menampilkan PII pembeli, dan tunduk pada kontrak KSO resmi yang diinput oleh Admin Developer. |
| **Penghentian Layanan / Pembatalan Langganan** | Sengketa tagihan & kepemilikan data historis tenant. | Fitur pembatalan terstruktur + hak ekspor data (Excel/PDF) bagi tenant sebelum masa retensi berakhir. |
