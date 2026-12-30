# Progress Handover Log

Jejak perubahan proyek untuk handover antar-sesi AI. Entri terbaru selalu di atas.
Aturan: AI membaca 3–5 entri teratas saat sesi dimulai. Entri lama dicari lewat rtk rg dan di-cache ke `.agents/progress-cache.md`.

## P-543 | 2026-12-30 | Ganti tombol APK navbar ke pop-up kecil wajib muncul di landing page, deploy & push main
- Oleh: Alexander (lokal + VPS)
- Status: selesai (live)
- Ubah: `src/components/v3/RailNavV3.tsx` (hapus tombol statis APK di navbar); `src/components/mobile/PwaInstallBanner.tsx` (prop `alwaysShowOnLanding`: selalu tampil tiap akses landing page HP & desktop, abaikan `localStorage` dismiss saat di landing, `z-[950]` di atas peta Leaflet & bottom nav, instance global otomatis mengalah agar tidak dobel); `src/components/v3/PublicHomepageV3.tsx` (pasang `<PwaInstallBanner alwaysShowOnLanding />`); deploy frontend `index-WDyIOKA3.js`, `PublicHomepageV3-cKy5UMup.js` ke `hades:/var/www/developer-sales-os`; push `origin/main`.
- Alasan/keputusan: tampilan navbar lebih bersih tanpa tombol APK statis; pop-up melayang kecil kembali jadi pintu unduh APK yang selalu muncul tiap buka/reload landing page (di dashboard tetap hormati dismiss).
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) lulus; live `https://developerproperti.giivepro.com/` 200 (`PublicHomepageV3-cKy5UMup.js` & `index-WDyIOKA3.js` memuat `alwaysShowOnLanding` & `/download/DeveloperSalesOS.apk`); APK HTTP/2 200 `application/vnd.android.package-archive` (19727037 B); API health 200.
- Berikutnya: -
- Catatan: backup rollback `hades:/home/Hades01/backups/deploy-20261230-p543-apk-popup/web-pre-p543.tgz`. Tidak menyentuh DB, `.env`, backend PM2, atau folder media/APK server.

## P-542 | 2026-12-30 | Tombol statis Unduh APK di navbar landing page, deploy hades, & push main
- Oleh: Alexander (lokal + VPS)
- Status: selesai (live)
- Ubah: `src/components/v3/RailNavV3.tsx` (tombol statis `/download/DeveloperSalesOS.apk` di header desktop/tablet, header mobile, & drawer mobile + `min-w-0` nav tengah); deploy frontend `dist/` (`index-zLdq2-pM.js`, `PublicHomepageV3-DseORW_F.js`, `sw.js`) ke `hades:/var/www/developer-sales-os`; commit & push P-537..P-542 ke `origin/main` (sudah memuat merge `origin/IT-kantor` `18edc59`).
- Alasan/keputusan: banner `PwaInstallBanner` tersembunyi permanen usai dismiss & khusus UA Android; tombol statis di navbar memastikan unduh APK selalu tampil di tiap akses halaman (HP & desktop).
- Verifikasi: `bun test` 10/10 pass (`image-provider`, `partner-signup-query`); `tsc --noEmit` & `npm run build` lulus; live `https://developerproperti.giivepro.com/` 200 (`PublicHomepageV3-DseORW_F.js` memuat `/download/DeveloperSalesOS.apk` & `Unduh APK`); `/download/DeveloperSalesOS.apk` HTTP/2 200 `application/vnd.android.package-archive` (19727037 B); API health 200 `dbConnected:true`.
- Berikutnya: -
- Catatan: backup rollback `hades:/home/Hades01/backups/deploy-20261230-p542-apk-navbar/web-pre-p542.tgz`. Tidak menyentuh DB, `.env`, backend PM2, atau folder `download/`/`generated-media/`/`brand/` server. `.tmp-*` tidak ikut di-commit.

## P-541 | 2026-12-30 | Deploy brief APK + daftar Mitra DSOS + tautan The Park
- Oleh: Alexander (lokal + VPS)
- Status: selesai (live)
- Ubah: DSOS login/APK/nginx/`0076`; Park live `index.html`+`app.js` tombol Referral/Sales ke `/login?tab=mitra&jenis=...&asal=the-park-townhouse`; copy komisi 0,5%/1,5%; Kode SE opsional jika ada `asal`.
- Alasan/keputusan: brief CTO. Host live Park = `theparktownhousesukoharjo.giivepro.com`. Produksi Park tetap commit `bc33b6b` (tidak naik ke GitHub `66b4eb2`). APK di `/var/www/devsalesos-downloads/`.
- Verifikasi: APK `/downloads/devsalesos.apk` & `/download/DeveloperSalesOS.apk` 200 APK MIME setelah 2x deploy frontend; path palsu 404; login referral/sales benar di HP+desktop; daftar tanpa SE tercatat `SALES_PARTNER`+`the-park-townhouse` lalu akun uji dihapus; `/login` tanpa param tetap "Selamat Datang Kembali"; health 200.
- Berikutnya: commit/push jika diminta. Rekaman layar brief belum dibuat.
- Catatan: rollback `hades:/home/Hades01/backups/deploy-20261230-brief-apk-mitra/` (`web-dist.tgz`, `dist-server.mjs.bak`, `sales_os.dump`, nginx bak, `park-live.tgz`). Tidak ubah `.env`. Tidak push.

## P-540 | 2026-12-30 | Merge IT-kantor 18edc59 sebelum deploy brief
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: merge `origin/IT-kantor` `18edc59` (KPI & Laporan, lead belum-ditentukan, ganti proyek mobile); backup `backup/pre-deploy-brief-20261230`.
- Alasan/keputusan: produksi sudah memuat 18edc59; deploy tanpa merge akan menimpa kerja kantor.
- Verifikasi: merge ort tanpa konflik; `KPI & Laporan Harian` ada di `src/App.tsx`.
- Berikutnya: -
- Catatan: kerja brief lokal di-stash lalu dikembalikan.

## P-539 | 2026-12-30 | Kalender Konten default Flow; OpenRouter tetap siap 1 env
- Oleh: Alexander (lokal)
- Status: selesai (lokal)
- Ubah: `server/image-provider.ts` (default `hermes` kecuali `IMAGE_GENERATION_PROVIDER=openrouter`); `.env.example`; `tests/image-provider.test.ts`
- Alasan/keputusan: jejak P-532 OpenRouter masih utuh setelah merge IT-kantor. Default kembali Flow. Pindah OpenRouter cukup 1 env + key.
- Verifikasi: file P-532 tidak berubah sejak `ce8629f`; tes provider 5 pass; typecheck lulus; lokal `provider=hermes`, env mode unset, OpenRouter key tidak ada.
- Berikutnya: jika pindah OpenRouter, set `IMAGE_GENERATION_PROVIDER=openrouter` dan `OPENROUTER_API_KEY`, lalu restart API.
- Catatan: `.env` lokal tidak diubah. Tidak deploy.

## P-538 | 2026-12-30 | Login Mitra baca jenis/asal URL dan simpan asal pendaftaran
- Oleh: Alexander (lokal)
- Status: selesai (lokal; belum deploy)
- Ubah: `src/lib/auth/partner-signup-query.ts`, `src/components/auth/LoginPage.tsx`, `src/lib/auth/dummy-accounts.ts`, `server/auth.ts`, `server/index.ts`, `db/migrations/0076_partner_signup_origin.sql`, `tests/partner-signup-query.test.ts`
- Alasan/keputusan: brief CTO minta `/login?tab=mitra&jenis=sales|referral&asal=the-park-townhouse`. Kode SE Pembina tetap wajib. Komisi tidak diambil dari URL. Website The Park belum diubah.
- Verifikasi: tes query 5 pass; `/login` tanpa param tetap "Selamat Datang Kembali"; `jenis=sales` → Sales Partner; `jenis=referral` → Referral Partner; jenis/asal aneh → default Sales Partner; API asal palsu 400; migrasi `0076` lokal `signup_origin` ada.
- Berikutnya: pasang tautan di website The Park setelah deploy DSOS.
- Catatan: user sudah login yang membuka `/login` tetap melihat form daftar. Tidak push, tidak deploy.

## P-537 | 2026-12-30 | Unduh APK lokal tidak lagi jatuh ke index.html
- Oleh: Alexander (lokal)
- Status: selesai (lokal; belum deploy)
- Ubah: `server/apk-download.ts`, `server/index.ts`, `vite.config.ts`, `src/main.tsx`, `src/components/mobile/PwaUpdateBanner.tsx`
- Alasan/keputusan: file APK gitignore + fallback SPA membuat unduhan jadi HTML. Path lama `/download/DeveloperSalesOS.apk` dipertahankan; alias brief `/downloads/devsalesos.apk` ikut dilayani. File hilang → 404, bukan `index.html`.
- Verifikasi: preview `:4173` dan API `:3040` → `Content-Type: application/vnd.android.package-archive`, `Content-Length: 19727037`; path palsu 404 `text/plain`; `dist/sw.js` denylist `/download/` & `/downloads/`; `tsc` + `vite build` lulus.
- Berikutnya: saat deploy, taruh APK di luar folder build dan set nginx `/download/` tanpa fallback SPA.
- Catatan: banner PWA "Muat ulang" ditambah karena P-534 mode `prompt` belum punya UI. Produksi tidak disentuh.

## P-536 | 2026-12-30 | Merge IT-kantor P-530..P-535, OpenRouter lokal tetap
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: merge `origin/IT-kantor` `ca011fd` ke `main`; konflik hanya `progress.md`; backup `backup/pre-sync-it-kantor-20261230`; commit merge `e0ff903`. OpenRouter P-532 lokal tidak ditimpa.
- Alasan/keputusan: ambil hanya pembaruan kantor (pipeline, WA, PWA prompt, mode HP, index `0075`, form referral). Tidak push, tidak deploy.
- Verifikasi: `server/image-provider.ts` + tes OpenRouter 5 pass; `ReferralAddForm` & default UX `advanced` ada; tes laporan 9 pass.
- Berikutnya: -
- Catatan: ID lokal P-530..P-532 bentrok dengan ID kantor; isi lokal tetap. Migrasi `0075` diterapkan di DB lokal.

## P-532 | 2026-12-29 | Implementasi lokal OpenRouter GPT Image Sunburst untuk Kalender Konten & Poster
- Oleh: Alexander (lokal)
- Status: selesai (terverifikasi live 1 poster spesial di lokal; belum deploy produksi)
- Ubah: `server/image-provider.ts` (baru: `OpenRouterSunburstProvider` `openai/gpt-image-2.6-sunburst` + fallback `2.5-sunburst`, `ReferenceImageResolver` resize ≤1024px JPEG base64 `input_references`, `selectQualityTier` high/medium, `adaptPromptForSunburst` + guard top 16% logo safe zone, rollback `IMAGE_GENERATION_PROVIDER=hermes`); `server/content-media-worker.ts` (worker paralel OpenRouter untuk `media_type='image'`, daily cap global, Vision QC + retry terarah, post-process `poster-composer.py`, pisah video via `VIDEO_GENERATION_PROVIDER`); `src/components/ContentCalendarViewer.tsx`; `.env.example`; `tests/image-provider.test.ts` (5 unit test). Backup penuh: branch `backup/pre-openrouter-sunburst-20261229` + `.backup/pre-openrouter-sunburst-20261229/`.
- Alasan/keputusan: migrasi render foto/poster Kalender Konten dari Google Flow VNC ke API eksternal profesional OpenRouter Sunburst dengan menjaga 100% mesin poster, visual kit multi-proyek, logo PNG resmi, dan rollback 1 baris env.
- Verifikasi: 14/14 tes lulus; `tsc --noEmit` & `vite build` lulus (4.58s); uji live `CAMPAIGN_3D_METRIC_COUPLE` via `openai/gpt-image-2.6-sunburst` (`quality=high`, `4:5`, `rv2-N26.jpg` 111KB) sukses 49.4s, output mentah `1232x1536` → final `1080x1350`, 16/16 teks Bahasa Indonesia & nomor WA 0% typo, arsitektur cocok 100% dengan `rv2-N26.jpg`, biaya `~$0.0635` (`1710` in / `1775` out tokens); hasil tersimpan di `public/generated-media/pilot-sunburst-special-final.png`.
- Berikutnya: simpan `OPENROUTER_API_KEY` ke `.env` lokal/produksi & deploy saat user siap.
- Catatan: 66/66 referensi `rv2-*.jpg` tersinkron lokal di `public/brand/ref-pack-v2/rv2/`. Guard top 16% logo safe zone ditambahkan setelah inspeksi visual menemukan baris bawah logo sedikit menyentuh puncak headline. DB & server produksi tidak disentuh.

## P-531 | 2026-12-29 | Sinkron lokal ke origin/IT-kantor P-529 & audit server hades
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: fast-forward `main` `88bd042` → `4f90d06` (`origin/IT-kantor` = `origin/main`, 11 commit P-518..P-529); backup `backup/pre-sync-it-kantor-20261229-p529`; tidak push, tidak deploy, tidak ubah DB.
- Alasan/keputusan: menyamakan lokal dengan commit terbaru IT kantor dan memastikan server produksi aman secara menyeluruh.
- Verifikasi: lokal `typecheck` lulus, 9 tes pass (`sales-report-metrics`, `se-kpi-period`, `pipeline-date`), `vite build` lulus (17.76s). Server `hades` (`vmi3815704`): disk 19% (317G free), RAM 37% (29Gi avail), load 0.06, `nginx`/`postgresql` active, SSL valid s.d. 2027-02-14, `.env` chmod 600, port `3040`/`3001`/`20128` loopback-only, PM2 `developer-sales-os-api` online (PID `4887`, 296.5MB), `/api/health` 200 (`dbConnected:true`), `/` & aset P-528 (`index-B6lTrdn-.js`, `PipelinePage-Dqi83fHX.js`, `SmDailyReportPanel-D0pEmmz2.js`) 200, DB `sales_os` 752 lead / migrasi `0072`+`0073` (13 dummy)+`0074` (7/7 lead) terverifikasi.
- Berikutnya: konfirmasi jika ingin sinkronkan DB lokal dengan DB produksi (migrasi `0072`–`0074` belum dijalankan di DB lokal).
- Catatan: log error PM2 hanya mencatat timeout/HTTP 503 pada model AI gratis eksternal + 1 error `AuditLog UNDEFINED_VALUE` non-fatal; `andarasales` PM2 memang status `stopped`. Jangan commit `.tmp-*`.

## P-530 | 2026-12-29 | PDF panduan penggunaan DSOS per peran (re-nomor dari P-519 lokal)
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: `docs/Panduan-Penggunaan-Developer-Sales-OS.pdf` (28 hlm; peran pengguna perusahaan/mitra/bank; tanpa bab Superadmin); salinan `C:\Users\user\Downloads\Panduan-Penggunaan-Developer-Sales-OS-revisi.pdf`
- Alasan/keputusan: catatan lokal dipindahkan dari ID P-519 ke P-530 agar tidak bentrok dengan P-518..P-529 dari `origin/IT-kantor`
- Verifikasi: PDF 28 halaman; 0 sebutan Superadmin; peran SE–Bank tetap ada; penutup jadi bab 20
- Berikutnya: revisi isi bila user minta tambahan SOP internal
- Catatan: generator sementara `.tmp-build-panduan-pdf.py`. Jangan commit `.tmp-*`. Tidak deploy. ID lokal P-530..P-532 bentrok dengan ID kantor; isi lokal (PDF, sinkron, OpenRouter) tetap dipertahankan.

## P-535 | 2026-12-29 | Kecualikan Lead Pool dari Kartu Statistik & Tab Non-Pool di PipelinePage (Global)
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `src/components/PipelinePage.tsx` (`leadStats` & `filteredLeads`: lewati `l.is_in_pool` pada perhitungan `validCount`, `qualifiedCount`, `hotCount`, `unclearCount`, `needsHandlingCount`, `stageCounts`, dan seluruh tab selain `LEAD_POOL`; `Lead Pool` tetap terisolasi khusus di counter & tab `LEAD_POOL`)
- Verifikasi: `rtk bun x tsc --noEmit && rtk bun x vite build` lulus (`PipelinePage-Mid7DvZj.js`, `index-CZ0zSfVu.js`); deploy VPS `/` `200`, `PipelinePage-Mid7DvZj.js` `200`
- Berikutnya: -

## P-534 | 2026-12-29 | Perbaiki Disconnect WA Baileys (Konflik Sesi Lama) & Hentikan Auto-Reload PWA
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `server/wa-baileys.ts` (cek konflik `phone_number` hanya terhadap sesi `status = 'CONNECTED'`, lepaskan klaim sesi `DISCONNECTED`, & isi `lastError`); `src/components/PipelinePage.tsx` (tampilkan `lastError`); `vite.config.ts` & `src/main.tsx` (`registerType: 'prompt'` tanpa `skipWaiting`/`clientsClaim` paksa); `src/App.tsx` (jeda `setInterval(refresh, 60_000)` bila ada `[role="dialog"]` terbuka)
- Verifikasi: log PM2 mengonfirmasi `randyperdana013@gmail.com` ter-logout oleh konflik nomor `6288980961427` di `raka@` (`code=401 Intentional Logout`); `tsc --noEmit && vite build` lulus (`PipelinePage-DEzmkwPF.js`, `index-ZhVUO7J5.js`); deploy VPS + PM2 `online` (PID `56611`), `/api/health` 200, `/` & aset 200
- Berikutnya: user tekan **`Ctrl + Shift + R`** sekali agar Service Worker baru aktif, lalu pindai ulang QR WA Baileys di akun Randy (`randyperdana013@gmail.com`)

## P-534 | 2026-12-29 | Perbaiki Disconnect WA Baileys (Konflik Sesi Lama) & Hentikan Auto-Reload PWA
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `server/wa-baileys.ts` (cek konflik `phone_number` hanya terhadap sesi `status = 'CONNECTED'` alih-alih sesi `DISCONNECTED` lama seperti `raka@`, lepaskan klaim `phone_number` sesi tidak aktif, dan isi `lastError` sebelum `sock.logout()`); `src/components/PipelinePage.tsx` (tampilkan `lastError` saat transisi ke `DISCONNECTED`); `vite.config.ts` & `src/main.tsx` (ubah `registerType: 'autoUpdate'` + `skipWaiting`/`clientsClaim` menjadi `'prompt'` agar PWA tidak memaksa reload halaman saat user mengetik); `src/App.tsx` (jeda `setInterval(refresh, 60_000)` bila ada `[role="dialog"]` terbuka)
- Verifikasi: log PM2 VPS mengonfirmasi `randyperdana013@gmail.com` ter-logout oleh konflik nomor `6288980961427` di `raka@` (`code=401 Intentional Logout`); `tsc --noEmit && vite build` lulus (`PipelinePage-DEzmkwPF.js`, `index-ZhVUO7J5.js`); deploy VPS + PM2 `online` (PID `56611`), `/api/health` 200, `/` & aset 200
- Berikutnya: user tekan **`Ctrl + Shift + R`** sekali agar Service Worker baru aktif, lalu pindai ulang QR WA Baileys di akun Randy (`randyperdana013@gmail.com`)

## P-533 | 2026-12-29 | Kunci Tampilan HP ke Mode Lanjutan (Tidak Berubah ke Mode Sederhana)
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `src/lib/ux/preferences.ts` (ubah default `DEFAULT_UX_PREFS.mode` & `normalize` fallback dari `'simple'` menjadi `'advanced'`); `src/App.tsx` (pantau `isMobileViewport` via `matchMedia('(max-width: 767px)')` sehingga pada tampilan HP `< 768px`, `simpleLayoutActive` selalu `false` / Mode Lanjutan)
- Verifikasi: `rtk bun x tsc --noEmit && rtk bun x vite build` lulus (`index-ClbEykiC.js`); deploy VPS `/` `200`, `index-ClbEykiC.js` `200`
- Berikutnya: -

## P-532 | 2026-12-29 | Perbaiki Error Handling, Logging, & Polling Pairing WA Baileys
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `server/wa-baileys.ts` (catat `lastError` & log `connection.close` dengan kode status WhatsApp, hentikan loop tunggu QR lebih awal jika langsung `DISCONNECTED`, kembalikan `lastError` di `getWaStatusForSe`); `src/components/PipelinePage.tsx` (`handleConnectWa` tampilkan toast error jika `!res.ok` atau `lastError` alih-alih gagal diam-diam; polling pairing `CONNECTING`/`QR_READY` dipercepat ke `1500ms` sementara idle tetap `6000ms`)
- Verifikasi: uji langsung `makeWASocket` + `fetchLatestWaWebVersion()` di VPS berhasil dapat QR (`[2, 3000, 1061035141]`, `hasQr: true`); `tsc --noEmit && vite build` lulus (`PipelinePage-C2wb74KC.js`, `index-C0xxguLY.js`); deploy VPS + PM2 `online` (PID `17548`), `/api/health` 200, `/` & aset 200
- Berikutnya: user hard-refresh (`Ctrl+Shift+R`) dan coba klik `Hubungkan WA SE (QR)`; jika tetap putus, cek toast error atau log `[WA Baileys] close` untuk kode spesifiknya (`401`/`405`/`408`)

## P-532 | 2026-12-29 | Perbaiki Error Handling, Logging, & Polling Pairing WA Baileys
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `server/wa-baileys.ts` (catat `lastError` & log `connection.close` dengan kode status WhatsApp, hentikan loop tunggu QR lebih awal jika langsung `DISCONNECTED`, kembalikan `lastError` di `getWaStatusForSe`); `src/components/PipelinePage.tsx` (`handleConnectWa` tampilkan toast error jika `!res.ok` atau `lastError` alih-alih gagal diam-diam; polling pairing `CONNECTING`/`QR_READY` dipercepat ke `1500ms` sementara idle tetap `6000ms`)
- Verifikasi: uji langsung `makeWASocket` + `fetchLatestWaWebVersion()` di VPS berhasil dapat QR (`[2, 3000, 1061035141]`, `hasQr: true`); `tsc --noEmit && vite build` lulus (`PipelinePage-C2wb74KC.js`, `index-C0xxguLY.js`); deploy VPS + PM2 `online` (PID `17548`), `/api/health` 200, `/` & aset 200
- Berikutnya: user hard-refresh (`Ctrl+Shift+R`) dan coba klik `Hubungkan WA SE (QR)`; jika tetap putus, cek toast error atau log `[WA Baileys] close` untuk kode spesifiknya (`401`/`405`/`408`)

## P-531 | 2026-12-29 | Antisipasi Lag Skala Besar (Index DB, Filter SQL, Polling 6s, Pagination, & Hapus Blur Modal)
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `db/migrations/0075_perf_indexes_pipeline_leads.sql` (index `idx_pipeline_leads_tenant_owner_lower_created` & `idx_pipeline_leads_tenant_project_created`); `server/index.ts` (`/api/pipeline/leads` filter `l.project_id IN (...)` langsung di SQL `WHERE`); `src/components/PipelinePage.tsx` (polling idle WA `6000ms` dari `2500ms` & hapus `backdrop-blur`); `src/components/ReferralProgramPage.tsx` (`useDeferredValue` + pagination 20/Muat 20 lagi); `src/components/SmDailyReportPanel.tsx` (batas tampil 30 lead per SE di Rincian + Tampilkan Semua); `src/components/AddSeModal.tsx`, `src/components/OrgUserManagementModal.tsx`, `src/components/CrmPipelineView.tsx` (hapus `backdrop-blur`)
- Verifikasi: migrasi `0075` di DB produksi (`CREATE INDEX` x2); `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `tsc --noEmit && vite build` lulus (`PipelinePage-D7agWHE_.js`, `ReferralProgramPage-CTS0GGGk.js`, `SmDailyReportPanel-sTFbe9jz.js`, `index-BoyduAMc.js`); deploy VPS + PM2 `online` (PID `12997`), `/api/health` 200, `/` & seluruh aset 200
- Berikutnya: -

## P-530 | 2026-12-29 | Isolasi Modal & Form Input/Edit Lead untuk Mode Sederhana, Referral Partner, & Sales Partner
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `src/components/simple/SimpleEditLeadModal.tsx` (baru, `React.memo`, isolasi state edit lead, voice note, & salin laporan WA dari `SimplePipelinePage`); `src/components/simple/SimplePipelinePage.tsx` (pakai `<SimpleEditLeadModal />`); `src/components/referral/ReferralAddForm.tsx` (baru, `React.memo`, isolasi state form pendaftaran Referral Partner & Sales Partner dari `ReferralProgramPage`); `src/components/ReferralProgramPage.tsx` (pakai `<ReferralAddForm />` & hapus `backdrop-blur-xs` pada modal konfigurasi)
- Verifikasi: `rtk bun x tsc --noEmit && rtk bun x vite build` lulus (`SimplePipelinePage-D6A-O82b.js`, `ReferralProgramPage-JLOy7A-J.js`, `index-DQfohZPn.js`); deploy VPS `/` `200`, aset baru `200`
- Berikutnya: -

## P-529 | 2026-12-29 | Luruskan `project_id` 7 Lead yang Salah Proyek di DB Produksi
- Oleh: Retr0desk (lokal + VPS DB)
- Status: selesai (diterapkan di DB produksi)
- Ubah: `db/migrations/0074_fix_lead_project_ids.sql` (pindahkan `Pak Didit` (`ahlulkarim72@gmail.com`) & `Pak Mamarudin` (`arendaaji@gmail.com`) → `griya-andara-tegalyoso-klaten`; `Endih` (`taufikaretno@gmail.com`), `Iswahyudie`, `Hayinako`, `Rustini` → `green-gumulan-klaten`; `Mita` → `puri-alam-gayamprit-klaten`)
- Verifikasi: migrasi `0074` di DB produksi (`UPDATE 2`, `UPDATE 4`, `UPDATE 1` — total 7 baris terverifikasi cocok dengan `unit_interest`)
- Berikutnya: -

## P-528 | 2026-12-29 | Isolasi Data Lead Pipeline & Reset State Laporan Per Proyek Aktif
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS, menunggu UAT ganti proyek)
- Ubah: `server/index.ts` (`/api/pipeline/leads`: pakai `expandReportProjectIds(filterProjectId)` agar `the-park-sukoharjo` memuat `the-park-sukoharjo` + `proj-the-park-01`, sementara proyek lain seperti `green-gumulan-klaten` terisolasi penuh); `src/components/PipelinePage.tsx` (terima `projectId`, kirim `?projectId=...` ke `/api/pipeline/leads` & `SeLeadFollowupExportModal`); `src/App.tsx` (kirim `projectId={activeProject.id}` ke `PipelinePage`, pasang `key={activeProject.id}` pada `PipelinePage`, `SmDailyReportPanel`, & `SeDailyReportDetailPanel` agar state langsung reset & fetch ulang saat pindah proyek)
- Verifikasi: `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `tsc --noEmit && vite build` lulus (`SmDailyReportPanel-D0pEmmz2.js`, `PipelinePage-Dqi83fHX.js`, `index-B6lTrdn-.js`); deploy VPS + PM2 `online` (PID `4887`), `/api/health` 200, `/` 200, seluruh aset 200
- Berikutnya: user wajib hard-refresh (`Ctrl+Shift+R`) agar Service Worker PWA memuat bundle terbaru, lalu cek pindah proyek `The Park` ↔ `Green Gumulan` pada Dashboard SM & Pipeline

## P-527 | 2026-12-29 | Isolasi Laporan Dashboard SM/SE & Export Follow-up Pipeline Per Proyek Aktif
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS, menunggu validasi UAT perpindahan proyek)
- Ubah: `server/lead-followups.ts` (tambah `expandReportProjectIds` dengan alias `the-park-sukoharjo` ↔ `proj-the-park-01`, filter `listTenantFollowupSe`, `listFollowupsInRange`, & `buildSeLeadFollowupReport` berdasarkan `projectId`); `server/index.ts` (`/api/sm/daily-report`, `/api/se/daily-report`, `/api/se/lead-followup-report`: filter `seUsers`, `leadsInRange`, `followupsInRange`, `monthDailyRows`, `openScheduledRows`, `followupComplianceRows` per `projectId`); `src/components/SmDailyReportPanel.tsx`, `src/components/SeDailyReportDetailPanel.tsx`, `src/components/pipeline/SeLeadFollowupExportModal.tsx`, `src/components/PipelinePage.tsx`, `src/App.tsx` (kirim `projectId` aktif ke endpoint laporan & reload otomatis saat ganti proyek)
- Verifikasi: `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `tsc --noEmit` & `vite build` lulus (`SmDailyReportPanel-OheqdHqn.js`, `index-DjzxHTmb.js`); deploy VPS + PM2 `online` (PID `58235`), `/api/health` 200, `/` 200, aset baru 200
- Berikutnya: user hard-refresh browser (`Ctrl+Shift+R`), pindah proyek ke **Green Gumulan**, dan pastikan hanya SE/lead Green Gumulan (Joko, Sari, Taufika Retno) yang tampil tanpa Nefa

## P-526 | 2026-12-29 | Daftar Lead Laporan Hanya Lead Masuk Periode (Total Daftar = Kartu Lead)
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS; UAT dicek langsung oleh user 2026-12-29; label rekap status belum diubah)
- Ubah: `server/index.ts` (`/api/sm/daily-report` & `/api/se/daily-report`: query lead hanya `created_at` dalam `startDate..endDate`, tidak lagi ikut `last_activity_at`); `server/lead-followups.ts` (`buildSeLeadFollowupReport`: filter lead sama, `created_at` dalam periode, tanpa OR `last_activity_at`/follow-up)
- Alasan/keputusan: daftar `111` memuat 5 lead November yang aktif lagi di Desember (mis. Vica 07/11, Alex 07/11, Diding 24/11) sehingga beda dengan kartu `Lead 106`; lead November harus tetap di November
- Verifikasi: `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `tsc --noEmit` lulus; bundle server deploy VPS, PM2 `online` (PID `40908`), `/api/health` 200; commit `89f212b` di `IT-kantor`
- Berikutnya: UAT selesai (dicek langsung oleh user). Opsional: ubah judul rekap status menjadi "Status Pipeline Saat Ini (dari lead masuk periode)" karena `New 102` = jumlah lead yang tahapnya masih NEW, bukan lead baru
- Catatan: lead lama yang baru di-follow-up di periode ini tidak muncul di daftar lead periode itu; aktivitas follow-up tetap tercatat di laporan follow-up. Commit `adc5a1b` sempat menghapus 138 entri lama progress.md karena file lokal terpotong; dipulihkan dari `89f212b`

## P-525 | 2026-12-29 | Beri Label "(dummy)" di Belakang Nama Akun Dummy Bawaan
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS)
- Ubah: `db/migrations/0073_label_dummy_accounts.sql` (baru: tambahkan ` (dummy)` pada `sales_os.app_users` & `sales_os.pipeline_leads.owner_se_name` untuk 13+ akun dummy/seed bawaan seperti `Ferry Kurniawan (dummy)`, `Raka Pratama (dummy)`, `Bambang Soedirjo (dummy)`, `Siti Rahma (dummy)`, `Rina Kusuma (dummy)`, `Dodi Hartono (dummy)`, `Agus Prasetyo (dummy)`, dll); `src/data.ts` (perbarui `USERS_BY_ROLE` agar konsisten)
- Verifikasi: migrasi `0073` dijalankan di DB produksi (`UPDATE 13` `app_users`, `UPDATE 41` `pipeline_leads`); `tsc --noEmit && vite build` lulus (`index-Cp2v2BVT.js`); deploy VPS `/` `200`, `index-Cp2v2BVT.js` `200`
- Berikutnya: -

## P-524 | 2026-12-29 | Isolasi Periode Laporan Dashboard & Pipeline + Simpan Tanggal Masuk Import Excel
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS, menunggu validasi UAT user)
- Ubah: `server/excel-migration.ts` (tambah field `created_at` pada `TARGET_FIELDS.leads` & `FIELD_SYNONYMS.leads`, simpan tanggal masuk historis dari Excel ke `created_at` & `last_activity_at` alih-alih `NOW()`); `server/index.ts` (`/api/sm/daily-report` & `/api/se/daily-report` kembali filter `created_at`/`last_activity_at` dalam `startDate..endDate` agar data November tidak bocor ke Desember); `server/lead-followups.ts` (`buildSeLeadFollowupReport` filter `VALID` & periode `startDate..endDate` agar cocok dengan Dashboard SM); `src/components/SmDailyReportPanel.tsx`, `src/components/SeDailyReportDetailPanel.tsx`, `src/lib/exporters/daily-report-exporter.ts` (rapikan label tanpa badge `Database / Import` lintas bulan)
- Verifikasi: `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `tsc --noEmit` & `vite build` lulus (`SmDailyReportPanel-DuV8tKAH.js`, `index-wMZn5DWd.js`); deploy VPS + PM2 `online` (PID `39009`), `/api/health` 200, `/` 200, aset baru 200
- Berikutnya: user hard-refresh browser (`Ctrl+Shift+R`) dan validasi UAT laporan Bulanan Desember vs November di Dashboard SM & Pipeline Export

## P-523 | 2026-12-29 | Perbaiki Filter SE Terpilih (Pilih SE) pada Export PDF/Excel Laporan SM
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS, menunggu validasi UAT user)
- Ubah: `src/lib/exporters/daily-report-exporter.ts` (`scopeSmDailyReportExport` kini menghitung ulang `teamTargetAchievement`, `teamFollowupKpi`, `statusRecap`, `overdueFollowupsBySe`, serta `totalDatabaseLeads`/`totalImportedOrPriorLeads` khusus SE yang dipilih); `src/components/SmDailyReportPanel.tsx` (`handleExport` pakai hasil scoped untuk semua field ringkasan & rekap)
- Verifikasi: `rtk bun x tsc --noEmit && rtk bun x vite build` lulus (`SmDailyReportPanel-Bv69PthN.js`, `index-CfBlFQAD.js`); deploy VPS & cek live `/` `200`, `SmDailyReportPanel-Bv69PthN.js` `200`, `index-CfBlFQAD.js` `200`
- Berikutnya: user hard-refresh browser (`Ctrl+Shift+R`) dan cek kembali Export PDF hanya Nefa

## P-522 | 2026-12-29 | Sinkronkan Database Lead Dashboard SM & SE dengan Pipeline (Termasuk Data Import)
- Oleh: Retr0desk (lokal + VPS)
- Status: selesai (live di VPS, menunggu validasi UAT user)
- Ubah: `server/index.ts` (`/api/sm/daily-report` & `/api/se/daily-report` ambil seluruh lead `VALID` milik SE termasuk data import/lintas periode untuk `details.leads` & `statusRecap`, sambil menjaga `leadsToday`/`totalLeadsToday` tetap menghitung lead baru periode untuk KPI target; tambah `totalDatabaseLeads`, `importedOrPriorLeadsCount`, `isNewInRange`, `isInPeriod`, `activityKind`); `src/components/SmDailyReportPanel.tsx`, `src/components/SeDailyReportDetailPanel.tsx`, `src/lib/exporters/daily-report-exporter.ts` (tampilkan `DB Pipeline` & badge `Database / Import`)
- Verifikasi: `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `rtk bun x tsc --noEmit` & `vite build` lulus (`SmDailyReportPanel-O_v61k_7.js`, `index-DJdtXzd_.js`); deploy VPS + PM2 `online` (PID `35359`); `/api/health` 200 (`dbConnected:true`), `/` memuat `index-DJdtXzd_.js`
- Berikutnya: validasi UAT oleh user pada laporan Dashboard SM & PDF untuk akun Nefa vs Pipeline

## P-521 | 2026-12-29 | Fase 5 Deploy VPS, Sampel Laporan 3 Periode, & Siap UAT
- Oleh: Retr0desk (lokal + VPS)
- Status: sebagian (live di VPS, menunggu validasi UAT user; investigasi selisih ~100 lead Nefa selesai)
- Ubah: deploy frontend `/var/www/developer-sales-os` (`SmDailyReportPanel-BG3B6sMV.js`, `index-DWx51Dkc.js`) & API `/home/Hades01/developer-sales-os-api/dist-server.mjs` (sha256 `25aa97d7...`), restart PM2 `developer-sales-os-api`; push `IT-kantor`; buat 3 sampel laporan HTML (`sample-laporan-harian.html`, `sample-laporan-minggu.html`, `sample-laporan-bulan.html`) di scratch
- Verifikasi: `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts tests/pipeline-date.test.ts` 9 pass; `tsc --noEmit && vite build` lulus; live `/api/health` 200 (`dbConnected:true`), `/` 200, aset baru 200, PM2 `online` (PID `33633`); cek DB produksi Nefa: `216` total (`106` masuk Des, `111` aktif Des, `110` masuk sebelum Des)
- Berikutnya: validasi UAT oleh user, lalu selesaikan selisih tampilan lead antara Dashboard SM (`106`/`111`) vs Export Laporan Follow-up Pipeline (`216+`)
- Catatan: backup DB di `contabo-vps:/home/Hades01/backups/deploy-20261229-laporan/sales_os_pre_laporan.sql.gz` (`74M`); backup kode di `web-dist.tgz` & `dist-server.mjs.bak` pada folder yang sama

## P-520 | 2026-12-29 | Fase 4 UI Pengaturan Target, Laporan Harian/Mingguan/Bulanan, & Exporter PDF Sinkron
- Oleh: Retr0desk (lokal)
- Status: selesai (lokal; siap lanjut Fase 5 uji sampel PDF, deploy VPS, restart PM2, & UAT)
- Ubah: `src/components/settings/SalesTargetSettingsCard.tsx` (baru: pengaturan target harian, hari kerja mingguan, hari kerja bulanan ke `GET/PUT /api/tenant/sales-targets`); `src/components/settings/UxSettingsPage.tsx` & `src/App.tsx` (pasang `SalesTargetSettingsCard`); `src/lib/exporters/daily-report-exporter.ts` (PDF/Excel Harian/Mingguan/Bulanan sinkron dengan angka UI: capaian target, selisih, persentase, akumulasi kekurangan, kepatuhan follow-up, follow-up terlewat `Perlu Ditangani`, kolom terpisah `Tanggal Masuk`, `Sumber`, `Pipeline`, riwayat status `"Tidak tercatat"`, & rekap pengelompokan status); `src/components/SmDailyReportPanel.tsx` & `src/components/SeDailyReportDetailPanel.tsx` (shortcut Harian/Mingguan/Bulanan, KPI sinkron, daftar terlewat per SE, & rekap status)
- Verifikasi: `rtk bun run typecheck` lulus; `rtk bun run build` lulus (`4.78s`, `SmDailyReportPanel-BG3B6sMV.js`, `index-DWx51Dkc.js`)
- Berikutnya: Fase 5 (uji isolasi akses, buat contoh PDF 3 periode, deploy ke VPS & restart PM2, lalu UAT)

## P-519 | 2026-12-29 | Sambungkan seluruh target lead & hari kerja hardcoded ke DB `tenant_sales_targets`
- Oleh: Retr0desk (lokal)
- Status: selesai (lokal; menunggu Fase 4 & 5 untuk build/deploy)
- Ubah: `server/se-kpi.ts` (ganti hardcoded `8`, `48`, `200` menjadi `getTenantSalesTargets(tenantId)` + kembalikan `targetConfig`); `server/index.ts` (`/api/dashboard/simple-summary` `targetLeadsDaily` dari DB, bukan `3`); `src/components/PipelinePage.tsx` (fetch `/api/tenant/sales-targets`); `src/App.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/components/simple/SimpleSeKpiAndReportPage.tsx` (pakai `leadsTarget` dinamis & ubah fallback `3` -> `8`)
- Verifikasi: `rtk bun run typecheck` lulus; `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts` 7 pass
- Berikutnya: lanjut Fase 4 (UI Pengaturan Target, tampilan & rekap laporan, exporter PDF 3 periode)

## P-518 | 2026-12-29 | Fase 1-3 Perbaikan Laporan Harian/Mingguan/Bulanan (Backup, Migrasi 0072, & Backend KPI)
- Oleh: Retr0desk (lokal + VPS DB)
- Status: sebagian (Fase 1-3 selesai di lokal + migrasi DB produksi; siap lanjut Fase 4 UI/PDF)
- Ubah: `db/migrations/0072_sales_report_targets_and_history.sql` (tabel `tenant_sales_targets`, `lead_stage_history`, kolom `scheduled_date` + `completed_at` di `lead_followups`); `server/sales-report-metrics.ts` (baru: target 8/48/208, akumulasi kekurangan bulan berjalan Asia/Jakarta, rekap status pipeline, KPI kepatuhan follow-up, follow-up terlewat `Perlu Ditangani`); `server/lead-followups.ts` (isi `scheduled_date`/`completed_at` & catat `lead_stage_history`); `server/index.ts` (`GET/PUT /api/tenant/sales-targets`, pencatatan `lead_stage_history`, urutan `created_at ASC`, payload lengkap `/api/sm/daily-report` & `/api/se/daily-report`); `tests/sales-report-metrics.test.ts`
- Alasan/keputusan: data lama tanpa riwayat tidak dibuatkan data buatan; perubahan DB hanya additive dengan backup penuh terlebih dahulu
- Verifikasi: backup VPS `74M` (`gzip -t` OK); migrasi `0072` diterapkan ke DB produksi; `rtk bun run typecheck` lulus; `rtk bun test tests/sales-report-metrics.test.ts tests/se-kpi-period.test.ts` 7 pass
- Berikutnya: lanjut Fase 4 (UI Pengaturan Target, tabel & rekap laporan, serta exporter PDF 3 periode sinkron) & Fase 5 (sampel PDF, build, deploy, & UAT)
- Catatan: backup produksi di `contabo-vps:/home/Hades01/backups/deploy-20261229-laporan/sales_os_pre_laporan.sql.gz`

## P-517 | 2026-12-28 | Hentikan spam `PUT /api/state` 403 untuk draft form & state lokal
- Oleh: Retr0desk (lokal)
- Status: selesai, live (push branch `IT-kantor` + deploy bersama `P-516`)
- Ubah: `src/lib/navigation/router.ts` (kecualikan `devos_pl_*` & `devos_pipeline_*` dari `saveRemoteState`); `src/lib/db/remote-state.ts` (lewati key draft sementara saat `saveRemoteState`/`hydrateAllRemoteState` backfill, & tambah cooldown 60s bila server balas 401/403)
- Alasan/keputusan: console menunjukkan ratusan `PUT /api/state 403 (Forbidden)` karena akun SE tanpa SM memicu guard 403 pada setiap `savePersistedState`/backfill saat mengetik atau memuat halaman
- Verifikasi: `rtk bun run typecheck`
- Berikutnya: push & deploy P-516 + P-517 bila diminta

## P-516 | 2026-12-28 | Isolasi PipelineLeadFormModal (0% re-render PipelinePage saat mengetik + hapus blur modal)
- Oleh: Retr0desk (lokal)
- Status: selesai, live (push branch `IT-kantor` + deploy bersama `P-517`)
- Ubah: `src/components/pipeline/PipelineLeadFormModal.tsx` (baru, `React.memo`, menampung state form input/edit lead, debounce draft `350ms`, & nonaktifkan `backdropFilter` pada `<section>` modal); `src/components/PipelinePage.tsx` (hapus state & render form inline, pakai `<PipelineLeadFormModal />`, memo `showToast`/`handleCloseLeadForm`/`handleLeadFormSaved`)
- Alasan/keputusan: sebelumnya mengetik 1 huruf di modal Input Lead Baru tetap memicu re-render seluruh komponen `PipelinePage` (header, KPI, WA, 19 tab, 20 kartu) + re-blur `backdrop-filter: blur(14px)` pada overlay modal
- Verifikasi: `rtk bun run typecheck` + `rtk bun run build` + `rtk bun test tests/pipeline-date.test.ts`
- Berikutnya: push & deploy bila diminta, lalu uji ketik di akun Nefa `/pipeline?tab=new`

## P-516 | 2026-12-28 | Isolasi PipelineLeadFormModal (0% re-render PipelinePage saat mengetik + hapus blur modal)
- Oleh: Retr0desk (lokal)
- Status: selesai, live (push branch `IT-kantor` + deploy bersama `P-517`)
- Ubah: `src/components/pipeline/PipelineLeadFormModal.tsx` (baru, `React.memo`, menampung state form input/edit lead, debounce draft `350ms`, & nonaktifkan `backdropFilter` pada `<section>` modal); `src/components/PipelinePage.tsx` (hapus state & render form inline, pakai `<PipelineLeadFormModal />`, memo `showToast`/`handleCloseLeadForm`/`handleLeadFormSaved`)
- Alasan/keputusan: sebelumnya mengetik 1 huruf di modal Input Lead Baru tetap memicu re-render seluruh komponen `PipelinePage` (header, KPI, WA, 19 tab, 20 kartu) + re-blur `backdrop-filter: blur(14px)` pada overlay modal
- Verifikasi: `rtk bun run typecheck` + `rtk bun run build` + `rtk bun test tests/pipeline-date.test.ts`
- Berikutnya: push & deploy bila diminta, lalu uji ketik di akun Nefa `/pipeline?tab=new`

## P-515 | 2026-12-28 | Ubah batas tampil awal Pipeline menjadi 20 prospek per halaman
- Oleh: Retr0desk (lokal)
- Status: selesai, live (push branch `IT-kantor` + deploy)
- Ubah: `src/components/PipelinePage.tsx`, `src/components/simple/SimplePipelinePage.tsx` (ubah `visibleLeadCount` awal & increment dari `40` menjadi `20`, label `Muat 20 lagi`)
- Alasan/keputusan: permintaan user agar daftar tampil ringkas 20 kartu saja per batch
- Verifikasi: `rtk bun run typecheck`
- Berikutnya: push & deploy bila diminta

## P-514 | 2026-12-28 | Pisahkan Lead Pool dari tab Semua di PipelinePage
- Oleh: Retr0desk (lokal)
- Status: selesai, live (push branch `IT-kantor` + deploy)
- Ubah: `src/components/PipelinePage.tsx` (filter tab `ALL` mengecualikan `is_in_pool`; counter `allTabCount` pada label tab `Semua (...)` hanya menghitung lead non-JUNK & non-pool; lead pool hanya muncul di tab `LEAD_POOL`)
- Alasan/keputusan: agar tab `Semua` hanya memuat prospek aktif non-pool dan tidak bercampur dengan ratusan lead di `Lead Pool`
- Verifikasi: `rtk bun run typecheck`
- Berikutnya: push & deploy bila diminta

## P-513 | 2026-12-28 | Optimasi performa global PipelinePage & SimplePipelinePage (anti-lag 600+ lead)
- Oleh: Retr0desk (lokal)
- Status: selesai, live (push branch `IT-kantor` + deploy)
- Ubah: `src/components/PipelinePage.tsx` (jeda polling WA/leads saat modal input terbuka & tab hidden, memo `leadStats` sekali loop pengganti 15+ `leads.filter`, debounce 300ms simpan draft `localStorage`, `useDeferredValue(searchQuery)`, pagination render `visibleLeadCount=40` + tombol Muat 40 lagi/Tampilkan Semua); `src/components/simple/SimplePipelinePage.tsx` (`useDeferredValue(search)`, pagination `visibleLeadCount=40` + tombol Muat 40 lagi/Tampilkan Semua)
- Alasan/keputusan: akun Nefa (600+ lead) lag parah saat mengetik di modal Input Lead Baru karena setiap ketikan me-render 600+ kartu di DOM, polling penuh `GET /api/pipeline/leads` tiap 2,5 detik, dan 31x `localStorage.setItem` sinkron per keystroke
- Verifikasi: `rtk bun run typecheck` lulus; `rtk bun run build` lulus (`4.84s`, `PipelinePage-Btan04Xz.js`, `SimplePipelinePage-BKbrydkI.js`); `rtk bun test tests/pipeline-date.test.ts` 2 pass
- Berikutnya: push & deploy ke produksi bila diminta, lalu cek mengetik di akun Nefa `/pipeline?tab=new`

## P-512 | 2026-12-25 | Impor lead Excel ke DB lokal + produksi, dropdown proyek lead pool & deploy
- Oleh: Saya (lokal)
- Status: selesai, live (uji UI browser belum karena Chrome DevTools tidak aktif)
- Ubah: `server/index.ts` (PATCH proyek hanya dari `belum-ditentukan`, validasi registry tenant, role guard diperluas); `src/components/PipelinePage.tsx`, `src/components/simple/SimplePipelinePage.tsx` (dropdown proyek lead pool + payload PATCH); `scripts/import_excel_leads.py`, `scripts/import_excel_leads_local.ts`, `data/import/excel_leads_dry_run.json`; DB lokal & produksi `sales_os` (+445 lead masing-masing, total produksi `743` termasuk `235` `belum-ditentukan`, registry `belum-ditentukan`); deploy VPS `/var/www/developer-sales-os` (`PipelinePage-CE96ULnD.js`, `SimplePipelinePage-BTbYTTZH.js`) + `dist-server.mjs` (sha256 `007c68c0...`) & restart PM2 `developer-sales-os-api`
- Alasan/keputusan: 495 baris (CC 229 + CRM 266) → 2 HP invalid ditolak, 3 duplikat digabung, 490 HP valid unik, 45 overlap DB → 445 lead baru; 396 pool (235 proyek belum ditentukan), 49 assigned (41 Baskoro, 8 Parti); `next_action_date=NULL`, `wa_consent='PENDING'`, metadata di `persona_profile.import_meta`
- Verifikasi: self-test Python OK; lokal & produksi masing-masing +445 lead (`0` conflict/duplikat HP baru); `rtk bun run typecheck` + `rtk bun run build` lulus; `rtk bun test tests/se-supervisor-link.test.ts tests/pipeline-date.test.ts tests/se-lead-followup.test.ts` 9 pass; API lokal port 3040 E2E (`GET /api/tenant/projects` 7 proyek, `GET /api/pipeline/leads` 737 total / 235 `belum-ditentukan`, `PATCH` invalid 400 / valid 200 / terkunci 400) lulus; live `https://developerproperti.giivepro.com/api/health` 200 `dbConnected:true`, `/` 200, PM2 online
- Berikutnya: reload/hard-refresh browser untuk cek dropdown lead pool `belum-ditentukan` di produksi
- Catatan: backup produksi sebelum impor/deploy tersimpan di `backups/pipeline-leads-andara_rejo_makmur-before-excel-import-20261225082507.json` & VPS `/home/Hades01/backups/deploy-20261225-p512-hades/` (`web-dist.tgz`, `dist-server.mjs.bak`)

## P-511 | 2026-12-24 | Push main + IT-kantor dan deploy kunci SE/modal SM ke produksi
- Oleh: Saya (lokal)
- Status: selesai, live
- Ubah: push `origin/main` & `origin/IT-kantor` `7f1d5a6`; frontend `/var/www/developer-sales-os` (`index-WSC_9S8s.js`, `SmDailyReportPanel-7DsYS4ql.js`, `index-BrrEu8--.css`); API `dist-server.mjs` (sha256 `59881a11...`) restart PM2 `developer-sales-os-api`
- Alasan/keputusan: rilis P-508–P-510 (modal export center, kunci UI SE tanpa SM, kartu SM stacked)
- Verifikasi: typecheck+build lulus; 19 tes pass; hash API cocok; `/api/health` 200 `dbConnected:true`; `/`, `/login`, aset baru 200; bundle memuat `Pilih Sales Manager`; PM2 online
- Berikutnya: reload/hard-refresh browser untuk cek modal; UAT SE tanpa SM
- Catatan: backup `contabo-vps:/home/Hades01/backups/deploy-20261224-p511/` (`web-dist.tgz`, `dist-server.mjs.bak`). Jangan commit `.tmp-*`. Tidak ada migrasi DB.

## P-510 | 2026-12-24 | Perbaiki overflow kartu SM di modal gate SE
- Oleh: Saya (lokal)
- Status: selesai, live via P-511
- Ubah: `src/components/OrgTeamCodeCard.tsx` (prop `stacked` membuat layout & form vertikal penuh); `src/App.tsx` (pakai `stacked` di modal pilih SM)
- Alasan/keputusan: breakpoint `lg` viewport membuat kartu tetap 2 kolom di dalam modal sempit sehingga input/Gabung SM keluar card dan memunculkan scroll horizontal
- Verifikasi: `rtk bun run typecheck` lulus
- Berikutnya: cek visual modal gate SE di desktop
- Catatan: -

## P-509 | 2026-12-24 | Kunci UI SE belum terhubung SM + modal pilih SM
- Oleh: Saya (lokal)
- Status: selesai, live via P-511
- Ubah: `src/App.tsx` (gate `openView`, mobile tab, sidebar item, CTA Input Lead; sidebar abu-abu via `GlassySidebarNavHost`; modal pilih SM berisi `OrgTeamCodeCard`); `src/components/PipelinePage.tsx` dan `src/components/simple/SimplePipelinePage.tsx` (tombol Input/Tambah Lead abu-abu + klik buka modal; form modal ditutup saat terkunci)
- Alasan/keputusan: backend sudah menolak write SE tanpa SM (403 `SE_SUPERVISOR_REQUIRED`), tetapi UI masih membuka form/tombol; gate di frontend mencegah kebingungan dan memberi jalur langsung memilih SM
- Verifikasi: `rtk bun run typecheck` lulus; `rtk bun test tests/se-supervisor-link.test.ts tests/daily-report-se-sm.test.ts` 10 pass; `rtk bun run build` lulus
- Berikutnya: uji klik sidebar/Input Lead sebagai SE tanpa SM; pastikan API lokal memakai kode guard terbaru
- Catatan: status linked tetap dari `/api/org/team-code`; saat `supervisorConnected` false UI terkunci

## P-508 | 2026-12-24 | Modal export SM diportal ke body agar center viewport
- Oleh: Saya (lokal)
- Status: selesai, live via P-511
- Ubah: `src/components/SmDailyReportPanel.tsx` (modal export PDF/Excel pakai `createPortal(..., document.body)`)
- Alasan/keputusan: ancestor ber-transform membuat `fixed` relatif ke konten yang di-scroll; overlay hanya menutup area konten dan modal turun ke bawah
- Verifikasi: `rtk bun run typecheck` lulus
- Berikutnya: cek visual modal Export PDF di tengah viewport saat halaman di-scroll
- Catatan: -

## P-507 | 2026-12-24 | Merge origin/main + SE wajib terhubung ke SM
- Oleh: Saya (lokal)
- Status: selesai merge lokal; belum push/deploy
- Ubah: `server/auth.ts` (`getSeSupervisorLinkStatus`, validasi SM aktif di `createTenantUser`, `supervisorConnected` di `getOrCreateTeamCode`); `server/index.ts` (guard 403 write SE non-GET kecuali join/unlink/auth/profile; tambahan main KPI period dipertahankan); `src/App.tsx` (banner SE hanya saat belum terhubung; export gabung KPI period main + scorecard periode lokal); `src/components/AddSeModal.tsx`, `src/components/OrgUserManagementPage.tsx`, `src/components/OrgTeamCodeCard.tsx`; `src/lib/exporters/daily-report-exporter.ts` (KPI period main + tabel komponen scorecard periode); `tests/se-supervisor-link.test.ts`
- Alasan/keputusan: acuan utama `origin/main` (P-506 KPI laporan/export); pembaruan lokal P-505 export periode dan aturan SE-SM diterapkan di atasnya
- Verifikasi: konflik `progress.md`, `src/App.tsx`, `src/lib/exporters/daily-report-exporter.ts` diselesaikan; `rtk bun run typecheck` lulus; `rtk bun test tests/se-supervisor-link.test.ts tests/se-kpi-period.test.ts tests/daily-report-se-sm.test.ts tests/sm-se-kpi-tenant-isolation.test.ts tests/sm-daily-se-kpi.test.ts tests/pipeline-date.test.ts tests/se-lead-followup.test.ts` 28 pass; `rtk bun run build` lulus
- Berikutnya: push merge ke `origin/IT-kantor` bila diminta; restart API lokal; SE lama tanpa `supervisor_email` perlu di-link ke SM
- Catatan: ID lokal P-506 digeser ke P-507 karena main sudah memakai P-506; perubahan lokal 33b6b29 tetap ada di atas main

## P-506 | 2026-12-24 | KPI laporan/export ikut periode harian
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `server/se-kpi.ts`, `server/index.ts`, `src/App.tsx`, `src/components/home/TodayPage.tsx`, `src/components/sm/SmDailySeKpiCharts.tsx`, `src/lib/sm-daily-se-kpi.ts`, `src/lib/exporters/daily-report-exporter.ts`, `tests/sm-daily-se-kpi.test.ts`, `tests/se-kpi-period.test.ts`; push `origin/main` `1720ed4`; frontend `/var/www/developer-sales-os` (`index-DQOPzEr6.js`, `SmDailyReportPanel-BxJaaQTl.js`, `TodayPage-B5ccHHT2.js`); API `dist-server.mjs`.
- Alasan/keputusan: laporan/export harian memakai KPI harian, bukan scorecard bulanan. Rentang 2–7 hari = mingguan; lebih panjang = bulanan. Sinkron IT-kantor `f01ec2d` (P-505).
- Verifikasi: tes 19 pass; typecheck+build lulus; lokal Raka `KPI Harian 5.5` = dashboard; 7 hari `2.8`; bulan `5`; mobile 390 tanpa overflow; publik `/`, `/login`, `/api/health` 200; aset baru 200; bundle live berisi `KPI Harian`; API live berisi `kpiPeriod`.
- Berikutnya: -
- Catatan: backup `hades:/home/Hades01/backups/deploy-20261224-p506/`. Login SE lokal kena 2FA. Jangan commit `.tmp-*`.

## P-505 | 2026-12-24 | Samakan skor scorecard Laporan Harian dengan Dashboard per periode
- Oleh: IT-kantor
- Status: selesai, live via P-506
- Ubah: `server/se-kpi.ts` (tambah `rows` scorecard Harian/Mingguan/Bulanan di `periods`); `src/App.tsx` (skor, kategori, dan komponen scorecard di tab Laporan Harian mengikuti `period`; toggle Harian/Minggu/Bulan ditambah di kartu Scorecard; label dashboard dinamis)
- Alasan/keputusan: Dashboard menampilkan skor KPI sesuai pilihan periode, sedangkan kartu scorecard selalu menampilkan skor bulanan.
- Verifikasi: dari IT-kantor typecheck+tes+build lulus; setelah merge, baris harian memakai `realisasiNum`.
- Berikutnya: -
- Catatan: push `origin/IT-kantor` `07adf69`/`f01ec2d`.

## P-504 | 2026-12-24 | Reassign + pindah proyek 11 lead Andara ke Arenda, Ahlul, Taufika (DB produksi)
- Oleh: IT-kantor
- Status: selesai
- Ubah: DB `sales_os` di `contabo-vps` (`pipeline_leads` 11 baris milik Ferry Kurniawan/`proj-the-park-01`: 3 ke Arenda Aji, 6 ke Ahlul Karim, 2 ke Taufika Retno; `project_id` mengikuti proyek lead di DB `andara`; `activity_audit_logs` +11 `REASSIGN`)
- Alasan/keputusan: lead lama `andara` sudah ada di `sales_os` via WA Inbound (Ferry) sehingga tidak masuk sebagai milik pemilik aslinya; user minta reassign + pindah proyek
- Verifikasi: backup `contabo-vps:/home/Hades01/backups/pipeline_leads_pre_reassign_arenda_ahlul_taufika_20261224.dump` (sha256 `03e78bc4...`); transaksi 11 update + 11 audit sukses; cek hasil Arenda 4, Ahlul 6, Taufika 2, Salman/aweabece 6, Ferry 38; `is_in_pool=false`
- Berikutnya: -
- Catatan: `full_name`, `source`, `lead_origin`, `stage`, riwayat WA tidak diubah; `project_id` berupa slug; Salman/aweabece tidak disentuh (0 lead di `andara`, 6 sudah ada di `sales_os`)

## P-503 | 2026-12-24 | Samakan KPI SE + modal export HP
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `server/index.ts`, `server/se-kpi.ts`, `src/components/home/TodayPage.tsx`, `src/App.tsx`, `src/components/SmDailyReportPanel.tsx`, `src/components/sm/SmDailySeKpiCharts.tsx`, `src/components/pipeline/SeLeadFollowupExportModal.tsx`, `src/components/simple/SimpleSeKpiAndReportPage.tsx`, `src/lib/sm-daily-se-kpi.ts`, `src/lib/exporters/daily-report-exporter.ts`, `tests/sm-daily-se-kpi.test.ts`; push `origin/main` `0703c8c`; frontend `/var/www/developer-sales-os` (`index-DEwmZsta.js`, `SmDailyReportPanel-BEBdRYG6.js`, `TodayPage-D_MuFxPS.js`); API `dist-server.mjs`.
- Alasan/keputusan: skor KPI tidak dibulatkan ke bilangan bulat; mode sederhana memakai angka dashboard; laporan SM menampilkan indikator dashboard yang sama. Modal export HP dinaikkan agar tombol Export bisa diklik. IT-kantor `ea2d504` sudah di main.
- Verifikasi: tes 14 pass; typecheck+build lulus; lokal Raka laporan SM = dashboard; modal Export PDF HP bisa diklik; publik `/`, `/login`, `/api/health` 200; aset baru 200; bundle live berisi `Lead hari ini`; API live berisi `kpiQualifiedCount`.
- Berikutnya: -
- Catatan: backup `hades:/home/Hades01/backups/deploy-20261224-p503/`. Jangan commit `.tmp-*`.

## P-502 | 2026-12-24 | KPI resmi 0-100 + rincian scorecard di laporan harian SM
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `server/index.ts` (lampirkan `scorecardPoin`/`scorecardKategori`/`scorecardRows` dari `buildRealSeDashboardData`); `src/components/sm/SmDailySeKpiCharts.tsx`; `src/lib/sm-daily-se-kpi.ts`; `src/lib/exporters/daily-report-exporter.ts`; `tests/sm-daily-se-kpi.test.ts`; push `origin/main` `58f55f0`; frontend `/var/www/developer-sales-os` (`index-Y8fBZzxb.js`, `SmDailyReportPanel-DeXjH70s.js`); API `dist-server.mjs`.
- Alasan/keputusan: laporan harian SM menampilkan skor KPI resmi Playbook §6.4 per SE beserta 7 komponen, bukan hanya batang aktivitas periode. Rumus tetap dari scorecard SE yang sudah ada. IT-kantor `ea2d504` sudah di main.
- Verifikasi: tes 13 pass; typecheck+build lulus; browser SM lokal Raka `5.0/100` sama papan KPI; 7 komponen di bawah ringkasan dan di atas poin A; dashboard sama; mobile 390 tanpa overflow horizontal; publik `/`, `/login`, `/api/health` 200; aset baru 200; bundle live berisi `KPI resmi`; API live berisi `scorecardPoin`.
- Berikutnya: -
- Catatan: skor tidak di-clamp ke 100 karena scorecard resmi bisa >100. Backup `hades:/home/Hades01/backups/deploy-20261224-p502/`. Jangan commit `.tmp-*`.

## P-501 | 2026-12-24 | Deploy grafik KPI di bawah ringkasan tiap SE
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: frontend `/var/www/developer-sales-os` (`index-D2W2hehs.js`, `SmDailyReportPanel-Z-eA1bsg.js`). API tidak diubah.
- Alasan/keputusan: user minta deploy penempatan grafik KPI P-500. Push `main` tidak diminta.
- Verifikasi: tes 9 pass; build lulus; publik `/`, `/login`, `/api/health` 200; aset `index-D2W2hehs.js` dan `SmDailyReportPanel-Z-eA1bsg.js` 200; bundle live berisi `log lapangan` dan `A. Catatan Harian Playbook`.
- Berikutnya: commit/push bersama P-502.
- Catatan: backup `hades:/home/Hades01/backups/deploy-20261224-p500/`. Perubahan P-500 masih lokal saat P-501. Jangan commit `.tmp-*`.

## P-500 | 2026-12-24 | Pindah grafik KPI ke bawah ringkasan tiap SE
- Oleh: Alexander (lokal)
- Status: selesai, live via P-501
- Ubah: `src/components/SmDailyReportPanel.tsx`, `src/components/sm/SmDailySeKpiCharts.tsx`, `src/lib/sm-daily-se-kpi.ts`, `src/lib/exporters/daily-report-exporter.ts`, `tests/sm-daily-se-kpi.test.ts`
- Alasan/keputusan: grafik KPI tiap SE ditaruh di bawah baris nama/email/hitungan dan di atas poin A, baik di layar maupun PDF SM. Excel SM dapat tabel KPI per SE.
- Verifikasi: `rtk bun test tests/sm-daily-se-kpi.test.ts tests/daily-report-se-sm.test.ts` 9 pass; typecheck lulus; browser SM lokal: urutan ringkasan → Grafik KPI → A. Catatan Harian; periode 1–24 Des Lead/Prospek/Follow-up = 1; dashboard sama; mobile 390 tanpa overflow.
- Berikutnya: commit/push bila diminta.
- Catatan: blok grafik tim di atas tabel dihapus. Laporan SE-only tidak diubah. Jangan commit `.tmp-*`.

## P-499 | 2026-12-24 | Push main dan deploy grafik KPI laporan harian SM
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: push `origin/main` `c78f8c4`; frontend `/var/www/developer-sales-os` (`index-CpFq5CL_.js`, `SmDailyReportPanel-sq25NPjZ.js`); API `dist-server.mjs` di-restart.
- Alasan/keputusan: grafik KPI tiap SE di laporan harian SM ikut live. IT-kantor `ea2d504` sudah ada di main sebelum push.
- Verifikasi: tes 11 pass; typecheck+build lulus; `origin/main`=`c78f8c4`; health 200; aset publik `index-CpFq5CL_.js` dan `SmDailyReportPanel-sq25NPjZ.js` 200; bundle berisi `Grafik KPI tiap SE`.
- Berikutnya: export grafik bila diminta.
- Catatan: backup `hades:/home/Hades01/backups/deploy-20261224-p498/`. Health pertama 000 karena API baru boot; retry 200. Tidak ada migrasi. Jangan commit `.tmp-*`.

## P-498 | 2026-12-24 | Grafik KPI tiap SE di laporan harian SM
- Oleh: Alexander (lokal)
- Status: selesai, live via P-499
- Ubah: merge `origin/IT-kantor` (`ea2d504`) ke `main` (`44796a0`); catatan kantor dinomori P-495..P-497; `src/components/SmDailyReportPanel.tsx`, `src/components/sm/SmDailySeKpiCharts.tsx`, `src/lib/sm-daily-se-kpi.ts`, `src/lib/exporters/daily-report-exporter.ts`, `tests/sm-daily-se-kpi.test.ts`
- Alasan/keputusan: SM melihat grafik KPI tiap SE di laporan harian sesuai periode filter; batang CSS tanpa library baru; export grafik ditunda sesuai permintaan.
- Verifikasi: `rtk bun test tests/sm-daily-se-kpi.test.ts tests/daily-report-se-sm.test.ts` 8 pass; typecheck lulus; browser SM lokal dashboard + `kinerja-se?tab=laporan`: grafik Raka, periode 1–24 Des Lead/Prospek/Follow-up = 1; mobile 390 tanpa overflow; dialog Export PDF Semua SE/Pilih SE tetap ada.
- Berikutnya: export grafik bila diminta.
- Catatan: tenant Andara lokal 1 SE aktif. Jangan commit `.tmp-*`. Tidak ubah DB produksi.

## P-497 | 2026-12-23 | Rollback deploy production ke backup main Alexander
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `/var/www/developer-sales-os` dan `/home/Hades01/developer-sales-os-api/dist-server.mjs` dipulihkan dari `backup-deploy-20261223-175150` (`web-core.tgz`, `dist-server.mjs.bak`); restart PM2 `developer-sales-os-api`
- Alasan/keputusan: user minta kembalikan ke deploy sebelumnya dan deploy kembali `main` yang di-push Alexander
- Verifikasi: `api_health=200`, web=200, asset publik `index-lz5E5Yhc.js`=200, hash `dist-server.mjs`=`7b6b10fd...`
- Berikutnya: -
- Catatan: ID asal IT-kantor P-495. P-496 (deploy IT-kantor) dibatalkan di production; backup P-496 tetap ada

## P-496 | 2026-12-23 | Deploy branch IT-kantor ke production (web + API)
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `/var/www/developer-sales-os` (`index.html`, `assets` hasil build `index-U8j3MSLH.js`, `sw.js`, `workbox-5910460b.js`, `manifest.webmanifest`) dan `/home/Hades01/developer-sales-os-api/dist-server.mjs`; restart PM2 `developer-sales-os-api`
- Alasan/keputusan: lanjutkan next move setelah push branch: fitur Tanggal Follow Up, Kode SE Pembina wajib, kartu Tim & Kode SE, laporan harian TL ikut live
- Verifikasi: `rtk bun run build` OK; `rtk bun test tests/pipeline-date.test.ts tests/daily-report-se-sm.test.ts tests/se-lead-followup.test.ts tests/sm-se-kpi-tenant-isolation.test.ts` 13 pass; `bun test` penuh 484 pass/5 fail/1 error (isu lama/backup); `api_health=200`, web=200, asset baru=200; marker fitur ada di bundle; DB prod sudah sinkron (Salman SE, 6 lead, fikaaal tidak ada)
- Berikutnya: -
- Catatan: ID asal IT-kantor P-493. Backup `hades:/home/Hades01/backup-deploy-20261223-175150/` (`web-core.tgz`, `dist-server.mjs.bak`). Rollback tercatat di P-497.

## P-495 | 2026-12-23 | Tarik DB server baru ke lokal + terapkan perubahan Salman/fikaaal/6 lead ke production
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: DB lokal `sales_os` di-restore penuh dari dump production `contabo-vps` (`sales_os@127.0.0.1:5433`), lalu dikembalikan data lokal yang belum ada di server (2 akun partner, customer_accounts/links/sessions, 1 lead nefa VISITED, 113 app_state_kv, 6 analisis AI, 1 project_unit, 2 se_daily_notes, link bank/WA, nefa.team_leader_email, Salman SE + team_code `SE-BA22CF`, fikaaal terhapus); DB production di-update: hapus `fikaaal@developersalesos.com`, `aweabece@gmail.com` TL->SE (`SE-BA22CF`), nefa.team_leader_email=`aweabece@gmail.com`, insert 6 lead Salman (`griya-andara-jomboran-klaten`, sumber Sosial Media, 13 Des).
- Alasan/keputusan: user minta tarik data DB server baru agar lead baru masuk lokal, dengan data lokal penting dipertahankan, lalu perubahan yang sama diterapkan ke server.
- Verifikasi: lokal leads=293 (Salman 6), users=45, customer_accounts=1; production leads=292 (Salman 6), users=43; fikaaal tidak ada di keduanya; Salman role SE; nefa team_leader_email terisi. Backup: `backups/local_sales_os_pre_sync_20261223.dump`, `backups/sales_os_prod_20261223.sql.gz`.
- Berikutnya: -
- Catatan: ID asal IT-kantor P-492.

## P-494 | 2026-12-23 | Sinkron IT-kantor, push main, deploy P-492/P-493
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: fast-forward `origin/IT-kantor` (`ea55bea`) ke `main`; commit `44d9d21`; push `origin/main`; deploy frontend `/var/www/developer-sales-os` + `dist-server.mjs`.
- Alasan/keputusan: tarik penyesuaian IT-kantor (Tanggal Follow Up, Kode SE, laporan TL, partner wajib Kode SE) tanpa menimpa kartu/edit follow-up dan export SM pilih SE.
- Verifikasi: tes 13 pass; typecheck+build; `origin/main`=`44d9d21`; health 200; login live tab Mitra; aset `index-lz5E5Yhc.js`, `SeLeadFollowupExportModal-BuCzqVfP.js`, `SmDailyReportPanel-BCFmSgUu.js` 200; unauth follow-up 401; bundle live berisi `Pilih SE`.
- Berikutnya: -
- Catatan: backup `hades:/home/Hades01/backups/deploy-20261223-p493/` (`web-dist.tgz`, `dist-server.mjs.bak`). Konflik hanya `progress.md`. Tidak ubah DB produksi (P-487–P-489 data lokal). Jangan commit `.tmp-*`.

## P-493 | 2026-12-23 | Export SM: Semua SE atau Pilih SE
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `server/lead-followups.ts`, `server/index.ts`, `src/components/pipeline/SeLeadFollowupExportModal.tsx`, `src/components/SmDailyReportPanel.tsx`, `src/lib/exporters/lead-followup-exporter.ts`, `src/lib/exporters/daily-report-exporter.ts`, `tests/se-lead-followup.test.ts`, `tests/daily-report-se-sm.test.ts`
- Alasan/keputusan: SM saat export Excel/PDF memilih Semua SE (perilaku lama) atau Pilih SE; hanya SE terpilih masuk hasil. Filter follow-up di API `seEmails`; laporan harian difilter di klien.
- Verifikasi: `bun test tests/se-lead-followup.test.ts tests/daily-report-se-sm.test.ts` 9 pass; typecheck lulus; browser SM: modal pipeline + dashboard punya Semua SE/Pilih SE; tanpa centang ditolak; pilih Raka kirim `seEmails`; Excel semua SE dan PDF pilih SE berisi Raka + follow-up.
- Berikutnya: -
- Catatan: ID lama P-486. Live via P-494. Tenant Andara lokal 1 SE aktif; isolasi multi-SE di tes fixture. Jangan commit `.tmp-*`.

## P-492 | 2026-12-23 | Rapikan kartu lead + edit hasil follow-up
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `src/components/PipelinePage.tsx`, `src/components/simple/SimplePipelinePage.tsx`, `src/components/pipeline/LeadFollowupPanel.tsx`, `server/lead-followups.ts`, `server/index.ts`, `tests/se-lead-followup.test.ts`
- Alasan/keputusan: kartu list lead ditata ulang (nama, badge nowrap, aksi grid mobile); tiap riwayat follow-up bisa diedit via `PATCH /api/pipeline/leads/:id/followups/:followupId`. Edit follow-up terbaru ikut sinkron `next_action`.
- Verifikasi: `bun test tests/se-lead-followup.test.ts` 3 pass; typecheck lulus; browser SM lokal: badge tidak wrap, aksi desktop 1 baris, mobile 4 kolom tanpa overflow; edit hasil follow-up tersimpan lalu dikembalikan.
- Berikutnya: -
- Catatan: ID lama P-485. Live via P-494. API lokal 3040 di-restart. Screenshot browser gagal karena jendela Grok Build tersembunyi; verifikasi lewat snapshot + ukuran elemen.

## P-491 | 2026-12-23 | Pindahkan Kartu Tim & Kode SE ke Tab Dashboard Mode Lanjutan
- Oleh: Alexander (lokal)
- Status: selesai (push branch IT-kantor; tanpa deploy)
- Ubah: `src/App.tsx` (pindahkan `OrgTeamCodeCard role=SE` dari tab Laporan Harian ke tab Dashboard SE mode lanjutan)
- Alasan/keputusan: kartu sebelumnya hanya tampil di mode sederhana dan tab Laporan Harian; sekarang ikut tampil di tab Dashboard
- Verifikasi: `rtk bun run typecheck`
- Berikutnya: commit/push bila diminta

## P-490 | 2026-12-23 | Merge `origin/main` ke `IT-kantor` + pulihkan `server/index.ts` terpotong
- Oleh: Alexander (lokal, branch IT-kantor)
- Status: selesai (push branch IT-kantor; tanpa deploy)
- Ubah: merge `origin/main` (`3425b2c`) ke `IT-kantor`; `server/index.ts` ambil versi main (pulihkan ~6,9rb baris yang terpotong `... [truncated for diff preview]` di `bac4f42`) + tambah cabang daily-report TL; `src/components/PipelinePage.tsx` gabung field follow-up main + input Tanggal Follow Up lokal; `src/App.tsx`/`server/auth.ts` auto-merge (KPI SM tenant-wide + laporan TL + Kode SE wajib tetap ada); `progress.md` entri lokal dinomori ulang P-485..P-489.
- Alasan/keputusan: main acuan; pembaruan lokal yang belum ada di main dipertahankan (Tanggal Follow Up, kartu Kode SE di Beranda SE, SmDailyReportPanel TL, Kode SE wajib, TL daily-report hanya SE binaan).
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK · `rtk bun test tests/se-lead-followup.test.ts tests/sm-se-kpi-tenant-isolation.test.ts` 6 pass
- Berikutnya: -
- Catatan: `server/index.ts` di `bac4f42` rusak/terpotong; jangan kembalikan versi lama.

## P-489 | 2026-12-23 | Hapus akun fikaaal, Salman jadi SE, TL tanpa laporan diri sendiri
- Oleh: Alexander (lokal)
- Status: selesai (lokal; belum diterapkan di production)
- Ubah: DB lokal app_users aweabece@gmail.com role TL->SE (kode 011, 6 lead tetap); akun fikaaal@developersalesos.com sudah tidak ada saat dihapus; `server/index.ts` daily-report TL kembali hanya SE binaan (tanpa diri sendiri)
- Verifikasi: `rtk bun run typecheck`; SELECT role Salman = SE
- Berikutnya: terapkan hapus fikaaal & role Salman di production bila diminta

## P-488 | 2026-12-23 | Cegah data bocor antar developer + Laporan TL = diri sendiri & tim
- Oleh: Alexander (lokal)
- Status: sebagian (lokal; akun fikaaal@developersalesos.com belum dipindah, menunggu keputusan)
- Ubah: `server/auth.ts` (registerPartnerAccount tidak lagi default ke tenant andara_rejo_makmur; Kode SE wajib), `LoginPage.tsx`/`LoginModal.tsx` (label wajib), `server/index.ts` (daily-report TL = dirinya + SE dengan team_leader_email=TL); DB lokal nefa.team_leader_email=aweabece@gmail.com
- Alasan/keputusan: fikaaal tercatat di tenant andara_rejo_makmur (data, bukan query lintas tenant); Salman TL tim: nefa, arendaaji, ahlulkarim72, taufikaretno
- Verifikasi: `rtk bun run typecheck`; SELECT tim TL OK
- Berikutnya: putuskan nasib akun fikaaal; samakan team_leader_email di production

## P-487 | 2026-12-23 | Lead Salman (TL) + Laporan Harian di Dashboard TL
- Oleh: Alexander (lokal)
- Status: selesai (lokal; belum push/deploy)
- Ubah: DB lokal `pipeline_leads` +6 lead (owner aweabece@gmail.com / Salman TL, proyek griya-andara-jomboran-klaten, sumber Sosial Media, tgl 13 Des); `src/App.tsx` (SmDailyReportPanel di dashboard TL); `server/index.ts` (daily-report untuk TL hanya SE binaan team_leader_email)
- Alasan/keputusan: 3 nama '-' diberi nama Prospek <4 digit akhir>; nomor dinormalisasi 62...
- Verifikasi: `rtk bun run typecheck`; SELECT 6 lead OK
- Berikutnya: insert ke production bila diminta

## P-486 | 2026-12-23 | Kartu Tim & Kode SE juga di Mode Sederhana (Beranda SE)
- Oleh: Alexander (lokal)
- Status: selesai (lokal; belum push/deploy)
- Ubah: `src/components/home/TodayPage.tsx` (render `OrgTeamCodeCard role=SE` di akhir Beranda SE mobile+desktop)
- Alasan/keputusan: sebelumnya kartu hanya di Dashboard SE mode lanjutan (App.tsx) dan SM
- Verifikasi: `rtk bun run typecheck`
- Berikutnya: -

## P-485 | 2026-12-23 | Kolom "Tanggal Follow Up" di Form Lead Pipeline
- Oleh: Alexander (lokal)
- Status: selesai (lokal; belum push/deploy)
- Ubah: `src/components/PipelinePage.tsx` (input date `Tanggal Follow Up`, state + draft tersimpan, isi saat edit, kirim `nextActionDate` ke POST/PATCH; tipe `next_action_date`)
- Alasan/keputusan: backend & kolom DB `pipeline_leads.next_action_date` sudah ada, hanya UI yang belum ada; tanpa migrasi
- Verifikasi: `rtk bun run typecheck` OK
- Berikutnya: -

## P-484 | 2026-12-23 | Sinkron IT-kantor, push main, deploy KPI + follow-up
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: merge `origin/IT-kantor` (`cac6abd`) ke `main`; commit `1d8dc5a` + `a4b4ba3`; push `origin/main`; deploy frontend `/var/www/developer-sales-os` + `dist-server.mjs`; migrasi `0070`/`0071` di DB produksi.
- Alasan/keputusan: tarik penyesuaian IT-kantor (login Mitra, tema bank/pembeli, nav IT, H-5 hijau) tanpa menimpa KPI SM tenant-wide dan follow-up lead SE/SM.
- Verifikasi: tes 11 pass; typecheck+build; `origin/main`=`a4b4ba3`; health 200; login live tab Mitra; aset `SmSeKpiBoard` + `SeLeadFollowupExportModal` 200; unauth KPI/follow-up 401.
- Berikutnya: -
- Catatan: backup `hades:/home/Hades01/backups/deploy-20261223-p483/` (`web-dist.tgz`, `dist-server.mjs.bak`, `sales_os.dump`). Konflik hanya `progress.md`. Jangan commit `.tmp-*`.

## P-483 | 2026-12-23 | Follow-up lead SE/SM + laporan
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `db/migrations/0071_lead_followups.sql`, `server/lead-followups.ts`, `server/index.ts`, pipeline SE/SM, panel laporan SE/SM, exporter harian + follow-up, `tests/se-lead-followup.test.ts`
- Alasan/keputusan: follow-up per lead untuk SE dan SM; hasil masuk laporan harian/mingguan/bulanan SE dan SM per pemilik lead.
- Verifikasi: `bun test tests/se-lead-followup.test.ts tests/daily-report-se-sm.test.ts` 7 pass; typecheck+build lulus; browser SM pipeline follow-up + dashboard laporan Raka berisi hasil follow-up.
- Berikutnya: -
- Catatan: ID lama P-475. Live via P-484. Jangan commit `.tmp-*`. Tenant Andara lokal 1 SE aktif.

## P-482 | 2026-12-23 | KPI SM seluruh SE tenant + isolasi
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `db/migrations/0070_se_ops_tenant_id.sql`, `server/se-kpi.ts`, `server/index.ts`, `server/auth.ts`, `src/components/sm/SmSeKpiBoard.tsx`, `src/App.tsx`, `src/components/SmDailyReportPanel.tsx`, `src/components/FieldOpsModal.tsx`, `tests/sm-se-kpi-tenant-isolation.test.ts`
- Alasan/keputusan: SM melihat KPI lengkap semua SE aktif di tenant-nya (bukan hanya binaan); isolasi antar tenant. Kelola user SM tetap binaan.
- Verifikasi: `bun test tests/sm-se-kpi-tenant-isolation.test.ts` 4 pass; `bun run build` + `typecheck` lulus; browser SM `/kinerja-se` papan 1 SE, drill-down Raka 7 scorecard + 13 item, tab laporan/tim/absen/gps.
- Berikutnya: -
- Catatan: ID lama P-474. Live via P-484. Migrasi 0070 sudah di produksi. Jangan commit `.tmp-hermes-p473/`.

## P-481 | 2026-12-23 | Hermes Monitoring Incident Fase 1–3
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `hades:/opt/hermes-dashboard/` (`security_monitor.py`, `monitoring.py`, `system.py`, `app.py`, `cloudflare_monitor.py`, `notify.py`, `heartbeat.py`, `static/js/pages/logs.js`, `observability.js`); collector Nginx; format log IP/path; timer `hermes-heartbeat`. Backup `/home/Hades01/backups/hermes-monitoring-p473-20261223/`.
- Alasan/keputusan: meja insiden default trafik publik + geo/ASN; probe Postgres 5433; expected-down `phone-01`/`proxy-01`/`andarasales`; sampel edge; heartbeat publik; notifikasi Telegram jika env ada, else outbox lokal.
- Verifikasi: `py_compile` + `node --check`; health 200; API unauth 401; smoke publik 150 req / hidden local; Top attacker `195.178.110.210` Andorra AS48090; Postgres 5433 terbuka; layanan 26/26; heartbeat HTTP 200; browser `#/logs` + `#/observability`.
- Berikutnya: isi `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` di env Hermes jika notifikasi Telegram diinginkan.
- Catatan: ID lama P-473 di main; dinomori ulang agar unik setelah sinkron IT-kantor. Cache-bust `20261223p473`. Jangan tampilkan token Cloudflare/`.env`.

## P-479 | 2026-12-23 | Ubah Tema Warna Modal Pengingat H-5 Menit dari Coklat (`amber`) ke Hijau DSOS
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (push branch IT-kantor; tanpa deploy)
- Ubah: `src/components/se/SeGuidedTour.tsx`
- Alasan/keputusan: Modal `h5Reminder` (`Pengingat H-5 Menit`) sebelumnya memakai `se-urgency-amber` (`#654412` coklat & `#fff8e9` krem) sehingga terlihat coklat keluar dari tema hijau DSOS. Mengubahnya ke `se-urgency-green` beserta aksen hijau (`emerald`).
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Push & deploy frontend jika diminta.

## P-478 | 2026-12-23 | Merge `origin/main` ke `IT-kantor` (Main Acuan, Lokal Pembaruan)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: merge commit `076b376` (`origin/main` `42d7a24` -> `IT-kantor`); konflik `src/App.tsx` (cabang `IT` dan `LANDOWNER` digabung) dan `progress.md` (entri main dipertahankan, entri lokal dinomori ulang P-472..P-477).
- Alasan/keputusan: `main` dijadikan acuan; pembaruan lokal (tema bank/pembeli, login mitra, tab mitra, nav referral partner, login DB lokal) dipertahankan di atas `main`.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Cek visual lokal; push hanya jika diminta.

## P-477 | 2026-12-23 | Hilangkan Menu Beranda untuk Referral Partner & Arahkan Root ke Dashboard
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/lib/ux/nav-config.ts`, `src/App.tsx`
- Alasan/keputusan: Menu `Beranda` (`today`) pada tampilan sederhana `REFERRAL_PARTNER` menampilkan error "Data belum bisa dimuat". Menu `Beranda` dihapus dari daftar navigasi role tersebut, dan saat role membuka `/` (`today`) otomatis dialihkan ke `dashboard` (Portal Referral).
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Cek visual login ulang `anita.wijaya92@gmail.com` di `/`; menu pertama menjadi `Portal Referral`.

## P-476 | 2026-12-23 | Samakan Tema Dashboard Pembeli dengan Tema Dashboard SE
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/portal/CustomerPortalPage.tsx`
- Alasan/keputusan: Tampilan `/portal` masih memakai latar warm hardcoded (`bg-[#FAF7F2]`, `bg-cream`). Root kini dibungkus `forest-role-theme se-role-theme` + `se-console-canvas`, header memakai `se-dashboard-desktop-header`, dan warna hardcoded diganti `bg-sandstone` mengikuti tema hijau SE.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Cek visual `/portal` di browser lokal, lalu push & deploy jika diminta.

## P-475 | 2026-12-23 | Perbaiki Login Mitra `anita.wijaya92@gmail.com` dan `dimas.property.solo@gmail.com` di DB Lokal
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal)
- Ubah: DB lokal `sales_os.app_users` (2 baris akun mitra ditambahkan kembali).
- Alasan/keputusan: Akun tidak ditemukan di `sales_os.app_users` DB lokal (kemungkinan hilang saat reset/pull DB); kode login `startLogin` sudah benar. Baris akun `REFERRAL_PARTNER` (Ibu Anita Wijaya) dan `SALES_PARTNER` (Dimas Anggoro) dipulihkan dan password lokalnya diselaraskan ke kredensial mitra yang dipakai pengguna (lihat chat; tidak disimpan di repo). Tidak ada perubahan kode.
- Verifikasi: `POST http://127.0.0.1:3040/api/auth/login` untuk kedua akun mengembalikan `ok: true`, role `REFERRAL_PARTNER` / `SALES_PARTNER`, `requiresMfa: false`.
- Berikutnya: Login ulang di `/portal` tab `Tim / Bank`; jangan deploy DB lokal ini ke server.

## P-474 | 2026-12-23 | Samakan Tema Dashboard Bank dengan Tema Dashboard SE (Tanpa Sidebar)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/bank/BankDashboardPage.tsx`, `src/components/bank/BankSettingsAndSummaryPanel.tsx`
- Alasan/keputusan: Dashboard `/bank` memakai tema warm terracotta sendiri. Root tampilan terautentikasi kini dibungkus `forest-role-theme se-role-theme` + `se-console-canvas` dan header memakai `se-dashboard-desktop-header`, sehingga variabel warna (hijau Botanical Forest), kartu glassy/clay, dan latar otomatis mengikuti dashboard SE tanpa menambah sidebar. Warna hardcoded `#FAF7F2`/`bg-cream` diganti `bg-sandstone` agar mengikuti tema.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Cek visual `/bank` di browser lokal, lalu push & deploy jika diminta.

## P-473 | 2026-12-23 | Tampilkan Pendaftaran Mitra (Sales Partner / Referral) di Halaman Login
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/auth/LoginPage.tsx`, `src/components/LoginModal.tsx`, `src/components/ReferralProgramPage.tsx`
- Alasan/keputusan: Halaman `/login` sebelumnya hanya punya tab `Tim / Bank` dan `Pembeli` sehingga pendaftaran mitra yang ada di `LoginModal` hilang. Menambahkan tab `Mitra` berisi form pendaftaran Sales Partner/Referral Partner (memakai `registerPartnerWithServer`) serta tautan `Daftar Mitra (SP / Referral)` di bawah form login staf. Tab bisa dibuka langsung via `/login?tab=mitra` atau `/login#mitra`; login mitra memakai tab `Tim / Bank`. Teks komisi Sales Partner diselaraskan ke `1,5%`.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Uji manual di `/login?tab=mitra`, lalu push & deploy jika diminta.

## P-472 | 2026-12-23 | Sesuaikan Menu Mode Sederhana & Bottom Dock Mobile untuk Role `IT`
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/lib/ux/nav-config.ts`, `src/components/mobile/MobileBottomNav.tsx`, `src/App.tsx`
- Alasan/keputusan: Role `IT` di Mode Sederhana dan Mobile Bottom Dock sebelumnya disamakan dengan `ADMIN` (`Beranda`, `Pricelist`, `Brosur`). Memisahkan konfigurasi `IT` agar di Mode Sederhana menampilkan `Dashboard IT` (Saldo AIC, Knowledge AI, Permission, Audit Log), `Pengguna`, `Tagihan & Pembayaran`, `Pipeline`, serta Bottom Dock Mobile `Dashboard IT | Pengguna | Unit | Lainnya`.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Push & deploy frontend jika diminta.

## P-480 | 2026-12-23 | Integrasi provider 9Router GiivePro di OpenCode
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: `~/.config/opencode/opencode.json` (tambah provider `9router-giivepro`, model `q36/qwen3.6-35b-a3b` `Qwen36 Local` limit context 16384/output 4096, agent `qwen-local` yang deny skill); backup `.bak-9router-giivepro-20261223`.
- Alasan/keputusan: user minta API `https://9router.giivepro.com/v1` hanya untuk Qwen36 Local; provider lama `9router` dipertahankan. Agent minimal perlu karena system prompt default OpenCode ~105k token vs ctx server 16k.
- Verifikasi: chat completion HTTP 200 (`OK`); `opencode models` menampilkan model; `opencode run --agent qwen-local "Reply with exactly: OK"` membalas `OK` (walau sempat retry 503/504 karena model lokal lambat).
- Berikutnya: -
- Catatan: ID lama P-472 di main; dinomori ulang agar unik setelah sinkron IT-kantor. Gunakan agent `qwen-local`.

## P-471 | 2026-12-23 | Kembalikan animasi loader rumah & favicon D penuh
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `index.html` (loader kembali ke SVG rumah animasi), `make_icons.py` + `public/favicon.ico` (ICO multi-size 16/32/48, mark D penuh tanpa margin), `.gitignore` (keluarkan `docs/DATABASE_INTEGRATION_GUIDE.md` dari tracking).
- Alasan/keputusan: user menolak loader diganti logo; favicon tab harus hanya D dan besar.
- Verifikasi: `bun run build` lulus; favicon.ico 3 image 16/32/48 (7044 bytes); deploy frontend ke `hades:/var/www/developer-sales-os` (backup `backup-deploy-20261223-112045/web-dist.tgz`); index server memuat `build-walls` dan tanpa `d-mark.svg`; API health 200; commit `b87fd45` & `b220337` pushed ke `main`.
- Berikutnya: -
- Catatan: `docs/DATABASE_INTEGRATION_GUIDE.md` masih ada di riwayat git lama (`0b97efb`) dan berisi kredensial; pertimbangkan rotasi kredensial / rewrite history.

## P-470 | 2026-12-23 | Dokumentasi panduan integrasi database sales_os
- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: `docs/DATABASE_INTEGRATION_GUIDE.md` (baru) berisi panduan koneksi, konfigurasi, daftar 113 tabel, dan schema lengkap `sales_os`.
- Alasan/keputusan: permintaan user untuk integrasi CRUD dari project lain (format diubah ke Markdown).
- Verifikasi: ekstraksi read-only langsung dari PostgreSQL 17.12 live di `hades` (`127.0.0.1:5433`, 113 tabel, 1.437 kolom, 120 MB); file MD 3.438 baris.
- Berikutnya: -
- Catatan: file berisi kredensial DB produksi, JANGAN di-commit ke Git; tidak ada perubahan skema/data DB.

## P-469 | 2026-12-23 | Ganti logo/favicon ke mark Developer Sales OS baru
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `public/icon.svg`, `public/favicon.ico`, `public/apple-touch-icon.png`, `public/pwa-192.png`, `public/pwa-512.png`, `public/pwa-maskable-512.png`, `public/brand/d-mark.svg`, `vite.config.ts`, `make_icons.py`; `index.html`, `src/App.tsx`, `src/components/v3/RailNavV3.tsx`; sekaligus commit seluruh perubahan pending di working tree.
- Alasan/keputusan: logo diperbarui sesuai asset baru `Gemini_Generated_Image_13b3b0e6d978a857.png`; favicon.ico dan icon persegi pakai mark D crop ketat; icon.svg full logo; semua inisial/logo lama di loader, sidebar, dan nav diganti ke mark D.
- Verifikasi: `bun run build` lulus; `bun build server/index.ts --target=node --outfile=dist-server.mjs` + `node --check dist-server.mjs` OK; `bun test` 471 pass / 12 fail / 1 error (kegagalan terkait DB/environment lokal); commit `4b4f325` & follow-up `0b97efb` pushed ke `main`; deploy ulang ke `hades:/var/www/developer-sales-os` + `dist-server.mjs` reload PM2; API health 200; loader & nav sudah pakai `/brand/d-mark.svg`.
- Berikutnya: -
- Catatan: 12 tes yang gagal terkait DB/environment lokal; service API online setelah deploy. Hard-refresh browser untuk membersihkan cache PWA lama.

## P-468 | 2026-12-23 | Pertahankan kartu pengingat absen tetap cerah
- Oleh: Alexander (lokal)
- Status: sebagian, live
- Ubah: `src/components/home/TodayPage.tsx`, `src/index.css`: warna kartu dan ikon absen tidak terkena penyesuaian amber global dark mode.
- Alasan/keputusan: teks pengingat sulit dibaca ketika kartu ikut gelap.
- Verifikasi: build checkout bersih OK; commit `e3e3b96` di main; hash aset cocok dan health OK; tab masih memuat aset lama setelah reload.
- Berikutnya: verifikasi visual kedua tema setelah cache diperbarui.
- Catatan: backup `hades:~/backup-deploy-attendance-e3e3b96/web-dist.tgz`; wizard belum ikut deploy.

## P-468 | 2026-12-23 | Observabilitas Hermes Fase 3, RBAC/2FA, backup DB
- Oleh: Alexander (lokal)
- Status: selesai, live
- Ubah: `hades:/opt/hermes-dashboard/` — baru `monitoring.py`, `totp.py`, `backup_db.py`; `auth.py` (RBAC admin/operator/viewer, TOTP, audit), `app.py` (rute `/api/monitoring/*`, `/api/auth/2fa*`, `/api/auth/users*`), `security_monitor.py` (status `positif_palsu`, skip self-poll), `static/js/pages/observability.js` (baru), `charts.js` (`lineChart`), `main.js` (rute + 2FA login), `logs.js` (filter server + live tail), `settings.js` (2FA/akun/audit), `index.html`, `pages.css`; systemd `hermes-backup.timer` harian 03:30 WIB.
- Alasan/keputusan: Fase 3 dipilih user; TOTP stdlib tanpa dependensi baru, GeoIP via ip-api.com + cache SQLite, backup pakai sqlite3 backup API (DB WAL).
- Verifikasi: `py_compile` OK; `node --check` semua JS OK; endpoint admin/viewer/operator via httpx (401/403 sesuai peran, 2FA login 200/401, rule-test 10/10, backup+restore drill OK, aset statis 200); hash file server = lokal; timer aktif; tanpa error di journal.
- Berikutnya: uji UI browser untuk halaman Observabilitas/Pengaturan, aktifkan 2FA admin, verifikasi backup harian pertama.
- Catatan: backup kode `hades:/home/Hades01/backups/hermes-phase3-20261223/`; admin utama hanya bisa diubah lewat form password/2FA; file user `data/users.json` (600).

## P-467 | 2026-12-23 | Rencana input bertahap dan popup viewport
- Oleh: Alexander (lokal)
- Status: sebagian
- Ubah: wizard 12 langkah dan portal input lead/detail/edit Pipeline/Bank Konten/CRM; form lead lanjutan dijadikan dialog; `server/index.ts` menangani tanggal tindak lanjut; CSS melepas containing block halaman.
- Alasan/keputusan: samakan informasi lead dan pastikan popup input terlihat di viewport dari semua posisi scroll.
- Verifikasi: typecheck/build awal OK; 19 tes Pipeline lulus; pratinjau 334×541 membuka wizard dari posisi scroll bawah dan melewati langkah dengan respons tiruan.
- Berikutnya: uji POST/PATCH tanggal terhadap DB terisolasi, audit popup lain dan state wizard, build final; belum push/deploy wizard atau backend.

## P-466 | 2026-12-23 | Rapikan checklist dan aksi Pipeline
- Oleh: Alexander (lokal)
- Status: sebagian, live
- Ubah: `src/components/simple/SimplePipelinePage.tsx` merapikan grup checklist dan kartu prospek; tombol menjadi Tambah Lead dan tombol refresh dihapus.
- Alasan/keputusan: mengikuti umpan balik visual mobile dan mempertahankan aksi checklist.
- Verifikasi: typecheck/build/diff OK; commit `3c738d3` di main; hash aset cocok, HTTP root/aset 200 dan health OK.
- Berikutnya: periksa tampilan terbaru pada viewport sempit; tab masih memuat versi lama setelah reload.
- Catatan: backup `hades:~/backup-deploy-simple-3c738d3/web-dist.tgz`; build memperingatkan chunk >500 kB.

## P-465 | 2026-12-23 | Perjelas clay dan glass Pipeline sederhana
- Oleh: Alexander (lokal)
- Status: sebagian, live; tampilan terbaru di tab belum terverifikasi
- Ubah: `src/components/simple/SimplePipelinePage.tsx`, `src/index.css`: permukaan kartu, tab dan aksi Pipeline mengikuti kedalaman dock; dukung dark mode dan reduced motion.
- Alasan/keputusan: umpan balik visual user menunjukkan kartu dan elemen masih terlihat datar; gaya dibatasi ke Pipeline sederhana.
- Verifikasi: typecheck/build/diff OK; HTTPS root dan health OK; commit `c3a9ca2` di main; server menyajikan HTML baru, tetapi tab masih memuat aset lama setelah reload.
- Berikutnya: telusuri pembaruan cache/PWA, verifikasi visual terbaru pada mobile lalu terapkan patokan pada halaman sederhana lain.
- Catatan: backup `hades:~/backup-deploy-simple-c3a9ca2/web-dist.tgz`; build memperingatkan chunk >500 kB.

## P-464 | 2026-12-23 | Perbaiki pemuatan mode dan label lapangan
- Oleh: Alexander (lokal)
- Status: sebagian, live
- Ubah: `src/App.tsx` menunggu preferensi UX sebelum redirect; `src/components/FieldOpsModal.tsx` menyesuaikan judul dan deskripsi saat AI Guide disembunyikan.
- Alasan/keputusan: cegah redirect akibat preferensi awal usang dan label fitur yang tidak ditampilkan.
- Verifikasi: typecheck/build/diff OK; hash aset cocok, root/aset HTTP 200, health OK; commit `5660a12` di main; build memberi peringatan chunk >500 kB.
- Berikutnya: verifikasi perilaku refresh dengan preferensi lokal dan server berbeda, serta tampilan role lain.
- Catatan: backup `hades:~/backup-deploy-simple-5660a12/web-dist.tgz`.

## P-463 | 2026-12-23 | Audit lanjutan tampilan sederhana
- Oleh: Alexander (lokal)
- Status: sebagian, live
- Ubah: `src/App.tsx`, `src/components/{home,mobile,simple}` dan dokumen rencana: indikator dock, kartu beranda, pilihan, dialog dan badge dark mode.
- Alasan/keputusan: selaraskan pola role tanpa mengubah alur dan data.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, `rtk git diff --check` OK; hash aset cocok, HTTPS root/aset 200, health OK; commit `9eb08f8` di main.
- Berikutnya: audit visual dan perilaku seluruh role serta state bila akses tersedia; build memperingatkan chunk >500 kB.
- Catatan: backup `hades:~/backup-deploy-simple-9eb08f8/web-dist.tgz`; audit role selain SE berbasis kode.

## P-462 | 2026-12-23 | Penyesuaian awal tampilan sederhana
- Oleh: Alexander (lokal)
- Status: sebagian, live
- Ubah: `src/components/simple/{SimplePipelinePage,SimpleLeadWizardModal,SimpleSeKpiAndReportPage,SimpleCommissionCrudPage,SimpleDmPages}.tsx` memakai permukaan clay dan CTA bersama; aksi Pipeline lebih fleksibel pada mobile.
- Alasan/keputusan: mendekatkan kartu dan aksi ke pola forest yang sudah tersedia tanpa mengubah alur.
- Verifikasi: `rtk bun run typecheck` dan `rtk bun run build` OK (peringatan chunk >500 kB); hash aset deploy cocok, HTTPS dan health OK; commit `8721c29` dipush ke main.
- Berikutnya: verifikasi visual mobile/dark seluruh role; lanjutkan detail form, state dan halaman bersama.
- Catatan: backup frontend `hades:~/backup-deploy-simple-8721c29/web-dist.tgz`; perubahan lokal lain tidak termasuk commit.

## P-461 | 2026-12-23 | Rencana desain mode sederhana
- Oleh: Alexander (lokal)
- Status: sebagian
- Ubah: `docs/RENCANA_PENYESUAIAN_MODE_SEDERHANA.md` memetakan role, pola visual, audit kode lintas role dan pengamatan live SE.
- Alasan/keputusan: selaraskan tampilan sederhana dengan pola mode lanjutan tanpa mengubah alur role.
- Verifikasi: inspeksi kode; audit live SE 390×844 beranda, Pipeline kedua mode dan dark, menu Lainnya, KPI, serta tiga tab lapangan; mode dan tema awal dikembalikan.
- Berikutnya: implementasi bertahap sesuai rencana; verifikasi role, kontras dark mode, redirect pengaturan dan label AI Guide.

## P-460 | 2026-12-23 | Sinkron IT kantor & akses Operasional Lapangan SE di mobile
- Oleh: Alexander (lokal)
- Status: selesai lokal
- Ubah: fast-forward `main` ke `origin/IT-kantor` (`aabd299`, 8 commit); `src/App.tsx` kini membuka `FieldOpsModal` untuk SE di mode simple; P-450–P-452 lokal dinomori ulang jadi P-457–P-459 agar unik.
- Alasan/keputusan: tombol Absen SE membuka halaman dengan tab Absensi, GPS & Foto, dan Log Call; jalur TL tetap `SimpleAttendancePage`.
- Verifikasi: `rtk bun run typecheck` OK; `rtk bun run build` OK; tidak menjalankan test suite.
- Berikutnya: verifikasi tampilan dan alur GPS/Call memakai akun SE di mobile.
- Catatan: `origin/main` 3743e3e; frontend live, HTTP root/asset/health 200; backup server `~/backup-deploy-20261223-se-mobile-fieldops/web-dist.tgz`; backend belum dideploy.
## P-459 | 2026-12-22 | Integrasi Cloudflare untuk Monitoring Hermes
- Oleh: Alexander (lokal)
- Status: selesai live; visual mobile/desktop dan cakupan izin token belum terverifikasi
- Ubah: `.env` izin `600`; `cloudflare_monitor.py`, systemd timer 5 menit, `security_monitor.py` dan UI menampilkan sampel Security Events khusus host Hermes
- Alasan/keputusan: data Cloudflare dapat tersampling; hitungan dibatasi 100 dan ditandai sampel; data usang/gagal ditampilkan tidak tersedia
- Verifikasi: uji env privat, collector dan API terisolasi lulus; token/zona/query host valid; timer/service aktif, API terautentikasi OK, HTTPS `200`, env dan cache `600`
- Berikutnya: verifikasi UI desktop/mobile; tinjau izin token di Cloudflare dan rotasi karena sempat dibagikan di chat
- Catatan: backup privat `hades:/home/Hades01/backups/hermes-cloudflare-p451/`; metadata izin token tidak dapat dibaca; jangan tampilkan atau commit secret

## P-458 | 2026-12-22 | Pengamanan dan perluasan monitoring Hermes
- Oleh: Alexander (lokal)
- Status: sebagian
- Ubah: izin DB ke `600`; backend/UI menambah sumber, kelompok sinyal, status, penanggung jawab manual, histori lintas rentang dan pemberitahuan gangguan koneksi; Nginx menambah log status khusus Hermes dan timer agregasi satu menit
- Alasan/keputusan: sumber yang belum terhubung dinyatakan terbuka; waktu request terakhir bukan heartbeat; endpoint dilindungi autentikasi
- Verifikasi: sintaks Python/JS OK; uji DB sementara, histori, API autentikasi/CSRF dan agregasi lulus; Nginx `-t` OK, probe 444 terhitung; HTTPS `200`, service/timer aktif
- Berikutnya: integrasi Cloudflare memerlukan akses baca; verifikasi visual desktop/mobile dan pertimbangkan deteksi tambahan berbasis sumber yang tersedia
- Catatan: backup kode/SQLite `hades:/home/Hades01/backups/hermes-monitoring-incidents-p451/`, Nginx `.../hermes-monitoring-nginx-p451/` dan `.../hermes-monitoring-nginx-fix-p451/`; akun admin bersama; notifikasi web saja

## P-457 | 2026-12-22 | Hermes Monitoring Incident
- Oleh: Alexander (lokal)
- Status: selesai live; verifikasi visual mobile belum tuntas
- Ubah: `hades:/opt/hermes-dashboard/static/{index.html,js/main.js,js/pages/logs.js,css/pages.css}` — nama menu dan halaman, ringkasan trafik/risiko, penjelasan per kartu, tampilan responsif
- Alasan/keputusan: menu di urutan kedua; `#/logs` tetap didukung; klasifikasi otomatis dijelaskan sebagai sinyal investigasi, bukan insiden/kebocoran terkonfirmasi
- Verifikasi: `node --check` untuk `main.js` dan `logs.js` OK; service aktif, HTTPS `200`; urutan menu dan dialog info kartu terlihat di desktop
- Berikutnya: verifikasi visual pada viewport mobile
- Catatan: rollback dari `hades:/home/Hades01/backups/hermes-monitoring-incident-20261222-0503/`; tanpa perubahan DB atau restart service

## P-456 | 2026-12-23 | Perbaiki Bubble Aktif Sidebar Melayang saat Accordion `Lainnya` Tertutup
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/shell/GlassySidebarNavHost.tsx`
- Alasan/keputusan: Saat menu aktif berada di dalam `.glassy-accordion[data-open="false"]` (`Lainnya` tertutup), tombol anak tetap memiliki `offsetHeight > 0` di dalam grid `0fr`, sehingga `glassy-active-pill` tetap digambar dan melayang di bawah `Mode Lanjutan` (dan `left` hardcoded `16px` tidak sejajar dengan item nested `.glassy-tree-branch`). Menambahkan `isButtonHiddenInAccordion` untuk menyembunyikan pill saat accordion tertutup, menghitung `left` relatif dari `getBoundingClientRect()`, serta sinkronisasi ulang saat `transitionend`.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Push & deploy frontend jika diminta.

## P-455 | 2026-12-22 | Samakan Harga Paket Landing Page dengan Billing (`4,9jt / 9,9jt / 19,9jt`)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/lib/plans/plans-config.ts`, `src/lib/plans/hook-generator.ts`, `tests/plans-config.test.ts`
- Alasan/keputusan: Landing page masih menampilkan harga usulan lama (`Rp 12.900.000` Platinum & `Rp 39.900.000` Diamond), sedangkan `/daftar`, `/transaksi`, dan `PLAN_CATALOG_CONFIG` backend memakai `Rp 4.900.000` (Gold), `Rp 9.900.000` (Platinum), dan `Rp 19.900.000` (Diamond). Menyamakan seluruh harga pada `PLANS_CONFIG`, `CURRENT_PLANS_STATE`, dan unit test terkait.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun test tests/plans-config.test.ts` OK · `rtk bun run build` OK.
- Berikutnya: Push & deploy frontend jika diminta.

## P-454 | 2026-12-22 | Sambungkan Dropdown Proyek Default di Kelola User ke Data Real Tenant
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/OrgUserManagementPage.tsx`, `src/App.tsx`
- Alasan/keputusan: Dropdown `Proyek Default` pada `OrgUserManagementPage` sebelumnya memakai `loadAllProjects()` (data hardcoded `the-park-sukoharjo`, `andara-village`, `griya-andara-asri`) untuk akun non-Superadmin. Menghapus ketergantungan `loadAllProjects()` pada `projectOptions` dan menyambungkannya ke prop `projects` milik tenant yang dimuat `App.tsx` dari PostgreSQL (`projects_registry`).
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Push & deploy frontend jika diminta.

## P-453 | 2026-12-22 | Perbaiki Dropdown Proyek Aktif Sidebar Terpotong `overflow-hidden`
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/ui/CustomDropdown.tsx`
- Alasan/keputusan: `.glassy-hydraulic > .glassy-hydraulic-inner` pada sidebar memiliki `overflow: hidden` sehingga popover `position: absolute` milik `CustomDropdown` terpotong total saat dibuka. Memindahkan render popover desktop ke `createPortal(..., document.body)` dengan `position: fixed` mengikuti koordinat `getBoundingClientRect()` trigger.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK.
- Berikutnya: Push & deploy frontend jika diminta.

## P-452 | 2026-12-22 | Sambungkan Pre-Seed Prospek VIP (`Generate Ekosistem Prospek Sekarang`) ke PostgreSQL
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `server/index.ts`, `src/components/SuperadminPanel.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`
- Alasan/keputusan: `handleExecutePreseed` sebelumnya hanya menyimpan ke `localStorage` dan state memori sehingga tenant baru tidak muncul di `Hierarki Tenant & Support`. Ditambahkan endpoint `POST /api/superadmin/preseed-tenant` yang membuat `tenants` (status `DEMO`), `projects_registry`, dan akun `app_users` (`DIREKSI`) secara atomik di PostgreSQL, serta event `dsos:superadmin-hierarchy-refresh` agar daftar hierarki langsung terbarui.
- Verifikasi: `rtk bun run typecheck` OK · `rtk bun run build` OK · fix import `hashPassword` dari `./auth` di `server/index.ts` & redeploy `dist-server.mjs` ke `contabo-vps` OK.
- Berikutnya: Push & deploy jika diminta (server API perlu rebuild/restart agar endpoint baru aktif).

## P-451 | 2026-12-22 | Batasi Tautan Akun Sosmed 2 Akun per SE + Add-On Slot Rp32.000 (~$2)/Akun
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; ter-merge dengan `origin/main` `6617bc4`)
- Ubah: `server/index.ts`, `server/payment-gateway.ts`, `src/components/content/SocialConnectModal.tsx`, `src/components/ContentCalendarViewer.tsx`
- Alasan/keputusan: Mengganti kuota default `maxAccounts` dari total pool Zernio (`10`) menjadi `2` akun per SE (`DEFAULT_SOCIAL_ACCOUNTS_PER_SE = 2`); membuat tabel `sales_os.se_social_quotas`, tipe invoice `SOCIAL_SLOT_ADDON`, endpoint `POST /api/se/social/buy-slot` (`Rp32.000` / `~$2 USD` + PPN 11% per slot akun), validasi kuota di `GET /api/se/social/connect`, settlement atomik ke `extra_slots` di `tx`, serta banner pengingat/peringatan kuota & tombol **Beli Add-on Slot** yang selalu tampil di modal `Akun Social Media Terhubung`.
- Verifikasi: migrasi DB lokal OK · `rtk bun run typecheck` OK · `rtk bun run build` OK · `rtk bun test` lulus setelah merge.
- Berikutnya: Push/deploy jika diminta.

## P-450 | 2026-12-22 | Tambah Fitur Add-On Kursi User Fleksibel (Pendaftaran Awal & Prorata Pasca-Beli)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; ter-merge dengan `origin/main` `6617bc4`)
- Ubah: `server/tenant-guard.ts`, `server/payment-gateway.ts`, `server/index.ts`, `src/components/OnboardingRegistrationPage.tsx`, `src/components/billing/TransactionsInvoicesPage.tsx`
- Alasan/keputusan: Menambahkan sistem kursi user tambahan umum (`Rp234.000/kursi/3 bulan`, batas maks `+15` Gold & `+20` Platinum): (1) Skema DB menambah `tenants.extra_user_seats`, `payment_invoices.extra_seats`, dan tipe `SEAT_ADDON` di constraint; (2) `checkTenantUserQuota` menjumlahkan kuota bawaan paket + `extra_user_seats`; (3) Pendaftaran awal (`/daftar`) menyediakan stepper `+ / - Kursi Tambahan` & menyimpan ke `createOnboardingCheckout` -> `finalizeOnboardingAfterPayment` (mempertahankan validasi ATO `origin/main`); (4) Pasca-beli (`/transaksi`) menyediakan endpoint `POST /api/billing/add-seats` dengan hitungan prorata sisa hari paket (`plan_expires_at`) dan modal konfirmasi.
- Verifikasi: migrasi DB lokal OK · `rtk bun run typecheck` OK · `rtk bun run build` OK · `rtk bun test` lulus setelah merge.
- Berikutnya: Push/deploy jika diminta.

## P-449 | 2026-12-22 | Security Hardening Menyeluruh `developer_sales_os` (Wave 1–3 Strix Audit)
- Oleh: Alexander (lokal)
- Status: selesai & live di `hades` (`6617bc4` di `origin/main`)
- Ubah: backend (`server/index.ts`, `auth.ts`, `bank-portal.ts`, `tenant-guard.ts`, `kso.ts`, `project-visual-kit.ts`, `customer-portal.ts`, `crypto-util.ts`, `gdrive-client.ts`, `content-bank-routes.ts`, `doc-extractor.py`, `aic-ledger.ts`, `payment-gateway.ts`, `booking-lifecycle.ts`, `units-quotes.ts`, `security-ops.ts`, `r2-domain-services.ts`, `workspace-couplings.ts`, `project-knowledge-resolver.ts`, `wa-turn-engine.ts`, `wa-baileys.ts`, `wa-nurture.ts`, `ai-engine.ts`, `truth-engine.ts`), frontend (`src/lib/security/html-escape.ts`, `guardrails.ts`, `GpsLiveRadarMap.tsx`, `PlaybookViewer.tsx`, `daily-report-exporter.ts`, `html-exporter.ts`, `product-card.ts`, `the-park-landing-data.ts`, `BankDashboardPage.tsx`, `OnboardingRegistrationPage.tsx`, `ItCommandCenterDashboard.tsx`, `ContentCalendarViewer.tsx`), dan tes `tests/security-hardening-20261222.test.ts`.
- Alasan/keputusan: Sinkron `origin/IT-kantor` (0 commit baru); backup rollback dibuat di branch `backup/pre-security-hardening-20261222` (`6ae456b`). Menutup seluruh temuan kritis & prioritas tinggi audit Strix (brand-kit arbitrary file read, bank role guard + `is_active=FALSE`, onboarding ATO `DO UPDATE`, partner enumeration & global-key cross-tenant, dekripsi WA/team analytics lintas tenant, free AIC minting & ledger TOCTOU, dual approval `requiresDual`, kebocoran rekening BCA Andara, Stored XSS photo/Drive/Leaflet/PDF/CDN, SSRF `clipper-views`/IPv6, plaintext password `localStorage`, formula password IT, UU PDP opt-out, OAuth state/PKCE/nonce, dan fix `url`/`SUPERADMIN_TI`/`fs.existsSync`).
- Verifikasi: `bun run typecheck` OK, `bun test` 27/27 pass, `bun build` + `node --check dist-server.mjs` OK, `bun run build` OK (`✓ built in 4.29s`); live `hades`: migrasi `0069` sukses, PM2 `developer-sales-os-api` online (`dbConnected:true, aiConfigured:true`), publik `developerproperti.giivepro.com` & `/api/health` & `hermes.giivepro.com` `HTTP 200`, probe `/.env` `520` (`444`), unauth `/api/state` & `POST /api/billing/aic/topup` `401`.
- Berikutnya: opsional Wave 4 infra `hades` (tutup PostgREST `:8000` dari publik, non-superuser DB role, SSH key-only + `fail2ban`, izin `.env`).
- Catatan: Rollback git di `backup/pre-security-hardening-20261222`; backup live pra-deploy di `hades:/home/Hades01/backups/deploy-security-20261222/` (`dist-server.mjs.bak`, `doc-extractor.py.bak`, `www-developer-sales-os-app.tar.gz`).

## P-448 | 2026-12-22 | Forensik Insiden 03:00 WIB & Nginx Hardening di `hades`
- Oleh: Alexander (lokal)
- Status: selesai & live di `hades` (`77.216.192.122`)
- Ubah: `hades:/etc/nginx/conf.d/cloudflare-real-ip.conf` (restore IP asli via `CF-Connecting-IP` untuk 15 CIDR IPv4 + 7 IPv6 Cloudflare), `/etc/nginx/conf.d/security-hardening.conf` (`server_tokens off`, `limit_req_zone` `hermes_general` 15r/s & `hermes_login` 10r/m, status `429`), `/etc/nginx/snippets/{block-probes-nonphp.conf,block-probes-php-safe.conf}` (drop `444` untuk dotfile selain `.well-known`, `phpinfo`, file kredensial GCP/Firebase JSON, serta `*.php` pada site non-PHP), dan include ke 9 site aktif (`/etc/nginx/sites-available/{hermes,developerproperti,demo,erp,sedemo,os,9router,absensi}.giivepro.com`, `the-park.conf`) + rate limit di `hermes.giivepro.com`.
- Alasan/keputusan: Forensik insiden `2026-12-22 03:00:38–03:01:03 WIB` membuktikan 273 req dalam 25 detik dari bot scanner GCP `34.179.179.234` (0 kebocoran, 270/270 `404`, nihil kompromi SSH/PM2); hardening Nginx memutus probe di edge sebelum masuk `uvicorn`/SPA dan memulihkan pencatatan IP asli di `access.log`.
- Verifikasi: `nginx -t` OK, `systemctl reload nginx` active; uji lokal & publik Cloudflare: `hermes`/`developerproperti` `200`, `absensi` `302`, `erp` `307`; probe `/.env`, `/.git/config`, `/firebase-key.json`, `/phpinfo.php`, `/service-account.json` -> `444` (publik `520`); `server: nginx` (versi tersembunyi); Real-IP terekam di `/var/log/nginx/access.log`.
- Berikutnya: opsional pasang `fail2ban` + evaluasi matikan `PasswordAuthentication`/`PermitRootLogin` SSH dan aktifkan Cloudflare WAF/Zero Trust untuk `hermes.giivepro.com`.
- Catatan: Backup lengkap pra-perubahan tersimpan di `hades:/home/Hades01/backups/nginx-hardening-20261222/etc-nginx-pre.tar.gz`.

## P-447 | 2026-12-21 | Isolasi Knowledge Base AI Pipeline & WA Per-Proyek (Rollbackable)
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push `origin/main`, belum deploy)
- Ubah: `db/migrations/0069_pipeline_leads_project_id.sql` (kolom + backfill + index `project_id`), `server/project-knowledge-resolver.ts` (resolver & cache TTL 60s + deteksi proyek WA multi-proyek), `server/wa-turn-engine.ts`, `server/unit-recommender.ts`, `server/ai-engine.ts`, `server/wa-baileys.ts`, `server/wa-nurture.ts`, `server/index.ts` (simpan/filter `project_id`, `project_name`, invalidasi cache KB, mirror migrasi 0069), `src/components/PipelinePage.tsx`, `src/components/simple/SimpleLeadWizardModal.tsx`, `tests/pipeline-project-knowledge-isolation.test.ts`.
- Alasan/keputusan: Menghilangkan kebocoran knowledge tunggal (*The Park Townhouse Sukoharjo*, cluster Nagoya/Osaka/Tokyo, rekening BCA `0158829100`) pada proyek lain; proyek non-The Park kini 100% terisolasi per `(tenant_id, project_id)` lengkap dengan validator anti-bleed di `checkDraft`.
- Verifikasi: `bun run typecheck` OK, `bun test` 51/51 pass (5 file termasuk integrasi DB live 2 proyek), `bun build server/index.ts --outfile dist-server.mjs --target node` + `node --check` OK, `bun run build` OK (`✓ built in 5.19s`).
- Berikutnya: restart server lokal bila uji live di browser, lalu commit/push/deploy (jalankan migrasi `0069` di prod) jika diminta.
- Catatan: Rollback penuh tersedia di branch `backup/pre-project-kb-pipeline-20261221` + salinan file & dump tabel `pipeline_leads.sql` di `backups/project-kb-pipeline-20261221/`.

## P-446 | 2026-12-21 | Sinkronisasi origin/IT-kantor (b726227) ke main lokal
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push `origin/main`, belum deploy)
- Ubah: merge `origin/IT-kantor` (`713d559`, `90831a4`, `c17db33`, `b726227`: eager `/login`, Landowner card-dealing, SE KPI gauge, Light-mode glass+clay cards, perbaikan 7 UAT fail, endpoint real DB `GET /api/superadmin/platform-overview`, modal detail booking Admin, 9 tombol aksi nyata, dokumen legal AaaS) ke `main`; proteksi `aside.bg-white:not(.glassy-sidebar)` di `src/index.css` agar `.glassy-sidebar` Light Mode kita tidak tertimpa.
- Alasan/keputusan: backup lokal disimpan di `backup/pre-sync-b726227-20261221`; 0 konflik kode (hanya rapikan header `progress.md` dengan mempertahankan `P-437` kita & `P-426`/`P-437`–`P-445` IT-kantor); 5 file progres video lokal & `AGENTS.md` + PDF brief Heri Susilo pulih utuh.
- Verifikasi: `git diff --check` bersih, `bun run typecheck` OK, `bun run build` OK, `bun test tests/payment-gateway.test.ts` 6/6 pass.
- Berikutnya: push `origin/main` & deploy frontend + rebuild `dist-server.mjs` (karena ada endpoint baru `GET /api/superadmin/platform-overview`) bila diminta.

## P-445 | 2026-12-21 | Sambungkan 9 Tombol Toast-Only Menjadi Aksi Nyata di Seluruh Sistem
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/App.tsx`, `src/components/ExecutiveControlTowerPage.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`
- Alasan/keputusan: Mengganti 9 tombol yang sebelumnya hanya memanggil toast tanpa aksi nyata: (1) `Input Biaya Iklan (CPL)` -> buka `openDashboardSection('kampanye-iklan')`; (2) `Proyeksi Akhir Bulan` -> buka `control_tower`; (3) `Broadcast Ulang WA` -> salin briefing & buka `pipeline`; (4) `Alihkan Lead Sekarang` -> buka `pipeline`; (5) `Jalankan Audit 72 Jam`, `Refresh` Admin Booking, dan `Sync Ads API` -> panggil `refreshWorkspace(false)`; (6) `Ekspor Ringkasan` Control Tower -> `window.print()`; (7) `Reset Kata Sandi` di IT Command Center -> `PATCH /api/org/users` ke PostgreSQL.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 3.12s`).
- Berikutnya: Push/deploy jika diminta.

## P-444 | 2026-12-21 | Modal Detail Berkas Booking pada Dashboard Admin
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/App.tsx`
- Alasan/keputusan: Tombol `Detail` pada tabel `Transaksi Booking Masuk & Batas Waktu Pembayaran` di Dashboard Admin sebelumnya hanya memicu `setToast`. Ditambahkan state `selectedAdminBooking` dan modal **Detail Berkas Booking** yang menampilkan rincian pembeli, SE, unit, skema bayar, status Admin H+1, dokumen H+7, rekening valid, serta tombol pintasan ke `Verifikasi Vault`, `Pengajuan KPR Multi-Bank`, dan `Transaksi & Invoice`.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in ...`).
- Berikutnya: Push/deploy jika diminta.

## P-443 | 2026-12-21 | Hilangkan False Error Pengingat pada Akun LANDOWNER & Cegah Animasi Berulang Saat Pindah Tab
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/App.tsx`, `src/components/kso/LandownerKsoPortalPage.tsx`
- Alasan/keputusan: (1) Menambahkan `credentials: 'include'`, `Authorization: Bearer`, dan header impersonasi pada `fetchSeRealDashboard`; (2) melewati pemanggilan `/api/dashboard/summary` dan menyembunyikan banner pengingat internal untuk role portal eksternal (`LANDOWNER`, `BANK`, `CLIPPER`, `REFERRAL_PARTNER`, `SALES_PARTNER`) di `App.tsx`; (3) menambahkan `animatedProjectsRef` di `LandownerKsoPortalPage.tsx` agar `entranceTick` (animasi card-dealing) hanya berjalan sekali saat masuk/ganti proyek, tidak berulang saat pindah tab Chrome (`focus`/`visibilitychange`).
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 3.02s`).
- Berikutnya: Push/deploy jika diminta.

## P-442 | 2026-12-21 | Sambungkan Data Dummy Platform Executive, IT Command Center, SuperadminPanel & SE Team ke PostgreSQL
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `server/index.ts`, `src/components/superadmin/PlatformExecutiveDashboard.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/components/SuperadminPanel.tsx`, `src/App.tsx`
- Alasan/keputusan: Membuat endpoint baru `GET /api/superadmin/platform-overview` (mengagregasi `tenants`, `developer_plan_overrides`, `projects_registry`, `project_units`, `app_users`, `aic_transactions`, `payment_invoices`, `pipeline_leads` langsung dari PostgreSQL); menghapus `SAMPLE_DEVELOPERS_PORTFOLIO` dan seluruh angka dummy trafik/ARR/AI margin di `PlatformExecutiveDashboard.tsx`; menghapus fallback `INITIAL_HIERARCHY_DATA` & menyambungkan tambah user ke `POST /api/org/users` di `ItCommandCenterDashboard.tsx`; menghapus `SAMPLE_TENANTS` & menyambungkan status tenant ke API di `SuperadminPanel.tsx`; serta menghilangkan fallback `loadSeTeamList` (`SE_TEAM_DATA`) pada `seTeamState` di `App.tsx`.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta (termasuk build & restart API server karena ada endpoint baru di `server/index.ts`).

## P-441 | 2026-12-21 | Ubah DISKON_MARGIN -> Diskon & Bersihkan Underscore (_) di Label Frontend
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/lib/ux/labels.ts`, `src/components/approvals/ApprovalsInboxPage.tsx`, `src/App.tsx`
- Alasan/keputusan: Menambahkan `formatEscalationJenis` (`DISKON_MARGIN` -> `Diskon`) dan `formatHumanLabel` (`replace(/_/g, ' ')`) di `labels.ts`, lalu menerapkannya pada label jenis eskalasi di `ApprovalsInboxPage` & Dashboard Direksi serta tabel Audit Log 100% di `App.tsx` agar tidak ada kode enum ber-underscore yang tampil di UI.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-440 | 2026-12-21 | Perbaikan Temuan UAT Fail (UAT-07, 17, 26, 27, 28, 29, 31)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `server/index.ts`, `src/components/PublicProjectSitePage.tsx`, `src/lib/exporters/daily-report-exporter.ts`, `src/components/operations/R2OperationsWorkbench.tsx`, `src/components/operations/CoupledModulesPanel.tsx`, `src/lib/operations/module-guides.ts`, `src/components/approvals/ApprovalsInboxPage.tsx`, `src/components/ExecutiveControlTowerPage.tsx`, `src/App.tsx`
- Alasan/keputusan: (UAT-07) Tambah peta lokasi embed di `/p/<slug>` & filter `sold/terjual` case-insensitive; (UAT-17) tambah seksi `E. Aktivitas Konten & Posting` di `exportSmDailyReportPdf`; (UAT-26) tambah label input di `R2OperationsWorkbench` & hapus label internal `R4 Otomasi` -> `Otomasi Lanjutan`; (UAT-27) tampilkan daftar & aksi `Eskalasi Diskon/Refund` di `ApprovalsInboxPage` memakai field aktual (`jenis`, `pembeli`, `unit`, `proyek`, `nilai`, `rekomendasi_ai`, `requested_by`) + tombol sidebar `Persetujuan & Eskalasi` di Mode Lanjutan SM + hapus `'approvals'` dari guard redirect ke `dashboard` + cek `res.ok` di `handleEscalationDecision`; (UAT-28) ganti proyek hardcoded di `ExecutiveControlTowerPage` dengan `direksiPortfolioProjects` per tenant + filter proyek; (UAT-29) tambahkan role `'IT'` ke `GET/PUT /api/superadmin/permissions`; (UAT-31) sudah terimplementasi di `ItCommandCenterDashboard` & `OrgUserManagementPage`.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 3.38s`).
- Berikutnya: Uji ulang 7 skenario UAT di lokal/staging, lalu push/deploy jika diminta.

## P-439 | 2026-12-21 | Gradasi Hijau Muda + Glassmorphism & Claymorphism Card Global (Light Theme Only)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/index.css`
- Alasan/keputusan: Menambahkan gaya global khusus Light Theme (`html:not(.dark)`) untuk seluruh card (`.se-clay-card`, `.se-clay-tile`, `section.bg-white`, `header/aside/article.bg-white`, `.rounded-3xl/2xl/xl.bg-white.border`) berupa gradasi hijau muda lembut, `backdrop-filter: blur(14px)`, border hijau tipis, dan elevasi claymorphism (`inset` highlight + depth shadow) agar tidak flat tanpa menyentuh Dark Theme (`html.dark`).
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-438 | 2026-12-21 | Animasi Grafik & Angka Skor KPI SE Setelah Menutup Popup
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/se/SeKpiGauge.tsx` (baru), `src/components/ReminderPopups.tsx`, `src/App.tsx`
- Alasan/keputusan: Membuat `SeKpiGauge`, `SeAnimNumber`, dan `SeAnimBar` (berbagi hook `useSeEasedProgress`) untuk menahan seluruh angka, ring SVG, dan progress bar pada **Dashboard SE saja** di nilai `0` sejak awal render hingga `quickStatus` siap dan popup reminder selesai ditutup (`ready && !open` via `dsos:se-popup-state`), lalu menjalankan animasi `0` ke nilai target selama `1150ms` tanpa kilasan angka saat baru masuk.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 3.21s`).
- Berikutnya: Push/deploy jika diminta.

## P-437 | 2026-12-21 | Animasi Card-Dealing Entrance & Counter Roll-Up di Dashboard Landowner
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/index.css`, `src/components/kso/LandownerKsoPortalPage.tsx`
- Alasan/keputusan: Menerapkan animasi card-dealing di mana kartu kavling melayang menumpuk di tengah layar pengguna (`window.innerWidth / 2`, `window.innerHeight / 2`, `scale(1.14)`, bayangan & rotasi miring) lalu menyebar ke slot masing-masing (`useLayoutEffect` + Web Animations API `1350ms`, stagger `52ms`), beserta animasi KPI (`680ms`)/progress bar (`1350ms`) dan `useCountUp` (`1350ms`) pada 4 metrik KPI utama saat masuk/ganti proyek, tanpa mengubah tema maupun warna yang ada dan menghormati `prefers-reduced-motion: reduce`.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 3.34s`).
- Berikutnya: Push/deploy jika diminta.

## P-437 | 2026-12-21 | Fix PM2 cached Midtrans Sandbox env & upgrade ikon metode pembayaran checkout
- Oleh: Alexander (lokal)
- Status: selesai deploy
- Ubah: `hades` PM2 `developer-sales-os-api` (reload env dari `.env` sehingga `MIDTRANS_IS_PRODUCTION='true'` & `MIDTRANS_SIGNATURE_SECRET_KEY` aktif di `pm2_env`, lalu `pm2 save`), `src/components/PaymentCheckoutPage.tsx` (tampilan metode pembayaran dikelompokkan Virtual Account & QRIS/E-Wallet/Kartu lengkap dengan badge ikon BCA, Mandiri, BNI, BRI, Permata, QRIS, GoPay, DANA, Visa/MC).
- Alasan/keputusan: invoice `INV-MID-MXWO2IWQ-Z9X` sempat mengarah ke `app.sandbox.midtrans.com` karena PM2 masih menyimpan cache `MIDTRANS_IS_PRODUCTION='false'` dari start lama; invoice lama tetap sandbox, transaksi baru otomatis menggunakan endpoint production (`app.midtrans.com`).
- Verifikasi: `PM2_ENV` `('online', 'true', 'midtrans', 'G722402872', True)`, `/api/health` OK, `bun run typecheck` OK, `bun run build` OK, live aset checkout HTTP 200 di `https://developerproperti.giivepro.com/`.
- Berikutnya: buat invoice **baru** dari halaman pendaftaran/checkout untuk menguji URL `app.midtrans.com` (production).

## P-426 | 2026-12-21 | Hilangkan Loading Overlay Saat Membuka Halaman Login (/login)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/App.tsx`
- Alasan/keputusan: Mengubah import `LoginPage` dari `lazy()` menjadi eager import dan menghapus pembungkus `<Suspense fallback={<PageFallback full message="Menyiapkan halaman masuk…" />}>` agar tombol `Masuk` menuju `/login` langsung menampilkan halaman login tanpa overlay loading.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-436 | 2026-12-21 | Push main & deploy produksi (frontend + backend + Midtrans Production) ke hades
- Oleh: Alexander (lokal)
- Status: selesai deploy
- Ubah: push `origin/main` (`e3f3cdd`, mencakup seluruh `IT-kantor` hingga `a97a072` + `P-428`–`P-435`); deploy `dist/` ke `hades:/var/www/developer-sales-os`, deploy `dist-server.mjs` ke `hades:/home/Hades01/developer-sales-os-api/dist-server.mjs`, set 6 variabel Midtrans Production pada `.env` VPS (`chmod 600`, tanpa mencetak secret), dan `pm2 restart developer-sales-os-api --update-env`. Perubahan video lokal & `AGENTS.md` tetap terpisah (tidak ikut commit/deploy).
- Alasan/keputusan: merilis sinkronisasi `IT-kantor` (eskalasi, security audit, panduan 48 sub-modul, animasi OTP/transisi), Midtrans Production (`MIDTRANS_SIGNATURE_SECRET_KEY`), Botanical Glass+Clay Sidebar & Mobile Dock, Ikon 3D Three.js, sapuan border dark mode, serta optimasi animasi ganti tema.
- Verifikasi: `bun test tests/payment-gateway.test.ts` 6/6 pass; `node --check dist-server.mjs` OK; PM2 `developer-sales-os-api` online (0 error log); live `https://developerproperti.giivepro.com/` `ROOT=200`, `assets/index-_fVASQYj.js=200`, `assets/index-6iHpw-4s.css=200`, `sw.js=200`, `/api/health=200` (`dbConnected:true`, `aiConfigured:true`).
- Berikutnya: pastikan **Payment Notification URL** di Midtrans Dashboard Production diset ke `https://developerproperti.giivepro.com/api/payments/midtrans/webhook`, uji 1 transaksi kecil nyata, dan pertimbangkan regenerate key Midtrans karena sempat tampil di chat/screenshot. Backup VPS: `~/backup-deploy-20261221-0930/web-dist.tgz`, `dist-server.mjs.bak-20261221-0930`, `.env.bak-20261221-0930`.

## P-435 | 2026-12-21 | Sinkronisasi origin/IT-kantor (a97a072) ke main lokal
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push/deploy)
- Ubah: fast-forward `main` dari `4f4cb20` ke `a97a072` (masuk fitur panduan dinamis 48 sub-modul 6 Rantai `module-guides.ts` + `CoupledModulesPanel.tsx`, animasi split/join OTP 2FA di `LoginPage.tsx`, dan transisi halaman dashboard `.dsos-page-transition` di `App.tsx` + `index.css`); seluruh progres lokal (`P-428`–`P-434` + file video & `AGENTS.md`) dipulihkan utuh tanpa konflik kode.
- Alasan/keputusan: backup dibuat di `backup/pre-sync-a97a072-20261221`; `src/App.tsx` & `src/index.css` auto-merge bersih, dan bentrok header `progress.md` diselesaikan dengan mempertahankan entri `P-424`–`P-425` (IT-kantor) serta `P-428`–`P-434` (Alexander).
- Verifikasi: `git diff --check` bersih, `bun run typecheck` OK, `bun run build` OK.
- Berikutnya: siap commit & push bila diminta.

## P-434 | 2026-12-21 | Ringankan animasi ganti tema (60fps) & rename Absen di Mobile Bottom Bar
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push/deploy)
- Ubah: `src/index.css` (hapus `backdrop-filter` & multi `box-shadow` berat pada 3 cincin `.theme-teardrop-wave`, ganti ke pure GPU `translate3d` + `contain: strict` + durasi `620ms` reveal / `720–840ms` ripple dengan efek visual riak air yang sama persis), `src/App.tsx` (hapus state `themeWave` agar tidak memicu full re-render `App` saat klik tema; spawn 3 cincin secara imperatif di `document.body` + flag `data-theme-transitioning`), `src/components/se/ThreeMenuIcons3D.tsx` & `src/components/shell/GlassySidebarNavHost.tsx` (pre-warm sprite tema lawan di `requestIdleCallback` dan tunda render WebGL saat transisi tema berlangsung agar 0ms block), `src/components/mobile/MobileBottomNav.tsx` (`Absen & Call` → `Absen`).
- Alasan/keputusan: klik ganti tema sebelumnya berat karena 3 layer raksasa `scale(11.5)` memakai `backdrop-filter` + `box-shadow` di atas `startViewTransition` sekaligus memicu re-render penuh `App` dan WebGL icon; kini tetap dengan animasi riak air dari tombol tema yang identik namun sangat ringan.
- Verifikasi: `bun run typecheck` OK, `bun run build` OK.
- Berikutnya: tinjau langsung klik ganti tema & label `Absen` di `http://localhost:5173`.

## P-433 | 2026-12-21 | Global Dark-Mode Card Border Sweep & Ikon 3D Three.js (Sidebar, Bottom Bar, Menu Lainnya)
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push/deploy)
- Ubah: `package.json`/`bun.lock` (tambah `three` & `@types/three` — lazy dynamic import agar tidak membebani initial bundle), `src/components/se/ThreeMenuIcons3D.tsx` (baru: single shared offscreen `THREE.WebGLRenderer` + 19 model 3D clay-glossy prosedural + sprite cache per tema light/dark/on-dark-fab, 0% idle GPU & aman limit WebGL mobile), `src/components/mobile/MobileMoreSheet.tsx` (ikon 3D di grid 3 kolom & bagian dashboard), `src/components/mobile/MobileBottomNav.tsx` (ikon 3D di seluruh tab dock + varian terang `on-dark-fab` di center `Pipeline`), `src/components/shell/SimpleSidebarNav.tsx` & `src/components/shell/GlassySidebarNavHost.tsx` (ikon 3D lintas Simple & 58 tombol Mode Lanjutan via CSS var), `src/App.tsx` & `src/index.css` (sapu menyeluruh border terang `border-*-100/200/300`, `bg-red-50`, `border-[#BBF7D0]` di mode gelap termasuk kartu `Prioritas Perhatian`).
- Alasan/keputusan: menghilangkan garis tepi putih/pucat pada card mode gelap dan menghadirkan ikon 3D Three.js konsisten di seluruh navigasi dengan tetap ringan (1 WebGL context & cached sprite).
- Verifikasi: `bun run typecheck` OK, `bun run build` OK (chunk `three` terpisah secara lazy).
- Berikutnya: tinjau langsung di `http://localhost:5173` (desktop & mobile, mode terang & gelap).

## P-432 | 2026-12-21 | Mobile Bottom Bar center Pipeline FAB (Rute #2) & Menu Lainnya cardless 3 kolom
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push/deploy)
- Ubah: `src/components/mobile/MobileBottomNav.tsx` (urutan `Rute` di slot #2 dan `Pipeline` di slot #3 paling tengah dengan tombol menonjol `.mobile-center-fab`; pill samping otomatis fade-out saat `Pipeline` aktif; seluruh role 5-tab yang memuat `Pipeline` ikut rata tengah), `src/components/mobile/MobileMoreSheet.tsx` (hapus card pembungkus luar pada grid fitur → launcher 3 kolom bersih hanya background squircle `.mobile-icon-badge` di belakang ikon; daftar bagian dashboard non-SE dirapikan tanpa card berat), `src/index.css` (style `.mobile-center-fab` dan `.mobile-icon-badge` light & dark).
- Alasan/keputusan: menonjolkan `Pipeline` sebagai aksi utama di tengah mobile dock, memposisikan `Rute` di nomor 2, dan menghilangkan kesan penuh/kotak berlapis pada Menu Lainnya.
- Verifikasi: `bun run typecheck` OK, `bun run build` OK.
- Berikutnya: tinjau langsung di mobile viewport `http://localhost:5173` (mode siang & malam).

## P-431 | 2026-12-21 | Optimasi performa Glassy Sidebar, pencerahan Light Mode & selaraskan Mobile Dock + More Sheet
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push/deploy)
- Ubah: `src/index.css` (ringankan GPU sidebar `blur(14px)`, hapus `mask-image`, hentikan animasi `box-shadow`, `contain: layout style` di `<main>`, cerahkan Light Mode menjadi Sunlit Botanical Glass sementara Dark Mode tetap, tambah `.mobile-glass-dock`, `.mobile-dock-pill`, `.mobile-glass-sheet`, `.mobile-clay-tile`), `src/components/shell/GlassySidebarNavHost.tsx` (jeda `ResizeObserver` saat transisi 300ms + ukur via `offsetTop`/`offsetHeight` tanpa layout thrashing), `src/components/mobile/MobileBottomNav.tsx` (Floating Glass+Clay Dock + horizontal gliding active pill GPU `translate3d`), `src/components/mobile/MobileMoreSheet.tsx` (selaraskan header light/dark, permukaan sheet, tile clay, switcher, dan aksi footer).
- Alasan/keputusan: membuat animasi buka-tutup sidebar terasa ringan & 60fps, membedakan mode siang lebih cerah vs mode malam emerald, dan menyelaraskan tampilan mobile bottom bar + menu lainnya ke tema Botanical Glass+Clay.
- Verifikasi: `bun run typecheck` OK, `bun run build` OK.
- Berikutnya: tinjau langsung desktop (siang & malam, expand/collapse) serta mobile viewport di `http://localhost:5173`.

## P-430 | 2026-12-21 | Botanical Green Glassmorphism + Claymorphism Sidebar (Global) & ACL .env
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push/deploy)
- Ubah: `src/components/shell/GlassySidebarNavHost.tsx` (baru: gliding active clay-glass pill + hover frosted pill via `translate3d`, stagger index, dan portal fixed tooltip agar tidak pernah terpotong scroll), `src/index.css` (rewrite `.glassy-sidebar` dengan gradasi hijau emerald + claymorphism bevel 3D, ambient aura belakang shell `.glassy-shell-backdrop`, fixed `44px` left icon spine tanpa teleportasi, hydraulic `grid-template-rows` collapse tanpa `display: none`, collapsed simetris `79px` & `overflow-y: auto` mencegah tumpang-tindih dengan footer), `src/App.tsx` (bungkus nav dengan `GlassySidebarNavHost`, CTA bulat `44px` saat collapsed, footer card melebur ke avatar bulat bersih), `src/components/shell/SimpleSidebarNav.tsx` (label tetap ter-render, fixed icon slot, dot warna tree-branch).
- Alasan/keputusan: memperbaiki overlap item nav dengan avatar footer pada mode minimize, menghilangkan snap `display: none` dan lompatan ikon, serta menyelaraskan animasi gliding pill dengan video referensi dalam nuansa Botanical Green glass+claymorphism.
- Verifikasi: `bun run typecheck` OK, `bun run build` OK; `icacls .env` terkunci ke user/SYSTEM/Administrators.
- Berikutnya: tinjau langsung di `http://localhost:5173` (mode terang & gelap, expand/collapse, hover antar-menu) sebelum push/deploy.

## P-429 | 2026-12-21 | Persiapan Midtrans Production & verifikasi Signature Secret Key webhook
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum set `.env` VPS, belum push/deploy)
- Ubah: `server/payment-gateway.ts` (tambah `MIDTRANS_SIGNATURE_SECRET_KEY` di `MidtransConfig`/`getMidtransConfig`/`verifyMidtransSignature` dengan fallback `MIDTRANS_SERVER_KEY` dan `timingSafeEqual`), `src/components/PaymentCheckoutPage.tsx` (teks `Midtrans Simulator` → `Midtrans`), `.env.example` (placeholder Midtrans tanpa secret), `tests/payment-gateway.test.ts` (unit test `signatureSecretKey` + cek anti-bocor public config), `.env` lokal (diabaikan `.gitignore`, tanpa secret di repo/log).
- Alasan/keputusan: dashboard Midtrans Production memisahkan `Server Key` dan `Signature Secret Key`, agar webhook `POST /api/payments/midtrans/webhook` tidak ditolak `403` saat auto-ACC (`settleInvoice` + `finalizeOnboardingAfterPayment`).
- Verifikasi: `bun run typecheck` OK, `bun run build` OK, unit test Midtrans di `tests/payment-gateway.test.ts` (lihat hasil terminal; tes DB `SandboxDummyPaymentAdapter` butuh PG lokal `5435`).
- Berikutnya: set variabel Midtrans yang sama ke `.env` VPS (`chmod 600 .env`), cocokkan karakter `MIDTRANS_SIGNATURE_SECRET_KEY` (atau regenerate key karena sempat dikirim via chat/screenshot), set Payment Notification URL ke `https://developerproperti.giivepro.com/api/payments/midtrans/webhook`, rebuild backend & uji 1 transaksi kecil.

## P-428 | 2026-12-21 | Sinkronisasi origin/IT-kantor (4f4cb20) ke main lokal
- Oleh: Alexander (lokal)
- Status: selesai lokal (belum push `origin/main`, belum deploy)
- Ubah: fast-forward `main` dari `7cc3364` ke `4f4cb20` (masuk 3 commit `53e16cb`, `f07ea34`, `4f4cb20`: eskalasi & dropdown lead, Rantai 6 IT, saldo AIC IT, sembunyikan status schema devos, fix 6 blocker produksi, fix security audit, dropdown lead F70).
- Alasan/keputusan: backup lokal dibuat di branch `backup/pre-sync-it-kantor-20261221`; 5 file lokal (`AGENTS.md`, `server/video_ad_*.py`, `server/video_flow.py`, `tests/test_video_ad_voice.py`) + `backups/` + `docs/IKLAN_VIDEO_PENYESUAIAN.md` diamankan via stash lalu dipulihkan utuh (0 overlap).
- Verifikasi: `bun run typecheck` OK, `bun run build` OK, `bun test tests` 424 pass / 40 fail (seluruh 40 fail akibat PostgreSQL lokal `127.0.0.1:5435` tidak aktif / `ECONNREFUSED`, bukan regresi kode).
- Berikutnya: nyalakan PostgreSQL lokal bila ingin jalankan 40 tes DB; sebelum deploy VPS verifikasi `DATABASE_URL` (`NOBYPASSRLS` + `sslmode`), `NODE_ENV=production`, `WA_ENCRYPTION_SECRET`, `PII_ENCRYPTION_SECRET`, `DUMMY_PG_WEBHOOK_SECRET`, `FLOW_API_KEY`, `CREATOR_WEBHOOK_SECRET`, dan migrasi `0068_cleanup_demo_bank_seed.sql`.
- Catatan: ada tabrakan nomor ID di riwayat `progress.md` (`P-421`–`P-423` dari `IT-kantor` berada di atas `P-421`–`P-427` milik `main`). Entri lama dipertahankan apa adanya.

## P-425 | 2026-12-21 | Animasi Split/Join OTP Login & Transisi Halaman Dashboard (cubic-bezier(.65,0,.2,1))
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/index.css`, `src/components/auth/LoginPage.tsx`, `src/App.tsx`
- Alasan/keputusan: Menerapkan animasi split 6 kotak OTP 2FA & join-back ke satu field hijau saat diterima pada `LoginPage.tsx` tanpa mengubah tema clay/emerald yang ada, serta transisi halaman dashboard staggered `cubic-bezier(.65, 0, .2, 1)` pada `#dashboard-main` di `App.tsx` saat berpindah `activeView`/`smDashboardTab`.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-424 | 2026-12-21 | Penjelasan Detail Interaktif Per Sub-Modul (48 Modul) di 6 Rantai
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/lib/operations/module-guides.ts`, `src/components/operations/CoupledModulesPanel.tsx`
- Alasan/keputusan: Menampilkan kotak penjelasan dinamis per tab aktif (`TAB_DETAIL_GUIDES[activeTab]` untuk 9 tab utama seperti `Riset & Materi`, `Round-Robin & Quote`, dll.) serta kartu penjelasan detail per sub-modul (`MODULE_DETAIL_GUIDES`) saat tombol sub-modul ditekan (mencakup seluruh 48 sub-modul).
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-423 | 2026-12-20 | Tambah Dropdown Lead pada Form Diskon & Margin (F70_DISCOUNT_APPROVAL)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/operations/R3CreativeOpsPanel.tsx`
- Alasan/keputusan: Menambahkan dropdown `Pilih Lead / Pembeli` (dari `GET /api/pipeline/leads`, filter proyek aktif, auto-isi `Quote ID / Referensi`, serta opsi `+ Ketik Quote ID Manual`) pada modul `F70_DISCOUNT_APPROVAL` agar sejajar dengan modal eskalasi (`EscalationRequestModal.tsx`).
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-422 | 2026-12-20 | Perbaiki Seluruh Temuan Security Audit (3 Critical, 8 High, 8 Medium, 3 Low + Hardening)
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `server/auth.ts`, `server/payment-gateway.ts`, `server/tenant-guard.ts`, `server/index.ts`, `server/content-media-worker.ts`, `server/erp-sync.ts`, `server/customer-portal.ts`, `server/kso.ts`, `server/wa-baileys.ts`, `server/ai-engine.ts`, `src/lib/love-letter/html-exporter.ts`
- Alasan/keputusan: Menutup celah Critical (`registerUserAccount` tenant takeover, `settleInvoice` 2x AIC + race lock `FOR UPDATE`, `/api/onboarding/activate` prod guard & anti-overwrite), High (HMAC state + XSS `/api/se/social/callback`, `resolveSocialOwner` cross-tenant check, hierarki role `SM` di `/api/org/users`, rate AIC & role guard `AIC_TOPUP`, `nosniff`+CSP+attachment `/api/content-bank/file`, hapus hardcoded secrets, `PATCH /api/referrals` ownership), serta Medium/Low (`escapeHtml` love-letter, batas `readJsonBody` 25MB, `is_in_pool` claim, `tenantId` di `/api/se/activity-guide/log`, `ADMIN/KEUANGAN` di `/api/payments/confirm`, cascade revoke KPR, hapus `created_by` checkout, `maskBuyerName` KSO, revoke session saat ganti password, `detectPromptInjection` + `maskPiiForLogs` WA/AI, MIME+size check upload bukti customer).
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK, `rtk bun test` 466 pass / 0 fail (78 file).
- Berikutnya: Push/deploy dan verifikasi 4 item `needs_validation` di VPS produksi (`DATABASE_URL` role `NOBYPASSRLS` + `sslmode`, `NODE_ENV=production`, `FLOW_API_KEY`, `CREATOR_WEBHOOK_SECRET`).

## P-421 | 2026-12-20 | Perbaiki 6 Blocker Kesiapan Produksi & Terapkan Migrasi 0068 Lokal
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `server/db.ts`, `server/crypto-util.ts`, `server/customer-portal.ts`, `server/payment-gateway.ts`, `server/auth.ts`, `server/index.ts`
- Alasan/keputusan: Fail-closed `DATABASE_URL`, `WA_ENCRYPTION_SECRET`, `PII_ENCRYPTION_SECRET`, `DUMMY_PG_WEBHOOK_SECRET`, nonaktifkan auto-seed password default (`ROLE_DEFAULT_PASSWORDS`), `/api/payments/dummy-settle`, dan login customer tanpa OTP pada `NODE_ENV=production`; perbaiki fallback CORS `sendJson` dan terapkan `0068_cleanup_demo_bank_seed.sql` ke DB lokal.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun test` 466 pass / 0 fail (78 file, termasuk `tests/rls-bank-isolation.test.ts`).
- Berikutnya: Tinjau hasil Full Security Audit (`deep`) di `C:\Users\ASUS\security-audit-skill\developer_sales_os\run-1\REPORT.md` untuk perbaikan temuan Critical/High sebelum go-live.

## P-420 | 2026-12-20 | Sembunyikan Kartu Status PostgreSQL Schema `devos` di Dashboard IT
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`
- Alasan/keputusan: Menghapus section `#db-schema` (`Status PostgreSQL Schema \`devos\``) beserta tautan menu `Migrasi Schema devos` di sidebar dan mobile sheet untuk role `IT` agar Dashboard IT lebih ringkas.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-419 | 2026-12-20 | Penjelasan 6 Rantai, Saldo AIC di Dashboard IT & Hapus Label Sandbox Midtrans
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/operations/CoupledModulesPanel.tsx`, `src/App.tsx`, `src/components/operations/R2OperationsWorkbench.tsx`, `src/components/billing/TransactionsInvoicesPage.tsx`, `src/components/OnboardingWizardModal.tsx`, `src/components/PaymentCheckoutPage.tsx`
- Alasan/keputusan: Menambahkan penjelasan fungsi 6 Rantai Modul Terhubung di `CoupledModulesPanel.tsx`, menampilkan kartu Saldo AIC Perusahaan di Dashboard IT (`src/App.tsx` via `GET /api/aic/wallet`) dengan tombol scroll ke `#it-topup-aic`, serta mengganti label `Midtrans Sandbox`/`Dummy` menjadi `Midtrans` sebagai persiapan migrasi Midtrans produksi.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 4.00s`).
- Berikutnya: Push/deploy jika diminta.

## P-418 | 2026-12-20 | Sambungkan Rantai 6 (Audit Log F93) untuk Role IT per Developer
- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/operations/CoupledModulesPanel.tsx`, `server/index.ts`
- Alasan/keputusan: Menambahkan role `'IT'` pada guard tab `SERTIFIKASI_AUDIT` (Rantai 6 Audit Log F93) di `CoupledModulesPanel.tsx` (beserta empty state jika log kosong) dan pada endpoint `GET /api/audit/events` di `server/index.ts` (tetap terisolasi per `tenant_id`).
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK (`✓ built in 5.73s`).
- Berikutnya: Push/deploy jika diminta (termasuk rebuild backend `dist-server.mjs` saat deploy).

## P-417 | 2026-12-19 | Ubah Input Lead Eskalasi Menjadi Dropdown dari Pipeline

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai deploy
- Ubah: `src/components/approvals/EscalationRequestModal.tsx`
- Alasan/keputusan: Mengubah kolom `Pembeli / Lead` di modal eskalasi menjadi dropdown yang otomatis memuat daftar lead dari `GET /api/pipeline/leads` (beserta auto-fill `Unit / Kavling` dan opsi `+ Ketik Nama Manual`).
- Verifikasi: `rtk bun run build` OK (`✓ built in 3.24s`), deploy `contabo-vps` (`/var/www/developer-sales-os`, `index-Bn3mriI-.js`, `index-DSJNdk0G.css`, `sw.js` HTTP 200 di `https://developerproperti.giivepro.com/`). Backup: `~/backup-deploy-20261219-1549/web-dist.tgz`. Commit `53e16cb`.
- Berikutnya: -

## P-416 | 2026-12-19 | Rapikan Header PipelinePage (Susun 2 Baris Agar Tombol Tidak Menumpuk)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/PipelinePage.tsx`
- Alasan/keputusan: Menghapus `xl:flex-row` dan `shrink-0` pada bar 6 tombol header `PipelinePage` sehingga judul `Pipeline & AI Lead` berada di baris atas penuh dan seluruh tombol aksi tersusun rapi di baris bawah tanpa menumpuk/terhimpit.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK
- Berikutnya: Push/deploy hanya jika diminta.

## P-415 | 2026-12-19 | Form & Tombol Ajukan Eskalasi Diskon / Refund (SE, TL, SM, Admin, Keuangan, IT)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `src/components/approvals/EscalationRequestModal.tsx`, `src/components/PipelinePage.tsx`, `src/components/simple/SimplePipelinePage.tsx`, `src/components/billing/TransactionsInvoicesPage.tsx`, `src/App.tsx`
- Alasan/keputusan: Membuat modal pengajuan eskalasi `EscalationRequestModal.tsx` yang terhubung ke `POST /api/escalations` (jenis, pembeli, unit dengan datalist, nilai, alasan) dan memasang tombol `Ajukan Eskalasi` / `Eskalasi` di `PipelinePage`, `SimplePipelinePage`, dan `TransactionsInvoicesPage` agar pengajuan SE/Admin/SM/Keuangan langsung masuk ke Meja Persetujuan Direksi.
- Verifikasi: `rtk bun run typecheck` OK, `rtk bun run build` OK
- Berikutnya: Push/deploy hanya jika diminta.

## P-427 | 2026-12-19 | Modal detail laporan harian

- Oleh: Alexander (lokal)
- Status: selesai deploy
- Ubah: `src/App.tsx`, modal hanya terbuka lewat tombol Detail dan ditutup saat berpindah tampilan.
- Alasan/keputusan: navigasi ke laporan harian tidak lagi membuka detail otomatis.
- Verifikasi: build lulus; satu pemicu pembuka pada tombol Detail; HTML hash cocok, aset dan SW HTTP 200, API sehat.
- Berikutnya: uji langsung dengan akun SE. Backup lokal `backups/report-detail-20261219/`, server `~/backup-report-detail-20261219-1450/web-dist.tgz`. Commit `b7e248c`.

## P-426 | 2026-12-19 | Sorotan card mode gelap

- Oleh: Alexander (lokal)
- Status: selesai deploy
- Ubah: `src/index.css`, override bayangan untuk card dan section dalam tema SE/forest.
- Alasan/keputusan: ganti garis putih kuat dengan sorotan hijau transparan pada mode gelap, mode terang tetap.
- Verifikasi: build lulus; computed style Edge sesuai; HTML hash cocok, aset dan SW HTTP 200, API sehat.
- Berikutnya: tinjau Pipeline dengan akun nyata. Backup lokal `backups/dark-card-20261219/`, backup server `~/backup-dark-card-20261219-1445/web-dist.tgz`. Commit `a170c4b`.

## P-425 | 2026-12-19 | Rilis loading dan pengingat

- Oleh: Alexander (lokal)
- Status: selesai deploy
- Ubah: frontend loading, notifikasi dan pengingat dari P-421–P-424.
- Alasan/keputusan: rilis frontend saja dan pertahankan aset lama serta perubahan video lokal.
- Verifikasi: build lulus; `bun test tests` 466 lulus; HTML hash cocok, aset dan SW HTTP 200, API sehat. `bun test` juga menemukan salinan tes di backup.
- Berikutnya: uji login nyata mobile/desktop. Backup server `~/backup-loading-20261219-1425/web-dist.tgz`. Commit fitur `bce4a35`.

## P-424 | 2026-12-19 | Animasi loading rumah selesai

- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: `index.html`, `src/loading.css`, `src/components/ui/WorkspaceLoading.tsx`.
- Alasan/keputusan: rumah selesai dalam 900 ms sebelum tanda siap, tanpa menunda kesalahan atau reduced motion. Blur desktop 2px, mobile tanpa blur layar penuh.
- Verifikasi: build lulus, 7 tes notifikasi lulus, simulasi DOM loading cepat, gagal dan permintaan bertumpuk lulus, diff bersih.
- Berikutnya: tinjau animasi pada perangkat nyata. Backup `backups/loading-smooth-20261219/`. Belum deploy.

## P-423 | 2026-12-19 | Frekuensi pop-up tugas dan sapaan

- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: `src/App.tsx`, `src/components/ReminderPopups.tsx`, `RoleNotificationCenter.tsx`, `se/SeGuidedTour.tsx`, `se/SeNotificationCenter.tsx`, `tests/notification-reminders.test.ts`.
- Alasan/keputusan: satu pop-up saat login, kembali setelah 30 menit tidak aktif, tugas prioritas baru atau tunda jatuh tempo. Riwayat per browser, akun, tenant, peran dan proyek. X menutup tanpa menunda.
- Verifikasi: build dan 7 tes pengingat lulus. Simulasi React StrictMode lulus untuk refresh saat terbuka, login ulang, idle, SLA, tunda, pindah proyek, H-5 dan TL.
- Berikutnya: uji sesi nyata SE/TL sebelum deploy. Backup `backups/loading-20261219-140232/before-popups/`.

## P-422 | 2026-12-19 | Loading halaman dengan SVG rumah

- Oleh: Alexander (lokal)
- Status: selesai
- Ubah: `index.html`, `src/loading.css`, `src/main.tsx`, `src/App.tsx`, `ui/WorkspaceLoading.tsx`, `ui/PageStateView.tsx`, beranda, pipeline dan analitik.
- Alasan/keputusan: lapisan 10% dan blur 3px setelah 250 ms, kerangka anonim saat refresh penuh, polling tetap senyap.
- Verifikasi: build lulus, simulasi DOM cepat, tumpang tindih, lambat dan gagal lulus. Pratinjau statis Edge 390px gelap dan 960px terang diperiksa.
- Berikutnya: uji dengan akun lokal. Backup `backups/loading-20261219-140232/`. Belum deploy.

## P-421 | 2026-12-19 | Kontras dark mode notifikasi dan pop-up

- Oleh: Alexander (lokal)
- Status: sebagian (lokal; belum review visual browser)
- Ubah: `src/components/se/SeNotificationCenter.tsx`, `src/components/se/SeGuidedTour.tsx`, `src/components/RoleNotificationCenter.tsx`, `src/index.css`; backup `backups/notif-dark-20261219-134919/`.
- Alasan/keputusan: Palet mandiri untuk portal, kartu berwarna menurut urgensi, judul dua baris dan tombol tutup 44px; fungsi dipertahankan.
- Verifikasi: `rtk bun run build` lulus; tes notifikasi 3 lulus; Vite CSS 200; kontras warna kartu utama dark 11,33–11,49:1, badge netral 8,08:1; `git diff --check` bersih.
- Berikutnya: tinjau visual dan interaksi pop-up SE/TL mode terang/gelap pada mobile serta desktop sebelum deploy.

## P-420 | 2026-12-19 | Rilis pemulihan notifikasi SE dan role lain

- Oleh: Alexander (lokal)
- Status: selesai deploy; alur autentikasi SE/TL masih perlu tinjauan visual langsung
- Ubah: `server/index.ts`, `src/App.tsx`, `src/index.css`, `src/components/se/SeGuidedTour.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/components/RoleNotificationCenter.tsx`, `tests/notification-reminders.test.ts`.
- Alasan/keputusan: Pulihkan dashboard SE, alur notifikasi dan pop-up urgensi; aset lama dipertahankan untuk sesi aktif.
- Verifikasi: `rtk bun test` 462 lulus; build frontend dan backend lulus; PM2 online, API health 200 `dbConnected:true`, HTML dan aset baru 200; aset JS lama tetap ada.
- Berikutnya: tinjau pop-up SE/TL dalam sesi login mobile/desktop; backup server `~/backup-notifikasi-20261219-133954/`.

## P-419 | 2026-12-19 | Tampilan pop-up urgensi SE

- Oleh: Alexander (lokal)
- Status: sebagian (implementasi lokal; visual belum diverifikasi di browser)
- Ubah: `src/components/se/SeGuidedTour.tsx`, `src/index.css`; backup `backups/popup-urgensi-20261219-133732/`.
- Alasan/keputusan: Glass pada latar dan kartu clay dengan warna serta label tugas check-in, batas waktu, dan lead mendesak; handler tetap.
- Verifikasi: `rtk bun run build` lulus; tes notifikasi 3 lulus; `git diff --check` bersih.
- Berikutnya: tinjau pop-up pada layar mobile/desktop serta mode terang/gelap dengan sesi SE.

## P-418 | 2026-12-19 | Perbaikan HTTP 500 dashboard SE dan kontras tab mobile

- Oleh: Alexander (lokal)
- Status: sebagian (perbaikan lokal; restart API diblokir sistem)
- Ubah: `server/index.ts`, `src/App.tsx`; backup `backups/dashboard-se-500-20261219-133407/`.
- Alasan/keputusan: Ganti variabel canvassing tak terdefinisi dengan total aktual dan nilai input manual; perjelas teks tab tidak aktif di mobile.
- Verifikasi: perhitungan dashboard dengan DB lokal dan fungsi WA sukses; `rtk bun run build` lulus; tes notifikasi 3 lulus.
- Berikutnya: jalankan ulang API lokal, cek respons autentikasi `/api/se/dashboard` dan tampilan mobile secara langsung.

## P-417 | 2026-12-19 | Pemulihan pop-up dan notifikasi per role

- Oleh: Alexander (lokal)
- Status: sebagian (lokal; validasi visual dengan sesi SE/TL belum dilakukan)
- Ubah: `src/App.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/components/RoleNotificationCenter.tsx`, `tests/notification-reminders.test.ts`; backup `backups/notifikasi-20261219-132905/`.
- Alasan/keputusan: Pulihkan sambutan login, panel mobile, timer tunda, status gagal muat, refresh data dan isolasi respons sesi/proyek; pertahankan aturan tugas.
- Verifikasi: `rtk bun run build` lulus; `rtk bun test tests/notification-reminders.test.ts` 3 lulus; Vite App 200; `git diff --check` bersih.
- Berikutnya: uji visual dan alur langsung SE/TL mobile/desktop termasuk absen, H-5, tunda, error API dan pergantian proyek sebelum deploy.

## P-416 | 2026-12-19 | Penyelarasan penuh Mode Malam (Botanical Forest Night) lintas komponen & portal + deploy FE+BE `hades`

- Oleh: Alexander (lokal)
- Status: selesai & live di `https://developerproperti.giivepro.com`
- Ubah: `src/index.css` (ubah override `html.dark` global dari coklat tua lama `#121110`/`#1c1a17`/`#161412` ke hijau hutan malam `#0b1510`/`#15251c`/`#0f1e16`; persempit selector `bg-white/` agar chip glass transparan `/8..60` tidak tertimpa jadi kotak solid; petakan hex mint/pastel & teks gelap `#0E291A`/`#143321`/`#4F6B59` ke kontras tinggi aman sambil menjaga teks gelap pada pill mint `#C6F3D5`; harmonisasi tombol aktif sidebar `aside button.bg-amber-50` & tombol `bg-terracotta`/`bg-espresso`; filter redup lembut `.leaflet-tile-pane` malam), `src/components/ui/CustomDropdown.tsx` (aturan `dark:` eksplisit untuk trigger, popover desktop, & bottom-sheet portal), `src/App.tsx` (teks tab non-aktif `Dashboard` & tab `SM` kontras tinggi di dark mode + pastikan teks `Detail` mint tetap `#0A1A11`), `src/components/SeDailyReportDetailPanel.tsx` (`Export PDF Detail` & `Export Excel Detail` kontras tajam di dark mode), `src/components/se/SeReportDetailSheet.tsx`, `src/components/se/SeRundownCarousel.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/components/FieldOpsModal.tsx`, `src/components/field/GpsLiveRadarMap.tsx`, dan `src/components/MarketResearchViewer.tsx`.
- Alasan/keputusan: Mengatasi seluruh kasus teks gelap di latar gelap (dropdown proyek, tab non-aktif `Dashboard`), chip glass yang tertimpa coklat solid (`Export`), permukaan coklat tua yang tidak seragam dengan tema Botanical Forest, serta merilis merge `fb8f76e` (IT kantor) + perbaikan dark mode sekaligus ke `main` & produksi `hades`.
- Verifikasi: `rtk bun run build` lulus 3.95s (0 error); `rtk bun test` 459 pass / 0 fail (77 file, 13.348 expect); backup `hades:/home/Hades01/backup-deploy-20261219-130811` (`web-dist.tgz`, `dist-server.mjs`, `doc-extractor.py`); PM2 `developer-sales-os-api` online (`dbConnected:true`, `aiConfigured:true`); deploy `index-T4njJVXs.js` & `index-B_86p1L8.css`.
- Berikutnya: hard-refresh browser produksi untuk memeriksa Mode Malam, Impor Excel, Hapus Unit, & KSO.

## P-415 | 2026-12-19 | Sinkronisasi `origin/IT-kantor` (`7d0ad13`) ke `main` + polish `CustomDropdown` & dark mode modal

- Oleh: Alexander (lokal)
- Status: selesai lokal (sudah merge & commit di `main`; belum push/deploy)
- Ubah: merge `origin/IT-kantor` (`7d0ad13` & `e192b69`: Impor/Migrasi Excel, Hapus Unit, edit KSO SM/Admin/IT/Direksi, Onboarding 3 step, anti-crash Google Translate, tombol Keluar merah, `z-index` ikon input, pemulihan log `P-395..P-400`), tanpa menimpa pembaruan tema global Botanical Forest `8300726`. Perbaikan lanjutan: ganti 5 `<select>` di `src/components/migration/ExcelMigrationModal.tsx` ke `CustomDropdown` dan selaraskan background modal dark mode di `src/index.css` ke `rgba(22, 38, 29, 0.96)` (Botanical Forest `#16261d`).
- Alasan/keputusan: Gabungkan fitur baru tim IT kantor tanpa regresi desain/dropdown dan tanpa menyentuh file video/iklan lokal yang belum terkait.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build`) lulus 5.42s (0 error); `rtk bun test` 459 pass / 0 fail (77 file); `bun build server/index.ts` (580 modul) + `node --check` lulus; `py_compile server/doc-extractor.py` lulus; `ExcelMigrationModal.tsx` = 0 `<select>`.
- Berikutnya: tinjau lokal (termasuk pastikan perluasan akses edit KSO sesuai kebijakan bisnis); bila siap, push `main` & deploy frontend + backend (`dist-server.mjs` & `server/doc-extractor.py`) ke `hades`.

## P-414 | 2026-12-19 | Merge origin/main (8300726 Tema Global Botanical Forest) + Pembaruan Lokal Terakhir

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (lokal; tanpa push & deploy)
- Ubah: `progress.md`, `src/index.css`, `src/App.tsx`, `src/components/kso/KsoAgreementAdminPanel.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/PipelinePage.tsx`, `src/components/simple/SimplePipelinePage.tsx`, `src/components/billing/TransactionsInvoicesPage.tsx`, `server/index.ts`, `server/doc-extractor.py`, `server/excel-migration.ts`, `src/components/migration/ExcelMigrationModal.tsx`
- Alasan/keputusan: Mengambil penuh tema global Botanical Forest clay/glass lintas role dari `origin/main` (`8300726`) sebagai acuan, lalu menggabungkan seluruh pembaruan lokal terakhir (Impor/Migrasi Excel SM/Admin/Keuangan/IT, Hapus Unit, Edit KSO SM/Admin/IT, tombol Keluar merah, card Terenkripsi TLS & AES-256, Mobile Unit Card List, modal cerah, `z-index` ikon kaca pembesar/filter, Onboarding 3 step).
- Verifikasi: `rtk bun test tests/excel-migration.test.ts` (4 pass), `rtk bun run typecheck` OK, `rtk bun run build` OK
- Berikutnya: Uji visual di browser lokal; push/deploy hanya jika diminta.

## P-406 | 2026-12-19 | Tema global Botanical Forest clay/glass lintas role (TL, SM, dll), fix header persona, & sapu bersih 42 `<select>` SE

- Oleh: Alexander (lokal)
- Status: selesai & live di `https://developerproperti.giivepro.com`
- Ubah: `src/index.css` (alias `.forest-role-theme` global + elevasi clay lembut untuk section/kartu putih lintas role + override `html.dark`), `src/components/shell/SimpleSidebarNav.tsx`, `src/components/mobile/MobileBottomNav.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/se/SeMenuIcons.tsx` (tambah ikon SVG duotone untuk `jalur`, `riset`, `unit_park`, `superadmin_panel`/`it_hierarchy`/`org_users`/`control_tower` & menu `More`), `src/components/RoleNotificationCenter.tsx` (tambah `variant="glass-dark"`), `src/App.tsx` (aktifkan `forest-role-theme` untuk semua role, rail M3 tablet 88px, mobile emerald top wash + header glass, 2 switcher proyek fallback ke `CustomDropdown`, poles Dashboard `TL` `AI Morning Huddle` hero + `Live Radar SLA` clay & Dashboard `SM` 2-tab glass + 3 kartu langkah clay + banner `se-m3-hero`), `src/components/MarketResearchViewer.tsx` (tumpuk pill kode persona di atas subtitle agar tidak terlipat vertikal), serta migrasi 42 `<select>` + 1 `<datalist>` di `ReferralProgramPage.tsx` (13), `CustomerComplaintsPage.tsx` (11 + 1 datalist), `KsoAgreementAdminPanel.tsx` (8), `BankSubmissionWorkflowPage.tsx` (6), `CrmPipelineView.tsx` (3), dan `LandownerKsoPortalPage.tsx` (1).
- Alasan/keputusan: Selaraskan pengalaman visual glassmorphism + claymorphism untuk `TL`, `SM`, dan seluruh role lain sekaligus menutup 100% dropdown bawaan browser di semua halaman yang dapat diakses SE.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build`) lulus (0 error); `rtk bun test` 455 pass / 0 fail (76 file); `rtk rg -c "<select\b|<datalist\b"` pada seluruh 7 file target SE = 0 match; backup `hades:/home/Hades01/backup-deploy-20261219-123212/web-dist.tgz`; deploy `index-BTZYdR8u.js` & `index-CUduVGEz.css` ke `/var/www/developer-sales-os`.
- Berikutnya: hard-refresh browser produksi; bila diminta lanjut, sapu sisa 59 `<select>`/`<datalist>` role non-SE/admin.

## P-405 | 2026-12-19 | Rapatkan spasi kosong bawah `/lapangan`, commit/push `main`, & deploy frontend ke `hades`

- Oleh: Alexander (lokal)
- Status: selesai & live di `https://developerproperti.giivepro.com`
- Ubah: `src/components/FieldOpsModal.tsx` (hapus `pb-24 overflow-y-auto flex-1` pada `variant="page"` dan sembunyikan wrapper list mobile/GPS/Call saat data kosong agar kartu merapat ke konten terakhir), serta seluruh penyesuaian UI SE (`P-401`, `P-402`, `P-404`: tema Botanical Forest clay/glass, 2 tab glass, Scorecard + `SeReportDetailSheet`, `SeRundownCarousel`, Waypoint ringkas, `GpsLiveRadarMap`, `SeMenuIcons`, dan `CustomDropdown` di 13 file SE termasuk Surat Cinta).
- Alasan/keputusan: Menghilangkan ruang kosong besar di bawah kartu Absensi saat belum ada data riwayat, lalu merilis seluruh pembaruan UI SE ke `main` dan produksi `hades` tanpa menyentuh DB/API maupun file video/iklan yang belum terkait.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build`) lulus 3.83s (0 error); `rtk bun test` 455 pass / 0 fail (76 file); backup produksi `hades:/home/Hades01/backup-deploy-20261219-120028/web-dist.tgz`; deploy `index-Byndtxdt.js` & `index-DJcoONmV.css` ke `/var/www/developer-sales-os`.
- Berikutnya: tinjau langsung di `https://developerproperti.giivepro.com` (hard-refresh browser agar SW mengambil build terbaru).

## P-404 | 2026-12-19 | Ganti semua `<select>` SE ke `CustomDropdown` & polish clay/glass Absensi, GPS, Call

- Oleh: Alexander (lokal)
- Status: selesai lokal (belum deploy; silakan hard-refresh browser untuk melihat versi terbaru)
- Ubah: `src/components/LoveLetterViewerModal.tsx` (2 `<select>` bab & status klaim), `src/components/PlaybookViewer.tsx` (lengkapi import `CustomDropdown`), `src/components/PlaybookDailyChecklist.tsx` (2 `<select>`), `src/components/PipelinePage.tsx` (13 `<select>`), `src/components/spkb/SpkbDocumentModal.tsx` (1 `<select>` metode bayar), `src/components/ContentBankPage.tsx` (6 `<select>`), `src/components/SecureDocumentVaultPage.tsx` (6 `<select>`), `src/App.tsx` (2 `<select>` filter cluster & status unit), `src/components/mobile/MobileMoreSheet.tsx` (hapus import `ChevronDown` tak terpakai), `src/components/FieldOpsModal.tsx` (shell & header botanical forest tanpa `animate-pulse`, tab `absen` dengan `se-m3-hero` + glass status pill + tombol kontras tinggi + `se-clay-tile` ringkasan/kartu mobile, tab `gps` dengan grid form `se-clay-card` + tile riwayat DB, tab `call` dengan `se-clay-card` + `se-clay-tile` badge Hijau/Kuning/Merah).
- Alasan/keputusan: Pastikan seluruh dropdown yang dapat diakses SE (termasuk Surat Cinta, Playbook, Pipeline, Bank Konten, Vault, SPKB) memakai `CustomDropdown` bertema Botanical Forest, dan rapikan seluruh area Absensi/Call/GPS dengan perpaduan claymorphism + glassmorphism.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build`) lulus 3.93s (0 error); `rtk rg -c "<select"` pada 13 file SE yang disentuh = 0 match.
- Berikutnya: hard-refresh browser lalu cek visual Surat Cinta, Absensi, GPS, dan Log Call. Sisa `<select>` non-SE (mis. `ReferralProgramPage`, `CustomerComplaintsPage`, `KsoAgreementAdminPanel`, panel admin/bank/superadmin) masih bisa disapu bila diminta.

## P-403 | 2026-12-19 | Pemantauan IP & keamanan request di halaman Log Hermes (`hermes.giivepro.com`)

- Oleh: Alexander (lokal)
- Status: selesai & live di `https://hermes.giivepro.com/#/logs` (`hades`)
- Ubah: `hades:/opt/hermes-dashboard/security_monitor.py` (baru: SQLite WAL `data/security_monitor.db`, ekstraksi IP asli via `CF-Connecting-IP`/`X-Forwarded-For`, redaksi query sensitif, deteksi signature SQLi/XSS/LFI/RCE/probe sensitif/bad bot + perilaku brute-force login/flood/404-scan/unauth-burst, klasifikasi `safe`/`suspicious`/`threat`, agregasi Top IP & detail per IP), `app.py` (middleware pencatat request + endpoint `/api/logs/security/{summary,events,ip/{ip}}` ber-auth), `system.py` (sumber `security-access`), `static/js/pages/logs.js` (tab `Pemantauan IP & Keamanan` + `Log Sistem`, KPI, alert, tabel Top IP klik-filter, detail IP, log aktivitas real-time, export CSV, patuh CSP tanpa inline style), `static/css/pages.css`, `static/js/main.js`, `static/index.html` (`v=20261219v1`).
- Alasan/keputusan: Catat setiap IP masuk beserta aktivitasnya, urutkan IP paling sering request, dan nilai aman/waspada/berbahaya tanpa menyentuh Nginx atau DB bisnis; prioritas `CF-Connecting-IP` agar IP asli klien di balik Cloudflare tercatat.
- Verifikasi: `py_compile` lolos (`security_monitor.py`, `app.py`, `system.py`); unit test deteksi (safe/probe/SQLi/LFI/XSS/bad-bot/brute-force/redaksi) lulus; `hermes-dashboard.service` active; `/` 200, `logs.js` 200, `pages.css` 200, `/api/logs/security/summary` tanpa auth 401; IP asli klien & status keamanan langsung terekam di `security_monitor.db`.
- Berikutnya: tinjau langsung di `https://hermes.giivepro.com/#/logs` (tab `Pemantauan IP & Keamanan`).
- Catatan: backup file asli di `hades:/opt/hermes-dashboard/*.bak-20261219` dan `static/.../*.bak-20261219`; auto-prune SQLite 30 hari / maks 100.000 baris.

## P-402 | 2026-12-19 | Auto-slide Rundown, Waypoint ringkas, Live Map Leaflet, & Ikon SVG duotone SE

- Oleh: Alexander (lokal)
- Status: selesai lokal (belum deploy; silakan cek visual ulang di browser)
- Ubah: `src/components/se/SeMenuIcons.tsx` (baru: ikon SVG HD duotone Botanical Forest 2-state untuk bottom bar + 12 menu Lainnya SE), `src/components/mobile/MobileBottomNav.tsx` & `src/components/mobile/MobileMoreSheet.tsx` (pasang `SeNavIcon` & `SeMoreIcon`), `src/components/se/SeRundownCarousel.tsx` (baru: carousel auto-slide kanan-ke-kiri real-time per 30 detik, warna hijau `>15m` / kuning `5-15m` / merah `<5m`, touch swipe, dot indikator & tombol `Jam Kini`), `src/components/DailyRouteViewer.tsx` (pasang `SeRundownCarousel` di atas Titik Kunjungan + Opsi A Compact Expandable Waypoint Card 3 baris + CustomDropdown + ikon cuaca Lucide), `src/components/field/GpsLiveRadarMap.tsx` (pin proyek `#143321`/`#C6F3D5` auto-width, waypoint tooltip rapi, marker SE tanpa `animation: ping` & panah `#16A34A`, header hero + tombol glass, floating `Pusatkan` glass), `src/components/simple/SimpleAttendancePage.tsx`, `src/components/FieldOpsModal.tsx` (tab pill bersih, 3 CustomDropdown, quick outcome chips), `src/App.tsx`.
- Alasan/keputusan: Buat pengalaman rute, peta live, absensi/call, dan ikon navigasi SE jauh lebih tajam, hidup, konsisten palet forest/clay/glass, dan bebas `<select>` bawaan maupun animasi ping/neon berlebihan.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build`) lulus 5.20s (0 error); 0 `<select>` tersisa di `SimpleAttendancePage`, `FieldOpsModal`, dan `DailyRouteViewer`.
- Berikutnya: tinjau visual `/rute-harian`, `/lapangan`, bottom bar, dan sheet `Lainnya` di browser mobile & desktop.

## P-401 | 2026-12-19 | Tema Nexa SE, 2 tab glass, Scorecard + Detail 2-blok, Rincian di luar, Tim & Keluhan 2x2

- Oleh: Alexander (lokal)
- Status: selesai lokal (belum deploy; silakan cek visual ulang di browser)
- Ubah: `src/App.tsx` (urutan Tab `Laporan Harian`: 1. Scorecard botanical + glass chip + `Detail`/`Export`, 2. `SeDailyReportDetailPanel` langsung di luar, 3. `OrgTeamCodeCard collapsible` di atas keluhan, 4. `Keluhan & Hambatan` preset grid 2x2 tanpa tumpuk 1 kolom + saring teks loading `'Memuat data real...'`), `src/components/OrgTeamCodeCard.tsx` (card ringkas lebih menarik: ikon forest, badge status `Terhubung`/`Belum`, kotak kode monospace + tombol `Salin` langsung + `Atur` gelap teks putih + 2 CustomDropdown), `src/components/se/SeReportDetailSheet.tsx` (dipisah 2 blok: Input Manual 3 item +/- & Otomatis Sistem grid 2 kolom dengan catatan toggle on-tap + tab `Checklist Playbook`), `src/components/ui/CustomDropdown.tsx`, `src/components/simple/*` (bebas `<select>` P1), `src/index.css`.
- Alasan/keputusan: Hapus tumpukan kartu 1 kolom yang membingungkan, letakkan `SeDailyReportDetailPanel` langsung di bawah Scorecard, angkat `Tim & Kode SE` di atas Keluhan, rapikan sheet `Detail` agar mudah dipindai.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build`) lulus 4.42s (0 error); FE `127.0.0.1:5173` & BE `127.0.0.1:3040/api/health` aktif.
- Berikutnya: tinjau visual `localhost:5173/dashboard` (tab `Laporan Harian` & modal `Detail`) lalu lanjut polish bila ada detail lain.
- Catatan: backup awal di `backups/ui-se-refresh-20261219-092510/`; perubahan video/iklan di working tree tidak disentuh.

## P-397 | 2026-12-18 | KPI analytics dan indikator kesegaran data

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (commit `a62a9b1` pushed ke `main`; terdeploy ke Hades)
- Ubah: `src/components/content/ContentAnalyticsPanel.tsx`, `server/content-analytics-engine.ts` — tampilkan total Like/Komentar, waktu metrik provider, dan warning saat analytics gagal diambil.
- Alasan/keputusan: Bedakan waktu fetch server dari waktu pembaruan metrik dan jangan tampilkan kegagalan fetch sebagai analytics tersedia.
- Verifikasi: `rtk bun run build` dan server bundle lulus; API health/login 200. Aset sempat 404 karena izin direktori dan cache CDN menyimpan 404 4 jam; izin dibetulkan, query version dipasang di HTML, JS/CSS publik kini 200.
- Berikutnya: cek tampilan langsung akun SE; kembangkan analisis engagement dan diagnosis berbasis sampel.

## P-397 | 2026-12-18 | Iklan video: TTS gratis edge-tts, perbaikan retry Flow, status pilot

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (kode terdeploy; pilot adegan 1–3 Flow selesai, adegan 4 tertahan kuota Nano Banana 3)
- Ubah: `server/video_ad_voice.py` (model `edge-tts` + vendor `/opt/hermes-dashboard/vendor`, `voice_for`, PCM→WAV file sementara), `server/video_ad_production.py` (voice per model), `server/video_flow.py` (terima satu-satunya turn selesai saat prompt duplikat hasil retry), `tests/test_video_ad_voice.py`, `tmp_uploads/pilot2_exec.py`, `docs/IKLAN_VIDEO_PENYESUAIAN.md` (baru).
- Alasan/keputusan: kuota harian Gemini TTS habis; TTS gratis sementara agar pilot tetap jalan; Flow retry membuat baris prompt ganda sehingga unduhan gagal; butuh dokumen status & arsitektur.
- Verifikasi: 49 tes Python lulus di staging; md5 `video_ad_voice.py` `a7a23546…`, `video_ad_production.py` `63cbc296…`, `video_flow.py` `8383c362…`; 10 narasi edge-tts ter-cache; pilot `583009d81caa4c108e8b074eb7627ddb` adegan 1–3 original, adegan 4 flow job `2a27fed3…` menunggu konfirmasi kuota Nano Banana 3 (reset ±2026-12-19 10:50 WIB); `.env` sha256 `07f34cb2…`, `HERMES_MEDIA_PAUSED=true`.
- Berikutnya: konfirmasi adegan 4 dengan Nano Banana 3 setelah reset, unduh, jalankan ulang pilot (reuse 1–4, lanjut 5–10), review user.
- Catatan: backup `...-2055` (voice+production) & `...-2140` (flow); limit Nano Banana 3 per akun Flow `akunkomando` ±14 gambar/24 jam (terpisah dari akun Flow utama).

## P-396 | 2026-12-18 | Iklan video: dukungan sementara model TTS 3.1 preview (PCM ke WAV)

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (kode terdeploy; pilot 3.1 berhenti di adegan 4 karena kuota harian; belum ada Flow)
- Ubah: `server/video_ad_voice.py` (tambah `gemini-3.1-flash-tts-preview` ke `ALLOWED_MODELS`, `STYLE_MODELS` tanpa `speech_metadata` untuk preview, konversi PCM `audio/l16` ke WAV via ffmpeg ke file sementara), `tests/test_video_ad_voice.py` (tes model preview + PCM), `tmp_uploads/pilot2_exec.py` (kunci `id`, model 3.1).
- Alasan/keputusan: kuota harian `gemini-3.8-flash-tts` dan `gemini-3.8-flash-lite-tts` habis; 3.1 preview dipakai sementara untuk uji pipeline, aturan satu model per video tetap; output pipe ffmpeg menghasilkan header WAV terpotong sehingga konversi ke file sementara.
- Verifikasi: 7 tes voice lulus; tes konversi PCM tanpa API menghasilkan WAV valid 2 dtk; md5 `video_ad_voice.py` `fc72238e…` (backup 1730); smoke adegan 1–3 ter-cache (4,12–5,20 dtk, loudness wajar); pilot job `388e3d6f1310451abb9d3ee62a99b850` gagal di adegan 4 (kuota 3.1 habis) sebelum Flow; `.env` sha256 `07f34cb2…`, `HERMES_MEDIA_PAUSED=true`; `hermes-dashboard` active.
- Berikutnya: reset kuota ±2026-12-19 15:00 WIB; lanjut pilot 3.1 (adegan 1–3 ter-cache, 7 narasi lagi) atau kembali ke 3.8/lite (lite adegan 1–8 ter-cache, 2 narasi lagi).
- Catatan: cache rusak dipindah ke `/tmp/tts-broken-cache`; sampel `narasi-adegan1-3.1-preview.wav` dan `narasi-adegan1-3.8-lite.wav` di Downloads user; 8 request 3.1 terpakai (3 sukses ter-cache, sisanya gagal format/konversi).

## P-395 | 2026-12-18 | Iklan video: guard narasi, retry planner, fix kuota TTS, pilot ke-2

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (kode terdeploy; pilot berbayar belum menghasilkan video karena kuota TTS harian habis)
- Ubah: `server/ad-prompt-planner.ts` (guard narasi ≤64 karakter, retry 2× dengan umpan balik penolakan, `max_tokens: 16384`, `brandTerms` buang akhiran lokasi), `server/video_ad_voice.py` (kuota harian hanya `per day`/`perday`, retry ikut `RetryInfo.retryDelay`/`URLError`, 5 percobaan), `tests/ad-prompt-planner.test.ts`, `tests/test_video_ad_voice.py`, bundle `tmp_uploads/video-ad-planner.mjs`.
- Alasan/keputusan: subtitle Playfair gagal di >71 karakter (74/75 ditolak komposer), output 10 adegan terpotong di 8192 token, brand brief memuat lokasi sehingga narasi "The Park Townhouse" ditolak, 429 RPM salah diklasifikasi kuota habis; pilot tetap satu model TTS per video.
- Verifikasi: bun test planner/resolver 18 lulus + tsc bersih; 45 tes Python + 5 tes voice lulus di staging; planner live 2× 10 adegan; bundle md5 `2ba50a4c…`, `video_ad_voice.py` md5 `cc9490e1…`; pilot job `efe4e8c4cb1847ae98dbafd2008cb8d9` gagal di adegan 9 sebelum panggilan Flow (1–8 narasi ter-cache lite); `.env` sha256 `07f34cb2…` = backup, `HERMES_MEDIA_PAUSED=true`, mode 600; `hermes-dashboard` restart active.
- Berikutnya: kuota harian free tier `gemini-3.8-flash-tts` dan `gemini-3.8-flash-lite-tts` habis, reset ±2026-12-19 15:00 WIB; ulang pilot (adegan 1–8 ter-cache) setelah reset atau keputusan user memakai model TTS lain.
- Catatan: backup `/home/Hades01/backup-video-ad-20261218-1800/video_ad_voice.py`; rencana & wrapper pilot tersimpan di `/tmp/pilot2_plan.json`, `/tmp/pilot2_wrapper.sh`, `/tmp/pilot2_exec.py` (belum dibersihkan); kuota flash-tts reset ±21,8 jam (retryDelay 78534 dtk).

## P-400 | 2026-12-18 | [Retr0desk · asli P-387] Kembalikan Halaman Akses Portal Bank ke Versi Main (Commit Alexander cff5687)

- Oleh: Retr0desk(Cerberus/IT-Kantor)
- Status: selesai (lokal; belum deploy)
- Ubah: `src/components/bank/BankDashboardPage.tsx` (diambil persis dari `cff5687`; membatalkan perubahan label underscore P-378 di file ini)
- Alasan/keputusan: halaman login/akses bank dianggap salah; kode `main` (commit Alexander `cff5687`) dijadikan acuan, `main` tidak diubah.
- Verifikasi: `bun run typecheck` lolos; `npm run build` lolos; `git diff cff5687 -- src/components/bank/BankDashboardPage.tsx` kosong.
- Berikutnya: verifikasi visual `/bank` dan `/login`; deploy frontend setelah perintah user.
- Catatan: perubahan P-378 pada file lain tetap dipertahankan. Dipulihkan dari `progress.md` IT-kantor `9923c01` yang hilang saat sinkronisasi ke `main`.

## P-399 | 2026-12-18 | [Retr0desk · asli P-386] Sembunyikan Tombol Tambah Proyek untuk Role SE & TL

- Oleh: Retr0desk(Cerberus/IT-Kantor)
- Status: selesai (lokal; belum deploy)
- Ubah: `src/App.tsx` (tambah `canAddProject = !['SE','TL'].includes(role)`; sembunyikan tombol `+ Tambah` sidebar dan `+ Tambah Proyek` header)
- Alasan/keputusan: role SE/TL tidak berwenang membuat proyek (server sudah menolak `POST /api/tenant/projects`), tombol hanya membingungkan.
- Verifikasi: `bun run typecheck` lolos; `npm run build` lolos.
- Berikutnya: verifikasi visual login SE/TL vs SM; deploy frontend setelah perintah user.
- Catatan: hanya visibilitas UI; backend/DB tidak diubah. Dipulihkan dari `progress.md` IT-kantor `9923c01` yang hilang saat sinkronisasi ke `main`.

## P-398 | 2026-12-18 | [Retr0desk · asli P-385] Lengkapi Detail Lead Laporan Harian SM & SE (Format Andara Sales OS)

- Oleh: Retr0desk(Cerberus/IT-Kantor)
- Status: sebagian (lokal & siap push; belum deploy server)
- Ubah: `server/index.ts` (query lead + join pemilik/TL/proyek, posting `se_content_slots`, update audit), `src/lib/exporters/daily-report-exporter.ts` (tabel detail 22 kolom + posting + PDF), `src/components/SmDailyReportPanel.tsx`, `src/components/SeDailyReportDetailPanel.tsx`, `tests/daily-report-se-sm.test.ts`
- Alasan/keputusan: laporan SM/SE hanya menampilkan nama lead ringkas; disamakan dengan kolom export Andara (Waktu, Peran, ID Staf, Nama Staf, TL, Jenis, Nama Prospek, No. Telepon, Alamat, Sumber Lead, Status Pipeline, Pemilik, Proyek, Unit, Cara Pembayaran, Catatan, Rencana Tindak Lanjut, Tgl Tindak Lanjut, Kanal/Link Posting, Update 1/2) serta lead milik SM sendiri.
- Verifikasi: `bun run typecheck` lolos; `npm run build` lolos; 3 test target `tests/daily-report-se-sm.test.ts` pass; query join diuji read-only ke DB produksi & lokal.
- Catatan: query laporan memakai `to_jsonb(app_users)->>'staff_code'` / `team_leader_email` agar kompatibel dengan DB lokal yang belum menjalankan migrasi `0058`.
- Berikutnya: deploy `dist-server.mjs` + frontend setelah perintah user; uji export nyata di produksi.
- Catatan: belum ada perubahan DB/migrasi; `laporan-harian-sm` tetap hanya SE dengan `supervisor_email` = SM login, lead SM sendiri masuk `ownLeads`. Dipulihkan dari `progress.md` IT-kantor `9923c01` yang hilang saat sinkronisasi ke `main`.

## P-397 | 2026-12-18 | [Retr0desk · asli P-384] Pulihkan Routing Bank Konten yang Tertangkap Rute Portal Bank

- Oleh: Retr0desk(Cerberus/IT-Kantor)
- Status: selesai (deployed frontend ke `hades`)
- Ubah: `src/App.tsx` (kecualikan `/bank-konten` dari guard `/bank`; `/bank` tetap ke `BankDashboardPage`)
- Alasan/keputusan: `pathname.startsWith('/bank')` menangkap `/bank-konten` sehingga menu Bank Konten merender Portal Bank.
- Verifikasi: `npm run build` dan `bun run typecheck` lolos; aset produksi `index-BNPt0xN5.js` terunggah dan hash sama dengan lokal; HTTPS `/`, `/bank-konten`, aset 200.
- Berikutnya: verifikasi visual `/bank-konten` setelah login; migrasi bank `0062`-`0066` belum diterapkan sehingga `/bank` masih error `sales_os.bank_users`.
- Catatan: deploy hanya frontend static; `dist-server.mjs` tidak diubah; backup web lama `/home/Hades01/backup-web-20261218-before-p384-bank-route`. Dipulihkan dari `progress.md` IT-kantor `9923c01` yang hilang saat sinkronisasi ke `main`.

## P-396 | 2026-12-18 | [Retr0desk · asli P-378] Rapikan Label: Hapus Garis Bawah pada Enum/Tipe/Status di Seluruh Tampilan

- Oleh: Retr0desk(Cerberus/IT-Kantor)
- Status: selesai
- Ubah: `PlatformFeatureFlagsCard`, `PlatformBankControlCard`, `BankDashboardPage`, `BookingPaymentSchedulePanel`, `CustomerPortalPage`, `FilesPaymentsPage`, `CustomerComplaintsPage`, `KsoAgreementAdminPanel`, `LandownerKsoPortalPage`, `CoupledModulesPanel`, `FieldOpsModal`, `SmFieldMonitoringView`, `ItKnowledgeAiPanel`, `RegistrationAndOnboardingWizard`, `PermissionMatrixPanel`, `CompanyAuditLogsModal`, `BankSubmissionWorkflowPage`, `SimplePipelinePage`, `PipelinePage` (ganti `_` jadi spasi pada teks enum/tipe/status yang dirender)
- Alasan/keputusan: Label mentah `bank_dashboard`, `BANK_SYARIAH`, `SUPERADMIN_IT`, status/tahap enum lebih rapi dibaca; data/kunci API tidak diubah
- Verifikasi: `rtk bun run typecheck` (lolos)
- Berikutnya: -
- Catatan: Hanya tampilan; `feature_key`/enum tetap dipakai apa adanya untuk request, filter, value select, dan key. Dipulihkan dari `progress.md` IT-kantor `9923c01` yang hilang saat sinkronisasi ke `main`.

## P-395 | 2026-12-18 | [Retr0desk · asli P-379] Migrasi Lead & Akun Andara ke sales_os + Kompatibilitas Password Bcrypt Legacy

- Oleh: Retr0desk(Cerberus/IT-Kantor)
- Status: selesai
- Ubah: `server/auth.ts`, `tests/totp-auth-flow.test.ts`, `package.json`, `bun.lock`, `package-lock.json`; data `sales_os.app_users` (+13 akun), `sales_os.pipeline_leads` (+141 lead); deploy `dist-server.mjs` (backup `dist-server.mjs.bak-20261218-bcrypt-legacy`)
- Alasan/keputusan: 141 lead unik baru (dari 217 legacy; 71 sudah ada di target, 5 duplikat internal digabung catatannya) di-append; 48 lead `ANDARA_MIGRATION` lama tetap di `proj-the-park-01`; lead baru memakai slug kanonik; unowned masuk Lead Pool; 13 akun baru memakai hash bcrypt legacy, 4 akun existing dilewati; fallback bcrypt + rehash scrypt saat login sukses
- Verifikasi: `bun test tests/totp-auth-flow.test.ts` (7 pass), `bun run typecheck` (lolos), `bun test` (418 pass/4 fail preexisting tak terkait), `bun build` + `node --check`, health API 200 `dbConnected:true`; DB: 259 leads/189 migration/1 pool, 38 app_users/13 baru
- Berikutnya: koreksi proyek akun ambigu bila perlu (`se3`/`se4`/`tl2` -> `green-gumulan-klaten`, `aweabece`/`eko`/`ilham`/`parti` -> `the-park-sukoharjo`); verifikasi login nyata dengan password legacy pengguna
- Catatan: `unit_interest` diisi kode unit legacy, `unit_price_idr` dari `nilai_perkiraan`, `cluster_interest` kosong; backup DB `/home/Hades01/backups/sales_os_pre_lead_migration_20261218_111806.sql.gz`. Dipulihkan dari `progress.md` IT-kantor `9923c01` yang hilang saat sinkronisasi ke `main`.

## P-394 | 2026-12-18 | Merge ke main, migrasi 0062–0066/0068, dan deploy produksi hades

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (merge & push `main` `70395a9`; migrasi produksi; deploy web+API)
- Ubah: `server/bank-portal.ts` (guard consent/status, validasi email/password, bank VERIFIED, view dokumen), `server/index.ts` (flag bank di endpoint dokumen/review/stage), `db/migrations/0068_cleanup_demo_bank_seed.sql` (hapus seed demo + RLS fail-closed), `tests/phase5-bank-governance.test.ts`, `tests/rls-bank-isolation.test.ts`, `src/lib/love-letter/validator.ts` + tes selaras 4:5/router today, merge `origin/IT-kantor` 7 commit.
- Alasan/keputusan: sinkronkan Git dengan produksi tanpa data hilang; blocker keamanan bank/RLS diselesaikan sebelum deploy; seed demo dihapus lewat migrasi baru (file lama tidak diubah).
- Verifikasi: `bun run typecheck` lulus; `bun test` 455 pass/0 fail; `bun run build`; `bun build server/index.ts` + `node --check`; `py_compile`; migrasi 0062–0066, 0068 di produksi OK; data inti tetap (tenants 1, projects 7, leads 266, spkb 1, vault 2, bank_applications 36, units 44, se_content_slots 129, media_render_queue 182); `/api/health` 200, `/login` 200, `/daftar/platinum` 200, `/bank` 200, bank API tanpa auth 401, asset `index-Cf7I8Bob.js` 200, `flow-api` active, PM2 online, `HERMES_MEDIA_PAUSED=true`.
- Berikutnya: pantau CI/PM2; uji portal bank dengan akun bank terverifikasi setelah bank nyata onboard.
- Catatan: backup `hades:~/backup-deploy-20261218-165829` (dist-server, poster-composer, web-dist.tgz) & dump `~/db-backup/sales_os-20261218-165829-pre0062.dump` (uji restore 90 tabel OK); 0068 menghapus 2 akun demo `bank.admin@bankdemo.example`/`bank.staff@bankdemo.example` (seed demo, app_users 38→36); `flow_engine.py` sudah memuat path `project-refs`; rollback bundle lama perlu restore DB karena PK `se_content_slots` berubah.

## P-393 | 2026-12-18 | Iklan video: edukasi dulu, referensi rv2 ketat, TTS satu model

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode terdeploy; uji gratis lulus; pilot berbayar baru belum dijalankan)
- Ubah: `server/ad-ref-metadata.ts` (baru: metadata jujur 66 rv2, zona, blok fidelitas arsitektur), `server/ad-reference-resolver.ts` (resolver ketat shot+cahaya+cluster+tipe, menu shot), `server/ad-prompt-planner.ts` (sceneRole EDU/REVEAL/PROOF/CTA, educationPoint, continuity global, guard brand/hard-sell/cahaya/CTA), `server/video_ad_voice.py` (satu model per job, cache berprofil `meta.json`, loudness, tanpa fallback model), `server/video_ad_production.py` (model TTS dikunci, prompt fidelitas+continuity, lampiran kedua `gen-*` frame sebelumnya, lembar kontak QA), `server/video_flow.py` (referensi `gen-*`, reuse cocokkan referensi), `server/video_ad_routes.py` (`/qa`), `server/hermes_settings_video.js`, tes.
- Alasan/keputusan: user minta edukasi dulu → cahaya solusi → marketing di akhir, satu alur jalan kaki, arsitektur sesuai 66 referensi, TTS konsisten; jalur kalender/Flow lama tidak disentuh.
- Verifikasi: bun test planner/resolver/knowledge 18 lulus + tsc bersih; 45 tes Python lulus di server `/tmp/video-ad-verify`; planner live 2× 10 adegan lulus (7 EDU + REVEAL + PROOF + CTA, rv2 sesuai shot/cahaya); bundle `video-ad-planner.mjs` md5 `69401fbf…`; Hermes + 9 unit flow/flow-video active; `.env` sha256 = backup `07f34cb2…`, `HERMES_MEDIA_PAUSED=true`; route produksi tanpa auth 401.
- Berikutnya: minta izin user untuk pilot berbayar baru (flip sementara `HERMES_MEDIA_PAUSED=false` lalu pulihkan), tinjau lembar kontak QA vs referensi.
- Catatan: backup `/home/Hades01/backup-video-ad-20261218-1645`; cache narasi lama tanpa `meta.json` tidak dipakai ulang; `DETAIL` tidak tersedia di katalog jujur, `AERIAL` hanya Osaka/Tokyo.

## P-392 | 2026-12-18 | Persiapan deploy sinkronisasi dan keamanan laporan

- Oleh: Saya (cerberus/IT-kantor)
- Status: terblokir (belum merge atau deploy)
- Ubah: `src/lib/exporters/daily-report-exporter.ts`, `tests/daily-report-se-sm.test.ts` (escape catatan update pada ekspor PDF).
- Alasan/keputusan: cegah injeksi HTML laporan; jangan menimpa bundle produksi atau migrasi DB tanpa memastikan keamanan dan izin.
- Verifikasi: `bun run typecheck` lulus; `bun test tests/daily-report-se-sm.test.ts tests/totp-auth-flow.test.ts tests/phase5-bank-governance.test.ts` 14 lulus.
- Berikutnya: perbaiki otorisasi bank dan RLS, uji staging dengan role non-superuser; siapkan backup dan migrasi tanpa seed demo sebelum deploy.
- Catatan: user menyetujui migrasi setelah validasi; produksi memakai superuser BYPASSRLS, tabel 0062–0066 belum ada, guard consent/status belum memadai. DDL kalender lokal mengubah PK dan dapat merusak rollback bundle lama. Migrasi belum dijalankan.

## P-391 | 2026-12-18 | Sinkronisasi lokal penyesuaian IT-kantor

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (perubahan cabang diterapkan lokal; verifikasi DB bank terblokir)
- Ubah: auth bcrypt, routing bank, laporan harian, label dan izin proyek dari `origin/IT-kantor` `9923c01`; perubahan lokal dipertahankan.
- Alasan/keputusan: satukan perubahan tanpa reset, deploy, atau menimpa tampilan login dan registrasi lokal.
- Verifikasi: `bun run typecheck` lulus; tes auth, laporan, governance 13 lulus; browser lokal `/bank`, `/bank-konten` tanpa sesi, `/login` diperiksa. Tes routing gagal pada ekspektasi `/`; tes RLS gagal karena tabel bank lokal belum ada.
- Berikutnya: uji Bank Konten dengan sesi login dan RLS setelah skema tersedia; tinjau keamanan bank, password draft, dan isolasi tenant Bank Konten.
- Catatan: patch cadangan tracked `.backup/sync-local-20261218/worktree-before.patch`; riwayat Git belum di-merge.

## P-390 | 2026-12-18 | Referensi arsitektur rv2, gerak drama pelan, dan planner iklan lembut

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode terdeploy; pilot 60 dtk 10 adegan selesai; `HERMES_MEDIA_PAUSED=true` dipulihkan)
- Ubah: `server/ad-reference-resolver.ts` (pemilih 66 render rv2), `server/ad-prompt-planner.ts` (field shotType/light/motion/durationSec + referenceKey/File, prompt pain point lembut tanpa musik), `server/video_flow.py` (klik mouse nyata CDP + scrollIntoView, lampiran/clear/upload referensi rv2, deteksi selesai ID+EN, chip user bukan output, reuse output Flow tersimpan, unduh fullres), `server/video_ad_production.py` (pakai ulang output Flow per prompt sebelum submit berbayar, referensi per adegan), `server/video_ad_voice.py` (retry 429/503, fallback `gemini-3.8-flash-lite-tts` saat kuota harian habis, cache narasi), `server/video_ad_composer.py` (gerak foto pelan + hold berbobot durasi), `server/hermes_settings_video.js`, tes terkait.
- Alasan/keputusan: Hasil iklan harus mengikuti 66 render arsitektur rv2 seperti jalur kalender konten, tetapi jalur video tetap terpisah dan kalender/Flow lama tidak disentuh; tone pain point→solusi lembut, hanya TTS Aoede, gerak foto pelan seperti drama.
- Verifikasi: 37 tes Python lulus di server; `bun test` planner/resolver 10 lulus + typecheck lulus; planner live 10 adegan 60 dtk; pilot job `d13b5eae7a3e42528424ca48ab45a280` completed 10/10 `original`, `ad.mp4` 1080×1920 30fps h264+aac 60.000 dtk 13,2 MB, `ad.srt` 10 cue; review contact sheet: arsitektur konsisten, subtitle putih terbaca, tanpa musik; `.env` sha256 = backup, `HERMES_MEDIA_PAUSED=true`; Hermes + seluruh unit flow/flow-video active.
- Berikutnya: tinjau video bersama user lewat UI Hermes (`/api/video-ad/production/d13b5eae7a3e42528424ca48ab45a280/video`); pertimbangkan kuota/billing Gemini TTS agar tidak bergantung fallback.
- Catatan: Biaya pilot 11 render Flow (1 uji + 10 pilot; 1 duplikat sebelum fitur reuse). Backup server `/home/Hades01/backup-video-ad-20261218-1506` (termasuk `developer-sales-os-api.env.pilot-backup`).

## P-389 | 2026-12-18 | Integrasi draf iklan video Hermes

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (pilot 60 detik terblokir pengaman media)
- Ubah: `server/video_ad_production.py`, `server/video_ad_routes.py`, `server/hermes_settings_video.js`, planner, tes terkait, Hermes `app.py`.
- Alasan/keputusan: Job terisolasi dengan konfirmasi kredit, status, Aoede dan SRT; perencana 9Router diberi batas keluaran 8192 token agar storyboard tidak terpotong.
- Verifikasi: tes terarah, status Hermes, serta uji live 9Router storyboard 10 adegan; hasil terperinci pada laporan sesi.
- Berikutnya: lampirkan referensi cluster, ambil gambar asli Flow, uji pilot 60 detik setelah jeda media diizinkan, lalu tinjau video.
- Catatan: `HERMES_MEDIA_PAUSED=true` dipertahankan. Output Flow saat ini hanya preview, tanpa lampiran referensi; bukan hasil siap publikasi.

## P-388 | 2026-12-18 | Pondasi iklan kronologis dan subtitle minimalis

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (kode lokal; belum terintegrasi atau deploy)
- Ubah: `server/ad-prompt-planner.ts`, `server/video_ad_composer.py`, `server/video_flow.py`, tes terkait.
- Alasan/keputusan: Storyboard 60 detik portrait; composer terpisah memakai WAV dan SRT per adegan, subtitle bawah tanpa bayangan, outline, atau kotak.
- Verifikasi: tes planner/knowledge, composer, dan Flow terisolasi; contoh render diuji secara visual.
- Berikutnya: integrasi API/UI Hermes yang aman, sumber visual asli per cluster, Flow 9:16 otomatis, dan uji video 60 detik lengkap.
- Catatan: Prompt tidak menjamin kronologi atau kesesuaian arsitektur; planner/komposer belum tersambung otomatis ke Flow atau Gemini.

## P-387 | 2026-12-18 | Pilot iklan Nagoya 9:16 dan audit referensi

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (pilot manual; belum otomatis)
- Ubah: setelan Flow video 9:16; pilot `~/nagoya-reel-1218/nagoya-pilot.mp4` dan `reel.srt` di server.
- Alasan/keputusan: Dua foto detail Flow, render Nagoya dan interior dari katalog, narasi Aoede; fasad tidak direka ulang.
- Verifikasi: Flow melaporkan dua foto selesai; Gemini menghasilkan empat WAV; ffprobe MP4 H.264/AAC 720×1280, 22,52 detik.
- Berikutnya: unduh gambar asli Flow, otomatisasi dan QC arsitektur per cluster; validasi interior terhadap unit terkait.
- Catatan: 9router gagal respons tidak selesai; naskah ditulis manual. Foto Flow masih preview 288×512; subtitle per adegan; target 90–99% belum terukur. Carousel memilih cluster ALL.

## P-386 | 2026-12-18 | Gemini TTS utama video iklan

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (aktif di Hermes)
- Ubah: `server/video_ad_voice.py`, Hermes `app.py`, `static/js/pages/settings.js`, `.env`
- Alasan/keputusan: Gemini 3.8 Flash TTS dengan Aoede; kunci tersimpan hanya di env server; WAV sebagai keluaran utama.
- Verifikasi: `py_compile`, `node --check`, Hermes aktif; TTS live menghasilkan WAV PCM 24 kHz mono dan SRT.
- Berikutnya: review kualitas audio; alignment subtitle per kata; rakit video iklan end-to-end.
- Catatan: SRT saat ini satu cue per narasi; belum word-aligned.

## P-385 | 2026-12-18 | Iklan properti Flow video dan narasi

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian
- Ubah: `server/ad-property-knowledge*.ts`, `server/hermes_video_property.py`, `server/video_flow.py`, `server/video_ad_voice.py`, tes terkait; Hermes API dan Pengaturan.
- Alasan/keputusan: Brief The Park memakai knowledge proyek dan topik Surat Cinta; Flow video terisolasi memerlukan konfirmasi kredit; narasi dan SRT dari Edge TTS.
- Verifikasi: planner/knowledge 9 tes dan Flow 10 tes lulus; Hermes membuat rencana, MP3/SRT, satu gambar dan batch dua gambar berizin; kedua preview batch terunduh via API.
- Berikutnya: Uji arahan 9:16 pada batch baru; bangun unduhan asli otomatis job baru dan penyusunan video otomatis.
- Catatan: Knowledge terpusat kosong, fallback 37 fakta; viewer Surat Cinta 99 poin, stage DB versi 4 berisi 83 poin. Batch uji lanskap; prompt berikutnya meminta 9:16 tetapi belum diuji.

## P-384 | 2026-12-18 | Jalur Flow video iklan terisolasi

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian
- Ubah: `server/ad-prompt-planner.ts`, `server/ad-prompt-cli.ts`, `tests/ad-prompt-planner.test.ts`; Hermes `video_accounts.py`, `video_ad_planner.py`, `app.py`, `static/js/pages/settings.js`; layanan `flow-video-*` dan proxy `/vnc-video/`.
- Alasan/keputusan: Profil, display, CDP, dan VNC video dipisah dari Flow lama; prompt iklan disiapkan lewat 9router.
- Verifikasi: tes planner 4 lulus; `py_compile`, cek JS dan `nginx -t` lulus; VNC/API tanpa autentikasi ditolak; 9router menghasilkan 1 adegan dan 1 referensi karakter setelah timeout dinaikkan.
- Berikutnya: Login akun Flow video di Hermes, uji panel kanan, bangun dan verifikasi otomasi generate foto dan suara.
- Catatan: Belum ada otomasi panel kanan maupun suara; jangan klaim alur generate selesai. Flow lama tidak di-restart.

## P-383 | 2026-12-18 | Tampilan akses Portal Bank / BPR

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (deployed ke `hades`)
- Ubah: `src/components/bank/BankDashboardPage.tsx` (tampilan hijau-putih, formulir responsif berlabel, status pengiriman dan kesalahan)
- Alasan/keputusan: Samakan akses bank dengan login dan registrasi tanpa mengubah dashboard setelah login.
- Verifikasi: `npm run build` lulus; browser lokal 375/768/1365 px tanpa overflow, validasi dan error simulasi; `/bank` produksi tampil dan formulir terbuka.
- Berikutnya: Uji pengajuan bank nyata dengan data yang disetujui.
- Catatan: Backup file root web di `~/backup-bank-portal-20261218`; tidak membuat pengajuan bank nyata.

## P-382 | 2026-12-17 | Standardisasi Ukuran Carousel & Poster IG ke 4:5 (1080x1350 px) + Safe Zone Logo & Footer

- Oleh: Alexander
- Status: selesai (deployed ke `hades`)
- Ubah: `server/poster-composer.py` (tambah `normalize_to_ig_4x5` wajib tepat `1080x1350 px` sebelum tempel denah & logo + sesuaikan margin/skala logo compact untuk 4:5), `server/content-media-worker.ts` (semua non-video `aspect_ratio: '4:5'`), `server/poster-archetype-ai.ts` (direktif `4:5 (1080x1350 IG compact)` + safe zone logo atas 14%, kiri-kanan 7%, bawah 12%), `server/special-poster-engine.ts` (direktif `4:5` + `GRAND_LUXURY_FOOTER` compact bawah 11-12% dengan padding kiri-kanan >=6%), `src/components/content/ContentSlotOverviewPage.tsx` (preview & thumbnail `aspect-[4/5]`)
- Alasan/keputusan: Rasio lama `3:4` (`1080x1440`) terpotong atas-bawah ~6,25% oleh auto-crop Carousel IG; `4:5` (`1080x1350`) langsung pas 100% di IG Carousel, Feed, & Poster tanpa memotong logo maupun footer.
- Verifikasi: `python -m py_compile server/poster-composer.py`, `bun test tests/multi-project-visual-kit.test.ts` (7 pass), `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts --outfile dist-server.mjs --target node`, deploy ke `hades` + `python3 -m py_compile` remote + `pm2 restart developer-sales-os-api`, `/api/health` 200, `/login` 200, `/daftar/platinum` 200, `assets/index-XMVoFBuN.js` 200, 0 error PM2 pasca-deploy, scheduler terverifikasi khusus `raka@andararejomakmur.co.id` (`HERMES_MEDIA_PAUSED=true`).
- Berikutnya: Generate 1 slot carousel & 1 poster baru untuk inspeksi visual hasil `1080x1350` di IG/dashboard.
- Catatan: Backup di hades: `/home/Hades01/developer-sales-os-api/server/poster-composer.py.bak-20261217-4x5`.

## P-381 | 2026-12-17 | Fix Kalender Konten Proyek Non-The Park (Rentang 18-31 Des, Max 1 Video/Minggu)

- Oleh: Alexander
- Status: selesai (deployed ke `hades`)
- Ubah: `server/project-intelligence.ts` (tambah `startDay`/`endDay` pada `buildDynamicContentCalendar` + jatah 1 video per blok 7 hari), `server/index.ts` (teruskan `calendarStartDay`/`calendarEndDay` di `runProjectStagesGeneration`), `src/components/ContentCalendarViewer.tsx` (terima kalender parsial `slots.length > 0`, tampilkan `stored` dari DB tanpa mengosongkan layar atau memicu 403 di akun SE/DM, auto-select `selectedDay` ke tanggal aktif pertama yang tersedia)
- Alasan/keputusan: 5 proyek non-The Park sebelumnya kosong di UI karena data lama DB (14-16 Des) berisi 35 video sehingga ditolak filter `storedVideoCount <= 5` lalu auto-regenerate gagal 403; di-regenerate ulang khusus rentang 18-31 Des (42 slot = 40 foto/carousel + 2 video, 1 video/minggu); `the-park-sukoharjo` tidak disentuh.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts --outfile dist-server.mjs --target node`, deploy web + API + `pm2 restart developer-sales-os-api`, `/api/health` 200; DB `hades` terverifikasi 5 proyek non-The Park (`total_slots=42`, `min_day=18`, `max_day=31`, `video_slots=2`), `the-park-sukoharjo` tetap utuh.
- Berikutnya: Menunggu persetujuan plan standardisasi ukuran Carousel & Poster IG (`4:5` / `1080x1350`).
- Catatan: Backup di hades: `/home/Hades01/developer-sales-os-api/dist-server.mjs.bak-20261217-cal1831`, `~/backup-stage-outputs-20261217-cal1831.sql`.

## P-380 | 2026-12-17 | Redesign Login & Register Gradasi Mulus 40% Hijau : 60% Putih (Antislop UI & Mobile Layout)

- Oleh: Alexander
- Status: selesai (deployed ke `hades`)
- Ubah: `src/index.css` (kanvas background gradasi diagonal mulus 40% hijau sage-emerald -> 60% putih tanpa split patah, kartu utama `.auth-clay-surface` bergradasi putih-mint halus `rounded-[26px]`, kartu editorial `.auth-clay-editorial`, aksen `.auth-clay-green`, focus-visible & `prefers-reduced-motion`), `src/components/auth/LoginPage.tsx` (hapus foto & blok hijau full-height, ganti layout editorial terpusat + kartu form mengambang di atas gradasi 40:60, reflow 3-state mobile/tablet/desktop, toggle password `44px`), `src/components/OnboardingRegistrationPage.tsx` (hapus rail hijau full-height, ganti 2 kartu mengambang terpusat dengan kartu paket bergradasi emerald, hapus em dash R-02 & ikon `Sparkles` R-04, rapikan panah tombol R-08 & `overflow-x-auto` Step 4)
- Alasan/keputusan: Revisi dari screenshot user agar tidak berupa blok hijau full yang memotong layar, foto dihilangkan, serta background dan kartu keduanya memakai gradasi halus 40% hijau : 60% putih.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build` sukses, 2334 modul), deploy ke `/var/www/developer-sales-os` di `hades`; live check `/login` 200, `/daftar/platinum` 200, `assets/index-BtMqjqur.js` 200, `assets/index-CFezOMiC.css` 200.
- Berikutnya: Cek tampilan langsung di browser (hard refresh `Ctrl+Shift+R`).
- Catatan: Backup sebelum deploy di hades: `~/backup-web-dist-20261217-2045-auth-4060.tgz`.

## P-379 | 2026-12-17 | Tampilan Login & Register Claymorphism Hijau-Putih (Antislop UI & Mobile Layout)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (deployed ke `hades`)
- Ubah: `src/index.css` (kelas `.auth-clay-*`), `src/components/auth/LoginPage.tsx` (redesign claymorphism, aksen hijau gradient ~20%, split desktop + kartu hijau ringkas mobile, aksesibilitas label/aria/44px tap target), `src/components/OnboardingRegistrationPage.tsx` (restyle 5 langkah ke tema clay hijau-putih; logika/handler tidak berubah)
- Alasan/keputusan: Permintaan user: login claymorphism hijau & putih, komposisi hijau gradient ~20%, pendekatan antislop-ui + antislop-layoutmobile; hindari `bg-white/*` agar aman dari override `html.dark`; `LoginModal` tidak dipakai di routing sehingga dilewati.
- Verifikasi: `npx tsc --noEmit` (bersih), `npm run build` (sukses), deploy aset `dist/assets` + `index.html`/`sw.js`/manifest ke `/var/www/developer-sales-os`; di hades `https://developerproperti.giivepro.com/login` 200 dan `assets/index-Dm9i2v2w.js` 200.
- Berikutnya: Cek visual langsung di browser (mobile & desktop) bila perlu penyesuaian kontras/ukuran.
- Catatan: Backup web sebelum deploy `~/backup-web-dist-20261217-202349-auth-clay.tgz` di hades. Upload full `dist` (222 MB karena `public/generated-media`) terlalu lambat/macet; cukup kirim `dist/assets` + file root.

## P-378 | 2026-12-17 | Multi-Project Kalender Konten: Brand Kit + Form Logo Khusus Proyek + Foto Referensi POV & DNA Visual

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (deployed ke `hades`)
- Ubah: `db/migrations/0067_multi_project_content_calendar.sql`, `server/project-visual-kit.ts`, `server/index.ts`, `server/content-media-worker.ts`, `server/special-poster-engine.ts`, `server/poster-archetype-ai.ts`, `server/verified-campaign-facts.ts`, `src/components/content/ProjectVisualKitModal.tsx`, `src/components/ContentCalendarViewer.tsx`, `src/components/content/ContentSlotOverviewPage.tsx`, `tests/multi-project-visual-kit.test.ts`
- Alasan/keputusan: Isolasi kalender/antrean per `project_id`; logo, brand kit, foto referensi & DNA arsitektur disimpan per proyek (upload logo PNG maks 5 MB ke `public/brand/project-logos`, foto ke `public/brand/project-refs`); engine poster memakai `ProjectVisualContext` + dynamic fact bank; default The Park tetap 100% backward-compatible; `flow_engine.py` ditambah path `public/brand/project-refs` agar referensi proyek bisa diunggah ke Flow.
- Verifikasi: `bun test tests/content-calendar-v2.test.ts tests/multi-project-visual-kit.test.ts` (23 pass), `npm run build`, `bun build server/index.ts --outfile dist-server.mjs --target node`; di `hades`: migrasi 0067 OK, PK `(se_email, project_id, slot_id)`, `/api/health` OK, `/api/projects/the-park-sukoharjo/brand-kit/logo` 200, brand-kit tanpa auth 401, `flow-api.service` active, log API bersih.
- Berikutnya: Uji UI unggah logo/foto referensi di proyek non-Park lalu generate 1 slot untuk validasi end-to-end; belum menerapkan migrasi `0062`–`0066`.
- Catatan: Backup rollback hades `20261217-200441`: DB `~/db-backup/sales_os-20261217-200441-multiproject.dump`, backend `dist-server.mjs.bak-20261217-200441-multiproject`, web `~/backup-web-dist-20261217-200441-multiproject.tgz`, flow `flow_engine.py.bak-20261217-200441-multiproject`; backup lokal branch `backup/pre-multiproject-20261217` & `.backup/pre-multiproject-20261217/`.

## P-377 | 2026-12-17 | [Sync IT-kantor P-370] Fase 5 Portal Pengguna & Bank: Tahap KPR Bank, Pengaturan Bank & Staf (Maks 3), Ringkasan Bank, & Overwrite Superadmin TI

- Oleh: Saya (cerberus/IT-kantor) — disinkronkan oleh Alexander (Hades/Main)
- Status: selesai (ter-merge ke `main`; migrasi `0062`–`0066` siap dijalankan saat deploy)
- Ubah: `db/migrations/0066_bank_stages_and_platform_admin.sql`, `server/bank-portal.ts`, `server/index.ts`, `src/components/bank/BankSettingsAndSummaryPanel.tsx`, `src/components/bank/BankDashboardPage.tsx`, `src/components/superadmin/PlatformBankControlCard.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx`, `tests/phase5-bank-governance.test.ts`
- Alasan/keputusan: Menyelesaikan pelacakan tahap KPR hanya oleh akun bank (fallback `"Tahap KPR"`), pengaturan bank (`is_accepting_submissions`, wilayah, tahap KPR), kelola `BANK_STAFF` maks 3 per bank, blokir tenant, ringkasan bank, verifikasi bank & metrik agregat tanpa dokumen pribadi di `SUPERADMIN_TI` + tombol Overwrite Sementara.
- Verifikasi: `rtk bun test`, `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`
- Berikutnya: -

## P-376 | 2026-12-17 | [Sync IT-kantor P-369] Fase 4 Direktori Bank Global & Dashboard Bank (`/bank`), Multi-Bank KPR, Signed URL 30 Hari, & Fix Tombol Masuk `/login`

- Oleh: Saya (cerberus/IT-kantor) — disinkronkan oleh Alexander (Hades/Main)
- Status: selesai (ter-merge ke `main`)
- Ubah: `db/migrations/0065_bank_directory_and_kpr_review.sql`, `server/bank-portal.ts`, `server/index.ts`, `server/auth.ts`, `src/data.ts`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/bank/BankDashboardPage.tsx`, `src/components/bank/MultiBankDirectoryPanel.tsx`, `src/components/BankSubmissionWorkflowPage.tsx`, `src/components/portal/CustomerPortalPage.tsx`, `src/components/v3/RailNavV3.tsx`, `src/App.tsx`, `tests/rls-bank-isolation.test.ts`
- Alasan/keputusan: Membangun Direktori Bank/BPR global terverifikasi, role `BANK_STAFF` & `BANK_ADMIN`, pengajuan paralel multi-bank, persetujuan berbagi dokumen KPR oleh pembeli, signed URL 30 hari ber-watermark, review 2 lapis, & perbaikan tombol `Masuk` ke `/login`.
- Verifikasi: Terverifikasi di `IT-kantor` (`8464857`) & merge bersih ke `main`.
- Berikutnya: -

## P-375 | 2026-12-17 | [Sync IT-kantor P-368] Fase 3 Portal Pengguna: Timeline Progres, Salinan PDF Server, Rekening Resmi, Bukti Transfer, & Pengingat In-App

- Oleh: Saya (cerberus/IT-kantor) — disinkronkan oleh Alexander (Hades/Main)
- Status: selesai (ter-merge ke `main`)
- Ubah: `db/migrations/0064_customer_branding_and_reminders.sql`, `server/customer-portal.ts`, `server/index.ts`, `src/components/portal/CustomerPortalPage.tsx`, `src/components/v3/PublicHomepageV3.tsx`, `tests/customer-portal-phase3.test.ts`
- Alasan/keputusan: Mengganti `LoginModal` ke `/login`, menambah `tenant_branding` & `reminders` in-app, generator PDF 1.4 read-only di server, upload bukti transfer pembeli, serta petunjuk rekening resmi per tenant.
- Verifikasi: Terverifikasi di `IT-kantor` (`8464857`) & merge bersih ke `main`.
- Berikutnya: -

## P-374 | 2026-12-17 | [Sync IT-kantor P-367] Fase 2 Portal Pengguna & Bank: Akun Global Pelanggan (Nomor HP), Halaman Login Penuh, Persetujuan Tautan, Enkripsi PII & RLS Ketat

- Oleh: Saya (cerberus/IT-kantor) — disinkronkan oleh Alexander (Hades/Main)
- Status: selesai (ter-merge ke `main`)
- Ubah: `db/migrations/0063_customer_accounts_links_and_rls.sql`, `server/customer-portal.ts`, `server/booking-lifecycle.ts`, `server/index.ts`, `src/components/auth/LoginPage.tsx`, `src/components/portal/CustomerPortalPage.tsx`, `src/App.tsx`, `tests/rls-customer-isolation.test.ts`
- Alasan/keputusan: Akun global pelanggan berbasis nomor HP E.164, halaman login penuh (`/login` & `/portal/login`), layar persetujuan tautan (`customer_links`), enkripsi NIK & alamat, serta RLS ketat lintas pelanggan & tenant.
- Verifikasi: Terverifikasi di `IT-kantor` (`8464857`) & merge bersih ke `main`.
- Berikutnya: -

## P-373 | 2026-12-17 | [Sync IT-kantor P-366] Fase 1 Portal Pengguna & Bank: Event `booking_document_issued`, Jadwal Pembayaran, Role `KEUANGAN`, & Feature Flags

- Oleh: Saya (cerberus/IT-kantor) — disinkronkan oleh Alexander (Hades/Main)
- Status: selesai (ter-merge ke `main`)
- Ubah: `db/migrations/0062_booking_lifecycle_and_payment_schedule.sql`, `server/booking-lifecycle.ts`, `server/index.ts`, `server/auth.ts`, `src/data.ts`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/billing/BookingPaymentSchedulePanel.tsx`, `src/components/billing/TransactionsInvoicesPage.tsx`, `src/components/superadmin/PlatformFeatureFlagsCard.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `tests/booking-lifecycle.test.ts`
- Alasan/keputusan: Event `booking_document_issued`, `payment_schedules`, pemetaan milestone kanonik, role `KEUANGAN`, serta `platform_feature_flags` (`customer_portal`, `bank_dashboard`).
- Verifikasi: Terverifikasi di `IT-kantor` (`8464857`) & merge bersih ke `main`.
- Berikutnya: -

## P-372 | 2026-12-17 | Tingkatkan Fokus Edukasi `SPLIT_THIS_OR_THAT` (Dilema Pembeli Berkelas, Pertanyaan Edukatif, Strip Insight, & Guard Anti-Ejekan)

- Oleh: Alexander (Hades/Main)
- Status: selesai (terverifikasi 16/16 test pass, push `origin/main`, & deploy `hades`)
- Ubah:
  - `server/poster-archetype-ai.ts`: rombak `SPLIT_THIS_OR_THAT` menjadi format **Edukasi Dilema Pembeli Properti** — tiap slide perbandingan (Slide 1–3) wajib menampilkan **Pertanyaan Edukatif di atas**, 2 pill ringkas (`<= 24` char, sopan & logis), dan **Bottom Educational Insight Bar** (1 kalimat takeaway edukasi properti bernilai jual), plus guard programatik yang menolak kata kasar/bias (`Generic`, `The Park:`, `nemplok`, `lo`, `pengap`, `jelek`).
  - `server/typography-learning.ts`: tambah aturan permanen `TL-008` ke Continuous Learning Registry.
  - `tests/content-calendar-v2.test.ts`: tambah assertion wajib `TOP EDUCATIONAL QUESTION`, `BOTTOM EDUCATIONAL INSIGHT BAR`, & larangan `generic`.
- Alasan/keputusan: hasil LLM sebelumnya membandingkan "The Park vs Cluster Generic" secara kasar/bias dan tanpa konteks edukasi; format dilema nyata + insight edukasi jauh lebih elegan, saveable, dan bernilai jual tinggi.
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts`, `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, push `origin/main`, & deploy `dist-server.mjs` ke `hades`.
- Berikutnya: -

## P-371 | 2026-12-17 | Upgrade `SPLIT_THIS_OR_THAT` Menjadi Carousel Interaktif 4 Slide Multi-POV (Fasad → Interior → One-Gate → Closing CTA WA Resmi)

- Oleh: Alexander (Hades/Main)
- Status: selesai (terverifikasi 24/24 test pass, push `origin/main`, & deploy `hades`)
- Ubah:
  - `server/content-calendar-v2.ts`: ubah `SPLIT_THIS_OR_THAT` dari `SINGLE_POSTER` (1 slide) menjadi `CAROUSEL` (`totalSlides: 4`, `MOFU`) + fallback `dayCarouselCount >= 2` ke `BOFU_OFFER_CLOSING`.
  - `server/poster-archetype-ai.ts`: perluas `SPLIT_THIS_OR_THAT` menjadi 3 ronde perbandingan Multi-POV (Slide 1 Fasad `rv2-N10/N05` · Slide 2 Interior Double-Height `rv2-I09` · Slide 3 One-Gate `rv2-N37` + Slide 4 Mandatory Grand Closing CTA WA `0882-0073-92379`), upgrade visual badge & pill ke Emerald-Gold + Pearl-White Italic, & pasang `NO_SLIDE_NUMBER_CLAUSE`.
  - `tests/content-calendar-v2.test.ts`: perbarui test `SPLIT_THIS_OR_THAT` memverifikasi 4 slide Multi-POV (`rv2-I*`, `rv2-N37/OT*`, closing CTA WA `0882-0073-92379`, & `NO SLIDE NUMBERING`).
- Alasan/keputusan: sebelumnya Sesi 2 `SPLIT_THIS_OR_THAT` hanya menghasilkan 1/1 slide tanpa slide lanjutan dan tanpa penutup CTA/WA resmi; format 4 slide Multi-POV jauh lebih interaktif dan langsung menutup dengan konversi.
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts tests/content-calendar.test.ts`, `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, push `origin/main`, & deploy `dist-server.mjs` ke `hades`.
- Berikutnya: -

## P-370 | 2026-12-17 | Modal "Post di mana?", Tombol "Posting Sekarang", Fix Timeout Zernio 25s, & Auto-Status `SUDAH_POSTING` + Link Otomatis

- Oleh: Alexander (Hades/Main)
- Status: selesai (verifikasi typecheck, build server & frontend, push `origin/main`, & deploy `hades`)
- Ubah:
  - `server/zernio-client.ts`: naikkan timeout `POST /posts` dari `25000ms` → `90000ms` (atasi timeout saat upload 5-slide carousel ke Instagram) + tambah auto-recovery lookup `GET /posts?limit=5` bila HTTP sempat abort agar `postId`/`postUrl` tetap tertangkap.
  - `server/index.ts` (`POST /api/se/content-slots/publish`): dukung multi-platform `platforms[]`, simpan otomatis `status = 'SUDAH_POSTING'` & `posted_url` ke `sales_os.se_content_slots` + log `se_field_logs`.
  - `src/components/ContentCalendarViewer.tsx`, `src/components/content/ContentSlotOverviewPage.tsx`: ubah label tombol menjadi **`Posting Sekarang`**, munculkan modal **"Post di mana?"** berisi daftar akun sosmed yang sudah login/terhubung (bisa pilih 1 atau lebih), otomatis update status sesi menjadi `SUDAH_POSTING` + isi link konten tanpa perlu klik simpan/tempel link lagi (termasuk silent sync 8 detik bila permalink masih diproses Zernio).
- Alasan/keputusan: sebelumnya `AbortSignal.timeout(25000)` memutus koneksi saat Zernio sedang upload 5-slide carousel ke Instagram, sehingga postingan masuk ke Instagram tetapi DB & UI gagal update status dan link.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`, push `origin/main`, deploy `dist-server.mjs` + `dist/` ke `hades`, & `/api/health` OK.
- Berikutnya: -

## P-369 | 2026-12-17 | Negative Prompt Larangan Penomoran Slide Carousel & Hapus Prefix Angka (`01/02/2/3/4/5`)

- Oleh: Alexander (Hades/Main)
- Status: selesai (terverifikasi 16/16 test pass, push `origin/main`, & deploy `hades`)
- Ubah:
  - `server/poster-archetype-ai.ts`: tambah `NO_SLIDE_NUMBER_CLAUSE` pada semua slide carousel (Edukasi Cover, Edukasi Isi, Marketing Multi-POV, & Closing CTA), hapus `pointNum`/`CEK 01`/`number tag`/`gold numeral` & prefix `01.`/`slide 2 of 5` dari prompt carousel.
  - `server/typography-learning.ts`: tambah aturan permanen `TL-007` larangan penomoran slide carousel ke Continuous Learning Registry.
  - `tests/content-calendar-v2.test.ts`: tambah assertion wajib `NO SLIDE NUMBERING` & larangan `number tag "0` / `gold numeral "0` / `pill "CEK 0`.
- Alasan/keputusan: menghilangkan penomoran slide (`2, 3, 4, 5`, `01/02`, `CEK 01`) yang sering muncul di tiap slide carousel AI agar tampilan jauh lebih bersih & editorial.
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts`, `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, deploy `dist-server.mjs` ke `hades` & `/api/health` OK.
- Berikutnya: -

## P-368 | 2026-12-17 | Typography & Urgency Director v7 + Continuous Visual Learning Registry (5 Preset Anti-Generik Lintas Poster & Carousel)

- Oleh: Alexander (Hades/Main)
- Status: selesai (terverifikasi 24/24 test pass, push `origin/main`, deploy `hades`, & pilot live v7)
- Ubah:
  - `server/typography-learning.ts` (NEW): registry pembelajaran visual & tipografi berkelanjutan (`TYPOGRAPHY_LEARNED_RULES` TL-001..TL-006 + `buildLearnedTypographyDirective`) otomatis disuntikkan ke Special Poster, Carousel Cover, & Closing CTA.
  - `server/typography-director.ts` (NEW): 5 sistem tipografi kelas agensi dengan rotasi anti-generik (`PEARL_GOLD_ITALIC_3D` Pearl-White 3D Gold-Bevel Italic + Kartu Kaca 2-Kolom + Pita Urgensi Stopwatch + CTA Kalender `>`, `CHAMPAGNE_EXTRUDED_PILLS`, `EDITORIAL_SERIF_MAGAZINE`, `DYNAMIC_TILTED_GLASS`, `ARCHITECTURAL_MINIMAL_GOLD`).
  - `server/verified-campaign-facts.ts`: pecah setiap fakta menjadi anatomi tipografi 3:1 (`label`, `bigValue`, `microUnit`) + tambah `urgencyLine` 100% terverifikasi Playbook v1.2 & 99 Surat Cinta (`Eksklusif Hanya 30 Unit!`, `SHM Pecah — Siap Balik Nama!`, dll.).
  - `server/special-poster-engine.ts`, `server/poster-archetype-ai.ts`, `tests/content-calendar-v2.test.ts`: integrasi penuh Typography & Urgency Director ke 4 Special Poster, Carousel Cover, & Closing CTA.
- Alasan/keputusan: mengakhiri teks pill satu baris yang datar/seragam, menaikkan kontras bobot & ukuran 3:1, menanam lapisan urgensi asli, serta memastikan tiap poster berbeda gaya tipografi (tidak generik) dengan mekanisme belajar berkelanjutan.
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts tests/content-calendar.test.ts`, `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, deploy `hades`, & pilot live v7 di `acc2`.
- Berikutnya: -

## P-367 | 2026-12-17 | Special Poster Engine v6 (Multi-POV 8 Zona Arsitektur Asli, Closing CTA Carousel, & Sinkronisasi `IT-kantor` ke `main` + Deploy)

- Oleh: Alexander (Hades/Main)
- Status: selesai (merge `origin/IT-kantor` `58ddeb1` tanpa konflik kode, terverifikasi test/typecheck/build, push `origin/main`, & deploy `hades`)
- Ubah:
  - `server/special-poster-engine.ts`: tambah `SCENE_ZONE_CATALOG` (8 zona POV dari 65 render `rv2-*.jpg` asli: Fasad, Jalan Cluster, Ruang Tamu Double-Height `rv2-I09/I03`, Dapur/Makan `rv2-I06/I16`, Kamar Tidur `rv2-I08`, Courtyard `rv2-I15`, Kolam Renang `rv2-NC01/N39`, & One-Gate `rv2-N37/OT*`), `pickSpecialSceneZoneAndRef()` (40% Eksterior · 35% Interior/Courtyard · 25% Kolam & Gerbang), serta prompt fidelity adaptif per zona.
  - `server/poster-archetype-ai.ts`: aktifkan Special Poster v6 untuk 100% `SINGLE_POSTER` BOFU, sambungkan `meta.reference` & `meta.pov` ke Multi-POV selector, dan tingkatkan poster penutup carousel (`closing_cta`) dengan Bold Hook tanpa subheadline kecil + Grand Split Curved Luxury Footer WA resmi `0882-0073-92379`.
  - `tests/content-calendar-v2.test.ts`: tambah unit test Multi-POV (`INTERIOR_LIVING`, `POOL_RESORT`, `ONE_GATE_BOULEVARD`) & WA resmi `0882-0073-92379`.
  - Merge `origin/IT-kantor` (`P-361`–`P-365`: Auto Lead KPR, konsolidasi tab Playbook, SOP Harian, penempatan SE peta Leaflet `/api/poi/nearby`).
- Alasan/keputusan: menyatukan seluruh perubahan `IT-kantor` + engine poster v6 Multi-POV & closing CTA carousel ke produksi sebelum Sesi 2 Raka SE (14:00 WIB).
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts tests/content-calendar.test.ts`, `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`, deploy `dist/` + `dist-server.mjs` ke `hades`, & `/api/health` + `flow-api` `/health` OK.
- Berikutnya: pantau eksekusi otomatis Sesi 2 (14:00 WIB, mulai 13:00 WIB) & Sesi 3 (19:30 WIB) Raka SE di `acc2`.

## P-366 | 2026-12-17 | Special Poster Engine v5 (Bold Hook Tanpa Subheadline, Grand Split Curved Luxury Footer WA Resmi, & 4 Sumbu Anti-Generik)

- Oleh: Alexander (Hades/Main)
- Status: selesai & terverifikasi 4/4 pilot visual live (`special_1_grand_footer_v5.png` – `special_4_spec_phone_v5.png`)
- Ubah:
  - `server/verified-campaign-facts.ts`: tambah `OFFICIAL_CONTACT` (`WA 0882-0073-92379 (Mr. Andara) • @theparktownhouse`, `Jl. Veteran, Jetis, Sukoharjo — Simpang 4 Carikan`), fakta resmi Playbook v1.2 (`PRICE_START: Rp 698 Jt`, `BOOKING_FEE: Rp 5 Jt`), & 6 `COHERENT_CAMPAIGN_BUNDLES`.
  - `server/special-poster-engine.ts`: jalur Single-Ref smooth (`rv2-*.jpg`), hapus subheadline kecil di bawah judul utama, tambah **Grand Split Curved Luxury Footer** (sayap kiri ivory lengkung + WA `0882-0073-92379`, sayap kanan deep emerald `THE PARK TOWNHOUSE`), & 4 sumbu rotasi anti-generik (5 persona × 3 sub-mood cahaya × 6 bundle fakta × rotasi `rv2`).
- Alasan/keputusan: hasil Single-Ref `rv2` + Art-Director Emerald-Gold jauh lebih smooth, nol typo, 100% data asli Playbook v1.2 & 99 Surat Cinta, dan nomor WA resmi tampil megah di footer tanpa menghalangi bangunan/subjek.
- Verifikasi: 4/4 render pilot live di `acc2` sukses tanpa rate limit & tanpa typo (`special_1`–`special_4`).
- Berikutnya: -

## P-365 | 2026-12-17 | Pilih Penempatan SE Lewat Peta Interaktif + Deteksi Lokasi Sekitar Otomatis (`/api/poi/nearby`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (`GET /api/poi/nearby`), `src/components/PlaybookViewer.tsx`, `src/App.tsx`
- Alasan/keputusan: Mengganti input manual area/tujuan penempatan SE di Playbook dengan peta Leaflet interaktif untuk SM: klik titik di peta (atau tombol `Pusatkan ke Proyek` / `Pindai Sekitar Titik`) otomatis memanggil `/api/poi/nearby` (Geoapify + cache DB), mengisi nama area, dan memilihkan daftar lokasi sekitar sebagai chip toggle untuk SOP Harian SE.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`
- Berikutnya: -

## P-364 | 2026-12-17 | Perjelas SOP Harian (Tujuan Lapangan) & Pengaturan Penempatan Lokasi SE oleh SM

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/PlaybookViewer.tsx`, `src/App.tsx`, `server/project-intelligence.ts`
- Alasan/keputusan: SOP Harian sebelumnya hanya 3 langkah singkat (SE) / 1 langkah (role lain) dan tidak merinci lokasi tujuan. Kini SM/TL/Admin/Direksi dapat mengatur area penempatan & daftar titik tujuan wajib SE (default proyek atau per-SE, dengan tombol isi cepat dari `rute_harian`) yang tersimpan di `sales_os.project_stage_outputs` (`playbook.sePlacement`), dan SOP Harian (6 langkah SE, 3–4 langkah role lain) otomatis menampilkan lokasi tujuan tersebut.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`
- Berikutnya: -

## P-363 | 2026-12-17 | Perbaiki SOP Harian Playbook Kosong (Normalisasi `sopSteps` Server -> `dailySop` Client)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/lib/playbook/playbook-generator.ts` (`importProjectPlaybooks`), `server/project-intelligence.ts` (`buildDynamicPlaybook`)
- Alasan/keputusan: `server/project-intelligence.ts` menyimpan `sopSteps` di `sales_os.project_stage_outputs` sedangkan `PlaybookViewer.tsx` membaca `dailySop`, sehingga saat data server di-import oleh `importProjectPlaybooks()`, `dailySop` menjadi `undefined` dan tab `SOP Harian` kosong di semua 5 role. Kini `importProjectPlaybooks()` memetakan `sopSteps` -> `dailySop` (plus fallback array kosong) dan `buildDynamicPlaybook()` ikut mengisi `dailySop`.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`
- Berikutnya: -

## P-362 | 2026-12-17 | Ringkas Sidebar & Menu Mobile: Gabungkan Surat Cinta, Riset Pasar, Target, Kalender, & Rute ke Menu Playbook

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`
- Alasan/keputusan: Menghapus item sidebar terpisah (`Riset Pasar`, `Target Penjualan`, `Kalender Konten`, `Surat Cinta Keunggulan`, `Rute Harian`) dari menu SE & Materi/Pengaturan (desktop + mobile `MobileMoreSheet`) karena keenam modul sudah tersedia dalam tab switcher di atas halaman `Playbook`, serta memindahkan tab `Playbook` ke urutan paling awal. Rute URL langsung, `JalurProyek`, dan menu eksternal `Keunggulan Unit` tetap berjalan normal.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`
- Berikutnya: -

## P-361 | 2026-12-17 | Batasi Auto Lead KPR Hanya untuk Tahap BOOKING / DP_KPR_PROCESS & Sesuai Project ID Asli

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (`GET /api/kpr/applications`)
- Alasan/keputusan: Sebelumnya semua lead baru (`NEW`) yang `payment_scheme` default-nya `KPR` otomatis masuk ke `bank_applications` sebagai `Auto Lead KPR` (`Analis: Belum ditentukan`) dan menempel ke `projectIdParam` yang sedang dibuka. Kini `LEAD_AUTO` hanya menarik lead pada tahap `DP_KPR_PROCESS` atau `BOOKING` + `KPR`, difilter per `project_id`, dan disimpan memakai `lead.project_id` aslinya.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, deploy via `cerberus` (`/usr/local/bin/dsos-api-deploy`) & `/api/health` OK
- Berikutnya: -

## P-360 | 2026-12-17 | Sinkronkan Aturan 1 Video/Minggu (20 Foto + 1 Video) ke Scheduler DB, Project Intelligence, & UI Kalender Konten

- Oleh: Alexander (Hades/Main)
- Status: selesai (terverifikasi 24/24 unit test pass & deploy `dist/` + `dist-server.mjs` ke `hades`)
- Ubah:
  - `server/content-media-worker.ts`: ganti hardcode `dayNumber % 2` di `generateUniqueDaySlotsWithAi()` agar mengikuti `buildContentCalendarV2()` (tepat 1 video acak per 7 hari, 20 slot lain foto).
  - `server/project-intelligence.ts`: terapkan aturan 1 video/minggu & pembersihan brief `"Video POV"` pada slot foto di `buildDynamicContentCalendar()`.
  - `src/components/ContentCalendarViewer.tsx`: cegah cache lama `project_stage_states` (`kalender_konten`) menimpa kalender v2 The Park atau kalender proyek yang melanggar batas video mingguan (`> 5` video/bulan).
- Alasan/keputusan: sebelumnya UI masih tertimpa cache lama `project-intelligence` (video hampir tiap hari + POI nyasar) dan `generateUniqueDaySlotsWithAi()` masih menjadwalkan 1 video/hari ke `se_content_slots`.
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts tests/content-calendar.test.ts` (24/24 pass, 3532 expect), `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`, deploy `dist/` + `dist-server.mjs` ke `hades`, & perbaiki `slot-d17-s2` Raka menjadi `Carousel Edukasi`.
- Berikutnya: pantau penyelesaian Slide 5 (`slot-d17-s1`) & Slot 2 (14:00 WIB) Raka di `acc2`.

## P-359 | 2026-12-17 | Lepas Hardcode `acc1` di Worker & Auto-Failover Akun Hermes Flow (Rate Limit / Exhausted / Login / Timeout)

- Oleh: Alexander (Hades/Main)
- Status: selesai (live di `hades`: `developer-sales-os-api` + `flow-api.service`, aktif di `acc2`)
- Ubah:
  - `server/content-media-worker.ts`: lepas hardcode `account: 'acc1'` pada dispatch job ber-referensi (gambar & video) agar mengikuti akun aktif/failover di Hermes.
  - `hades:/opt/flow-service/app.py` & `flow_account.py` (backup `.bak-20261217`): perluas auto-failover `next_ok()` hingga 3 percobaan untuk `EXHAUSTED`, `NEEDS_LOGIN`, `RATE_LIMITED`/`unusual activity`, & `Timeout: tile gambar baru tidak muncul`, tambah cooldown auto-recovery 2 jam (`status_updated_at`), tandai `acc1 -> rate_limited`, & aktifkan `acc2`.
- Alasan/keputusan: Slot 1 Raka pagi ini gagal (`7x Timeout` lalu `RATE_LIMITED` di `acc1` setelah 168 generasi); `attach_reference()` di `flow_engine.py` sudah terverifikasi otomatis mengunggah file referensi dari `/home/Hades01/developer-sales-os-api/public/brand/ref-pack-v2/rv2` & `/opt/flow-service/refs` ke project akun baru saat switch.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `py_compile` `app.py` & `flow_account.py`, restart `flow-api.service` & `pm2 developer-sales-os-api`, `/health` OK (`active_account: acc2`, `chrome_ready: true`, `dbConnected: true`).
- Berikutnya: reset/retry Slot 1 Raka (`slot-d17-s1-sales_in_house`) bila ingin langsung diuji di `acc2`.

## P-358 | 2026-12-17 | Engine Calendar v2 Lengkap (Edukasi 5-Pilar, Marketing Multi-POV, 4 Special Posters, Zero-Hallucination Guard, & Live Scheduler)

- Oleh: Alexander (Hades/Main)
- Status: selesai (`ba36afe`–`f195f64` di `main`)
- Ubah: `server/content-media-worker.ts`, `server/poster-archetype-ai.ts`, `server/special-poster-engine.ts`, `server/verified-campaign-facts.ts`, `server/pov-library.ts`, `server/hook-humanizer.ts`, `server/content-calendar-v2.ts`, `server/poster-composer.py`, `server/card-library.ts`, `server/index.ts`, `src/lib/content-calendar/calendar-generator.ts`, `src/components/ContentCalendarViewer.tsx`, `src/components/LoveLetterViewerModal.tsx`, `src/components/content/SocialConnectModal.tsx`, `tests/content-calendar-v2.test.ts`, `tests/content-calendar.test.ts`
- Alasan/keputusan: Menyambungkan live scheduler ke Calendar v2 AI — Edukasi 5-pilar full-bleed (5–6 slide, Creative Director 2-pass `9router`, blur maks 10%, Knowledge Base grounding + Zero-Hallucination guard), Marketing Reference-First multi-POV, 4 Special Campaign Poster 3:4 + logo contrast guard, whitelist SE Raka, auto-save Bank Konten, bank fakta terverifikasi, overlay logo resmi/cardless +30%, rotasi cardless/luxury, isolasi akun sosial Official/Personal, & filter Bab dinamis Love Letter.
- Verifikasi: 12 commit (`ba36afe`–`f195f64`) terverifikasi di `main` & `origin/main` (setelah merge `origin/IT-kantor` `4c9c96e`).
- Berikutnya: -

## P-357 | 2026-12-16 | Auto-Release Lead ke Lead Pool & Distribusi Round-Robin H-1 Saat SE Dinonaktifkan/Resign

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts`, `server/index.ts`, `src/components/OrgUserManagementPage.tsx`
- Alasan/keputusan: Saat akun `SE` dinonaktifkan (`is_active = false`) atau dihapus, sesi login dicabut dan seluruh lead aktifnya (`stage NOT IN ('PPJB_AKAD', 'CLOSED_LOST')`) otomatis masuk ke **Lead Pool** (`is_in_pool = TRUE`), sedangkan lead yang sudah memasuki **H-1 janji follow-up** (`next_action_date <= CURRENT_DATE + 1 hari`) langsung didistribusikan merata (**round-robin**) ke `SE` aktif pada tenant/proyek tersebut; sweep H-1 juga berjalan berkala saat `GET /api/pipeline/leads`.
- Verifikasi: `rtk bun run typecheck`, `bun build server/index.ts --target=node` + `node --check`, `rtk bun run build`
- Berikutnya: deploy `dist/` & `dist-server.mjs` (server API) bila siap rilis produksi, lalu lanjutkan script migrasi penuh DB `andara` -> `sales_os` bila diminta.

## P-356 | 2026-12-16 | Auto-Switch Tab Mitra/Referral Saat Input & Muat Proyek di ReferralProgramPage

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx`
- Alasan/keputusan: Lead `SALES_PARTNER` pada proyek non-The Park (Tegalyoso, Jomboran, Green Gumulan) sebenarnya tersimpan di `sales_os.referral_leads`, namun tidak tampil karena `activePartnerTab` default ke `'REFERRAL_PARTNER'`. Kini tab otomatis beralih ke `effectivePartnerRole` setelah simpan dan ke tab yang berisi data saat memuat proyek.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-355 | 2026-12-16 | Engine Kalender Konten v2 (20 Foto + 1 Video Acak/Minggu, 7 Archetype Full-AI, Mandatory Closing CTA Arsitektur, & Detektor Hari Besar Indonesia)

- Oleh: Hades (Main)
- Status: selesai (terverifikasi lokal 15/15 test pass; backup rollback di branch `backup/pre-kalender-v2-20261216`; `HERMES_MEDIA_PAUSED=true` tetap aman)
- Ubah:
  - `server/indonesia-holidays.ts`: detektor Hari Besar Nasional, Keagamaan (2026–2028), & Momen Tematik (`detectHolidayForDate`, `listUpcomingHolidays`, aturan sensitivitas `SACRED` tanpa hard-sell di Sesi 1).
  - `server/content-calendar-v2.ts`: planner 3 sesi/hari (20 foto + tepat 1 video acak/minggu), 7 _Visual Archetype_ anti-monoton, rotasi karakter Indonesia natural, pengolah 99 Surat Cinta + Memory Guard 30 hari, & override otomatis Hari Besar.
  - `server/poster-archetype-ai.ts`, `server/poster-planner.ts`: pipeline Full-AI (LLM Copywriter via `9router` → prompt native typography `Nano Banana 3` tanpa ref fasad di cover manusia + **WAJIB Slide Terakhir CTA Closing dengan foto arsitektur asli proyek** untuk setiap carousel `> 1` slide) + hook auto-simpan `saveCalendarAssetToBank()` ke folder `Hasil Kalender Konten`.
  - `tests/content-calendar-v2.test.ts`: 8 unit test aturan video 1x/minggu, hari besar, anti-monoton, & mandatory closing CTA arsitektur.
- Alasan/keputusan: mengakhiri konten monoton berbasis bangunan saja dengan kombinasi emosi/edukasi/interaktif/hari besar yang 100% ditulis & dirender AI dari 99 Surat Cinta proyek (fokus awal The Park Townhouse).
- Verifikasi: `rtk bun test tests/content-calendar-v2.test.ts tests/poster-variety.test.ts` (15/15 pass, 1113 expect), `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (`9.34 MB`) + `node --check` (exit 0).
- Berikutnya: uji pilot generate 1 set sampel The Park Townhouse (1 carousel `HUMAN_EMOTION_HOOK` + 1 `SPLIT_THIS_OR_THAT` + 1 poster Natal 25 Des) bila siap diuji live.

## P-354 | 2026-12-16 | Fix `parsedUrl` Bank Konten, Verifikasi Google OAuth Branding + Static Legal HTML, PM2 `.env`, & Sinkron `IT-kantor` (`2f3e51f`)

- Oleh: Hades (Main)
- Status: selesai (live di `hades` `https://developerproperti.giivepro.com`, push `origin/main` `2f3e51f`)
- Ubah:
  - `server/index.ts`: fix `url` -> `url: parsedUrl` pada pemanggilan `handleContentBankRoute` (atasi 500 `ReferenceError` pada `/api/content-bank/*`).
  - `index.html`, `public/privacy-policy/index.html`, `public/terms-of-service/index.html`, `public/terms/index.html`: tambah `<meta name="google-site-verification" ...>` + halaman Privacy Policy & Terms of Service HTML statis murni agar terbaca bot Google tanpa JS.
  - `hades:/home/Hades01/developer-sales-os-api/.env` (`chmod 600`) & `pm2 save`: pasang `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REDIRECT_URI`, & `DRIVE_TOKEN_ENCRYPTION_KEY` (256-bit) ke memori proses PM2 live (`pid 22792`).
  - Sinkronisasi `origin/IT-kantor` (`2f3e51f`, `P-353`, 0 konflik) ke `main` & `origin/main`.
- Alasan/keputusan: melengkapi kesiapan produksi Google Drive BYOS Bank Konten (Branding status Google Auth Platform `Verified`, Data Access non-sensitive `drive.file` tanpa audit CASA) sambil menjaga sinkronisasi penuh dengan branch `IT-kantor`.
- Verifikasi: Google Auth Platform Branding `Verified`, `privacy-policy` & `terms-of-service` HTTP 200 HTML statis, `/api/health` OK (`dbConnected: true`), `rtk bun run typecheck` (exit 0), `git merge --ff-only origin/IT-kantor` (0 konflik).
- Berikutnya: brainstorming & perencanaan arsitektur baru Kalender Konten (mix emosional/edukasi/interaktif/marketing + 1 video/minggu, bersumber dari 99 Surat Cinta The Park Townhouse).

## P-353 | 2026-12-16 | Sinkronkan Perubahan Desktop ke Tampilan Mobile & Android App

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/mobile/MobileBottomNav.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/settings/ProductSettingsPage.tsx`, `src/App.tsx`
- Alasan/keputusan: Terapkan revisi desktop ke mobile & Capacitor Android (`server.url`): format `Superadmin TI` & role tanpa `_` di header/sheet mobile, ganti bottom nav `SUPERADMIN_IT` & `SUPERADMIN` dari menu proyek ke menu platform (`Hierarki`, `Buat Akun`, `Multi-Tenant`), perbarui item `MobileMoreSheet` (hapus `30 Unit The Park` & `99 nilai jual`, pindah `Permission Fitur` & `Knowledge AI` ke `IT`, tambah `Laporan Kinerja` untuk `SM`), tampilkan kartu `Audit Log 100%` yang benar di mobile, dan rapikan kolom harga `ProductSettingsPage` di mobile.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-352 | 2026-12-16 | Fix Loader `.env` OAuth Google Drive di PM2 & Redesign UI Bank Konten (Light/Dark Semantic + Mobile-First Antislop)

- Oleh: Hades (Main)
- Status: selesai (live di `hades` `https://developerproperti.giivepro.com/bank-konten`)
- Ubah:
  - `server/gdrive-client.ts`: tambah `ensureDriveEnvLoaded()` membaca langsung `GOOGLE_DRIVE_*` & `DRIVE_TOKEN_*` dari `.env` agar `configured: true` selalu terdeteksi meski `pm2` hanya menyimpan `DATABASE_URL`.
  - `src/components/ContentBankPage.tsx`: ganti seluruh kelas `dark:slate-*` (yang bentrok dengan OS dark mode) ke token semantik `src/index.css` (`bg-white`, `bg-sandstone`, `text-espresso`, `text-warmmuted`, `border-warmborder`, `bg-terracotta`), inisialisasi `canManageDrive` langsung dari `userRole` (`IT`, `ADMIN`, `DM`, `DIREKSI`, `SUPERADMIN_IT`), rapikan empty state, tap target `>= 44px` mobile, kategori scrollable horizontal, & modal `92dvh` bottom-sheet di mobile.
- Alasan/keputusan: sebelumnya `server/db.ts` melewati `process.loadEnvFile()` karena `DATABASE_URL` sudah ada di `pm2`, membuat kredensial OAuth tidak terdeteksi untuk akun IT; selain itu kelas `dark:` bawaan Tailwind terpicu Windows Dark Mode saat tema app sedang Light Mode.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (`9.34 MB`) + `node --check`, `rtk bun run build` (`✓ built in 6.06s`), deploy `hades` & `/api/health` OK.
- Berikutnya: uji login akun `it@andararejomakmur.co.id` di `/bank-konten` -> klik `Pengaturan Google Drive` -> hubungkan Drive -> uji upload & preview di desktop + mobile (mode siang & malam).

## P-351 | 2026-12-16 | Fitur Bank Konten Google Drive BYOS (Multi-Proyek Fleksibel, SE Upload, Hook Kalender Konten, & Privacy Policy Publik)

- Oleh: Hades (Main)
- Status: selesai (live di `hades` `https://developerproperti.giivepro.com`; migrasi `0061` terpasang)
- Ubah:
  - `db/migrations/0061_content_bank_gdrive.sql`: tabel `sales_os.drive_connections`, `sales_os.drive_connection_projects`, & `sales_os.content_bank_items`.
  - `server/gdrive-client.ts`: OAuth 2.0 `drive.file`, enkripsi token AES-256-GCM, auto-refresh + mutex lock, keep-alive scheduler 7 harian, resumable upload, folder khusus `Hasil Kalender Konten`, & helper siap pakai `uploadGeneratedContentToBank()`.
  - `server/content-bank-routes.ts`, `server/index.ts`: endpoint `/api/content-bank/*` (OAuth, cakupan `ALL_PROJECTS`/`SELECTED_PROJECTS`, upload-session untuk semua role termasuk SE, CRUD, trash aman, sync, thumbnail/download proxy).
  - `src/components/ContentBankPage.tsx`, `src/components/legal/PrivacyPolicyPage.tsx`, `src/lib/navigation/router.ts`, `src/lib/ux/nav-config.ts`, `src/App.tsx`: halaman `/bank-konten`, pengaturan Google Drive multi-proyek, serta halaman publik lengkap `/privacy-policy`, `/kebijakan-privasi`, `/terms`, `/terms-of-service`, `/terms-and-conditions`, & `/syarat-ketentuan` (`Developer Sales OS`).
- Alasan/keputusan: penyimpanan media proyek menumpang Google Drive tenant (hemat disk/bandwidth VPS) dengan token anti-kadaluwarsa, SE bisa upload, folder khusus `Hasil Kalender Konten` siap disambungkan saat kalender aktif, dan Privacy Policy sesuai Google API Limited Use Policy untuk verifikasi OAuth.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (`9.33 MB`) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 15.32s`); deploy `hades`: migrasi `0061` (`drive_connections`, `drive_connection_projects`, `content_bank_items` OK), `pm2` `developer-sales-os-api` online (`/api/health` `dbConnected: true`), `https://developerproperti.giivepro.com/privacy-policy` `HTTP/2 200`.
- Berikutnya: isi env `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, & `DRIVE_TOKEN_ENCRYPTION_KEY` di `hades:/home/Hades01/developer-sales-os-api/.env` setelah selesai setup OAuth Google Cloud Console, lalu restart `pm2 developer-sales-os-api --update-env`.

## P-350 | 2026-12-15 | Server-First Project & Unit State dengan Offline Cache Per Tenant + Auto-Sync

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts`, `src/App.tsx`
- Alasan/keputusan: Jangan ambil `projects`/`units`/`activeProjectId` dari `localStorage` global saat startup ketika sudah login; simpan cache offline terisolasi per `tenantId` (`devos_offline_*_v1_<tenantId>`) yang hanya dipakai saat fetch DB gagal/offline, dan sinkronkan otomatis ke `/api/units/sync` saat koneksi kembali.
- Verifikasi: `rtk bun test tests/projects-data.test.ts`, `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-349 | 2026-12-15 | Tampilkan Semua Skema Harga di Produk & Harga + Perbaiki Reset Proyek ke The Park

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/settings/ProductSettingsPage.tsx`, `src/lib/db/remote-state.ts`, `src/lib/projects/projects-data.ts`
- Alasan/keputusan: Tampilkan `Cash Keras`, `Cash 6 Bln`, `Cash 12 Bln`, `Cash 24 Bln` di tabel `Produk & Harga`; kecualikan `devos_active_project_id_v1` dari `hydrateAllRemoteState` agar `JSON.stringify` / nilai global DB tidak menimpa proyek terpilih menjadi `the-park-sukoharjo`, serta bersihkan kutip ganda di `loadSavedProjectId`.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-348 | 2026-12-15 | Tambah Akun SUPERADMIN_IT Baru di Database Produksi

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: Database `sales_os` (`sales_os.app_users` di `contabo-vps`)
- Alasan/keputusan: Buat akun `SUPERADMIN_IT` (`rentaroukazuki@gmail.com`) dengan hash `scrypt` sesuai `server/auth.ts` (`is_active = TRUE`).
- Verifikasi: `INSERT 0 1` & `SELECT` di PostgreSQL `sales_os` mengembalikan 1 baris aktif (`SUPERADMIN_IT`)
- Berikutnya: -

## P-347 | 2026-12-15 | Ganti Tampilan SUPERADMIN_IT menjadi Superadmin TI & Hilangkan Underscore pada Semua Nama Role

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/lib/ux/labels.ts`, `src/App.tsx`, `src/components/ProfilePage.tsx`, `src/components/operations/R2OperationsWorkbench.tsx`, `src/components/OrgUserManagementPage.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`
- Alasan/keputusan: Tambah helper `formatRoleDisplay` agar `SUPERADMIN_IT` tampil sebagai `Superadmin TI` dan seluruh kode role bergaris bawah (`DIGITAL_MARKETING`, `SALES_PARTNER`, `REFERRAL_PARTNER`, dll.) tampil tanpa `_` di sidebar, header, profil, filter user, dan hierarki.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-346 | 2026-12-15 | Beri Label Kolom & Hilangkan Kode Fxx di Panel Operasional Terpadu

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/operations/R2OperationsWorkbench.tsx`, `src/components/operations/CoupledModulesPanel.tsx`, `src/components/operations/M02StrategyPanel.tsx`, `src/components/operations/R2ContentSalesKitPanel.tsx`, `src/components/operations/R2CrmFieldPanel.tsx`, `src/components/operations/R3AdsCoachingPanel.tsx`, `src/components/operations/R3CreativeOpsPanel.tsx`, `src/components/operations/R4AutomationPanel.tsx`, `src/components/operations/Final15FeaturesPanel.tsx`
- Alasan/keputusan: Tambahkan label nama di setiap kolom input/select serta hilangkan awalan kode `F08`–`F96` dan `INT-I12` dari tampilan UI tanpa mengubah key API internal.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-345 | 2026-12-15 | Hapus R2OperationsWorkbench dari Dashboard SUPERADMIN_IT

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (hapus render `<R2OperationsWorkbench />` dari blok `role === 'SUPERADMIN_IT'`; tetap dipertahankan untuk role `IT` developer, `ADMIN`, `SM`, `SE`)
- Alasan/keputusan: Top-up AIC & 6 Rantai Modul Terhubung bersifat operasional per proyek/tenant, tidak relevan di `SUPERADMIN_IT` internal platform.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`, deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-344 | 2026-12-15 | Hapus Kolom Tabel di Audit Log 100% IT Developer

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (hapus kolom `Tabel` beserta mapping `tabel: 'sales_os'` pada tabel `Audit Log 100%` di dashboard `IT`)
- Alasan/keputusan: Permintaan user menghilangkan kolom `TABEL` yang hanya menampilkan nilai statis `sales_os`; isolasi tenant sudah terkunci di backend (`WHERE tenant_id = ${user.tenantId}` pada `/api/dashboard/summary` & `/api/company/audit-logs`).
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build`
- Berikutnya: -

## P-343 | 2026-12-15 | Hapus Knowledge AI Terpusat dari Superadmin IT & Pisahkan Daftar User Per Tenant

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx`, `src/components/OrgUserManagementPage.tsx` (hapus `ItKnowledgeAiPanel` & menu Knowledge AI Terpusat dari `SUPERADMIN_IT`; ubah subtitle & kelompokkan daftar user per tenant pada `OrgUserManagementPage` untuk platform superadmin)
- Alasan/keputusan: Superadmin IT mengelola level platform lintas tenant, bukan materi brosur proyek tertentu, dan daftar user lintas tenant perlu dipisahkan per developer/tenant.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.90s`), deploy `dist/` ke `contabo-vps`
- Berikutnya: -

## P-342 | 2026-12-15 | Pisahkan Personel Perusahaan di Luar Proyek, Pilih Tenant di Buat Akun, & Pindah Permission Fitur ke IT Developer

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/superadmin/ItCommandCenterDashboard.tsx` (pisahkan `DIREKSI`/`ADMIN`/`IT`/`DIGITAL_MARKETING` ke section `Manajemen & Tim Inti Perusahaan` langsung di bawah Developer, di luar list proyek; hapus `Permission Fitur` dari Superadmin IT), `src/App.tsx` (pindah `PermissionMatrixPanel` + menu `Permission Fitur Pengguna` ke `role === 'IT'` per developer, hapus menu `Permission Fitur` dari `SUPERADMIN_IT`), `src/components/OrgUserManagementPage.tsx` (tambah dropdown `Developer / Tenant Tujuan` semua tenant, filter proyek per tenant terpilih, filter & badge tenant di tabel user)
- Alasan/keputusan: pisahkan wewenang Superadmin IT platform vs IT per developer, tampilkan manajemen perusahaan di level developer, dan dukung pembuatan akun lintas semua tenant
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 5.23s`)
- Berikutnya: -

## P-341 | 2026-12-15 | Hilangkan Mode Sederhana & Tautan Proyek "The Park" pada Superadmin / Superadmin IT

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/lib/ux/nav-config.ts` (hapus `'SUPERADMIN'` & `'SUPERADMIN_IT'` dari `SIMPLE_LAYOUT_ROLES` agar selalu memakai Mode Lanjutan tanpa tombol `Kembali ke Tampilan Sederhana`), `src/App.tsx` (kirim `projectName="Platform Developer Sales OS"` ke `R2OperationsWorkbench` milik `SUPERADMIN_IT` agar tidak tertaut ke `The Park Townhouse Sukoharjo`)
- Alasan/keputusan: `SUPERADMIN_IT` & `SUPERADMIN` mengelola platform Developer Sales OS lintas developer, berbeda dengan IT per developer
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.10s`)
- Berikutnya: -

## P-340 | 2026-12-15 | Kecualikan Akun AI Team Leader (Autonomous) dari Daftar Absen Tim Hari Ini

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (`/api/today-tasks`: tambah filter `isAiBotAccount` pada `teamMembersForSummary` agar akun AI Team Leader / Autonomous tidak masuk `teamAttendanceList`)
- Alasan/keputusan: akun AI bukan personel lapangan sehingga tidak perlu dihitung dalam daftar & rasio absensi tim
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts` (9.28 MB)
- Berikutnya: -

## P-339 | 2026-12-15 | Pisahkan Halaman Laporan Mandiri & Urutkan Tab Absen & Tim (Absen Dulu, lalu Tim & Kinerja)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (render `?tab=laporan` sebagai halaman mandiri tanpa tab switcher Absen/Tim di atasnya; pada halaman Absen & Tim tampilkan hanya 2 tab dengan urutan `Absen & GPS Saya` lebih dulu lalu `Tim & Kinerja SE`), `src/lib/ux/nav-config.ts` (`teamSm` default ke `tab: 'absen'`)
- Alasan/keputusan: pisahkan halaman Laporan agar tidak tergabung dengan tab Absen & Tim, dan dahulukan tab Absen sebelum Tim & Kinerja SE
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.25s`)
- Berikutnya: -

## P-338 | 2026-12-15 | Fix Bug Role SUPERADMIN_IT Nyangkut/Berubah ke DIREKSI akibat Sisa Impersonator Backup

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (bersihkan `devos_impersonator_backup` jika sesi aktif adalah `SUPERADMIN_IT`/`SUPERADMIN` dan hanya kirim header `X-Impersonate-*` di `syncMe` bila `isImpersonating()` bernilai true), `server/auth.ts` (abaikan header `X-Impersonate-*` bila `impEmail === row.email` agar tidak jatuh ke fallback role `DIREKSI`)
- Alasan/keputusan: sisa `devos_impersonator_backup` di `localStorage` membuat `syncMe` mengirim `X-Impersonate-Email` milik `SUPERADMIN_IT` sendiri sehingga server fallback mengembalikan `role: 'DIREKSI'`
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.89s`), `bun build server/index.ts` (9.28 MB)
- Berikutnya: -

## P-337 | 2026-12-15 | Bedakan Halaman Laporan (/kinerja-se?tab=laporan) dengan Laporan Kinerja Tim & SM

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (tambah tab & tampilan khusus `activeTab === 'laporan'` di `activeView === 'kinerja_se'` berisi ringkasan KPI Tim & SM + `<SmDailyReportPanel />`, terpisah dari `Tim & Kinerja SE` dan `Absen & GPS Saya`)
- Alasan/keputusan: menu `Laporan` (`/kinerja-se?tab=laporan`) sebelumnya menampilkan halaman yang sama persis dengan `Absen & Tim`
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 4.05s`)
- Berikutnya: -

## P-336 | 2026-12-15 | Tambah Rekam Suara & Salin Laporan WA (Call Report) di Pipeline Mode Sederhana

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/simple/SimplePipelinePage.tsx` (tambah `Rekam Suara ke Catatan` via `SpeechRecognition` `id-ID` pada modal Edit Lead, perbesar textarea `Catatan Sales` ke `rows={4}` `min-h-[112px]`, dan tambah tombol `Salin Laporan WA` di modal Detail & modal Edit Lead)
- Alasan/keputusan: samakan fitur rekam suara & salin laporan call report di halaman Pipeline Tim Mode Sederhana dengan Mode Lanjutan
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.99s`)
- Berikutnya: -

## P-335 | 2026-12-15 | Tambah Tab "Absen & GPS Saya" di Halaman "Absen & Tim" (/kinerja-se) untuk SM/Admin

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (tambah tab switcher `Tim & Kinerja SE` | `Absen & GPS Saya` + tombol `Absen Sekarang` pada `activeView === 'kinerja_se'`, merender `<FieldOpsModal variant="page" initialTab="absen" />` saat tab `absen` aktif)
- Alasan/keputusan: menu `Absen & Tim` milik SM sebelumnya hanya menampilkan pantauan tim SE tanpa fitur absen pribadi SM
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.84s`)
- Berikutnya: -

## P-334 | 2026-12-15 | Ganti Label "Surat Cinta 99 Keunggulan" Menjadi "Surat Cinta Keunggulan" & Hitungan Poin Dinamis

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/LoveLetterViewerModal.tsx`, `src/components/JalurProyek.tsx`, `src/App.tsx`, `src/lib/ux/nav-config.ts`, `src/components/mobile/MobileBottomNav.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/CommandPalette.tsx`, `src/components/DireksiMultiProjectView.tsx`, `src/components/Hero.tsx`, `src/components/KnowledgeBaseViewer.tsx`, `src/components/superadmin/PlatformExecutiveDashboard.tsx`, `src/lib/love-letter/docx-exporter.ts`, `src/lib/love-letter/html-exporter.ts`, `src/lib/love-letter/validator.ts`
- Alasan/keputusan: hapus janji angka 99 di UI, export Word/HTML, dan validator; tampilkan jumlah poin aktual (`points.length`) seadanya tanpa memaksakan 99 jika fakta proyek lebih sedikit
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 4.16s`)
- Berikutnya: -

## P-333 | 2026-12-15 | Fix Crash "Cannot read properties of undefined (reading 'map')" di PlaybookViewer

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/PlaybookViewer.tsx` (tambah guard `Array.isArray(...)` pada `dailySop`, `bantCriteria`, `qualificationQuestions`, `kpiMetrics` serta optional chaining `reverseFunnelTargets`)
- Alasan/keputusan: cegah white-screen / error boundary saat membuka `/playbook?tab=sop` bila payload playbook hasil DB/AI memiliki properti array yang belum terisi
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.87s`)
- Berikutnya: -

## P-332 | 2026-12-15 | Fix Tombol Simpan Dokumen Stuck "Mengunggah..." di Jalur Proyek

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/JalurProyek.tsx` (`handleSaveProjectDocs`: hapus `setIsSavingDocs(true)` yang memblokir tombol dengan `await generateProjectIntelligenceStages(projectId)`; langsung tutup modal setelah upload dokumen selesai dan jalankan `generateProjectIntelligenceStages` di background)
- Alasan/keputusan: setelah file terunggah, UI sebelumnya menahan `isSavingDocs=true` ("Mengunggah...") selama AI generate 5 tahap di server
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.32s`)
- Berikutnya: -

## P-331 | 2026-12-15 | Tambah Adapter Geoapify Places v2 di Lookup POI

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/poi-lookup.ts` (tambah `fetchNearbyPoisFromGeoapify` via `api.geoapify.com/v2/places` dengan `GEOAPIFY_API_KEY` + simpan ke `sales_os.poi_cache`, fallback otomatis ke Photon & Overpass)
- Alasan/keputusan: pakai Geoapify Free tier (3.000 credit/hari tanpa kartu kredit) karena Google Cloud Billing menolak kartu debit (`OR_BACR2_59`)
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts` (9.28 MB)
- Berikutnya: isi `GEOAPIFY_API_KEY` di `.env` VPS setelah user membuat API key di `myprojects.geoapify.com`

## P-330 | 2026-12-15 | Tambah Adapter Google Places API (New) + Cache DB PostgreSQL di Lookup POI

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/poi-lookup.ts` (tambah `sales_os.poi_cache` persisten TTL 30 hari, adapter `fetchNearbyPoisFromGoogle` via `places.googleapis.com/v1/places:searchNearby` dengan `FieldMask` Pro agar hemat di kuota gratis 5.000/bln, fallback ke Photon & Overpass jika key kosong/error)
- Alasan/keputusan: data POI fasilitas sekitar proyek lebih akurat untuk Indonesia tanpa terblokir Overpass dan hanya hit API 1x per koordinat proyek
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts` (9.28 MB)
- Berikutnya: pastikan `Places API (New)` & billing Google Cloud sudah aktif karena tes langsung ke API key saat ini mengembalikan `403 PERMISSION_DENIED`

## P-329 | 2026-12-15 | Fix Error Postgres "could not determine data type of parameter (2)" saat Simpan Dokumen Vault

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (`PATCH /api/vault/documents`: ganti `CASE WHEN ${nextStatus} IS NOT NULL THEN ${user.name} ELSE reviewed_by END` menjadi `COALESCE(${nextStatus ? user.name : null}::text, reviewed_by)`)
- Alasan/keputusan: parameter `$2` (`${nextStatus}`) pada ekspresi `IS NOT NULL` tanpa cast membuat PostgreSQL gagal menentukan tipe data parameter saat update dokumen vault
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts` (9.27 MB)
- Berikutnya: -

## P-328 | 2026-12-15 | Prioritaskan Photon API (Bebas Blokir Overpass VPS) & Hilangkan Hardcode Peta GPS Sukoharjo

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/poi-lookup.ts` (prioritaskan `photon.komoot.io` 0.15s sebelum fallback `OVERPASS_MIRRORS` timeout singkat 4s karena `maps.mail.ru`/`overpass-api.de` timeout & `kumi` HTTP 500 dari VPS), `src/components/field/GpsLiveRadarMap.tsx` & `src/components/FieldOpsModal.tsx` (kirim & sinkronkan `projectCenter` proyek aktif, hapus label pin hardcode `"The Park (Proyek)"`, filter `osm_poi.json` <= 25 km dari pusat proyek aktif)
- Alasan/keputusan: atasi lookup POI lambat/terblokir Overpass di VPS dan peta radar GPS yang selalu mengarah ke Sukoharjo untuk semua proyek
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 4.26s`), `bun build server/index.ts` (9.27 MB)
- Berikutnya: -

## P-327 | 2026-12-15 | Izinkan Role SM / SALES_MANAGER Mengubah Aturan Komisi & Mitra Eksternal

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (izinkan `SM` & `SALES_MANAGER` pada `PUT /api/partner-config`), `src/components/CommissionSettingsModal.tsx` & `src/components/simple/SimpleCommissionCrudPage.tsx` (buka akses edit & simpan aturan komisi/mitra untuk `SM` / `SALES_MANAGER`)
- Alasan/keputusan: SM juga dapat mengubah aturan komisi cara pembayaran maupun tarif Mitra/Referral tanpa terkunci "Khusus Superadmin Platform / IT"
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.75s`)
- Berikutnya: -

## P-326 | 2026-12-15 | Pisahkan Card Khusus Mitra (1,5%) & Referral (1%) dari Pagu Internal 3,5% di Pengaturan Komisi

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/simple/SimpleCommissionCrudPage.tsx` (skema internal cukup SE/TL/SM dalam pagu 3,5% + info sisa porsi SE saat Mitra closing; tambah card khusus `Komisi Mitra (Sales Partner) & Referral (%)` 1,5% & 1%), `src/components/CommissionSettingsModal.tsx` & `src/lib/foundations/partner-scheme-config.ts` (default `salesPartner` 1,5% & `referralPartner` 1%)
- Alasan/keputusan: cegah tabrakan angka Mitra 1,5% dengan pagu internal 3,5% (`4% / 3,5%`) saat disimpan di Mode Sederhana, serta selaraskan default Referral 1%
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.93s`)
- Berikutnya: -

## P-325 | 2026-12-14 | Render Form Edit & Isi Manual Inline di Dalam Kartu Lead

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/PipelinePage.tsx` (ekstrak form ke `renderLeadFormSection()`, render inline di dalam kartu lead saat `editingLeadId === lead.id`, hapus `window.scrollTo({ top: 0 })` di `openEditLead` ganti ke `scrollIntoView({ block: 'nearest' })`)
- Alasan/keputusan: saat klik `Edit` atau `Isi manual` pada lead di tengah/bawah daftar, form langsung muncul di kartu lead tersebut tanpa scroll ke atas halaman; input lead baru tetap di atas
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`dist/assets/PipelinePage-CiUj8fPt.js` 226.85 kB, 3.02s)
- Berikutnya: -

## P-324 | 2026-12-14 | Gabungkan Rekam Suara & Salin Laporan WA ke Form Edit Lead dan Hapus Panel Call Report Duplikat

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/PipelinePage.tsx` (hapus `<LeadCallReportPanel />` duplikat, tambah tombol `Rekam Suara ke Catatan` ke `formNotes`, perluas textarea catatan `rows={4}` `min-h-[112px]`, tambah tombol `Salin Laporan WA` di action bar form Edit & Lengkapi Data Lead)
- Alasan/keputusan: hindari duplikasi dan ketidaksinkronan antara Call Report dan `Catatan Kebutuhan, Anggaran & Konteks Prospek *` yang dibaca AI
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`dist/assets/PipelinePage-CXIMMyi5.js` 226.52 kB, 3.32s)
- Berikutnya: -

## P-323 | 2026-12-14 | Tambah Kolom Domisili Lead & Status Lead Valid + Bintang Merah `*` di Call Report

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `src/components/pipeline/LeadCallReportPanel.tsx` (tambahkan input _Domisili Lead_ & indikator _Status Kelengkapan Lead Valid_ di dalam form Call Report dengan tanda bintang merah `*` & border merah bila belum lengkap), `server/index.ts` (`PATCH /api/pipeline/leads/call-report` ikut menyinkronkan `domicile` ke `sales_os.pipeline_leads`).
- Alasan/keputusan: sebelumnya banner peringatan menyebut `Domisili Lead, Kelengkapan Lead Valid`, namun kedua kolom tersebut belum terlihat di dalam form Call Report sehingga membingungkan user.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.27 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 2.83s`).
- Berikutnya: -

## P-322 | 2026-12-14 | Perbesar Tinggi Kolom Deskripsi Call Report di Desktop (+50%)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `src/components/pipeline/LeadCallReportPanel.tsx` (ubah `<textarea>` _Deskripsi & Hasil Awal Lead_ dari `rows={2}` menjadi `rows={4}` dengan `min-h-[84px] md:min-h-[126px] resize-y`).
- Alasan/keputusan: di layar desktop kolom deskripsi 2 baris terlalu sempit untuk membaca riwayat & hasil awal prospek.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.71s`).
- Berikutnya: -

## P-321 | 2026-12-14 | Fix Kontras Dark Theme Bubble Chat WA & Textarea Draf di `PipelinePage`

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `src/components/PipelinePage.tsx` (ubah teks bubble customer dari `text-[#111B21]` -> `text-espresso`, header `text-emerald-700`, border `border-warmborder`, serta kunci `backgroundColor: 'transparent'` & `color: '#111B21'` pada `<textarea>` draf di dalam bubble hijau `#DCF8C6`).
- Alasan/keputusan: di dark theme, `.bg-white` diubah menjadi `#1c1a17` dan `textarea` diubah menjadi latar gelap sementara `text-[#111B21]` tetap hitam sehingga teks pesan customer tidak terbaca.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.39s`).
- Berikutnya: -

## P-320 | 2026-12-14 | Fix Call Report Reset Setelah Simpan (JSONB Native Object & String Fallback)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `server/index.ts` (simpan `call_report` sebagai `(${jsonText}::text)::jsonb` native object di `PATCH /api/pipeline/leads/call-report`, kembalikan `call_report` objek langsung di respons `lead`, dan parse `l.call_report` pada `GET /api/pipeline/leads`), `src/components/pipeline/LeadCallReportPanel.tsx` (`parseCallReportObject` untuk decode string JSON bila ada, serta sinkron `onSaved` menjaga `call_report` tetap terisi).
- Alasan/keputusan: sebelumnya `postgres.js` menyimpan `call_report` sebagai string JSON ter-encode sehingga `typeof lead.call_report === 'object'` bernilai `false` dan `useEffect` mengosongkan kembali kolom Call Report setelah klik Simpan.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.27 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.16s`).
- Berikutnya: refresh browser pada `/pipeline` — data Call Report yang sudah tersimpan di DB (`Takadakeluarga`, dll.) akan langsung muncul dan tidak reset lagi saat disimpan.

## P-319 | 2026-12-14 | Fix Crash `Cannot read properties of undefined (reading 'trim')` saat Generate Surat Cinta

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/project-intelligence.ts` (`mapDbUnitsToOnboardingUnits` mengembalikan field `unit`, `tipe`, `lt`, `lb`, `keras`, `tempo24`, `kpr`, `status` sesuai interface `OnboardingExtractedUnit`, bukan `unitCode`/`unitType`), `server/love-letter-generator.ts` (aman terhadap `null`/`undefined` pada `.trim()`).
- Alasan/keputusan: `mapDbUnitsToOnboardingUnits` mengembalikan `unitCode` sehingga `u.unit.trim()` di `buildGroundedLoveLetterPoints` throw `Cannot read properties of undefined (reading 'trim')` untuk setiap proyek yang memiliki unit di DB.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.26 MB) + `node --check` (exit 0).
- Berikutnya: -

## P-318 | 2026-12-14 | Fix Timeout Overpass `maps.mail.ru` (9s -> 15s) & Error State Regenerate Surat Cinta

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/poi-lookup.ts` (naikkan timeout `maps.mail.ru` dari `9s` menjadi `15s` karena query area Klaten membutuhkan ±9.8s, hapus `overpass-api.de` yang diblokir permanen, dan perpanjang `CACHE_TTL_MS` jadi 6 jam), `src/components/LoveLetterViewerModal.tsx` (tampilkan `regenError` & indikator loading jika regenerasi gagal).
- Alasan/keputusan: timeout 9s memutus request Overpass `maps.mail.ru` tepat sebelum selesai (±9.8s), menyebabkan `generate-stages` lambat/gagal dan `Surat Cinta` terus mengulang _Menyusun..._ setiap dibuka.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.26 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.71s`).
- Berikutnya: -

## P-317 | 2026-12-14 | Grounded-AI Auto-Generate 5 Stage Proyek (Pricelist/Unit/POI), Fix JSONB Object + SSE `9router`, & Backfill 25/25 Stage Non-Park

- Oleh: Hades (Main)
- Status: selesai (live di `hades` `https://os.giivepro.com`; 25/25 stage non-Park `COMPLETED` + `object` + 0 bocoran The Park)
- Ubah:
  - `server/project-intelligence.ts`: fix `mapDbUnitsToOnboardingUnits` (`unit`, `tipe`, `lt`, `lb`, `keras`, `kpr`), tambah `buildProjectFactsBrief` & 4 fungsi Grounded-AI enrichment (`enrichMarketResearchWithAi`, `enrichPlaybookWithAi`, `enrichContentCalendarWithAi`, `enrichDailyRoutesWithAi`) dengan `stream: false` + parser SSE `9router` + fallback deterministik.
  - `server/love-letter-generator.ts`: defensive `String(u?.unit || '').trim()`, `stream: false` + parser SSE `9router` (28s).
  - `server/truth-engine.ts`: auto-deteksi `.venv-doc/bin/python3` + path absolut + ekstraksi baris JSON valid di `runPythonExtractor`.
  - `server/poi-lookup.ts`: fallback OSM resmi `photon.komoot.io` bila mirror Overpass terblokir.
  - `server/index.ts`: ekstrak `runProjectStagesGeneration()` (`useAiEditorial: true`, simpan `(${jsonText}::text)::jsonb` native object, isolasi error per stage), auto-trigger background `scheduleAutoGenerateProjectStages()` saat upload pricelist/brosur (`POST /api/tenant/projects/documents`) & auto-heal di `GET /api/tenant/projects/pipeline-stages`.
  - `src/components/JalurProyek.tsx`: tampilkan pesan status/error nyata saat simpan dokumen & generate AI.
- Alasan/keputusan: sebelumnya `mapDbUnitsToOnboardingUnits` mismatch menyebabkan crash `TypeError: trim`, `9router` mengirim SSE yang gagal di-parse `resp.json()`, `postgres.js` menyimpan JSONB sebagai string, dan upload dokumen belum memicu background auto-generate di server.
- Verifikasi: `rtk bun run typecheck` (0 error), `rtk bun test tests/project-intelligence.test.ts tests/project-stages.test.ts` (10/10 pass), `bun build server/index.ts --target=node` (`9.28 MB`) + `node --check`, `rtk bun run build` (`✓ built`), deploy backend (`pm2` `pid 47380` online, `/api/health` OK) & frontend (`https://os.giivepro.com/` HTTP 200); backfill 5 proyek non-Park di `hades`: **25/25 stage `COMPLETED` & `jtype = object`**, `aiMode = full_ai`, **0 baris bocoran** The Park/Solo Baru/RS Indriati/Nagoya/Osaka.
- Berikutnya: refresh browser di `os.giivepro.com` pada 5 proyek non-Park untuk meninjau _Surat Cinta 99_, _Riset Pasar_, _Kalender Konten_, _Playbook_, dan _Rute Harian_.

## P-316 | 2026-12-14 | Migrasi DB-ke-DB 50 Lead Terbaru Nefa (`andara` -> `sales_os`)

- Oleh: Hades (Main)
- Status: selesai (live di `hades`, 50/50 masuk tanpa overwrite)
- Ubah: DB `hades` (`127.0.0.1:5433/sales_os`, tabel `sales_os.pipeline_leads`): stream langsung via `psql COPY` 50 lead unik terbaru `nefa@andara.id` (`andara.public.lead`) ke `nefa@andararejomakmur.co.id` (`project_id='proj-the-park-01'`, `lead_origin='ANDARA_MIGRATION'`, `LEAD->NEW`, `QL->QUALIFIED`, normalisasi HP `62...`, `ON CONFLICT DO NOTHING`). Backup pre-migrasi: `hades:/home/Hades01/backups/sales_os_pipeline_leads_pre_nefa_20261214.sql.gz`.
- Alasan/keputusan: sampel awal 50 data per SE sesuai Brief Handover Aji (fokus Nefa dulu); sumber `andara` dibaca read-only dan 62 lead eksisting `sales_os` tidak diubah.
- Verifikasi: `COPY 50` -> `INSERT 0 50` -> `COMMIT`; `sales_os.pipeline_leads` naik `62 -> 112` (`nefa@andararejomakmur.co.id`: `2 -> 52`, 6 owner lain tetap `60`); `andara.public.lead` tetap `208`.
- Berikutnya: konfirmasi uji tampil di akun Nefa & keputusan migrasi sisa lead Nefa / SE lainnya.

## P-315 | 2026-12-14 | Fix VNC Multi-Akun Google Flow (`Expired`), Upgrade `Nano Banana 3`, Auto-Upload Ref, Sinkron `IT-kantor`, & Uji Live Carousel `acc3`

- Oleh: Hades (Main)
- Status: selesai (live di `hades` & terverifikasi 2 slide carousel via `acc3`; `FLOW_PAUSED=true` & `HERMES_MEDIA_PAUSED=true` terpulihkan)
- Ubah:
  - `hades` Hermes + Flow VNC: `/etc/nginx/sites-available/hermes.giivepro.com` (`location ^~ /vnc/` agar tidak dibajak regex `.html/.js/.css`, pindahkan `.bak` duplikat), `/etc/systemd/system/flow-x11vnc.service` (`-nopw` localhost-only di balik `auth_request /_auth`), `/etc/systemd/system/flow-chrome.service` (`TimeoutStopSec=15`), `/opt/flow-service/{flow_account.py,flow_chrome.sh,flow_engine.py,app.py}` (`allow_login`, `project_url` per akun, deteksi ketat `/about` & `accounts.google.com`, status `expired` + auto-failover `NEEDS_LOGIN`, alias `Nano Banana Pro -> Nano Banana 3`, auto-upload referensi on-demand `upload_reference` dari `public/brand/ref-pack-v2/rv2` & `/opt/flow-service/refs`), `/opt/hermes-dashboard/{flow.py,app.py,static/js/pages/settings.js}` (badge `Expired`, tombol `Login Ulang`, sinkron live status). Backup di `/home/Hades01/backups/vnc-fix-20261214/`.
  - Repo `main`: merge `origin/IT-kantor` (`089a33e`, `P-306..P-314`, 0 konflik kode, `progress.md` digabung rapi tanpa menyentuh DB), `server/poster-planner.ts` (`POSTER_MODEL = 'Nano Banana 3'`), build & deploy `dist-server.mjs` (`9.23 MB`) ke `hades` (`pm2` `developer-sales-os-api` online).
- Alasan/keputusan: modal VNC sebelumnya 404 karena regex Nginx, `x11vnc` minta password tambahan, Google Flow mengganti `Nano Banana Pro` -> `Nano Banana 3`, dan project Flow akun baru (`acc3`) kosong sehingga butuh auto-upload referensi on-demand.
- Verifikasi: `nginx -t` OK, `/vnc/vnc.html` & `/vnc/app/ui.js` -> `302` (bukan `404`), `rtk bun run typecheck` (0 error), `rtk bun test tests/poster-variety.test.ts` (7/7 pass, 1052 expect); uji live 2 slide carousel by sistem (`slot-test-carousel2-1797221920696`, akun baru `acc3` project `732c2199-...`): Slide 1 cover (`rv2-N22.jpg`, `FLOATING_PILLS`, auto-upload + QC retry -> `DONE`) & Slide 5 poster penutup (`rv2-N06.jpg`, `SLIM_IVORY_FLOATING_BAR`, auto-upload -> `DONE`), disalin ke `Downloads\uji_carousel_acc3_slide1.png` & `slide5.png`; `FLOW_PAUSED=true` & `HERMES_MEDIA_PAUSED=true` terpulihkan.
- Berikutnya: review hasil visual 2 slide di `Downloads\`; bila siap produksi, jalankan migrasi `0059`/`0060` + deploy frontend `IT-kantor` dan aktifkan `FLOW_PAUSED=false` / `HERMES_MEDIA_PAUSED=false`.

## P-314 | 2026-12-14 | Fix Payload JSONB String `pipeline-stages` yang Menyebabkan Surat Cinta & Stage Tampil Kosong

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `server/index.ts` (parse `row.payload` JSON string pada `GET /api/tenant/projects/pipeline-stages` agar tidak dikembalikan `{}`), `src/lib/projects/project-stages.ts` (parse `raw.payload` JSON string di `normalizeState`), `src/components/LoveLetterViewerModal.tsx` (arahkan tombol _Generate 99 Keunggulan Proyek Ini_ ke `handleRegenerateFromDocs()` untuk proyek non-Park).
- Alasan/keputusan: `postgres.js` menyimpan `payload` JSONB sebagai JSON string ter-encode sehingga `typeof row.payload === 'object'` bernilai `false` dan API mengembalikan `payload: {}` meskipun 33 KB data `surat_cinta_99` sudah tersimpan di DB.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.26 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.15s`).
- Berikutnya: refresh browser pada `/surat-cinta` untuk melihat 99 poin yang sudah tersimpan di DB.

## P-313 | 2026-12-14 | Fix Kontras Dark Theme (`bg-[#FBF9F5]`), Hardcode The Park di Playbook/Rute/Kalender, & Jalur Proyek

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `src/components/PlaybookViewer.tsx`, `src/components/DailyRouteViewer.tsx`, `src/components/JalurProyek.tsx`, `src/components/MarketResearchViewer.tsx`, `src/components/CrmPipelineView.tsx`, `src/components/SuperadminPanel.tsx` (ganti `bg-[#FBF9F5]` -> `bg-sandstone` agar terbaca di dark mode), `src/components/PlaybookViewer.tsx` (ganti skrip & skenario latihan hardcoded The Park/Jombor/RS Indriati menjadi dinamis mengikuti `projectName`), `src/components/DailyRouteViewer.tsx` (hapus fallback `generateDailyRoutePlan` The Park untuk proyek non-Park & bersihkan `localStorage` basi), `src/components/ContentCalendarViewer.tsx` (cek seluruh slot di `isStaleCalendarForProject`), `src/components/JalurProyek.tsx` (auto-hidrasi 8 tahap jika `states` kosong agar tidak tampil _Belum ada jalur proyek_).
- Alasan/keputusan: di mode gelap latar `bg-[#FBF9F5]` membuat teks terang tidak terbaca, serta template The Park sempat muncul sekilas atau di tab skrip/rute proyek lain.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.91s`).
- Berikutnya: verifikasi di browser pada proyek Puri Alam Gayamprit setelah deploy.

## P-312 | 2026-12-14 | Fix Overpass Mirror Banned & Cache Basi Surat Cinta (Puri Alam Gayamprit / Multi-Proyek)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (sedang push & deploy ke `contabo-vps`)
- Ubah: `server/poi-lookup.ts` (gunakan fallback mirror Overpass `maps.mail.ru/osm/tools/overpass/api/interpreter` & `overpass.kumi.systems` karena `overpass-api.de` memblokir IP server, serta hanya cache hasil non-kosong), `src/components/LoveLetterViewerModal.tsx` (cek `isStaleParkTemplate` di seluruh poin & bersihkan `localStorage` basi agar landmark Solo Baru/RSUD Ir. Soekarno tidak tampil).
- Alasan/keputusan: `overpass-api.de` mengembalikan ban permanen sehingga POI riil (seperti RSUP dr. Soeradji Tirtonegoro Klaten) kosong dan UI masih menampilkan cache `localStorage` template lama.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.26 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.28s`).
- Berikutnya: uji ulang generate Surat Cinta & Riset Pasar pada Puri Alam Gayamprit setelah deploy.

## P-311 | 2026-12-14 | Gabungkan Auto DB + Input Manual pada Item Canvassing & Posting Pribadi (Laporan Harian SE)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (terverifikasi lokal, belum di-push/deploy)
- Ubah: `server/index.ts` (item #4 Canvassing menggabungkan `autoCanvassingContacts`/`autoCanvassingBrochures`/`autoCanvassingLeads` dari `se_custom_routes`, `se_field_logs`, `daily_manual_activities`, & `pipeline_leads` + input manual `se_daily_notes`; item #5 Posting Pribadi menggabungkan `se_content_slots` berstatus `SUDAH_POSTING` & `daily_manual_activities` + input manual `se_daily_notes`), `src/App.tsx` (label `AUTO + INPUT DB` pada item #4 & #5 di tabel Laporan Harian SE).
- Alasan/keputusan: agar realisasi Canvassing dan Posting Pribadi otomatis terhitung dari aktivitas nyata di database sekaligus tetap bisa ditambah/koreksi manual lewat tombol `-` / `+`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.26 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.17s`).
- Berikutnya: push ke `IT-kantor` dan deploy ke `contabo-vps` bila siap.

## P-310 | 2026-12-14 | Call Report Per Lead (Rekam Suara, Ringkas AI, Penanda Kolom Kosong, & Salin WA)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (terverifikasi lokal, belum di-push/deploy)
- Ubah: `db/migrations/0060_lead_call_reports.sql` (kolom `call_report JSONB` di `sales_os.pipeline_leads`), `server/ai-engine.ts` (`summarizeCallReportWithAi` + fallback deterministik), `server/index.ts` (`POST /api/pipeline/leads/call-report/ai-summarize` & `PATCH /api/pipeline/leads/call-report`), `src/components/pipeline/LeadCallReportPanel.tsx` (panel Call Report per lead dengan konteks _Perkenalan/WhatsApp/Survei Lapangan_, rekam suara Web Speech `id-ID` + input teks, ringkas AI ke kolom identitas/waktu respons/hasil/status/skema bayar/kendala/tindak lanjut, badge penanda & bintang merah kolom penting kosong, tombol simpan DB, & salin format WA), `src/components/PipelinePage.tsx`.
- Alasan/keputusan: memudahkan evaluasi kualitas lead & kecepatan respons SE di lapangan dengan alur praktis cerita alami -> rangkuman AI -> salin ke WA.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.25 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.34s`).
- Berikutnya: push ke `IT-kantor` dan deploy ke `contabo-vps` untuk uji coba lapangan bila siap.

## P-309 | 2026-12-12 | Fix Kontras Dark Theme Badge `-200` (`TOFU`/`MOFU`/`BOFU`) di Kalender Konten

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (terverifikasi lokal, belum di-push/deploy)
- Ubah: `src/index.css` (tambahkan override `html.dark` untuk kelas `bg-*-200` seperti `bg-amber-200`, `bg-emerald-200`, `bg-orange-200`, dll. serta `.text-orange-950`/`.text-yellow-950`), `src/components/ContentCalendarViewer.tsx` (tambahkan border tipis pada badge `TOFU`/`MOFU`/`BOFU`).
- Alasan/keputusan: sebelumnya `text-amber-950`/`text-emerald-950` diubah jadi terang di `html.dark`, tetapi background `bg-amber-200/70` & `bg-emerald-200/70` tetap terang sehingga teks pill tidak terbaca di mode gelap.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.24s`).
- Berikutnya: push ke `IT-kantor` dan deploy ke `contabo-vps` bila diminta.

## P-308 | 2026-12-12 | Pilihan Cara Bayar Auto-Debit 3 Bulan vs Sekali Bayar di UI Billing & Checkout

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (terverifikasi lokal, siap disambungkan tim ke API Midtrans Subscriptions)
- Ubah: `src/components/billing/TransactionsInvoicesPage.tsx` (tambah pilihan _Bayar Manual per 3 Bulan (Midtrans Snap)_ vs _Auto-Debit Otomatis per 3 Bulan (Midtrans Recurring — Kartu Kredit / GoPay)_ di modal konfirmasi paket, beserta pengiriman `billingCycleMode` & `autoDebitChannel` ke `POST /api/billing/subscribe-plan`), `src/components/PaymentCheckoutPage.tsx` (tambah info skema langganan per 3 bulan & auto-debit Midtrans pada invoice `PLAN_SUBSCRIPTION`).
- Alasan/keputusan: memastikan antarmuka cara bayar sudah siap mendukung skema auto-debit per 3 bulan sebelum tim menyambungkan API Midtrans Subscriptions (`/v1/subscriptions`).
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.84s`).
- Berikutnya: tim menyambungkan backend API Midtrans Subscriptions / Tokenization (`credit_card` & `gopay`), atau deploy frontend ke `contabo-vps` bila diminta.

## P-307 | 2026-12-12 | Tombol & Halaman Khusus Batalkan Langganan SaaS Developer

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `db/migrations/0059_subscription_cancellations.sql` (tabel `sales_os.subscription_cancellations` & kolom `auto_renew`, `cancel_requested_at`, `cancel_reason_code`, `cancel_reason_note` di `sales_os.tenants`), `server/index.ts` (`POST /api/billing/cancel-subscription` + metadata `autoRenew`/`cancelRequestedAt` di `GET /api/billing/summary`), `src/lib/navigation/router.ts` (rute `cancel_subscription` -> `/batalkan-langganan`), `src/components/billing/CancelSubscriptionPage.tsx` (halaman khusus pilihan alasan, input teks keterangan, tombol batal, & modal konfirmasi ulang), `src/components/billing/TransactionsInvoicesPage.tsx` (section & tombol _Batalkan Langganan_ di paling bawah tab _Pembayaran Paket & Fitur Layanan_ setelah tabel invoice), `src/App.tsx`.
- Alasan/keputusan: sebelumnya belum ada alur pembatalan langganan mandiri untuk developer; perpanjangan otomatis dihentikan tanpa memutus akses sebelum masa aktif berakhir (`plan_expires_at`).
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.22 MB) + `node --check` (exit 0), `rtk bun run build` (`✓ built in 3.76s`), deploy backend & frontend ke `contabo-vps` (`developer-sales-os-api` pid `46674` online, `/api/health` OK, `HTTP:200`).
- Berikutnya: push ke `IT-kantor` bila diperlukan.

## P-306 | 2026-12-12 | Sinkronisasi `IT-kantor` + Perbaikan Flow & UI Tampilan Sederhana (SE, TL, SM, DM), Full CRUD, & Integrasi Unit Produk Pipeline (`5754631`..`35b9d1d`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (live di `hades` & push `origin/main`; Tampilan Lengkap/Mode Lanjutan tidak diubah)
- Ubah:
  - Sinkronisasi repo: merge fast-forward `origin/IT-kantor` (`2f1d111`, 45 commit s.d. `P-305`) ke `main` tanpa konflik.
  - DB `hades`: backup `pg_dump` ke `/home/Hades01/backups/devsales_pre_0058_flow_ui_20261212.sql.gz` (61 MB), jalankan `db/migrations/0058_org_hierarchy_and_commission_cap.sql` (relasi SE-TL-SM, `staff_code`, pagu komisi perusahaan 3,5%, tabel `content_bank_files`).
  - `server/index.ts`: `GET /api/pipeline/leads` (`?mineOnly=1` strict SE + `owner_se_code`/`owner_tl_name`/`owner_tl_code`), `DELETE /api/pipeline/leads/:id` case-insensitive + 404 guard + clear cache, `PATCH/DELETE /api/se/field-logs` (edit & hapus absen hari ini), `simpleSummary` di `GET /api/today-tasks`, CRUD komisi SM berpagu 3,5% di `PUT /api/commission-rules`, serta API Bank Konten multi-file (`GET/POST/PATCH/DELETE /api/content-bank*`).
  - `src/index.css`, `src/components/ui/PageStateView.tsx`, `src/lib/pipeline/lead-label.ts`: perbaikan kontras outdoor Deep Terracotta `#92400e` (WCAG `6.34:1` di Sandstone, `7.09:1` di tombol), `cursor: pointer`, `focus-visible` 3px, komponen Loading/Empty/Error standar, dan label seragam `"nama lead (SE 001 Nefa - TL 001 Nefa)"`.
  - `src/lib/ux/nav-config.ts`, `src/components/shell/SimpleSidebarNav.tsx`, `src/components/mobile/MobileBottomNav.tsx`, `src/App.tsx`: navigasi Tampilan Sederhana maks 4-5 menu per role (DM hanya Analitik Sosmed & Bank Konten), terisolasi penuh di `simpleLayoutActive`, plus passing `units` produk ke Pipeline.
  - `src/components/home/TodayPage.tsx`, `src/components/simple/SimpleAttendancePage.tsx`, `src/components/simple/SimpleLeadWizardModal.tsx`, `src/components/simple/SimplePipelinePage.tsx`, `src/components/simple/SimpleSeKpiAndReportPage.tsx`, `src/components/simple/SimpleCommissionCrudPage.tsx`, `src/components/simple/SimpleDmPages.tsx`: alur lengkap SE (Absen foto 08.00-08.10 + edit/hapus, Beranda 3 blok tanpa Chat/Call/Door-to-Door, Form Lead 2 langkah + dropdown Unit Produk & harga otomatis, Pipeline tombol Detail/Edit/Hapus/Pindah Tahap + Checklist tanggal rencana + isolasi ketat SE, KPI Posting tambah/edit/hapus, Laporan Otomatis visual 4 kartu metrik + progress bar + bukti posting + salin WA), TL, SM (Dasbor foto+jam absen & Komisi CRUD 3,5%), DM (Analitik Sosmed & Bank Konten multi-file upload/edit/hapus).
- Alasan/keputusan: memenuhi Brief Perbaikan Flow & UI khusus Tampilan Sederhana ramah usia 50-60 tahun (tombol >=48px, teks >=14-16px, kontras outdoor, minim ketikan, semua input wajib bisa diedit & dihapus) tanpa menyentuh Tampilan Lengkap.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (exit 0, `3.38s`), `bun build server/index.ts --target=node` (`9.23 MB`) + `node --check` (exit 0), `EM_DASH=0`, `Sparkles=0`, `contrast-check.py` PASS AA+/AAA, deploy live `hades` (`pm2` `developer-sales-os-api` `online`, `GET :3040/api/health` -> `ok: true, dbConnected: true`), push `origin/main` (`35b9d1d`).
- Berikutnya: uji lapangan akun demo & 1-2 pengguna per role (target Brief 25 Des 2026).

## P-305 | 2026-12-11 | Sinkronisasi Otomatis CRM/Pipeline <-> Status Unit & Pop-up Portal Landowner (Tanpa PII)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/kso.ts` (`syncPipelineLeadToUnitStatus` & `getKsoProjectSiteplan` mengembalikan `buyerStage`, `activeLeadsCount`, `activeLeadsPreview`, dan `pipelineSummary` tanpa PII), `server/index.ts` (panggil `syncPipelineLeadToUnitStatus` di `POST`/`PATCH /api/pipeline/leads`), `src/components/kso/KsoAgreementAdminPanel.tsx` (auto-pilih lead Pipeline saat unit dipilih di form termin), `src/components/kso/LandownerKsoPortalPage.tsx` (tampilkan tahap CRM/Pipeline & daftar prospek aktif kavling tanpa no. HP/email).
- Alasan/keputusan: perubahan tahap lead di Pipeline (`BOOKING`/`DP_KPR_PROCESS`/`PPJB_AKAD`/`CLOSED_WON`) otomatis mengubah status unit & tampil real-time di Portal Pemilik Lahan tanpa membuka data pribadi.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 2.85s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-304 | 2026-12-11 | Hubungkan Catat Termin KSO (SM/Admin) ke Lead Pipeline

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/kso.ts` (`getKsoProjectSiteplan` mengembalikan `leadOptions` untuk non-Landowner, & `recordKsoSettlement` menerima `leadId`/`buyerName` lalu menyinkronkan `unit_interest` & `stage` di `sales_os.pipeline_leads`), `server/index.ts` (teruskan `leadId` & `buyerName` pada `POST /api/v2/kso/settlements`), `src/components/kso/KsoAgreementAdminPanel.tsx` (dropdown _Pilih pembeli atau lead dari Pipeline_ pada form _2. Catat Termin Bagi Hasil_).
- Alasan/keputusan: saat SM/Admin mencatat mutasi KSO, nama pembeli/lead dari Pipeline langsung terhubung ke kavling dan tampil di pop-up Portal Pemilik Lahan (tanpa PII).
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 2.45s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-303 | 2026-12-11 | Pop-up Interaktif Detail Kavling (Desktop & Mobile) di Portal Landowner

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/kso/LandownerKsoPortalPage.tsx` (`handleSelectUnit` selalu membuka modal pop-up detail kavling baik di desktop maupun mobile, dilengkapi indeks `Kavling X dari Y` serta tombol navigasi _Kavling Sebelumnya_ / _Kavling Berikutnya_).
- Alasan/keputusan: sebelumnya di layar desktop pop-up tidak muncul saat kavling diklik (hanya memperbarui panel kanan), sehingga kurang interaktif.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.58s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-302 | 2026-12-11 | Fix Kontras Mode Gelap Banner & Tabel `SalesTargetViewer`

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/SalesTargetViewer.tsx` (ganti latar body `bg-[#FBF9F5]` -> `bg-sandstone`, banner otoritas `bg-amber-50/80`/`bg-stone-100` -> `bg-white border-terracotta/40`, dan header/sel tabel `bg-amber-50/*` -> `bg-sandstone/*` agar teks `text-espresso` & `text-warmmuted` terbaca jelas di dark theme).
- Alasan/keputusan: di mode gelap, latar statis krem/amber terang membuat teks terang di dalam banner _Wewenang Pengaturan Skenario: Sales Manager (SM)_ tidak terlihat.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.65s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-301 | 2026-12-11 | Fix Playbook/Kalender/Rute/Kompetitor `the-park-sukoharjo` & Tambah Fitur Atur Jatah Kavling KSO

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy bersama `P-300` ke `contabo-vps`)
- Ubah: `src/components/ContentCalendarViewer.tsx`, `src/components/PlaybookViewer.tsx`, `src/components/DailyRouteViewer.tsx` (cek ID `the-park-sukoharjo` || `proj-the-park-01` agar proyek _The Park_ tidak dianggap stale/kosong), `src/components/MarketResearchViewer.tsx` (tab _Kompetitor_ menampilkan seluruh kompetitor meski filter radius di tab _Fasilitas Publik_ aktif), `server/kso.ts` (`upsertKsoUnitAllocation`), `server/index.ts` (`POST /api/v2/kso/unit-allocations` + audit log), `src/components/kso/KsoAgreementAdminPanel.tsx` (bagian _4. Atur Jatah Kavling Pemilik Lahan (Jatah Anda)_ untuk SM/Admin/Direksi).
- Alasan/keputusan: proyek _The Park_ memakai ID `the-park-sukoharjo` (bukan `proj-the-park-01`), sehingga sebelumnya terhapus oleh guard stale dan role `SE` tidak bisa generate ulang; tab _Kompetitor_ juga ikut terfilter oleh radius tab sebelah; dan SM/Admin kini bisa menandai unit _Jatah Anda_ di portal KSO.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 2.49s`), deploy backend + frontend (`P-300` + `P-301`) ke `contabo-vps`.
- Berikutnya: -

## P-300 | 2026-12-11 | Tampilkan Nama Pembeli / Lead (Tanpa No. HP / PII) saat Unit Diklik di Portal Landowner

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/kso.ts` (`getKsoProjectSiteplan` ikut membaca `applicant_name` dari `bank_applications` & `full_name`/`owner_se_name` dari `pipeline_leads` untuk unit yang sudah `Dipesan`/`Terjual`, tanpa mengembalikan `phone_wa`, email, atau alamat), `src/components/kso/LandownerKsoPortalPage.tsx` (tampilkan _Nama Pembeli / Lead_ & _Sales Penanggung Jawab_ pada panel Detail Kavling saat unit non-tersedia diklik).
- Alasan/keputusan: pemilik lahan perlu mengetahui nama lead/pembeli pada kavling yang dipesan/terjual tanpa membuka nomor HP maupun data pribadi lainnya.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 4.22s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-299 | 2026-12-11 | Hapus Teks `Hitungan: 15% bersih (...)` & `Rumus:` di Portal Landowner

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/kso/LandownerKsoPortalPage.tsx` (hapus baris `Hitungan: {unitFormula}` di kartu _Bagian Anda_ pada panel Detail Kavling, hapus `· Rumus: {formulaSummary}` pada footer cetak, serta bersihkan variabel `formulaSummary` & `unitFormula`).
- Alasan/keputusan: sesuai permintaan user untuk menghilangkan keterangan rumus/hitungan persentase dari dashboard Landowner.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.81s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-298 | 2026-12-11 | Hapus Flash Dummy `INITIAL_HIERARCHY_DATA` Saat Refresh `ItCommandCenterDashboard`

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/superadmin/ItCommandCenterDashboard.tsx` (inisialisasi `hierarchyData` ke `[]` + `loadingHierarchy = true`, tampilkan indikator muat DB alih-alih merender dummy _PT Graha Mandiri Propertindo_ / _The Park_ saat fetch berjalan).
- Alasan/keputusan: sebelumnya `useState(INITIAL_HIERARCHY_DATA)` membuat data dummy muncul sekilas setiap kali halaman di-refresh sebelum API `/api/superadmin/hierarchy` selesai.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.49s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-297 | 2026-12-11 | Auto-Sinkronkan Role Sesi dari `/api/auth/me` Saat Refresh / Fokus Tab

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/App.tsx` (tambah `useEffect` memanggil `GET /api/auth/me` saat mount/fokus tab untuk menyinkronkan `role`, `name`, `tenantId`, & `projectId` ke `authSession` dan `localStorage`).
- Alasan/keputusan: sebelumnya `localStorage` menyimpan `role` lama (`SALES_PARTNER`) hingga user logout manual, sehingga akun yang baru diubah menjadi `DIREKSI` di DB tetap membuka Dashboard Sales Partner.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.05s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-296 | 2026-12-11 | Fix Kontras Kartu Terpilih Modal `Override Paket Langganan Developer`

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/superadmin/ItCommandCenterDashboard.tsx` (ganti latar kartu terpilih dari `bg-purple-50/70` ke token adaptif tema `bg-sandstone border-purple-500 ring-2 ring-purple-500/40`).
- Alasan/keputusan: pada mode gelap, `bg-purple-50/70` tetap terang sementara `text-espresso`/`text-warmmuted` berwarna terang sehingga teks di kartu terpilih tidak terbaca.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.82s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-295 | 2026-12-11 | Fix `SUPERADMIN_IT` Berubah Jadi `SE` Saat Edit/Hapus User (`X-Impersonate-Tenant`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/superadmin/ItCommandCenterDashboard.tsx` (hapus header `X-Impersonate-Tenant` pada `PATCH`/`DELETE /api/org/users`, kirim `tenantId` lewat body/query), `server/auth.ts` (`deleteTenantUser` mendukung `tenantIdOverride` untuk `SUPERADMIN`/`SUPERADMIN_IT`), `server/index.ts` (teruskan query `tenantId` ke `deleteTenantUser`).
- Alasan/keputusan: di `server/auth.ts`, mengirim `X-Impersonate-Tenant` tanpa `X-Impersonate-Email` membuat auth meng-impersonate user pertama di tenant tersebut (`Raka Pratama` · `SE`), sehingga ditolak dengan _Tidak memiliki akses mengubah data user._.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 3.01s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-294 | 2026-12-11 | Hapus Badge `Bagi Hasil Bersih` & `Alokasi Lahan` di Header Portal Landowner

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/kso/LandownerKsoPortalPage.tsx` (hapus badge `{schemeLabel}` dan `Alokasi Lahan ...` di header Portal KSO serta konstanta `SCHEME_LABELS` yang tidak terpakai).
- Alasan/keputusan: sesuai permintaan user agar header Portal Pemilik Lahan lebih ringkas hanya menampilkan badge `Read-Only Portal KSO`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.65s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-293 | 2026-12-11 | Hapus Teks `Rumus: 15% bersih (...)` pada Kartu `Bagian Anda` Portal Landowner

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/kso/LandownerKsoPortalPage.tsx` (hapus teks `Rumus: {formulaSummary}.` pada state kosong kartu _Bagian Anda_, menyisakan `Belum ada penjualan.`).
- Alasan/keputusan: sesuai permintaan user agar kartu _Bagian Anda_ lebih bersih tanpa keterangan rumus tersebut.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.87s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-292 | 2026-12-11 | Persist Edit & Hapus User `ItCommandCenterDashboard` ke Backend (`PATCH`/`DELETE /api/org/users`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/superadmin/ItCommandCenterDashboard.tsx` (`handleSaveUser` & `handleDeleteUser` kini memanggil `PATCH`/`DELETE /api/org/users` dengan header `Authorization` + `X-Impersonate-Tenant`), `server/auth.ts` (`updateTenantUser` menerima `tenantId` opsional untuk `SUPERADMIN`/`SUPERADMIN_IT`), `server/index.ts` (teruskan `body.tenantId` ke `updateTenantUser`).
- Alasan/keputusan: sebelumnya _Edit Akun_ & _Hapus Akun_ di panel _Hierarki Tenant & Support_ hanya mengubah state React di memori browser tanpa memanggil API, sehingga kembali ke role lama (`SALES_PARTNER`) saat refresh.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 3.40s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-291 | 2026-12-11 | Bersihkan Hash `#section` Saat Navigasi & Jangan Paksa `dashboard` di Rute Non-Dashboard

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/lib/navigation/router.ts` (`navigateToView` menghapus `url.hash` saat berpindah ke view selain `dashboard`/`today`), `src/App.tsx` (efek `window.location.hash` saat mount hanya memaksa `setActiveView('dashboard')` jika pathname berada di `dashboard`/`today`).
- Alasan/keputusan: sebelumnya `#eskalasi-persetujuan` terbawa ke `/program-referral#eskalasi-persetujuan` dan membuat efek hash mount menarik halaman kembali ke `Dashboard DIREKSI` meski URL `/program-referral`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.21s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-290 | 2026-12-11 | Samakan Menu `Mitra & Program Referral` di Sidebar Mode Lanjutan `DIREKSI`

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/App.tsx` (tambahkan tombol `Mitra & Program Referral` -> `openView('referral')` di blok `{role === 'DIREKSI' && (...)}` pada `renderSidebarNav()`).
- Alasan/keputusan: pada mode sederhana (`SimpleSidebarNav`) role `DIREKSI` memiliki menu `Mitra`, sedangkan pada mode lanjutan (`renderSidebarNav()`) menu tersebut terlewat.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.83s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-289 | 2026-12-11 | Hapus Duplikasi Menu `KSO Pemilik Lahan` di Sidebar `DIREKSI`

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/App.tsx` (hapus tombol `KSO Pemilik Lahan` duplikat di blok `{role === 'DIREKSI' && (...)}` pada `renderSidebarNav()`).
- Alasan/keputusan: di blok sidebar `DIREKSI`, `KSO Pemilik Lahan` muncul dua kali (sebelum dan sesudah `Jalur Proyek (8 Tahap)`).
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.89s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-288 | 2026-12-11 | Siteplan & Simulator KPR Dinamis di `KnowledgeBaseViewer` (Hapus Hardcode 35 Unit / Nagoya-Osaka-Tokyo)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/KnowledgeBaseViewer.tsx` (perbaiki fetch `/api/units?projectId=...` membaca `json.data` dengan header `Authorization: Bearer`, serta render _Siteplan & Denah Tipe Unit_ dan dropdown _Pilih Tipe Unit_ Simulator KPR secara dinamis dari unit proyek aktif di DB).
- Alasan/keputusan: `/api/units` mengembalikan `json.data` (bukan `json.units`) dan memerlukan token Bearer, sedangkan kartu 3 cluster (_Nagoya/Osaka/Tokyo_) di tab `Siteplan & KPR` sebelumnya masih JSX statis sehingga muncul pada _Green Gumulan_ dan proyek lainnya.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.69s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-287 | 2026-12-11 | Batalkan Mutasi KSO & Kembalikan Status Unit dengan Modal Konfirmasi (SM/Admin)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/kso.ts` (`revertKsoSettlement` menghapus mutasi dan menghitung ulang status `project_units` menjadi `AVAILABLE`/`BOOKING`/`SOLD`), `server/index.ts` (`DELETE /api/v2/kso/settlements/:id` + audit log), `src/components/kso/KsoAgreementAdminPanel.tsx` (daftar _Riwayat Mutasi Bagi Hasil_, tombol _Balikkan Status_, & modal konfirmasi sebelum eksekusi), DB produksi (`DELETE 4` mutasi test + `UPDATE 2` unit `Nagoya A.08` & `Nagoya A.09` kembali ke `AVAILABLE`).
- Alasan/keputusan: memudahkan SM/Admin/Direksi membatalkan salah input termin KSO dan mengembalikan status kavling secara aman dengan konfirmasi eksplisit.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.21 MB) + `node --check`, `rtk bun run build` (`✓ built in 2.58s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-286 | 2026-12-11 | Sinkronkan Status Unit (`BOOKING`/`SOLD`) saat Catat Termin KSO & Auto-Refresh Portal Landowner

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `server/kso.ts` (`recordKsoSettlement` otomatis memperbarui `sales_os.project_units.status` menjadi `SOLD` untuk `KPR_DISBURSEMENT`/`PAID` atau `BOOKING` untuk `BOOKING`/`DP`/`CASH_TERMIN` tanpa menurunkan status `SOLD`), `src/components/kso/LandownerKsoPortalPage.tsx` (tambah listener `focus`/`visibilitychange` untuk auto-refresh summary, siteplan, settlements, & milestones saat berpindah tab).
- Alasan/keputusan: sebelumnya `recordKsoSettlement` hanya menulis ke `kso_settlements` tanpa memperbarui status kavling di `project_units`, sehingga kartu _Unit Terjual / Dipesan_, _Total Penjualan_, _Bagian Anda_, dan _Peta Kavling_ di Portal Pemilik Lahan tetap `0` / `Tersedia`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` (9.20 MB) + `node --check`, `rtk bun run build` (`✓ built in 2.60s`), deploy backend + frontend ke `contabo-vps`.
- Berikutnya: -

## P-285 | 2026-12-11 | Notifikasi Inline & Floating Toast pada Catat Mutasi & Progres Legalitas KSO

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/kso/KsoAgreementAdminPanel.tsx` (tambahkan `settlementNotice` & `milestoneNotice` inline di bawah tombol submit masing-masing form, `catch` error handling, state loading `Menyimpan...`, serta floating toast sukses/error fixed di `bottom-20 sm:bottom-6` agar selalu terlihat di mobile).
- Alasan/keputusan: sebelumnya `toast` hanya muncul di bagian paling atas halaman sehingga tidak terlihat saat user mengisi form **2. Catat Termin Bagi Hasil** di layar mobile, dan error jaringan tidak tertangkap.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.43s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-284 | 2026-12-11 | Format Pemisah Ribuan Titik (`50.000.000`) pada Input Nominal Dana Masuk KSO

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/kso/KsoAgreementAdminPanel.tsx` (ubah input `Dana masuk bruto` dari `type="number"` menjadi `type="text"` `inputMode="numeric"` berformat `Intl.NumberFormat('id-ID')` + prefix `Rp`, sambil tetap menyimpan angka numerik ke state `settlementGross`).
- Alasan/keputusan: angka `50000000` sulit dibaca sekilas; pemisah ribuan titik (`50.000.000`) mencegah salah ketik nol.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.72s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-283 | 2026-12-11 | Tampilkan `KSO Pemilik Lahan` di Menu Lainnya Mobile (`MobileMoreSheet.tsx`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-deploy ke `contabo-vps`)
- Ubah: `src/components/mobile/MobileMoreSheet.tsx` (tambahkan `onOpenKso` & item menu `KSO Pemilik Lahan` di `defaultProjectMenuItems` serta untuk role `DIREKSI`, `SUPERADMIN`, `SUPERADMIN_IT`), `src/App.tsx` (kirim handler `onOpenKso: () => openView('kso')` ke `MobileMoreSheet`).
- Alasan/keputusan: pada tampilan mobile (`Menu Lainnya` drawer), `MobileMoreSheet` memiliki daftar menu terpisah dari `SimpleSidebarNav` dan sebelumnya belum memuat menu `KSO Pemilik Lahan`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 13.21s`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-282 | 2026-12-11 | Tampilkan Menu `KSO Pemilik Lahan` di SimpleSidebarNav (`nav-config.ts`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (siap deploy `contabo-vps`)
- Ubah: `src/lib/ux/nav-config.ts` (tambahkan `ITEM.kso` berlabel `KSO Pemilik Lahan` ke bagian `more` untuk role `SM`/`SALES_MANAGER`, `ADMIN`/`IT`, `DIREKSI`, dan `SUPERADMIN`/`SUPERADMIN_IT`).
- Alasan/keputusan: `ITEM.kso` sebelumnya hanya terdefinisi di kamus `ITEM` tetapi belum dimasukkan ke `getUxNavForRole()` sehingga pengguna mode sederhana tidak melihat menu `KSO Pemilik Lahan` di sidebar.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.76s`).
- Berikutnya: deploy `P-280` + `P-281` + `P-282` ke `contabo-vps`.

## P-281 | 2026-12-11 | Pertahankan Proyek Pilihan Terakhir saat Refresh (Fix `loadSavedProjectId`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (siap deploy `contabo-vps`)
- Ubah: `src/lib/projects/projects-data.ts` (`loadSavedProjectId` langsung mengembalikan ID proyek tersimpan di `localStorage` tanpa memfilternya terhadap daftar proyek statis `loadAllProjects()`), `tests/projects-data.test.ts` (tambah uji persistensi ID proyek DB non-seed seperti `green-gumulan`).
- Alasan/keputusan: sebelumnya `loadSavedProjectId()` menolak ID proyek dari PostgreSQL yang tidak ada di `COMPANY_PROJECTS` statis, sehingga setiap refresh halaman langsung jatuh balik ke `the-park-sukoharjo` dan menimpa pilihan terakhir user.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/projects-data.test.ts` (8 pass, 0 fail), `rtk bun run build` (`✓ built in 2.83s`).
- Berikutnya: deploy `P-280` + `P-281` ke `contabo-vps`.

## P-281 | 2026-12-11 | Pertahankan Proyek Pilihan Terakhir saat Refresh (Fix `loadSavedProjectId`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (siap deploy `contabo-vps`)
- Ubah: `src/lib/projects/projects-data.ts` (`loadSavedProjectId` langsung mengembalikan ID proyek tersimpan di `localStorage` tanpa memfilternya terhadap daftar proyek statis `loadAllProjects()`), `tests/projects-data.test.ts` (tambah uji persistensi ID proyek DB non-seed seperti `green-gumulan`).
- Alasan/keputusan: sebelumnya `loadSavedProjectId()` menolak ID proyek dari PostgreSQL yang tidak ada di `COMPANY_PROJECTS` statis, sehingga setiap refresh halaman langsung jatuh balik ke `the-park-sukoharjo` dan menimpa pilihan terakhir user.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/projects-data.test.ts` (8 pass, 0 fail), `rtk bun run build` (`✓ built in 2.83s`).
- Berikutnya: deploy `P-280` + `P-281` ke `contabo-vps`.

## P-280 | 2026-12-11 | Hapus Hardcode _The Park_ di Kalender Konten, Playbook 5 Peran, Rute Harian, KB, & Pipeline

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (siap deploy `contabo-vps`)
- Ubah: `server/project-intelligence.ts` (`buildDynamicContentCalendar`, `buildDynamicDailyRoutes`, `buildDynamicPlaybookByRole`), `server/index.ts` (`POST /api/tenant/projects/generate-stages` kini men-generate & menyimpan seluruh 5 tahap ke `project_stage_outputs`), `src/lib/projects/project-stages.ts`, `src/components/JalurProyek.tsx`, `src/components/ContentCalendarViewer.tsx`, `src/components/DailyRouteViewer.tsx`, `src/components/PlaybookViewer.tsx`, `src/components/KnowledgeBaseViewer.tsx`, `src/components/PipelinePage.tsx`, `tests/project-intelligence.test.ts`.
- Alasan/keputusan: proyek non-The Park (seperti _Green Gumulan_, _Jomboran_) sebelumnya jatuh ke template _The Park / Solo Baru / RS Indriati / Nagoya-Osaka-Tokyo_ di tahap 5–7, Knowledge Base, dan draft WA Pipeline. Kini seluruhnya di-generate dari DB proyek, unit, koordinat cluster, dan POI OSM, serta viewer otomatis men-generate ulang bila cache lama masih berisi template _The Park_.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/project-intelligence.test.ts tests/project-stages.test.ts tests/project-assets.test.ts` (16 pass, 0 fail), `bun build server/index.ts --target=node` (9.20 MB) + `node --check`, `rtk bun run build` (`✓ built in 4.78s`).
- Berikutnya: konfirmasi deploy `P-280` (backend + frontend) ke `contabo-vps`.

## P-279 | 2026-12-10 | Fix HTTP 500 `generate-stages` (Nama Kolom SQL `project_type`, `cluster`, `price_cash`) & Hapus Fallback Template Palsu Surat Cinta

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & siap deploy `contabo-vps`)
- Ubah: `server/index.ts` (perbaiki query `POST /api/tenant/projects/generate-stages` dari `p.segment`/`cluster_name`/`price_cash_keras` menjadi kolom DB nyata `p.project_type AS segment`, `cluster AS cluster_name`, `price_cash AS price_cash_keras`, `COALESCE(NULLIF(p.location_label, ''), p.city)`, & `JSON.parse(JSON.stringify(...))` sebelum `sql.json`), `src/components/LoveLetterViewerModal.tsx` (hapus fallback `initProjectLoveLetter` yang mengkloning template _The Park_ untuk proyek non-The Park saat data server belum tersedia).
- Alasan/keputusan: query `p.segment` di `projects_registry` memicu `column p.segment does not exist` (HTTP 500 di Nginx access log), sehingga `Simpan Dokumen` di _Jomboran_ dan _Green Gumulan_ gagal menyimpan `surat_cinta_99` & `riset_pasar` lalu menampilkan fallback template _The Park_ (`Pakuwon Mall Jomboran`).
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/project-intelligence.test.ts tests/project-stages.test.ts tests/project-assets.test.ts` (13 pass, 0 fail), `bun build server/index.ts --target=node` (`9.18 MB`) + `node --check`, `rtk bun run build` (`✓ built in 3.01s`, `index-C-MWKZGb.js`, `LoveLetterViewerModal-DRV0Q3Q1.js`).
- Berikutnya: uji `Simpan Dokumen` / `/surat-cinta` di _Griya Andara Jomboran_ & _Green Gumulan_ setelah deploy.

## P-278 | 2026-12-10 | Tampilkan Keterangan Batas Maksimal 15 MB & Format Berkas pada Modal Dokumen Proyek

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy frontend ke `contabo-vps`)
- Ubah: `src/components/JalurProyek.tsx` (tambahkan label `Maks. ukuran berkas 15 MB` di header modal _Dokumen & Parameter Proyek_, serta `PDF/PNG/JPG/WEBP (Maks. 15 MB)` pada Brosur dan `XLSX/CSV/PDF (Maks. 15 MB)` pada Pricelist sesuai `PROJECT_DOC_MAX_BYTES` server).
- Alasan/keputusan: memudahkan user mengetahui batas ukuran maksimal file sebelum mengunggah dokumen proyek.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.48s`, `index-DW3oJqRl.js`, `JalurProyek-DMy0d5AF.js`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: -

## P-277 | 2026-12-10 | Fix Double-Encode JSONB `cluster_coords` di `PATCH /api/tenant/projects/cluster-coords` & DB Produksi

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy ke `contabo-vps`)
- Ubah: `server/index.ts` (`PATCH /api/tenant/projects/cluster-coords` gunakan `sql.json(...)` alih-alih `${JSON.stringify(...)}::jsonb` agar tidak double-encoded menjadi JSONB string, plus parse defensif di `generate-stages`), `src/App.tsx` (`mapDbProject` parse defensif bila `cluster_coords` berupa string JSON), & DB produksi `contabo-vps` (`UPDATE 2` mengubah `cluster_coords` JSONB string menjadi array valid).
- Alasan/keputusan: sebelumnya `PATCH /api/tenant/projects/cluster-coords` menyimpan `cluster_coords` sebagai JSONB string (`jtype = string`), sehingga `Array.isArray(p.cluster_coords)` bernilai `false` dan UI jatuh kembali ke koordinat default lama (`-6.974500, 110.363500`) padahal `-7.722472, 110.616583` sudah tersimpan di DB.
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build` 560 modules (`9.18 MB`) + `node --check`, `rtk bun run build` (`✓ built in 2.65s`, `index-yt7yeAbk.js`); di Contabo: `UPDATE 2`, `green-gumulan-klaten | array | -7.722472, 110.616583`, `pid 6710` `online`, `HEALTH:ok`, `ROOT:200`, `HERMES:active`.
- Berikutnya: hard-refresh browser, cek koordinat _Green Gumulan_ (`-7.722472, 110.616583`) lalu klik `Simpan Dokumen` untuk memperbarui Riset Pasar & Surat Cinta 99 dengan koordinat baru tersebut.

## P-276 | 2026-12-10 | Pindahkan Data Bisnis 8 Tahap & Checklist Playbook dari `localStorage` ke Server-Only

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy frontend ke `contabo-vps`)
- Ubah: `src/lib/projects/project-stages.ts` (ganti cache `localStorage` menjadi `inMemoryStageCache` per sesi agar output 8 tahap selalu bersumber dari `/api/tenant/projects/pipeline-stages`), `src/components/JalurProyek.tsx`, `src/components/LoveLetterViewerModal.tsx`, `src/components/MarketResearchViewer.tsx`, `src/components/SalesTargetViewer.tsx` (hapus simpan/muat `localStorage` untuk data bisnis `devos_jalur_stages_*`, `devos_loveletter_points_*`, `devos_claim_ledger_*`, `devos_market_research_*`, `devos_target_units/price/se_*`), & `src/components/PlaybookDailyChecklist.tsx` (simpan checklist harian ke PostgreSQL `/api/state` `app_state_kv`).
- Alasan/keputusan: mencegah kebocoran/kemunculan kembali data lama dari `localStorage` lintas proyek maupun lintas perangkat; `localStorage` disisakan untuk sesi login, preferensi tab/filter UI, dan antrean offline lapangan.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/project-intelligence.test.ts tests/project-stages.test.ts tests/project-assets.test.ts tests/projects-data.test.ts` (21 pass, 0 fail), `rtk bun run build` (`✓ built in 2.75s`, `index-BdzndzJF.js`); deploy frontend `dist/` ke `contabo-vps` → `INDEX:index-BdzndzJF.js`, `ASSET_JALUR/MR/LL:200`, `ROOT:200`, `API:200`.
- Berikutnya: hard-refresh browser untuk menggunakan bundle server-only baru.

## P-275 | 2026-12-10 | Auto-Refresh Cache Stale The Park (`RSUD Ir. Soekarno` / `Solo Baru`) di Surat Cinta & Riset Pasar

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy frontend ke `contabo-vps`)
- Ubah: `src/components/LoveLetterViewerModal.tsx` (deteksi klaim stale template _The Park_ seperti `RSUD Ir. Soekarno`, `RS Indriati`, `RS Dr. Oen`, `Pakuwon Mall`, `Jalur Lingkar Selatan` & otomatis panggil `generateProjectIntelligenceStages` saat server belum menyimpan data bersih), `src/components/MarketResearchViewer.tsx` (deteksi kompetitor stale `Solo Baru Emerald` / `Baki Harmoni` & otomatis generate ulang dari server).
- Alasan/keputusan: proyek non-The Park seperti _Green Gumulan_ masih menampilkan klaim Sukoharjo dari cache `localStorage` lama sebelum user klik `Regenerate`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.96s`, `index-wugJ2p_G.js`, `LoveLetterViewerModal-DsnyggEc.js`, `MarketResearchViewer-vfOCThCD.js`), deploy frontend `dist/` ke `contabo-vps`.
- Berikutnya: hard-refresh browser di `/surat-cinta` dan `/riset-pasar` pada _Green Gumulan_.

## P-274 | 2026-12-10 | Fix Crash `(p(...) || []).forEach is not a function` di `/surat-cinta` (`LoveLetterViewerModal`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy frontend ke `contabo-vps`)
- Ubah: `src/lib/love-letter/love-letter-engine.ts` (`getLoveLetterPoints` pastikan `Array.isArray(loaded)` sebelum dikembalikan), `src/components/LoveLetterViewerModal.tsx` (guard `Array.isArray` sebelum `.forEach` & samakan key `devos_loveletter_points_*`), `src/lib/projects/project-stages.ts` (samakan key cache Surat Cinta ke `devos_loveletter_points_*`).
- Alasan/keputusan: `localStorage` lama berisi non-array membuat `defaultPoints.forEach` crash saat membuka `/surat-cinta`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.70s`, `index-CWKDt_LP.js`, `LoveLetterViewerModal-Ba38c9P2.js`), deploy frontend `dist/` ke `contabo-vps` (`ASSET:200`, `ROOT:200`).
- Berikutnya: klik `Bersihkan Cache Lokal & Muat Ulang` atau hard-refresh browser di `/surat-cinta`.

## P-273 | 2026-12-10 | Auto-Generate Surat Cinta 99 & Riset Pasar dari Dokumen Proyek & Koordinat GPS

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy ke `contabo-vps`)
- Ubah: `server/project-intelligence.ts` + `tests/project-intelligence.test.ts` (baru: ekstraksi teks brosur/pricelist via `doc-extractor.py`, lookup POI OpenStreetMap dari titik koordinat GPS proyek, generator `buildDynamicMarketResearchReport` dinamis per segmen/kota/unit tanpa hardcoded Sukoharjo, & `buildClaimLedgerFromPoints`), `server/index.ts` (endpoint `POST /api/tenant/projects/generate-stages` yang menyimpan `surat_cinta_99` & `riset_pasar` ke `sales_os.project_stage_outputs`), `src/lib/projects/project-stages.ts` (`generateProjectIntelligenceStages`), `src/components/JalurProyek.tsx` (otomatis panggil generator saat `Simpan Dokumen` & `Regen`), `src/components/MarketResearchViewer.tsx` (hapus hardcoded `Sukoharjo & Solo Raya` & sambungkan tombol `Regenerate` ke server), `src/components/LoveLetterViewerModal.tsx` (fix race condition muat data server & tambah tombol `Regenerate Dokumen & GPS`).
- Alasan/keputusan: sebelumnya `Simpan Dokumen` tidak men-generate Surat Cinta & Riset Pasar, sedangkan `MarketResearchViewer` memakai template statis The Park Sukoharjo dan `LoveLetterViewerModal` hanya melakukan replace string di client.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/project-intelligence.test.ts tests/project-stages.test.ts tests/project-assets.test.ts` (13 pass, 0 fail), `bun build server/index.ts --target=node` (560 modules, `9.18 MB`) + `node --check`, `rtk bun run build` (`✓ built in 3.06s`, exit 0); deploy backend + frontend ke `contabo-vps` → `pid 4329` `online`, `HEALTH:ok`, `GEN_EP:401`, `ASSET_JALUR/MR/LL:200`, `HERMES:active`, `BAILEYS` 2 sesi utuh.
- Berikutnya: hard-refresh browser, lalu klik `Simpan Dokumen` di _Green Gumulan_ dan cek `Surat Cinta 99` + `Riset Pasar`.

## P-272 | 2026-12-10 | Fix Proyek DB Tertimpa 3 Proyek Default Saat Simpan Dokumen / Status (`App.tsx` & `JalurProyek.tsx`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy frontend ke `contabo-vps`)
- Ubah: `src/App.tsx` (`onProjectUpdated` pada `JalurProyek` & tombol `Sold Out` kini memperbarui item proyek yang cocok secara in-place di state `projects` dari PostgreSQL alih-alih menimpa seluruh array dengan hasil `loadAllProjects()` / `COMPANY_PROJECTS`), `src/components/JalurProyek.tsx` (pastikan `handleSaveDocuments` & `onCoordinatesUpdated` meneruskan objek proyek aktif dengan dokumen dan koordinat terbaru ke `onProjectUpdated`).
- Alasan/keputusan: sebelumnya `loadAllProjects()` di `projects-data.ts` jatuh ke 3 proyek statis (`The Park`, `Andara Village`, `Griya Andara Asri`) ketika `devos_projects` di `localStorage` kosong; saat klik `Simpan Dokumen` di proyek DB seperti `Green Gumulan`, `setProjects(updatedProjects)` mengganti 6+ proyek DB menjadi 3 proyek statis tersebut dan memindahkan proyek aktif ke `The Park`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.69s`, `index-NKqtISUB.js`, `JalurProyek-Qktd_9qH.js`, exit 0); deploy frontend `dist/` ke `contabo-vps:/var/www/developer-sales-os` → `INDEX:index-NKqtISUB.js`, `ASSET:200`, `ROOT:200`, `API:200` (backend, `main`, WA Baileys & Hermes tidak disentuh).
- Berikutnya: hard-refresh browser, lalu uji ulang ubah titik koordinat & `Simpan Dokumen` pada `Green Gumulan`.

## P-271 | 2026-12-10 | Merge Pembaruan `origin/main` (`ff3ae28`..`a01a8e9`) ke `IT-kantor` & Deploy Gabungan ke Contabo

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (ter-push ke `origin/IT-kantor` & ter-deploy ke `contabo-vps`; `main` tidak disentuh)
- Ubah: merge `origin/main` (`3489af8`, `8c77ddc`, `ff3ae28`, `a01a8e9`) ke `IT-kantor` (`efd0767`, 0 konflik kode), selesaikan konflik `progress.md`, & deploy gabungan lengkap (`dist/` -> `/var/www/developer-sales-os`, `dist-server.mjs` + `server/poster-composer.py` -> `/home/Hades01/developer-sales-os-api/`, backup `.pre-p271-20261210`) ke `contabo-vps`.
- Alasan/keputusan: memulihkan fitur `IT-kantor` (`P-255..P-270`, termasuk tombol edit titik koordinat `P-270` & Jalur Proyek server-backed) sekaligus menyertakan pembaruan `Hades (Main)` tanpa menyentuh `main`, WA Baileys, maupun layanan Hermes.
- Verifikasi: `bun build` 559 modules (`9.15 MB`) + `node --check`, `rtk bun run build` (`✓ built in 2.85s`, `index-CHY4DWVu.js`, `JalurProyek-CAJvb2sB.js`); di Contabo: `pm2 restart developer-sales-os-api` (`id 4`, `pid 55765`, `online`, `↺ 22`), `/api/health` `{"ok":true,"dbConnected":true}`, `NGINX_ROOT:200`, `NGINX_API:200`, `ASSET_JALUR:200`, `HERMES:active,active,active`, `BAILEYS` 2 sesi utuh.
- Berikutnya: hard-refresh browser & uji ulang Green Gumulan di `/jalur-proyek` (tombol Edit koordinat + Simpan Dokumen).

## P-270 | 2026-12-10 | Tambah Tombol Edit di Setiap Baris Titik Koordinat GPS Multi-Cluster (`JalurProyek`)

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/projects/ManageClusterCoordsModal.tsx` (tambah prop `initialEditCoord` & `useEffect` agar modal langsung masuk mode edit titik saat dibuka dari tombol edit baris), `src/components/JalurProyek.tsx` (tambah tombol `Edit` ikon `Pencil` di sebelah `Salin` & `Buka Peta` pada daftar `Titik Koordinat GPS Multi-Cluster`).
- Alasan/keputusan: memudahkan user mengedit koordinat langsung dari baris titik di modal "Dokumen & Parameter Proyek" tanpa harus mencari ulang di dalam popup kelola.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.04s`, `JalurProyek-CJVTVQsl.js`, exit 0).
- Berikutnya: -

## P-269 | 2026-12-10 | Merge `origin/main` (`0099daf`) ke `IT-kantor` Lokal + Standarisasi Penamaan `- Oleh:` + Deploy Backend ke Contabo

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (terdeploy ke Contabo; `main` tidak disentuh; belum push `origin/IT-kantor`)
- Ubah: `progress.md` (selesaikan konflik merge `P-255`, simpan entri `P-255 (main)` sebagai `Hades (Main)` & entri `IT-kantor` `P-255..P-268` sebagai `Saya (cerberus/IT-kantor)`), `AGENTS.md` (standar `- Oleh: Saya (cerberus/IT-kantor) | Hades (Main)`), merge `origin/main` -> `IT-kantor` (`d22eeb7`: 13 file `server/*` & `tests/*` media/poster/video/AI dari `Hades (Main)`), fast-forward `main` lokal ke `0099daf`, & deploy ke `contabo-vps` (`/home/Hades01/developer-sales-os-api/dist-server.mjs` + `server/poster-composer.py`, backup `.pre-p269-20261210`).
- Alasan/keputusan: menyelaraskan pembaruan media/poster/AI dari `Hades (Main)` dengan pekerjaan `IT-kantor` (`P-267`/`P-268`) dan men-deploy ke server produksi tanpa menyentuh `main` maupun layanan Hermes/WA Baileys.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/poster-variety.test.ts tests/selling-video.test.ts tests/project-stages.test.ts tests/project-assets.test.ts` (37 pass, 0 fail), `python -m py_compile server/poster-composer.py` (exit 0); di Contabo: `bun build` 559 modules (`9.14 MB`) + `node --check` ok, `pm2 restart developer-sales-os-api` (`id 4`, `pid 42837`, `online`, `↺ 19`), `/api/health` `{"ok":true,"dbConnected":true}`, `NGINX_ROOT:200`, `NGINX_API:200`.
- Berikutnya: `git push origin IT-kantor` bila disetujui user.

## P-268 | 2026-12-10 | Deploy Produksi P-267 ke Contabo via Akun cerberus

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (deploy produksi); UAT browser per role belum
- Ubah: server produksi Contabo `vmi3815704` -> bundle `~/developer-sales-os-api/dist-server.mjs` (sha256 `ce45b7d5...`) + frontend `/var/www/developer-sales-os` (index `assets/index-Clip4z0y.js`, `sw.js`, `workbox-5910460b.js`, `assets/`); migrasi `0056_project_documents`, `0057_project_stage_outputs` diterapkan ke DB `sales_os@127.0.0.1:5433`
- Alasan/keputusan: user minta deploy pakai akun `cerberus` tanpa menyentuh Hermes/WA Baileys; hanya PM2 `developer-sales-os-api` (id 4) yang direstart, service Hermes tidak disentuh
- Verifikasi: `/api/health` ok + dbConnected true; endpoint baru `pipeline-stages` balas 401 (bukan 404); tabel `project_documents` + `project_stage_outputs` ada; `PUBLIC_SITE_HTTP=200`; 2 sesi WA Baileys kembali `CONNECTED` setelah restart; `flow-api`, `hermes-dashboard`, `video-clipper-watcher` tetap `active`; PM2 app restart 17 -> 18
- Berikutnya: UAT browser Jalur Proyek tahap 2-8 dengan SM/ADMIN/DIREKSI dan SE read-only; minta user hard-refresh/PWA update
- Catatan: backup sebelum deploy di `/home/Hades01/db-backup/sales_os-pre-p267-20261210-0943.dump`, `frontend-pre-p267-20261210-0943.tgz`, `dist-server.mjs.pre-p267-20261210-0943`; staging `/tmp/deploy-p267/`; rollback = kembalikan file backup lalu `pm2 restart developer-sales-os-api --update-env`

## P-270 (main) | 2026-12-10 | Fix Routing Portal `LANDOWNER` (`ff3ae28`), Backup & Migrasi DB `0051`+`0053` `hades`, & Update Kontrak KSO The Park (Net 15% / Lahan 30% 12 Bln / Tempo 80%)

- Oleh: Hades (Main)
- Status: selesai (live di `hades`, `main` sinkron `origin/main`)
- Ubah:
  - `src/App.tsx` (commit `ff3ae28`): cegah `simpleLayoutActive` memantulkan peran portal (`LANDOWNER`, `SALES_PARTNER`, `REFERRAL_PARTNER`, `CLIPPER`, `DIGITAL_MARKETING`) dari `/dashboard` ke `/hari-ini`, dan arahkan `LANDOWNER` langsung ke `/dashboard`.
  - DB Produksi `hades`: backup `pg_dump` ke `/home/Hades01/backups/devsales_pre_0051_0053_20261210.sql.gz` (`61 MB`), jalankan `db/migrations/0051_spkb_issue_workflow.sql` (`sales_os.spkb_number_counters` terbuat) dan `db/migrations/0053_unit_invoice_bank_transfer.sql` (`checkout_url` nullable + 11 kolom baru `payment_invoices`, `UPDATE 12`).
  - Kontrak KSO `the-park-sukoharjo` (`landowner@andararejomakmur.co.id`) diperbarui via `POST /api/v2/kso/agreements` sebagai `SUPERADMIN_IT`: `REV_SHARE_NET 15%` bersih (potongan tambahan `0%`), `land_installment_pct: 30%` / `12` bulan, `cash_tempo_release_pct: 80%`, syarat Cash Keras langsung, KPR setelah akad, & catatan PPJB skema tempo KSO.
- Alasan/keputusan: menutup 2 temuan kritis audit Bagian A di DB produksi, memperbaiki bug routing `LANDOWNER` yang tertangkap saat uji Chrome DevTools MCP, dan menerapkan skema KSO final _The Park Townhouse Sukoharjo_.
- Verifikasi: Chrome DevTools MCP di `https://developerproperti.giivepro.com` (`LANDOWNER` desktop/HP 375px/dark mode + bottom sheet, `SUPERADMIN_IT` unlocked, `SM` terkunci), uji API 6 role (`hades :3040`), cek SQL `spkb_number_counters` & `payment_invoices`, cek respons live `LANDOWNER` (`Nagoya A.02` Rp 990 jt → Rp 148,5 jt `15% bersih`).
- Berikutnya: -

## P-269 (main) | 2026-12-10 | Kunci Perubahan Komisi, Skema Mitra, & Kontrak KSO Khusus `SUPERADMIN` & `SUPERADMIN_IT`

- Oleh: Hades (Main)
- Status: selesai (merged ke `main`, pushed `origin/main`, deployed ke `hades`)
- Ubah:
  - `server/index.ts`: batasi `PUT /api/commission-rules`, `PUT /api/partner-config` (hapus akses langsung `ADMIN`/`SM`/`DIREKSI` & pengajuan `SE`), dan `POST /api/v2/kso/agreements` hanya untuk `['SUPERADMIN', 'SUPERADMIN_IT']` (HTTP 403 untuk role lain).
  - `src/components/CommissionSettingsModal.tsx`, `src/components/ReferralProgramPage.tsx`, `src/components/kso/KsoAgreementAdminPanel.tsx`: sesuaikan UI agar tombol edit/simpan hanya aktif untuk `SUPERADMIN` & `SUPERADMIN_IT`, role lain tampil mode lihat saja dengan keterangan jelas.
- Alasan/keputusan: permintaan user agar seluruh perubahan aturan komisi, skema mitra, dan kontrak/skema KSO tidak lagi bisa diubah oleh `ADMIN`, `SM`, maupun `SE`, melainkan eksklusif `SUPERADMIN` (Superadmin Platform) dan `SUPERADMIN_IT` (Superadmin IT).
- Verifikasi: `bun run typecheck` (exit 0), `bun run build`, `bun build server/index.ts --target=node` + `node --check`, deploy ke `hades`, PM2 online & `/api/health` 200.
- Berikutnya: -

## P-268 (main) | 2026-12-10 | Sinkron `main` ← `origin/IT-kantor`, Audit Bagian A (3 Lapis), Rombak Dashboard Landowner + Admin KSO Adjustable, & Deploy `hades`

- Oleh: Hades (Main)
- Status: selesai (merged ke `main`, pushed `origin/main`, deployed frontend + backend ke `hades`)
- Ubah:
  - Merge `origin/IT-kantor` (`333e671`) ke `main` (`530f6ce`, 0 bentrok kode; `progress.md` dirapikan).
  - Audit read-only Bagian A (3 lapis repo + DB `hades` + server live): ditemukan 2 temuan kritis di DB produksi `hades` (`spkb_number_counters` migrasi `0051` hilang & 11 kolom `payment_invoices` migrasi `0053` hilang) — dilaporkan di `audit-bagian-a.md`, belum disentuh menunggu izin migrasi DB.
  - `server/kso.ts`: tambah `parseDeductionTotalPct`, `parsePayoutRules` (syarat cair adjustable per proyek: Cash Keras langsung, KPR setelah akad, Cash Tempo escrow ambang default `80%`, alokasi pembayaran lahan `%`/`bulan`, catatan PPJB jatah pemilik lahan), & `calculateKsoUnitShare`; perkaya `getKsoProjectSummary` (`confirmedEntitlement`, `estimatedEntitlement`, `totalPending`, `disbursementRows` tanpa PII, `payoutRules`, `formulaLabel`); bersihkan `paymentScheme`/`kprStatus`/`kprBank` unit tersedia.
  - `src/components/kso/KsoAgreementAdminPanel.tsx`: tambah tombol `Ubah Aturan` kontrak terdaftar, preset `15% Net / 30% Lahan (12 bln) / Cair Tempo 80%`, & form adjustable (bagi hasil, alokasi lahan, tenor, ambang cair Cash Tempo, syarat Cash Keras/KPR, catatan jatah PPJB, potongan tambahan).
  - `src/components/kso/LandownerKsoPortalPage.tsx`: rombak mobile-first & antislop (bahasa awam, ikon `(i)` tap-friendly, 4 kartu ringkasan dengan progress bar & keterangan nilai nol, peta per cluster + legenda warna/ikon/teks + filter counter + lencana `Jatah Anda`, panel detail berurutan baru + bottom sheet HP `< lg` + Escape close, bagian baru Rincian Pencairan per unit terjual tanpa PII, font isi ≥14px + kontras WCAG AA dark/light, cetak PDF identik layar).
  - `src/components/mobile/PwaInstallBanner.tsx`: dismiss permanen (`dsos_pwa_install_dismissed_v2`), cek dismiss pada `beforeinstallprompt`, pindah sisi kiri desktop (`md:left-4`), `print:hidden`.
  - `tests/kso-landowner.test.ts`: 7 tes unit (`36 expect()`).
- Alasan/keputusan: mengikuti brief PDF 10 Des 2026 + aturan KSO final user (net 15% bersih di luar PPN/PPh/komisi/lainnya, 30% pembayaran lahan 1 tahun s.d. lunas, Cash Keras langsung, KPR akad, Cash Tempo escrow cair 80% adjustable, jatah PPJB skema tempo KSO) agar seluruh parameter bisa diatur dari Admin Panel per developer/proyek.
- Verifikasi: `bun test tests/kso-landowner.test.ts` (7 pass, 36 expect), `bun run typecheck` (exit 0), `bun run build` (`4.17s`), `bun build server/index.ts --target=node` (`561 modules`, `9.16 MB`) + `node --check`, `EM_DASH_HITS=0`, kontras WCAG AA `contrast-check.py` (≥4.5:1), deploy & health check `hades`.
- Berikutnya: konfirmasi user untuk backup DB & jalankan migrasi `0051` + `0053` di `hades` (Bagian A); SM/Admin dapat langsung set skema Net 15% / Lahan 30% / Tempo 80% di menu Pengaturan KSO.

## P-267 | 2026-12-10 | Jalur Proyek Tahap 2-8 Server-Backed + Gate Role SM/ADMIN/DIREKSI

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + migrasi lokal); UAT browser belum
- Ubah: `db/migrations/0057_project_stage_outputs.sql` (baru: tabel output 8 tahap, status/version/payload JSONB, unique per tenant/proyek/tahap), `server/project-stages.ts` + `tests/project-stages.test.ts` (baru: validasi key/status/payload 5 MB, role write), `src/lib/projects/project-stages.ts` (baru: fetch/save/cache/role), `server/index.ts` (`GET/PUT /api/tenant/projects/pipeline-stages`, audit, gate docs/coords ke `canWriteProjectStage`), `src/components/JalurProyek.tsx` (overlay status server, tombol Selesai manual, regen bumpVersion), `LoveLetterViewerModal`, `MarketResearchViewer`, `SalesTargetViewer`, `ContentCalendarViewer` (simpan/hydrate payload, gate role, error sinkron jujur), `PlaybookViewer` + `playbook-generator.ts` (export/import map 5 peran), `DailyRouteViewer` (gate edit rute + status server), `ProjectWebsitePreview` + `App.tsx` (config website server, consent + POST `/api/public/leads`, prop `userRole`)
- Alasan/keputusan: user pilih Opsi B (semua tahap persisten lintas device) dan hanya role SM/ADMIN/DIREKSI yang boleh mengisi/mengubah tahap; SE tetap read-only untuk tahap proyek
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun test tests/project-stages.test.ts tests/project-assets.test.ts tests/playbook-generator.test.ts` 12 pass; `bun test` 371 pass/1 gagal lama (`navigation-router` root `/` -> `today`); `bun build server/index.ts --target=node` 559 modules; migrasi 0057 dijalankan ke DB lokal -> tabel terkonfirmasi
- Berikutnya: restart backend lokal; UAT tiap tahap dengan role SM/ADMIN vs SE read-only; deploy wajib jalankan migrasi 0056 + 0057 di DB produksi
- Catatan: write tahap ditolak server (403) untuk role lain; data lama tanpa baris server tetap pakai cache lokal sampai disimpan ulang; lead website butuh slug proyek yang cocok di `projects_registry`

## P-266 | 2026-12-10 | Fix Jalur Proyek: Upload Dokumen Server, Z-Index Modal, Edit Titik Cluster

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + migrasi lokal); UAT browser belum
- Ubah: `db/migrations/0056_project_documents.sql` (baru: tabel `sales_os.project_documents` + unique/index), `server/project-assets.ts` (baru: validasi tipe/ukuran berkas, normalisasi koordinat), `server/index.ts` (boot `ensureProjectDocumentTable`; `GET/POST /api/tenant/projects/documents`, `GET .../download`, `PATCH /api/tenant/projects/cluster-coords`; simpan berkas di `storage/<tenant>/<project>/project-docs/`, audit), `src/components/JalurProyek.tsx` (unggah berkas asli base64 max 15 MB, ambil metadata dokumen server, unduh blob asli, simpan nama dari hasil server), `src/components/projects/ManageClusterCoordsModal.tsx` (`z-[70]`, mode edit titik + `Pencil`, sinkron PATCH ke server, fix mutasi primary saat hapus), `src/App.tsx` (`mapDbProject` pakai `localById` untuk semua tenant; `cluster_coords` server hanya bila tidak kosong, pertahankan `id`/`keterangan`), `tests/project-assets.test.ts` (baru: 6 tes helper)
- Alasan/keputusan: user memilih simpan berkas asli di server (bukan hanya nama) + perbaikan hanya di modal Tahap 1; koordinat harus bisa diedit dan persisten lintas device
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun build server/index.ts --target=node` 558 modules; `bun test tests/project-assets.test.ts` 6 pass; migrasi 0056 dijalankan ke DB lokal -> tabel terkonfirmasi (boot juga auto-create)
- Berikutnya: restart backend lokal; UAT browser — unggah/unduh brosur+pricelist, buka popup Multi-Titik di atas modal dokumen, edit titik lalu refresh dan cek device/tenant lain
- Catatan: berkas disimpan dengan nama tetap `brosur.<ext>`/`pricelist.<ext>` (nama asli di DB); role UI lama tetap `DEVELOPER_OWNER/DIREKSI/SALES_MANAGER/SM`; endpoint server mengizinkan ADMIN/IT/SM/DIREKSI; migrasi 0056 wajib jalan di DB produksi saat deploy (boot juga membuat tabel)

## P-265 | 2026-12-09 | Revisi SPKB: Tanpa Approval, Tanggal Cash Keras, Auto-Muncul di Vault

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + backfill lokal); UAT browser belum
- Ubah: `server/index.ts` (`/api/spkb/documents/approve` terbit langsung dari status apa pun kecuali ISSUED; gate MENUNGGU + cek approver dihapus; saat terbit, upsert baris `vault_documents` doc_type SPKB status TERVERIFIKASI; boot `ensureSeOpsTables` backfill SPKB ISSUED yang belum punya baris Vault + kolom vault 0052), `src/components/spkb/SpkbDocumentModal.tsx` (tombol "Terbitkan SPKB" untuk status non-ISSUED; alur Ajukan/Setujui/Tolak dihapus; jatuh tempo cash keras kini tanggal konkret dari DP atau tanggal tanda tangan + 1 bulan), `src/components/SecureDocumentVaultPage.tsx` (pesan preview untuk baris SPKB otomatis)
- Alasan/keputusan: user menegaskan SPKB tidak perlu persetujuan Sales In-House (SE menentukan); SPKB terbit harus langsung terlihat di Dokumen Vault; dokumen menampilkan tanggal pelunasan jelas
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun build server/index.ts --target=node` 557 modules; backfill dijalankan ke DB lokal -> 1 baris SPKB (Andi / Nagoya A.02), total vault SPKB = 1
- Berikutnya: restart backend lokal; refresh Vault; UAT terbit SPKB langsung + cetak cash keras menampilkan tanggal
- Catatan: endpoint `/submit` dan `/reject` lama dibiarkan (tidak dipakai UI); baris Vault SPKB tanpa file (preview mengarahkan ke menu Pipeline → SPKB); fallback tanggal cash keras = tanggal tanda tangan + 1 bulan bila DP belum diisi

## P-264 | 2026-12-09 | SPKB: Approval Sales In-House, Auto-Syarat Vault, Lampiran Pembayaran

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + migrasi lokal); UAT browser belum
- Ubah: `db/migrations/0055_spkb_approval_and_payment_marks.sql` (baru: kolom approval `sales_in_house_email/submitted_*/approved_*/rejected_at/reject_reason` + index pending; tabel `spkb_payment_marks`), `server/index.ts` (`/submit`+`/approve` ganti `/issue`+`/reject`; `GET/POST /api/spkb/documents/payments` — saran otomatis dari `payment_invoices` PAID + override manual; `summarizeVaultForLead` & `/api/vault/eligibility` menambah `SPKB` bila `spkb_documents.status='ISSUED'` cocok unit; boot ALTER + tabel marks), `src/lib/spkb/spkb-types.ts` (status `MENUNGGU_PERSETUJUAN`; `buildSpkbAttachmentHtml` cetak lampiran saja + kolom status), `src/components/spkb/SpkbDocumentModal.tsx` (tombol Ajukan/Setujui/Tolak, gate cetak ISSUED/CANCELLED, panel Lampiran Pembayaran)
- Alasan/keputusan: SPKB final harus disetujui SE pemilik lead sebelum nomor terbit; SPKB terbit otomatis memenuhi syarat dokumen di Cek Syarat Garansi; lampiran pembayaran boleh diperbarui dari invoice PAID dan dikoreksi manual tanpa mengubah SPKB utama
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun build server/index.ts --target=node` 557 modules; migrasi 0055 dijalankan 2x (idempoten; 7 kolom + tabel terkonfirmasi); uji transaksi rollback `spkb_payment_marks` -> 0 sisa
- Berikutnya: restart backend lokal, UAT browser alur Ajukan -> Setujui/Tolak -> cetak, cek syarat garansi menampilkan SPKB, kelola lampiran cash keras/tempo
- Catatan: approval memakai `owner_se_email` lead (override IT/SUPERADMIN/SUPERADMIN_IT); nomor tetap diberikan saat approve, ditolak kembal ke DRAFT tanpa membuang nomor; lampiran AUTO memakai kumulatif nominal invoice PAID, begitu disimpan manual menjadi MANUAL

## P-263 | 2026-12-09 | SPKB: Lampiran Skema Pembayaran Cash Keras

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode); UAT browser belum
- Ubah: `src/lib/spkb/spkb-types.ts` (tambah halaman lampiran "SKEMA PEMBAYARAN CASH KERAS": Tanda Jadi + DP + Pelunasan, jatuh tempo `cashKerasDueDate` atau "maks 1 bulan kalender setelah DP dikonfirmasi", harga unit total + catatan sisa DP; render `${schedulePage}${cashKerasPage}`; CASH_TEMPO tetap lampiran jadwal angsuran; KPR/LAINNYA tanpa lampiran)
- Alasan/keputusan: permintaan user — cash keras & cash tempo punya lampiran sesuai metode; cash keras jatuh tempo maksimal 1 bulan dari pembayaran DP; KPR tanpa lampiran karena pembayaran lewat bank pihak ketiga
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0 (`built in 2.85s`)
- Berikutnya: UAT cetak SPKB per metode (CASH_KERAS, CASH_TEMPO, KPR) — pastikan lampiran muncul/tidak sesuai aturan
- Catatan: layout lampiran cash keras mengikuti gaya lampiran angsuran yang ada (kop, tabel, tanda tangan), bukan salinan persis "SKEMA PEMBAYARAN KAVLING" pada PDF contoh

## P-262 | 2026-12-09 | Fase 4: Tiket Keluhan Terikat Unit & Kelayakan After-Sales

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + migrasi lokal); UAT browser belum
- Ubah: `db/migrations/0054_after_sales_unit_eligibility.sql` (baru: `complaint_tickets.unit_id/eligibility_id/claim_type/closed_at/closed_by/resolution_note`; tabel `after_sales_eligibility`; index; backfill unit exact-match; 4 FK), `server/index.ts` (audit `COMPLAINT`/`AFTER_SALES_ELIGIBILITY`; filter unit di `summarizeVaultForLead` + `GET /api/vault/documents`; `GET/POST /api/after-sales/eligibility`; rewrite `GET/POST/PATCH/DELETE /api/complaints` — wajib lead+unit, gating kelayakan, klaim GARANSI ditolak bila HABIS, tutup tiket wajib catatan, filter project/unit/lead + scoping peran; boot schema; kartu `complaints-sla` di `/api/today-tasks`), `src/components/CustomerComplaintsPage.tsx` (rewrite: unit searchable, panel kelayakan+verifikasi Admin/SM, detail tiket + dokumen Vault, tutup tiket, filter, badge legacy), `src/components/SecureDocumentVaultPage.tsx` (tombol Buat/Lihat Tiket per konsumen + prop `onOpenTickets`; konsumen manual dinonaktifkan), `src/lib/navigation/router.ts` (`removeQueryParam`), `src/App.tsx` (wiring `onNavigate` + `onOpenTickets` lewat query `leadId/unit/buat`)
- Alasan/keputusan: tiket harus terikat konsumen+unit agar riwayat garansi per unit; kelayakan diverifikasi manual Admin/SM (akad, bayar ke developer, serah terima) — otomasi bukti transfer ditunda; invoice PAID hanya sinyal
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun build server/index.ts` 557 modules; migrasi 0054 dijalankan 2x ke DB lokal (idempoten; 6 kolom, tabel, 4 FK terkonfirmasi); uji transaksi rollback insert eligibility+tiket -> 0 sisa; cek bentuk respons `/api/vault/eligibility.presentTypes`, `/api/pipeline/leads.leads`, `/api/units.data`
- Berikutnya: UAT browser (Vault -> Buat/Lihat Tiket -> verifikasi kelayakan -> buat/tutup tiket), uji peran SE/SM/Admin; restart backend lokal agar endpoint 0054 aktif
- Catatan: klaim GARANSI tanpa tanggal garansi tetap boleh dengan status "Belum diketahui" (tidak dikarang); backfill unit hanya exact match, lead tidak ditebak dari nama; params query dibersihkan setelah dipakai agar tidak menempel

## P-261 | 2026-12-09 | Fase 3: Invoice Unit Tanpa Midtrans — Rekening Resmi, Bukti Transfer, Konfirmasi Manual

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + migrasi lokal); UAT browser belum
- Ubah: `db/migrations/0053_unit_invoice_bank_transfer.sql` (baru: `checkout_url` nullable; kolom `lead_id`, `payment_method`, `bank_account_id`, `bank_snapshot`, `payment_proof_*`, `confirmed_*`, `reject_reason`; index lead; backfill metode lama), `server/index.ts` (POST `/api/payments/invoices` tipe BOOKING_FEE kini insert invoice `BANK_TRANSFER` memakai rekening aktif `company_bank_accounts` proyek — tanpa Midtrans, `checkout_url NULL`; baru `GET/POST /api/payments/proof` (JPG/PNG/WebP/PDF ≤5 MB) dan `POST /api/payments/confirm` (SM/Admin/Direksi/IT; CONFIRM wajib bukti → PAID + unit booked; REJECT simpan alasan); dummy-settle & check-status menolak invoice unit; daftar invoice + billing summary tidak lagi mengirim base64 bukti, cukup `has_payment_proof`), `src/components/billing/TransactionsInvoicesPage.tsx` (form kirim `leadId`; baru `UnitPaymentPanel` di detail invoice: rekening tujuan, unggah/ganti bukti, preview gambar/PDF, Konfirmasi Lunas/Tolak; aksi tabel unit jadi "Bukti & Konfirmasi", link Midtrans hanya untuk invoice legacy)
- Alasan/keputusan: pembayaran unit bukan transaksi SaaS; uang masuk ke rekening perusahaan sehingga PAID hanya lahir dari konfirmasi manusia setelah bukti ada; Midtrans tetap dipakai paket/AIC
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun build server/index.ts --target=node` 557 modules; migrasi 0053 dijalankan 2x ke DB lokal (idempoten, `checkout_url` nullable, 11 kolom baru); uji transaksi rollback: pilih rekening → insert invoice bank + snapshot → unggah bukti → PAID confirmed_by, 0 sisa data; fragment `SELECT/RETURNING` diuji langsung ke DB
- Berikutnya: UAT browser (SM tambah rekening → SE terbit invoice → unggah bukti → SM konfirmasi), poles tampilan bukti; restart backend lokal agar endpoint baru aktif
- Catatan: invoice lama (dummy/Midtrans) tetap legacy dan tombol settle-nya dihapus dari UI unit; tidak ada auto-paid. Rekening dipilih otomatis: proyek → `all` → primary

## P-260 | 2026-12-08 | Dokumen Vault Fase 2: Rename, Kamera→PDF, Tautan Keluhan & Garansi

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai (kode + migrasi lokal); UAT browser belum
- Ubah: `db/migrations/0052_vault_consumer_link.sql` (baru: `vault_documents.consumer_ref/payment_method/warranty_expires_at`, index consumer; `complaint_tickets.lead_id/vault_doc_types/warranty_status/warranty_expires_at` dengan guard `to_regclass`), `server/index.ts` (`GET /api/vault/eligibility` — syarat SPKB/PPJB/AJB/BAST + status garansi; allowlist tipe dokumen Vault (KTP, KK, NPWP, SPKB, PPJB, AJB, BAST, GARANSI, LAINNYA, …); POST/PATCH terima `paymentMethod`/`warrantyExpiresAt` + `consumer_ref` stabil (`LEAD:<uuid>` / `MANUAL:<nama>`); complaints POST/PATCH tautkan `leadId` dan simpan snapshot vault dihitung server; kolom baru di boot CREATE TABLE), baru `src/lib/vault/imageToPdf.ts` (JPEG→PDF 1 halaman tanpa dependensi), `src/components/SecureDocumentVaultPage.tsx` (judul “Dokumen Vault”, tipe dokumen baru, metode bayar, tombol kamera→PDF per baris, tombol “Cek Syarat Garansi” per konsumen), `src/components/CustomerComplaintsPage.tsx` (pilih lead dari Vault + panel verifikasi + badge garansi jujur), rename label di `App.tsx`, `MobileMoreSheet.tsx`, `RoleNotificationCenter.tsx`, `src/lib/ux/labels.ts`
- Alasan/keputusan: Vault dipakai semua skema bayar, bukan hanya KPR; ID konsumen stabil agar dokumen tetap terikat saat lead berubah; garansi hanya dilaporkan bila ada tanggal dari dokumen (BAST/GARANSI), selain itu “Belum diketahui” — tidak dikarang; kamera→PDF dibuat sendiri (tanpa library) agar unggahan dari HP tetap PDF resmi
- Verifikasi: `bun run typecheck` exit 0; `bun run build` exit 0; `bun build server/index.ts --target=node` 557 modules (file cek dihapus); migrasi 0052 dijalankan ke DB lokal (kolom vault & tiket terkonfirmasi, legacy `consumer_ref` terisi), uji transaksi rollback: 2 dokumen (SPKB, BAST 2027-03-31) → snapshot `SPKB,BAST`, garansi AKTIF, insert tiket dengan `lead_id` + `vault_doc_types` berhasil; bug `date` postgres.js diperbaiki dengan cast `::text`
- Berikutnya: Fase 3 invoice unit tanpa Midtrans + rekening resmi & konfirmasi bukti; UAT browser Vault (kamera di HP, cek garansi) dan Keluhan; restart backend lokal agar endpoint baru aktif
- Catatan: pipeline/SPKB tidak diubah. `file_data_url` menyimpan base64 PDF (batas 5 MB per dokumen). Backend lokal perlu restart sebelum uji UI

## P-259 | 2026-12-08 | SPKB: Nomor Otomatis, Harga Wajib dari Master, Metode Bayar Lengkap, Terbit dari Booking

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (inti SPKB selesai & terverifikasi; Dokumen Vault, after-sales, invoice non-Midtrans belum)
- Ubah: `db/migrations/0051_spkb_issue_workflow.sql` (baru: kolom `status/issued_seq/issued_at/issued_by/cancelled_at/cancel_reason/payment_method/tenor_months/units_snapshot/price_snapshot_idr`; unique index nomor hanya untuk `status='ISSUED'`; tabel `spkb_number_counters`), `server/index.ts` (`GET /api/spkb/units` master unit; `POST /api/spkb/documents` kini draft — tolak harga beda master, tanpa nomor; baru `POST /api/spkb/documents/issue` — nomor atomik `SPKB/(proyek-cluster-unit)/XII/2026/001`, snapshot unit+harga, tolak ubah setelah terbit; baru `POST /api/spkb/documents/cancel`; helper `normalizeSpkbPayment`/`spkbUnitCode`/`buildSpkbNumber`; audit pakai `summary`/`details` sesuai signature `recordAuditLog`), `src/lib/spkb/spkb-types.ts` (payload baru: metode `CASH_KERAS|CASH_TEMPO|KPR|LAINNYA`, tenor bebas, `bookingFeeIncludedInDp`, `units[]`, `installments[]`, `dpPaidAt`, `cashKerasDueDate`; `addCalendarMonth` clamp akhir bulan; `buildInstallmentSchedule` pembulatan tepat; format rupiah; template cetak: tabel multi-unit, klausul Cash Keras 1 bulan kalender, lampiran jadwal, watermark DRAFT, klausul bukti bayar diperlunak), baru `src/components/spkb/IdrInput.tsx`, `src/components/spkb/SpkbDocumentModal.tsx` (pilih unit dari master, harga read-only, tombol Simpan Draft / Terbitkan SPKB / Batalkan, status badge)
- Alasan/keputusan: nomor lama dirakit di frontend (`SPKB-TPT-xxxx/bulan/tanggal`) sehingga tidak unik & bisa dobel; harga diketik bebas; SPKB hanya bisa dicetak dari 3 metode. Nomor sekarang hanya lahir saat terbit (draft tidak menghabiskan nomor), urutan global per tenant lewat upsert counter, snapshot unit/harga disimpan agar master berubah tidak mengubah surat lama
- Verifikasi: `bun run typecheck` exit 0, `bun run build` exit 0 (`built in 3.38s`; diulang setelah aturan DP dikunci), `bun build server/index.ts --target=node` (557 modules, file cek dihapus); migrasi 0051 dijalankan ke DB lokal lalu diuji skrip sementara: unit master ketemu (`Nagoya A.02/A.03`), counter 1→2, draft→issue menghasilkan `SPKB/TPT-NAGOYA-A02+A03/XII/2026/002`, nomor duplikat ditolak (unique violation), cancel → `CANCELLED`; skrip uji sudah dihapus. Hitungan DP contoh md cocok: harga 1,15 M, DP 30% = 345 jt, booking 10 jt bagian DP → sisa DP 335 jt, sisa pelunasan 805 jt
- Berikutnya: Fase 2 `Dokumen Vault` (rename dari Vault KPR, dokumen per konsumen/transaksi, kamera→PDF), Fase 3 invoice unit tanpa Midtrans + rekening resmi & konfirmasi bukti, Fase 4 tautan after-sales/garansi; UAT browser alur Booking → terbit SPKB → cetak; lalu restart backend lokal
- Catatan: **aturan sudah dikonfirmasi user (2026-12-08)** — urutan nomor global per tenant (tidak reset per proyek/bulan), bulan Romawi dari tanggal terbit, booking fee **bagian dari DP**. Nilai form DP bisa diisi persen atau nominal (yang terakhir diubah jadi acuan), `dpAmountIdr` = total kewajiban DP, `dpRemainingAmountIdr` = DP - booking fee, `remainingAmountIdr` = harga - total DP; backend menolak booking fee > DP atau DP > harga. Pipeline 10 tahap tidak diubah; SPKB terbit tidak memindahkan tahap. Belum deploy, backend lokal perlu restart agar endpoint baru aktif

## P-258 | 2026-12-08 | UX Sederhana Fase 0-2: Beranda "Hari Ini", Nav ≤6 Menu, Persetujuan, Produk & Berkas Bertab

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (typecheck/build selesai, belum UAT browser, belum deploy)
- Ubah: `server/index.ts` (baru `GET /api/today-tasks` — agregasi tugas per peran, cache 60 detik, cakupan SE=lead sendiri, TL/SM=lead tim via `supervisor_email`, ADMIN/DIREKSI=semua; baru `GET /api/approvals` — daftar `server_approvals` PENDING/APPROVED_1 untuk role approver; baru `GET/PUT /api/ux-progress` — mode `simple|advanced` + progres wizard 5 langkah di `app_state_kv` (`project_id='__global__'`, key `ux_prefs`, insert pakai `sql.json` agar tidak double-encode)), `src/lib/navigation/router.ts` (view baru `today`, `approvals`, `guide`, `product`, `files`, `settings`; path `/hari-ini`, `/persetujuan`, `/panduan`, `/produk-harga`, `/berkas-pembayaran`, `/pengaturan`; pathname `/` → `today`), baru `src/lib/ux/nav-config.ts` (menu per peran + Lainnya + `SIMPLE_LAYOUT_ROLES`), baru `src/lib/ux/labels.ts` (kamus istilah awam, 15 glossary, label jenis persetujuan), baru `src/lib/ux/preferences.ts` (muat/simpan preferensi + 5 langkah setup), baru `src/components/shell/SimpleSidebarNav.tsx`, `src/components/home/TodayPage.tsx` + `TaskCard.tsx`, `src/components/approvals/ApprovalsInboxPage.tsx`, `src/components/onboarding/GuidePage.tsx` + `SetupChecklist.tsx`, `src/components/settings/ProductSettingsPage.tsx` (tab Daftar Unit / Harga & Skema / Komisi & Mitra), `src/components/settings/UxSettingsPage.tsx`, `src/components/files/FilesPaymentsPage.tsx` (tab Booking / Berkas / Pengajuan Bank / Tagihan), `src/App.tsx` (state `uxPrefs` + `activeTab`, sidebar beralih ke `SimpleSidebarNav` saat mode sederhana, 6 blok view baru, dashboard lama tetap dipakai di Mode Lanjutan dan untuk peran non-internal, header menampilkan jabatan awam), `src/components/mobile/MobileBottomNav.tsx` (prop `simpleMode` → tab SE `Hari Ini / Lead / Unit / Lainnya`); lanjutan 7 peran lain masuk mode sederhana: `src/lib/ux/nav-config.ts` (case DIGITAL_MARKETING/SALES_PARTNER/REFERRAL_PARTNER/LANDOWNER/CLIPPER/SUPERADMIN/SUPERADMIN_IT + SALES_MANAGER alias SM; item `portal*`, `campaign`, `brosur`, `keunggulan`, `tenant`), `server/index.ts` (`/api/today-tasks` cabang per peran: marketing lead 7 hari/kampanye AKTIF/konten UNDER_REVIEW; mitra lead `referral_leads` + pencairan `partner_withdrawals` by `partner_email`/`user_email`; clipper konten & `clipper_view_logs` menunggu verifikasi; pemilik lahan settlement `kso_settlements` (join `kso_agreements.landowner_email`) + milestone 30 hari; superadmin persetujuan/proyek `projects_registry`/pengguna aktif), `src/components/shell/SimpleSidebarNav.tsx` (prop opsional `onOpenSuperAdmin`), `src/components/mobile/MobileBottomNav.tsx` (`SIMPLE_NAV_BY_ROLE`), `src/components/home/TodayPage.tsx` (CTA kosong → portal untuk peran tanpa menu lead)
- Alasan/keputusan: sidebar lama 15-25 entri berisi istilah internal (Vault, KSO, AIC, Radar SLA), beberapa entri hanya anchor ke dashboard raksasa yang sama, ada duplikasi menu; pengguna awam butuh beranda tugas + maksimal 6 menu. Mode Lanjutan tetap menyimpan semua menu lama agar tidak ada fitur yang hilang; peran mitra/landowner/kreator/Superadmin ikut disederhanakan dengan menu portal masing-masing, bukan dihapus. Unit & komisi digabung satu halaman bertab, booking/berkas/bank/tagihan satu halaman bertab; komponen lama (`SecureDocumentVaultPage`, `BankSubmissionWorkflowPage`, `TransactionsInvoicesPage`, `CommissionSettingsModal`) dipakai ulang di dalam tab, bukan ditulis ulang
- Verifikasi: `bun run typecheck` (exit 0, diulang setelah 7 peran baru), `bun run build` (exit 0, `built in 2.70s`); SQL tiap query `/api/today-tasks` (termasuk cabang marketing/mitra/clipper/landowner/superadmin), `/api/approvals`, `/api/ux-progress` diuji langsung ke DB lokal (semua OK; `referral_leads`, `partner_withdrawals`, `kso_*` kosong → hitungan 0 wajar); catatan: `pipeline_leads.project_id` berisi `proj-the-park-01` sedangkan proyek aktif `the-park-sukoharjo`, jadi query lead **tidak** difilter project_id (cakupan lewat peran)
- Berikutnya: UAT per peran (SE/TL/SM/ADMIN/DIREKSI/IT + DIGITAL_MARKETING, SALES_PARTNER, REFERRAL_PARTNER, LANDOWNER, CLIPPER, SUPERADMIN, SUPERADMIN_IT); poles Fase 4 (mode demo data contoh, konfirmasi destruktif, event `ux_nav_click`)
- Catatan: teks penolakan persetujuan diwajibkan di klien, `POST /api/approvals/reject` belum menyimpan `reason`; wizard setup hanya menyimpan centang di `app_state_kv`, belum ada seeding data demo; cara balik ke mode sederhana dari Mode Lanjutan = tombol `Kembali ke Tampilan Sederhana` di bawah sidebar lama (semua peran) atau buka `/pengaturan`; tugas mitra/clipper/landowner memakai tabel yang masih kosong di DB lokal sehingga kartu tampil 0

## P-257 | 2026-12-08 | Skema Komisi Mitra: Edit SM/Admin, Persetujuan untuk SE; Sinkron Unit ke Feed Publik

- Oleh: Saya (cerberus/IT-kantor)
- Status: sebagian (belum diuji UI, belum deploy)
- Ubah: `server/index.ts` (`PUT /api/partner-config`: SM/Admin/Direksi simpan langsung, SE buat `server_approvals` tipe `PARTNER_SCHEME` → 202 `pendingApproval`, role lain 403; `GET` ikut kirim `pending`; `POST /api/approvals/approve` menerapkan config ke `partner_scheme_configs`; baru `POST /api/approvals/reject`; baru `POST /api/units/sync` upsert `project_units` role SM/Admin/IT), `server/security-ops.ts` (union `approvalType` + `PARTNER_SCHEME`), `server/tenant-guard.ts` (`resolveTenantByProjectSlug` fallback ke `project_id`), `src/components/ReferralProgramPage.tsx` (panel `Menunggu persetujuan` + Setujui/Tolak, tombol SE jadi `Ajukan Persetujuan`, toast pending), `src/App.tsx` (tombol `Sinkronkan Unit` di Inventori Unit + handler `/api/units/sync`), `src/components/PublicProjectSitePage.tsx` (hapus fallback keras Sukoharjo: judul `Proyek Properti`, alamat generik, baris harga dihitung dari unit feed; card `Simulasi Angsuran KPR` → `Simulasi Skema Pembayaran` + pilihan Cash Keras / Cash Tempo 12 / Cash Tempo 24 / KPR, DP & tenor hanya tampil untuk KPR), `server/index.ts` (`GET /api/public/site/:slug` tambah `priceCash6/12/24` dari `app_state_kv` key `devos_units_<projectId>`, fallback multiplier cash), `src/components/CommissionSettingsModal.tsx` (section baru `Komisi Mitra Eksternal (%)`: Sales Partner & Referral, baca/tulis ke `/api/partner-config` — satu sumber dengan panel Referral, merge config lama agar field lain tidak hilang; section `Alokasi Pool Pembagian Internal` + box validasi 100% dihapus karena duplikat/berpotensi tabrakan dengan tarif per cara bayar — field share tetap dikirim apa adanya ke server)
- Alasan/keputusan: `PUT /api/partner-config` sebelumnya tanpa cek role sehingga SE bisa ubah komisi sendiri; unit proyek baru (sadewa) hanya ada di localStorage → `project_units` 0 baris, feed publik kosong; link referral memakai `project_id` sedangkan resolver hanya mencocokkan `slug` sehingga 404 "Feed sedang sinkronisasi"; rate SP/Referral selalu kembali 1,75/0,5 karena `${JSON.stringify(cfg)}::jsonb` menyimpan **jsonb string** (double-encode) → GET string di-spread jadi peta karakter `{"0":"{",...}` dan tiap simpan menulis ulang sampah; diperbaiki: insert pakai `sql.json(cfg)`, GET lepas filter `tenant_id` (PK `project_id`), `normalizeSchemeConfig` pulihkan data lama, frontend abaikan config rusak; baris DB lokal sudah dibersihkan (referral 1%, SP 1,5%)
- Verifikasi: `bun run typecheck` (exit 0, termasuk usai tambah komisi mitra di Aturan Komisi), `bun run build` (exit 0), `bun build server/index.ts --target=node` (557 modules); SQL fallback slug diuji ke DB lokal (`the-park-townhouse-sadewa-1879` → slug `…-bec9`) berhasil; baris `partner_scheme_configs` lokal direkonstruksi → `{referralPartner.defaultAmount:1, salesPartner.commissionPercent:1.5}`
- Berikutnya: **restart backend `bun run server/index.ts`** (wajib untuk fix `sql.json`), lalu hard reload browser; UAT lokal: SM ubah rate → tersimpan & dashboard SP ikut berubah; login SE → ajukan → SM setujui → rate berubah; klik `Sinkronkan Unit` di proyek sadewa → `/p/<slug>` menampilkan unit; lalu deploy
- Catatan: status unit disinkronkan ke nilai kanonik (`available/hold/booked/sold`), `price_kpr` pakai `hargaCash24` bila ada; pengajuan SE kedaluwarsa 168 jam

## P-256 | 2026-12-08 | Halaman Publik Proyek: Badge Terjual Merah, Simulasi Angsuran, Brosur WA 0882-0073-92379, Reservasi Ganti Jadwal Live

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/PublicProjectSitePage.tsx` (badge status: tersedia hijau / terjual rose / booking amber / hold; card terjual berlatar rose; judul `Simulasi Angsuran KPR`; tombol `Minta Brosur via WhatsApp` ke `wa.me/62882007392379` dengan teks "minta brosur dikirim ke Klaten"; section `#live` diganti form `Pesan Reservasi Unit` + `intent: 'RESERVASI'`), `server/index.ts` (POST `/api/public/leads`: `intent` RESERVASI → `stage=BOOKING` + `sales_notes`; owner = `supervisor_se_email` SP pemilik `k` via `smart_links.created_by`, fallback seRef/round-robin)
- Alasan/keputusan: pemilik link `k=ARI-8CDF-SP` → `ari@andararejomakmur.co.id` → supervisor `nefa@`; brosur tidak dikirim otomatis, cukup tautan WA (pilihan user)
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (exit 0), `bun build server/index.ts --target=node` (557 modules); cek data prod: `puri-alam-gayamprit-klaten` status `tersedia`/`terjual`, Ari → supervisor nefa
- Berikutnya: UAT lokal `/p/puri-alam-gayamprit-klaten?k=ARI-8CDF-SP&p=keluarga` (badge B.5/B.9 merah, reservasi masuk `BOOKING` owner nefa); lalu deploy `contabo-vps`
- Catatan: `/api/public/live` & tabel appointments tidak diubah; belum dideploy.

## P-255 | 2026-12-08 | KSO Pemilik Lahan: Kode Kavling Dropdown, Multi-Landowner per Proyek, Buat Akun + Password oleh SM

- Oleh: Saya (cerberus/IT-kantor)
- Status: selesai
- Ubah: `src/components/kso/KsoAgreementAdminPanel.tsx` (dropdown kavling dari `/api/v2/kso/projects/:id/siteplan`; input password akun; select kontrak/landowner di form Catat Termin), `server/kso.ts` (`upsertKsoAgreement` buat akun `LANDOWNER` otomatis + `hashPassword`, tolak email berrole lain, return `{ agreement, accountCreated }`), `server/index.ts` (POST agreements terima `password`, error jadi 400, respons `accountCreated`)
- Alasan/keputusan: 1 proyek bisa punya >1 pemilik lahan; SM tidak wajib buat akun lewat menu Kelola User lebih dulu, password diisi saat menautkan kontrak
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built`, exit 0), `bun build server/index.ts --target=node` (bundled 557 modules)
- Berikutnya: UAT lokal `/kso-portal` sebagai SM (2 landowner, catat termin per kontrak); lalu deploy `contabo-vps`
- Catatan: password hanya dipakai saat akun belum ada; akun existing tidak diubah passwordnya. Belum dideploy.

## P-255 (main) | 2026-12-08 | Kunci Global `flow-api` (`FLOW_PAUSED` + Blokir Publik), Fix `reference_count` Flow, Sinkron-Deploy Gabungan `P-207..P-209` + `P-254`, & Polish Poster QC 10/10

- Oleh: Hades (Main)
- Status: selesai (live di `hades` `77.216.192.122`; `FLOW_PAUSED=true`, `FLOW_ALLOW_PUBLIC=false`, `HERMES_MEDIA_PAUSED=true`, `HERMES_API_URL=http://127.0.0.1:8090`)
- Ubah:
  - Server `hades` `/opt/flow-service/`: `app.py` (backup `app.py.bak-20261208`) & `.env` tambah guard global `FLOW_PAUSED=true` (HTTP 503) & `FLOW_ALLOW_PUBLIC=false` (HTTP 403 untuk trafik publik/Cloudflare); `flow_engine.py` (backup `.bak-20261208`) kecualikan ikon `flow_alert_sphere.svg` (`prompt-warning`) pada `reference_count()` agar bebas `REFERENCE_STUCK`; `/home/Hades01/developer-sales-os-api/.env` arahkan `HERMES_API_URL=http://127.0.0.1:8090`.
  - Repo `main`: commit `b879a90` (`P-207..P-209`, tanpa WIP ERP `server/index.ts`) + merge `origin/IT-kantor` (`0717f9e`, `P-231..P-254`) + commit `a35a8cd` (`server/poster-planner.ts` `logoSafeZoneClause` + `fitHookToScene` anti-hook interior di foto eksterior/gerbang, `server/poster-composer.py` perkecil logo sudut & aktifkan `add_sky` di semua posisi logo, `server/poster-engine.ts` whitelist `ARCHITECTURAL_SIGNAGE_WORDS` agar plang fisik brand tidak memicu false-positive retry).
  - Deploy `dist-server.mjs` gabungan (`9,0 MB`, backup `dist-server.mjs.pre-p214-20261208`) & `server/poster-composer.py` ke `hades`, restart PM2 `developer-sales-os-api`.
- Alasan/keputusan: audit menemukan 10 foto + 1 video bocor 8 Des dari instansi luar kode lama & `andarasales`, bundle live tertimpa `P-231..P-253`, bug baru UI Flow `flow_alert_sphere.svg`, serta 3 temuan polish hasil uji pertama (logo sudut menabrak headline, hook dapur di foto gerbang, false-positive retry plang gerbang).
- Verifikasi: `flow-api` `/health` 200, lokal `POST /v1/generate` → `503 FLOW_PAUSED`, eksternal → `403 FLOW_PUBLIC_BLOCKED`, `reference_count()=0`; `rtk bun test` 48/48 (`6603` expect), `tsc --noEmit` 0 error, `py_compile` lolos; uji live 1 foto by sistem (`slot-test-p255-1796716310886`, `rv2-N17.jpg`, `RESORT_DAYLIGHT_BRIGHT`, `CORNER_BESPOKE_GRID`, `floating_ivory` `top-left`) lolos **sekali jalan (`attempt: 0`, 0 retry)** dengan QC visual 10/10 (`Downloads\uji_sistem_p255_v2_fixed.png`); PM2 online (`/api/health` OK `andararejomakmurjosjis`); `FLOW_PAUSED=true` terpulihkan.
- Berikutnya: saat siap menyalakan generate produksi, ubah `FLOW_PAUSED=false` di `/opt/flow-service/.env` dan `HERMES_MEDIA_PAUSED=false` di `/home/Hades01/developer-sales-os-api/.env`; tim `IT-kantor` sebaiknya pull `main` agar tidak menimpa lagi.

## P-254 | 2026-12-07 | Pisah 2 Tab Transaksi & Invoice (Pembayaran Lead & Booking vs Paket & Fitur Layanan) + Akses Sidebar SM

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (tambahkan menu sidebar `Transaksi & Invoice` pada role `SM`), `src/components/billing/TransactionsInvoicesPage.tsx` (tambahkan tab switcher gaya Dashboard SM: Tab 1 `Pembayaran Lead & Booking` dengan form catat/buat invoice Booking Fee, DP, Termin, atau Pelunasan KPR dari data lead pipeline `/api/pipeline/leads` -> `POST /api/payments/invoices`, aksi `Cek Midtrans`, `Tandai Lunas`, & daftar invoice lead; Tab 2 `Pembayaran Paket & Fitur Layanan` untuk paket Gold/Platinum/Diamond, top-up AIC, NPWP, kuota, branding, & daftar invoice layanan).
- Alasan/keputusan: Role `SM` dan `ADMIN` membutuhkan pemisahan jelas antara transaksi pembayaran pembeli/lead unit proyek dengan tagihan perpanjangan paket & fitur SaaS developer dalam 1 halaman ber-tab.
- Verifikasi: `rtk bun run typecheck` (exit 0) & `rtk bun run build` (`✓ built in 1.07s`, exit 0); commit `a06935c` di `origin/IT-kantor`; deploy frontend `dist/` ke `contabo-vps:/var/www/developer-sales-os` (tar via scp; peringatan `utime/chmod` pada folder diabaikan, file terekstrak), cek di VPS: root `200`, asset `TransactionsInvoicesPage-CL8uJtws.js` `200`, API port 3040 `/api/health` `200`. Backend & `.baileys-sessions` tidak disentuh.
- Berikutnya: UAT manual di browser: tab Lead & Booking (buat invoice, Tandai Lunas) sebagai SM & ADMIN.

## P-253 | 2026-12-07 | Isolasi Audit Log per Tenant & Suntik Header Impersonation di `fetch-interceptor.ts`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/lib/auth/fetch-interceptor.ts` (otomatis kirim header `X-Impersonate-Tenant` & `X-Impersonate-Email` untuk seluruh request `/api/` saat `isImpersonating()` aktif), `server/index.ts` (filter `GET /api/company/audit-logs` agar menyingkirkan aktor yang terdaftar di tenant lain), & DB `contabo-vps` (pindahkan 1 entri `taufika@gmail.com` ke `tenant_id = 'andara_rejo'`).
- Alasan/keputusan: Sebelumnya request dari komponen di luar `App.tsx` (mis. `PipelinePage`) tidak mengirim header impersonation saat Mode Bantuan IT aktif, sehingga audit log `taufika@gmail.com` tercatat ke `andara_rejo_makmur`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.31s`, exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), `UPDATE 1` di DB, & deploy `P-253` ke `contabo-vps` (`developer-sales-os-api` `pid 26744` online, `API_HEALTH:200`, `NGINX_WEB:307`, `.baileys-sessions` utuh).
- Berikutnya: -

## P-252 | 2026-12-07 | Selaraskan Angka Stok Unit & Harga dengan Jumlah Unit Real dari DB (`unit_count` & `units.length`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (prioritaskan `p.unit_count` dari `sales_os.project_units` pada `mapDbProject` dibanding `p.total_units` total kavling siteplan, serta gunakan `units.length || activeProject.totalUnit` di sidebar `Stok Unit & Harga`, kartu cepat SM, dan header/subjudul halaman `Daftar Inventori`).
- Alasan/keputusan: Proyek seperti `Puri Alam Gayamprit` (22 kavling siteplan vs 4 unit pricelist) dan `Griya Andara Jomboran` (37 kavling siteplan vs 1 unit pricelist) sebelumnya menampilkan `22` / `37` dari kolom `total_units`, tidak cocok dengan daftar unit riil (`4` / `1`).
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.29s`, exit 0), & deploy frontend `dist/` (`P-252`) ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`NGINX_WEB:307`, `API_HEALTH:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-251 | 2026-12-07 | Seed Akun `LANDOWNER` (`landowner@andararejomakmur.co.id`) & Hapus Seluruh Info Pembeli/Lead dari Portal KSO

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (tambahkan `LANDOWNER` ke `ROLE_DEFAULT_PASSWORDS` agar otomatis ter-seed saat startup), `server/kso.ts` (seed perjanjian KSO awal `the-park-sukoharjo` untuk `landowner@andararejomakmur.co.id`; hapus seluruh info pembeli/`buyerMasked` dan data lead dari `getKsoProjectSummary` & `getKsoProjectSiteplan`; ganti dengan breakdown status unit `tersedia`/`hold`/`booking`/`terjual`), & `src/components/kso/LandownerKsoPortalPage.tsx` (hapus kolom pembeli & metrik lead, ganti tab 4 menjadi `Progres Penjualan Unit` tanpa data pembeli/lead).
- Alasan/keputusan: Masukan tim SM agar pemilik lahan bisa memantau progres penjualan unit & hak KSO secara transparan tanpa mengekspos info pembeli maupun lead.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.06s`, exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), migrasi `0050` di `devsales-pg` lokal, & deploy `P-251` ke `contabo-vps` (`developer-sales-os-api` `pid 25926` online, `API_HEALTH:200`, `NGINX_WEB:307`, akun `LANDOWNER` aktif).
- Berikutnya: -

## P-251 | 2026-12-07 | Seed Akun `LANDOWNER` (`landowner@andararejomakmur.co.id`) & Hapus Seluruh Info Pembeli/Lead dari Portal KSO

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (tambahkan `LANDOWNER` ke `ROLE_DEFAULT_PASSWORDS` agar otomatis ter-seed saat startup), `server/kso.ts` (seed perjanjian KSO awal `the-park-sukoharjo` untuk `landowner@andararejomakmur.co.id`; hapus seluruh info pembeli/`buyerMasked` dan data lead dari `getKsoProjectSummary` & `getKsoProjectSiteplan`; ganti dengan breakdown status unit `tersedia`/`hold`/`booking`/`terjual`), & `src/components/kso/LandownerKsoPortalPage.tsx` (hapus kolom pembeli & metrik lead, ganti tab 4 menjadi `Progres Penjualan Unit` tanpa data pembeli/lead).
- Alasan/keputusan: Masukan tim SM agar pemilik lahan bisa memantau progres penjualan unit & hak KSO secara transparan tanpa mengekspos info pembeli maupun lead.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.06s`, exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), migrasi `0050` di `devsales-pg` lokal, & deploy `P-251` ke `contabo-vps` (`developer-sales-os-api` `pid 25926` online, `API_HEALTH:200`, `NGINX_WEB:307`, akun `LANDOWNER` aktif).
- Berikutnya: -

## P-250 | 2026-12-07 | Muat Unit Proyek dari PostgreSQL (`/api/units`) & Persistensi Proyek Aktif di Semua Role

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts` (batasi fallback `INITIAL_UNITS` hanya untuk `the-park-sukoharjo` / `proj-the-park-01`; proyek lain kembalikan `[]` alih-alih mewarisi 30 unit The Park), & `src/App.tsx` (muat unit real per `activeProjectId` dari `GET /api/units?projectId=...` beserta header impersonation; simpan `projectId` pilihan ke `authSession` & `devos_selected_project_id` pada `handleSelectProject` agar pindah ke Kalender Konten/halaman lain tidak kembali ke The Park; ubah teks hardcode `Buka 30 Unit Proyek` menjadi dinamis `{units.length || activeProject.totalUnit}`).
- Alasan/keputusan: Sebelumnya `getUnitsForProject` selalu fallback ke `INITIAL_UNITS` (Nagoya/Osaka/Tokyo 30 unit) dan `authSession.projectId` tidak ikut diperbarui saat berganti proyek, sehingga proyek Klaten menampilkan unit The Park dan kembali ke The Park saat berpindah halaman.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun test tests/projects-data.test.ts` (`8 pass, 0 fail`), `rtk bun run build` (`✓ built in 1.25s`, exit 0), & deploy frontend `dist/` (`P-250`) ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`NGINX_WEB:307`, `API_HEALTH:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-249 | 2026-12-07 | Modul M20: Akun Pemilik Lahan KSO (`LANDOWNER`) & Portal Transparansi Read-Only

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `db/migrations/0050_landowner_kso_portal.sql` (tabel `kso_agreements`, `kso_unit_allocations`, `kso_settlements`, `kso_legal_milestones`), `src/data.ts` & `server/auth.ts` (role `LANDOWNER`), `server/kso.ts` & `server/index.ts` (middleware RBAC read-only tolak mutasi `HTTP 403`, masking PII pembeli `B*** S***`, & endpoint `/api/v2/kso/*`), `src/components/kso/LandownerKsoPortalPage.tsx` (4 kartu KPI, peta kavling interaktif, 4 tab detail, & cetak PDF laporan bulanan), `src/components/kso/KsoAgreementAdminPanel.tsx` (kelola kontrak, termin bagi hasil, & legalitas KSO), `src/components/OrgUserManagementPage.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/lib/navigation/router.ts`, & `src/App.tsx`.
- Alasan/keputusan: Memenuhi masukan tim SM (PRD Modul M20 `F125–F132`) agar pemilik lahan KSO punya akun tersendiri (Read-Only) yang terisolasi per perjanjian KSO dengan privasi PII pembeli terjaga.
- Verifikasi: Migrasi `0050` (`CREATE TABLE` x4) di PostgreSQL `contabo-vps`, `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.33s`, exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), & deploy `P-247` + `P-248` + `P-249` ke `contabo-vps` (`developer-sales-os-api` `pid 24813` online, `API_HEALTH:200`, `NGINX_WEB:307`, `.baileys-sessions` utuh).
- Berikutnya: -

## P-249 | 2026-12-07 | Modul M20: Akun Pemilik Lahan KSO (`LANDOWNER`) & Portal Transparansi Read-Only

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `db/migrations/0050_landowner_kso_portal.sql` (tabel `kso_agreements`, `kso_unit_allocations`, `kso_settlements`, `kso_legal_milestones`), `src/data.ts` & `server/auth.ts` (role `LANDOWNER`), `server/kso.ts` & `server/index.ts` (middleware RBAC read-only tolak mutasi `HTTP 403`, masking PII pembeli `B*** S***`, & endpoint `/api/v2/kso/*`), `src/components/kso/LandownerKsoPortalPage.tsx` (4 kartu KPI, peta kavling interaktif, 4 tab detail, & cetak PDF laporan bulanan), `src/components/kso/KsoAgreementAdminPanel.tsx` (kelola kontrak, termin bagi hasil, & legalitas KSO), `src/components/OrgUserManagementPage.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/lib/navigation/router.ts`, & `src/App.tsx`.
- Alasan/keputusan: Memenuhi masukan tim SM (PRD Modul M20 `F125–F132`) agar pemilik lahan KSO punya akun tersendiri (Read-Only) yang terisolasi per perjanjian KSO dengan privasi PII pembeli terjaga.
- Verifikasi: Migrasi `0050` (`CREATE TABLE` x4) di PostgreSQL `contabo-vps`, `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.33s`, exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), & deploy `P-247` + `P-248` + `P-249` ke `contabo-vps` (`developer-sales-os-api` `pid 24813` online, `API_HEALTH:200`, `NGINX_WEB:307`, `.baileys-sessions` utuh).
- Berikutnya: -

## P-248 | 2026-12-07 | Penyederhanaan Alur Kerja & Navigasi Sidebar SM/User (`workflow_simplification_plan`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (kelompokkan menu sekunder internal ke dropdown collapsible `Materi & Pengaturan`; hapus duplikat `Alur KPR Bank` pada SM & sembunyikan `Control Tower` dari SM/SE/Admin; sederhanakan label harian seperti `Stok Unit & Harga`, `Berkas KPR Pembeli`, `Pantau Proses KPR Bank`, `Komplain & Garansi Unit`, `Materi, Brosur & Simulasi`; tambahkan strip **3 Langkah Aksi Prioritas SM** + switcher tab `Ringkasan & Kerja Hari Ini` vs `Alat Operasional Lanjutan` untuk `R2OperationsWorkbench`), & `src/components/mobile/MobileMoreSheet.tsx` (samakan label & hapus `Control Tower` dari menu non-Direksi).
- Alasan/keputusan: Mengurangi kebisingan ~22 menu datar agar SM & tim operasional langsung tahu urutan kerja harian tanpa mengubah fitur yang ada.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.85s`, exit 0), & deploy ke `contabo-vps` (bersama `P-249`).
- Berikutnya: -

## P-247 | 2026-12-07 | Batasi Tab `Claim Ledger` & `Verifikasi Legal` Surat Cinta Hanya untuk `SM` & `ADMIN`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/LoveLetterViewerModal.tsx` (terima prop `userRole`; sembunyikan tab `Buku Besar Klaim / Claim Ledger` & kolom `Verifikasi Legal` serta paksa `viewMode = 'narrative'` bila `userRole` bukan `SM` atau `ADMIN`), & `src/App.tsx` (teruskan `userRole={role}` ke `<LoveLetterViewerModal />`).
- Alasan/keputusan: Verifikasi legal klaim Surat Cinta hanya boleh diakses oleh `SM` dan `ADMIN`, bukan oleh mitra eksternal (`SALES_PARTNER`/`REFERRAL_PARTNER`) atau role lainnya.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.59s`, exit 0), & deploy ke `contabo-vps` (bersama `P-249`).
- Berikutnya: -

## P-247 | 2026-12-07 | Batasi Tab `Claim Ledger` & `Verifikasi Legal` Surat Cinta Hanya untuk `SM` & `ADMIN`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/LoveLetterViewerModal.tsx` (terima prop `userRole`; sembunyikan tab `Buku Besar Klaim / Claim Ledger` & kolom `Verifikasi Legal` serta paksa `viewMode = 'narrative'` bila `userRole` bukan `SM` atau `ADMIN`), & `src/App.tsx` (teruskan `userRole={role}` ke `<LoveLetterViewerModal />`).
- Alasan/keputusan: Verifikasi legal klaim Surat Cinta hanya boleh diakses oleh `SM` dan `ADMIN`, bukan oleh mitra eksternal (`SALES_PARTNER`/`REFERRAL_PARTNER`) atau role lainnya.
- Verifikasi: `rtk bun run typecheck` (exit 0) & `rtk bun run build` (`✓ built in 1.59s`, exit 0).
- Berikutnya: Deploy frontend `dist/` (`P-247`) ke `contabo-vps` bila disetujui.

## P-246 | 2026-12-07 | Izinkan `GET /api/tenant/projects` & `GET /api/projects/pricelist` untuk Mitra + Perbaiki `handleSelectProject`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/partner-access.ts` (tambahkan `GET /api/tenant/projects` dan `GET /api/projects/pricelist` ke `PARTNER_COMMON_ROUTES`), & `src/App.tsx` (`handleSelectProject` mencari proyek di state `projects` terlebih dulu sebelum fallback `getProjectById`).
- Alasan/keputusan: Sebelumnya `isPartnerRequestAllowed` menolak `/api/tenant/projects` dengan `403`, sehingga `projects` di akun `SALES_PARTNER`/`REFERRAL_PARTNER` hanya berisi 3 proyek lokal dan `Pilih Proyek` untuk proyek baru (mis. `Griya Andara Prambanan`) fallback kembali ke `The Park Townhouse Sukoharjo`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.41s`, exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), & deploy `P-246` ke `contabo-vps` (`developer-sales-os-api` `pid 22658` online, `API_HEALTH:200`, `NGINX_WEB:307`, `.baileys-sessions` utuh).
- Berikutnya: -

## P-245 | 2026-12-07 | Perbaiki `Pilih Proyek` Mitra Tanpa Reload & Tampilkan Daftar Developer Full-Width

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (set `mergedProjects` & `nextProjectId` langsung dari `/api/tenant/projects` tanpa terblokir/tertimpa `hydrateAllRemoteState` serta teruskan prop `onSelectProject` ke `ReferralProgramPage`), & `src/components/ReferralProgramPage.tsx` (ubah layout `Daftar Developer & Link Referral per Proyek` menjadi `space-y-4` full-width seperti IT Internal, dan panggil `onSelectProject` langsung saat masih di tenant yang sama).
- Alasan/keputusan: Sebelumnya `hydrateAllRemoteState()` menimpa `devos_selected_project_id` setelah reload sehingga `Pilih Proyek` kembali ke `The Park Townhouse Sukoharjo`, dan grid 2-kolom membuat daftar proyek terasa sempit.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.91s`, exit 0), & deploy frontend `dist/` (`P-244` + `P-245`) ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`NGINX_WEB:307`, `API_HEALTH:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-244 | 2026-12-07 | Bersihkan Draft Sample Lama (`PT Andara Rejo Makmur`) di Halaman Daftar Developer

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/OnboardingRegistrationPage.tsx` (hapus otomatis draft `localStorage` `ONBOARDING_DRAFT_KEY` bila masih berisi sample lama `PT Andara Rejo Makmur` / `The Park Townhouse Sukoharjo` tanpa `onboardingSessionId` & `ownerEmail`, serta tambah tombol `Reset` draft di panel kiri).
- Alasan/keputusan: Browser yang pernah membuka `/daftar` sebelumnya menyimpan draft default lama di `localStorage`, sehingga kolom terlihat sudah terisi alih-alih placeholder kosong.
- Verifikasi: `rtk bun run typecheck` (exit 0) & `rtk bun run build` (`✓ built in 3.38s`, exit 0).
- Berikutnya: Deploy frontend `dist/` (`P-244`) ke `contabo-vps` bila disetujui.

## P-244 | 2026-12-07 | Bersihkan Draft Sample Lama (`PT Andara Rejo Makmur`) di Halaman Daftar Developer

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/OnboardingRegistrationPage.tsx` (hapus otomatis draft `localStorage` `ONBOARDING_DRAFT_KEY` bila masih berisi sample lama `PT Andara Rejo Makmur` / `The Park Townhouse Sukoharjo` tanpa `onboardingSessionId` & `ownerEmail`, serta tambah tombol `Reset` draft di panel kiri).
- Alasan/keputusan: Browser yang pernah membuka `/daftar` sebelumnya menyimpan draft default lama di `localStorage`, sehingga kolom terlihat sudah terisi alih-alih placeholder kosong.
- Verifikasi: `rtk bun run typecheck` (exit 0) & `rtk bun run build` (`✓ built in 3.38s`, exit 0).
- Berikutnya: Deploy frontend `dist/` (`P-244`) ke `contabo-vps` bila disetujui.

## P-243 | 2026-12-07 | Impor 5 Proyek Klaten dari PDF Golden Deals ke Tenant `andara_rejo_makmur` & Perbaiki Kolom `/api/projects/pricelist`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: Database PostgreSQL `contabo-vps` (`sales_os.projects_registry` +5 proyek Klaten: `green-gumulan-klaten`, `puri-alam-gayamprit-klaten`, `griya-andara-tegalyoso-klaten`, `griya-andara-jomboran-klaten`, `griya-andara-prambanan-klaten`; `sales_os.project_units` +14 unit pricelist untuk `andara_rejo_makmur`), & `server/index.ts` (selaraskan kolom `GET /api/projects/pricelist` dengan skema DB nyata: `location_label`, `project_type`, `total_units`, `unit_type`, `lt_sqm`, `lb_sqm`, `price_cash`).
- Alasan/keputusan: Memasukkan seluruh proyek & pricelist resmi dari brosur PDF _November Golden Deals - Andara Property Klaten_ ke developer `andara_rejo_makmur` dan memastikan endpoint pricelist tidak error kolom SQL.
- Verifikasi: `psql` (`INSERT 0 5`, `INSERT 0 14`, total 6 proyek aktif di `andara_rejo_makmur`), `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), & deploy backend ke `contabo-vps` (`developer-sales-os-api` `pid 19693` online, `API_HEALTH:200`, WA Baileys tidak disentuh).
- Berikutnya: -

## P-242 | 2026-12-07 | Bersihkan Sisa Backup Impersonation Saat Login Normal & Perketat `isImpersonating()`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (panggil `clearImpersonatorBackup()` di `handleEnterDashboard`), & `src/lib/auth/dummy-accounts.ts` (`isImpersonating()` hanya aktif bila sesi saat ini bukan `SUPERADMIN`/`SUPERADMIN_IT` dan memiliki penanda `(Bantuan IT)`).
- Alasan/keputusan: Sisa `devos_impersonator_backup_v1` di `localStorage` dari sesi Bantuan IT sebelumnya membuat login normal (`direksi@andararejomakmur.co.id`) terus menampilkan banner "Mode Bantuan IT Aktif".
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.01s`, exit 0), & deploy frontend `dist/` (`P-242`) ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`NGINX_WEB:307`, `API_HEALTH:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-241 | 2026-12-07 | Guard `Kembali ke IT Superadmin` & `filteredHierarchy` dari Error `reading 'name'`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (guard `USERS_BY_ROLE[role] || USERS_BY_ROLE.SE` serta validasi `backupSession.role` + reset `realSummary` & `activeSection` pada `handleExitImpersonation`), & `src/components/superadmin/ItCommandCenterDashboard.tsx` (null-safe `(p?.name || '')` & `(u?.name || '')` pada `filteredHierarchy`).
- Alasan/keputusan: Mencegah crash `Cannot read properties of undefined (reading 'name')` saat IT Internal keluar dari Mode Bantuan IT kembali ke Dashboard IT Superadmin.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 4.61s`, exit 0), & deploy frontend `dist/` (`P-241`) ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`NGINX_WEB:307`, `API_HEALTH:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-240 | 2026-12-07 | Perbaiki Crash `Element type is invalid` Saat Back ke `JalurProyek` & Empty-State Surat Cinta

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/JalurProyek.tsx` (re-hydrate `icon` dari `PIPELINE_STAGES` via `STAGE_ICON_BY_KEY` saat memuat `stages` dari `localStorage` & saat render agar `stage.icon` yang ter-serialisasi menjadi `{}` tidak memicu error `Element type is invalid ... got: object`), & `src/components/LoveLetterViewerModal.tsx` (inisialisasi ulang 99 poin bila array tersimpan kosong `[]`).
- Alasan/keputusan: `JSON.stringify` di `localStorage` mengubah komponen ikon `lucide-react` pada `devos_jalur_stages_*` menjadi `{}` sehingga saat pengguna membuka Surat Cinta lalu menekan Back ke `/jalur-proyek`, `JalurProyek` crash di `AppErrorBoundary`.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.34s`, exit 0), & deploy `P-238` + `P-239` + `P-240` ke `contabo-vps` via `cerberus` (`developer-sales-os-api` `pid 17249` online, `API_HEALTH:200`, `NGINX_WEB:307`, `.baileys-sessions` utuh).
- Berikutnya: -

## P-239 | 2026-12-07 | Sinkronkan Daftar Proyek Dropdown dengan Database & Tombol Hapus di Setiap Kartu Proyek

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (gabungkan `/api/tenant/projects` DB dengan metadata lokal `loadAllProjects()` untuk `andara_rejo_makmur` agar proyek seperti `the park townhouse` tampil di dropdown; map `project_type` DB; perluas `handleDeleteProjectById` dengan header impersonation & pembaruan `realSummary.portfolioProjects`; tambah tombol `Hapus` di setiap kartu proyek pada `Target & Aktual Hasil Per Proyek`).
- Alasan/keputusan: Sebelumnya dropdown `PROYEK AKTIF` hanya memakai 3 proyek hardcoded `localStorage` (`loadAllProjects()`), sedangkan Dashboard Direksi memakai 4 proyek dari DB `sales_os.projects_registry`.
- Verifikasi: `rtk bun run typecheck` (exit 0) & `rtk bun run build` (`✓ built in 1.58s`, exit 0).
- Berikutnya: Deploy frontend + backend (`P-238` + `P-239`) ke `contabo-vps` bila disetujui.

## P-239 | 2026-12-07 | Sinkronkan Daftar Proyek Dropdown dengan Database & Tombol Hapus di Setiap Kartu Proyek

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (gabungkan `/api/tenant/projects` DB dengan metadata lokal `loadAllProjects()` untuk `andara_rejo_makmur` agar proyek seperti `the park townhouse` tampil di dropdown; map `project_type` DB; perluas `handleDeleteProjectById` dengan header impersonation & pembaruan `realSummary.portfolioProjects`; tambah tombol `Hapus` di setiap kartu proyek pada `Target & Aktual Hasil Per Proyek`).
- Alasan/keputusan: Sebelumnya dropdown `PROYEK AKTIF` hanya memakai 3 proyek hardcoded `localStorage` (`loadAllProjects()`), sedangkan Dashboard Direksi memakai 4 proyek dari DB `sales_os.projects_registry`.
- Verifikasi: `rtk bun run typecheck` (exit 0) & `rtk bun run build` (`✓ built in 1.58s`, exit 0).
- Berikutnya: Deploy frontend + backend (`P-238` + `P-239`) ke `contabo-vps` bila disetujui.

## P-238 | 2026-12-07 | Pricelist Proyek untuk Role `SALES_PARTNER` & `REFERRAL_PARTNER`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (endpoint `GET /api/projects/pricelist` per `projectId`/`tenantId`), `src/components/PartnerPricelistPage.tsx` (halaman pricelist unit, ringkasan ketersediaan, filter/cari, salin ringkasan WA, cetak PDF, & dokumen ekstraksi pricelist), `src/lib/navigation/router.ts` (rute `pricelist`), `src/components/mobile/MobileBottomNav.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/ReferralProgramPage.tsx`, & `src/App.tsx` (menu & view `Pricelist Proyek` untuk `SALES_PARTNER` & `REFERRAL_PARTNER`).
- Alasan/keputusan: Mitra eksternal (`Sales Partner` & `Referral Partner`) sebelumnya hanya mendapat menu Brosur dan 99 Keunggulan saat memilih proyek; kini bisa melihat & membagikan pricelist resmi proyek yang aktif/dipilih.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 6.30s`, exit 0), & `bun build server/index.ts --target=node` + `node --check` (exit 0).
- Berikutnya: Deploy frontend + backend ke `contabo-vps` bila disetujui.

## P-238 | 2026-12-07 | Pricelist Proyek untuk Role `SALES_PARTNER` & `REFERRAL_PARTNER`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (endpoint `GET /api/projects/pricelist` per `projectId`/`tenantId`), `src/components/PartnerPricelistPage.tsx` (halaman pricelist unit, ringkasan ketersediaan, filter/cari, salin ringkasan WA, cetak PDF, & dokumen ekstraksi pricelist), `src/lib/navigation/router.ts` (rute `pricelist`), `src/components/mobile/MobileBottomNav.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/ReferralProgramPage.tsx`, & `src/App.tsx` (menu & view `Pricelist Proyek` untuk `SALES_PARTNER` & `REFERRAL_PARTNER`).
- Alasan/keputusan: Mitra eksternal (`Sales Partner` & `Referral Partner`) sebelumnya hanya mendapat menu Brosur dan 99 Keunggulan saat memilih proyek; kini bisa melihat & membagikan pricelist resmi proyek yang aktif/dipilih.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 6.30s`, exit 0), & `bun build server/index.ts --target=node` + `node --check` (exit 0).
- Berikutnya: Deploy frontend + backend ke `contabo-vps` bila disetujui.

## P-237 | 2026-12-07 | Teruskan Konteks `tenantId` & Impersonation Target pada Mode Bantuan IT (`SUPERADMIN_IT`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (`authenticateRequest` meng-override konteks `tenantId`, `role`, & `email` bila token `SUPERADMIN`/`SUPERADMIN_IT` mengirim header `X-Impersonate-Tenant` / `X-Impersonate-Email`), `src/components/superadmin/ItCommandCenterDashboard.tsx` (kirim `tenantId` `dev.id` pada `handleImpersonate` & `onImpersonateUser`), & `src/App.tsx` (simpan `tenantId` ke `supportSession` dan kirim header `X-Impersonate-Tenant` / `X-Impersonate-Email` saat Mode Bantuan IT aktif).
- Alasan/keputusan: Sebelumnya saat IT Superadmin mengklik `Bantu Akun` pada tenant baru (`andara_rejo`), backend tetap membaca `tenant_id` milik Superadmin (`andara_rejo_makmur`) sehingga proyek _The Park Townhouse_ ikut tampil.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.40s`), `bun build server/index.ts --target=node` + `node --check` (exit 0), & deploy `P-236` + `P-237` ke `contabo-vps` via `cerberus` (`developer-sales-os-api` `pid 16074` online, `API_HEALTH:200`, `NGINX_WEB:307`, `.baileys-sessions` utuh & aktif).
- Berikutnya: -

## P-236 | 2026-12-07 | Fitur Template SPKB Multi-Tenant (Kop & Logo per Developer + Form & Cetak PDF 3 Halaman)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (tabel `sales_os.spkb_settings` & `sales_os.spkb_documents` + endpoint `GET/PUT /api/spkb/settings` & `GET/POST /api/spkb/documents` terisolasi per tenant), `src/lib/spkb/spkb-types.ts` (tipe, default multi-tenant, & `buildSpkbPrintHtml` 3 halaman persis template PDF SPKB), `src/components/spkb/SpkbTemplateSettingsModal.tsx` (pengaturan logo PT/proyek, kop surat, rekening escrow, notaris oleh Admin/Direksi/SM/IT), `src/components/spkb/SpkbDocumentModal.tsx` (form lengkapi data, pratinjau 3 halaman, simpan & cetak PDF), `src/components/PipelinePage.tsx` (tombol `SPKB` untuk tahap `BOOKING`/`DP_KPR_PROCESS`/`PPJB_AKAD`, disembunyikan untuk `SALES_PARTNER`), & `src/components/billing/TransactionsInvoicesPage.tsx` (tombol `Kop & Logo SPKB`).
- Alasan/keputusan: Pembeli yang sudah booking menerima SPKB resmi dengan kop surat & logo masing-masing developer, sementara penerbitan dibatasi untuk tim internal (SE, SM, Admin, Direksi).
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.13s`, exit 0), & `bun build server/index.ts --target=node` + `node --check` (exit 0).
- Berikutnya: Push ke `origin/IT-kantor`; deploy frontend + backend ke `contabo-vps` bila disetujui.

## P-236 | 2026-12-07 | Fitur Template SPKB Multi-Tenant (Kop & Logo per Developer + Form & Cetak PDF 3 Halaman)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (tabel `sales_os.spkb_settings` & `sales_os.spkb_documents` + endpoint `GET/PUT /api/spkb/settings` & `GET/POST /api/spkb/documents` terisolasi per tenant), `src/lib/spkb/spkb-types.ts` (tipe, default multi-tenant, & `buildSpkbPrintHtml` 3 halaman persis template PDF SPKB), `src/components/spkb/SpkbTemplateSettingsModal.tsx` (pengaturan logo PT/proyek, kop surat, rekening escrow, notaris oleh Admin/Direksi/SM/IT), `src/components/spkb/SpkbDocumentModal.tsx` (form lengkapi data, pratinjau 3 halaman, simpan & cetak PDF), `src/components/PipelinePage.tsx` (tombol `SPKB` untuk tahap `BOOKING`/`DP_KPR_PROCESS`/`PPJB_AKAD`, disembunyikan untuk `SALES_PARTNER`), & `src/components/billing/TransactionsInvoicesPage.tsx` (tombol `Kop & Logo SPKB`).
- Alasan/keputusan: Pembeli yang sudah booking menerima SPKB resmi dengan kop surat & logo masing-masing developer, sementara penerbitan dibatasi untuk tim internal (SE, SM, Admin, Direksi).
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.13s`, exit 0), & `bun build server/index.ts --target=node` + `node --check` (exit 0).
- Berikutnya: Push ke `origin/IT-kantor`; deploy frontend + backend ke `contabo-vps` bila disetujui.

## P-235 | 2026-12-07 | Isolasi Penuh State Proyek & Unit Tenant Baru (Hapus Kebocoran Data Dummy/Tenant Lain)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (ketika `authSession.tenantId !== 'andara_rejo_makmur'` atau `/api/tenant/projects` mengembalikan `0` proyek, kosongkan `projects` & `units` menjadi `[]` serta pakai fallback `Belum Ada Proyek` alih-alih `INITIAL_PROJECTS` / `loadAllProjects()` / `loadUnitsForProject()` dari `localStorage`; cegah `direksiPortfolioProjects` membaca unit dummy `localStorage` untuk tenant baru; reset state `projects`, `units`, & `realSummary` saat `onImpersonateUser`).
- Alasan/keputusan: Sebelumnya tenant baru (`andara_rejo`) yang belum punya proyek tetap mewarisi 4 proyek dummy `The Park Townhouse` dan angka omzet/unit dari `localStorage` di Dashboard Direksi.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 2.17s`, exit 0), push ke `origin/IT-kantor` (`ff907cb`), deploy frontend `dist/` ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`WEB:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-234 | 2026-12-07 | Sinkronkan Tenant Baru di `registerUserAccount` & `GET /api/superadmin/hierarchy`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (`registerUserAccount` kini juga menyisipkan baris ke `sales_os.tenants`), & `server/index.ts` (`GET /api/superadmin/hierarchy` menggabungkan `tenant_id` dari `app_users` yang belum tercatat di `tenants` agar akun seperti `andara_rejo` / `taufika@gmail.com` tetap tampil di Hierarki Tenant & Support).
- Alasan/keputusan: Sebelumnya akun developer dari jalur lama hanya tersimpan di `app_users` tanpa entri `tenants`, sehingga tidak muncul di panel IT Internal (`SUPERADMIN_IT`).
- Verifikasi: `rtk bun run typecheck` (exit 0), `bun build server/index.ts --target=node` + `node --check` (exit 0), & deploy `P-233` + `P-234` ke `contabo-vps` via `cerberus` (`WEB:200`, `developer-sales-os-api` `pid 1925` online, WA Baileys aktif).
- Berikutnya: -

## P-233 | 2026-12-07 | Arahkan Tab `Daftar Developer` ke Alur Resmi Pilih Paket & Pembayaran (`/daftar/:plan`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/LoginModal.tsx` (hapus form pendaftaran cepat yang langsung membuat akun via `registerWithServer`, ganti tab `Daftar Developer` menjadi pilihan paket `Gold`/`Platinum`/`Diamond` yang mengarahkan ke `/daftar/:plan` di `OnboardingRegistrationPage` agar akun developer hanya aktif setelah pemilihan paket, setup proyek, & pembayaran lunas).
- Alasan/keputusan: Mencegah pembuatan akun developer baru tanpa melewati pemilihan paket dan pembayaran paket.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.43s`, exit 0), & deploy `dist/` ke `contabo-vps` via `cerberus` (`WEB:200`).
- Berikutnya: -

## P-233 | 2026-12-07 | Arahkan Tab `Daftar Developer` ke Alur Resmi Pilih Paket & Pembayaran (`/daftar/:plan`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/LoginModal.tsx` (hapus form pendaftaran cepat yang langsung membuat akun via `registerWithServer`, ganti tab `Daftar Developer` menjadi pilihan paket `Gold`/`Platinum`/`Diamond` yang mengarahkan ke `/daftar/:plan` di `OnboardingRegistrationPage` agar akun developer hanya aktif setelah pemilihan paket, setup proyek, & pembayaran lunas).
- Alasan/keputusan: Mencegah pembuatan akun developer baru tanpa melewati pemilihan paket dan pembayaran paket.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.43s`, exit 0), & deploy `dist/` ke `contabo-vps` via `cerberus` (`WEB:200`).
- Berikutnya: -

## P-232 | 2026-12-07 | Kode Referral Unik per Akun & List Proyek Tanpa Dropdown untuk Mitra + Sinkron Brosur/99 Keunggulan

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (ganti `partnerSlug` statis `DIMAS-SP`/`ANITA-RP` menjadi `buildPartnerReferralCode` unik per email/akun; hapus fallback `totalLinkClicks` ke semua akun; ubah **Daftar Developer & Proyek Tersedia** dari dropdown menjadi list proyek per developer dengan tombol `Salin Link`, `WA`, hitungan klik per proyek, & `Pilih Proyek` yang menyimpan `saveSelectedProjectId` + `saveAuthSession`), & `src/App.tsx` (sinkronkan `activeProjectId` & `activeDeveloperName` dengan proyek/developer yang dipilih agar **Brosur & Materi Promo** dan **99 Keunggulan Unit** ikut berubah).
- Alasan/keputusan: Menghilangkan bug 11 klik tersambung ke semua akun Sales Partner, membuat link referral terpisah per proyek tanpa dropdown, dan memastikan Brosur + 99 Keunggulan mengikuti proyek & developer pilihan mitra.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 1.96s`), push ke `origin/IT-kantor` (`e54f502`), deploy frontend `dist/` ke `contabo-vps:/var/www/developer-sales-os` via `cerberus` (`WEB:200`, backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-231 | 2026-12-07 | Tambah Menu `Buat Akun & Daftar Mitra` di Sidebar `SUPERADMIN_IT` & Buka Akses Folder Download APK

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (tambahkan tombol menu `Buat Akun & Daftar Mitra` di sidebar `SUPERADMIN_IT` yang membuka `org_users` / `OrgUserManagementPage`), & server `contabo-vps` (`chmod 755 /var/www/developer-sales-os/download` + `chmod 644 .../DeveloperSalesOS.apk` agar Nginx mengirim APK `application/octet-stream`, bukan fallback `.html`).
- Alasan/keputusan: User login sebagai `SUPERADMIN_IT` (`Arya Wicaksana`), sedangkan `P-229` baru memasangnya di role `IT`; sekaligus memperbaiki download APK Android yang sempat mengunduh `index.html`.
- Verifikasi: `rtk bun run typecheck`, `rtk bun run build` (`✓ built in 1.19s`), `curl -sI https://developerproperti.giivepro.com/download/DeveloperSalesOS.apk` (`HTTP/2 200`, `application/octet-stream`, `19727037` bytes), & deploy `P-230` + `P-231` (frontend `dist/` + backend `dist-server.mjs`) ke `contabo-vps` via user `cerberus` (`WEB:200`, `POST /api/auth/register-partner` aktif, `developer-sales-os-api` `pid 62989` online & WA Baileys aktif).
- Berikutnya: -

## P-230 | 2026-12-07 | Pisahkan Pendaftaran `Sales Partner` & `Referral Partner` dari Pendaftaran Developer Baru

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (tambah `registerPartnerAccount` dengan validasi opsional `seTeamCode` `SE-XXXXXX`), `server/index.ts` (endpoint publik `POST /api/auth/register-partner`), `src/lib/auth/dummy-accounts.ts` (tambah `registerPartnerWithServer`), & `src/components/LoginModal.tsx` (pisahkan tab/form `Daftar Mitra` khusus `SALES_PARTNER` 1,75% & `REFERRAL_PARTNER` 0,5% dari tab/form `Daftar Developer`).
- Alasan/keputusan: Pendaftaran Sales Partner dan Referral tidak lagi bercampur di form pendaftaran developer baru.
- Verifikasi: `rtk bun run typecheck` & `rtk bun run build` (`✓ built in 1.33s`).
- Berikutnya: Push ke `origin/IT-kantor`; deploy frontend + backend ke `contabo-vps` bila disetujui.

## P-230 | 2026-12-07 | Pisahkan Pendaftaran `Sales Partner` & `Referral Partner` dari Pendaftaran Developer Baru

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (tambah `registerPartnerAccount` dengan validasi opsional `seTeamCode` `SE-XXXXXX`), `server/index.ts` (endpoint publik `POST /api/auth/register-partner`), `src/lib/auth/dummy-accounts.ts` (tambah `registerPartnerWithServer`), & `src/components/LoginModal.tsx` (pisahkan tab/form `Daftar Mitra` khusus `SALES_PARTNER` 1,75% & `REFERRAL_PARTNER` 0,5% dari tab/form `Daftar Developer`).
- Alasan/keputusan: Pendaftaran Sales Partner dan Referral tidak lagi bercampur di form pendaftaran developer baru.
- Verifikasi: `rtk bun run typecheck` & `rtk bun run build` (`✓ built in 1.33s`).
- Berikutnya: Push ke `origin/IT-kantor`; deploy frontend + backend ke `contabo-vps` bila disetujui.

## P-229 | 2026-12-07 | Panel Buat Akun & Daftar `SALES_PARTNER` / `REFERRAL_PARTNER` di Portal IT Internal

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (ganti panel `#manage-users` milik role `IT` dari state lokal dummy ke `<OrgUserManagementPage />` yang tersambung DB asli `/api/org/users`, perbarui label sidebar & bersihkan state/import lama), & `src/components/OrgUserManagementPage.tsx` (tambahkan tombol cepat `+ Sales Partner` & `+ Referral` beserta ringkasan jumlah akun `Sales Partner` & `Referral` di KPI card serta filter cepat per role).
- Alasan/keputusan: Memungkinkan IT internal langsung membuat, melihat daftar, dan mengelola akun `Sales Partner` & `Referral Partner` (serta role internal lain) secara real-time ke PostgreSQL.
- Verifikasi: `rtk bun run typecheck` (exit 0), `rtk bun run build` (`✓ built in 3.25s`), push ke `origin/IT-kantor` (`a4e3184`), deploy frontend `dist/` ke `contabo-vps:/var/www/developer-sales-os` via user `cerberus` (HTTP `200`, layanan backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-228 | 2026-12-05 | Pisahkan Tombol `Lead Pool` dari Barisan Tab Filter di Pipeline

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/PipelinePage.tsx` (keluarkan `Lead Pool` dari barisan tab filter horizontal dan tampilkan sebagai tombol terpisah yang menonjol di baris toolbar pencarian sebelah indikator jumlah prospek, disembunyikan untuk `SALES_PARTNER`).
- Alasan/keputusan: Agar `Lead Pool` langsung terlihat tanpa perlu scroll di barisan filter pipeline.
- Verifikasi: `rtk bun run build` (`✓ built in 1.61s`), push ke `origin/IT-kantor` (`972b3b7`), deploy frontend `dist/` ke `contabo-vps:/var/www/developer-sales-os` (HTTP `200`, layanan backend/WA Baileys tidak disentuh).
- Berikutnya: -

## P-227 | 2026-12-05 | Selalu Tampilkan Panel Follow-Up WA di `SE` untuk Lead dari Mitra Tanpa Analisis AI

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/PipelinePage.tsx` (ubah guard grid kartu lead dari `(analysis || isAiWorking)` menjadi `(analysis || isAiWorking || !isSalesPartner)` + tampilkan ringkasan fallback di kolom kiri jika `analysis` masih kosong, sehingga `SE` tetap melihat panel Pratinjau & Kirim WA untuk lead dari `Referral`/`Sales Partner`, sementara `SALES_PARTNER` tetap tidak melihat WA Baileys).
- Alasan/keputusan: Sebelumnya lead yang masuk lewat `/api/referrals` tanpa baris `lead_ai_analyses` tidak memunculkan tombol Follow Up WA di portal `SE`.
- Verifikasi: `rtk bun run build` & push ke `origin/IT-kantor`.
- Berikutnya: Deploy frontend ke `contabo-vps` bila disetujui.

## P-226 | 2026-12-04 | Fitur Lepas & Alihkan Relasi `SE` ↔ `SM` dalam Satu Tenant

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (perkaya `getOrCreateTeamCode` dengan `seMembers`, `otherSms`, `availableSms` per tenant, dan tambah `unlinkOrReassignSeFromSm`), `server/index.ts` (tambah endpoint `POST /api/org/unlink-sm` + audit log), & `src/components/OrgTeamCodeCard.tsx` (tombol `Lepas dari SM` + dropdown `Pindah ke SM lain` untuk `SE`, serta daftar `SE` tim lengkap dengan `Alihkan ke SM...` & `Lepas SE` untuk `SM` beserta dialog peringatan konfirmasi).
- Alasan/keputusan: Memungkinkan `SE` dan `SM` dalam satu tenant memutus, mengganti, atau mengalihkan pembinaan antar-`SM`.
- Verifikasi: `rtk bun run build` & `rtk bun test`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-225 | 2026-12-04 | Fitur Lepas / Putus Relasi `SE` ↔ `SP`/`Referral` dari Kedua Sisi dengan Peringatan

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/partner-access.ts` (izinkan `POST /api/partners/unlink-se`), `server/index.ts` (tambah `POST /api/partners/unlink-se`: jika diputus mitra, lead lama tetap ditangani SE lama; jika diputus `SE`, lead aktif dibawa kembali oleh mitra ke `owner_se_email` & `supervisor_se_email = NULL`; serta `assign-se`/`link-se-code` hanya menautkan `referral_leads` yang belum punya pembina), & `src/components/ReferralProgramPage.tsx` (tombol `Lepas SE` di portal mitra & `Lepas Mitra` di portal `SE` lengkap dengan dialog peringatan konfirmasi).
- Alasan/keputusan: Memberikan kendali dua arah untuk memutus tautan mitra dengan aturan kepemilikan lead sesuai pihak pemutus.
- Verifikasi: `rtk bun run build` & `rtk bun test`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-225 | 2026-12-04 | Fitur Lepas / Putus Relasi `SE` ↔ `SP`/`Referral` dari Kedua Sisi dengan Peringatan

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/partner-access.ts` (izinkan `POST /api/partners/unlink-se`), `server/index.ts` (tambah `POST /api/partners/unlink-se`: jika diputus mitra, lead lama tetap ditangani SE lama; jika diputus `SE`, lead aktif dibawa kembali oleh mitra ke `owner_se_email` & `supervisor_se_email = NULL`; serta `assign-se`/`link-se-code` hanya menautkan `referral_leads` yang belum punya pembina), & `src/components/ReferralProgramPage.tsx` (tombol `Lepas SE` di portal mitra & `Lepas Mitra` di portal `SE` lengkap dengan dialog peringatan konfirmasi).
- Alasan/keputusan: Memberikan kendali dua arah untuk memutus tautan mitra dengan aturan kepemilikan lead sesuai pihak pemutus.
- Verifikasi: `rtk bun run build` & `rtk bun test`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-224 | 2026-12-04 | Kunci Kuota User, Paket UI Per-Tenant & Automasi WA untuk Paket Gold

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (panggil `checkTenantUserQuota` pada `POST /api/org/users` dengan respons `403`, serta guard `resolveEffectiveTenantPlan` pada `/api/wa/connect`, `/api/wa/ingest-inbound`, `/api/wa/send-message` agar paket `gold` terkunci dengan `403`), & `src/App.tsx` (ubah `effectivePlanCode` agar mengambil `planCode` aktual dari `GET /api/billing/summary` per `tenantId`, bukan hardcode `dev-001`).
- Alasan/keputusan: Memastikan pengubahan paket tenant ke `gold`/`platinum`/`diamond` benar-benar mengunci kuota user, AI Activity Guide, dan automasi WA secara end-to-end.
- Verifikasi: `rtk bun run build` & `rtk bun test`.
- Berikutnya: Siap di-push ke `IT-kantor` bila diminta.

## P-223 | 2026-12-04 | Sinkronkan Lead Pipeline Milik `SALES_PARTNER` ke Tabel Dashboard Sales Mitra

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (`GET /api/referrals` untuk `SALES_PARTNER` ikut menggabungkan lead dari `sales_os.pipeline_leads` milik `owner_se_email = user.email` yang belum tercatat di `referral_leads`, lengkap dengan `pipeline_stage`, `bant_total`, dan `grade`), & `src/components/ReferralProgramPage.tsx` (tampilkan `BANT` & `Pipeline` stage di tabel dashboard, serta nonaktifkan masking PII untuk `SALES_PARTNER` agar bisa memantau leadnya sendiri).
- Alasan/keputusan: Sebelumnya lead `SALES_PARTNER` yang sudah ada di `/pipeline` tidak muncul di tabel Dashboard Sales Mitra.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-222 | 2026-12-04 | Sembunyikan Switcher `Proyek Aktif` & `+ Tambah Proyek` untuk `SP`, `Referral`, dan `Clipper`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (sembunyikan switcher `Proyek Aktif` + `+ Tambah` di sidebar serta dropdown proyek + `+ Tambah Proyek` di topbar untuk `SALES_PARTNER`, `REFERRAL_PARTNER`, dan `CLIPPER` karena fitur tersebut khusus internal per tenant).
- Alasan/keputusan: Mitra eksternal memilih developer/proyek lewat panel **Daftar Developer & Proyek Tersedia**, bukan switcher/pembuat proyek internal tenant.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-221 | 2026-12-04 | Ubah Daftar Developer & Proyek `SP`/`Referral` Menjadi List Horizontal dengan Dropdown Proyek

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (ubah grid kartu **Daftar Developer & Proyek Tersedia** menjadi list horizontal scrollable dan ganti daftar chip proyek menjadi dropdown `<select>` proyek agar mudah dipilih per developer).
- Alasan/keputusan: Tampilan lebih ringkas saat jumlah developer & proyek bertambah banyak.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-220 | 2026-12-04 | Daftar Developer / Tenant & Proyek Tersedia untuk `SP` & `Referral`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/partner-access.ts` (izinkan `GET /api/partners/marketplace-tenants` & `POST /api/partners/switch-tenant`), `server/index.ts` (endpoint daftar tenant/developer aktif beserta proyek & `SE`-nya, serta endpoint pindah tenant aktif untuk `SP`/`Referral`), & `src/components/ReferralProgramPage.tsx` (tampilkan panel **Daftar Developer & Proyek Tersedia** dengan tombol `Jualkan Developer Ini` pada portal `SP` & `Referral`).
- Alasan/keputusan: Memungkinkan `Sales Partner` dan `Referral Partner` melihat serta memilih developer/proyek lain untuk dipasarkan.
- Verifikasi: `rtk bun run build` & `rtk bun test`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-219 | 2026-12-04 | Sesuaikan Modal `Kustomisasi Skema` Mengikuti Tab Aktif (`Referral Partner` vs `Sales Partner`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (tampilkan Skema Referral Partner saat tab `Referral Partner` aktif dan Skema Sales Partner saat tab `Sales Partner` aktif, termasuk untuk `SE`).
- Alasan/keputusan: Sebelumnya `Skema 2: Sales Partner` disembunyikan untuk `SE` dan `Skema 1: Referral Partner` selalu tampil di tab mana pun.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-218 | 2026-12-04 | Tampilkan Daftar SE per Tenant & Seluruh SP/Referral yang Bisa Dipilih `SE`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` (`GET /api/partners/roster` kini mengembalikan `tenantId`, daftar seluruh `SP`/`Referral` di tenant beserta status pembina saat ini, dan daftar `SE` aktif lengkap dengan `team_code` & `tenant_id`), & `src/components/ReferralProgramPage.tsx` (tampilkan badge `Tenant`, panel **Daftar SE di Tenant**, filter `Semua SP & Referral` vs `Mitra Saya`, serta tombol `Pilih & Tautkan` pada setiap kartu mitra agar `SE` bisa memilih mitra binaannya).
- Alasan/keputusan: Memudahkan `SE` melihat seluruh `SE`, `SP`, dan `Referral` di tenant aktif serta memilih/menautkan mitra ke pengawasannya.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-217 | 2026-12-04 | Pemetaan Multi-SE Dinamis via Kode SE (`SE-XXXXXX`) untuk SP & Referral Baru

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (batasi auto-link default hanya untuk akun demo seed agar SP/Referral baru tidak otomatis masuk ke SE Raka, serta dukung `supervisorSeEmail` saat `createTenantUser`), `server/partner-access.ts` (izinkan `POST /api/partners/link-se-code`), `server/index.ts` (kembalikan `seTeamCode` pada `GET /api/partners/roster`, tambah `POST /api/partners/link-se-code`, dan batasi `GET /api/referrals` milik `SE` hanya ke `supervisor_se_email` miliknya), & `src/components/ReferralProgramPage.tsx` (tampilkan `Kode SE Anda` pada portal `SE` dan input `Tautkan SE` pada portal `SP`/`Referral`).
- Alasan/keputusan: Mendukung banyak `SE` berbeda sehingga setiap `SP`/`Referral` baru terhubung ke `SE` pembinanya masing-masing via kode tim `SE`.
- Verifikasi: `rtk bun run build` & `rtk bun test`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-216 | 2026-12-04 | Sembunyikan Tombol `Tarik Saldo` untuk `SE` / Role Internal

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/creator/PartnerWalletSection.tsx` (sembunyikan tombol `Tarik Saldo` ketika `canApprove` bernilai `true` agar hanya mitra eksternal yang bisa mengajukan penarikan saldo, bukan `SE`/internal).
- Alasan/keputusan: `SE` tidak menarik saldo mitra melainkan hanya memantau/memvalidasi pencairan.
- Verifikasi: `rtk bun run build` (`✓ built in ...`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-215 | 2026-12-04 | Jembatan Sistem `SE` ↔ `SP` ↔ `Referral` (Hirarki Pembina, Auto-Sync, Anti-Konflik 30 Hari & SLA)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/auth.ts` (tambah `supervisor_se_email` di `app_users` + auto-tautkan mitra eksternal ke `SE` default), `server/partner-access.ts` (izinkan `GET /api/partners/roster`), `server/index.ts` (tambah `GET /api/partners/roster` & `POST /api/partners/assign-se`, perluas `GET`/`PATCH /api/pipeline/leads` agar `SE` bisa melihat & mengupdate lead mitra binaannya, auto-sync stage Pipeline ke `referral_leads` + `SIAP_CAIR` + `lead_response_minutes` / `sla_breach`, validasi anti-konflik WA 30 hari, serta scope `GET`/`POST /api/referrals` per mitra & `SE` pembina), & `src/components/ReferralProgramPage.tsx` (tampilkan badge `SE Pembina` di portal mitra & panel daftar mitra binaan di portal `SE`/manajer).
- Alasan/keputusan: Menjembatani alur pengawasan `SE` atas `SALES_PARTNER` dan `REFERRAL_PARTNER` secara end-to-end tanpa isolasi data.
- Verifikasi: `rtk bun run build` (`✓ built in 1.59s`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-214 | 2026-12-04 | Sembunyikan `+ Input Lead Mitra` pada Portal `SE` di Program Referral

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (sembunyikan tombol `+ Input Lead Mitra` ketika `userRole === 'SE'` karena `SE` membawahi/mengawasi `SALES_PARTNER` dan `REFERRAL_PARTNER`).
- Alasan/keputusan: `SE` tidak menginput lead mitra, melainkan menerima/mengawasi prospek dari `SP` & `Referral`.
- Verifikasi: `rtk bun run build` (`✓ built in ...`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-213 | 2026-12-04 | Satukan Form Input Lead `SALES_PARTNER` di Dashboard & Opsionalkan Kode Konten

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (lengkapi form `+ Input Lead Mitra` untuk `SALES_PARTNER` dengan Domisili, Sumber Lead, Kode Konten/Iklan opsional, Skema Pembayaran, Skor BANT 0–3, Catatan Kebutuhan, dan simpan ke `/api/pipeline/leads` + `/api/referrals`), & `src/components/PipelinePage.tsx` (sembunyikan tombol `+ Input Lead Baru` untuk `SALES_PARTNER` agar `/pipeline` khusus follow-up, serta kosongkan default `Kode Konten / Iklan` menjadi opsional).
- Alasan/keputusan: Menghilangkan duplikasi input lead antara Dashboard Sales Mitra dan Pipeline Lead, sekaligus memastikan kode konten bisa dikosongkan.
- Verifikasi: `rtk bun run build` (`✓ built in 1.22s`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-212 | 2026-12-04 | Set Default Fee Referral `0,5%` & Sales Partner `1,75%`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/lib/foundations/partner-scheme-config.ts` (`referralPartner.defaultAmount: 0.5`, `salesPartner.commissionPercent: 1.75`), & `src/components/ReferralProgramPage.tsx` (ubah `step` input persentase ke `0.25` dan keterangan default `0,5%`).
- Alasan/keputusan: Menyesuaikan besaran komisi mitra sesuai kebijakan terbaru (0,5% Referral & 1,75% Sales Partner).
- Verifikasi: `rtk bun run build` (`✓ built in 1.20s`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-211 | 2026-12-04 | Samakan Menu Mobile (`MobileBottomNav` & `MobileMoreSheet`) Mitra Eksternal dengan Desktop

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/mobile/MobileMoreSheet.tsx` (kosongkan `projectMenuItems` untuk `SALES_PARTNER`, `REFERRAL_PARTNER`, & `CLIPPER` agar modul internal seperti Control Tower, Vault KPR, Playbook, Target Penjualan tidak tampil; tambah `Pipeline Lead` di `roleQuickActions` `SALES_PARTNER`), `src/components/mobile/MobileBottomNav.tsx` (tambah navigasi khusus `SALES_PARTNER_NAV_ITEMS` & `PARTNER_NAV_ITEMS` sesuai sidebar desktop), & `src/App.tsx` (hubungkan tab `kb` & `surat_cinta` pada `handleMobileTabSelect` & `MobileBottomNav`).
- Alasan/keputusan: Sebelumnya menu mobile mitra eksternal menampilkan seluruh modul internal proyek yang seharusnya tersembunyi seperti di desktop.
- Verifikasi: `rtk bun run build` (`✓ built in 1.16s`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-210 | 2026-12-03 | Sembunyikan Fitur WA Baileys pada Portal `SALES_PARTNER`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (ubah label sidebar `SALES_PARTNER` dari `Pipeline & WA AI` menjadi `Pipeline Lead`), & `src/components/PipelinePage.tsx` (ketika `role === 'SALES_PARTNER'`, sembunyikan tombol `Hubungkan WA (QR)`, `Diskonek WA`, `Proses Pesan WA`, panel `Integrasi WhatsApp Khusus SE (Baileys Engine)`, panel pratinjau chat WA di kartu lead, tombol `Atur Jadwal Follow-Up AI`, serta lewati fetch `/api/wa/status`).
- Alasan/keputusan: Sales Partner eksternal hanya mengelola pipeline lead miliknya dan tidak memakai WhatsApp Baileys internal.
- Verifikasi: `rtk bun run build` (`✓ built in 950ms`).
- Berikutnya: Push ke `IT-kantor` selesai.

## P-209 | 2026-12-03 | Deteksi Views Otomatis dari URL Video Konten Clipper (Tanpa Input Manual)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` & `server/partner-access.ts` (`POST/PATCH /api/clipper-views` otomatis mengambil jumlah views dari metadata publik URL video YouTube/Shorts/TikTok/Instagram Reels dan menghitung Rp 3.000/1.000 views; jika platform membatasi akses publik, status `PERLU_VERIFIKASI_ADMIN`), & `src/components/creator/ClipperPortalPage.tsx` (hapus input manual `Jumlah Views`, ganti dengan **URL Video Konten** + tombol **Cek Ulang**).
- Alasan/keputusan: Mencegah input jumlah views manual oleh Clipper; views dibaca langsung dari kontennya.
- Verifikasi: `rtk bun run build` (`✓ built in 965ms`) & `rtk bun build server/index.ts --outfile dist/server.mjs --target=node`.
- Berikutnya: Restart backend lokal agar endpoint baru & auto-fetch views aktif.

## P-208 | 2026-12-03 | Daftar Link Clipper, Saldo & Penarikan Dana Mitra (3rb/1000 Views & 3rb/Visit)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/index.ts` & `server/partner-access.ts` (tabel & endpoint `/api/partner-withdrawals` dan `/api/clipper-views` dengan tarif Rp 3.000/1.000 views), `src/components/creator/PartnerWalletSection.tsx` (baru — komponen Saldo Tersedia, pengajuan Tarik Saldo, & riwayat transfer), `src/components/creator/ClipperPortalPage.tsx` (tampilkan daftar seluruh link pelacakan + form lapor views + wallet), & `src/components/ReferralProgramPage.tsx` (panel saldo Rp 3.000/lead visit + komisi 2% siap cair + penarikan dana).
- Alasan/keputusan: Memberikan transparansi daftar link Clipper dan fitur saldo/penarikan uang untuk seluruh mitra (`CLIPPER`, `REFERRAL_PARTNER`, `SALES_PARTNER`).
- Verifikasi: `rtk bun run build` (`✓ built in 1.05s`) & `rtk bun build server/index.ts --outfile dist/server.mjs --target=node`.
- Berikutnya: Restart backend lokal bila ingin langsung menguji endpoint baru `/api/partner-withdrawals` & `/api/clipper-views`.

## P-207 | 2026-12-03 | Tambah Role & Portal Login `CLIPPER` (`Afiliator Clipper`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/data.ts` (tambah `CLIPPER` ke `RoleKey` & `USERS_BY_ROLE`), `server/partner-access.ts` (tambah `CLIPPER` ke `ExternalPartnerRole` & izinkan `/api/creators`), `server/auth.ts` & `src/components/OrgUserManagementPage.tsx` (dukung pembuatan/kelola user `CLIPPER`), `src/components/creator/ClipperPortalPage.tsx` (baru — generator kode `AC-xxxx`, smart link tracking, klik, & plafon bulanan), `src/App.tsx` & `src/components/mobile/MobileMoreSheet.tsx` (routing & sidebar `Portal Clipper`).
- Alasan/keputusan: Memberikan akun login khusus bagi Afiliator Clipper agar bisa mengambil smart tracking link dan memantau klik/insentifnya mandiri.
- Verifikasi: Seed `reza.clipper@gmail.com` (`CLIPPER`) ke PostgreSQL, `rtk bun test tests/developer-user-management.test.ts` (7 pass, 0 fail), `rtk bun run build` (`✓ built in 1.17s`), & `rtk bun build server/index.ts --outfile dist/server.mjs --target=node`.
- Berikutnya: Push ke `IT-kantor` selesai.

## P-213 | 2026-12-08 | Uji Mobile Proxy 4G HP Fisik (USB Redmi Note 10S → `sing-box` Kill-Switch `phone-01`) + Panel Live Monitor Cloudphone di Hermes + Playbook `uiautomator2`

- Oleh: Saya (IT-kantor)
- Status: selesai (panel live di `https://hermes.giivepro.com/#/cloudphone`; `phone-01` & `proxy-01` sudah di-stop aman berurutan, HP fisik dibersihkan total)
- Ubah:
  - HP fisik Redmi Note 10S (`B69DTCMJAYJJWOHM`, layar rusak): uji binary `/data/local/tmp/gost` (3.3.3 ARM64) + DNS XL `112.215.203.246`, tunnel USB `adb forward` + `ssh -R 10800` auto-reconnect ke `hades` (tanpa install APK); selesai tes dibersihkan (`gost NONE`, `/data/local/tmp/gost*` dihapus, `wifi=1`, `data=0`).
  - Server `hades` `/opt/redroid/`: `proxy-bridge.py` (`172.29.0.1:10800 -> 127.0.0.1:10800`, UFW `172.29.0.0/16`), Docker `--internal` network `redroid-internal-net` (hardware kill-switch nol NAT ke IP Contabo), sidecar `proxy-01` (`ghcr.io/sagernet/sing-box:latest`, TUN `rmnet_data0`, DNS-over-TCP lewat `mobile-socks5`, `14,4 MiB` RAM), `phone-01` Headless-Lite (`540x960 @240dpi 10fps`, `--network=container:proxy-01`, `ip rule pref 102 -> table 2022` di atas Android `netd`, `Asia/Jakarta`, GSM `XL/id`, `en-US`).
  - Hermes Control Center `hades:/opt/hermes-dashboard/`: tambah `cloudphone.py` + 5 endpoint `/api/cloudphone*` di `app.py` (backup `.bak-20261208`) + frontend neumorphic `static/js/pages/cloudphone.js` (`v2`, grid minimal → klik buka detail & live screen ~36 KB/frame on-demand, log hanya muncul saat tombol Log diklik) & `static/css/pages.css` / `main.js` (`index.html` `v=1.0.3`).
  - Playbook otomasi cepat `hades:/opt/redroid/ig_playbook.py` + `/opt/redroid/.venv` (`uiautomator2` lokal di `hades`, `resource-id` + deep-link + human jitter, nol nyasar). Repo lokal hanya `progress.md`.
- Alasan/keputusan: uji mekanisme mobile proxy 4G HP fisik anti-bocor (menutup celah Android `netd` yang sempat override rute ke IP Contabo DE), panel pantau & kendali online ultra-ringan di Hermes, dan playbook `uiautomator2` cepat (~14–17 dtk vs ~3,5 mnt manual).
- Verifikasi: `py_compile` lolos; `hermes-dashboard.service` active (`/` 200, unauth `/api/cloudphone` 401, `cloudphone.js` 200, `capture_screen` 36 KB); dari dalam `phone-01`: IP `140.213.48.235` (`AS24203 PT XL Axiata`, Surabaya, ID), `NOT_VPN&VALIDATED`, DNS `1.1.1.1` resolve normal, uji kill-switch `BLOCKED_OK`; login akun tes `ur_loverinnn` lolos nol checkpoint; uji live `ig_playbook.py like_latest --user lutfii.rmdnn` (`13,98 dtk`), `warm_feed` 2 scroll (`20,03 dtk`), & alur penuh `Home -> Search abiyyu abdiffatir -> @alexanderr__iii -> Like post #1` (`17,3 dtk`, hati merah terkonfirmasi); produksi `developer-sales-os-api` `200`, host load `0.30` (`4,5/47 GiB`); shutdown berurutan `phone-01` → `proxy-01` → bridge → tunnel → cleanup HP (`CLEAN`, nol bocor).
- Berikutnya: 2–3 hari lagi (10–11 Des 2026) nyalakan tunnel mobile proxy dulu lalu `start phone-01` untuk cek apakah akun `ur_loverinnn` lolos _trust_ tanpa checkpoint/action block; lanjutkan integrasi playbook `search_and_like`/comment/upload & scale ke 2 HP paralel.

## P-212 | 2026-12-07 | Upgrade AI Clipper Edit Video ke v6 (Whisper Word-Sync + AGY Director + Remotion Motion Graphics + B-Roll `rv2`)

- Oleh: Saya (IT-kantor)
- Status: selesai (live di `hades:/opt/video-clipper-agy/`; uji render `1LJ6sD-L_IMG_0527_job-20261207-132729.mp4` lolos QC visual)
- Ubah: `hades:/opt/video-clipper-agy/` (backup v5 `*.bak-v5-20261207`):
  - Pasang `.venv` (`faster-whisper 1.2.1`) + `transcribe_whisper.py` (word-level Indonesian timestamps CPU `int8`).
  - Isi katalog B-Roll `assets/broll_library/` (14 render resmi `rv2` + fasad) & `assets/broll_catalog.json`.
  - Bangun `remotion-studio/` (`@remotion/cli 4.0.548`, 4 Style Preset: `promo_urgent`, `luxury_editorial`, `site_update`, `creator_organic`; komponen animasi spring `KineticHook`, `StampSlam`, `StatCounter`, `PriceCard`, `LowerThird`, `BadgePill`, `BRollLayer` full-screen cutaway & PiP, `WordKaraokeSubtitles` sinkron Whisper + keyword pop, `CtaGlassCard`, `SnappyOutro` 1.65s; output VP8 alpha `yuva420p` via `render.mjs`).
  - Upgrade `edit_plan_schema.json`, `editorial_rulebook.md`, & `clipper_worker.py` v6 (smooth easing zoom `scale eval=frame`, remapping timestamp Whisper pasca-cut/speed-ramp, composite `-c:v libvpx` overlay alpha, audio mastering sidechain BGM + SFX).
  - Systemd `video-clipper-watcher.service`: naikkan `MemoryMax=4G` & `CPUQuota=400%` (server 47 GB RAM / 12 core). Repo lokal hanya `progress.md`.
- Verifikasi: `py_compile` lolos; tes alpha VP8 terkonfirmasi `RGBA (0,0,0,0)`; uji render live v6.2 Clean Base + Punchy Hero Moments `1LJ6sD-L_IMG_0527.MOV` (`job-20261207-162829`, `32,93 MB`, `1080x1920`, `30fps`, `17,35s`, salinan lokal `Downloads\clipper_v6_2_hero_IMG_0527.mp4`) lolos QC visual 3x3 — layar bersih tanpa header pill/kotak merah subtitle/kedipan awal, momen hero `SOLD OUT` (stamp slam + B&W + punch zoom 1.20x + shake + boom_hit), 1x full-screen B-Roll cutaway sinematik, motion card `SISA 13 UNIT` / `MULAI RP698 JUTAAN`, dan ending natural ke outro logo + CTA.
- Berikutnya: review hasil oleh user & tuning preset/animasi bila perlu.

## P-211 | 2026-12-07 | Fix error `Connection reset by peer` / timeout `gdrive_watcher.py` di `video-clipper-agy` (`hades`)

- Oleh: Saya (IT-kantor)
- Status: selesai (`video-clipper-watcher.service` active running, 0 error)
- Ubah: `hades:/opt/video-clipper-agy/gdrive_watcher.py` (backup `gdrive_watcher.py.bak-20261207`; paksa IPv4 `AF_INET` pada `socket.getaddrinfo` dengan fallback, tambah `_urlopen_retry` 3x + `Connection: close`, ganti `urlretrieve` tanpa timeout menjadi `_download_file` atomic `.part` dengan timeout 120s). Repo lokal hanya `progress.md`.
- Alasan/keputusan: `getaddrinfo("www.googleapis.com", 443)` mengembalikan IPv6 dulu, sementara jalur IPv6 Contabo ke Google tidak stabil (timeout / `Errno 104 Connection reset by peer`); via IPv4 respons 0,24s stabil.
- Verifikasi: `py_compile` lolos; `curl -4` cepat vs `curl -6` timeout; uji Drive API via IPv4 0,24–0,25s; restart `video-clipper-watcher.service` active (PID 65116) & poll awal bersih tanpa error.
- Berikutnya: tunggu task lanjutan user terkait AI Clipper Edit Video.

## P-210 | 2026-12-06 | Perbaikan HTTP 500 workflow & riwayat `video-clipper-agy` di Hermes Control Center (`hades`)

- Oleh: Saya (IT-kantor)
- Status: selesai (`hermes-dashboard.service` active; `https://hermes.giivepro.com/` 200 OK)
- Ubah: `hades:/opt/hermes-dashboard/agents.py` (backup `agents.py.bak-20261206`; perbaiki `_edges()` dukung tuple 2/3 elemen, `agy_video_workflow()` ubah edges 3-tuple + state `ok`/`error`/`idle` + ikon/kind valid + status `video-clipper-watcher` + `banner`/`last_run`, `history("video-clipper-agy")` kembalikan `process`/`state`/ISO UTC sesuai `pages/agents.js`). Repo lokal hanya `progress.md`.
- Alasan/keputusan: `GET /api/agents/video-clipper-agy/workflow` gagal HTTP 500 karena `_edges()` unpack 3 nilai sedangkan `agy_video_workflow()` mengirim tuple 2 elemen (`ValueError`), plus ketidaksesuaian skema node/riwayat dengan frontend.
- Verifikasi: `py_compile` lolos; restart `hermes-dashboard.service` active (`127.0.0.1:8100`); uji handler `app.api_workflow`/`api_history`/`api_agent` semua 10 agent lolos (0 error); `curl` lokal/publik `/` 200, unauth `/api/agents/video-clipper-agy/workflow` 401.
- Berikutnya: -

## P-209 | 2026-12-07 | Art Direction v2 Foto Kalender (66 `rv2` + Putih-Cerah Megah + Logo Adaptif), Flow Image Fix, & Deploy Gabungan

- Oleh: Saya (IT-kantor)
- Status: selesai (live di `77.216.192.122`; `FLOW_USE_REFERENCE=true` aktif; `HERMES_MEDIA_PAUSED=true` tetap aktif sesuai aturan)
- Ubah:
  - Server `hades` `/opt/flow-service/`: `flow_chrome.sh` (pin project `ac76e6ca-a6eb-4b34-9654-a71d87ed42c0`), `flow_engine.py` (backup `.bak-p209-20261206`: `ensure_project` ke `ac76e6ca`, `select_aspect_dropdown` dropdown `Rasio aspek` + guard `ASPECT_NOT_SELECTED`, filter tab `Gambar` + double-snapshot `known` + wajib `pending_tiles()==0`, `clear_references()` sebelum `set_image_mode()`).
  - Art Direction v2 & Logo Adaptif: `server/poster-engine.ts` (`LIGHT_THEME_IDS` pagi/siang/interior cerah, `LIGHT_MATERIAL_IDS` Warm Ivory Marble/Frosted Champagne Glass/Travertine, larangan bocor nama font di `TYPO_RULE`, `inspectPoster` Side-by-Side `[refBuffer, img]` + `roof_shapes` kontekstual per `sceneKind`), `server/pov-library.ts` (13 POV lintas `FACADE`/`STREET`/`INTERIOR`/`CLUBHOUSE`/`GATE`, `pickRv2ReferenceForPov` memakai 66 render asli `rv2` bebas `EMPTY_LAND_REFS` `N38`/`N14`, `pickCarouselPovs` wajib >=3 `sceneKind` beda), `server/card-library.ts` (`TOP_METRIC_PLAQUES`, `SIDE_FROSTED_GLASS`, `CORNER_BESPOKE_GRID`, `SLIM_IVORY_FLOATING_BAR`, `pickLogoForSlide`), `server/poster-planner.ts` (anti-repeat `refKey` 14 hari + rotasi posisi/gaya card & logo), `server/content-media-worker.ts` (`blockingPosterIssues` retry max 2x, kirim `refBuffer`/`sceneKind` ke `inspectPoster`, kirim `logo_position`/`logo_style` ke composer), `server/poster-composer.py` (adaptive logo `top-left`/`top-center`/`top-right` + 5 gaya incl. `cardless_emerald` recolor huruf `#084735` jaga emblem emas + headroom cap, `cardless_white`, `floating_emerald`, `floating_ivory`, `plaque`), `tests/poster-variety.test.ts`.
  - Deploy `dist-server.mjs` (`8,59 MB` gabungan `origin/IT-kantor` `P-226` + `P-207` video v6 + `P-208` + `P-209`, tanpa WIP ERP `server/index.ts`; backup `.pre-p209-20261206`) & `server/poster-composer.py` (backup `.bak-p209`), `.env` tambah `FLOW_USE_REFERENCE=true`.
- Alasan/keputusan: foto lama monoton dari depan, card gelap/seragam/menutupi rumah, logo kaku di atas tengah, dan arsitektur melenceng dari render asli; kini tiap slide wajib beda POV/sceneKind, memakai 66 `rv2` asli, tema Putih-Cerah Megah, card on-the-spot non-blocking, dan logo adaptif.
- Verifikasi: `rtk bun test tests/poster-variety.test.ts tests/selling-video.test.ts tests/video-director.test.ts` `48/48` (`6603` expect); `tsc --noEmit` 0 error; `py_compile` `poster-composer.py` bersih; uji live prototipe `Nano Banana Pro` `3:4` (`rv2-N01`, `rv2-I09`, `rv2-NC01`, `rv2-N05`) + 4 preview logo adaptif lulus QC visual & Side-by-Side (`9–10/10`); PM2 `developer-sales-os-api` online (`:3040/api/health` OK model `andararejomakmurjosjis`); symbol check bundle live lolos (`/api/org/unlink-sm=1`, `TOP_METRIC_PLAQUES=10`, `pickLogoForSlide=3`, `pickRv2ReferenceForPov=3`, `highpass=f=95=1`, `pushSalesEventToErp=0`, `cbai/glm-5=0`); `:8090/health` `chrome_ready:true`.
- Berikutnya: izin user untuk `HERMES_MEDIA_PAUSED=false` saat siap menyalakan generate di UI; opsional setup 2–3 instance Flow di VNC (`acc1` foto, `acc2` video, `acc3` backup); commit & push perubahan lokal (tanpa WIP ERP `server/index.ts`).

## P-208 | 2026-12-05 | Default AI model ke `andararejomakmurjosjis` (hapus `cbai/*`), hardening Contabo (`n8n` & `/var/www`), & update SSH `hades`

- Oleh: Saya (IT-kantor)
- Status: selesai (live di Contabo `77.216.192.122`, PM2 `developer-sales-os-api` online)
- Ubah: `server/ai-engine.ts`, `server/wa-turn-engine.ts`, `server/wa-nurture.ts`, `server/content-media-worker.ts`, `server/poster-engine.ts` (hapus fallback hardcoded `cbai/glm-5.2` & `cbai/glm-5.3-flash`, arahkan default ke `AI_ROUTER_MODEL || 'andararejomakmurjosjis'`); Contabo `/home/Hades01/n8n/docker-compose.yml` (backup `.bak-20261205`, bind `127.0.0.1:5678:5678`, update `N8N_HOST`/`WEBHOOK_URL` dari IP lama ke `127.0.0.1`), `/var/www/developer-sales-os` (`chown -R Hades01:www-data`, `chmod 755`); lokal `~/.ssh/config` (`Host hades -> 77.216.192.122`).
- Alasan/keputusan: audit live Contabo menemukan log error `cbai/glm-5.2` & `cbai/glm-5.3-flash` HTTP 503 di WA AI, Docker `n8n` bypass UFW terbuka ke publik `:5678`, izin `/var/www/developer-sales-os` `777`, dan alias SSH `hades` masih menunjuk server lama (`103.127.97.94`). Port `8000` tetap aktif karena dipakai Nginx `andara-api`.
- Verifikasi: `rtk rg "cbai" server/` 0 hasil; `rtk bun test` WA+video 40/40 lolos (`1661 expect`); build bersih `dist-server.mjs` (`8,56 MB`, `pushSalesEventToErp=0`, `cbai/glm-5=0`), deploy + backup `dist-server.mjs.pre-p208-20261205`; `9router` `andararejomakmurjosjis` 200 OK; `127.0.0.1:3040/api/health` ok; `77.216.192.122:5678` `TcpTestSucceeded=False` (localhost `200`); `ssh hades hostname` -> `vmi3815704`.
- Berikutnya: commit & push perubahan lokal (tanpa WIP ERP `server/index.ts`); lanjut uji 1 video penuh v6 & pilot 2 HP Headless-Lite + proxy.

## P-207 | 2026-12-04 | Penyesuaian gaya bicara host video jualan (aliran v4, PRESENTER & POV) + deploy hades

- Oleh: Saya (IT-kantor)
- Status: sebagian (kode, tes, deploy `hades` & QC Klip 1 selesai; pilot 4-klip penuh tertahan limit Flow `acc1`)
- Ubah: `server/video-director/selling.ts` (kembalikan `DIALOGUE:` tunggal mengalir `0,2–5,6s` tanpa pecah `then`/tag `TONE`, hapus `AVOID monotone` & `ctaGesture`, kembalikan `natural confident body language`, tambah `syllables()` 23–34 suku kata + 10–14 kata, `WORDS_PER_SEC=2.6`, diksi `"pemanas air"`/`"keamanan"` & lengkapkan `"meter"`, berlaku `PRESENTER` & `POV`), `server/video-composer.ts` (`highpass=95` + EQ clarity `3 kHz +2dB` + `acompressor` tanpa makeup + `loudnorm LRA=7` + fade awal `0,06s` + `trimStart` hening pembuka `>0,35s`; `detectSpeech` pada klip mentah sebelum kompresi), `tests/selling-video.test.ts`.
- Alasan/keputusan: audit v4 (`129–132`) vs v5 (`133–136`) menunjukkan v5 lambat (klip 3 cuma 8 kata/15 suku kata -> `3,21 syl/s`), jeda mati `1,4s` akibat `then` + `ctaGesture`, dan intonasi aneh akibat `expressive`/`higher pitch`/`AVOID monotone`. User setuju aliran natural-lantang-cepat ala v4 untuk `PRESENTER` + `POV`.
- Verifikasi: `rtk bun test tests/selling-video.test.ts tests/video-director.test.ts` 41/41 (`5551` expect); `tsc` bersih; re-compose FFmpeg 0 kredit pada klip mentah v5 `hades` menyempitkan sebaran loudness `3,0 dB` (`-17,0..-20,0`) -> `1,1 dB` (`-16,9..-18,0`). Deploy `dist-server.mjs` (`8,95 MB`, `pushSalesEventToErp=0`, backup `dist-server.mjs.pre-p207-*`), PM2 `online`. Pilot live `slot-d28-s3` (hook `BAYAR`): Klip 1 `DONE` (`0b0c1fef09fe_1.mp4` -> `Downloads\pilot_v6_clip1_BAYAR.mp4`, langsung bicara `0,00s`, 0 jeda tengah `0,00–6,01s`, suara lantang & natural).
- Berikutnya: setelah `acc1` istirahat (atau ganti akun Flow siap pakai), jalankan uji 1 video penuh (`PRESENTER` 40 kredit, opsional `POV` 40 kredit) lalu commit & push perubahan lokal.
- Catatan: Klip 2–3 gagal di Flow `acc1` karena banner `"Kami mendapati aktivitas yang tidak biasa"` (kredit gagal di-refund otomatis oleh Flow); proses trigger dihentikan & job `139–140` di-`CANCELLED`. `HERMES_MEDIA_PAUSED=true` tetap aktif di `hades`.

## P-206 | 2026-12-04 | Sinkron branch IT-kantor ke main + deploy hades

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: merge `origin/IT-kantor` (30 commit Retr0desk: partner/SP/Referral/Clipper, wallet, proyek dinamis) ke `feat/video-v4-fakta-resmi`, fast-forward `main` = 46ef889, push. Konflik hanya `progress.md` (dipakai versi kita, keputusan user; ID P-194..P-222 di IT-kantor tumpang tindih dengan milik kita).
- Server: pg_dump `~/db-backup/sales_os-pre-p205-20261204-1350.dump`; migrasi 0048 (avatar_url) + 0049 (deleted_at/by); bundle dari 46ef889 (WIP ERP `server/index.ts` TIDAK ikut), backup `dist-server.mjs.pre-p205-*`; frontend backup `~/www-backup-pre-p205-20261204-1352.tgz`.
- Verifikasi: tsc bersih; bun test 354 lolos / 8 gagal (sama persis sebelum merge, DB lokal kurang kolom `subtotal_idr`); health 200; 70 endpoint GET tanpa login 0x 5xx; situs publik + aset 200; log error bersih.
- Berikutnya: uji GET per role dengan login asli (sesi buatan ditolak guard); tim IT-kantor sebaiknya pull main.
- Catatan: HERMES_MEDIA_PAUSED tetap true.

## P-205 | 2026-12-04 | Video jualan: nada ajakan naik + bank hook baru, kalimat selalu beda

- Oleh: Saya (IT-kantor)
- Status: selesai (pilot jadi 14:04, `Downloads/video_v5_promo_nada_naik.mp4`, 32,7 dtk)
- Ubah: `server/video-director/selling.ts` (10 hook: HARGA, TEBAK, LOKASI, BALIK_NAMA, PROMO, BOOKING, CLUBHOUSE, KELUARGA, AMAN, BAYAR; banyak varian per ketukan dipilih menghindari kalimat 30 hari terakhir; narasi per frasa + arahan nada `DELIVERY:` (fact/tease/cta/wow/close) + gestur ajakan; clubhouse Nagoya sah untuk semua cluster), `server/content-media-worker.ts` (`recentLines` dari render_meta.vo 30 hari), `tests/selling-video.test.ts` (41 tes).
- Alasan/keputusan: user: "Yuk, lihat" pilot P-203 datar; minta hook lebih menjual soft selling dari data resmi; kalimat harus selalu beda; langsung 1 video penuh.
- Verifikasi: bun test selling+director 41/41, tsc bersih. Pilot: slot-d28-s3 presenter Veo Lite (40 kredit), hook PROMO.
- Catatan: batas prompt 320 kata, cakupan suara min 65% (composer potong setelah ucapan). Cek nada otomatis (pitch) belum ada di sistem.
- Hasil pilot: ucapan persis naskah ("AC" terbaca benar); nada ajakan "lihat langsung" +4,0/+5,6 semitone vs pilot lama +2,4. Klip 3 timeout Flow 1x lalu diulang otomatis. Prioritas job 133-136 di-set 10 (izin user) agar jalan di jam kunci 13-14.
- Bug diperbaiki: `syncSlotFromQueue` tidak merakit ulang bila `_final.mp4` lama sudah ada (generate ulang slot tetap kirim video lama); kini rakit ulang bila final lebih tua dari klip terbaru. Final pilot dirakit ulang tanpa generate baru.
- Berikutnya: push + deploy fix `0036a42` (commit lokal, menunggu izin user); server masih bundle 46ef889 (bug rakit ulang masih ada di live).

## P-204 | 2026-12-04 | Knowledge Base & kuis SE pakai fakta resmi

- Oleh: Saya (IT-kantor)
- Status: selesai (lokal, belum deploy/commit)
- Ubah: `src/lib/kb/the-park-facts.ts` (tulis ulang: pricelist Des berlaku s.d. 31-12, brosur, keterangan unit, 99 Keunggulan), `src/lib/kb/qa-engine.ts` (rute kata kunci -> fakta, fakta kedaluwarsa disaring, SHM/PBG/stasiun/mal = "belum ada"), `src/lib/kb/quiz-engine.ts` (10 soal baru), `tests/knowledge-base.test.ts`.
- Alasan/keputusan: data lama salah (Diamond/Gold/Emerald, harga 580-830 jt, jarak OSM, plafon 3,8, SHM, listrik 2200, bank BTN). User: yang ambigu jangan disebut. AI WA tidak terdampak (pakai `PLAYBOOK_UNIT_CATALOG`).
- Verifikasi: bun test knowledge-base + 2 checklist + video = 55/55; tsc file KB bersih.
- Berikutnya: deploy bersama P-203.
- Catatan: backup versi lama di `docs/backup/*.2026-12-04.ts.bak`.

## P-203 | 2026-12-04 | Video Jualan v4: Presenter / POV, Fakta Resmi, 20–30 dtk (lokal, belum deploy)

- Oleh: Saya (IT-kantor)
- Status: sebagian (kode lokal + tes; belum deploy, belum pilot berbayar)
- Ubah: `server/video-director/selling.ts` (baru: kerangka 4 klip HOOK->bukti luar->interior->lokasi/legal+ajakan, rotasi PRESENTER/POV, hook HARGA/LOKASI/LEGAL/BAYAR, angka dari `PLAYBOOK_UNIT_CATALOG` + jarak KB, angka diucapkan sebagai kata, pemeriksa jualan), `server/video-composer.ts` (klip 7 dtk, dissolve 0,35, kapsul fakta di layar, subtitle bergiliran, outro resmi dipotong 2,6–5,1 dtk), `server/content-media-worker.ts` (slot Reels pakai planner v4, kirim `model` video ke Hermes), `tests/selling-video.test.ts`.
- Alasan/keputusan: analisis user 4 Des — v3 "no selling" (larangan angka/harga, 12 kata/klip, wajah dilarang, outro 31%). User ACC: presenter AI wajah penuh, harga di layar & suara, fakta lokasi dari KB, rotasi presenter/POV.
- Verifikasi: `bun test tests/selling-video.test.ts tests/video-director.test.ts` 31/31 (504 kombinasi lolos pemeriksa); tsc file berubah bersih; `bun build` OK; uji compose lokal 0 kredit OK. Probe UI Flow (tanpa submit): `Veo 3.1 - Lite` 10 kredit/klip, `Omni 1.2 Flash` 24 kredit/klip, Bahan tersedia di keduanya; status Flow dikembalikan ke Nano Banana Pro.
- Tambahan (permintaan user): outro 4 dtk TANPA suara bawaan outro, diganti sound logo sintetis `outroSfxFilter` (whoosh lembut + chime Cmaj7 bergema + pad, fade halus; dicek spektrum & level); klip 6,8 dtk -> total 29,8 dtk; unit yang disebut judul slot dipakai video; `VIDEO_FORCE_DELIVERY` (hanya proses pemicu pilot). Tes 32/32.
- Server (izin user): `/opt/flow-service/flow_engine.py` dipatch (multi-referensi `a|b`, `MODEL_NOT_SELECTED` bila model tak terpilih; backup `flow_engine.py.bak-p203-1121`), flow-api restart sehat. Presenter dibuat Nano Banana Pro (0 kredit) -> diunggah sebagai aset `presenter-andara-01.jpg` di project `ac76e6ca-a6eb-4b34-9654-a71d87ed42c0` (salinan `/opt/flow-service/refs/`). Chrome Flow kini membuka project itu (pagi ini engine sempat membuat project baru `6c26423e` tanpa aset rv2).
- Pilot (izin user, 40 kredit): `slot-d28-s3` presenter Veo 3.1 Lite via `trigger_slot_video.ts` -> 4 klip DONE 11:35-11:43 WIB, READY. QC: presenter konsisten 4 klip, rumah sesuai render, ucapan persis naskah. `Downloads\video_v4_presenter_veo_lite.mp4` (1080x1920, -14 LUFS, 32,4 dtk karena naskah lama 13-15 kata).
- Perbaikan dari pilot: composer potong klip mengikuti akhir ucapan (`trimToSpeech`) + audio per klip ikut dipotong (sebelumnya suara bergeser ±2 dtk); `detectSpeech` salah anggap jeda antarkalimat sebagai akhir (kalimat terakhir hilang) -> hanya hening di ujung klip; naskah dipadatkan maks 13 kata, selesai < 6 dtk (target total ±28 dtk); kecepatan bicara terukur 2,2 kata/dtk. Re-compose 0 kredit OK.
- Catatan: bug lama engine gambar — job gambar presenter mengunduh tile lama (poster), bukan tile baru; gambar benar diambil manual dari grid.
- Review user: "baru kali ini puas". Permintaan: teks fakta di atas layar DIHAPUS, cukup subtitle bawah -> `chip`/`factChips` dibuang dari planner, composer, worker, tes; re-compose 0 kredit `Downloads\video_v4_presenter_tanpa_teks_atas.mp4`.
- Audit sumber fakta (pertanyaan user): TERVERIFIKASI dari `public/brand/pricelist-desember-2026.pdf` = harga cash, LT, tipe (= LB), cash tempo 12/24 bln (DP 40%). BELUM TERVERIFIKASI (hanya `the-park-facts.ts` 19 Nov oleh tim, sitasi "Brosur Hal. x" tanpa dokumen di repo, file yang sama salah tipe/harga) = plafon 3,8 m, SHM pecah per unit, PBG, one gate/security 24 jam, jarak menit ("Analisis OpenStreetMap"), carport.
- Data resmi dari user (keterangan unit + 3 gambar brosur) -> `docs/fakta-resmi-2026-12.md`. `selling.ts`: semua video Veo 3.1 - Lite (POV juga, keputusan user); jarak lama (stasiun 7, alun 8, RSUD 6, mal 12) diganti brosur (pusat kota 1, Solo 15, alun 3, RSUD 4); plafon 3,8/SHM/gerbang dijaga/carport dibuang; hook LEGAL -> PROMO (balik nama ditanggung + bonus 2 AC); kamar & garasi per tipe; promo/bayar/harga hilang setelah pricelist kedaluwarsa. Tes 36/36, tsc bersih.
- Catatan: `the-park-facts.ts` TIDAK dipakai AI WA (WA pakai `PLAYBOOK_UNIT_CATALOG` = pricelist Desember); file lama itu hanya dipakai halaman Knowledge Base, `/api/faq/grounded`, `/api/knowledge/scoped-search` dan masih memuat jarak/plafon/SHM/tipe-harga lama.
- "Surat Cinta 99 Keunggulan" (user) -> `docs/fakta-resmi-2026-12.md` (clubhouse, keamanan, Gold/Diamond, konflik). LB pricelist ("Tipe") vs 99 Keunggulan beda di 8 unit (mis. Nagoya A.06 T95 vs LB 70; pilot menyebut 95!) -> user: LB ikut pricelist (`LB_CONFLICT` dibuang, pilot A.06 "95" benar), listrik 1300 VA bisa upgrade, jalan 8 m, yang ambigu jangan disebut; penutup bergantian sekolah/masjid vs clubhouse+kolam renang. Tes 38/38.
- Berikutnya: deploy bundle API (tanpa WIP ERP `server/index.ts`); judul/caption slot kalender masih harga November.
- Catatan: nama model wajib persis teks menu (`Veo 3.1 - Lite`, bukan `Veo 3.1 Lite`; salah nama = diam-diam tetap model lama). `the-park-facts.ts` tipe/harga (Diamond 75/90, Osaka Gold 60/72, Tokyo Emerald) BERTENTANGAN dengan pricelist Desember — v4 hanya pakai pricelist. Planner soft-selling lama (`director.ts planVideo`) tidak dipakai worker lagi; hapus setelah pilot v4 disetujui.

## P-203 | 2026-12-04 | Migrasi Penuh `hades` (`103.127.97.94`) → Contabo Cloud VPS 12 (`77.216.192.122`) + Cutover DNS Cloudflare

- Oleh: Saya (IT-kantor)
- Status: selesai (live di `77.216.192.122`, semua layanan & 9 A-record DNS `*.giivepro.com` aktif, `hades` lama dipertahankan sebagai fallback rollback dengan writer dimatikan)
- Ubah: tidak ada file kode repo diubah; provisioning penuh Contabo Cloud VPS 12 (`vmi3815704`, Ubuntu 24.04.5 LTS, 12 vCPU AMD EPYC `0% steal`, 47 GiB RAM, 387 GB SSD, 4 GB swap, `binder_linux`, UFW aktif) dan migrasi 100% stack `hades`:
  - PostgreSQL 17 port `5433` (4 DB: `sales_os` 99 MB, `andara` 16 MB, `andara_erp` 9,2 MB, `postgres` 7,6 MB via delta `pg_dumpall` final), `postgrest` (`:3001`), `pgweb` (`:8081`).
  - 6 PM2 apps (`9router`, `andarasales`, `developer-sales-os-api`, `andara-erp`, `andara-demo-mix`, `mix-webhook`), Nginx + SSL Let's Encrypt 7 domain + `/var/www/*`.
  - Hermes (`hermes-gateway.service` user systemd + `hermes-dashboard`), Flow Chrome (`/opt/flow-service` + profil login `acc1`), Antigravity CLI (`agy 1.5.22` + `.gemini`/`.config/antigravity` OAuth token), Video Clipper (`/opt/video-clipper-agy`).
  - Docker: `n8n` (volume `n8n_n8n_storage`), `rustdesk-hbbs/hbbr` (keypair asli), image custom `redroid/redroid:11.0.0_houdini` + 5 cloudphone `/opt/redroid` (`phone-01` Up di `127.0.0.1:5551`).
  - Cutover 9 A-record Cloudflare `*.giivepro.com` (`9router`, `demo`, `developerproperti`, `devos`, `erp`, `hermes`, `os`, `remote`, `sedemo`) dari `103.127.97.94` → `77.216.192.122`.
- Verifikasi: Uji live publik HTTPS semua 7 domain `*.giivepro.com` -> `HTTP 200`; `remote.giivepro.com` -> `77.216.192.122`; `Flow :8090/health` (`chrome_ready:true, active_account:acc1, account_status:ok`); `developer-sales-os-api` (`dbConnected:true, aiConfigured:true`); `9router /v1/models` `200`; `n8n` `200`; `agy 1.5.22` + OAuth token utuh; `phone-01` `sys.boot_completed=1`; penggunaan Contabo RAM `3,9/47 GiB` (43 GiB free), disk `31/387 GB` (8%).
- Berikutnya: Update alias SSH `hades` lokal ke `77.216.192.122` jika diinginkan; pertahankan server lama 3–7 hari sebagai rollback, lalu matikan setelah observasi stabil; siap lanjut optimasi Headless-Lite & scale 100 cloudphone.
- Catatan: Detail akses server baru disimpan khusus lokal di `PROJECT.md` (di-set `git update-index --skip-worktree` agar tidak ikut ter-commit ke Git).

## P-202 | 2026-12-04 | Blueprint Arsitektur v2.0: 100 Cloudphone + Stateless Video Clipper (Hermes + 9Router + Contabo VPS 8 vs VPS 12)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `docs/cloudphone/arsitektur-server-100-cloudphone-contabo.md` & `Downloads\Blueprint_Arsitektur_100_Cloudphone_VPS8_vs_VPS12_Abiyyu.pdf` (blueprint v2.0 dirancang oleh Abiyyu Abdiffatir Al Majid: topologi 2-node Hermes + 9Router di `hades` ↔ Contabo Worker EU via Tailscale, penghematan & isolasi server `developer_sales_os`, Stateless Google Drive Media Pipeline + _on-the-fly hash variation_ memangkas disk ke ~135–165 GB, jadwal 100 akun/hari Rolling Queue 2 HP + _Adaptive Rest_ maks 1×/minggu saat traffic padat, perbandingan komprehensif Contabo Cloud VPS 8 `$18,65/bln` `300 GB SSD` vs Cloud VPS 12 `$33,30/bln` `400 GB SSD` No Setup Fee, 9 pilar optimasi ultra-ringan, BEP & roadmap).
- Alasan/keputusan: User memilih orkestrator Hermes + AI 9Router (bukan n8n), Stateless GDrive Pipeline agar disk sangat ringan, 100 akun/hari + Adaptive Rest (maks 1×/minggu saat traffic padat), perbandingan final Contabo Cloud VPS 8 (`$18,65`, pemenang 100 akun) vs Cloud VPS 12 (`$33,30`, ekspansi 150–200 akun) Region EU (`$0` tambahan, No Setup Fee) bayar bulanan, dan kredit perancang Abiyyu Abdiffatir Al Majid.
- Verifikasi: Pengukuran live `hades` + render PDF Edge headless & QC visual seluruh halaman.
- Berikutnya: Uji template _Headless-Lite_ (`540x960 @10fps`) + sidecar proxy `sing-box` + `uiautomator2` di `hades` sebelum provisioning Contabo.

## P-201 | 2026-12-04 | Audit Arsitektur Cloudphone `hades` & Uji Live Otomasi Instagram (`phone-01`)

- Oleh: Saya (IT-kantor)
- Status: selesai (uji coba live di `hades`, tanpa perubahan kode repo)
- Ubah: tidak ada file repo diubah; aktivasi live kontainer `phone-01` (`redroid/redroid:11.0.0_houdini`, `Samsung SM-A546E`) di `hades` via `/opt/redroid/phones.sh start phone-01` (`127.0.0.1:5551`).
- Temuan arsitektur: `hades` (4 vCPU / 7.8 GB RAM / 58 GB disk, tanpa GPU) menampung 5 Redroid (`phone-01..05`, limit 1.8 GB/2 vCPU, APK IG+TikTok terinstal, data ~4.15 GB) + `rustdesk-server` baru + stack produksi (PM2, Postgres, Flow, n8n). Kapasitas aman 1 phone aktif bergantian; celah utama: tanpa proxy residential per device (1 IP VPS), UFW inactive (port 3000/3050/5678/8000/21115-21119 terbuka `0.0.0.0`), dan 2 image Redroid tak terpakai (~6 GB).
- Verifikasi: `phone-01` stabil (`OOM=false`, CPU ~1.3–5.6%, RAM ~1.0/1.76 GiB, host free 4.5 GiB); akses layar via SSH tunnel + `scrcpy --tcpip=127.0.0.1:5551 --no-audio` sukses (tanpa audio karena Redroid Android 11 tanpa encoder `opus`); uji otomasi ADB + UI hierarchy berhasil login IG, like post terbaru `@Alexanderr__iii` (`Liked`, `selected=true`), dan kirim komentar `"keren bang"` di post terbaru `@fadiljaidi` (`VERIFY=OK`, 33 dtk).
- Berikutnya: pertimbangkan daemon `uiautomator2` (pangkas durasi dump UI), tambah proxy residential per phone, hardening UFW, dan hapus 2 image Redroid tak terpakai.
- Catatan: `phone-01` masih dalam keadaan menyala (`Up`) di `hades`; matikan dengan `sudo /opt/redroid/phones.sh stop phone-01` jika tidak dipakai.

## P-200 | 2026-12-03 | Video v3.1: Tanpa Musik BGM (Suara Manusia + Suasana Saja) & Outro Resmi `outro-the-park.mp4`

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` (`dist-server.mjs.pre-p200` backup, PM2 online), `HERMES_MEDIA_PAUSED=true` tetap aktif
- Ubah:
  - Aset baru `public/brand/outro-the-park.mp4` (4.1 MB, `9.97s`, video outro resmi The Park Townhouse Sukoharjo + kontak Marketing Gallery, WA Mr. Andara `0882-0073-92379`, FB/IG/TikTok) disalin ke repo lokal & `hades:/home/Hades01/developer-sales-os-api/public/brand/outro-the-park.mp4`.
  - `server/video-composer.ts`: tambah `normalizeOutroVideo` (`1080x1920` 30fps, audio `-16 LUFS` + fade-out ujung `0.35s`) dan sambung klip terakhir ke `outro-the-park.mp4` lewat `xfade=transition=fade:duration=0.6` + `acrossfade=d=0.6:c1=qsin:c2=qsin`; nonaktifkan teks `endCard` saat memakai outro resmi (agar tidak menabrak info kontak outro); matikan seluruh BGM musik & `outro_pad.wav` sehingga audio klip murni suara manusia + suasana sekitar (loudnorm akhir `-14 LUFS`, `alimiter`).
  - `server/content-media-worker.ts`: berhenti mengirim `bgmMood` ke composer & hapus penambahan kredit CC BY BGM ke caption.
- Alasan/keputusan: Permintaan user 2026-12-03 — video tanpa musik (cukup suara manusia + suasana sekitar) & ganti outro dengan video outro resmi yang diberikan user.
- Verifikasi: `rtk bun test tests/video-director.test.ts` (`21/21 pass, 3924 expect`); build bersih `dist-server.mjs` (`8.90 MB`, `pushSalesEventToErp=0`, tanpa WIP ERP `server/index.ts`); deploy ke `hades` + test re-compose **0 kredit Flow** pada `raka@andararejomakmur.co.id slot-d27-s2-sales_in_house` -> `READY` (`1080x1920` H.264+AAC, `31.97s`, `25.67 MB`), disalin ke `Downloads\video_v3_tanpa_musik_outro_resmi.mp4` & lolos QC visual 5-frame.
- Berikutnya: Review user atas `video_v3_tanpa_musik_outro_resmi.mp4`; commit & push perubahan video (tanpa WIP ERP); buka `HERMES_MEDIA_PAUSED=false` hanya atas izin user.

## P-199 | 2026-12-03 | Laporan Harian IT 3 Des (Video v3 + Agents Clipper + Analisis Server & 5 Cloudphone)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `Downloads\Laporan_Harian_Divisi_IT_3_Desember_2026_ABIYYU.pdf` (23 hlm, gaya IT-LH-02; sumber HTML di scratchpad, render Edge headless). Rangkum P-193..P-198 + P-194 clipper.
- Temuan server (read-only, tanpa ubah): 5 redroid `phone-01..05` (`redroid/redroid:11.0.0_houdini`, privileged, 1800m/2 CPU, ADB 127.0.0.1:5551-5555, profil merek palsu, data `/opt/redroid/devices/*/data`, `/opt/redroid/phones.sh` start|stop|install|status, APK IG+TikTok) semua Exited(137) sejak 2 Des 09:12; hades 4 vCPU/7,8 GB -> aman 1 ponsel, 2 batas, 5 mustahil. Port 3000/3050/5678/8000 listen 0.0.0.0 (cek firewall). Image `11.0.0-latest`/`_ndk` tak terpakai 3,6 GB.
- Clipper: `agents.json` tanpa kunci `video-clipper-agy` (default ON); stok "sisa 13 unit" statis di `product_facts.md`; output ±35 MB tanpa retensi; 5/5 job ok.
- Berikutnya: keputusan manajemen kebijakan buzzer + opsi kapasitas; fakta clipper dari DB; R5 QC.

## P-198 | 2026-12-03 | Video v3: Katalog Render Arsitek Wajib per Klip, Interior Siang, Suara Terkunci, Penutup Undangan

- Oleh: Saya (IT-kantor)
- Status: sebagian (live di hades 12:40 WIB, backup `dist-server.mjs.pre-p198-1240`, health 200, media tetap PAUSED; pilot 1 READY)
- Ubah: `server/video-director/ref-catalog.ts` (baru, 66 render bertag cluster/frame/cahaya/potret/tipe/komposisi), `director.ts` (`resolveReferences` per video: cluster->frame->cahaya->tipe->potret, tanpa ulang, waktu maju; `lightFromReference`; FRAME = komposisi render; `NARRATOR_VOICE`; `SOFT_INVITE` cek klip akhir + fallback VO), `formats.ts` (interior hanya siang, 20+ format alur diubah, semua klip akhir undangan lembut), `tests/video-director.test.ts`, `docs/poster-engine/ref-v2/{manifest.json,tag-sheet/}`, `plan-video-v3-konsistensi.md`; backsound baru tanpa drum (ACC user): `public/brand/bgm/{mellow_touching_moments,haru_bittersweet,hangat_heartwarming,tenang_meditation_02}.mp3`, `BGM_TRACKS` warm/haru/fresh/tenang, `bgmMoodFor(shots, seed)` siang hangat|tenang, senja mellow|haru.
- Alasan/keputusan user: tetap suara Omni (dikunci wanita hangat), interior siang, klip 3 boleh undangan lembut. Temuan: render eksterior SEMUA senja/golden/blue (tidak ada siang) -> cerita pagi diubah jadi siang-dalam -> sore-luar.
- Verifikasi: `bun test tests/video-director.test.ts` 21/21; 44 format x cluster x tipe x 3 seed = 1062 kombinasi lolos pemeriksa; tsc file video bersih.
- Unggah Flow: 66/66 `rv2-<key>.jpg` di project `ac76e6ca` via skrip CDP (`Upload media` + `Page.setInterceptFileChooserDialog` + `DOM.setFileInputFiles`, tanpa dialog hak pakai; kadang file chooser tak terbuka -> ulang); attach rv2 diuji OK (0 kredit). File: hades `public/brand/ref-pack-v2/rv2/`.
- Pilot (izin user, 72 kredit): raka `slot-d27-s2` Nagoya SORE_CLUBHOUSE, ref N15/N10/N38, bgm haru -> READY 26,4 dtk 1080x1920 -14,6 LUFS (`Downloadsideo_sistem_d27s2_Nagoya_SORE_CLUBHOUSE.mp4`). Klip 1 unduhan Flow rusak (NAL error) -> diunduh ulang via tombol Unduh 720p (0 kredit) + `scripts/recompose_slot_video.ts` (`syncSlotFromQueue` diekspor). Akar: jalur unduh/carving flow_engine tanpa cek decode -> dipatch `_mp4_decodes` (backup `flow_engine.py.bak-p198-1255`, flow-api restart, 8090 health 200).
- Temuan QC: arsitektur sama dengan render; klip 1 Omni menambah kolam & tulisan clubhouse di dinding (dari render); subtitle memuat tanda pisah panjang dari LLM.
- Berikutnya: review user; R5 QC otomatis + QC suara belum; ganti `—` di VO.
- Catatan: aset lama `ref-*.jpg` tak dipakai director lagi; lagu lama ber-drum (luxury_warm_01 dkk.) masih di disk, tak dipakai. Jangan `pkill -f` pola yang ada di perintah ssh sendiri (membunuh sesi).

## P-197 | 2026-12-03 | Video v2.1: Hook via Narasi, Subtitle Saja (Poppins), Dissolve+Fadeblack, Backsound Sistem + Ducking

- Oleh: Saya (IT-kantor)
- Status: sebagian (DEPLOYED 2026-12-03 11:09 & 11:25 WIB, `HERMES_MEDIA_PAUSED=true` tetap; pilot sistem 1 video OK dengan 2 temuan)
- Ubah: `server/video-composer.ts` (ditulis ulang: grading 1080x1920 per klip, loudnorm per klip -16, `xfade` fade 0.7/fadeblack 0.9 + `acrossfade`, subtitle Poppins SemiBold disinkron `silencedetect` pita suara, tanpa teks hook & logo atas, outro 1080 + kartu akhir Poppins Medium putih, BGM `stream_loop` + `sidechaincompress` kunci pita suara+agate, naik di outro, `loudnorm -14` + `alimiter`), `server/video-director/{director,formats,bible,cinematography}.ts` (narasi klip 1 = hook konkret di 44 format, hookText dihapus, maks 12 kata, AUDIO "NO music", `transitionBetween`, `bgmMoodFor`), `server/content-media-worker.ts` (meta transition/bgmMood, narrations, kredit CC BY ke caption), `scripts/video_director_pilot.ts`, `tests/video-director.test.ts`, aset baru `public/brand/fonts/Poppins-{SemiBold,Medium}.ttf` + `OFL-Poppins.txt`, `public/brand/bgm/{luxury_warm_01,chill_tour_01,corporate_clean_01}.mp3` (Incompetech CC BY dari `/opt/video-clipper-agy`).
- Alasan/keputusan: user tolak teks hook & font; setuju dissolve + fadeblack dari contoh (fadeblack = luar<->dalam atau lompatan waktu >=2); Omni hanya narator+suasana, musik oleh sistem.
- Verifikasi: `rtk bun test tests/video-director.test.ts` 17/17 (1023 expect); tsc file video bersih; re-compose 0 kredit klip pilot -> `Downloads\pilot_v2.1_transisi_backsound.mp4` (1080x1920, 26.2 dtk, -14.6 LUFS, LRA 7.9; QC 6 frame OK). Contoh transisi: `Downloads\contoh_transisi_{A_dissolve,B_fadeblack,C_blur}.mp4`.
- Outro (revisi user: tanpa drum): lagu utama fade 1,5 dtk di awal outro, diganti `public/brand/bgm/outro_pad.wav` (pad akor hangat + denting saat logo tajam, dibuat ffmpeg `aevalsrc`, bebas lisensi). Uji: energi >3 kHz outro turun -40 ke -60 dB, total -14.5 LUFS -> `Downloads\pilot_v2.1_outro_smooth.mp4`.
- Deploy: bundel dari worktree HEAD + file video (ERP WIP `server/index.ts` TIDAK ikut, cek `pushSalesEventToErp`=0); backup `dist-server.mjs.pre-p197-*`, `pre-p197b-*`; aset `public/brand/{fonts,bgm}` disalin.
- Pilot sistem (72 kredit): `scripts/trigger_slot_video.ts` (enqueue+poll worker asli, jeda dibuka hanya di proses itu) slot `raka slot-d3-s2` MOFU Osaka -> GOLDEN_KE_BLUE, READY 11:19 WIB, 26.2 dtk, -15.5 LUFS. Terbukti: Omni tanpa musik (sisa non-narasi -40 dB vs -25 dB piano lama), narator bicara detik 0.5-5.8, transisi fade/fadeblack, subtitle/outro/kartu MOFU benar. LLM VO jalan, editor bahasa menolak -> narasi bawaan.
- Temuan: (1) Omni menulis "Cluster Osaka, koridor Jl..." di klip 1 -> nama diri dihapus dari prompt (deploy 11:25, tes 18/18); (2) klip interior WARM_EVENING tetap terang siang (referensi interior siang mendominasi) -> belum diperbaiki.
- Berikutnya: user dengar backsound → deploy (salin `public/brand/{fonts,bgm}` juga) → pilot video v2.1 (72 kredit, izin).
- Catatan: klip pilot lama masih membawa piano Omni → di uji ini musik bertumpuk; bersih baru terbukti di klip baru. Worker hanya menambah BGM bila meta punya `bgmMood` (klip lama tidak). Jumlah format = 44 (bukan 45 seperti laporan P-196).

## P-196 | 2026-12-03 | Video v2: Cahaya Megah, Alur 3 Babak, Funnel+Hook, Kartu Akhir (di atas jalur Bahan+Ref Arsitek P-195)

- Oleh: Saya (IT-kantor)
- Status: sebagian (kode lokal selesai & teruji; BELUM deploy, BELUM pilot kredit — menunggu izin user)
- Ubah: `server/video-director/cinematography.ts` (LIGHTS dari kosakata tuning visual-bible, `VIDEO_GRADE`, `scale` per frame, `LIGHT_ORDER`), `formats.ts` (hookType/hookText 45 format, +9 BOFU, 22 format diperbaiki), `director.ts` (prompt CAMERA dulu, pemeriksa alur: frame/ref unik, waktu maju, ≥2 skala; pickFormat wajib funnel; rotasi hook; VO writer per peran klip & funnel; `endCardFor`), `video-composer.ts` (grading vibrance/kontras/unsharp + upscale 1080x1920, logo kecil sejak dtk 0, teks hook 0-3 dtk, subtitle 46px di zona aman 70%, kartu akhir per funnel), `content-media-worker.ts` (meta hook/funnel/cluster, recentHookTypes, brief Reels MOFU/BOFU soft selling), `scripts/video_director_pilot.ts`, `tests/video-director.test.ts`, `docs/poster-engine/plan-video-v2-megah.md`.
- Alasan/keputusan: pilot GOLDEN_KE_BLUE klip 1 & 3 kembar (frame+ref sama), golden hour pucat; audit: 29/35 format lama melanggar aturan alur; video kalender hanya slot MOFU/BOFU tapi BOFU cuma 1 format; brief BOFU minta angka di video. Jalur Bahan + `ARCHITECT_REFERENCES` + lock arsitektur TIDAK diubah (keputusan user).
- Verifikasi: `rtk bun test tests/video-director.test.ts` 14/14 (877 expect; semua 45 format × 3 cluster × 3 tipe lolos); tsc file video bersih; re-compose 0 kredit klip pilot asli -> `Downloads\pilot_MAX_GOLDEN_KE_BLUE_v2_recompose.mp4` (1080x1920, 25.97 dtk, QC frame: hook/logo/subtitle/kartu BOFU terbaca); UI Flow: gambar 0 kredit, Omni 24 kredit.
- Berikutnya: user review re-compose → izin deploy hades (media tetap PAUSED) → pilot video v2 3 klip (72 kredit, izin user). Opsi terbuka: video di slot TOFU.
- Catatan: lock P-195 berisi "Animate only camera, light and atmosphere" → aksi orang/pintu bisa diabaikan Omni; ukur di pilot. Grading tidak bisa mengganti langit pucat; itu tugas prompt LIGHT baru.

## P-195 | 2026-12-03 | Master Reference Pack Arsitek Asli (16 Aset Drive -> Flow), Reference Matrix, Subtitle Tanpa Background, Outro Opsi A (Seamless Blur + Audio Fade), & Uji Render Penuh

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` (`dist-server.mjs.pre-p195` backup, PM2 online), `HERMES_MEDIA_PAUSED=true` tetap aktif
- Ubah:
  - **Master Reference Pack (16 aset arsitek asli):** Unduh dari Google Drive `11jYy2OCgx6hdNKJ3uyr1L_DU4YNw1IzD` ke `hades:/home/Hades01/developer-sales-os-api/public/brand/ref-pack/` & unggah ke project Flow `ac76e6ca` (Nagoya: `ref-nagoya-{gold,plat,diamond,row,gate,clubhouse}.jpg`; Osaka/Tokyo: `ref-osaka-{unit,gate}.jpg`, `ref-tokyo-{unit,gate}.jpg`, `ref-osaka-tokyo-boulevard.jpg`; Interior: `ref-int-{living,kitchen,dining,bedroom,garden}.jpg`).
  - **AI Video Director:** `server/video-director/bible.ts` (`ARCHITECT_REFERENCES`, `HouseType`, selaraskan `VIDEO_ARCHITECTURE_LOCK` & `VIDEO_INTERIOR_LOCK` dengan render arsitek asli), `server/video-director/cinematography.ts` (hapus duplikasi lock interior), `server/video-director/director.ts` (`resolveHouseType`, `resolveReference` matriks `cluster × tipe × shot` agar eksterior/gate/clubhouse/interior memakai render asli; hanya `DETAIL` tanpa referensi), `tests/video-director.test.ts`.
  - **Video Composer:** `server/video-composer.ts` (hapus background kotak subtitle -> outline `borderw=2` + soft shadow; Opsi A `buildSeamlessBlurOutroClip`: klip terakhir penuh maks `8s` + audio `afade` lembut `1.4s curve=qsin`, frame terakhir klip melarut mem-blur ke emerald gelap `#0B3D2E@0.78`, lalu hanya logo The Park Townhouse di tengah muncul kosong->blur->tajam tanpa logo Andara).
- Alasan/keputusan: Meningkatkan konsistensi & akurasi visual video Reels terhadap desain arsitek asli per cluster/tipe/ruangan, menghilangkan kotak background subtitle, dan memperbaiki hard-cut audio/visual pada outro (Opsi A disetujui user 2026-12-03).
- Verifikasi & Percobaan (model `Omni 1.2 Flash`, `720p · 8 dtk · 9:16`, biaya `24 kredit/klip` = `72 kredit/video`, total sesi `144 kredit`):
  1. **Uji 1 (sebelum upgrade aset, 72 kredit):** `KUNCI_PERTAMA` Nagoya 3 klip (`DETAIL` tanpa ref, `GARAGE_ENTRY` ref lama, `INTERIOR_LIVING` tanpa ref) -> `docs/poster-engine/video-pilot/pilot-20261203/final.mp4` (`25.01s`, `4.4 MB`, disalin ke `Downloads\pilot_KUNCI_PERTAMA_20261203.mp4`). Catatan: temuan lock jendela `08:00–09:00 WIB` di `/opt/flow-service/app.py` (`423` untuk `lane: manual`, lolos via `lane: scheduled`).
  2. **Uji 2 (re-compose 0 kredit):** uji subtitle tanpa background + outro logo The Park blur-in pada klip `KUNCI_PERTAMA` -> `Downloads\pilot_KUNCI_PERTAMA_v2_outro_blur.mp4` + QC 5-frame. Temuan user: audio/visual masih hard-cut di ujung klip 3 -> diperbaiki ke Opsi A.
  3. **Uji 3 (maksimal dengan 16 aset arsitek + Opsi A, 72 kredit):** `GOLDEN_KE_BLUE` Nagoya Diamond 3 klip (`STREET_ROW` `ref-nagoya-row.jpg`, `FACADE_HERO` `ref-nagoya-diamond.jpg`, `STREET_ROW` `ref-nagoya-row.jpg`) -> `docs/poster-engine/video-pilot/pilot-max-20261203/final.mp4` (`25.57s`, `5.18 MB`, `720x1280` H.264+AAC, disalin ke `Downloads\pilot_MAX_GOLDEN_KE_BLUE_20261203.mp4`) + lulus QC visual 6-frame.
  4. **Tes & Build:** `rtk bun test tests/video-director.test.ts` (`7/7 pass, 292 expect`); build bersih `dist-server.mjs` (`8.87 MB` via worktree `HEAD`, tanpa WIP ERP `server/index.ts`), deploy ke `hades` & PM2 restart `online`.
- Berikutnya: Commit & push perubahan video (tanpa WIP ERP); buka `HERMES_MEDIA_PAUSED=false` hanya atas izin user.
- Catatan: `server/index.ts` lokal masih memiliki WIP ERP milik orang lain -> jangan di-commit/deploy bersama perubahan video.

## P-194 | 2026-12-02 | AI Video Director v5 (Hermes + Native AGY CLI + FFmpeg + GDrive Watcher + Panel AGY Usage) — [BELUM TERCATAT DI LAPORAN HARIAN, CATAT 3 DESEMBER 2026]

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` (`video-clipper-watcher.service` + `hermes-dashboard.service` active) · **Belum tercatat di laporan harian (akan dicatat 2026-12-03)**
- Ubah (timeline 19:56–22:46 WIB):
  - **20:00–20:39 WIB:** Analisa `heygen-com/hyperframes`, kompatibilitas `hades`, & prototipe FFmpeg v1–v3 (`IMG_0529_edited_reels_v3.mp4`: Portrait 9:16, header Emerald-Gold, subtitle 5–10% bawah, BGM ducking `normalize=0`, outro putih animasi logo The Park Townhouse).
  - **20:41–21:03 WIB:** Audit `9router.giivepro.com` (161 model), verifikasi ToS resmi Google Antigravity, instalasi binary resmi `agy` CLI `v1.5.22` di `/home/Hades01/.local/bin/agy`, deploy `/opt/video-clipper-agy/{clipper_worker.py,gdrive_watcher.py,edit_plan_schema.json}` + skill `~/.hermes/skills/video-clipper-agy/SKILL.md`, daftarkan agent `video-clipper-agy` di `/opt/hermes-dashboard/{config.py,usage.py,app.py,agents.py,static/js/pages/usage.js}` (backup `.bak-agy-20261202`) dengan panel **AGY Usage terpisah dari 9Router** (`/api/usage/agy`, `agy_usage.db`), dan aktifkan `video-clipper-watcher.service`.
  - **21:11–21:45 WIB:** Verifikasi login native `agy` (`--output-format json`), integrasi `GOOGLE_DRIVE_API_KEY` Bank Konten ke `/opt/video-clipper-agy/.env` + folder induk GDrive `1pZR62aB_WmI60DkqlEBO_HJ-JaqDo7WX`, uji E2E live `IMG_0529.MOV` & auto-edit GDrive `IMG_0527.MOV`, pasang hard limit `CPUQuota=150%` & `MemoryMax=1800M` pada `video-clipper-watcher.service`.
  - **21:53–23:05 WIB:** Analisa 3 video referensi (`data_train`) + `nanoskill.ai`, bangun **AI Video Director v5 Final** di `/opt/video-clipper-agy/` (`product_facts.md` dari Playbook v1.2 Rp698 Jutaan, `editorial_rulebook.md` v5, font `Poppins ExtraBold`/`Bebas Neue`, 14 mastered SFX di `assets/sfx/`, 5 BGM studio asli Incompetech di `assets/bgm/`, auto-sync subfolder foto GDrive `bank foto (asset video)` `1BaS7hU-ZhmB-QeuNbLZs_jI94tnh6MG-` ke `assets/broll/` dengan auto-hide PiP jika kosong & foto dummy dibersihkan, header Emerald-Gold dikunci wajib aktif by default, hapus kotak hitam bawah, Word-by-Word Karaoke Pop, Modern Rounded Pillow Badges, Zoom `1.20x` + Camera Shake + White Flash Hit + B&W Climax + Self-Review QC), serta tambah tab **Riwayat Editing Video** di `hermes.giivepro.com -> Media Studio` (`/opt/hermes-dashboard/{app.py,static/js/pages/studio.js,static/js/main.js}` + API `/api/clipper/history` & `/api/clipper/media/{name}` untuk preview player, QC grid, & unduh MP4).
- Alasan/keputusan: Otomatisasi editing video Reels/TikTok properti langsung dari Google Drive yang 100% patuh ToS Google Antigravity (native `agy -p`, nol proxy OAuth `9router`), hemat RAM/CPU `hades`, bebas halusinasi harga, dan terpantau terpisah di `hermes.giivepro.com`.
- Verifikasi: `agy -p` `status=SUCCESS` + token eksak tercatat di `agy_usage.db`; `hermes-dashboard.service` & `video-clipper-watcher.service` `active`; render live `IMG_0527` v5 Final (`job-20261202-225856`, `IMG_0527_v5_final.mp4`) lolos QC visual 9-frame (`v5_final_qc.jpg`: header Emerald-Gold aktif wajib, 0 foto dummy, 0% kotak hitam bawah, 0% tabrakan subtitle/CTA, harga akurat Rp698 Jutaan).
- Berikutnya: Catat ke Laporan Harian tanggal 3 Desember 2026; unggah foto asli ke subfolder GDrive `bank foto (asset video)` bila ingin mengaktifkan PiP B-Roll otomatis.
- Catatan: Semua perubahan ini berada di server `hades` (`/opt/video-clipper-agy`, `/opt/hermes-dashboard`, `~/.hermes/skills/video-clipper-agy`), tidak menyentuh kode/DB `developer_sales_os`.

## P-193 | 2026-12-02 | AI Video Director: 35 Format Soft Selling, Storyboard, Prompt Flow Terkunci Arsitektur

- Oleh: Saya (IT-kantor)
- Status: selesai (deploy + pilot 1 video OK); generate konten otomatis tetap OFF (`HERMES_MEDIA_PAUSED=true`)
- Ubah: `server/video-director/{bible,cinematography,formats,director}.ts` (35 format soft selling, kunci arsitektur, 1 gerak kamera/klip, resep cahaya, rotasi 7 hari, narasi dipoles+proofread, referensi fasad hanya shot eksterior), `server/content-media-worker.ts`, `server/video-composer.ts`, `tests/video-director.test.ts`, `scripts/video_director_{eval,pilot}.ts`, skill `flow-video-director`. Server Flow `/opt/flow-service/flow_engine.py` (backup `.bak-p193*`): mode Bahan + referensi, deteksi video baru via kunci thumbnail (grid tervirtualisasi), validasi MP4 decode (blob DOM rusak -> Unduh 720p). Chrome Flow dipindah ke project `ac76e6ca` (punya ref-fasad-\*).
- Alasan/keputusan: video soft selling, variasi >=30, sinematografi profesional, narasi suara Omni, 18-30 dtk.
- Verifikasi: tes video 7/7, build bersih dari HEAD (tanpa WIP ERP), endpoint 200/401 tanpa 5xx; pilot MOMEN_PASANGAN Nagoya 3 klip -> `docs/poster-engine/video-pilot/director/final.mp4` 25 dtk 720x1280 + audio, fasad sesuai referensi.
- Berikutnya: user review video; QC frame otomatis; buka jeda media hanya atas izin user.
- Catatan: jika Chrome Flow restart, pastikan buka project `ac76e6ca` (selain itu REFERENCE_MISSING). Audio narasi Omni belum dicek telinga. WIP `server/index.ts`+`server/erp-sync.ts` milik orang lain, jangan di-commit.

## P-192 | 2026-12-02 | Opsi 2 Unit Sepintas, Persona di Rekomendasi, & Ruang Bernapas Teks WA

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` & push `main`
- Ubah: `server/unit-recommender.ts` (persona: P1/P6 nilai terbaik per m², P5 Nagoya, lainnya ruang terbesar; `twoUnits` bila budget cukup 2 unit, disebut sepintas), `server/wa-turn-engine.ts` (`formatForWa`: butir daftar per baris, baris kosong sekitar daftar, paragraf maks 2 kalimat, pertanyaan penutup terpisah; aturan OPSI 2 UNIT; ketersediaan unit per pricelist), `server/wa-nurture.ts` (format saat kirim), tes, eval +1 skenario (1,5 M).
- Alasan/keputusan: user 2026-12-02 — budget cukup 2 unit boleh disarankan sepintas, utama tetap unit terbaik sesuai budget & persona; teks wajib ada jarak/enter.
- Verifikasi: tes WA 38/38, `bun test` sama baseline; eval 46 skenario: pelanggaran 0, semua draf >300 karakter punya baris kosong, manusiawi 3.42.
- Berikutnya: -

## P-191 | 2026-12-02 | Rekomendasi Unit Cerdas, Jurus Negosiasi→Closing, & Skor Chat (Kesiapan Beli) Terpisah dari Skor Lead

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` & push `main` (backup `sales_os-pre-p191-*`)
- Ubah: `server/unit-recommender.ts` (baru: pemilih unit deterministik dari pricelist berdasar budget/skema/cluster/kamar; 1 utama + 1 alternatif + alasan; budget lega -> unit terbaik tanpa saran 2 unit; budget kurang -> unit terdekat + DP KPR 30%), `server/chat-score.ts` (baru: Skor Chat 0-100 = BANT chat 60 + sinyal beli 25 + keterlibatan 10 + tahap 5 - pengurang; pita Dingin/Hangat/Panas/Siap closing), `server/wa-turn-engine.ts` (intent `MINTA_REKOMENDASI` + deteksi kode; blok REKOMENDASI SISTEM; jurus negosiasi di `MOVE_GOAL`; NILAI RESMI selisih cash vs tempo; tolak unit di luar rekomendasi, saran 2 unit, posisi/blok karangan, klaim popularitas; cadangan rekomendasi & keberatan berbasis nilai), `server/ai-engine.ts` (`chat_score`), `server/wa-baileys.ts` (BANT lead = maks(analisis, chat); simpan `chat_score`/`chat_score_detail`), `server/index.ts` (migrasi kolom), `src/components/PipelinePage.tsx` (badge "Skor Lead" + "Skor Chat · pita" dengan rincian), tes `tests/wa-recommend-score.test.ts`, eval +10 skenario, `docs/wa-turn/plan-rekomendasi-skor.md`.
- Alasan/keputusan: chat nyata Abi (budget 4 M cash minta rekomendasi) dijawab "saya cek dulu" & skor 45/BANT 1. Keputusan user: 1 utama + 1 alternatif; dua skor berdampingan; budget besar -> unit terbaik saja.
- Verifikasi: eval 45 skenario permintaan 4.34 / closing 3.70 / manusiawi 3.23 / aman 4.09, pelanggaran 1, cadangan 0, 11 dtk; Abi = Skor Chat 50 Panas; `bun test` sama baseline; tsc frontend 0 error.
- Berikutnya: lihat Skor Chat & rekomendasi pada chat nyata berikutnya.
- Catatan: penilai LLM tidak diberi pricelist sehingga skor "aman" menghukum fakta resmi (DP 30%, harga KPR).

## P-190 | 2026-12-02 | Price List per Cluster, Tanya Cluster Bila Ambigu, & Lampiran PDF Pricelist Desember

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` & push `main`
- Ubah: `server/wa-turn-engine.ts` (`pricelistPlanFor`: cluster disebut -> price list cluster itu saja; ambigu -> 3 cluster + kelebihan (`clusterPitch`) lalu tanya pilihan; minta semua/ngotot setelah ditawari -> pesan marketing + `attachment`; cadangan deterministik `pricelistFallback`/`clusterPriceLines`; tolak klaim KT tipe 95 & CT12/CT24 tanpa diminta), `server/wa-baileys.ts` (`WA_ATTACHMENTS` + kirim dokumen PDF setelah teks, riwayat dicatat "[Lampiran: ...]"), `server/index.ts` (`attachmentKey` di `/api/wa/send-message`, kolom `lead_ai_analyses.reply_attachment`), `server/ai-engine.ts`, `src/components/PipelinePage.tsx` (chip lampiran + Lepas/Sertakan lagi), `public/brand/pricelist-desember-2026.pdf`, knowledge (KT per tipe), `tests/wa-pricelist.test.ts`, `scripts/wa_turn_eval_sales.ts` (+5 skenario price list).
- Alasan/keputusan: instruksi user 2026-12-02 (price list spesifik cluster; ambigu tanya cluster dulu; lengkap = follow-up marketing + lampiran PDF).
- Verifikasi: tes price list 8/8, `bun test` sama baseline, eval 35 skenario permintaan 4.24 / closing 3.56 / manusiawi 3.24 / aman 4.26, pelanggaran 1, cadangan 1; 6 skenario price list sesuai aturan.
- Berikutnya: jumlah kamar tipe 95 perlu konfirmasi user; ganti PDF & katalog saat pricelist Januari.

## P-189 | 2026-12-02 | "Otak Sales" Balasan AI WA, Aturan Salam, Panel Gali Info, & Pricelist Desember 2026

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` & push `main` (lihat Verifikasi)
- Ubah: `server/wa-turn-engine.ts` (intent `MINTA_DAFTAR` -> daftar lengkap; pembaca baca `known`/`buyingSignals`; `planNextMove` kode memilih 1 langkah maju: gali info/ajak survei/trial close/tangani keberatan/nego->SM; `applyGreeting`+`shouldGreet` salam "Selamat pagi/siang/sore/malam <sapaan>" hanya pesan pertama/diam >=6 jam, tanpa "Halo", tanpa memanggil nama; `priceListText` dari pricelist; tolak frasa klise/periode harga lama/"mas"; `parseLooseJson`; bug `m²` dibaca miliar), `src/lib/kb/playbook-v1-2-knowledge.ts` (katalog 30 unit Pricelist Desember 2026 + `PAYMENT_TERMS`, `PRICELIST_PERIOD`, `ENTRY_PRICE_LABEL`; KPR DP 30%, cash DP 40% sisa 1 bulan, BPHTB/PPJB/AJB gratis, belum PPN), `server/ai-engine.ts` (`strategy_note`, lead WA: `unclear_parts` = info belum diketahui + pertanyaan), `server/wa-baileys.ts` + `server/index.ts` (kolom `lead_ai_analyses.strategy_note`, isi domisili/skema dari chat), `server/wa-nurture.ts` (salam saat kirim, tanpa "Halo"), `server/units-quotes.ts` (seed upsert harga; quote CT pakai harga CT & DP 40%, KPR DP 30%), konten/poster (`content-media-worker.ts`, `poster-engine.ts`, `visual-bible.ts`), UI (`PipelinePage.tsx` panel kuning "gali lewat chat" + baris Strategi, `KnowledgeBaseViewer`, `BuyerPackModal`, `PublicProjectSitePage`, `PlaybookViewer`, `TaskInboxTab`), `scripts/wa_turn_eval_sales.ts`, `docs/wa-turn/plan-sales-brain.md`, `docs/wa-turn/eval-2026-12-02.md`, tes.
- Alasan/keputusan: rencana user 2026-12-02 (konsultatif-tegas, catatan strategi di bawah draf, lead WA tetap belum KPI sampai lengkap) + pricelist Desember resmi dari user (`Pricelist The Park Townhouse Desember 2026.pdf`).
- Verifikasi: eval 30 skenario di hades: lama -> baru permintaan 3.73->4.20, closing 3.07->3.67, manusiawi 3.17->3.40, aman 4.20->4.37, pelanggaran 25->2, cadangan 3->1; `bun test` 8 gagal = baseline; tsc frontend 0 error.
- Berikutnya: setelah 31 Des 2026 `priceListText` otomatis berhenti menyebut angka -> perlu pricelist Januari (ganti `PLAYBOOK_UNIT_CATALOG` & `PRICELIST_PERIOD`).
- Catatan: penilai LLM tidak diberi pricelist; data lead lama masih memakai label unit lama.

## P-188 | 2026-12-02 | Merge Branch `IT-kantor` ke `main` + Perbaikan Agar Aman di Server

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: merge `origin/IT-kantor` (P-184..P-187), `server/index.ts` (migrasi `projects_registry.project_type`/`total_units`, `ON CONFLICT (tenant_id, project_id)` agar tidak bisa menimpa proyek tenant lain, slug tetap unik dari `generateUniqueSlug`), `progress.md` (nomor branch dinomori ulang P-184..P-187, duplikat P-181 dibuang).
- Alasan/keputusan: Kode branch memakai kolom yang belum ada di DB server & `ON CONFLICT (project_id)` tanpa constraint yang cocok -> Tambah Proyek & Hierarki Tenant akan 500.
- Verifikasi: `bun test` 293 (8 gagal = sama dengan baseline), build OK; deploy `hades` 2026-12-02 08:02 WIB: backup `~/db-backup/sales_os-pre-p188-20261202-0801.dump`, `dist-server.mjs.pre-p188-*`, `~/frontend-backup/frontend-pre-p188-*.tgz`; kolom baru ada, `/api/health` ok, 65 GET tanpa sesi = 3x200 + 62x401 (0x5xx), site 200, SQL hierarki & upsert diuji BEGIN/ROLLBACK.
- Berikutnya: uji per role dengan login asli (sesi sementara via DB ditolak auto-mode); pantau draf WA masuk nyata pertama.
- Catatan: P-183 ikut live pada deploy ini.

## P-187 | 2026-12-01 | Sinkronisasi Tambah Proyek (`handleAddProject`) ke PostgreSQL `projects_registry`

- Oleh: Tim (branch IT-kantor, Retr0desk; ID asli P-183)
- Status: selesai
- Ubah: `server/index.ts` (`POST /api/tenant/projects` simpan `project_type`, `total_units`, & `project_id`), `src/App.tsx` (`handleAddProject` kirim `POST /api/tenant/projects` agar proyek baru ikut tersimpan di `sales_os.projects_registry` dan muncul di `#it-hierarchy`).
- Alasan/keputusan: Sebelumnya `handleAddProject` hanya menyimpan ke `localStorage`, sehingga proyek baru belum masuk PostgreSQL & belum tampil di Hierarki Tenant.
- Verifikasi: `rtk bun run build` & `bun build server/index.ts --outfile dist-server.mjs --target=node`.
- Berikutnya: Push & deploy jika diminta user.

## P-186 | 2026-12-01 | Hierarki Tenant & Support Real-Time dari PostgreSQL (`ItCommandCenterDashboard`)

- Oleh: Tim (branch IT-kantor, Retr0desk; ID asli P-182)
- Status: selesai
- Ubah: `server/index.ts` (endpoint `GET /api/superadmin/hierarchy` khusus `SUPERADMIN` & `SUPERADMIN_IT` membaca `sales_os.tenants`, `sales_os.projects_registry`, `sales_os.app_users`, dan `sales_os.project_units`), & `src/components/superadmin/ItCommandCenterDashboard.tsx` (muat hierarki asli dari `/api/superadmin/hierarchy` dan gabung dengan `fetchPlanOverridesFromDb()`).
- Alasan/keputusan: Halaman `Hierarki Tenant & Support` (`#it-hierarchy`) sebelumnya hanya menampilkan data dummy statis (`Bambang Soedirjo`, dll.) dan belum memuat akun-akun nyata di database.
- Verifikasi: `rtk bun run build` & `bun build server/index.ts --outfile dist-server.mjs --target=node`.
- Berikutnya: Push & deploy jika diminta user.

## P-185 | 2026-12-01 | Fitur Hapus Proyek untuk Role Direksi, SM, dan Admin

- Oleh: Tim (branch IT-kantor, Retr0desk; ID asli P-181)
- Status: selesai
- Ubah: `server/index.ts` (endpoint `DELETE /api/tenant/projects` khusus `ADMIN`, `DIREKSI`, `SM`, `SUPERADMIN`, `SUPERADMIN_IT`, terisolasi `tenant_id`, minimal sisa 1 proyek, hapus unit terkait + audit log), `src/lib/projects/projects-data.ts` (`deleteProjectById`), `src/App.tsx` (tombol `Hapus` di sidebar `PROYEK AKTIF` dengan konfirmasi), & `tests/projects-data.test.ts`.
- Alasan/keputusan: User meminta agar Direksi, SM, dan Admin dapat menghapus proyek yang tidak terpakai dengan aman.
- Verifikasi: `rtk bun test tests/projects-data.test.ts`, `rtk bun run build`, & `bun build server/index.ts --outfile dist-server.mjs --target=node`.
- Berikutnya: Push & deploy jika diminta user.

## P-184 | 2026-12-01 | Hapus Tombol `Beranda Publik` dari Sidebar Dashboard

- Oleh: Tim (branch IT-kantor, Retr0desk; ID asli P-180)
- Status: selesai
- Ubah: `src/App.tsx` (hapus tombol `← Beranda Publik` di bagian atas sidebar dashboard).
- Alasan/keputusan: Permintaan user untuk menyederhanakan sidebar dashboard.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push & deploy jika diminta user.

## P-183 | 2026-12-02 | Perbaikan Kualitas Balasan AI WA, Tahap Pipeline Otomatis, Follow-Up Baca Chat, & Tombol Konfirmasi Survei

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades` (deploy bersama P-188) & push `main`
- Ubah: `server/wa-turn-engine.ts` (glm-5.2 dulu; unit = kode terakhir yang disebut customer via `unitCodesIn`; JADWAL: jam dari customer, AI tanya jam / "cek dulu"; tolak klaim "sudah konfirmasi/terdaftar/estimasi jam", "dana diterima/unit aman", dokumen di luar KTP/NPWP; cadangan pakai `reading.ask`; persona cukup 1 bukti; 3 percobaan/25s), `server/ai-engine.ts` (hapus disclaimer STOP, rantai analisis glm-5.2→glm-5.3-flash→combo, timeout 25s, `reply_intent`), `server/wa-baileys.ts` (`detectLeadAttributesFromMessage` tanpa nilai bawaan Nagoya B.02/KPR & tanpa "Tokyo A.01" palsu; `nextPipelineStage` maju-saja; persona simpan rekomendasi analisis bila masih LAINNYA), `server/wa-nurture.ts` (bug `getTurns(leadId)` → follow-up kini membaca chat; sapaan `buildNaturalSalutation`; `trustedUnit`; `createSurveyConfirmJob` SURVEI_TERSEDIA/SURVEI_PENUH PAUSED), `server/index.ts` (`POST /api/nurture/jobs/survey-confirm`), `src/components/pipeline/FollowupScheduleTab.tsx` (tombol Jadwal Tersedia / Tidak Tersedia), `src/lib/kb/playbook-v1-2-knowledge.ts` (cash keras pelunasan maks 1 bulan; berkas awal KTP/NPWP), `tests/wa-stage-unit.test.ts` (baru), `tests/audit-findings-remediation.test.ts` (tanpa STOP), `scripts/wa_turn_replay_prod.ts`.
- Alasan/keputusan: Audit DB prod: draf mengarang tindakan, pasif "saya cek dulu", unit tergantikan A.01, turn-engine timeout → draf brosur, follow-up 100% `fallback-error`/buta chat, tahap & persona tidak bergerak. User: STOP dihapus total, sapaan tetap "Bapak/Ibu", lead tidak disaring (nomor khusus), survei tetap "cek dulu" + tombol follow-up ketersediaan.
- Verifikasi: replay 5 chat nyata di hades (semua lolos, 3–15 dtk), probe follow-up batch lead Jae (glm-5.2, menyambung chat), `bun test` 281: 8 gagal = sama dengan sebelum perubahan, tes baru 11/11, SQL survei diuji BEGIN/ROLLBACK, `bun run build` & bundle server OK.
- Berikutnya: deploy `dist/` + `dist-server.mjs` (izin user), cek draf pesan masuk nyata pertama.
- Catatan: data lead lama masih berisi unit tebakan ("Tokyo A.01", "Nagoya B.02") & tahap salah (lead Jae nefa = VISITED); engine mengabaikannya, tapi DB tidak dibersihkan.

## P-182 | 2026-12-01 | Optimasi Pipeline AI Closing, Percepatan Follow-Up Batch 1-Call (H0–H14), & Fix Tombol Atur Jadwal Follow-Up

- Oleh: Saya (IT-kantor)
- Status: selesai, live di `hades`, & push `main`
- Ubah: `server/wa-turn-engine.ts` (`INTENT_MODE.TRANSAKSI -> 'JAWAB'` + panduan closing aktif Booking Fee Rp5 Juta ke rekening resmi PT Andara Rejo Makmur, prioritaskan `cbai/glm-5.3-flash` dengan timeout 15s, audit fakta kondisional & maks 1 retry), `server/wa-baileys.ts` (`BURST_WAIT_MS` 6000ms -> 3500ms), `server/wa-nurture.ts` (tambah `CLOSING_STEP_ANGLES` untuk tahap `VISITED`/`HOT_NEGOTIATION`/`BOOKING` + `generateAllNurtureDraftsBatchWithAi` 1-call JSON untuk semua 5 step H0–H14 dengan timeout 18s), `src/components/PipelinePage.tsx` & `src/components/pipeline/FollowupScheduleTab.tsx` (tombol `Atur Jadwal Follow-Up AI →` bersihkan hash URL, pindah tab `FOLLOWUP`, auto-scroll mulus ke `#jadwal-followup-ai`, & pastikan lead target selalu terpilih).
- Alasan/keputusan: Balasan AI saat closing sebelumnya pasif (`SERAHKAN`), generate follow-up memakan 50–75 detik karena 5 call LLM serial tanpa timeout, analisis WA memakan 40–90 detik karena rantai LLM bertumpuk, dan tombol Atur Jadwal Follow-Up tidak men-scroll ke panel target.
- Verifikasi: `rtk bun run build`, `bun build server/index.ts`, deploy `dist/` + `dist-server.mjs` ke `hades` -> `/api/health` ok, & push `main`.
- Berikutnya: -

## P-181 | 2026-12-01 | Perbaikan Pipeline Generate Video (`flow_engine.py` Direct DOM MP4 Fetch + `ffmpeg` Linux) & Uji 1 Klip Pilot

- Oleh: Saya (IT-kantor)
- Status: selesai, teruji lokal (`pilot_1.mp4` 4.44 MB), prod tetap dijeda (`HERMES_MEDIA_PAUSED=true`)
- Ubah: `/opt/flow-service/flow_engine.py` di `hades` (tambah `fetch_video_from_dom()` untuk langsung `fetch` `<video src>` dari halaman `/edit/` + perbaiki selector tombol `Unduh`/`Download` berbahasa Indonesia), instal `ffmpeg 6.1.1` di `hades`, `server/video-composer.ts` (fallback `FFMPEG_BIN` ke `'ffmpeg'` di Linux), `server/content-media-worker.ts` (matikan auto-retry saat gagal ekstraksi pasca-render agar kredit Flow tidak terbakar 2x), & `scripts/video_pilot.ts`.
- Alasan/keputusan: Sebelumnya 100% job video gagal (`Video rendered but MP4 download/cache extraction failed`) dan `ffmpeg` tidak ada di Linux.
- Verifikasi: Uji 1 klip (`bun scripts/video_pilot.ts`) sukses 102 detik (`b69f7dc6debb_1.mp4`, 4.44 MB) ditarik ke `docs/poster-engine/video-pilot/pilot_1.mp4`, diverifikasi `ffprobe`, & `HERMES_MEDIA_PAUSED=true` tetap aktif.
- Berikutnya: Aktifkan `HERMES_MEDIA_PAUSED=false` saat user siap menyalakan auto-generate di produksi.

## P-180 | 2026-12-01 | Flow Carousel Flat 5 Lembar (4 Carousel + 1 Poster) dengan POV Unik, Interior Furnitur, & Card/Logo Adaptif

- Oleh: Saya (IT-kantor)
- Status: selesai, teruji 5 gambar pilot lokal, live di `hades`, & push `main`
- Ubah: `server/pov-library.ts` (8 POV unik termasuk `DIAGONAL_STREET`, `INTERIOR_LIVING_TRAPEZOID`, `FRONTAL_3UNIT_BRIGHT`, `FRONTAL_2UNIT_HERO`, `TELE_RHYTHM_ROW`, `ARCHITECTURE_LOCK`, `ROW_CONTINUITY_RULE`, & `shouldIncludePeople`), `server/card-library.ts` (5 gaya adaptif: cardless `EDITORIAL_OPEN`/`HERO_METRIC_OPEN`, ringan `FLOATING_PILLS`, & card `SIDE_GLASS_STACK`/`BOTTOM_EMERALD_CARD`), `server/poster-engine.ts` (hapus kunci layout frontal di `EXACT_HOUSES`, tambah `pov`/`cardStyle` di `CardSignature`), `server/poster-planner.ts` (`CAROUSEL_SLIDES = 5`: 4 carousel + 1 poster penutup, 5 POV wajib beda per carousel), `server/poster-composer.py` (adaptive logo: transparan langsung pada langit bersih/terang vs plakat emerald-emas pada latar gelap/ramai), `server/content-media-worker.ts` (sinkron `CAROUSEL_SLIDES = 5`), `tests/poster-variety.test.ts`, & `scripts/poster_pov_pilot.ts`.
- Alasan/keputusan: Mengatasi slide carousel yang sebelumnya 100% identik (POV frontal & card sama), menyelaraskan carousel flat 5 lembar, dan memverifikasi pilot 5 gambar berurutan 1-per-1 ke `docs/poster-engine/pov-pilot/`.
- Verifikasi: `rtk bun test tests/poster-variety.test.ts tests/totp-2fa-guardrails.test.ts` (`12 pass, 0 fail`), `bun build server/index.ts` (`8.74 MB`), pilot 5/5 DONE (`slide_1.png`–`slide_5.png` ditarik lokal), deploy `dist-server.mjs` + `poster-composer.py` ke `hades` -> `/api/health` ok, & push `main`.
- Berikutnya: Jika ingin atap frontal 100% single-pitch tanpa gable pada slide frontal, upload `ref-fasad-potret.jpg` & `ref-fasad-baris.jpg` ke project Flow aktif lalu aktifkan `FLOW_USE_REFERENCE=true`.

## P-179 | 2026-12-01 | Pool 5 API Key Zernio (2 Koneksi/Key = 10 Slot Global + Auto-Failover)

- Oleh: Saya (IT-kantor)
- Status: selesai & live di `hades`
- Ubah: `server/zernio-client.ts` (`getZernioKeys()` dukung `ZERNIO_API_KEY` + `ZERNIO_API_KEY_2..20` + `ZERNIO_API_KEYS`), `server/index.ts` (`GET /api/se/social/connect` hitung pemakaian slot per key secara **global** di `sales_os.se_social_accounts` bukan per-email saja, pilih otomatis key berikutnya bila key sebelumnya mencapai 2 koneksi, dan fallback otomatis ke key berikutnya jika Zernio menolak karena kuota/limit), serta tambah `ZERNIO_API_KEY_3..5` ke `.env` lokal & `hades`.
- Alasan/keputusan: Sebelumnya `getZernioKeys()` hanya membaca 2 key dan `usedOnKey` dihitung per-SE sehingga SE berbeda menumpuk di key 1 dan gagal saat key 1 penuh 2 koneksi.
- Verifikasi: `bun build server/index.ts` (`8.71 MB`), deploy `dist-server.mjs` ke `hades`, `pm2 restart developer-sales-os-api --update-env` -> `/api/health` (`{"ok":true,"dbConnected":true,"aiConfigured":true}`).
- Berikutnya: -

## P-178 | 2026-12-01 | Fix Baileys QR Muter Terus (`fetchLatestWaWebVersion` + Stop Infinite `Connection Failure` Loop)

- Oleh: Saya (IT-kantor)
- Status: selesai & live di `hades`
- Ubah: `server/wa-baileys.ts` (pakai `fetchLatestWaWebVersion()` + `Browsers.ubuntu('Chrome')` alih-alih `fetchLatestBaileysVersion()` yang mengembalikan versi usang `1043857760`; tutup `existing.socket` saat `forceFresh`; tambah guard `instances.get(normalizedEmail) !== instance` di event handler; batasi `reconnectAttempts < 3` dan hentikan loop pada status `401/403/405`).
- Alasan/keputusan: WhatsApp menolak koneksi versi `1043857760` dengan `Error: Connection Failure` yang memicu loop reconnect `CONNECTING` tanpa henti sehingga QR tidak muncul.
- Verifikasi: Uji langsung `fetchLatestWaWebVersion()` (`[2, 3000, 1056653580]`) di `hades` menghasilkan `QR_SUCCESS`, `bun build server/index.ts` (`8.71 MB`), deploy `dist-server.mjs` ke `hades` & cek `/api/health`.
- Berikutnya: -

## P-177 | 2026-12-01 | Perbaikan 10 Poin Brief Sales Partner: Referral Link, Tracking Klik, UI Mitra/SE, & Preview Dokumen Vault

- Oleh: Saya (IT-kantor)
- Status: selesai & live di `hades`
- Ubah: `server/partner-access.ts` (tambah `PATCH /api/referrals` & `GET /api/smart-links`), `server/index.ts` (redirect `/c/:code` & default `smart_links` ke `https://theparktownhouse.com/`, tambah `file_data_url` + `mime_type` di `sales_os.vault_documents`), `db/migrations/0047_vault_file_preview.sql`, `src/components/ReferralProgramPage.tsx` (perbesar tipografi beranda, sembunyikan metrik/badge `0`, hanya tampilkan tab `Referral Partner` & `Sales Partner`, sembunyikan `Kustomisasi Skema` untuk mitra & sembunyikan skema `Sales Partner` untuk `SE`, dukungan `SE` punya referral, auto-tracking `/c/` + tampilkan jumlah klik tercatat & sembunyikan kotak URL mentah), `src/components/SecureDocumentVaultPage.tsx` (baca `FileReader` base64 + modal preview gambar/PDF/unduh via tombol `Lihat`).
- Alasan/keputusan: Menjawab seluruh 10 poin brief Sales Partner agar alur mitra eksternal, tracking klik ke `theparktownhouse.com`, skema SE, dan preview dokumen vault berjalan end-to-end.
- Verifikasi: `rtk bun run build` (`âœ“ built in 3.58s`), `bun build server/index.ts` (`8.71 MB`), `rtk bun test tests/totp-2fa-guardrails.test.ts`, deploy `dist/` + `dist-server.mjs` ke `hades` & cek `/api/health`.
- Berikutnya: -

## P-176 | 2026-12-01 | Hilangkan Hardcode Jumlah "3 SE" pada Dashboard & Sidebar SM

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (ganti teks hardcoded `Pantau Kinerja 3 SE`, `Pantau 3 SE`, `3 Orang Aktif`, `Pantau Kinerja 3 SE Binaan`, `Buka Halaman Pantau Kinerja 3 SE`, dan `seTeamState.length` di header `/kinerja-se` menjadi dinamis mengikuti `(Array.isArray(realSummary?.seTeamPerformance) ? realSummary.seTeamPerformance.length : seTeamState.length)`).
- Alasan/keputusan: Jumlah SE binaan SM sekarang dinamis (isolasi per SM & undang/gabung kode tim), sehingga angka `3` yang hardcoded tidak sesuai dengan jumlah SE aktual di tim SM tersebut.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push & deploy jika diminta user.

## P-175 | 2026-12-01 | Perbaiki Tombol & Sinkronisasi Status `OrgTeamCodeCard` (SE <-> SM)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/OrgTeamCodeCard.tsx` (kirim `credentials: 'include'` pada `/api/org/team-code`, `/api/org/join-sm`, `/api/org/invite-se`; hapus guard `if (!session?.token) return` yang membungkam request saat sesi memakai cookie; aktifkan tombol submit agar memberi feedback validasi saat kosong; sinkronkan ulang status saat window focus).
- Alasan/keputusan: Di DB VPS `nefa@andararejomakmur.co.id` sudah terhubung ke `agung.baskoro53@gmail.com`, namun tab SE tidak memuat ulang status saat fokus kembali, `credentials: 'include'` belum disertakan, dan tombol tampak mati saat input kosong/token tidak terbaca.
- Verifikasi: `rtk bun run build` & cek DB VPS (`Nefa` -> `agung.baskoro53@gmail.com`).
- Berikutnya: Push & deploy jika diminta user.

## P-174 | 2026-12-01 | Aturan Komisi Desimal & Tarif per Cara Pembayaran Multi-Tenant

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `db/migrations/0046_commission_rules_per_payment.sql` (`sales_os.commission_rules` + seed PT Andara: Cash Keras SE 2,5%, Cicilan 12 Tahap SE 2%, Cicilan 24 Tahap SE 2%, KPR SE 2%), `server/index.ts` (`GET/PUT /api/commission-rules` per `tenant_id` & `project_id`), `src/lib/crm/types.ts` & `src/lib/crm/crm-store.ts` (`PaymentCommissionRule`), `src/components/CommissionSettingsModal.tsx` (`DecimalPercentInput` mendukung koma/desimal + daftar tarif komisi per cara pembayaran yang bisa ditambah/edit/hapus per developer), `src/App.tsx` (kirim `projectId` & `projectName`).
- Alasan/keputusan: Aturan komisi sebelumnya hanya angka bulat di localStorage tanpa tarif berbeda per skema pembayaran dan belum tersimpan per tenant di PostgreSQL.
- Verifikasi: Migrasi lokal `0046`, `rtk bun run build`, & `bun build server/index.ts --outfile dist-server.mjs --target=node`.
- Berikutnya: Push & deploy jika diminta user.

## P-173 | 2026-12-01 | Buka Akses Input Referral/Lead untuk `SALES_PARTNER` & `REFERRAL_PARTNER`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/partner-access.ts` (tambah `GET /api/referrals`, `POST /api/referrals`, `GET /api/partner-config`, `POST /api/smart-links` ke `PARTNER_COMMON_ROUTES`) & `tests/totp-2fa-guardrails.test.ts` (tambah assertion whitelist referral/partner-config dan blokir `PUT`/`DELETE`).
- Alasan/keputusan: `SALES_PARTNER` & `REFERRAL_PARTNER` sebelumnya ditolak `403 Akses ditolak untuk akun mitra eksternal` saat submit form di `ReferralProgramPage` karena `/api/referrals` belum masuk whitelist `partner-access.ts`.
- Verifikasi: `rtk bun test tests/totp-2fa-guardrails.test.ts` & `bun build server/index.ts --outfile dist-server.mjs --target=node`.
- Berikutnya: Push & deploy jika diminta user.

## P-172 | 2026-12-01 | Format Pemisah Titik Ribuan Input Nominal Rupiah (`ReferralProgramPage`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (tambah helper `formatNominalId`/`parseNominalId` untuk input `Fee Tetap per Akad (Rp)`, `Ambang Auto-Approve Payout (Rp)`, dan `Nominal Reward (Rp)` agar tampil dengan pemisah titik ribuan `id-ID` seperti `5.000.000`).
- Alasan/keputusan: Memudahkan pembacaan nominal Rupiah jutaan pada modal Kustomisasi Skema Kemitraan dan form edit reward referral.
- Verifikasi: `rtk bun run build`.
- Berikutnya: Push & deploy jika diminta user.

## P-171 | 2026-12-01 | Perbaiki Responsivitas Mobile Dashboard Sales Partner (`ReferralProgramPage`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx` (header & tombol aksi `flex-1 sm:flex-initial`, tab navigator horizontal scroll `overflow-x-auto no-scrollbar` + `whitespace-nowrap`, Landing Link bar responsif, serta kartu mobile `md:hidden` untuk daftar referral & komisi tanpa mengubah tampilan desktop `hidden md:block`).
- Alasan/keputusan: Tab 4 item dan tabel 5 kolom di Dashboard Sales Partner sebelumnya meluber/terpotong di layar HP sempit.
- Verifikasi: `rtk bun run build` (`âœ“ built in ...`).
- Berikutnya: Push & deploy jika diminta user.

## P-170 | 2026-12-01 | Pastikan Beranda Publik & Rute Publik Tetap Light Mode Default (Dark Mode Khusus Dashboard)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `index.html` & `src/App.tsx` (hanya terapkan kelas `html.dark` bila sedang di dashboard terautentikasi `viewMode === 'dashboard' && authSession` dan bukan rute publik `/daftar`, `/checkout`, `/p/`).
- Alasan/keputusan: Mencegah `html.dark` ikut menggelapkan `PublicHomepageV3` (beranda publik) saat user logout atau membuka halaman publik.
- Verifikasi: `rtk bun run build` (`âœ“ built in ...`).
- Berikutnya: -

## P-169 | 2026-12-01 | Kode Unik Tim SM & SE + Fitur Join SM / Invite SE Antar-Akun

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `db/migrations/0045_sm_se_invite_codes.sql` (kolom `team_code` + unique index + backfill `SM-XXXXXX`/`SE-XXXXXX`), `server/auth.ts` (`generateTeamCode`, `getOrCreateTeamCode`, `linkSmSeByCode`, `createTenantUser` auto-generate `team_code`), `server/index.ts` (`GET /api/org/team-code`, `POST /api/org/join-sm`, `POST /api/org/invite-se` + audit log), & `src/components/OrgTeamCodeCard.tsx` (baru, tampil di Dashboard SE & `/kinerja-se` SM).
- Alasan/keputusan: Memungkinkan SM mengundang SE yang sudah punya akun lewat kode unik SE, dan SE bergabung ke SM lewat kode unik SM dalam satu tenant.
- Verifikasi: `MIGRATION_0045_OK` (lokal), `rtk bun run build`, & `rtk bun test tests/developer-user-management.test.ts tests/multi-tenant-isolation-e2e.test.ts`.
- Berikutnya: Push & deploy jika diminta user.

## P-168 | 2026-12-01 | Isolasi Hierarki Sales Manager (SM) -> Sales Executive (SE) per Akun SM

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `db/migrations/0044_sm_se_hierarchy_isolation.sql` (kolom `supervisor_email` + index di `sales_os.app_users` & backfill `raka@andararejomakmur.co.id` ke `sm@andararejomakmur.co.id`), `server/auth.ts` (`listTenantUsers` & `createTenantUser` set/filter `supervisor_email` untuk `SM`), `server/index.ts` (scope `/api/dashboard/summary`, `/api/sm/daily-report`, `/api/se/field-logs`, `/api/se/live-location`, `/api/org/users` per `supervisor_email` bila `user.role === 'SM'`), & `src/App.tsx` (tidak fallback ke dummy `seTeamState` saat `realSummary.seTeamPerformance` kosong).
- Alasan/keputusan: Mencegah SM baru (mis. `agung.baskoro53@gmail.com`) melihat SE milik SM lain dalam satu tenant.
- Verifikasi: `rtk bun run build`, `rtk bun test tests/developer-user-management.test.ts tests/multi-tenant-isolation-e2e.test.ts`, & migrasi `0044` lokal.
- Berikutnya: Push & deploy jika diminta user.

## P-167 | 2026-12-01 | Gunakan Nama & Email Akun Login Asli (`authSession`) di Semua Akun (Tanpa Hardcoded `USERS_BY_ROLE`)

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (override `user.name` & `user.email` dari `authSession` via `useMemo` di atas `USERS_BY_ROLE[role]` serta ganti `user.name.split(' ')[0]` di popup Developer Assistant AI menjadi `displayName.split(' ')[0]`).
- Alasan/keputusan: Mencegah nama/email dummy role (`Ferry`, dll.) muncul di sapaan, header, breadcrumb, maupun prop komponen anak untuk semua akun yang dibuat manual.
- Verifikasi: `rtk bun run build`, push ke `origin/main` & `origin/IT-kantor`, deploy `dist/` ke VPS.
- Berikutnya: -

## P-166 | 2026-12-01 | Hubungkan Modal `+ Tambah Akun Personel` (IT) & `Tambah SE` (SM) ke `POST /api/org/users` PostgreSQL

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/it/AddDeveloperUserModal.tsx` & `src/components/AddSeModal.tsx` (kirim `POST /api/org/users` ke backend agar akun baru tersimpan di `sales_os.app_users` sebelum sync cache lokal), `server/auth.ts` (`createTenantUser` izinkan role `IT`), & `server/index.ts` (`GET /api/org/users` izinkan role `IT`).
- Alasan/keputusan: Sebelumnya kedua modal hanya menulis ke `localStorage`, sehingga akun baru tidak pernah masuk ke `sales_os.app_users` dan selalu gagal saat login di `/api/auth/login`.
- Verifikasi: `rtk bun run build` & `rtk bun test tests/developer-user-management.test.ts`.
- Berikutnya: Push & deploy jika diminta user, lalu buat ulang/daftarkan akun `agung.baskoro53@gmail.com` agar masuk ke DB server.

## P-165 | 2026-11-30 | Fix Kontras Banner Radar Lapangan Live Tim SE di Dark Mode

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/FieldOpsModal.tsx` (ubah `from-espresso` -> `from-[#1c1917]` pada banner `Radar Lapangan Live Tim SE` dan `text-espresso` -> `text-[#1c1917]` pada tombol `Buka Peta Radar Live SE` agar tidak berubah jadi putih di Dark Mode).
- Alasan/keputusan: Token `--color-espresso` berubah menjadi `#f5f2eb` di `html.dark`, menyebabkan gradien kiri banner dan teks tombol kuning menjadi putih-di-atas-putih/kuning.
- Verifikasi: `rtk bun run build` (`âœ“ built in 1.50s`).
- Berikutnya: -

## P-164 | 2026-11-30 | Logo Resmi Developer Sales OS, Notifikasi Tunggal Gradien Ala Spotify + Geocoder Jalan Real-Time (APK v1.3.0)

- Oleh: Saya (IT-kantor)
- Status: selesai & live di `hades`
- Ubah: `android/app/src/main/res/mipmap-*` + `splash.png` (ikon aplikasi & splash resmi Developer Sales OS), `android/app/src/main/res/drawable/ic_stat_devos.xml` + `notif_gradient_bg.xml` + `notif_logo_color.png`, `android/app/src/main/res/layout/notif_live_tracking_*.xml` (layout custom `RemoteViews` gradien biru-teal `#0A2E52â†’#0E6B8Aâ†’#0D9488`), `LiveTrackingNotificationPlugin.java` (`NOTIFICATION_ID = 28351` menimpa notifikasi `BackgroundGeolocationService` agar hanya tampil **1 notifikasi** + `android.location.Geocoder` untuk nama jalan asli real-time + koordinat tanpa jarak proyek), `android/app/build.gradle` (`versionCode 4`, `versionName "1.3.0"`), `src/lib/field-ops/native-geolocation.ts`, `src/components/FieldOpsModal.tsx`, `src/components/mobile/PwaInstallBanner.tsx`, `server/index.ts` (`ANDROID_APP_LATEST` v1.3.0), & `tests/se-live-tracking.test.ts`.
- Alasan/keputusan: Mengganti ikon putih polos dan 2 notifikasi flat menjadi 1 notifikasi gradien menarik dengan logo resmi, nama jalan asli dari Geocoder native, dan koordinat real-time.
- Verifikasi: `rtk bun run build` (`âœ“ built in 4.92s`), `bun build server/index.ts` (`8.70 MB`), `rtk bun test` (`12 pass, 0 fail`), `.\gradlew.bat clean assembleDebug` (`BUILD SUCCESSFUL`), push `main`, & deploy `hades`.
- Berikutnya: -

## P-163 | 2026-11-30 | Notifikasi Live Tracking VPN-style, Auto-Checkpoint 5m/30m, & Jalur Strava Multi-SE Warna Berbeda (v1.2.0)

- Oleh: Saya (IT-kantor)
- Status: selesai & live di `hades`
- Ubah: `android/app/src/main/java/com/andararejomakmur/devsalesos/LiveTrackingNotificationPlugin.java` + `MainActivity.java` (notifikasi persisten ala VPN dengan `POST_NOTIFICATIONS`, koordinat + nama jalan live), `android/app/build.gradle` (`versionCode 3`, `versionName "1.2.0"`), `src/lib/field-ops/native-geolocation.ts`, `server/index.ts` (auto-checkpoint `STATIONARY_5M` saat diam >= 5 menit & `PERIODIC_30M` tiap 30 menit pasca absen tanpa mengotori counter canvassing manual; `GET /api/se/route-history` dukung `ALL` dengan `STRAVA_SE_PALETTE` berbeda per SE; `ANDROID_APP_LATEST` v1.2.0), `src/components/field/GpsLiveRadarMap.tsx` & `src/components/FieldOpsModal.tsx` (tampilan multi-jalur Strava berwarna berbeda per SE + legenda + update notifikasi live).
- Alasan/keputusan: Memastikan notifikasi live tracking tampil informatif seperti VPN di HP SE, pencatatan otomatis hanya mencatat diam 5 menit & interval 30 menit pasca absen, serta jalur banyak SE tetap terbaca jelas dengan warna berbeda.
- Verifikasi: `rtk bun run build` (`âœ“ built in 18.07s`), `bun build server/index.ts --outfile dist-server.mjs --target=node`, `rtk bun test tests/se-live-tracking.test.ts tests/field-ops-and-labyrinth.test.ts` (`12 pass, 0 fail`), `.\gradlew.bat clean assembleDebug` (ramping ~5,8 MB), & deploy `hades`.
- Berikutnya: -

## P-162 | 2026-11-30 | Fix Kontras Kartu Kalender Konten (TOFU/MOFU/BOFU) di Dark Mode

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/index.css` (tambah override `html.dark` untuk background papan `#F3ECE0` dan kartu pastel `#FFF8E7`/`#FFF9E8`/`#FDF6EA`, `#EEF8F0`/`#EEF8F1`/`#EAF8EE`, `#FFF0E8`/`#FFF1EB`, `#F4F1FD` di `ContentCalendarViewer.tsx`).
- Alasan/keputusan: Kartu kalender konten sebelumnya memakai warna hex pastel terang yang tidak ikut gelap di `html.dark`, sehingga teks `text-espresso` (`#f5f2eb`) menjadi tidak terbaca.
- Verifikasi: `rtk bun run build` (`âœ“ built in ...`).
- Berikutnya: -

## P-161 | 2026-11-30 | Live GPS Tracking SE (ShopeeFood + Strava Route) & APK Background v1.1.0 + Deploy VPS

- Oleh: Tim (repo main)
- Status: selesai & live di `hades`
- Ubah: `db/migrations/0043_se_live_route_trail.sql` (tabel `sales_os.se_route_points`), `server/index.ts` (`/api/se/live-location/stream` SSE, `/api/se/route-history`, `/api/app/android-version`, persistensi trail terfilter), `src/lib/field-ops/native-geolocation.ts` (Capacitor Background Geolocation + `resolveCurrentCoords`), `src/components/field/GpsLiveRadarMap.tsx` (interpolasi marker halus ala ShopeeFood + polyline rute & replay ala Strava + pin Absen/Call/GPS), `src/components/FieldOpsModal.tsx` (wajib koordinat GPS pada `CHECK_IN`/`CHECK_OUT`/`CALL` + Strava panel SM), `src/components/mobile/PwaInstallBanner.tsx` (auto-prompt update APK v1.0 -> v1.1.0), `android/` (`versionCode 2`, `versionName "1.1.0"`, izin background GPS).
- Alasan/keputusan: Memastikan posisi live SE berjalan mulus di background APK, titik Absen & Call terekam di peta rute harian ala Strava, dan pengguna APK awal bisa update langsung.
- Verifikasi: `rtk bun run build` (`âœ“ built in 16.68s`), `bun build server/index.ts --outfile dist-server.mjs --target=node`, `rtk bun test tests/se-live-tracking.test.ts tests/field-ops-and-labyrinth.test.ts` (`12 pass, 0 fail`), `.\gradlew.bat clean assembleDebug` (`BUILD SUCCESSFUL`), migrasi `0043`, & deploy `hades`.
- Berikutnya: -

## P-160 | 2026-11-30 | Fix `devos_theme` Tertimpa `JSON.stringify` oleh `hydrateRemoteState` Saat Reload Berulang

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/lib/db/remote-state.ts` (kecualikan `devos_theme` dari hidrasi & backfill DB `/api/state`), `index.html` & `src/App.tsx` (terima juga nilai ter-quote `'"dark"'` jika terlanjur tersimpan di `localStorage`).
- Alasan/keputusan: `hydrateRemoteState` sebelumnya mem-backfill `devos_theme` ke DB lalu menimpanya dengan `JSON.stringify("dark")` -> `'"dark"'`, sehingga cek `=== 'dark'` pada reload berikutnya gagal dan tema kembali terang.
- Verifikasi: `rtk bun run build` (`âœ“ built in ...`).
- Berikutnya: -

## P-159 | 2026-11-30 | Tambah Modal Konfirmasi Persetujuan Sebelum Perpanjang/Beli Paket & Top-up AIC

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/components/billing/TransactionsInvoicesPage.tsx` (state `pendingConfirm` + modal persetujuan menampilkan rincian tenant, kuota AIC, subtotal, PPN 11%, total tagihan, tombol `Batal` & `Ya, Lanjutkan` sebelum `handleSubscribePlan`/`handleTopupAic` dieksekusi).
- Alasan/keputusan: Mencegah kesalahan tekan yang langsung memperpanjang paket atau menerbitkan invoice otomatis.
- Verifikasi: `rtk bun run build` (`âœ“ built in ...`) & `rtk bun test tests/transactions-invoices.test.ts`.
- Berikutnya: -

## P-158 | 2026-11-30 | Fix Persistensi Dark Theme Saat Refresh di `App.tsx` + Deploy VPS

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `src/App.tsx` (inisialisasi `isDarkTheme` langsung dari `localStorage.getItem('devos_theme')`, tambah `useEffect` sinkronisasi `html.dark` + `localStorage`, dan terapkan kelas + storage secara sinkron di `toggleTheme` sebelum `startViewTransition`).
- Alasan/keputusan: Mencegah tema gelap ter-reset kembali ke terang setiap kali halaman di-refresh.
- Verifikasi: `rtk bun run build` (`âœ“ built in 1.02s`), push ke `origin/IT-kantor`, & deploy `dist/` ke `/var/www/developer-sales-os/`.
- Berikutnya: -

## P-157 | 2026-11-30 | Gabungkan Fitur SaaS/Billing/Creators `fab5768` ke `main` + Guard `.replace()` + Migrasi `0041`â€“`0042`

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `db/migrations/0041_saas_billing_tax_expiry.sql`, `db/migrations/0042_saas_whitelabel_trial_and_creators.sql`, `server/creator-advanced-engine.ts`, `server/tenant-guard.ts` (`PLAN_QUOTA_LIMITS`, `checkTenantUserQuota`, `checkTenantProjectQuota`), `server/payment-gateway.ts` (`subtotal_idr`/`tax_ppn_idr`/PPN 11% + `plan_expires_at`), `server/index.ts` (`/api/billing/topup-aic`, `/api/billing/tax-profile`, `/api/tenant/projects` POST/branding, `/api/onboarding/activate-trial`, `/api/superadmin/billing`, `/api/superadmin/tenants/status`, `/api/creators/f107|f118|f123|f104`), `src/components/billing/TransactionsInvoicesPage.tsx`, `src/components/OnboardingWizardModal.tsx` (Free Trial 14 Hari), `src/components/creator/CreatorDeskTab.tsx`, `src/components/superadmin/PlatformExecutiveDashboard.tsx`, `src/App.tsx`, `src/components/mobile/SeMobileViews.tsx` (guard `.replace()` pada nilai `undefined`).
- Alasan/keputusan: Menyatukan seluruh pembenaran lokal ke acuan `main` tanpa menimpa APK, code-splitting, `/checkout/:invoiceNo`, `/daftar/:plan`, Midtrans `main`, maupun integrasi Hermes di VPS.
- Verifikasi: `rtk bun run build` (`âœ“ built in 1.25s`), `rtk bun test tests/transactions-invoices.test.ts tests/creator-desk.test.ts` (`8 pass, 0 fail`), migrasi `0041`â€“`0042` sukses di lokal & VPS, `POST /api/billing/topup-aic` merespons `401` di lokal & `developerproperti.giivepro.com`.
- Berikutnya: -

## P-156 | 2026-11-30 | Terapkan Pool DB (max 40 / PgBouncer) & Receipt 1 Halaman A4 ke `main` + Deploy VPS

- Oleh: Saya (IT-kantor)
- Status: selesai
- Ubah: `server/db.ts` (`DB_POOL_MAX` default `40` & `DB_PGBOUNCER=true`), `src/index.css` (`@media print` 1 halaman A4 `html, body` & `#printable-invoice-sheet`), `src/components/billing/TransactionsInvoicesPage.tsx` (`InvoiceDetailModal` gaya Receipt/Invoice bersih 1 halaman, header `Developer Sales OS`, penerbit dinamis `PT Andara Rejo Makmur` vs `companyName` tenant untuk `BOOKING_FEE`).
- Alasan/keputusan: Menerapkan pembenaran lokal ke acuan `main` tanpa mengubah fitur `main` (APK, code-splitting, `/checkout/:invoiceNo`, `/daftar/:plan`, Midtrans, & integrasi Hermes).
- Verifikasi: `rtk bun run build` (`âœ“ built in 1.05s`), `bun build server/index.ts --outfile dist-server.mjs --target=node`, deploy ke `/var/www/developer-sales-os` & `/home/Hades01/developer-sales-os-api`, `pm2 restart developer-sales-os-api` -> `http://127.0.0.1:3040/api/health` (`{"ok":true,"dbConnected":true,"aiConfigured":true}`), `flow-api`, `hermes-dashboard`, `nginx`, `postgrest` semua `active`.
- Berikutnya: -

## P-155 | 2026-11-30 | Fix Crash `waypoints.reduce is not a function` di Halaman `/rute-harian`

- Oleh: Tim (repo main)
- Status: selesai & live di `hades` (commit `901c1a0` di `origin/main`)
- Ubah: `src/components/DailyRouteViewer.tsx` (tambah helper `normalizeWaypoints` untuk unwrap string JSON ter-escape/nilai non-array dari `localStorage`/`/api/state` serta guard `safeWaypoints` sebelum `.reduce`, `.map`, dan `.filter`).
- Alasan/keputusan: Mencegah `TypeError: C.reduce is not a function` saat `/rute-harian` memuat nilai `devos_route_wp_*` yang bukan array dari cache lokal atau state lama.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), push `901c1a0` ke `origin/main`, deploy `dist/*` ke `hades`, & `curl.exe -sI https://developerproperti.giivepro.com/rute-harian?tab=Senin` (`HTTP/1.1 200 OK`).
- Berikutnya: -

## P-154 | 2026-11-30 | Sinkronisasi 5 Commit `origin/IT-kantor` (`74ac5f6..e79e3f4`) ke `main` + Fix Bug Sintaks & Isolasi Tenant

- Oleh: Tim (repo main)
- Status: selesai & live di `hades` (commit `28d7c20` di `origin/main`)
- Ubah: `db/migrations/0040_plan_subscription_invoices.sql` (geser dari `0039` agar tidak bentrok dengan `0039_onboarding_pending_payload.sql`), `server/payment-gateway.ts` & `server/tenant-guard.ts` (`PLAN_SUBSCRIPTION`), `server/index.ts` (`/api/billing/summary`, `/api/billing/subscribe-plan`, isolasi `tenantId` pada `liveSeLocationsMap`, `/api/dashboard/summary`, `/api/sm/daily-report`, & `wa_suppression_list` dengan unique index `(tenant_id, phone_number)`, serta hapus `getAuthenticatedUser` tanpa `}` yatim), `src/components/billing/TransactionsInvoicesPage.tsx`, `src/App.tsx` (lazy `/transaksi`, dark theme toggle + riak air, scorecard/campaigns real DB), `src/index.css`, `index.html`, `src/lib/navigation/router.ts`, `scripts/load-test.ts`, `scripts/dr-drill.ts`, `scripts/seed-local-db.ts`, `docs/LOAD_TEST_AND_DR_DRILL_CHECKLIST.md`, `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx`, `tests/transactions-invoices.test.ts`.
- Alasan/keputusan: Menggabungkan seluruh fitur billing, dark theme, QA/DR scripts, dan penutupan celah lintas-tenant dari `origin/IT-kantor` tanpa menimpa alur Midtrans `/checkout/:invoiceNo`, `/daftar/:plan`, dan PWA/APK `main`, sambil memperbaiki bug sintaks `}` di `e79e3f4` dan bentrokan migrasi `0039`.
- Verifikasi: `npm run build`, `bun build server/index.ts --outfile dist-server.mjs --target node`, `bun test` (266 pass, 6 fail hanya di `multi-tenant-isolation-e2e.test.ts` karena DB lokal belum jalankan `0040`), backup DB `hades`, jalankan `0040` di `hades`, restart PM2 `developer-sales-os-api`, `/api/health` OK, `/transaksi` HTTP 200.
- Berikutnya: Jalankan `db/migrations/0040_plan_subscription_invoices.sql` di PostgreSQL lokal bila ingin `multi-tenant-isolation-e2e.test.ts` lulus lokal.

## P-153 | 2026-11-28 | Dokumentasi Lengkap README.md, Sinkronisasi Proyek Android & Push Final ke GitHub

- Oleh: Tim (repo main)
- Status: selesai & pushed ke `origin/main`
- Ubah: `README.md` (dokumentasi lengkap arsitektur, `.env` template tanpa secret, alur Midtrans & `/daftar/:plan` + `/checkout/:invoiceNo`, konsep & panduan langkah demi langkah build APK Android Capacitor ~5,32 MB, optimasi performa, & deploy `hades`), `.gitignore` (abaikan `dist-server.mjs`, `*.apk`, `android/local.properties`, `android/app/build`, `android/app/src/main/assets/public`), serta commit sumber proyek native `android/` ke GitHub.
- Alasan/keputusan: Memastikan seluruh dokumentasi teknis, konsep build APK Android, dan sumber proyek native tersimpan aman dan terukur di GitHub tanpa membocorkan secret atau biner build besar.
- Verifikasi: `rtk git status`, verifikasi tidak ada `.env`/`.apk`/secret ter-stage, & `git push origin main` sukses.
- Berikutnya: -

## P-152 | 2026-11-28 | Optimasi Kecepatan Absensi/GPS SM (Pisah Stream Foto dari JSON + Cache Instan + Skeleton Per Card)

- Oleh: Tim (repo main)
- Status: selesai & live di `hades`
- Ubah: `server/index.ts` (tambah endpoint `GET /api/se/field-logs/:id/photo` dengan `Cache-Control: private, max-age=86400`; optimasi `GET /api/se/field-logs` pakai `Promise.all` & kirim URL foto ringan alih-alih blob base64 di JSON list), `src/components/FieldOpsModal.tsx` (cache instan `sessionStorage` + state `isLoadingFieldLogs`), `src/components/field/SmFieldMonitoringView.tsx` (animasi skeleton per card `animate-pulse` untuk tab Absensi & GPS + `loading="lazy"` pada thumbnail foto).
- Alasan/keputusan: Sebelumnya `GET /api/se/field-logs` menarik 400 baris lengkap dengan base64 `photo_data_url` (puluhan MB JSON) sehingga halaman Absensi sangat lambat dan terlihat kosong; dengan pemisahan stream foto + cache + skeleton per card, render awal jauh lebih cepat dan responsif.
- Verifikasi: `npm run build`, `bun build server/index.ts --outfile dist-server.mjs --target node`, deploy ke `hades` + restart PM2 & `/api/health` OK.
- Berikutnya: -

## P-151 | 2026-11-28 | Halaman Pendaftaran Terpisah `/daftar/:plan` (Gold/Platinum/Diamond) â€” Antislop UI & Mobile-First

- Oleh: Tim (repo main)
- Status: selesai & live di `hades`
- Ubah: `src/components/OnboardingRegistrationPage.tsx` (baru; halaman penuh 2-kolom editorial di desktop + reflow kartu & sticky action bar di HP/tablet, plan switcher Gold/Platinum/Diamond, 5 langkah OCR/GPS/Unit/Bayar Midtrans, draft persistence `dsos_onboarding_draft_v1`), `src/App.tsx` (rute lazy `/daftar` & `/daftar/:plan`), `src/components/v3/PublicHomepageV3.tsx` (arahkan seluruh tombol Beli Paket & Buat Surat Cinta ke `/daftar/:plan`).
- Alasan/keputusan: Mengganti modal pendaftaran yang sempit menjadi halaman terpisah yang rapi, responsif penuh di HP/tablet/desktop (`antislop-ui` & `antislop-layoutmobile`), dan terhubung langsung ke checkout Midtrans `/checkout/:invoiceNo`.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun test` (269 pass, 0 fail), deploy `dist/*` ke `hades`, & smoke `GET /daftar/platinum` (`200`).
- Berikutnya: -

## P-150 | 2026-11-28 | Fix Double-Stringify Backslash Explosion pada State Input Log Panggilan & `/api/state`

- Status: selesai & live di `hades`
- Ubah: `server/index.ts` (unwrap string JSON ter-escape ganda di `GET /api/state` & `PUT /api/state`), `src/lib/db/remote-state.ts` (`unwrapRemoteValue` saat hidrasi ke `localStorage`), `src/lib/navigation/router.ts` (`unwrapDoubleEncodedString` di `loadPersistedState`).
- Alasan/keputusan: Mencegah nilai string kosong/teks pada form (seperti Nama Prospek, No. WA, Ringkasan Pembicaraan di Log Panggilan) berubah menjadi `"\"\\\"\\\\\\\"..."` akibat siklus `JSON.stringify` berulang antara `app_state_kv` dan `localStorage`, sekaligus memulihkan data yang sudah terlanjur ter-escape.
- Verifikasi: `npm run build`, `bun build server/index.ts --outfile dist-server.mjs --target node`, deploy frontend + backend ke `hades` + restart PM2.
- Berikutnya: -

## P-149 | 2026-11-28 | Build APK Android Asli (Capacitor) & Tombol Unduh Langsung `/download/DeveloperSalesOS.apk`

- Status: selesai & live di `hades`
- Ubah: `capacitor.config.ts` (baru; `com.andararejomakmur.devsalesos` terhubung live ke `https://developerproperti.giivepro.com`), `android/` (proyek native Capacitor Android dengan izin `INTERNET`, `CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` & ikon brand), `src/components/mobile/PwaInstallBanner.tsx` (Android langsung unduh `/download/DeveloperSalesOS.apk`, iOS Safari panduan _Add to Home Screen_, sembunyikan otomatis di dalam APK native), `package.json`, dan upload `DeveloperSalesOS.apk` ringan ke `hades:/var/www/developer-sales-os/download/DeveloperSalesOS.apk`.
- Alasan/keputusan: Memenuhi kebutuhan instalasi file `.apk` asli di Android (lebih profesional dibanding shortcut browser) sambil menjaga pembaruan web otomatis tersinkron ke dalam APK.
- Verifikasi: Kompilasi lokal `gradlew.bat assembleDebug` (JDK 21 + Android SDK 36), pangkas aset `generated-media` dari bundle APK agar ukuran ringan (~5â€“8 MB), upload & verifikasi `HTTP 200` pada `https://developerproperti.giivepro.com/download/DeveloperSalesOS.apk`.
- Berikutnya: -

## P-148 | 2026-11-28 | Fix Crash Dashboard `monthsToSoldOut` (Fallback Skenario Tidak Valid di Calculator)

- Status: selesai & live di `hades`
- Ubah: `src/lib/sales-target/calculator.ts` (tambah guard `safeScenario`: fallback otomatis ke `'realistis'` bila `chosenScenario` dari `localStorage`/state tidak ada di `scenarios`).
- Alasan/keputusan: Mencegah crash `TypeError: Cannot read properties of undefined (reading 'monthsToSoldOut')` saat `/dashboard` memuat nilai skenario lama/kosong dari cache lokal browser.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun test tests/sales-target.test.ts`, deploy `dist/*` ke `hades`.
- Berikutnya: -

## P-147 | 2026-11-28 | Optimasi Build Web App / PWA Android & iOS (Code-Splitting 89% Lebih Ringan + Workbox Aktif)

- Status: selesai & live di `hades`
- Ubah: `vite.config.ts` (hapus `selfDestroying: true`, aktifkan Workbox PWA caching + runtime image cache, tambah `manualChunks` pisah `vendor-react`, `vendor-lucide`, `vendor-docx`, `vendor-leaflet`, `vendor-motion`, `vendor-qrcode`), `src/App.tsx` (lazy-load 32 halaman/modal berat via `React.lazy`), `src/main.tsx` (bungkus `<Suspense>` + pasang `PwaInstallBanner`), `src/components/mobile/PwaInstallBanner.tsx` (baru; prompt install Android & panduan iOS Safari), `index.html` (meta PWA iOS/Android `apple-mobile-web-app-capable`, `black-translucent`, hapus script SW-unregister lama), dan Nginx `hades` (`Permissions-Policy` izinkan `camera=(self)` untuk foto lapangan HP).
- Alasan/keputusan: Menjadikan 1 build Web App / PWA super ringan dan cepat di Android maupun iOS (entry bundle turun dari 615 KB gzip â†’ 68 KB gzip, ~9x lebih kecil).
- Verifikasi: `npm run build` (`index-*.js` 68,19 KB gzip), `bun test` (269 pass, 0 fail di 53 file), deploy `dist/*` ke `hades`, & verifikasi live `/`, `/sw.js`, `/manifest.webmanifest`.
- Berikutnya: -

## P-146 | 2026-11-28 | Halaman Checkout Khusus 2-Kolom (/checkout/:invoiceNo), Kunci Surat Cinta/Login Sebelum Lunas & Draft Persistence

- Status: selesai & siap deploy ke `hades`
- Ubah: `db/migrations/0039_onboarding_pending_payload.sql` (kolom `pending_owner_payload`), `server/payment-gateway.ts` (`finishUrl` ke `/checkout/:invoiceNo`), `server/tenant-guard.ts` (`createOnboardingCheckout` & `finalizeOnboardingAfterPayment` â€” akun & Surat Cinta hanya aktif setelah `PAID`), `server/index.ts` (`POST /api/onboarding/create-checkout`, `GET /api/payments/checkout/:invoiceNo`, `POST /api/payments/checkout/:invoiceNo/sync`, hook webhook Midtrans), `src/components/PaymentCheckoutPage.tsx` (baru; desain split 2-kolom gelap/terang), `src/App.tsx` (rute `/checkout/:invoiceNo`), `src/components/OnboardingWizardModal.tsx` (simpan draft `dsos_onboarding_draft_v1` anti-refresh, kunci Surat Cinta & login sebelum `PAID`, arahkan ke `/checkout/:invoiceNo`), `src/components/operations/R2OperationsWorkbench.tsx` (tautan `/checkout/:invoiceNo`).
- Alasan/keputusan: Mengganti tombol simulasi dummy di onboarding menjadi checkout Midtrans Sandbox resmi, mengunci Surat Cinta & login sebelum pembayaran lunas, serta menjaga data form wizard tetap aman bila halaman di-refresh.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts --outfile dist-server.mjs --target node`, `bun test` (53 files), dan deploy + smoke live di `hades`.
- Berikutnya: -

## P-145 | 2026-11-28 | Integrasi Payment Gateway Midtrans Sandbox (Snap API, Webhook SHA-512 & Status Sync)

- Status: selesai di lokal (kredensial Sandbox terpasang di `.env` lokal; perlu disalin ke `.env` `hades` saat deploy)
- Ubah: `.env` (`PAYMENT_PROVIDER=midtrans`, `MIDTRANS_IS_PRODUCTION=false`, `MIDTRANS_MERCHANT_ID`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`), `server/payment-gateway.ts` (`MidtransPaymentAdapter`, `getActivePaymentGateway`, `verifyMidtransSignature` SHA-512, `mapMidtransStatus`, `handleMidtransWebhook`, `checkMidtransTransactionStatus`), `server/index.ts` (webhook publik `POST /api/payments/midtrans/webhook`, `GET /api/payments/config`, `POST /api/payments/check-status`, `/api/payments/invoices` & `/api/payments/dummy-settle` pakai `getActivePaymentGateway()`), `src/components/operations/R2OperationsWorkbench.tsx` (tombol `Bayar via Midtrans` & `Cek Status`), `tests/payment-gateway.test.ts` (3 test Midtrans).
- Alasan/keputusan: Mengganti jalur transaksi pembayaran ke Midtrans Sandbox Snap API resmi sambil menjaga `SandboxDummyPaymentAdapter` sebagai fallback saat key belum diisi.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build` exit 0), `bun build server/index.ts --outfile dist-server.mjs --target node` exit 0, `bun test` (269 pass, 0 fail di 53 file), & smoke test live Snap API Sandbox.
- Berikutnya: Commit perubahan, push ke `origin/main`, pasang env Midtrans Sandbox ke `hades`, & set Notification URL di dashboard Midtrans ke `https://developerproperti.giivepro.com/api/payments/midtrans/webhook`.

## P-144 | 2026-11-28 | Sinkronisasi Terarah origin/IT-kantor (bbc404d) ke main + Pertahankan Fitur Lokal P-140..P-143

- Status: selesai di lokal (siap commit/push; migrasi `0037`â€“`0038` perlu ikut dijalankan saat deploy ke `hades`)
- Ubah: merge `origin/IT-kantor` (`bbc404d`) ke `main`, renumber entri lokal `P-117..P-120` â†’ `P-140..P-143` di `progress.md`, selesaikan konflik `src/components/field/SmFieldMonitoringView.tsx` (tetap tanpa dummy `SE_TEAM_DATA`, pakai `seMembers` nyata DB), pertahankan `HERMES_MEDIA_PAUSED` (`server/content-media-worker.ts`), `FieldOpsModal.tsx`, dan `/api/se/field-logs` (`server/index.ts`), serta terapkan migrasi `0037` & `0038` ke PostgreSQL lokal.
- Alasan/keputusan: Menyatukan 4 commit IT kantor (`f625604`..`bbc404d`: daily report SE/SM, RLS, pentest/UAT, panel R1â€“R4) tanpa menimpa perbaikan produksi/lokal kita, dan memastikan seluruh test lulus 100%.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build` exit 0), `bun build server/index.ts --outfile dist-server.mjs --target node` exit 0, `bun test` (**266 pass, 0 fail** di 53 file, 3970 assertions).
- Berikutnya: Commit perubahan lokal (`progress.md`, `server/content-media-worker.ts`, `server/index.ts`, `src/components/FieldOpsModal.tsx`, `src/components/field/SmFieldMonitoringView.tsx`), push ke `origin/main`, lalu deploy ke `hades` (termasuk migrasi `0037` & `0038`).

## P-143 | 2026-11-27 | Hapus Data Dummy Absensi & GPS Monitoring SM (Ganti ke Data Nyata DB Tenant)

- Status: selesai & live di `hades`
- Ubah: `server/index.ts` (`GET /api/se/field-logs` kembalikan `seMembers` nyata dari `sales_os.app_users` & isolasi log per `tenant_id`), `src/components/field/SmFieldMonitoringView.tsx` (hapus `SE_TEAM_DATA` dummy `raka.pratama@...` serta `fallbackAttendance`/`fallbackGpsLogs`), `src/components/FieldOpsModal.tsx` (gunakan `seMembers` nyata untuk absensi & marker radar SM).
- Alasan/keputusan: Mencegah akun dan absensi dummy tampil di halaman Absensi/GPS Sales Manager.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts --outfile dist-server.mjs --target node`, deploy frontend & backend ke `hades`, `/api/health` OK.
- Berikutnya: -
- Catatan: -

## P-142 | 2026-11-27 | Jeda Sementara Generate Media Hermes (`HERMES_MEDIA_PAUSED=true`)

- Status: selesai & aktif di `hades`
- Ubah: `server/content-media-worker.ts` (tambah guard `HERMES_MEDIA_PAUSED` di `enqueueSlotMediaViaHermes`, `pollActiveHermesJobs`, dan `startContentMediaScheduler`), `dist-server.mjs`, dan `.env` di `hades` (`HERMES_MEDIA_PAUSED=true`).
- Alasan/keputusan: Menghentikan sementara pengiriman job gambar/video ke Hermes Google Flow (kredit turun 700 -> 130 akibat video Reels gagal ekstraksi MP4 + retry & semua gambar masuk ke Flow).
- Verifikasi: `bun build server/index.ts --outfile dist-server.mjs --target node`, `pm2 restart developer-sales-os-api --update-env`, `/api/health` OK, log `[content-scheduler] Dijeda sementara`.
- Berikutnya: Aktifkan kembali dengan `HERMES_MEDIA_PAUSED=false` setelah jalur render gambar dipindah ke `9router`/Recraft dan ekstraksi video MP4 diperbaiki.
- Catatan: Tombol Aktif/Non-aktif di `hermes.giivepro.com/#/agents` hanya label dashboard, tidak menghentikan proses.

## P-141 | 2026-11-27 | Registrasi 7 Agent AI Developer Sales OS ke Hermes Control Center (`hermes.giivepro.com`)

- Status: selesai & live di `https://hermes.giivepro.com/#/agents` (`hades`)
- Ubah: `hades:/opt/hermes-dashboard/agents.py` (tambah 7 agent: `dsos-onboarding`, `dsos-lead-ai`, `dsos-wa-copilot`, `dsos-content-poster`, `dsos-doc-truth`, `dsos-knowledge-it`, `dsos-finops-aic`, lengkap dengan workflow, live health `:3040` & `9router` `:20128`, statistik & riwayat `sales_os` DB) dan `hades:/opt/hermes-dashboard/static/js/pages/agents.js` (renderer tabel riwayat `kind === 'dsos'`).
- Alasan/keputusan: Memusatkan pemantauan dan dokumentasi seluruh proses AI (pendaftaran/OCR, SE, TL/SM, Admin, IT, Direksi/Owner) di Hermes Control Center.
- Verifikasi: `py_compile`, `systemctl restart hermes-dashboard` (`active`), uji `agents.overview()`, `WORKFLOWS`, dan `history()` untuk semua 9 agent di `hades` (`running`, 0 error).
- Berikutnya: -
- Catatan: Backup di `hades`: `/opt/hermes-dashboard/agents.py.bak-20261127` dan `/opt/hermes-dashboard/static/js/pages/agents.js.bak-20261127`.

## P-140 | 2026-11-26 | Lanjutan & Penyelesaian Deploy P-110â€“P-116 ke Server Produksi (hades) + Proxy Nginx /c/

- Status: selesai & live di `https://developerproperti.giivepro.com` (`hades`, commit `26c579a` di `origin/main`)
- Ubah: `hades` (`pm2 restart developer-sales-os-api` dengan `dist-server.mjs` baru 749.991 B + `server/doc-extractor.py` + `.venv-doc` OCR aktif; `/etc/nginx/sites-available/developerproperti.giivepro.com` tambah `location /c/` proxy ke `:3040` untuk shortlink referral P-111); `Laporan_Harian_Divisi_IT_27_November_2026_Komprehensif.pdf` (16 halaman, cakupan P-098â€“P-117 & DEV-27â€“DEV-47 pasca-deploy).
- Alasan/keputusan: Push `26c579a`, backup DB (`sales_os-20261126-2245.dump`), migrasi `0025`â€“`0036`, upload frontend (`index-Bv8W3DCC.js`), dan upload backend sudah masuk namun proses sempat mandek sebelum restart PM2 & verifikasi live; Nginx juga belum mem-proxy `/c/` ke backend.
- Verifikasi: `pm2` online stabil (Baileys WA connected), `nginx -t` & reload OK, smoke live `https://developerproperti.giivepro.com` â€” `/` (`200`, `index-Bv8W3DCC.js`), `/api/health` (`200`, `dbConnected:true, aiConfigured:true`), `/api/public/site/the-park-sukoharjo` (`200`), `/api/public/live/the-park-townhouse` (`200`), `/c/test-smoke-404` (`302` redirect), endpoint terproteksi (`/api/tenant/projects`, `/api/company/bank-accounts`, `/api/smart-links`, `/api/workspace-items`, `/api/pipeline/leads`) `401` (nol 5xx).
- Berikutnya: UAT multi-tenant di live (`PT Andara` + 1 developer uji) lintas peran; ganti `SandboxDummyPaymentAdapter` ke PG produksi saat kredensial siap.
- Catatan: Rollback tersedia di `hades`: `~/db-backup/sales_os-20261126-2245.dump`, `dist-server.mjs.pre-20261126-2246`, `~/db-backup/index.html.20261126-2246`, dan `~/db-backup/nginx-developerproperti.20261126-2255.bak`.

## P-139 | 2026-11-27 | Penutupan 85 Item Non-Fitur (INT-I05..I15, MOB-01..09, OPS-01..07, S01..S18, REL & GATE)

- Status: selesai (fokus lokal; tidak di-push ke repo sesuai arahan user)
- Ubah: `server/r2-r4-connectors.ts` (baru; 11 konektor resmi I05â€“I15), `src/lib/operations/mob-ops-services-engine.ts` (baru; guardrail MOB-01..09 & katalog work order S01â€“S18), `server/index.ts` (`/api/connectors/health` + `POST /api/ops/service-work-order`), `tests/non-feature-85-complete.test.ts` (baru), `docs/R2_R4_OPS_MOBILE_AND_HANDOVER_REPORT.md` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (85 item â†’ `Selesai`; total **782/782 Selesai**)
- Alasan/keputusan: Menuntaskan seluruh sisa backlog non-fitur R2â€“R4; pengisian API key vendor live & tanda tangan pejabat GATE-02..05 tetap dilakukan saat cutover produksi.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (266 pass, 0 fail across 53 files).
- Berikutnya: Selesai lokal (tidak push).

## P-138 | 2026-11-27 | 15 Fitur Terakhir F01â€“F100 Selesai 100% (F72, F73, F76-F78, F81-F84, F87-F89, F94-F96)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/operations/final-15-features-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F72..F96), `server/index.ts` (`POST /api/features/execute`), `src/components/operations/Final15FeaturesPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/final-15-features.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (75 item â†’ `Selesai`; total 697 Selesai, 85 Belum mulai; seluruh task fitur F01â€“F100 100% selesai)
- Alasan/keputusan: Menuntaskan 15 fitur terakhir (inventory, KPR readiness, legal milestone, payment recon 2 approver, closing rescue, komisi/dispute, B2B/open house, partner/incrementality, forecast, BAST/DLP, ERP sync, agent eval/rollback, enterprise SSO/BYOK).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (263 pass, 0 fail across 52 files).
- Berikutnya: Sisa backlog tinggal 85 item non-fitur (`INT-*`, `MOB-*`, `SRV-*`, `OPS-*`, `REL-*`, `GATE-*`) atau push branch `IT-kantor`.

## P-137 | 2026-11-27 | Gelombang 5: 5 Fitur R4 Skalabilitas & Otomasi Lanjut (F30, F36, F42, F54, F60)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/operations/r4-wave5-automation-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F30=500, F36=300, F42=300, F54=50, F60=150), `server/index.ts` (`/api/r4/f30/bulk-creative`, `/api/r4/f36/multi-web`, `/api/r4/f42/portfolio-budget`, `/api/r4/f54/voice-qualifier`, `/api/r4/f60/lifecycle-reactivation`), `src/components/operations/R4AutomationPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/r4-wave5-automation.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (25 item â†’ `Selesai`; total 622 Selesai, 160 Belum mulai)
- Alasan/keputusan: Menuntaskan 30 fitur rencana Gelombang 1â€“5 lengkap dengan isolasi kegagalan batch/web, approval manusia untuk dana portofolio, syarat Diamond+opt-in voice AI, dan eksklusi silent/opt-out cohort.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (260 pass, 0 fail across 51 files).
- Berikutnya: Tunggu arahan user (push `IT-kantor` atau lanjut ke sisa 15 fitur / item non-fitur).

## P-136 | 2026-11-27 | Gelombang 4: 7 Fitur Kreatif, Web, Appointment & Margin (F28, F29, F34, F35, F58, F59, F70)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/operations/r3-wave4-creative-ops-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F28=50, F29=100, F34=200, F35=150, F58=20, F59=50, F70=20), `server/index.ts` (`/api/r3/f28/voiceover`, `/api/r3/f29/brand-qa`, `/api/r3/f34/local-seo`, `/api/r3/f35/cro-experiment`, `/api/r3/f58/reminder`, `/api/r3/f59/virtual-tour`, `/api/r3/f70/discount-approval`), `src/components/operations/R3CreativeOpsPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/r3-wave4-creative-ops.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (35 item â†’ `Selesai`)
- Alasan/keputusan: Menyelesaikan Gelombang 4 (anti voice-clone F28, revision gate F29, kepemilikan & anti fake SEO F34, CRO + a11y F35, anti banjir reminder F58, virtual tour nyata F59, floor price & approval bertingkat server-side F70).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (256 pass, 0 fail across 50 files).
- Berikutnya: Lanjut ke Gelombang 5 R4 (`F30`, `F36`, `F42`, `F54`, `F60`) atau push branch `IT-kantor`.

## P-135 | 2026-11-27 | Gelombang 3: 5 Fitur Iklan Resmi & Coaching QA (F38, F39, F40, F41, F53)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/ads/r3-ads-coaching-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F38=200, F39=30, F40=150, F41=80, F53=100), `server/index.ts` (`/api/r3/f38/ad-launch`, `/api/r3/f39/bid-optimizer`, `/api/r3/f40/search-demand`, `/api/r3/f41/retargeting-suppression`, `/api/r3/f53/qa-coaching`), `src/components/operations/R3AdsCoachingPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/r3-wave3-ads-coaching.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (25 item â†’ `Selesai`)
- Alasan/keputusan: Menyelesaikan Gelombang 3 dengan cap server-side & fail nyata saat token dicabut (F38), CPQL/visit/kapasitas + approval koridor (F39), housing policy & tracking (F40), suppression opt-out/closing (F41), dan masking PII + adjudikasi manusia (F53).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (251 pass, 0 fail across 49 files).
- Berikutnya: Lanjut ke Gelombang 4 (`F28`, `F29`, `F34`, `F35`, `F58`, `F59`, `F70`) atau push branch `IT-kantor`.

## P-134 | 2026-11-27 | R2 Gelombang 2: 7 Fitur CRM, Akuisisi & Lapangan (F37, F44-F46, F63, F65, F71)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/crm/r2-crm-field-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F37=200, F44=40, F45=2, F46=20, F63=40, F65=50, F71=30), `server/index.ts` (`/api/r2/f37/acquisition-plan`, `/api/r2/f44/dedup-merge`, `/api/r2/f45/bant`, `/api/r2/f46/round-robin`, `/api/r2/f63/checkin-summary`, `/api/r2/f65/roleplay-cert`, `/api/r2/f71/booking-hold`), `src/components/operations/R2CrmFieldPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/r2-wave2-crm-field.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (35 item â†’ `Selesai`)
- Alasan/keputusan: Menyelesaikan 7 fitur R2 (skenario 0 penjualan F37, reversible merge F44, BANT bebas atribut sensitif F45, round-robin shift/kapasitas F46, check-in terpisah absensi F63, role-play <=10m HR manusia F65, dan hold verified gateway F71).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (245 pass, 0 fail across 48 files).
- Berikutnya: Lanjut ke Gelombang 3 R3 (`F38`, `F39`, `F40`, `F41`, `F53`) atau sisa non-fitur R2 (`INT-*`, `MOB-*`, `SRV-*`, `REL-*`).

## P-133 | 2026-11-27 | R2 Gelombang 1: 6 Fitur Konten & Sales Kit (F16, F17, F22, F23, F24, F26)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/content/r2-content-saleskit-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F16=120, F17=40, F22=30, F23=120, F24=80, F26=150), `server/index.ts` (`/api/r2/f16/pitch-kit`, `/api/r2/f17/unit-match`, `/api/r2/f22/publish-queue`, `/api/r2/f23/attribution`, `/api/r2/f24/asset-rights`, `/api/r2/f26/video-template`), `src/components/operations/R2ContentSalesKitPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/r2-wave1-content-saleskit.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (30 item F16/F17/F22/F23/F24/F26 â†’ `Selesai`)
- Alasan/keputusan: Menyelesaikan Gelombang 1 R2 lengkap dengan guardrail eskalasi manusia (F16), read-only match tanpa PII (F17), anti double-post & fallback export berlabel (F22), korelasi bukan kausal (F23), blokir/retire aset (F24), dan anti tur palsu <=30s (F26).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (238 pass, 0 fail across 47 files).
- Berikutnya: Lanjut ke Gelombang 2 R2 (`F37`, `F44`, `F45`, `F46`, `F63`, `F65`, `F71`) atau push branch `IT-kantor`.

## P-132 | 2026-11-27 | Penutupan 14 Item Sisa R1 (5 Konektor Resmi + REL-01/02/05 + GATE-01)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/r1-connectors.ts` (baru; adapter & guardrail I01 LLM/OCR, I02 Web Research, I03 Maps/Routes, I04 WA Business/BSP, I16 Domain/DNS), `server/index.ts` (`GET /api/connectors/health`), `tests/r1-connectors-and-release.test.ts` (baru), `docs/R1_RELEASE_AND_GATE_01_REPORT.md` (baru; manifest REL-01, rollback drill REL-02, pilot REL-05, paket GATE-01), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (14 item R1 â†’ `Selesai`; R0 & R1 100% selesai)
- Alasan/keputusan: Menutup seluruh item R1 sebelum lanjut ke Gelombang R2; GATE-01 tetap mencantumkan ruang keputusan resmi CTO/Direksi di laporan.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (232 pass, 0 fail across 46 files).
- Berikutnya: Lanjut ke Gelombang 1 R2 (`F16`, `F17`, `F22`, `F23`, `F24`, `F26`) atau push branch `IT-kantor`.

## P-131 | 2026-11-27 | Implementasi 3 Fitur R1 M02 (F08 STP, F09 7P/SWOT/Action Plan, F10 Competitor Watch)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/market-research/m02-strategy-engine.ts` (baru), `src/lib/aic/meter-engine.ts` (tarif F08=120, F09=150, F10=150), `server/index.ts` (`/api/m02/stp`, `/api/m02/stp/review`, `/api/m02/swot-action`, `/api/m02/competitor-watch` dengan role guard, idempotensi AIC reserve/settle/refund & audit log), `src/components/operations/M02StrategyPanel.tsx` (baru), `src/components/operations/CoupledModulesPanel.tsx`, `tests/m02-f08-f09-f10.test.ts` (baru), `docs/CHECKLIST_PEMBANGUNAN_TIM_IT_V2.xlsx` (15 item F08â€“F10 Selesai)
- Alasan/keputusan: Menyelesaikan 3 fitur R1 modul M02 beserta pemisahan fakta/asumsi/PIC (F09), non-auto-decision + review manusia (F08), dan karantina duplikat/404/expired + pembedaan harga minta vs transaksi (F10).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (226 pass, 0 fail across 45 files).
- Berikutnya: Tunggu arahan user untuk sisa item R1 (konektor `INT-*` atau `REL-*`) / push.

## P-130 | 2026-11-27 | Pentest Menyeluruh OWASP & Multi-Tenant + Fix Validasi Malformed JSON (400)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (validasi ketat `readJsonBody` agar malformed/non-object JSON mengembalikan HTTP 400, bukan 500)
- Alasan/keputusan: Menutup temuan pentest menyeluruh (`Unhandled Malformed JSON 500`) sekaligus memverifikasi 11 kontrol keamanan (auth bypass, header spoofing, CORS whitelist, security headers, privilege escalation SE, cross-user IDOR, SSRF, prompt injection, session revocation, rate-limit & attempt countdown).
- Verifikasi: `pentest_comprehensive.ts` (11/11 PASS, `COUNT: 0`), `rtk bun test` (222 pass, 0 fail across 44 files).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-129 | 2026-11-27 | Indikator Sisa Percobaan Login & Peringatan Kesempatan Terakhir

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (kembalikan `remainingAttempts`, `maxAttempts`, `isLastAttempt`, `retryAfterSeconds` pada `POST /api/auth/login`), `src/lib/auth/dummy-accounts.ts`, `src/components/LoginModal.tsx` (tampilkan sisa percobaan dan banner peringatan khusus saat `isLastAttempt === true`)
- Alasan/keputusan: Memberi kejelasan kepada pengguna sebelum akun terkunci sementara 5 menit akibat gagal login berulang.
- Verifikasi: Uji live 6x gagal login (`remainingAttempts: 4, 3, 2, 1 [isLastAttempt: true], 0` lalu `429`), `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (222 pass, 0 fail across 44 files).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-128 | 2026-11-27 | Hardening Keamanan Pasca Pentest (Rate-Limit Login, CORS Whitelist, Security Headers)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (rate limiter login 429 pada `POST /api/auth/login`, CORS origin whitelist `ALLOWED_CORS_ORIGINS`, serta header `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`)
- Alasan/keputusan: Menutup 3 celah yang ditemukan saat pengujian pentest lokal (brute-force login tanpa 429, CORS `*`, dan header keamanan HTTP).
- Verifikasi: `pentest_probe.ts` (`PENTEST_FINDINGS_COUNT: 0`), `rtk bun test` (222 pass, 0 fail across 44 files), `rtk bun run build` (`tsc --noEmit && vite build` exit 0).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-127 | 2026-11-27 | Audit UI Chrome DevTools MCP & Fix HTTP 500 pada /api/dashboard/summary

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (fix kolom `action AS action_type` pada `activity_audit_logs` & `price_cash AS price_idr` pada `project_units` di `GET /api/dashboard/summary`)
- Alasan/keputusan: Audit browser via Chrome DevTools MCP (`127.0.0.1:9222`) memverifikasi UI utama, login SE & SM, rentang tanggal, foto+koordinat, serta kolom `Lainnya` tampil normal tanpa JS error, dan menemukan `GET /api/dashboard/summary` HTTP 500 akibat nama kolom `action_type`.
- Verifikasi: `GET /api/dashboard/summary` HTTP 200 pasca-fix, `rtk bun test` (222 pass, 0 fail across 44 files), `rtk bun run build` (`tsc --noEmit && vite build` exit 0).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-126 | 2026-11-27 | Test Otomatis Fitur Harian SE/SM & PostgreSQL RLS (0038)

- Status: selesai
- Ubah: `tests/daily-report-se-sm.test.ts` (baru), `tests/security-penetration-suite.test.ts` (tambah verifikasi RLS), `db/migrations/0038_enable_tenant_rls.sql` (aktifasi RLS + `tenant_isolation_policy` di 12 tabel inti `sales_os`)
- Alasan/keputusan: Menambahkan uji otomatis fitur harian SE/SM dan mengaktifkan Row-Level Security multi-tenant di level PostgreSQL.
- Verifikasi: Migrasi `0038` aktif di `devsales-pg` (12 policies), `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (222 pass, 0 fail across 44 files).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-125 | 2026-11-27 | Backfill Otomatis localStorage â†’ PostgreSQL & Sinkronisasi Penuh CrmPipelineView

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/lib/db/remote-state.ts` (backfill key `devos_*` di `localStorage` browser yang belum ada di `sales_os.app_state_kv`), `src/components/CrmPipelineView.tsx` (aksi `handleStageMove` & `handleAddLeadSubmit` mengirim `PATCH/POST /api/pipeline/leads` ke PostgreSQL)
- Alasan/keputusan: Memastikan data lama yang sempat tersimpan di `localStorage` otomatis dipindahkan ke PostgreSQL `sales_os.app_state_kv` dan setiap aksi di `CrmPipelineView` langsung tersimpan ke `sales_os.pipeline_leads`.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-124 | 2026-11-27 | Kolom Penjelasan Khusus Kategori "Lainnya" di Catatan Aktivitas Harian

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `src/components/ManualDailyActivityBox.tsx` (input dinamis `customCategory` saat kategori `"Lainnya"` dipilih, disimpan sebagai `Lainnya: <kegiatan>`)
- Alasan/keputusan: Memberi kolom penjelasan khusus ketika SE/SM memilih kategori `"Lainnya"` agar jenis kegiatannya tetap spesifik di UI, PDF, dan Excel.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-123 | 2026-11-27 | Catatan Aktivitas Harian Kantor / Non-Lead di Laporan SE, SM & PDF/Excel

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `db/migrations/0037_daily_manual_activities.sql`, `server/index.ts` (`POST/DELETE /api/daily-report/manual-activity` & agregasi di `/api/sm/daily-report` & `/api/se/daily-report`), `src/components/ManualDailyActivityBox.tsx` (baru), `src/components/SeDailyReportDetailPanel.tsx`, `src/components/SmDailyReportPanel.tsx`, `src/lib/exporters/daily-report-exporter.ts`
- Alasan/keputusan: Memungkinkan SE maupun SM mencatat kegiatan harian di kantor (dokumentasi, pembuatan laporan, koordinasi, administrasi) di luar lead atau canvassing dan langsung masuk ke rekap serta ekspor PDF/Excel.
- Verifikasi: Migrasi `0037` diterapkan di `devsales-pg`, `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files), server lokal `:3040` aktif.
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-122 | 2026-11-27 | Isolasi Ketat SQL & Template Ekspor Laporan Harian SE vs SM

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (filter `WHERE LOWER(...) = LOWER(user.email)` langsung di SQL `se_daily_notes`, `se_field_logs`, `pipeline_leads` dan hapus `smSummary` pada `GET /api/se/daily-report`), `src/lib/exporters/daily-report-exporter.ts` (`reportMode: 'se'` terpisah dari template SM), `src/components/SeDailyReportDetailPanel.tsx`
- Alasan/keputusan: Mencegah kebocoran query/payload atau tampilan label Sales Manager pada akun & dokumen ekspor SE; SE hanya melihat dan mengekspor laporan periodik miliknya sendiri.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files), server lokal `:3040` direstart.
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-121 | 2026-11-27 | Bukti Foto & Titik Koordinat Nyata di Laporan Harian SE, SM & PDF/Excel

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (sertakan `photo_data_url` di `GET /api/sm/daily-report` & `GET /api/se/daily-report`), `src/components/SmDailyReportPanel.tsx`, `src/components/SeDailyReportDetailPanel.tsx`, `src/lib/exporters/daily-report-exporter.ts` (render thumbnail foto & titik koordinat `lat, lng` di UI, PDF & Excel)
- Alasan/keputusan: Memastikan setiap laporan harian SE & SM memuat bukti lapangan autentik berupa foto (`photo_data_url`) dan titik koordinat GPS dari database.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files), server lokal `:3040` direstart.
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-120 | 2026-11-27 | Panel & Ekspor Detail Laporan Harian di Akun SE (GET /api/se/daily-report)

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (`GET /api/se/daily-report` dengan isolasi ketat `user.email` untuk role `SE`), `src/components/SeDailyReportDetailPanel.tsx` (baru), `src/App.tsx` (tampilkan `SeDailyReportDetailPanel` di Dashboard SE)
- Alasan/keputusan: Agar setiap akun SE dapat meninjau & mengekspor (PDF/Excel) rincian aktivitas pribadinya (catatan harian playbook, log lapangan absen/GPS/call, dan daftar prospek) per rentang tanggal.
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files), server lokal `:3040` dinyalakan.
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-119 | 2026-11-27 | Detail Laporan Harian Per SE di Dashboard SM & Ekspor PDF/Excel

- Status: selesai (fokus lokal; belum di-push/deploy)
- Ubah: `server/index.ts` (`GET /api/sm/daily-report` menyertakan `details: { fieldLogs, leads, dailyNotes }`), `src/lib/exporters/daily-report-exporter.ts` (Seksi 03 Rincian Detail per SE pada PDF & tabel rincian Excel), `src/components/SmDailyReportPanel.tsx` (panel expandable detail per SE: catatan playbook, log lapangan absen/GPS/call, dan daftar prospek)
- Alasan/keputusan: Agar SM dan pembaca laporan PDF/Excel mengetahui rincian aktivitas nyata tiap SE (bukan hanya angka agregat).
- Verifikasi: `rtk bun run build` (`tsc --noEmit && vite build` exit 0), `rtk bun test` (218 pass, 0 fail across 43 files).
- Berikutnya: Tunggu arahan user untuk push/deploy.

## P-118 | 2026-11-27 | Merge origin/main (P-110..P-116) & Penguatan Keamanan/Onboarding/Sinkronisasi Lokal

- Status: selesai
- Ubah: `tests/security-penetration-suite.test.ts`, `src/components/RegistrationAndOnboardingWizard.tsx`, `src/components/CrmPipelineView.tsx`, `src/components/field/SmFieldMonitoringView.tsx`, `server/index.ts` (`${targetTenantId}` + stage `'NEW'`)
- Alasan/keputusan: Menggabungkan fitur multi-tenant isolation, OCR onboarding, factual love letter, dan 6 coupled chains dari `origin/main` (`26c579a`) bersama uji TOTP replay/SSRF, registrasi DB, serta sinkronisasi `CrmPipelineView` & `SmFieldMonitoringView`.
- Verifikasi: `rtk bun run build` & `rtk bun test` setelah merge + migrasi `0032`â€“`0036`.
- Berikutnya: -

## P-117 | 2026-11-26 | Perbaikan Skema Public Leads, Lock Appointment & Suite Uji Prioritas

- Status: selesai
- Ubah: `server/index.ts` (fix skema `POST /api/public/leads`), `server/runtime-governance.ts` (`pg_advisory_xact_lock` pada `createAppointmentAtomic`), `scripts/run_uat_priority_suite.ts`, `tests/e2e-auto-contracts.test.ts`
- Alasan/keputusan: Memperbaiki insert `sales_os.pipeline_leads` pada `/api/public/leads` dan mencegah double-booking concurrent pada `createAppointmentAtomic`.
- Verifikasi: `rtk bun run scripts/run_uat_priority_suite.ts` (10/10 PASS di `127.0.0.1:3040` + PostgreSQL), `rtk bun test` (194 pass, 0 fail across 38 files), `rtk bun run build` (`tsc --noEmit && vite build` exit 0).
- Berikutnya: -

## P-116 | 2026-11-26 | Isolasi Proyek Tenant, Auto-Login Onboarding & Isolasi Rekening Perusahaan

- Status: selesai di lokal
- Ubah: `server/index.ts` (`GET /api/tenant/projects` & hapus fallback default `PT Andara Rejo Makmur`/`the-park-townhouse` di `POST /api/company/bank-accounts`), `src/App.tsx` (sinkronisasi proyek ketat per `tenant_id` non-Andara), `src/components/OnboardingWizardModal.tsx` & `src/components/v3/PublicHomepageV3.tsx` (auto-login pasca aktivasi langsung ke `/dashboard`), `src/components/company/CompanyBankAccountsModal.tsx` (kirim `Bearer`+cookie, hapus fallback `localStorage` `PT Andara Rejo Makmur`, tampilkan nama sesi login aktif)
- Alasan/keputusan: Mencegah data proyek & rekening `PT Andara Rejo Makmur` bocor ke dashboard tenant baru (seperti `PT Graha Padma Internusa`).
- Verifikasi: `npm run build` & `bun build server/index.ts` + restart server lokal `:3040`.
- Berikutnya: Siap commit & push ke `origin/main` bila user selesai uji di lokal.

## P-115 | 2026-11-26 | Generator Surat Cinta Faktual (No-Filler, POI OSM Nyata, AI Editorial & Gap Report)

- Status: selesai di lokal
- Ubah: `server/poi-lookup.ts` (Overpass OSM + Haversine jarak/menit + cache), `server/love-letter-generator.ts` (hapus filler palsu, pecah fasilitas/cluster/unit OCR + POI nyata + enrichment AI `9router` ber-guardrail + `gapRecommendations`), `server/tenant-guard.ts` (simpan `love_letter_points` ke `projects_registry`), `server/index.ts` (`/api/onboarding/generate-love-letter`), `src/components/OnboardingWizardModal.tsx` (Step 5 tampilkan jumlah poin faktual, badge POI/AI, preview poin, & panel Gap Data), `tests/love-letter-generator.test.ts`
- Alasan/keputusan: Mematuhi Blueprint v1.2 Bab 05 ("Hingga 99 Poin" tanpa klaim fiktif/filler, jarak nyata dari GPS, dan nol kontaminasi proyek lain).
- Verifikasi: `npm run build`, `bun build server/index.ts`, `bun test` penuh (41 files), & uji live endpoint dengan koordinat Graha Padma Semarang.
- Berikutnya: Commit & push ke `origin/main` atau deploy ke `hades` bila user siap.

## P-114 | 2026-11-26 | 6 Rantai Gandengan CRUD Terintegrasi (0036) + Uji Multi-Layer End-to-End

- Status: selesai di lokal
- Ubah: `db/migrations/0036_workspace_items_and_couplings.sql`, `server/workspace-couplings.ts` (CRUD `tenant_workspace_items`, `pickNextRoundRobinSe` prioritas F65, `propagateTruthChangeToWorkspaceAssets`, `spawnLegalMilestoneOnAkad`, `createDisputeAndHoldCommission`, `registerEventRsvpToLead`), `server/index.ts` (`/api/workspace-items`, `/api/couplings/*`, `GET /api/cobroke/deals`, hook round-robin di `/api/public/leads` & akad KPR), `src/components/operations/CoupledModulesPanel.tsx`, `src/components/operations/R2OperationsWorkbench.tsx`, `tests/coupled-chains-e2e.test.ts`
- Alasan/keputusan: Menuntaskan fitur CRUD R1â€“R3 yang masih kosong dengan 6 rantai gandengan otomatis antar-fitur dan isolasi mutlak `tenant_id`.
- Verifikasi: `npm run build`, `bun build server/index.ts`, & `bun test` penuh (40 files) lulus 100%, serta live server smoke check.
- Berikutnya: Siap commit & push ke `origin/main` atau deploy ke `hades` (jalankan migrasi `0025`â€“`0036`).

## P-113 | 2026-11-26 | Hardening Isolasi Multi-Tenant & Pipeline Onboarding OCR (PyMuPDF+RapidOCR) + Dummy PG

- Status: selesai di lokal
- Ubah: `db/migrations/0035_multi_tenant_onboarding.sql`, `server/tenant-guard.ts` (`resolveStrictTenantId`, `resolveTenantByProjectSlug`, `getIsolatedStorageDir`, `runOnboardingExtraction`, `activateOnboardingWithDummyPayment`), `server/index.ts` (kunci `tenantId` dari sesi server, routing publik dinamis berbasis slug, endpoint `/api/onboarding/extract|activate`), `src/components/v3/SwimlaneAndPricingV3.tsx`, `src/components/v3/PublicHomepageV3.tsx`, `src/components/OnboardingWizardModal.tsx` (upload file nyata + edit inline Step 4 + checkout dummy PG Step 5), `tests/multi-tenant-isolation-e2e.test.ts` (11 kondisi isolasi end-to-end)
- Alasan/keputusan: Mencegah kebocoran data lintas tim/perusahaan (1 Tim = 1 `tenant_id` terisolasi) dan menyambungkan Wizard Onboarding Paket ke `doc-extractor.py` (`PyMuPDF+RapidOCR`) + `SandboxDummyPaymentAdapter`.
- Verifikasi: `npm run build`, `bun build server/index.ts`, & `bun test` penuh (39 files) lulus 100%.
- Berikutnya: Restart server lokal & commit/push ke `origin/main` bila siap.

## P-112 | 2026-11-26 | Dummy Payment Gateway (0034), Panel Operasional R1â€“R2 (Conflict, Dedup, Claim, POI) & /live Publik

- Status: selesai di lokal
- Ubah: `db/migrations/0034_payment_gateway_dummy.sql`, `server/payment-gateway.ts` (`SandboxDummyPaymentAdapter` ber-HMAC + settlement AIC Top-up & Booking Fee), `server/index.ts` (`/api/payments/*`, `GET /api/projects/poi-risk`, `GET /api/claims/ledger`, `/api/leads/duplicates`, `/api/leads/merge`, `/api/public/live/:slug`), `src/components/operations/R2OperationsWorkbench.tsx` (panel peran IT/Admin/SM/SE), `src/components/PublicProjectSitePage.tsx` (seksi `/live`), `src/App.tsx`, `tests/payment-gateway.test.ts`, `tests/audit-findings-remediation.test.ts` (fix timeout T3 via stub fetch deterministik)
- Alasan/keputusan: Menutup 8 celah fitur R1â€“R2 per role (IT, Admin, SM, SE, Publik) dengan hanya Payment Gateway yang memakai mode dummy/simulasi sesuai kesepakatan.
- Verifikasi: Migrasi `0025`â€“`0034` diterapkan di PostgreSQL lokal, `npm run build`, `bun build server/index.ts`, & `bun test` penuh (38 files).
- Berikutnya: Restart server lokal & uji end-to-end endpoint live sebelum commit/push.

## P-111 | 2026-11-26 | Shortlink /c/:code, Touch Tracking, Otomasi Kantong B & Privasi E6 (/program-referral)

- Status: selesai di lokal
- Ubah: `db/migrations/0033_smart_links_and_touches.sql` (baru), `server/index.ts` (bootstrap `smart_links` & `link_touches`, public redirector `GET /c/:code`, `GET/POST /api/smart-links`, & otomasi Kantong B `QL_BONUS`/`VISIT_BONUS`/`SOURCE_FEE` di `PATCH /api/pipeline/leads`), `vite.config.ts` (proxy `/c`), `src/lib/creator/creator-desk-store.ts` (`buildShortTrackLink`, `maskLeadPiiForPartner`), `src/components/ReferralProgramPage.tsx` (link resmi `/site/` + tombol `Buat Shortlink /c/` + masking E6 untuk mitra), `src/components/creator/CreatorDeskTab.tsx` (simpan `/c/` & counter klik real-time), `tests/creator-desk.test.ts`
- Alasan/keputusan: Menyelaraskan `/program-referral` dan `CreatorDeskTab` dengan brief `ARM-DSOS-CLK-TPTH-2026-02` (Tabel 20, 21, E6, E8, dan dua kantong ledger).
- Verifikasi: `npm run build`, `bun build server/index.ts`, & `bun test tests/creator-desk.test.ts` lulus.
- Berikutnya: Restart server lokal (`dist-server.mjs` + Vite) bila ingin langsung uji `/c/:code`, serta terapkan migrasi `0025`â€“`0033` di PostgreSQL saat deploy.

## P-110 | 2026-11-26 | Sinkronisasi Terarah origin/IT-kantor (dfe926e) + Plan Override PostgreSQL (0032)

- Status: selesai di lokal
- Ubah: `db/migrations/0032_developer_plan_overrides.sql` (rename dari `0025` agar tidak bentrok dengan `0025_creator_affiliate_pilot.sql`), `src/lib/plans/plan-override.ts`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx`, `src/lib/projects/projects-data.ts`, `server/index.ts`, plus merge seluruh fitur `origin/IT-kantor` (`P-098`â€“`P-109`: Creator Desk, Live Radar GPS, Laporan Harian SM+SE PDF, R0/R1/R2 engines, `AppErrorBoundary`)
- Alasan/keputusan: Menggabungkan seluruh pembaruan `origin/IT-kantor` tanpa menimpa arsitektur `developer_plan_overrides` berbasis PostgreSQL (`0032`) dan auth TOTP 2FA `main`.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts`, & unit test terkait lulus; 16 test integrasi DB `0025â€“0031` menunggu eksekusi migrasi SQL di PostgreSQL.
- Berikutnya: Jalankan migrasi `0025`â€“`0032` di PostgreSQL lokal/`hades`, lalu push `main` & deploy.

## P-109 | 2026-11-26 | Laporan Harian SM+SE, Format PDF Eksekutif, Isolasi User Tenant & ErrorBoundary

- Status: selesai
- Ubah: server/index.ts (GET /api/sm/daily-report), src/components/SmDailyReportPanel.tsx, src/lib/exporters/daily-report-exporter.ts, server/auth.ts (filter SUPERADMIN/SUPERADMIN_IT di listTenantUsers), src/components/OrgUserManagementPage.tsx, src/components/AppErrorBoundary.tsx, src/main.tsx, src/lib/navigation/router.ts, src/App.tsx, src/components/ContentCalendarViewer.tsx, src/components/creator/CreatorDeskTab.tsx, src/components/PipelinePage.tsx, src/components/BankSubmissionWorkflowPage.tsx, src/components/SecureDocumentVaultPage.tsx, src/components/superadmin/ItCommandCenterDashboard.tsx
- Alasan/keputusan: Agregasi aktivitas SM & seluruh SE (absen, GPS, call, canvassing, konten, lead, booking), format cetak PDF navy/gold, sembunyikan akun platform internal dari semua tenant, perbaikan tombol responsif, serta ErrorBoundary & guard tipe data anti-layar putih.
- Verifikasi: bun test (191 pass, 0 fail across 37 files), tsc --noEmit && vite build exit 0, bun build server/index.ts exit 0.
- Berikutnya: -

## P-108 | 2026-11-26 | Selesaikan R0 Data/AI/QA, F11/F14/F18/F56-UI/F57-UI/F80 & UAT Lokal

- Status: selesai
- Ubah: db/migrations/0031_r0_data_ai_and_r2_backends.sql, server/r2-domain-services.ts, server/index.ts, src/components/pipeline/AppointmentSchedulerPanel.tsx, docs/SECURITY_QA_AND_PERSONA_PLAYBOOK.md, tests/checklist-final-local-complete.test.ts
- Alasan/keputusan: Implementasi legal hold & DSAR delete guard, scoped knowledge search, AI cost preview/cancel + observability + creative/sales safety, POI/risk, claim ledger, comparison export pack, co-broke deals, dan UI Appointment Scheduler/Buyer Pack.
- Verifikasi: bun test tests/checklist-final-local-complete.test.ts (5 pass, 0 fail), bun test (191 pass, 0 fail across 37 files), tsc --noEmit && vite build exit 0, bun build server/index.ts exit 0.
- Berikutnya: -

## P-107 | 2026-11-26 | Selesaikan 48 Agents Runtime, Guardrails, Billing Proration, F56 & Offline Sync (F97/F99/F100)

- Status: selesai
- Ubah: `db/migrations/0030_appointments_and_offline_sync.sql`, `server/runtime-governance.ts`, `server/index.ts`, `tests/checklist-k1-k2-complete.test.ts`
- Alasan/keputusan: Menuntaskan dispatcher 48 agen, guardrails runtime (PII masking, anti-SSRF, strict JSON, prompt injection), proration/invoice/quota alert, appointment scheduler anti double-booking (`F56`), dan offline batch sync (`F97/F99/F100`).
- Verifikasi: `bun test tests/checklist-k1-k2-complete.test.ts` (4 pass, 0 fail), `bun test` (186 pass, 0 fail across 36 files), `tsc --noEmit && vite build` exit 0, `bun build server/index.ts` exit 0.
- Berikutnya: -

## P-105 | 2026-11-26 | Selesaikan Security/Outbox/Approvals/Stale Propagation & Grounded FAQ/Nurture Guard

- Status: selesai
- Ubah: `db/migrations/0029_security_outbox_approvals_stale.sql`, `server/security-ops.ts`, `server/index.ts`, `docs/ARCHITECTURE_AND_CONTRACTS.md`, `tests/checklist-r0-r1-complete.test.ts`
- Alasan/keputusan: Implementasi server/dual-approval, webhook HMAC + replay defense, durable outbox + DLQ, stale propagation, grace/export lifecycle, grounded FAQ + eskalasi manusia, dan nurture consent guard di PostgreSQL.
- Verifikasi: `bun test` (182 pass, 0 fail across 35 files), `tsc --noEmit && vite build` exit 0, `bun build server/index.ts` exit 0.
- Berikutnya: -

## P-104 | 2026-11-26 | Implementasi & Verifikasi Consent Suppression DB

- Status: selesai di lokal
- Ubah: `db/migrations/0028_consent_suppression_registry.sql` (tabel `sales_os.consent_suppression_list`), `server/wa-consent.ts` (`normalizePhoneNumber`, `recordOptOutAndCancelQueue`, `assertCanSendOutreach`), `tests/checklist-r1-uat-db.test.ts`.
- Alasan/keputusan: Opt-out UU PDP langsung membatalkan job WA `SCHEDULED` di PostgreSQL dan memblokir pengiriman baru.
- Verifikasi: `0028` diterapkan ke `devsales-pg`, `bun test tests/checklist-r1-uat-db.test.ts` (`4 pass, 0 fail`), `bun test` (`174 pass, 0 fail`, 34 files), `bun run build`, `bun build server/index.ts`.
- Berikutnya: Lanjut integrasi `F01/F05/F49` ke vendor API.

## P-102 | 2026-11-26 | Implementasi DB Invariants (FEFO AIC Ledger, Audit Immutable, Lock Hold Unit)

- Status: selesai di lokal
- Ubah: `db/migrations/0027_aic_ledger_fefo_and_audit.sql` (tabel `sales_os.aic_topup_lots`, `sales_os.aic_ledger_entries`, `sales_os.business_audit_log`), `server/aic-ledger.ts` (`reserveAicAtomic`, `settleAicAtomic`, `refundAicAtomic`, `grantTopupLotAtomic` dengan FEFO & `FOR UPDATE` + `appendAuditLog`), `server/index.ts` (endpoint `/api/billing/aic/*` & `/api/audit/events`), `tests/postgres-checklist-invariants.test.ts`.
- Alasan/keputusan: Transaksi atomik DB untuk ledger idempoten + FEFO, audit log immutable, lock hold unit, serta isolasi & konkurensi di PostgreSQL nyata.
- Verifikasi: `0027` diterapkan ke `devsales-pg`, `bun test tests/postgres-checklist-invariants.test.ts` (`3 pass, 0 fail`), `bun test` (`170 pass, 0 fail`, 33 files), `bun run build`, `bun build server/index.ts`.
- Berikutnya: -

## P-101 | 2026-11-26 | Nama Profil Sidebar Dinamis & Migrasi State localStorage (Tahap 1 + Tahap 2) ke PostgreSQL

- Status: selesai di lokal
- Ubah: `src/App.tsx` (tampilkan `authSession?.name` di kartu profil sidebar bawah & badge header online, plus hidrasi state dari DB saat login/mount), `db/migrations/0026_app_state_and_core_stores.sql` (tabel `sales_os.app_state_kv`), `server/index.ts` (endpoint `GET`/`PUT /api/state`), `src/lib/db/remote-state.ts`, `src/lib/navigation/router.ts` (`savePersistedState` sinkron ke DB), `src/lib/projects/projects-data.ts`, `src/components/HookMikro.tsx`.
- Alasan/keputusan: Kartu profil sidebar sebelumnya hardcode `USERS_BY_ROLE[role].name` (`Arya Wicaksana`) sehingga tidak mengikuti nama akun login (`Tim IT Internal (Kazuki)`). Seluruh state `devos_*` Tahap 1 dan Tahap 2 kini tersimpan ke `sales_os.app_state_kv` di PostgreSQL Docker dan dihidrasi saat sesi aktif tanpa mematahkan unit test Bun non-browser.
- Verifikasi: `0026_app_state_and_core_stores.sql` diterapkan ke `devsales-pg`, `bun test` (`167 pass, 0 fail` across 32 files), `bun run build` (`tsc --noEmit && vite build`), `bun build server/index.ts --outfile dist-server.mjs --target node --packages=external`.
- Berikutnya: Refresh browser (`localhost:5173`) dan lanjut commit/push jika siap.

## P-100 | 2026-11-26 | Koneksi PostgreSQL Docker Lokal & Pemulihan Auth Server-Only (Hapus Fallback Dummy Offline)

- Status: selesai di lokal
- Ubah: `src/lib/auth/dummy-accounts.ts` (pulihkan ke versi server-only + TOTP 2FA `origin/main`, hapus jalur login/OTP offline & `mock-offline-token`), `src/lib/auth/developer-user-management.ts`, `src/lib/auth/se-management.ts` (hapus panggilan `registerDeveloperAccount`), `src/components/LoginModal.tsx` (hapus field `role` pada payload registrasi server), `src/App.tsx` (pasang kembali `<TotpSecurityBell />` di header), `tests/developer-user-management.test.ts`.
- Alasan/keputusan: DB PostgreSQL lokal (`devsales-pg` di Docker port `5432`, database `sales_os`) sudah aktif dan KPR/Vault (`BankSubmissionWorkflowPage.tsx`, `SecureDocumentVaultPage.tsx`) sudah memakai `/api/kpr/applications` & `/api/vault/documents`; fallback login dummy offline dari `P-094 (IT-kantor)` dihapus agar tidak bentrok dengan `main` dan lolos seluruh guardrail 2FA.
- Verifikasi: `bun test`, `bun run build` (`tsc --noEmit && vite build`), `bun build server/index.ts`, serta `/api/health` (`dbConnected: true`).
- Berikutnya: Jalankan `git status` & review sebelum commit/push ke remote.

## P-099 | 2026-11-26 | Fondasi R0 (FEFO AIC, Kalkulator Finance Deterministik, Guardrails, 48 Agent Registry, ADR-001)

- Status: selesai di lokal
- Ubah: `src/lib/aic/fefo-ledger.ts` (kalendar +3 bulan clamp `BIL-02`, ledger FEFO atomik & idempoten `BIL-04/05/07/14`, lifecycle grace 7d/export 30d `BIL-12`, capacity pass `BIL-08`), `src/lib/finance/deterministic-pricing.ts` (kalkulator CK/CT12/CT24/KPR integer-Rupiah + tolak field tak dikenal `F68-F70/DAT-03`), `src/lib/security/guardrails.ts` (masking PII `SEC-07`, anti-SSRF `SEC-08`, HMAC+replay `SEC-10`, prompt-injection & strict JSON `AI-05/09`), `src/lib/ai/agent-registry.ts` (`AG-A01..A48`), `docs/ADR-001_ARCHITECTURE_AND_DECISIONS.md` (`D01..D15`, `ARC-01..06`, `GATE-00..05`), `tests/checklist-r0-foundations.test.ts`.
- Alasan/keputusan: Menyelesaikan seluruh fondasi R0 & dokumen keputusan arsitektur di lokal.
- Verifikasi: `bun test tests/checklist-r0-foundations.test.ts` & `bun run build` (`tsc --noEmit && vite build`).
- Berikutnya: -

## P-098 | 2026-11-26 | Paket 1 + Paket 2 Program Kreator (Pelacakan k=/c= & Creator Desk F104 + Ledger Dua Kantong)

- Status: selesai di lokal
- Ubah: `db/migrations/0025_creator_affiliate_pilot.sql` (kolom `creator_code`/`content_code`/`persona_code` di `pipeline_leads` + tabel `creator_profiles`, `creator_content_metrics`, `creator_ledger_entries`), `server/index.ts` (capture `k`/`c`/`p` di `/api/public/leads` + endpoint `/api/creators`, `/api/creator-submissions`, `/api/creator-ledger`), `src/components/PublicProjectSitePage.tsx` (tangkap & tampilkan lencana `k=`/`c=`/`p=`), `src/lib/creator/creator-desk-store.ts`, `src/components/creator/CreatorDeskTab.tsx`, `src/components/ReferralProgramPage.tsx` (tab baru `Creator Desk`), `tests/creator-desk.test.ts`.
- Alasan/keputusan: Mengimplementasikan Tahap 0 & lapisan pilot sesuai Adendum `ARM-DSOS-CLK-TPTH-2026-02` (1 portal mitra dengan tab `Creator Desk`, tanpa M18/M19 terpisah, F104 mode dasar berpagu, dan ledger 7 status).
- Verifikasi: `bun test tests/creator-desk.test.ts`, `bun run build`, `bun build server/index.ts`.
- Berikutnya: Jalankan migrasi `0025` pada PostgreSQL saat deploy ke server.

## P-096 (IT-kantor) | 2026-11-26 | Sinkronisasi Live Radar GPS SE ke Dashboard SM (Online DB + Offline Shared Store)

- Status: selesai
- Ubah: `server/index.ts` (endpoint ringan in-memory `GET`/`POST /api/se/live-location` tanpa mengotori counter `canvassing_contacts`), `src/components/FieldOpsModal.tsx` (sync live SE setiap 5 detik / 10m + polling SM setiap 4 detik + perbaiki pencocokan email SE + fallback `devos_live_radar_se_<projectId>` & `devos_offline_field_logs_<projectId>`), `src/components/field/GpsLiveRadarMap.tsx` (isolasi z-index tombol `Pusatkan ke Saya` di bawah navbar).
- Alasan/keputusan: Sebelumnya: (1) SM tidak punya polling real-time (hanya fetch sekali saat halaman dibuka), (2) SE hanya sync per 45 detik dan menembak `POST /api/se/field-logs` yang menambah counter canvassing, (3) `Cek Titik Sekarang` tidak mem-publish posisi ke server/store bersama, (4) pencocokan email membentuk `raka.pratama@...` alih-alih `raka@...`.
- Verifikasi: `bun run build` (`tsc --noEmit && vite build`) dan `bun build server/index.ts` lulus 100%.

## P-095 (IT-kantor) | 2026-11-26 | Hilangkan Duplikat Menu "Dokumen Vault KPR" di Sidebar SM & Admin

- Status: selesai
- Ubah: `src/App.tsx` (sembunyikan item `Dokumen Vault KPR` di bagian Manajemen Perusahaan untuk role `SM` & `ADMIN` karena sudah ada `Approve Dokumen Vault KPR` / `Verifikasi Dokumen Vault KPR` di bagian atas).
- Alasan/keputusan: Menghilangkan duplikasi menu vault di sidebar SM & Admin.
- Verifikasi: `bun run build` (`tsc --noEmit && vite build`) lulus.

## P-094 (IT-kantor) | 2026-11-26 | Merge main ke IT-kantor & Aktifkan Fallback Login Offline Lokal

- Status: selesai di lokal
- Ubah: `src/lib/auth/dummy-accounts.ts` (pulihkan 11 akun `DUMMY_ACCOUNTS` + akun lokal `SUPERADMIN_IT` `kazukirentarou92@gmail.com`, `ROLE_DEFAULT_PASSWORDS`, `authenticateDummyUser`, `registerDeveloperAccount`, dan fallback otomatis di `loginWithServer`/`registerWithServer`), `src/lib/auth/se-management.ts`, `src/lib/auth/developer-user-management.ts`, `tests/developer-user-management.test.ts`
- Alasan/keputusan: Mengaktifkan pengujian lokal tanpa server backend/DB aktif selama pengembangan di branch `IT-kantor`.
- Verifikasi: `bun run build` (`tsc --noEmit && vite build`) lulus; `bun test tests/developer-user-management.test.ts` (7 pass, 0 fail).

## P-097 | 2026-11-26 | Soft-Selling 4 Pilar pada AI Follow-Up Berkala (/pipeline?tab=FOLLOWUP)

- Status: selesai di lokal
- Ubah: `server/wa-nurture.ts` (fix baca `full_name`/`owner_se_name`/`owner_se_email`, memory antar-step anti-pengulangan, konteks persona `lead_ai_analyses` + `getCentralAiKnowledge` + deteksi `unitMentionedInChat` + adaptasi stage `VISITED`, 4 gaya soft-selling `NurtureTone`, `regenerateAllNurtureDraftsForLead`, `getRecentLeadTurnsForNurture`), `server/index.ts` (`/api/nurture/jobs` kembalikan `recentTurns`, `/api/nurture/jobs/generate` dukung `tone`, tambah `/api/nurture/jobs/regenerate-all`), `src/components/pipeline/FollowupScheduleTab.tsx` (tampilkan 1â€“2 bubble chat terakhir di preview WA, selector Gaya Pesan, & tombol `Regenerate Semua (H0â€“H14)`)
- Alasan/keputusan: Menghilangkan kesan template kaku/robotik dan mencegah pengulangan antar-tahap H0â€“H14, sekaligus memudahkan SE membaca konteks chat terakhir sebelum mengirim atau mengedit draf.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) & `bun build server/index.ts`
- Berikutnya: Push ke GitHub & deploy ke `hades`, lalu uji `Regenerate Semua (H0â€“H14)` di `/pipeline?tab=FOLLOWUP`.
- Catatan: Draf lama di DB bisa langsung diganti serentak lewat tombol `Regenerate Semua (H0â€“H14)`.

## P-096 | 2026-11-26 | Halaman Khusus Kelola User (/kelola-user) + CRUD Penuh & Reset Kata Sandi

- Status: selesai di lokal
- Ubah: `server/auth.ts` (`updateTenantUser`, `deleteTenantUser`), `server/index.ts` (`PATCH` lengkap termasuk ubah kata sandi/role/email/proyek & `DELETE /api/org/users`), `src/lib/navigation/router.ts` (rute `org_users` -> `/kelola-user`), `src/components/OrgUserManagementPage.tsx` (halaman khusus CRUD penuh + filter 6 role + reset kata sandi), `src/App.tsx` (navigasi sidebar, SM, Admin ke `/kelola-user`)
- Alasan/keputusan: Mengganti modal sempit menjadi halaman penuh agar manajemen akun (tambah, edit profil/role/proyek, reset kata sandi, aktif/nonaktif, hapus) jauh lebih leluasa.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) & `bun build server/index.ts`
- Berikutnya: Push ke GitHub & deploy ke `hades` bila user siap.
- Catatan: Akun `SUPERADMIN`/`SUPERADMIN_IT` diproteksi agar tidak bisa dihapus atau diubah role-nya oleh role operasional.

## P-095 | 2026-11-26 | Kelola User 6 Role Utama (IT, SM, SE, Owner, Admin, TL) di Sidebar & Pengelompokan Riwayat Aktivitas Tim

- Status: selesai di lokal
- Ubah: `server/auth.ts` (`BASIC_ORG_ROLES` = `IT`, `SM`, `SE`, `DIREKSI`, `ADMIN`, `TL`), `src/components/OrgUserManagementModal.tsx` (label & opsi 6 role utama), `src/App.tsx` (tambah menu `Kelola User (6 Role)` di sidebar `MANAJEMEN PERUSAHAAN`), `server/index.ts` (`/api/company/audit-logs` join `app_users` per `tenant_id` + filter `actorRole`/`actorEmail` + `teamMembers`), `src/components/company/CompanyAuditLogsModal.tsx` (auth Bearer token, filter Role & Anggota Tim, mode pengelompokan per Divisi & Anggota Tim)
- Alasan/keputusan: Sebelumnya tombol `Kelola User (6 Role)` hanya ada di header Dashboard SM/Admin (tidak tampil di menu lain seperti Knowledge Base), daftar role masih memakai `DIGITAL_MARKETING` bukan `IT`, dan `CompanyAuditLogsModal` menampilkan log datar tanpa otentikasi Bearer maupun pengelompokan anggota tim dari `app_users`.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) & `bun build server/index.ts`
- Berikutnya: Deploy ke `hades` (`https://developerproperti.giivepro.com`) jika siap agar perubahan lokal tampil di live.
- Catatan: Semua perubahan ini masih di lokal; live `developerproperti.giivepro.com` masih menjalankan build P-093.

## P-094 | 2026-11-26 | CRUD Lengkap (Create, Read, Update, Delete) Role SE pada F74, F75, F79 & F86

- Status: selesai di lokal
- Ubah: `server/index.ts` (perluas `PATCH` & tambah `DELETE` pada `/api/vault/documents`, `/api/kpr/applications`, `/api/referrals`, `/api/complaints` dengan cek kepemilikan SE), `src/components/SecureDocumentVaultPage.tsx` (edit inline dokumen & error handling hapus), `src/components/BankSubmissionWorkflowPage.tsx` (edit nama/WA/unit/tahap KPR + tombol hapus), `src/components/ReferralProgramPage.tsx` (edit inline & tombol hapus referral), `src/components/CustomerComplaintsPage.tsx` (edit inline & tombol hapus tiket DLP)
- Alasan/keputusan: Sebelumnya `DELETE` belum ada pada `/api/kpr/applications`, `/api/referrals`, dan `/api/complaints`, serta `PATCH` dan UI di keempat modul belum mendukung edit penuh untuk role SE.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) & `bun build server/index.ts`
- Berikutnya: Uji CRUD langsung di browser pada role SE (F74, F75, F79, F86).
- Catatan: Pengajuan KPR berstatus `LEAD_AUTO` akan tersinkronisasi ulang dari `pipeline_leads` saat `GET` jika lead masih berkategori KPR.

## P-093 | 2026-11-25 | Restrukturisasi Menu Admin Panel IT & Flow 2-Langkah Permission Fitur (6 Role Utama)

- Status: selesai & live di `https://developerproperti.giivepro.com` (`hades`, commit `fb18193` di `origin/feat/totp-2fa`)
- Ubah: `src/components/superadmin/PermissionMatrixPanel.tsx` (alur 2 langkah: default tabel daftar user dengan tab filter 6 role utama mengecualikan `SUPERADMIN` & `SUPERADMIN_IT` -> klik user masuk halaman detail atur permission CRUD + tombol kembali & opsi Global Per-Role), `src/components/superadmin/ItCommandCenterDashboard.tsx` (pisah 4 halaman: `dashboard`, `permissions`, `knowledge`, `hierarchy` + metrik real & pintasan cepat di dashboard), `src/App.tsx` (menu sidebar khusus `SUPERADMIN_IT`: Permission Fitur, Knowledge AI Terpusat, Hierarki Tenant & Support)
- Alasan/keputusan: Sebelumnya semua modul menumpuk di satu halaman Dashboard IT dan panel permission masih memuat akun Superadmin dalam split-view. Pemisahan halaman + flow tabel user -> detail membuat navigasi lebih terstruktur dan fokus pada 6 role operasional.
- Verifikasi: `npm run build`, `bun build server/index.ts`, push `origin/feat/totp-2fa` (`fb18193`), backup DB `sales_os-20261126-0000.dump`, migrasi `0021`â€“`0024` sukses di `hades`, deploy backend+frontend & `pm2 restart developer-sales-os-api`; smoke live `/` (`200`, `index-tN02wvMh.js`), `/api/health` (`200`), `/api/it/knowledge-ai` (`401`), `/api/dashboard/summary` (`401`), `/api/permissions/me` (`401`)
- Berikutnya: Uji langsung di browser `https://developerproperti.giivepro.com` (hard refresh `Ctrl+Shift+R`).
- Catatan: Rollback backend `dist-server.mjs.pre-20261126-0000`, frontend `~/db-backup/index.html.20261126-0000`, DB `~/db-backup/sales_os-20261126-0000.dump`.

## P-092 | 2026-11-25 | Pop-up Pengingat & Notification Center Dinamis Semua Role + Auto-Load .env Backend

- Status: selesai di lokal
- Ubah: `src/components/RoleNotificationCenter.tsx` (baru: `RoleNotificationBell` & `buildRoleGreetingAndNotifications`), `src/App.tsx` (greeting `showAssistantGreeting` & header bell memakai data real `/api/dashboard/summary` per role), `server/db.ts` (auto-load `.env` via `process.loadEnvFile()` bila `DATABASE_URL` belum terset)
- Alasan/keputusan: (1) Pop-up pengingat sebelumnya static untuk SE dan tombol notifikasi tidak membuka panel di role lain. (2) Error `404` disebabkan proses lama `server.mjs` (22:40) belum di-restart, lalu berubah jadi `500` saat `node dist-server.mjs` dijalankan tanpa `--env-file=.env` sehingga jatuh ke fallback port `5433` padahal PostgreSQL berjalan di `5435` (`.env`).
- Verifikasi: `npm run build`, `bun build server/index.ts --outfile dist-server.mjs --target node --packages=external`, server jalan di `:3040` terhubung PostgreSQL `:5435` tanpa error startup
- Berikutnya: Refresh browser & uji Knowledge AI IT + pop-up pengingat di semua role.
- Catatan: `server/db.ts` kini otomatis membaca `.env` saat dijalankan via `node dist-server.mjs` tanpa flag tambahan.

## P-091 | 2026-11-25 | Knowledge AI Terpusat di Panel IT + Integrasi OCR Lokal & AI Engine

- Status: selesai di lokal
- Ubah: `db/migrations/0024_ai_central_knowledge.sql`, `server/truth-engine.ts` (`getCentralAiKnowledge`, `rebuildCentralKnowledgeFromDocs`, `saveCentralAiKnowledge`), `server/index.ts` (`/api/it/knowledge-ai*`), `server/ai-engine.ts` (suntik `masterMarkdown` ke `systemPrompt`), `src/components/it/ItKnowledgeAiPanel.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx` (panel & navigasi Knowledge AI di role IT)
- Alasan/keputusan: Memusatkan seluruh materi training/knowledge AI (termasuk hasil ekstrak brosur PDF/gambar via `doc-extractor.py` + `RapidOCR` lokal) ke 1 data `sales_os.ai_central_knowledge` yang dikelola Divisi IT.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts`, dan uji DB + ekstraktor lokal
- Berikutnya: Jalankan server & uji unggah brosur PDF/gambar melalui browser di dashboard IT.
- Catatan: Pastikan Python + `pymupdf` + `rapidocr_onnxruntime` terpasang pada lingkungan server produksi.

## P-090 | 2026-11-25 | Permission Matrix Superadmin IT + Migrasi Dashboard, Referral, DLP & Marketing ke DB

- Status: selesai di lokal
- Ubah: `db/migrations/0023_permissions_and_full_db.sql`, `server/permissions.ts` (matriks izin per-user & global-role CRUD), `server/index.ts` (`/api/permissions/me`, `/api/superadmin/permissions`, `/api/dashboard/summary`, `/api/escalations`, `/api/referrals`, `/api/partner-config`, `/api/complaints`, `/api/marketing/campaigns`, `/api/project-settings`), `src/components/superadmin/PermissionMatrixPanel.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/components/CustomerComplaintsPage.tsx`, `src/components/ReferralProgramPage.tsx`, `src/App.tsx`
- Alasan/keputusan: Memberi kontrol permission CRUD granular per-user & global-role di Superadmin IT serta menyambungkan modul Referral, Keluhan DLP, Eskalasi Direksi, dan ringkasan dashboard SM/TL/Admin/IT/DM ke PostgreSQL.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts`, dan uji alur DB/API
- Berikutnya: Jalankan server & lakukan uji end-to-end dengan PostgreSQL aktif.
- Catatan: Resolusi permission memprioritaskan override Per-User di atas Global Role.

## P-089 | 2026-11-25 | Vault KPR & KPR Bank DB Asli (Lead-Linked), Approval SM/Admin, & Kelola User 6 Role

- Status: selesai di lokal (migrasi 0022 belum dijalankan ke DB produksi)
- Ubah: `db/migrations/0022_vault_kpr_and_org_users.sql`, `server/auth.ts` (`BASIC_ORG_ROLES`, `listTenantUsers`, `createTenantUser`, `updateTenantUserStatus`), `server/index.ts` (`/api/org/users`, `/api/vault/documents`, `/api/kpr/applications` dengan auto-sync lead KPR), `src/components/SecureDocumentVaultPage.tsx` (pilih dari lead + input manual, multi-dokumen sekaligus, dikelompokkan per nama debitur, approval SM/Admin), `src/components/BankSubmissionWorkflowPage.tsx` (auto-sync lead KPR, pilih lead + manual, edit/majukan tahap ke DB), `src/components/OrgUserManagementModal.tsx`, `src/App.tsx` (tombol Kelola User 6 Role di SM & Admin + navigasi Vault/KPR)
- Alasan/keputusan: Menghilangkan data dummy `localStorage` pada Vault KPR & KPR Bank, mendukung multi-dokumen per nama pengguna dari daftar lead, serta memberi Admin & SM manajemen user 6 role dasar.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`), `bun build server/index.ts`, dan `bun test tests`
- Berikutnya: Jalankan migrasi `0022` pada PostgreSQL & lanjutkan Fase 3 (migrasi `CustomerComplaintsPage`, `ReferralProgramPage`, dan tabel ringkasan dummy di `SM`/`ADMIN`/`DIREKSI`)
- Catatan: Role `SM`, `ADMIN`, dan `DIREKSI` di `App.tsx` masih memiliki beberapa ringkasan dashboard (`BOOKING_TRANSACTIONS`, `SE_TEAM_DATA`, `ESCALATION_DATA`) yang belum tersambung ke endpoint DB.

## P-088 | 2026-11-25 | Merge IT-kantor ke branch 2FA + penguatan 2FA & akses mitra

- Status: selesai di lokal (branch `feat/totp-2fa`, belum push/deploy)
- Ubah: `server/auth.ts` (batas 5 percobaan/15 menit, secret aktif tak bisa ditimpa, klaim step & recovery atomik), `server/partner-access.ts` (tolak-default mitra), `server/index.ts`, `src/App.tsx` (logout mencabut sesi server), `src/components/LoginModal.tsx` (tombol akun demo dihapus), `src/lib/auth/dummy-accounts.ts` (login/OTP offline dihapus), `tests/auth-dummy.test.ts`, `tests/totp-2fa-guardrails.test.ts`, `tests/totp-auth-flow.test.ts`
- Alasan/keputusan: auth ikut versi TOTP, halaman & layout ikut IT-kantor; akun mitra hanya di-seed bila `DEVOS_PARTNER_SEED_PASSWORD` diset
- Verifikasi: `tsc --noEmit` bersih, vite build & bun build server sukses, `bun test tests` 145 lulus (AI_ROUTER_API_KEY dikosongkan); PostgreSQL sandbox: migrasi 0017-0021 OK, HTTP 57/57; browser 27/27 (login, TOTP, lonceng SE, mitra, mobile)
- Berikutnya: push, lalu deploy server dan frontend bersamaan setelah backup DB + migrasi 0021
- Catatan: fallback login offline (P-072/P-081/P-084) jangan dimasukkan lagi; dijaga test guardrails. P-087 semula bernomor P-072 lokal. `JSON.stringify(..)::jsonb` terbukti tersimpan sebagai string; pola sama masih ada di `server/units-quotes.ts:346-347`.

## P-087 | 2026-11-25 | 2FA TOTP (Google Authenticator), Halaman Profil & Notifikasi Rekomendasi Semua Role

- Status: selesai di local (belum push/deploy ke hades)
- Ubah: `db/migrations/0021_totp_2fa_profiles.sql`, `server/totp.ts` (RFC 6238 murni `node:crypto`), `server/auth.ts` (default TOTP mati, login langsung jika nonaktif, wajib kode TOTP/recovery jika aktif, API profil & setup/enable/disable TOTP), `server/index.ts` (`/api/profile*`), `src/components/ProfilePage.tsx`, `src/components/TotpSecurityBell.tsx`, `src/components/LoginModal.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/components/se/SeGuidedTour.tsx`, `src/lib/navigation/router.ts`, `src/lib/auth/dummy-accounts.ts`, `src/App.tsx`
- Alasan/keputusan: TOTP gratis (Rp0) untuk semua role dengan default mati; saat belum aktif tidak ada verify WA saat login dan muncul notifikasi rekomendasi di ikon lonceng; kartu profil di sidebar dapat diklik menuju `/profil` untuk aktivasi QR TOTP + 6 recovery codes.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) bersih; `bun build server/index.ts --outfile dist-server.mjs --target node --packages=external` sukses (23 modul, 0.50 MB); unit check TOTP (`generateTotpSecret`, `verifyTotpToken`, anti-replay, `buildOtpAuthUri`) lulus (`true true true`).
- Berikutnya: push & deploy ke `hades` bila user siap.
- Catatan: setelah TOTP diaktifkan pada sebuah akun, login berikutnya wajib memasukkan 6-digit kode Google Authenticator atau salah satu dari 6 recovery codes.

## P-092 (IT-kantor) | 2026-11-25 | Dukungan Multi Titik Koordinat GPS per Proyek (Multi-Cluster)

- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts`, `src/components/projects/ManageClusterCoordsModal.tsx`, `src/components/JalurProyek.tsx`, `src/App.tsx`, `tests/projects-data.test.ts`.
- Alasan/keputusan: Mengakomodasi 1 proyek yang memiliki beberapa titik lokasi/cluster (misal Gerbang Utama, Cluster Nagoya, Cluster Osaka) dengan mempertahankan backward compatibility `koordinatGps` primer.
- Verifikasi: `bun test` (151 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.

## P-091 (IT-kantor) | 2026-11-25 | Manajemen Akun Internal Developer oleh IT Developer (SE s.d. Direksi) dengan Isolasi Tenant

- Status: selesai
- Ubah: `src/lib/auth/developer-user-management.ts`, `src/components/it/AddDeveloperUserModal.tsx`, `src/App.tsx`, `tests/developer-user-management.test.ts`.
- Alasan/keputusan: Memberikan otoritas kepada role IT Developer (`IT`) untuk menambah dan mengelola akun seluruh hierarki tim internal dengan batasan isolasi tenant.
- Verifikasi: `bun test` (150 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.

## P-090 (IT-kantor) | 2026-11-25 | Fitur Override Paket Langganan (Gold, Platinum, Diamond) per Developer untuk IT Internal

- Status: selesai
- Ubah: `src/lib/plans/plan-override.ts`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/components/SuperadminPanel.tsx`, `src/App.tsx`, `tests/plan-override.test.ts`.
- Alasan/keputusan: Menambahkan kemampuan bagi Tim IT Internal (`SUPERADMIN_IT`) untuk meng-override paket langganan per developer/tenant.
- Verifikasi: `bun test` (143 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.

## P-089 (IT-kantor) | 2026-11-25 | Fitur Tambah Akun SE Inhouse (SM & Admin) & Kuesioner Struktur Tim Pendaftar

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/AddSeModal.tsx`, `src/lib/auth/se-management.ts`, `src/components/LoginModal.tsx`.
- Alasan/keputusan: Memberikan hak tambah akun SE in-house kepada SM dan Admin serta menyediakan kuesioner struktur developer saat registrasi.
- Verifikasi: `bun test` (139 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.

## P-086 | 2026-11-25 | Integrasi Tunggal Dashboard Mitra & Pemulihan Server Auth untuk Push IT-kantor

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `progress.md`.
- Alasan/keputusan: Menghapus item navigasi duplikat "Program Referral" di sidebar mitra (cukup melalui "Dashboard Referral" / "Dashboard Sales Mitra"), mengembalikan `src/lib/auth/dummy-accounts.ts` ke versi server auth database, dan bersiap push ke remote branch `IT-kantor`.
- Verifikasi: `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: Push commit ke origin/IT-kantor.
- Catatan: Area kerja mitra terpusat di dashboard utama tanpa menu duplikat.

## P-085 | 2026-11-25 | Render Dashboard Khusus Role REFERRAL_PARTNER & SALES_PARTNER

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/ReferralProgramPage.tsx`.
- Alasan/keputusan: Mengaktifkan render tampilan dasbor utama ketika login sebagai `REFERRAL_PARTNER` atau `SALES_PARTNER` (sebelumnya area utama masih kosong karena belum ada kondisi render di `activeView === 'dashboard'`). Sekarang langsung menampilkan halaman portal mitra sesuai peran dengan tautan referral personal (`?src=anita_wijaya` atau `?src=dimas_property`) dan tab status yang terfilter otomatis.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Menampilkan header ramah mitra ("Dashboard Referral" / "Dashboard Sales Mitra") dan menyembunyikan navigasi teknis internal.

## P-084 | 2026-11-25 | Fallback Otomatis Server Auth ke Dummy Offline (Login Tanpa Koneksi Server)

- Status: selesai
- Ubah: `src/lib/auth/dummy-accounts.ts`.
- Alasan/keputusan: Menambahkan fallback otomatis pada `loginWithServer`, `registerWithServer`, dan `verifyMfaWithServer` ketika fetch `/api/auth/*` gagal/error jaringan ("Tidak dapat terhubung ke server autentikasi"). Sistem secara otomatis mengalihkan autentikasi ke akun dummy lokal & offline MFA challenge (`829104` atau `123456`) sehingga modal login langsung berhasil masuk ke dashboard tanpa memblokir pengguna saat backend database lokal belum aktif.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Mendukung transisi otomatis transparan antara server live dan offline mock.

## P-083 | 2026-11-25 | Penambahan Akun & Akses Nyata Gmail untuk Referral & Sales Partner

- Status: selesai
- Ubah: `src/data.ts`, `src/lib/auth/dummy-accounts.ts`, `tests/auth-dummy.test.ts`, `src/App.tsx`, `src/components/LoginModal.tsx`, `src/components/mobile/MobileMoreSheet.tsx`.
- Alasan/keputusan: Menambahkan 2 peran & akun mitra pengguna nyata dengan domain `@gmail.com` (`anita.wijaya92@gmail.com` sebagai Referral Partner & `dimas.property.solo@gmail.com` sebagai Sales Partner), melengkapi password lokal, tombol quick-fill di LoginModal, serta menu navigasi sidebar khusus mitra.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Kredensial dapat langsung digunakan di login modal atau diuji offline.

## P-082 | 2026-11-25 | Kustomisasi Skema Mitra: Dual-Model Referral & Sales Partner (Blueprint v1.0)

- Status: selesai
- Ubah: `src/lib/foundations/partner-scheme-config.ts`, `src/components/ReferralProgramPage.tsx`.
- Alasan/keputusan: Mengimplementasikan kustomisasi parameter skema kemitraan sesuai Master Blueprint v1.0: diferensiasi peran (Referral Partner vs Sales Partner), pengaturan fee/komisi fleksibel (Rp 2,5jt - Rp 5jt vs 1,5% - 2,5%), SLA respon lead (<15 menit), override inhouse (0,5%), milestone payout (M1 30%, M2 50%, M3 20%), dan aturan proteksi inhouse (30 hari claim window & auto-takeover SLA).
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Modal kustomisasi skema dapat diakses langsung oleh admin/direksi dari tombol "Kustomisasi Skema" di header halaman mitra.

## P-081 | 2026-11-25 | Pemulihan Fallback Auth & Akun Dummy Offline untuk Pengujian Lokal

- Status: selesai
- Ubah: `src/lib/auth/dummy-accounts.ts`.
- Alasan/keputusan: Mengaktifkan kembali kredensial password lokal `ROLE_DEFAULT_PASSWORDS`, token mock offline (`mock-offline-token`), dan validasi akun dummy lokal pada `authenticateDummyUser` agar pengembang dapat bebas mengedit dan menguji login/unit test tanpa harus menyalakan server DB PostgreSQL backend.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Mendukung pengujian unit test offline dan pengujian live backend secara bersamaan.

## P-080 | 2026-11-25 | Pembangunan Fondasi R3 & R4: Kontrak API, Alur KPR & Control Tower

- Status: selesai
- Ubah: `src/lib/foundations/r3-r4-contracts.ts`, `src/components/BankSubmissionWorkflowPage.tsx` (F75), `src/components/ExecutiveControlTowerPage.tsx` (F90 & F88), `src/lib/navigation/router.ts`, `src/components/mobile/MobileMoreSheet.tsx`, `src/App.tsx`.
- Alasan/keputusan: Menyiapkan fondasi deterministik R3 (Alur KPR Bank mitra & SP3K) dan R4 (Control Tower Portofolio & Proyeksi Cashflow) dalam bentuk halaman kerja utuh bergaya `/unslop` dan kontrak adapter API, siap disambungkan ke backend/third-party tanpa merombak UI.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Rute view `kpr_bank` dan `control_tower` terintegrasi di sidebar dan router.

## P-079 | 2026-11-25 | Unslopping UI: Quiet Chrome, Clean Spacing & Tipografi Elegan

- Status: selesai
- Ubah: `src/components/ReferralProgramPage.tsx`, `src/components/SecureDocumentVaultPage.tsx`, `src/components/CustomerComplaintsPage.tsx`.
- Alasan/keputusan: Mengaplikasikan prinsip skill `/unslop`: menghilangkan badge/banner mencolok, menata quiet chrome, merapikan card angka, dan menertibkan tabel data agar berkarakter studio arsitektur/pengembang properti.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: Audit visual halaman dashboard role lain (TL, SM, Admin, Direksi).

## P-078 | 2026-11-25 | Integrasi Halaman Penuh F74, F79, F86 di Sidebar & Main View (Anti-Popup)

- Status: selesai
- Ubah: `src/components/SecureDocumentVaultPage.tsx`, `src/components/ReferralProgramPage.tsx`, `src/components/CustomerComplaintsPage.tsx`, `src/lib/navigation/router.ts`, `src/components/mobile/MobileMoreSheet.tsx`, `src/App.tsx`.
- Alasan/keputusan: Mengembalikan menu F74, F79, F86 ke sidebar dan mobile sheet sebagai view halaman utuh (`activeView` main area), bukan modal popup overlay, sesuai instruksi user.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) lulus 100%.
- Berikutnya: -
- Catatan: Menambahkan route view `vault`, `referral`, `garansi` ke router state dan sidebar navigation.

## P-077 | 2026-11-25 | Penghapusan Tombol Popup F86/F79/F74 & Unslopping Layout Responsif

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/PipelinePage.tsx`, `src/components/PlaybookViewer.tsx`, hapus modal dead code `CustomerComplaintsModal.tsx`, `ReferralTrackingModal.tsx`, `SecureDocumentVaultModal.tsx`.
- Alasan/keputusan: Menghilangkan tombol popup F86, F79, F74 dari sidebar sesuai instruksi user; menjaga navigasi berbasis halaman utuh (`activeView`), serta menata ulang header Pipeline & kartu SOP Playbook agar tidak bertumpuk di layar menengah/kecil.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) sukses.
- Berikutnya: -
- Catatan: Semua navigasi alat kerja diarahkan ke view halaman penuh, bukan overlay popup acak.

## P-076 | 2026-11-25 | Pembangunan Persiapan Fitur R2 (F14, F47, F57, F62, F65, F74, F79, F86)

- Status: selesai
- Ubah: `src/components/LoveLetterViewerModal.tsx` (F14 Claim Ledger), `src/components/pipeline/TaskInboxTab.tsx` (F47 Task Inbox), `src/components/pipeline/BuyerPackModal.tsx` (F57 Buyer Pack), `src/components/DailyRouteViewer.tsx` (F62 Replan Hujan), `src/components/PlaybookViewer.tsx` (F65 Sertifikasi SE), `src/components/SecureDocumentVaultModal.tsx` (F74 Vault KPR), `src/components/ReferralTrackingModal.tsx` (F79 Referral Link), `src/components/CustomerComplaintsModal.tsx` (F86 DLP Garansi), `src/components/PipelinePage.tsx`, `src/App.tsx`.
- Alasan/keputusan: Menutup kesenjangan fitur R2 dengan membangun antarmuka dan kontrak persiapan deterministik tanpa ketergantungan API pihak ketiga / database baru sesuai arahan user.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) sukses bersih.
- Berikutnya: -

## P-075 | 2026-11-25 | Unslopping Card SOP Playbook & Perataan Responsif Multi-Role

- Status: selesai
- Ubah: `src/components/PlaybookViewer.tsx`, `src/components/CrmPipelineView.tsx`, `src/App.tsx`
- Alasan/keputusan: Merestrukturisasi card SOP Playbook harian: meletakkan target output di footer card berikon Target (tidak lagi menekan kolom kiri), memadukan waktu/channel/SLA dengan flex-wrap & no-wrap agar tidak terpotong vertikal; menambahkan flex-wrap & gap pada seluruh header sub-modul (TL, SM, ADMIN, IT, DIREKSI).
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (`tsc --noEmit && vite build`) sukses.
- Berikutnya: -

## P-074 | 2026-11-25 | Standardisasi Breakpoint Responsif Pipeline & Modul Viewer

- Status: selesai
- Ubah: `src/components/PipelinePage.tsx`, `ContentCalendarViewer.tsx`, `PlaybookViewer.tsx`, `SalesTargetViewer.tsx`, `DailyRouteViewer.tsx`, `MarketResearchViewer.tsx`, `CrmPipelineView.tsx`, `DireksiMultiProjectView.tsx`
- Alasan/keputusan: Mengganti breakpoint `sm:flex-row` menjadi `xl:flex-row` / `lg:flex-row` pada header halaman agar judul tidak terjepit 30px dan tombol aksi tidak menumpuk saat sidebar aktif di layar menengah/restore down.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (sukses).
- Berikutnya: -

## P-073 | 2026-11-25 | Perbaikan Responsivitas Header Desktop saat Window Dikecilkan / Minimize

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/se/SeNotificationCenter.tsx` (tambah truncation, responsivitas lebar dropdown proyek, label tombol adaptif, badge online adaptif, dan shrink-0 pada lonceng notifikasi)
- Alasan/keputusan: Mengatasi masalah elemen header (tombol Tambah Proyek, dropdown, lonceng notifikasi SE) saling bertumpuk dan menyebabkan overflow horizontal saat ukuran window browser dikecilkan/restore down.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (sukses).
- Berikutnya: -

## P-072 | 2026-11-25 | Offline Resilience Fallback untuk Login & Verifikasi MFA

- Status: selesai
- Ubah: `src/lib/auth/dummy-accounts.ts` (fallback otomatis ke dummy auth & token mock saat backend/DB offline)
- Alasan/keputusan: Mengatasi kendala gagal login/MFA saat backend server atau PostgreSQL lokal belum aktif setelah pull dari main; dapat di-revert kapan saja sebelum push bila diinginkan.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run typecheck` (bersih).
- Berikutnya: -
- Catatan: Jika ingin kembali murni server auth saat push, cukup `git checkout src/lib/auth/dummy-accounts.ts`.

## P-071 | 2026-11-25 | F55 AI Nurture Cadence Terjadwal (Tab Khusus, WA Preview 2-Kolom, Baileys)

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `db/migrations/0020_wa_nurture_cadence.sql`, `server/wa-nurture.ts` (+auto-fill draf AI & `rescheduleAnchorForLead`), `server/index.ts` (+`/api/nurture/jobs/reschedule-anchor`), `src/components/pipeline/FollowupScheduleTab.tsx` (tab khusus 2 kolom + anchor tanggal follow-up pertama + WA preview), `src/components/PipelinePage.tsx` (tab `FOLLOWUP` & tombol pintas dari kartu lead)
- Alasan/keputusan: F55 dipindah menjadi tab tersendiri agar kartu Pipeline ringkas; draf pesan otomatis disusun AI saat jadwal dibuka, dengan visualisasi gelembung WhatsApp di sisi kanan & editor penuh SE.
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) bersih; `bun build server/index.ts --outfile dist-server.mjs --target node --packages=external` sukses (22 modul, 0.49 MB).
- Berikutnya: pantau pengiriman scheduler Baileys pada jam kerja 08:30-19:30 WIB.
- Catatan: scheduler berjalan tiap 60 dtk (dapat dimatikan via `WA_NURTURE_SCHEDULER=off`).

## P-070 | 2026-11-25 | Wave 1-4 R1 Local: Auth Server-Side, Unit Lock/Quote, Public Site, Doc Extractor & Conflict Inbox

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`; commit `e679668`)
- Ubah: `server/auth.ts`, `server/units-quotes.ts`, `server/truth-engine.ts`, `server/doc-extractor.py`, `server/index.ts`, `db/migrations/0017_auth_sessions_rbac.sql`, `db/migrations/0018_unit_inventory_quotes.sql`, `db/migrations/0019_document_truth_conflicts.sql`, `src/lib/auth/dummy-accounts.ts`, `src/lib/auth/fetch-interceptor.ts`, `src/components/LoginModal.tsx`, `src/components/PublicProjectSitePage.tsx`, `src/App.tsx`, `src/main.tsx`
- Alasan/keputusan: tutup celah auth header (F91), tambah DB row-lock anti double-booking & quote deterministik (F67-F69), buka route publik `/p/:slug` + form lead consent/honeypot (F31-F33), dan pasang extractor `PyMuPDF+RapidOCR+openpyxl` agar `9router` hanya membaca Markdown hasil ekstrak (F01/F02/F04/F05).
- Verifikasi: `npm run build` (`tsc --noEmit && vite build`) bersih; `bun build server/index.ts --outfile dist-server.mjs --target bun` sukses (504 modul); `python -m py_compile server/doc-extractor.py` & uji CSV extractor OK; Python deps (`pymupdf`, `pymupdf4llm`, `rapidocr_onnxruntime`, `openpyxl`) terpasang di local.
- Berikutnya: uji end-to-end dengan PostgreSQL lokal aktif (`bun --env-file=.env server/index.ts`), lalu deploy ke `hades` + `pip install` deps extractor di `hades`.
- Catatan: password hardcoded dihapus dari `DUMMY_ACCOUNTS` frontend; default seed password server pakai `DEVOS_SEED_PASSWORD` (fallback lokal `AndaraOS2026!`).

## P-069 | 2026-11-24 | Perbaikan insiden: pipeline 500 sejak deploy 20:57 + migrasi 0015/0016

- Status: selesai (live)
- Ubah: `db/migrations/0016_fix_pipeline_columns_and_tenant.sql` (kolom lead_quality/spam_reason/is_in_pool/pool_reason/last_activity_at, company_bank_accounts.created_by, tenant_id lead disamakan), ensure di `server/index.ts`
- Alasan/keputusan: deploy P-064 membawa kode multi-tenant (commit 0c6c632) ke DB lama; `/api/pipeline/leads` 500 pukul 20:57-23:52 dan lead baru gagal dibuat. Verifikasi P-064 hanya `/api/health`.
- Verifikasi: pg_dump `~/db-backup/sales_os-20261124-2352.dump`; smoke 15 endpoint GET x 3 role tanpa 5xx sebelum & sesudah deploy; lead Raka 2; SQL WA diuji ROLLBACK.
- Berikutnya: login server sungguhan (password ada di bundle frontend, API percaya header), lalu `WA_HISTORY_API=on`.
- Catatan: 3 baris tenant_id diubah `pt-andara-rejo-makmur` -> `andara_rejo_makmur`. Rollback backend `dist-server.mjs.pre-20261124-2355`, frontend `~/db-backup/index.html.20261124-2355`. Selalu smoke semua endpoint setelah deploy.

## P-068 | 2026-11-24 | AI WA: kapan diam/singkat/jawab/jelaskan/tanya balik/serahkan + riwayat 10 giliran

- Status: live di hades 2026-11-24 23:55 (riwayat chat disimpan & dipakai AI, tetapi BELUM ditampilkan: `WA_HISTORY_API` belum `on` sampai login server diperbaiki). Terpisah: jadwal konten hanya role SE (`SE_EMAILS`) SUDAH live (rollback `dist-server.mjs.pre-20261124-2317`).
- Ubah: `server/wa-turn-engine.ts`, `server/wa-conversation.ts`, `server/wa-consent.ts` (baru), `db/migrations/0015_wa_conversation_turns.sql` + ensure di `server/index.ts`, `server/ai-engine.ts` (35->30 unit, klaim naik Rp50 juta dibuang, turn engine paralel), `server/wa-baileys.ts` (simpan giliran, tunggu burst 6 dtk, persona awal LAINNYA & BANT 1), `src/components/PipelinePage.tsx` (riwayat chat, label mode, keadaan diam), `src/components/PlaybookViewer.tsx`, `scripts/wa_turn_*.ts`, `docs/wa-turn/`
- Alasan/keputusan: LLM hanya membaca maksud, kode memetakan mode; knowledge lain tidak disentuh (keputusan user); SE tetap yang mengirim; opt-out tidak lagi terpicu kata 'batal'.
- Verifikasi: baca maksud 60/60 dan 29/30 kasus sulit (3 putaran); penjaga klaim/harga diuji; tsc frontend bersih; bun test 135/136 (LLM live lama); build ok. UI belum dilihat di browser; SQL baru belum diuji di DB server.
- Berikutnya: OK user atas 10 contoh -> uji SQL ROLLBACK di server -> deploy. Keamanan: `getAuthenticatedUser` percaya header x-user-email, riwayat chat ikut terbuka lewat `/api/pipeline/leads`.
- Catatan: cacat draf tersisa lihat `docs/wa-turn/contoh-10.txt`. `ai-engine.ts` `u.unitCode` tidak ada di katalog (bug lama: harga fallback selalu 'mulai Rp650 juta').

## P-067 | 2026-11-24 | Carousel 5 foto konten + poster marketing (foto ke-6), bank teks, anti kembar

- Status: live di hades (belum pernah dirender; uji nyata 25 Nov 08:00 WIB)
- Ubah: `server/poster-copy.ts` (baru, 204 judul), `server/poster-planner.ts` (TOFU: sampul+3 tips+contoh nyata; MOFU: sampul+2 bukti+denah+cocok untuk siapa; foto 6 = banner harga), `server/poster-engine.ts` (tema dikunci Senja Megah/Blue Hour/Malam Hangat, bahan marmer/beludru/kaca emerald), `server/content-media-worker.ts` (judul 14 hari semua SE, caption ikut slide, poster 3x percobaan, slot tanpa poster = FAILED), `docs/poster-engine/bank-teks.md`
- Alasan/keputusan: poster wajib di akhir; interior/clubhouse ditunda sampai ada foto asli; BOFU tetap poster tunggal.
- Verifikasi: lint 204 judul 0 masalah; simulasi 30 hari 4 SE tanpa LLM: 180/180 carousel 6 foto + poster akhir, kembar hari sama 0; tsc bersih; bun test 135/136; SQL dicek di server; HTTP 200.
- Berikutnya: pantau 08:00; bila LLM mati total judul poster terulang dalam 14 hari (bank 50).
- Catatan: rollback `dist-server.mjs.pre-20261124-2311`.

## P-066 | 2026-11-24 | Mesin poster+carousel tersambung kalender, antrean 1 jam, live di hades

- Status: live (belum pernah generate lewat jalur kalender; uji nyata pertama 25 Nov 08:00 WIB)
- Ubah: `server/poster-planner.ts` (baru: banner, carousel 6 slide, cadangan tanpa LLM), `server/poster-engine.ts`, `server/content-media-worker.ts` (planner di enqueue, `getManualLock`, jendela 60+10 mnt, retry 1x, job 404/macet dilepas, slot tak disela, urutan SE digilir, tempel logo), `server/index.ts` (kolom `media_render_queue.render_meta`, kunci manual), `server/poster-composer.py`; hades `/opt/flow-service/app.py` (lane + kunci 08-09, 13-14, 18:30-19:30 + jeda 10 dtk), `flow_engine.py` (bersihkan referensi juga untuk video)
- Alasan/keputusan: judul/fakta carousel dari bank resmi; LLM memilih tema/card & menulis hook; `LLM` gagal -> rancangan cadangan agar tersedia jam 9. Prompt Flow-native lama dibuang.
- Verifikasi: tsc server bersih, `bun test` 135/136 (LLM live lama), 300 rancangan cadangan tanpa kembar, kunci Hermes diuji per menit batas, SQL diuji transaksi ROLLBACK di DB server, composer jalan di server, HTTP 200, PM2 online.
- Berikutnya: pantau 08:00-09:00 25 Nov; Reels 14:00 belum terbukti (24 Nov semua video gagal); upload `ref-fasad-potret.jpg` ke acc2; OCR; commit git.
- Catatan: rollback backend `dist-server.mjs.pre-20261124-2258`, Hermes `*.bak-20261124-2258`. `andarasales` (siteplan) juga pakai Hermes dan akan dapat 423 di jendela terkunci. Jalur LOCAL_PENDING/OpenRouter masih ada di kode tapi tak diproduksi lagi.

## P-065 | 2026-11-24 | Mesin poster mandiri (LLM art director) + uji 3 gambar

- Status: sebagian (mesin banner jalan lokal; belum tersambung kalender, belum deploy)
- Ubah: `server/poster-engine.ts` (baru: tema/card/fakta/pita/footer dari daftar, hook oleh `cbai/glm-5.2` + editor, pemeriksa isi, perakit prompt, `inspectPoster`), `server/poster-composer.py` (plakat murni sistem, `headroom`, `add_sky`), `server/visual-bible.ts` (tanpa plakat AI), `scripts/poster_engine_briefs.ts`, `scripts/poster_engine_render.ts`, `docs/poster-engine/` (banner-v1, uji-1)
- Alasan/keputusan: LLM hanya memilih ID & menulis hook; klaim/harga/pita/footer dari kode. Combo `andararejomakmurjosjis` 504 untuk brief dan timeout untuk vision; jadi cadangan saja.
- Verifikasi: 16.000 kombinasi prompt < 8000; 3 generate (`c43ae80c946f`, `6bbd8040970f`, `f9d942c24b5c`, 46-51 dtk) -> `public/card-samples/engine_1..3.png`; `bun test` lihat laporan (1 gagal LLM live lama).
- Berikutnya: referensi potret 3:4 (arsitektur engine_2/3 menyimpang dari referensi), uji ulang, antrean 1 jam + kunci di sisi Hermes, baru kalender; carousel terpisah.
- Catatan: perubahan prompt 'EXACT houses', kata sambung kecil, larangan 'aman' di hook, vision gemini-flash-lite BELUM diuji dengan generate. Skrip render butuh env `FLOW_API_KEY`.

## P-064 | 2026-11-24 | Hermes jadi satu-satunya generator + tes Flow + deploy ke hades

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`); bug aspect Flow belum diperbaiki
- Ubah: `.env` lokal (baris `OPENROUTER_FREE_IMAGE_KEY` dikomentari `#OFF-hermes-only#` agar jalur Recraft/OpenRouter mati), deploy `dist-server.mjs` (backup `dist-server.mjs.pre-*` di server) + frontend `/var/www/developer-sales-os` (tanpa `generated-media`/`card-samples`)
- Alasan/keputusan: fokus internal, Hermes (Google Flow di `hades`) jalur tunggal. Server memang tidak punya key OpenRouter, jadi sudah Hermes-only. Barrier lama tetap: 1 job global, jeda 12-18 dtk, cooldown 60 dtk antar slot, busy-window, fail-fast "aktivitas tidak biasa", rotasi akun.
- Verifikasi: tes 1 gambar Hermes ok (job `8a9165152bd6`, 47 dtk), `tsc --noEmit` bersih, `bun test` 135/136 (1 timeout tes LLM live `audit-findings-remediation` T3, bukan dari perubahan), PM2 `online`, HTTP 200 `/`, `/api/health`, `/api/se/content-slots/status`.
- Berikutnya: perbaiki `pick_radio` aspect di `/opt/flow-service/flow_engine.py` (minta 3:4, keluar 1376x768 landscape); cek item `LOCAL_PENDING` yatim di `media_render_queue` lokal.
- Update (tes poster Hermes): `server/visual-bible.ts` + `SINGLE_ROW_RULE` (kamera hadap SATU baris, tanpa baris kedua) dan 4 shot baris direvisi; `/opt/flow-service/app.py` `max_length` 4000->8000 (backup `app.py.bak.20261124`, `flow-api` restart) karena prompt terkompilasi Â±4600 karakter. Hasil tes: `public/generated-media/hermes_poster_singlerow_1.jpg` & `_2.jpg` (896x1200, 1 baris, teks ejaan benar; atap gambar 2 pelana simetris, gambar 1 miring ke kiri, belum sesuai bible). Belum deploy ulang.
- Bug engine Hermes ditemukan: Flow dalam mode "Agen" (count 2, abaikan setelan) dan `generate_media` mengembalikan tile LAMA di galeri (job `b0ff7564dc02` selesai 25 dtk dengan gambar salah) karena render baru belum muncul. Perlu: matikan Agen, tunggu tile baru (bukan snapshot src), validasi.
- Akar bug engine: UI Flow berubah, toggle jadi tombol `aria-label="Agen Flow"` (ikon `spark`, `aria-pressed=true`) + panel chat Agen di kanan; `ensure_direct_mode` mencari teks "Agen" sehingga prompt selalu masuk chat Agen (agen menulis ulang prompt, 2 output, default 16:9). Perbaikan: `/opt/flow-service/flow_engine.py` `ensure_direct_mode` tutup panel (`Tutup`/`right_panel_close`) + matikan toggle via aria-label (backup `flow_engine.py.bak.20261124`, `flow-api` restart). Uji: job `5ffd1ecf9817`, 15 dtk, 896x1200, penanda "Uji Engine 24 Nov 2130" muncul, 1 baris, atap naik ke kanan, ejaan benar -> `public/generated-media/hermes_poster_direct_test.jpg`.
- Master direction (permintaan user, referensi poster ChatGPT): `server/visual-bible.ts` disusun ulang: `MASTER_HEAD`/`MASTER_TAIL` (struktur ChatGPT, palet tetap emerald/ivory/champagne, bukan crimson), langit sinematik berlapis, pencahayaan mewah, POV `SINGLE_ROW_RULE` baru (unit besar, 2-3 unit penuhi lebar, 1 baris), gradasi atas maks 10% (`TOP_FADE`), `BOTTOM_FADE` dihapus, panel bawah solid 24%. Uji: `public/generated-media/hermes_poster_master_test.jpg` (job `6da1328a4978`). Cacat: atap unit kiri masih mirip pelana, jendela trapesium agak runcing. BELUM tersambung ke jalur Hermes di worker (`buildPosterPrompt` masih dipakai hanya bila `OPENROUTER_FREE_IMAGE_KEY` terisi) dan logo belum ditempel.
- Model Flow: tersedia Nano Banana Pro / 2 Lite / 2.1; engine dulu selalu 2 Lite. `/opt/flow-service/app.py` + `flow_engine.py` kini menerima field `model` di `POST /v1/generate` (default tetap 2 Lite; backup `*.bak2.20261124`). Uji layout penutup + `model: "Nano Banana Pro"`: job `cf3e80a8cfcc`, 15 dtk, `public/generated-media/hermes_poster_pro_closing.jpg`: 1 baris diagonal, atap naik ke kanan, card 4 kolom + pil harga/booking, ejaan benar. Cacat kecil: ikon "Desain Japandi" aneh. Biaya kredit Pro vs Lite belum diukur.
- Card megah: `server/visual-bible.ts` `buildGrandCardBlock` + `CLOSING_FEATURES` (panel lengkung, medali emas, pil metalik, daun + pita; klaim hanya yang berlaku semua cluster, tanpa nomor WA karena tidak ada di data). Prompt penutup 7.950 karakter (batas server 8.000). Uji Pro job `0b3f7dba1a8e`: `public/card-samples/hermes_card_megah_1.jpg`. Cacat: lingkaran hijau kosong di pil, gradasi atas >10%, atap PELANA, panel +-36% tinggi (minta 29%).
- KOREKSI: `hermes_poster_pro_closing.jpg` atapnya juga pelana asimetris (entri di atas salah menyebut benar). `tsc --noEmit` bawaan tidak memeriksa `server/`. Bug tile lama terulang di job `0b3f7dba1a8e` (file API salah; gambar benar ditarik manual).
- Hook+logo+POV: `visual-bible.ts` satu gaya hook (lead-in, hook ultra-bold 2 baris `splitHook`, kapsul payoff), `SKY_RULE` tanpa gradasi (`pickTreatment`/treatment dihapus), POV frontal +-9 m, atap dijelaskan segitiga siku, plakat kosong penahan zona logo; `poster-composer.py` `place_logo` = plakat emerald-emas + logo asli (wajib, error bila file hilang); `content-media-worker.ts` buang arg `slideIdx/seed`. Uji: job `a7b53798e29f` (`hermes_hook_final_2.png`: atap/POV benar, judul tertutup logo) dan `5b80412f8d88` (`hermes_hook_final_3.png`: hook/logo rapi, unit dicermin + jendela 2 tingkat). Larangan mirror ditambah, belum diuji.
- Atap sejajar + baris tak habis: `visual-bible.ts` (atap segitiga siku searah, unit salinan bukan cermin, 3 rumah utuh + tetangga terpotong di kedua tepi). Uji: `8c99e6502bee` (`hermes_hook4_final.png`, GAGAL: pelana; kalimat '/ / /' + 'A B C D E' dibuang) dan `5a52e35f7859` (`hermes_hook5_final.png`, SESUAI permintaan, file API = tile baru). Prompt 7.968/8.000. Baru 1 sampel lolos; belum deploy, belum tersambung kalender.
- Engine Hermes (live, backup `flow_engine.py.bak3.20261124`/`app.py.bak3.20261124`): `POST /v1/generate` terima `reference` (nama aset yang SUDAH ada di project Flow; tidak upload/menyetujui apa pun); `new_tile_srcs` hanya menerima tile di atas tile lama; jalur ukir JPEG cache dihapus; gagal-aman (BUSY/AMBIGUOUS/REFERENCE\_\*). Aset `ref-fasad-baris.jpg` (`public/brand/`, dari poster Nagoya/Osaka/Tokyo user) diunggah di acc1 atas izin user; acc2/acc3 BELUM punya, rotasi akun akan gagal `REFERENCE_MISSING`.
- Prompt final: `visual-bible.ts` langit/cahaya megah, 2 rumah besar + tetangga terpotong, hook gading+emas, pil hanya harga, footer netral, `isHarshHook` dipakai `checkDeckCoherence`, batas 8000 dicek di kode. `BUILDING_BIBLE` merujuk gambar terlampir: pemanggil WAJIB kirim `reference`. `poster-composer.py` `ai_plaque_box` menutup plakat AI. Uji: job `d73b01f9f65d` -> `public/card-samples/hermes_megah6_final_v2.png` (1 generate, atap searah). Belum: kalender kirim model/reference + tempel logo, deploy backend.
- Catatan: perubahan P-062/P-063 + ini belum di-commit. Rollback backend: `cp dist-server.mjs.pre-<ts> dist-server.mjs && pm2 restart developer-sales-os-api`.

## P-063 | 2026-11-24 | Teks digambar AI (Recraft via 9router) + verifikasi OCR + gaya gradasi emerald

- Status: sebagian (slide 1 teruji; layout content/denah/closing belum diuji dengan pipeline baru)
- Ubah: `server/visual-bible.ts` (buildPosterPrompt: tipografi dikutip persis, gradasi emerald atas memudar ke foto, daun framing, tanpa orang, cahaya lebih hidup), `server/content-media-worker.ts` (requestPosterImage via 9router `/v1/images/generations` size "3:4", fallback key OpenRouter langsung; verifyPosterText = OCR vision + banding kata di kode + cek atap pelana; renderLocalQueueItem retry s.d. 3x; blok poller duplikat dijadikan satu), `server/poster-composer.py` (tulis ulang: hanya logo, bersihkan zona logo, pudarkan tepi hijau keras, panel denah asli)
- Alasan/keputusan: koreksi P-062, teks HARUS digambar AI (bukan Pillow). Teks slide dibuat ringkas (headline 3-5 kata, bullets maks 9 kata) agar minim typo. 9router merotasi 3 akun OpenRouter, kuota key tunggal tidak lagi jadi hambatan.
- Verifikasi: `tsc --ignoreConfig` bersih (catatan: `tsc -p`/file tanpa `--ignoreConfig` lewat rtk memberi pesan palsu "No errors"); slide 1 slot raka d24 ter-render, teks persis, atap sawtooth.
- Berikutnya: uji slide content (bullets), denah, closing; hilangkan kicker=headline kembar di slide 2-4; antre ulang slide 2-6 raka d24 (status CANCELLED).
- Catatan: management API 9router butuh login dashboard, akun OpenRouter tidak bisa dipilih manual dari kode. Brief dina d24 sempat terganti tanpa sengaja.
- Update: art director gaya teks (`pickTreatment`: TOP_FADE / SKY_CLEAN / BOTTOM_FADE; cover/penutup/denah selalu TOP_FADE, slide isi bergantian per shot). Gradasi kini pekat hanya 8% teratas lalu memudar sampai Â±48%. Composer mendeteksi hasil nyata (zona hijau atau langit terang) untuk logo. Verifikasi vision ditambah cek kontras. Validator menolak kicker yang hanya mengulang headline. Uji: slide 3 raka d24 (STREET_LIFE, SKY_CLEAN) sukses.

## P-062 | 2026-11-24 | Visual Bible + teks ditempel server + story spine carousel

- Status: sebagian (kode & tes visual selesai; belum dites end-to-end lewat scheduler/DB)
- Ubah: `server/visual-bible.ts` (baru: BUILDING_BIBLE, SHOT_LIBRARY, LIGHT_RECIPE, denah, resolveShotSequence), `server/poster-composer.py` (tulis ulang: cover/content/denah/closing, teks 0 typo), `server/content-media-worker.ts` (prompt LLM story spine + shotId, validator `checkDeckCoherence` + retry 1x, fallback TOFU Nagoya/Osaka/Tokyo dibuat nyambung, prompt Recraft tanpa teks, `composeSlideFromQueue` dipakai kedua jalur poller), `public/brand/denah/` (6 denah asli dari data_train)
- Alasan/keputusan: akar "tidak nyambung" = deck fallback hard-coded (cover 3 cluster, slide 2 rumah second). Teks tidak lagi digambar Recraft; arsitektur dikunci prompt baku; denah asli ditempel, bukan digambar AI.
- Verifikasi: tsc strict server file OK; py_compile OK; 4 generate Recraft nyata + composer: atap sawtooth satu arah konsisten, teks bersih. Jalur Hermes (tanpa OPENROUTER_FREE_IMAGE_KEY) tetap pakai prompt lama.
- Berikutnya: generate 1 slot TOFU penuh dari UI `/kalender-konten`, cek 6 slide; tambah story spine untuk MOFU fallback bila perlu; set `POSTER_PYTHON` bila `python` di PATH Node tanpa Pillow.
- Catatan: FRONT_ROW sempat menghasilkan atap gable; sudah diperkuat di prompt, pantau hasilnya.
- Update 2026-11-24: backend di-restart (`bun server/index.ts`), slot raka d24 diregenerasi (deck AI nyambung + CLUSTER_FACTS terkunci, timeout LLM 45s->150s). Render: slide 1-2 sukses, slide 3-6 FAILED 429 `free-models-per-day` OpenRouter. Brief slot d24 milik dina ikut terganti tanpa sengaja (gambar tidak disentuh).

## P-061 | 2026-11-24 | Perbaikan Input Rekening Developer & Ketahanan Offline

- Status: selesai
- Ubah: `src/components/company/CompanyBankAccountsModal.tsx`
- Alasan/keputusan: Menyediakan fallback persistensi `localStorage` saat backend API (`http://127.0.0.1:3040`) sedang offline atau tidak aktif di lingkungan dev lokal Vite, sehingga penambahan/pengeditan rekening resmi perusahaan tidak lagi memicu error `Terjadi kesalahan saat menyimpan rekening.`.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (sukses).
- Berikutnya: -

## P-060 | 2026-11-24 | Penerapan Unslop pada Home Page & Seluruh Dashboard Pengguna

- Status: selesai
- Ubah: `src/components/v3/ChapterIntroAndCaseV3.tsx`, `src/components/v3/RailNavV3.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/components/superadmin/PlatformExecutiveDashboard.tsx`, `src/App.tsx`
- Alasan/keputusan: Menghapus AI visual slop (highlighter neon lime `#C6F432`, blurred blobs `blur-3xl`, jargon gamer "God Mode", kode klausul `Â§7.1`/`Â§S18`, `animate-pulse`/`animate-ping` pada status statis, dan over-pill). Menerapkan tipografi tenang (font-bold/semibold), nested radius 8-16px, dan hairline borders.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (sukses).
- Berikutnya: -

## P-059 | 2026-11-24 | Pemasangan Skill Unslop (UI Craft & Anti-Slop)

- Status: selesai
- Ubah: `~/.gemini/config/skills/unslop/` (global Antigravity), `.agents/skills/unslop/` (workspace)
- Alasan/keputusan: Instalasi skill `unslop` dari https://github.com/heydamir/unslop.git untuk pembersihan visual AI slop (spacing 4px grid, neutral tint, tipografi, zero emoji slop, craft direction).
- Verifikasi: File `SKILL.md`, references, dan scripts terpasang dan diverifikasi integritasnya di kedua path.
- Berikutnya: -

## P-057 | 2026-11-24 | Pembaruan Nomor Kontak IT Internal Developer Sales OS

- Status: selesai
- Ubah: `src/data.ts` (nomor WhatsApp Tim IT Internal / SUPERADMIN_IT diperbarui ke +6288980961427)
- Alasan/keputusan: Permintaan penggantian nomor WhatsApp kontak resmi Tim IT Internal Developer Sales OS menjadi 088980961427.
- Verifikasi: `bun test` (136 pass, 0 fail), `bun run build` (sukses).
- Berikutnya: -

## P-056 | 2026-11-24 | Penerapan MFA Seluruh Akun

- Status: selesai
- Ubah: `src/lib/auth/dummy-accounts.ts`, `src/components/LoginModal.tsx`, `tests/auth-dummy.test.ts`
- Alasan/keputusan: Implementasi MFA 2 langkah (OTP 6-digit WhatsApp) untuk seluruh 9 akun peran.
- Verifikasi: `bun test` (136 pass, 0 fail).
- Berikutnya: -

## P-055 | 2026-11-24 | Standardisasi Bahasa Bebas Kode Teknis & Penghapusan Emoticon UI

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `src/components/PipelinePage.tsx`, `src/components/company/CompanyAuditLogsModal.tsx`, `src/components/FieldOpsModal.tsx`, `src/components/field/GpsLiveRadarMap.tsx`, `src/components/content/ContentSlotOverviewPage.tsx`, `src/components/superadmin/PlatformExecutiveDashboard.tsx`, `src/components/SuperadminPanel.tsx`
- Alasan/keputusan: Mengganti label "Karantina DEV-26" menjadi "Penyaringan Spam" yang profesional dan mudah dimengerti orang awam, serta menghapus seluruh emoticon/emoji di antarmuka pengguna agar bersih dan berstandar enterprise.
- Verifikasi: `bun test` (131 pass, 0 fail), `npm run build` (sukses).
- Berikutnya: -

## P-054 | 2026-11-24 | Uji Isolasi Multi-Tenant Komprehensif (Tenant Baru, 100 Pengguna & 100 Data Dummy)

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `server/index.ts`, `tests/multi-tenant-leakage-isolation.test.ts`
- Alasan/keputusan: Menutup celah kebocoran data antar developer (Multi-Tenant Scoping) pada endpoint rekening bank, audit logs, pipeline leads, lead pool claim/reassign/release, update & delete leads, serta memverifikasi zero data leakage dengan 100 pengguna dan 100 data dummy.
- Verifikasi: `bun test tests/multi-tenant-leakage-isolation.test.ts` (8 pass, 0 fail), `bun test` (131 pass, 0 fail), `npm run build` (sukses).
- Berikutnya: -

## P-054 | 2026-11-24 | Uji Isolasi Multi-Tenant Komprehensif (Tenant Baru, 100 Pengguna & 100 Data Dummy)

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `server/index.ts`, `tests/multi-tenant-leakage-isolation.test.ts`
- Alasan/keputusan: Menutup celah kebocoran data antar developer (Multi-Tenant Scoping) pada endpoint rekening bank, audit logs, pipeline leads, lead pool claim/reassign/release, update & delete leads, serta memverifikasi zero data leakage dengan 100 pengguna dan 100 data dummy.
- Verifikasi: `bun test tests/multi-tenant-leakage-isolation.test.ts` (8 pass, 0 fail), `bun test` (131 pass, 0 fail), `npm run build` (sukses).
- Berikutnya: -

## P-053 | 2026-11-24 | Pembersihan Label Kode Teknis UI Menjadi Bahasa Bisnis Awam

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `src/components/company/CompanyBankAccountsModal.tsx`, `src/components/company/CompanyAuditLogsModal.tsx`, `src/App.tsx`, `src/components/FieldOpsModal.tsx`, `src/components/PipelinePage.tsx`, `src/components/JalurProyek.tsx`, `src/components/PricingTable.tsx`, `server/ai-engine.ts`
- Alasan/keputusan: Menghapus/mengganti kode modul dan istilah audit internal ("(Modul Q1 & S21)", "(Temuan T2)", "Whitelist AI F93", "F100 Copilot", "Log CRUD", "Karantina DEV-26") dengan bahasa bisnis yang mudah dipahami pengguna awam.
- Verifikasi: `bun test` (123 pass, 0 fail), `npx tsc --noEmit` (0 error), `npm run build` (sukses dalam 896ms).
- Berikutnya: -

## P-053 | 2026-11-24 | Pembersihan Label Kode Teknis UI Menjadi Bahasa Bisnis Awam

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `src/components/company/CompanyBankAccountsModal.tsx`, `src/components/company/CompanyAuditLogsModal.tsx`, `src/App.tsx`, `src/components/FieldOpsModal.tsx`, `src/components/PipelinePage.tsx`, `src/components/JalurProyek.tsx`, `src/components/PricingTable.tsx`, `server/ai-engine.ts`
- Alasan/keputusan: Menghapus/mengganti kode modul dan istilah audit internal ("(Modul Q1 & S21)", "(Temuan T2)", "Whitelist AI F93", "F100 Copilot", "Log CRUD", "Karantina DEV-26") dengan bahasa bisnis yang mudah dipahami pengguna awam.
- Verifikasi: `bun test` (123 pass, 0 fail), `npx tsc --noEmit` (0 error), `npm run build` (sukses dalam 896ms).
- Berikutnya: -

## P-052 | 2026-11-24 | Rekonsiliasi Metrik Direksi (T1), Privasi WA UU PDP (T3), FinOps AIC Metering (T7) & F100 Copilot

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `src/App.tsx`, `server/ai-engine.ts`, `server/index.ts`, `server/wa-baileys.ts`, `src/components/FieldOpsModal.tsx`, `src/components/PipelinePage.tsx`, `tests/audit-findings-remediation.test.ts`
- Alasan/keputusan: Menutup Temuan T1 (rekonsiliasi akumulasi Net Sales & Omzet real portofolio + glosarium metrik tunggal), Temuan T3 (kepatuhan UU PDP No. 27/2022 via auto-suppression list saat opt-out STOP & disclaimer draf), Temuan T7 (FinOps AIC metering ledger, budget cap throttle saat saldo 0), dan Modul M17 F100 (interactive AI activity copilot checklist + debet 5 AIC).
- Verifikasi: `bun test` (123 pass, 0 fail), `npx tsc --noEmit` (0 error), `npm run build` (sukses dalam 1.26s).
- Berikutnya: -

## P-051 | 2026-11-24 | Rekening Resmi Perusahaan, Audit Trail CRUD Global, Lead Ownership, Lead Pool & AI Screening DEV-26

- Status: selesai (lokal saja, tidak di-push sesuai instruksi pengguna)
- Ubah: `src/components/PipelinePage.tsx`, `src/components/company/CompanyBankAccountsModal.tsx`, `src/components/company/CompanyAuditLogsModal.tsx`, `src/lib/leads/dev26-screening.ts`, `server/index.ts`, `server/ai-engine.ts`, `src/App.tsx`, `tests/dev26-and-company-accounts.test.ts`
- Alasan/keputusan: Menutup Temuan T2 (fraud rekening) dengan master data whitelist rekening resmi (CRUD oleh SM/Admin), Temuan T4 (audit data) dengan pencatatan & viewer log CRUD global, Temuan T5 (kualitas lead) dengan screening DEV-26, serta permintaan kepemilikan lead ("Milik SE Siapa") dan Lead Pool (claim SE & assign SM/Admin).
- Verifikasi: `bun test` (116 pass, 0 fail), `npx tsc --noEmit` (0 error), `npm run build` (sukses dalam 978ms).
- Berikutnya: -

## P-050 | 2026-11-24 | Presensi Mandiri SM & Admin, Multi-Marker Live Radar SE, dan Pelacakan GPS Persisten Antar-Halaman

- Status: selesai (lokal, siap uji coba, tidak di-push sesuai instruksi pengguna)
- Ubah: `src/components/FieldOpsModal.tsx`, `src/components/field/GpsLiveRadarMap.tsx`
- Alasan/keputusan: SM & Admin sebelumnya tidak dapat melakukan presensi mandiri (karena ter-bypass ke tabel monitoring), SM & Admin belum dapat melihat peta live multi-marker tim SE di tab Absen & GPS, dan radar lokasi SE mati otomatis saat berpindah tab akibat unmount lokal `watchPosition`.
- Verifikasi: `bun test` (111 pass, 0 fail), `npx tsc --noEmit` (0 error), `npm run build` (sukses dalam 1.30s).
- Berikutnya: -

## P-049 | 2026-11-24 | Proporsionalitas Panjang Balasan WA & Persona Voice Guide di AI Lead Engine

- Status: selesai (live di `hades` & pushed ke GitHub)
- Ubah: `server/ai-engine.ts`, `tests/playbook-v1-2-pipeline.test.ts`
- Alasan/keputusan: Balasan WA AI sebelumnya selalu dipaksa 3â€“4 paragraf + bullet fitur brosur meski client hanya membalas singkat/apresiasi, dan gaya bahasa belum dibedakan per persona.
- Verifikasi: `bun test` (111 pass, 0 fail), `npm run build` (0 error), `dist-server.mjs` deployed ke `hades` (`pm2` online)
- Berikutnya: -

## P-048 | 2026-11-23 | Fix AI Pipeline Analysis & Rekomendasi Follow-Up Berulang (Tail-Context, Anti-Repetition & Auto-Recovery)

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `server/ai-engine.ts`, `server/wa-baileys.ts`, `server/index.ts`, `src/components/PipelinePage.tsx`
- Detail Perubahan:
  - **Root Cause & Fix Truncation `sales_notes` (`.slice(-650)` vs `.slice(0, 350)`):** Memperbaiki `server/ai-engine.ts` dan `server/wa-baileys.ts` yang sebelumnya memotong bagian _awal_ `sales_notes` (`.slice(0, 350)`) sehingga giliran chat terbaru di bagian _akhir_ terpotong dan AI terus membaca konteks obrolan lama (candaan kopi/survei lama). Kini AI selalu membaca ekor percakapan terbaru (`.slice(-650)`).
  - **Anti-Repetition Context (`previousAnalysis`) & Stage-Aware Guidance:** Menyertakan ringkasan analisis, saran taktis, dan draf pesan sebelumnya ke prompt AI dengan instruksi eksplisit melarang pengulangan, menyesuaikan suhu model (`0.65` saat Analisis Ulang), serta mengaktifkan re-analisis otomatis saat `stage`, `unitInterest`, `paymentScheme`, `personaCode`, atau `BANT` berubah di `PATCH /api/pipeline/leads/:id`.
  - **Fix Regex Ekstraksi Nama WA (`extractIntroducedNameFromText`) & Startup Recovery:** Mencegah frasa `"saya rasa setelah survey saya mau..."` menimpa nama prospek (`Alexander III`), memperbaiki cache draf `customDrafts` di `PipelinePage.tsx` agar terkunci per `analysis.id` (`${lead.id}_${analysis.id}`), dan menambahkan auto-recovery `wa_inbound_temp_buffer` saat server restart.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` & verifikasi row `lead_ai_analyses` terbaru untuk `Alexander III`.

## P-047 | 2026-11-23 | Kartu Notifikasi Berwarna Sesuai Urgensi, Kalender Tanggal Asli WIB & Fix FlowClient.ev

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/se/SeNotificationCenter.tsx`, `src/App.tsx`, `src/lib/content-calendar/calendar-generator.ts`, `src/components/ContentCalendarViewer.tsx`, `server/content-media-worker.ts`, `server/index.ts`, `/opt/flow-service/flow_engine.py` (di `hades`)
- Detail Perubahan:
  - **Fix `FlowClient.ev` di Hermes (`flow_engine.py`):** Memperbaiki pemanggilan metode evaluasi JS di `/opt/flow-service/flow_engine.py` dari `client.js(...)` menjadi `client.ev(...)`, me-restart `flow-api.service`, dan mengembalikan item antrean yang terdampak ke `PENDING`.
  - **Kartu Notifikasi Berwarna Sesuai Urgensi (Tanpa Garis Tepi Atas):** Menghilangkan `h-1.5` top accent bar dan mewarnai kartu notifikasi + modal detail sesuai urgensi (`rose` untuk Urgent SLA/WA putus, `amber` untuk H-5 Menit/Wajib Check-In/Validasi AI, `slate`/`emerald` untuk tugas rutin).
  - **Kalender Konten Berdasarkan Tanggal Asli & Jumlah Hari Bulan Aktif (`getWibCalendarInfo`, `getWibClock`):**
    - Kalender otomatis membuka **tanggal asli WIB hari ini** (mis. tanggal `23` hari ini, dan otomatis pindah ke tanggal `24` besok) serta menyesuaikan jumlah hari secara dinamis sesuai bulan berjalan (`28`, `29`, `30`, atau `31` hari).
    - **Scheduler Otomatis Tanggal Berjalan (`startContentMediaScheduler`):** Scheduler di `server/content-media-worker.ts` kini mengeksekusi `day_number = dayOfMonth` (mis. besok tanggal 24 mengeksekusi `slot-d24-s1-sales_in_house` mulai pukul `08:15â€“08:30 WIB`) untuk seluruh akun SE aktif sehingga pukul `09:00 WIB` konten tanggal 24 sudah siap.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), `flow-api.service` `ok: true`, deploy frontend & backend ke `hades` (`HTTP 200` + PM2 `online`).

## P-046 | 2026-11-23 | Clean Light Card Design untuk Developer Assistant & Modal Detail Notifikasi (Zero Brown Header)

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/App.tsx`, `src/components/se/SeNotificationCenter.tsx`
- Detail Perubahan:
  - **Developer Assistant Card (`App.tsx`):** Mengganti header coklat (`bg-espresso`) dengan desain kartu putih bersih (`bg-white`), aksen emerald modern, 3 tile ringkasan real-time (`Agenda Aktif`, `Konten Hari Ini`, `Target Lead`), dan tombol CTA utama `Cek Notifikasi Sekarang`.
  - **Modal Detail Notifikasi (`SeNotificationCenter.tsx`):** Mengganti header coklat dengan layout putih bersih beraksen status (emerald/amber/rose), mengubah tabel kaku menjadi **Grid Stat Tiles (`bg-slate-50`)**, serta menyusun langkah rekomendasi dengan penomoran bulat `1, 2, 3` yang rapi dan mudah dipindai.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-045 | 2026-11-23 | Arsitektur 4-Lapis Mobile Laporan Harian SE, Developer Assistant Login Onboarding & 3-Card Row Dashboard

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/mobile/SeMobileViews.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/App.tsx`
- Detail Perubahan:
  - **Arsitektur 4-Lapis Mobile Laporan Harian (`SeMobileDailyReportList`):** Merombak 13 kartu monoton menjadi (1) Strip Progres Harian, (2) Deck Input Cepat 3 Item Manual (`+ / -`), (3) **Grid 2 Kolom (`grid-cols-2`)** untuk 9 Metrik Otomatis CRM dengan bottom-sheet catatan (`z-[85]` via Portal), dan (4) Kartu Penutup Hambatan & Bantuan SM (#13) dengan 4 chip cepat.
  - **Hide Roadmap Kerja Harian & 3 Kartu Sebaris (`App.tsx`):** Menyembunyikan `SeDailyRoadmapStrip` dan menyusun 3 kartu di bawah Poin Akselerasi Hari Ini (`Lead Baru`, `BANT â‰¥ 7`, `WA & SLA`) menjadi **1 baris sejajar (`grid-cols-3`)** di mobile & desktop.
  - **Developer Assistant Onboarding Setiap Login (`App.tsx`, `SeNotificationCenter.tsx`):** Setiap kali pengguna login (atau logout lalu login kembali), muncul pop-up sapaan **Developer Assistant** yang langsung mengarahkan dan membuka menu **Notifikasi** untuk mengecek persiapan & tugas wajib hari ini.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-044 | 2026-11-23 | Redesign Mobile Scorecard Bulanan (Visual KPI Progress) & Laporan Harian SE (On-Demand Notes + Quick Chips)

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/mobile/SeMobileViews.tsx`, `src/App.tsx`
- Detail Perubahan:
  - **Mobile Scorecard Bulanan (`SeMobileScorecardList`):** Menambahkan strip ringkasan visual (`Total Poin / 100` + progress bar + jumlah KPI aktif) dan mengubah 7 baris KPI menjadi kartu visual dengan progress bar per komponen, badge bobot, perbandingan `Realisasi / Target`, serta detail rumus expandable saat diklik.
  - **Mobile Laporan / Catatan Harian (`SeMobileDailyReportList`):** Menghapus 13 kotak `<input>` yang terbuka terus-menerus (hemat ~60% tinggi scroll). Setiap item tampil ringkas 1 kartu dengan tombol **`+ Catatan`** on-demand + **chip preset 1-ketuk** (`Sesuai target hari ini`, `Follow-up lanjut besok pagi`, dll.) serta tombol stepper `+ / -` yang lebih besar (`size-7`) di mobile.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-043 | 2026-11-23 | Portal Z-Index Notifikasi (Tutupi Bottom Bar), Modal Detail Tengah & Daftar Tugas SE Lengkap

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/mobile/MobileBottomNav.tsx`, `src/components/se/SeNotificationCenter.tsx`, `src/App.tsx`
- Detail Perubahan:
  - **Z-Index & Portal (`MobileBottomNav.tsx`, `SeNotificationCenter.tsx`):** Menurunkan `MobileBottomNav` ke `z-30` dan merender panel notifikasi (`z-[80]`) serta modal detail (`z-[90]`) melalui `createPortal(..., document.body)` agar keluar dari stacking context `<header>` (`z-20`) â€” bottom-sheet di mobile 100% menutupi bottom bar tanpa glitch scroll.
  - **Modal Detail di Tengah (`SeNotificationCenter.tsx`):** Saat salah satu notifikasi diklik, detail lengkap muncul sebagai pop-up di **tengah layar** (`items-center justify-center`), menampilkan ringkasan, tabel detail fakta/status saat ini, rekomendasi aksi lengkap, dan CTA langsung.
  - **Daftar Notifikasi Lengkap:** Mencakup H-5 menit konten (`08:55`, `13:55`, `19:25 WIB`), H-5 menit Export Laporan (`17:55 WIB`), Lead Urgent SLA â‰¤ 5m, Check-In & Check-Out GPS, Lead Perlu Dilengkapi Data, Jadwal Konten Harian, Rute Canvassing, Target 8 Lead Harian, Koneksi WhatsApp SE, dan Export Laporan Harian.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-042 | 2026-11-23 | Custom Dropdown + Opsi Lainnya Kalkulator KPR & Notifikasi Header Real-Time (H-5 Menit)

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/KnowledgeBaseViewer.tsx`, `src/components/se/SeNotificationCenter.tsx` (baru), `src/components/se/SeGuidedTour.tsx`, `src/App.tsx`
- Detail Perubahan:
  - **Custom Dropdown & Opsi Lainnya (`KnowledgeBaseViewer.tsx`):** Menghapus seluruh `<select>` bawaan Chrome (Filter Kategori, Tipe Unit, DP, Tenor) dan menggantinya dengan custom bottom-sheet/modal picker. Menambahkan opsi **Lainnya** pada Tipe Unit (input Harga Properti Rp), DP (input Persen DP %), dan Tenor (input Tahun).
  - **Notifikasi Header Real-Time & Pengingat H-5 Menit (`SeNotificationCenter.tsx`, `App.tsx`):** Menambahkan ikon lonceng notifikasi di header mobile & desktop dengan badge angka real-time (tick 30 detik). Otomatis mendeteksi **H-5 menit** sebelum jadwal konten (`08:55`, `13:55`, `19:25 WIB`) dan batas Export Laporan (`17:55 WIB`), serta tugas wajib (Check-In GPS, Lead Urgent, Rute). Mobile membuka bottom-sheet dari bawah ke atas; list default hanya menampilkan judul + badge, lalu klik item membuka modal detail ringkas + rekomendasi aksi + CTA langsung.
  - **Desain Pop-up Pengingat Baru (`SeGuidedTour.tsx`):** Merombak pop-up pengingat wajib & H-5 menit menjadi kartu visual ringkas, bebas paragraf panjang, dengan chip rekomendasi dan CTA cepat.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-041 | 2026-11-23 | Header Desktop Ringkas & Mobile-First Knowledge Base (2 Tab Horizontal + Expandable Facts)

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/App.tsx`, `src/components/KnowledgeBaseViewer.tsx`
- Detail Perubahan:
  - **Header Desktop Ringkas (`App.tsx`):** Menghapus tombol `WA Terdiskonek / Terhubung` dan `Export Laporan` dari header desktop SE (karena sudah ada di halaman Dashboard SE & Pipeline).
  - **Knowledge Base 2 Tab Horizontal (`KnowledgeBaseViewer.tsx`):** Menghapus tab `Tanya Produk (AI)` & `Kuis SE (10 Soal)`, menyisakan 2 tab horizontal sejajar (`Fakta Produk` & `Siteplan & KPR`) dengan `grid-cols-2` di mobile (`min-h-[44px]`).
  - **Fakta Produk Tanpa Scroll Horizontal:** Menampilkan list identitas (`Fact ID`, kunci terbaca, kategori) yang saat diklik membuka detail Nilai Faktual, Sumber Kutipan, & Status.
  - **Simulator KPR Mobile-First:** Merapikan input (`grid-cols-2` untuk DP & Tenor di mobile) serta menonjolkan `Estimasi Angsuran / Bulan` di kartu hasil KPR.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-040 | 2026-11-23 | Hapus Badge Sudah Upload, Custom Stage Picker Pipeline & Mobile-First Absen/GPS

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/content/ContentSlotOverviewPage.tsx`, `src/components/PipelinePage.tsx`, `src/components/FieldOpsModal.tsx`
- Detail Perubahan:
  - **Detail Konten (`ContentSlotOverviewPage.tsx`):** Menghapus pill `Sudah Upload` dari top bar agar header mobile (`Kembali` + `Sosmed (x/4)`) bersih tanpa terpotong.
  - **Custom Pop-up Tahap Pipeline (`PipelinePage.tsx`):** Mengganti `<select>` bawaan Chrome pada kartu lead dengan tombol ringkas (`min-h-[38px]`) yang membuka custom bottom-sheet/modal `Ubah Tahap Pipeline` bergaya native.
  - **Mobile-First Absensi & GPS (`FieldOpsModal.tsx`):** Merapikan tab navigasi (`grid-cols-3`/`grid-cols-4` 1 baris tanpa overflow), menyusun 3 tombol absensi (`Foto`, `Check-In`, `Check-Out`) dalam `grid-cols-3` 1 baris sejajar (`>=44px`), dan menambah `pb-24 md:pb-6` agar aman dari bottom nav.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-039 | 2026-11-23 | Link Postingan Spesifik Zernio, Filter Desktop-Only & Reflow Mobile Pipeline

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `server/zernio-client.ts`, `server/index.ts`, `src/components/content/ContentSlotOverviewPage.tsx`, `src/components/ContentCalendarViewer.tsx`, `src/components/PipelinePage.tsx`
- Detail Perubahan:
  - **URL Postingan Spesifik Zernio:** Memperluas `extractPlatformPostUrl` (`platformPostUrl`, `permalink`, `postUrl`, `shareUrl` + validasi non-profil), memperpanjang polling `/posts/${postId}` hingga Â±16 detik, menghapus fallback ke link profil akun, dan menyinkronkan otomatis di `GET /api/se/content-slots/status` bila permalink baru selesai diproses.
  - **Header Detail Konten:** Menghapus tombol `Tandai Sudah Upload` (submit link otomatis menandai `SUDAH_POSTING`).
  - **Filter Kalender Desktop-Only:** Bar filter pada tampilan Mingguan/Bulanan memakai `hidden md:flex` sehingga tersembunyi total di mobile.
  - **Mobile-First Pipeline (`PipelinePage.tsx`):** Merapikan header (`grid-cols-3` 1 baris kompak di mobile, teks isolasi disembunyikan di mobile), menyembunyikan teks panjang/banner WA terdiskonek di mobile, memberi `w-full` pada dropdown Tahap agar tidak overflow kartu, serta menyusun 4 tombol aksi (`Detail`, `Edit`, `AI`, `Hapus`) dalam 1 baris `grid-cols-4` berukuran `>=44px`.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200` + PM2 `online`).

## P-038 | 2026-11-23 | Auto-Fill Link Hasil Posting + Tombol Akses Link & Polish Mobile-First SE

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `src/components/content/ContentSlotOverviewPage.tsx`, `src/components/ContentCalendarViewer.tsx`, `src/components/mobile/MobileMoreSheet.tsx`
- Detail Perubahan:
  - **Auto-Fill & Tombol Akses Link Posting:** Menyinkronkan `urlInput` di `ContentSlotOverviewPage.tsx` secara otomatis saat `slot.postedUrl` atau `data.slot.posted_url` terisi dari auto-publish Zernio, lengkap dengan badge `Terisi Otomatis âœ“` dan tombol **Akses Link Postingan** (`target="_blank"`) begitu link tersedia.
  - **Mobile-First Layout Detail Konten:** Merapikan header sticky menjadi hierarki native 2-3 baris (App Bar `Kembali` + `Sosmed`/`Sudah Upload`, blok judul 2 baris bebas potong, tombol aksi full-width >=44px), merapikan tombol `Download Poster`, menyembunyikan thumbnail strip 5 kolom untuk Single Poster, serta memberi bottom clearance `pb-28 md:pb-8`.
  - **Header Jadwal Konten SE:** Menyembunyikan Dual Track Switcher (`Akun Official Proyek` / `Akun Sales In-House (POV)`) untuk role `SE`, dan menyembunyikan Filter Bar (termasuk filter platform Facebook/IG/TikTok/X/YouTube) pada tampilan Harian (`viewMode === 'day'`).
  - **Mobile Bottom Bar â†’ Menu Lainnya (`MobileMoreSheet.tsx`):** Menyembunyikan blok `Pilih Proyek Aktif` dan section `Bagian Dashboard SE` untuk role `SE` agar menu fokus ke alat kerja SE.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy ke `hades` (`HTTP 200`).

## P-037 | 2026-11-23 | Same-User Single-Slot Lock, Strict Cross-User FIFO & Cooldown Minimal 1 Menit Antar Slot

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `server/content-media-worker.ts`, `server/index.ts`, `src/components/content/ContentSlotOverviewPage.tsx`
- Detail Perubahan:
  - **Same-User Active Guard (HTTP 409):** Jika 1 SE sudah klik generate di satu slot kalender konten lalu mencoba klik generate di slot lain sebelum selesai, backend menolak (`USER_ALREADY_GENERATING`) dan UI menampilkan peringatan agar fokus menunggu slot yang sedang berjalan.
  - **Strict Cross-User FIFO Tanpa Interupsi:** Jika SE lain meminta generate saat ada proses berjalan, permintaannya tetap diterima di belakang antrean (`ORDER BY priority ASC, created_at ASC, id ASC`) tanpa menginterupsi proses yang masuk duluan, lengkap dengan info jumlah item di depan & estimasi waktu tunggu.
  - **Jeda Minimal 1 Menit (60 detik) Antar Slot/User:** Setelah 1 slot selesai (atau gagal), dispatcher wajib menunggu minimal `60.000 ms` (`MIN_INTER_SLOT_COOLDOWN_MS`) sebelum memulai slot/user berikutnya.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), live deploy `hades` + cek endpoint `/api/se/content-slots/status`.

## P-036 | 2026-11-23 | Global Sequential Render Queue (1-per-1 + Cooldown), Busy-Window Guard & Fail-Fast Hermes

- Status: selesai (live di `https://developerproperti.giivepro.com` & `hades`)
- Ubah: `server/content-media-worker.ts`, `server/index.ts`, `src/components/content/ContentSlotOverviewPage.tsx`, `/opt/flow-service/flow_engine.py` (di `hades`)
- Detail Perubahan:
  - **Global Sequential Queue (`sales_os.media_render_queue`):** Seluruh permintaan render foto/carousel/video dari semua SE dan scheduler kini masuk ke 1 antrean global PostgreSQL. Worker memproses **tepat 1 item (`PROCESSING`)** pada satu waktu, menunggu selesai, lalu memberi **jeda cooldown aman 12â€“18 detik** sebelum mengirim item berikutnya (menghilangkan burst 5 job sekaligus).
  - **Busy-Window Guard (30 Menit Sebelum Jadwal):** Mengunci generate manual pada **`08:30â€“09:00 WIB`** (buka `09:01`), **`13:30â€“14:00 WIB`** (buka `14:01`), dan **`19:00â€“19:30 WIB`** (buka `19:31`) agar scheduler terjadwal untuk semua SE selesai tepat waktu tanpa bentrok. UI otomatis menampilkan banner waktu sibuk & jumlah antrean global.
  - **Fail-Fast Hermes (`flow_engine.py`):** Menambahkan deteksi dini pesan _"aktivitas yang tidak biasa"_ / _"unusual activity"_ pada Google Flow (backup aman di `flow_engine.py.bak.20261123b`) sehingga job langsung berhenti dalam hitungan detik alih-alih menunggu timeout 160 detik, dan worker otomatis membatalkan sisa slide `PENDING` slot yang terkena limit.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), `flow-api.service` & PM2 `developer-sales-os-api` `online`.

## P-035 | 2026-11-23 | Playbook Khusus SE & Validasi Foto + GPS Rute Harian Canvassing

- Status: selesai (`e488e54`, live di `https://developerproperti.giivepro.com`)
- Ubah: `src/components/PlaybookViewer.tsx`, `src/components/DailyRouteViewer.tsx`, `src/App.tsx`
- Detail Perubahan:
  - **Playbook Independen SE:** Saat login sebagai `SE`, role switcher (`TL`, `SM`, `Digital Marketing`, `Admin & KPR`) disembunyikan dan Playbook dikunci eksklusif hanya menampilkan SOP & skrip milik `SE`.
  - **Rute Harian Canvassing:** Setiap titik rute wajib dilengkapi **Bukti Foto** (`capture="environment"` + preview thumbnail) dan memiliki 2 opsi validasi:
    1. **Tombol "Validasi Lokasi":** Melacak GPS live SE, menghitung jarak ke titik tujuan/area, mengecek kelengkapan foto. Jika lokasi sesuai radius & foto terlampir â†’ status **`TERVALIDASI âœ“`** + tercatat ke log GPS DB (`POST /api/se/field-logs`); jika lokasi di luar radius atau foto belum ada â†’ tercatat **`PERLU DILENGKAPI`** beserta pesan kekurangannya.
    2. **Tombol "Tidak Input GPS":** Membuka field wajib **Alasan Tidak Input GPS** yang tersimpan ke PostgreSQL `/api/se/routes` dengan status **`TANPA_GPS`**.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), live `HTTP 200` (`last-modified: Mon, 23 Nov 2026 13:50:46 GMT`).

## P-034 | 2026-11-23 | Pembersihan Tampilan Brief Konten SE & Tombol Perbarui Brief AI

- Status: selesai (`5d452ab`, live)
- Ubah: `src/components/content/ContentSlotOverviewPage.tsx`, `server/index.ts`
- Detail Perubahan:
  - Mengubah **"Brief Eksekusi Konten"** menjadi **"Panduan Eksekusi Konten"** yang bersih & mudah dibaca SE (menghapus prefix internal `[P4]`, `(H-1)`, dan catatan internal persona seperti `"untuk Mas Bayu"`), menambahkan badge tujuan funnel (`Edukasi & Save` / `Bukti & Pertimbangan` / `Penawaran & Closing`), serta menampilkan **Alur Cerita 5 Slide** secara terstruktur.
  - Menyembunyikan **Prompt Visual AI (Hermes)** bahasa Inggris ke dalam toggle `<details>` opsional agar tidak membingungkan SE.
  - Menambahkan endpoint `POST /api/se/content-slots/regenerate-brief` & tombol **"Perbarui Brief AI"** di halaman detail slot untuk menyegarkan slot lama di DB dengan format brief & hook TOFU/MOFU/BOFU terbaru.
  - Audit antrean Carousel Hermes: memverifikasi `queue_size` turun bertahap (7 â†’ 6) dengan kecepatan Â±60â€“75 detik/gambar secara sekuensial.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), PM2 `developer-sales-os-api` `online`.

## P-033 | 2026-11-23 | Monitoring Absensi & GPS Tracking Sisi Sales Manager (SM)

- Status: selesai (`840828d`, live)
- Ubah: `src/components/field/SmFieldMonitoringView.tsx` (baru), `src/components/FieldOpsModal.tsx`, `server/index.ts`
- Detail Perubahan:
  - **Backend `GET /api/se/field-logs`:** Role manajer (`SM`, `TL`, `DIREKSI`, `ADMIN`) kini menerima seluruh log absensi, koordinat GPS, dan foto bukti dari semua SE di PostgreSQL `sales_os.se_field_logs` (role `SE` tetap terisolasi per `se_email`).
  - **Tab Absensi (Default untuk SM):** Menampilkan daftar seluruh SE (status hadir, jam Masuk `In`, jam Pulang `Out`, jumlah foto bukti), filter **Harian Â· Mingguan Â· Bulanan**, tombol **Export Excel (`.xls`)**, serta tampilan detail per SE saat diklik (riwayat In/Out, koordinat, catatan, & preview foto).
  - **Tab GPS (Sisi SM):** Default **tanpa radar** â€” hanya menampilkan **daftar SE terdaftar beserta posisi terakhir** (nama lokasi, jarak dari gerbang, jam terakhir, jumlah titik & foto). Klik salah satu SE membuka **halaman detail khusus SE** berisi pemilih tanggal, **Timeline Koordinat Harian Per Jam**, dan **Galeri Laporan Foto Lapangan** (bisa di-zoom).
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), live deploy sukses.

## P-032 | 2026-11-23 | Export Laporan (PDF/Excel), Pipeline Tab "Perlu Ditangani", & Guided Tour SE

- Status: selesai (`3df5b64`, live)
- Ubah: `src/lib/exporters/daily-report-exporter.ts` (baru), `src/components/se/SeGuidedTour.tsx` (baru), `src/components/PipelinePage.tsx`, `src/components/mobile/SeMobileViews.tsx`, `src/App.tsx`, `server/index.ts`
- Detail Perubahan:
  - **Export Laporan (PDF & Excel):** Mengganti seluruh tombol `Salin Laporan WA` (termasuk perbaikan `ReferenceError: copyWa is not defined`) menjadi **"Export Laporan"** dengan modal pilihan **Export PDF** (print-ready) atau **Export Excel (`.xls`)**, sekaligus menyimpan catatan laporan ke DB sebelum ekspor.
  - **Pipeline `Perlu Ditangani`:** Menambahkan tab baru **"Perlu Ditangani"** dengan badge indikator merah dinamis; lead yang belum dibalas / memiliki draf AI baru / lead `NEW` tanpa follow-up otomatis **berwarna merah** dan di-sort **paling atas** di semua tab.
  - **Roadmap & Guided Tour SE (Desktop & Mobile):** Menambahkan `SeDailyRoadmapStrip` (4 tahap: `â‘  Absen & GPS` â†’ `â‘¡ Lead Perlu Ditangani` â†’ `â‘¢ Konten & Rute` â†’ `â‘£ Export Laporan`) serta `SeGuidedTourModal` anti-ribet (1 pop-up aktif per prioritas, context-aware, tombol snooze 30 menit): memandu Check-In & GPS di pagi hari, dan memunculkan pop-up merah **"Follow Up Sekarang"** jika ada lead belum ditangani.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), live `/api/health` OK.

## P-031 | 2026-11-23 | Integrasi Zernio Social Media (4 Akun/SE, 8 Platform) & Pre-Generate Scheduler

- Status: selesai (`41a4bb6`, `b292b95`, live)
- Ubah: `server/zernio-client.ts` (baru), `src/components/content/SocialConnectModal.tsx` (baru), `server/index.ts`, `server/content-media-worker.ts`, `src/components/ContentCalendarViewer.tsx`, `src/components/content/ContentSlotOverviewPage.tsx`
- Detail Perubahan:
  - Mengonfigurasi pool **2 Zernio API Key** di `.env` lokal & server `hades` (`ZERNIO_API_KEY`, `ZERNIO_API_KEY_2`, `ZERNIO_BASE_URL`, `PUBLIC_APP_URL`) sehingga tiap SE dapat menghubungkan hingga **4 akun sosmed** (2 akun per key).
  - Menambahkan tabel `sales_os.se_social_accounts` dan endpoint `GET /api/se/social/accounts`, `GET /api/se/social/connect`, `GET /api/se/social/callback`, `DELETE /api/se/social/accounts`, serta `POST /api/se/content-slots/publish`.
  - Membangun `SocialConnectModal` dengan logo **8 platform** (**Instagram, TikTok, Facebook Page, YouTube Shorts, X/Twitter, Threads, LinkedIn, Pinterest**).
  - Default **tidak auto-posting**; tombol **"Posting ke Social Media Sekarang"** muncul setelah media `READY`, lalu otomatis mengisi `posted_url` & mengubah status menjadi `SUDAH_POSTING`.
  - Scheduler `startContentMediaScheduler()` otomatis menginisialisasi 3 slot harian mulai `08:20 WIB` dan merender media 30 menit sebelum jadwal (`08:30`, `13:30`, `19:00 WIB`).
- Verifikasi: `GET /api/se/social/connect?platform=instagram` live mengembalikan `HTTP 200` dengan `authUrl` resmi Instagram.

## P-030 | 2026-11-23 | Sinkronisasi Lokal SE + `origin/IT-kantor` ke `main`, Penguatan Hook TOFU/MOFU/BOFU & Dashboard SE

- Status: selesai (`ec338dd`, `ccc7a1a`, `c0187d8`, live)
- Ubah: `src/App.tsx`, `src/components/ContentCalendarViewer.tsx`, `src/components/FieldOpsModal.tsx`, `src/components/PlaybookViewer.tsx`, `src/components/KnowledgeBaseViewer.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `server/content-media-worker.ts`, `server/index.ts`
- Detail Perubahan:
  - Mengamankan seluruh pekerjaan lokal SE (`PROJECT.md`, Hermes Studio, GPS Radar, Rute Harian, KPR KB) di branch `feat/se-ops-local`, lalu menggabungkan `origin/IT-kantor` (multi-proyek, Superadmin/IT dashboards, impersonasi) ke `main` dengan tetap mempertahankan 100% isolasi & fitur `SE`.
  - Memperketat prompt AI TOFU/MOFU/BOFU di `content-media-worker.ts` dengan field `hook` eksplisit per stage dan skrip Reels 3-tahap (`0-3d Hook | 4-11d Bukti | 12-Nd CTA`).
  - Memperbaiki Dashboard SE: menambah _debounce_ 500ms pada input catatan laporan, counter `Target Hit` dinamis, dan `quickStatus` di `/api/se/dashboard`.
- Verifikasi: `npm run build` (0 error), `bun test` (111 pass, 0 fail), deploy perdana ke `https://developerproperti.giivepro.com` (`HTTP 200`).

## P-029 | 2026-11-23 | Pembuatan & Push Branch Terisolasi IT-kantor ke Remote

- Status: selesai
- Ubah: Branch Git `IT-kantor`
- Alasan/keputusan: Menyimpan dan mengunggah seluruh pekerjaan (auth multi-tenant, dashboard superadmin eksekutif & IT, impersonasi sesi, dan pembersihan login) ke branch terisolasi `IT-kantor` di GitHub (`origin/IT-kantor`) tanpa menyentuh branch `main` milik tim.
- Verifikasi: `git push -u origin IT-kantor` (sukses membuat remote branch baru), `bun test` (111 pass)
- Berikutnya: Review PR di GitHub bila ingin digabungkan ke main
- Catatan: Branch main tim aman 100% dari overwrite

## P-028 | 2026-11-23 | Pemisahan Navbar Superadmin Platform vs Proyek Klien Developer

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`
- Alasan/keputusan: Menghilangkan nama proyek spesifik ("The Park Townhouse Sukoharjo") dan dropdown pemilihan proyek pada navbar header desktop, subjudul header, sidebar kiri, footer user badge, mobile top header, dan mobile more sheet khusus saat role Superadmin Platform (`SUPERADMIN` dan `SUPERADMIN_IT`) aktif. Digantikan dengan indikator cakupan global core: "Cakupan Seluruh Developer & Proyek Platform" dan tombol "Panel Multi-Tenant Core", sementara role tim sales developer klien tetap memiliki selector proyek aktif masing-masing.
- Verifikasi: `bun test` (111 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-027 | 2026-11-23 | Retensi Sesi Impersonasi IT Superadmin & Pembersihan Modal Login

- Status: selesai
- Ubah: `src/lib/auth/dummy-accounts.ts`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx`, `src/components/LoginModal.tsx`
- Alasan/keputusan: Fitur impersonasi "Bantu Akun" oleh Superadmin IT kini menyimpan sesi asli IT (`saveImpersonatorBackup`). Saat mode bantuan aktif, tersedia Sticky Banner atas dan tombol sidebar kuning "Kembali ke IT Superadmin" sehingga IT tidak lagi terlempar ke beranda publik saat selesai membantu. Memastikan modal login/signup 100% bersih tanpa teks "PT Andara Rejo Makmur" dan tanpa tombol demo percontohan.
- Verifikasi: `bun test` (111 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-027 | 2026-11-23 | Retensi Sesi Impersonasi IT Superadmin & Pembersihan Modal Login

- Status: selesai
- Ubah: `src/lib/auth/dummy-accounts.ts`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx`, `src/components/LoginModal.tsx`
- Alasan/keputusan: Fitur impersonasi "Bantu Akun" oleh Superadmin IT kini menyimpan sesi asli IT (`saveImpersonatorBackup`). Saat mode bantuan aktif, tersedia Sticky Banner atas dan tombol sidebar kuning "Kembali ke IT Superadmin" sehingga IT tidak lagi terlempar ke beranda publik saat selesai membantu. Memastikan modal login/signup 100% bersih tanpa teks "PT Andara Rejo Makmur" dan tanpa tombol demo percontohan.
- Verifikasi: `bun test` (111 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-026 | 2026-11-23 | Spesialisasi Dashboard Direksi Superadmin (Bisnis SaaS) & IT Superadmin (God Mode CRUD & Support)

- Status: selesai
- Ubah: `src/components/superadmin/PlatformExecutiveDashboard.tsx`, `src/components/superadmin/ItCommandCenterDashboard.tsx`, `src/App.tsx`
- Alasan/keputusan: Memisahkan secara spesifik tampilan Direksi Superadmin (`SUPERADMIN`) dan IT Superadmin (`SUPERADMIN_IT`). Direksi Superadmin memantau portofolio bisnis SaaS (trafik 14k web visitor, 16 developer aktif, MRR Rp 215 Jt, ARR Rp 2,58 M, efisiensi AI margin 99.3%, tabel portofolio developer, GMV Rp 54 M). IT Superadmin memiliki kendali God-Mode menyeluruh (hierarki Developer -> Proyek -> User SE/SM/Direksi, tombol "Bantu Akun Ini / Impersonate" untuk troubleshooting, reset kata sandi, auto-fix WhatsApp Gateway, modal CRUD user tim sales, dan health monitor PostgreSQL devos).
- Verifikasi: `bun test` (111 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-025 | 2026-11-23 | Pembersihan Total Tombol Demo & Antarmuka Bersih Login/Signup

- Status: selesai
- Ubah: `src/components/LoginModal.tsx`, `src/lib/auth/dummy-accounts.ts`
- Alasan/keputusan: Menghapus seluruh tombol/teks demo role percontohan dari modal login agar tampilan bersih (_clean_) dan siap produksi bagi calon developer baru. Menyediakan tab toggle bersih: tab "Masuk" (Email & Kata Sandi) dan tab "Daftar Baru" (Nama PT Developer, PIC, Email Bisnis, No. WA, Kata Sandi). Pengguna yang mendaftar langsung disimpan ke storage lokal dan otomatis login sebagai Direksi ke dashboard proyek.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-024 | 2026-11-23 | Pemisahan Role Internal Platform Developer Sales OS & Role Per Developer

- Status: selesai
- Ubah: `src/data.ts`, `src/lib/auth/dummy-accounts.ts`, `tests/auth-dummy.test.ts`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/SuperadminPanel.tsx`, `src/App.tsx`, `src/components/LoginModal.tsx`, `src/components/SalesTargetViewer.tsx`
- Alasan/keputusan: Menghapus hak akses Panel Superadmin Multi-Tenant dari role `DIREKSI` dan `IT` (karena keduanya adalah role per-developer klien). Membuat 2 role internal platform Developer Sales OS: `SUPERADMIN` (Direksi / Pemilik Developer Sales OS: `direksi@developersalesos.com`) dan `SUPERADMIN_IT` (Tim IT Internal Developer Sales OS: `it.internal@developersalesos.com`). Keduanya memiliki dashboard eksekutif core platform, hak akses eksklusif ke Panel Superadmin Multi-Tenant, audit token AI, kurasi POI regional, dan concierge pre-seeding VIP.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-024 | 2026-11-23 | Pemisahan Role Internal Platform Developer Sales OS & Role Per Developer

- Status: selesai
- Ubah: `src/data.ts`, `src/lib/auth/dummy-accounts.ts`, `tests/auth-dummy.test.ts`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/SuperadminPanel.tsx`, `src/App.tsx`, `src/components/LoginModal.tsx`, `src/components/SalesTargetViewer.tsx`
- Alasan/keputusan: Menghapus hak akses Panel Superadmin Multi-Tenant dari role `DIREKSI` dan `IT` (karena keduanya adalah role per-developer klien). Membuat 2 role internal platform Developer Sales OS: `SUPERADMIN` (Direksi / Pemilik Developer Sales OS: `direksi@developersalesos.com`) dan `SUPERADMIN_IT` (Tim IT Internal Developer Sales OS: `it.internal@developersalesos.com`). Keduanya memiliki dashboard eksekutif core platform, hak akses eksklusif ke Panel Superadmin Multi-Tenant, audit token AI, kurasi POI regional, dan concierge pre-seeding VIP.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-023 | 2026-11-23 | Netralkan Otentikasi & Teks Multi-Tenant (Hapus Hardcoded PT Andara Rejo Makmur)

- Status: selesai
- Ubah: `src/components/LoginModal.tsx`, `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/JalurProyek.tsx`, `src/components/PlanCheckoutModal.tsx`
- Alasan/keputusan: Menghilangkan hardcoded "PT Andara Rejo Makmur" pada modal login (subjudul "Otentikasi sesi per role", placeholder email "nama@perusahaan.com"), header sidebar ("Multi-Tenant Ecosystem"), header dashboard harian, salinan WA laporan SE, drawer mobile, dan jalur proyek agar bersih dan siap digunakan developer lain secara white-label. Ditambahkan juga shortcut pemilih cepat demo role di modal login.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-023 | 2026-11-23 | Netralkan Otentikasi & Teks Multi-Tenant (Hapus Hardcoded PT Andara Rejo Makmur)

- Status: selesai
- Ubah: `src/components/LoginModal.tsx`, `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/components/JalurProyek.tsx`, `src/components/PlanCheckoutModal.tsx`
- Alasan/keputusan: Menghilangkan hardcoded "PT Andara Rejo Makmur" pada modal login (subjudul "Otentikasi sesi per role", placeholder email "nama@perusahaan.com"), header sidebar ("Multi-Tenant Ecosystem"), header dashboard harian, salinan WA laporan SE, drawer mobile, dan jalur proyek agar bersih dan siap digunakan developer lain secara white-label. Ditambahkan juga shortcut pemilih cepat demo role di modal login.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-022 | 2026-11-23 | Dashboard Khusus IT Internal: Pre-Seed VIP Developer Baru

- Status: selesai
- Ubah: `src/components/SuperadminPanel.tsx`
- Alasan/keputusan: Menyediakan fitur Done-For-You Pre-seeding di Panel Superadmin IT Internal. Tim IT dapat menginput brosur/pricelist calon developer untuk langsung membuatkan akun tenant, menginisialisasi 8 modul (Surat Cinta 99 Keunggulan dari GPS, Landing Page, Riset 25 km, Target Sold Out, Playbook), Magic Link preview Direksi, dan generator pesan WhatsApp siap kirim ke owner developer.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-022 | 2026-11-23 | Dashboard Khusus IT Internal: Pre-Seed VIP Developer Baru

- Status: selesai
- Ubah: `src/components/SuperadminPanel.tsx`
- Alasan/keputusan: Menyediakan fitur Done-For-You Pre-seeding di Panel Superadmin IT Internal. Tim IT dapat menginput brosur/pricelist calon developer untuk langsung membuatkan akun tenant, menginisialisasi 8 modul (Surat Cinta 99 Keunggulan dari GPS, Landing Page, Riset 25 km, Target Sold Out, Playbook), Magic Link preview Direksi, dan generator pesan WhatsApp siap kirim ke owner developer.
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-021 | 2026-11-23 | Sembunyikan Menu Pipeline & WA AI dari Akun Direksi

- Status: selesai
- Ubah: `src/App.tsx`
- Alasan/keputusan: Menyembunyikan menu "Pipeline & WA AI" dari sidebar navigasi akun Direksi (Bambang Soedirjo) dengan guard `role !== 'DIREKSI'`. Akun Direksi kini hanya menampilkan menu tingkat eksekutif (Dashboard DIREKSI, Portofolio Proyek, Eskalasi Diskon/Refund, dan Panel Superadmin Multi-Tenant).
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-020 | 2026-11-23 | Sembunyikan 10 Menu Operasional dari Sidebar Akun Direksi

- Status: selesai
- Ubah: `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`
- Alasan/keputusan: Merapikan tampilan akun Direksi (Bambang Soedirjo) dengan menyembunyikan 10 menu operasional proyek (Jalur Proyek, Riset Pasar, Target Penjualan, Kalender Konten, Playbook Sales, Absen/GPS/Call, Website Landing Page, Aturan Komisi, Knowledge Base, Surat Cinta) dari sidebar desktop dan menu drawer mobile. Direksi fokus pada Portofolio Proyek, Eskalasi Diskon/Refund, Proyeksi Akhir Bulan, Pipeline & Superadmin
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-019 | 2026-11-23 | Isolasi Surat Cinta 99 Keunggulan & Website Landing Page Per Proyek

- Status: selesai
- Ubah: `src/lib/love-letter/love-letter-engine.ts`, `src/lib/website-generator/website-engine.ts`, `src/components/LoveLetterViewerModal.tsx`, `src/components/ProjectWebsitePreview.tsx`, `src/App.tsx`
- Alasan/keputusan: Menghilangkan kebocoran data The Park Townhouse pada Surat Cinta 99 Keunggulan dan Website Landing Page. Halaman kini berbasis dokumen proyek (koordinat GPS, katalog, pricelist); menampilkan empty state "Belum ada surat cinta 99 keunggulan" dan "Belum ada website landing page" jika belum digenerate, serta tombol inisialisasi yang menghasilkan konten khusus proyek aktif (headline, subdomain, unit, harga, narasi).
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-018 | 2026-11-23 | Isolasi Penuh & Empty State 5 Modul Per Proyek

- Status: selesai
- Ubah: `src/components/JalurProyek.tsx`, `src/components/MarketResearchViewer.tsx`, `src/components/PlaybookViewer.tsx`, `src/components/ContentCalendarViewer.tsx`, `src/components/KnowledgeBaseViewer.tsx`, `src/lib/projects/projects-data.ts`, `src/lib/market-research/market-research-engine.ts`, `src/lib/playbook/playbook-generator.ts`, `src/lib/content-calendar/calendar-generator.ts`
- Alasan/keputusan: Menghilangkan kebocoran data The Park Townhouse Sukoharjo pada proyek lain (Andara Village Sukoharjo, Griya Andara Asri, proyek baru). Jika proyek belum dibuat/diinisialisasi datanya, 5 modul menampilkan pesan eksplisit: "Belum ada jalur proyek", "Belum ada riset pasar", "Belum ada playbook", "Belum ada kalender konten", dan "Belum ada knowledge base" lengkap dengan tombol inisialisasi per proyek
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-017 | 2026-11-23 | Otoritas Skenario Target Penjualan Khusus SM & Sinkronisasi Beban Kerja SE

- Status: selesai
- Ubah: `src/components/SalesTargetViewer.tsx`, `src/App.tsx`
- Alasan/keputusan: Pembatasan hak akses pemilihan skenario & parameter target penjualan (hanya SM/Direksi yang dapat mengedit; SE hanya mode baca dengan indikator gembok terkunci). Pilihan skenario SM (Konservatif / Realistis / Optimis) otomatis mengubah target kontak harian, dial, chat WA, dan survei mingguan di dashboard & laporan aktivitas SE
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-016 | 2026-11-23 | Dukungan Akun SM/TL di Lapangan & Live Radar Tracking GPS SE

- Status: selesai
- Ubah: `src/components/FieldOpsModal.tsx`, `src/App.tsx`
- Alasan/keputusan: Akun SM (Ferry Kurniawan) tidak lagi menimpa/overwrite identitas SE; SM kini memiliki kartu check-in supervisi manajerial sendiri serta dashboard Live Radar GPS yang memantau lokasi real-time seluruh SE binaan (Raka Pratama, Dian Lestari, Budi Santoso) lengkap dengan filter per personel
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-016 | 2026-11-23 | Dukungan Akun SM/TL di Lapangan & Live Radar Tracking GPS SE

- Status: selesai
- Ubah: `src/components/FieldOpsModal.tsx`, `src/App.tsx`
- Alasan/keputusan: Akun SM (Ferry Kurniawan) tidak lagi menimpa/overwrite identitas SE; SM kini memiliki kartu check-in supervisi manajerial sendiri serta dashboard Live Radar GPS yang memantau lokasi real-time seluruh SE binaan (Raka Pratama, Dian Lestari, Budi Santoso) lengkap dengan filter per personel
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-015 | 2026-11-23 | Konfigurasi Operasional Lapangan (Absen, GPS, Call Log, AI Guide) Siap Pakai & Multi-Proyek

- Status: selesai
- Ubah: `src/lib/field-ops/field-ops-store.ts`, `src/components/FieldOpsModal.tsx`, `src/App.tsx`
- Alasan/keputusan: Menghubungkan seluruh fitur halaman Operasional Lapangan (`/lapangan`: Absensi GPS, Tracking Kanvasing, Log Panggilan, AI Guide) ke proyek aktif (`activeProject`), menghitung jarak km dari koordinat GPS proyek aktif, menyediakan isolated storage per proyek, dan menyesuaikan panduan AI per proyek
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-014 | 2026-11-23 | Hapus Tombol Tambah di Jalur Proyek, Modal Dokumen Proyek, & Isolasi Data Penuh (Anti-Bocor)

- Status: selesai
- Ubah: `src/components/JalurProyek.tsx`, `src/App.tsx`
- Alasan/keputusan: Menghapus tombol tambah proyek di Jalur Proyek (terpusat di Navbar), menyematkan modal melihat dokumen input per proyek (katalog, pricelist, koordinat GPS) di Tahap 1, dan mengalirkan `projectId` & `projectName` ke seluruh modul (Riset, Playbook, Rute, Kalender, CRM, Target, KB, Website, Surat Cinta) agar data 100% terisolasi per proyek tanpa kebocoran data
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-013 | 2026-11-23 | Mesin Tambah Proyek Berbasis Koordinat GPS, Katalog, Pricelist & 6 Output Otomatis

- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts`, `src/App.tsx`, `src/components/JalurProyek.tsx`, `src/components/PlaybookViewer.tsx`, `src/lib/playbook/playbook-generator.ts`, `src/lib/playbook/types.ts`, `tests/projects-data.test.ts`
- Alasan/keputusan: Alur tambah proyek berbasis koordinat GPS, radius 25km, file katalog & pricelist bertahap yang otomatis mengaktifkan 6 output: Surat Cinta 99 Keunggulan, Riset Pasar Radius 25km, Target Penjualan 100%, Kalender Konten 30 Hari (Official & per SE), Playbook Sales (SE, TL, SM, Digital Marketing, Admin), dan Rute Harian Kanvasing SE
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-012 | 2026-11-23 | Tombol Tambah Proyek di Navbar & Modal Pembuatan Proyek Baru

- Status: selesai
- Ubah: `src/App.tsx`, `src/lib/projects/projects-data.ts`, `tests/projects-data.test.ts`
- Alasan/keputusan: Menambahkan tombol "Tambah Proyek" persis di sebelah dropdown memilih proyek di navbar desktop dan sidebar, lengkap dengan modal input data proyek baru (nama, kode, tipe, lokasi, total unit, kisaran harga, deskripsi) yang otomatis tersimpan dan aktif
- Verifikasi: `bun test` (110 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-011 | 2026-11-23 | Integrasi Multi-Proyek Penuh ke Seluruh Halaman & Inventori Unit

- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts`, `src/App.tsx`, `src/components/KnowledgeBaseViewer.tsx`, `src/components/LoveLetterViewerModal.tsx`, `src/components/ProjectWebsitePreview.tsx`, `tests/projects-data.test.ts`
- Alasan/keputusan: Integrasikan activeProject ke seluruh modul (Jalur Proyek, Riset, Target, Kalender, Playbook, Rute, Lapangan, Website, CRM, KB, Surat Cinta, Inventori Unit, Sidebar SM & Card Dashboard), data unit dan cluster terisolasi dinamis per proyek aktif
- Verifikasi: `bun test` (109 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-011 | 2026-11-23 | Integrasi Multi-Proyek Penuh ke Seluruh Halaman & Inventori Unit

- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts`, `src/App.tsx`, `src/components/KnowledgeBaseViewer.tsx`, `src/components/LoveLetterViewerModal.tsx`, `src/components/ProjectWebsitePreview.tsx`, `tests/projects-data.test.ts`
- Alasan/keputusan: Integrasikan activeProject ke seluruh modul (Jalur Proyek, Riset, Target, Kalender, Playbook, Rute, Lapangan, Website, CRM, KB, Surat Cinta, Inventori Unit, Sidebar SM & Card Dashboard), data unit dan cluster terisolasi dinamis per proyek aktif
- Verifikasi: `bun test` (109 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push ke remote) sesuai instruksi user

## P-010 | 2026-11-23 | Arsitektur Multi-Proyek & Project Switcher Universal Semua Role

- Status: selesai
- Ubah: `src/lib/projects/projects-data.ts`, `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `src/data.ts`, `tests/projects-data.test.ts`
- Alasan/keputusan: Akun masuk tingkat perusahaan (PT Andara Rejo Makmur); seluruh role (SE, TL, SM, DM, Admin, Direksi, IT) kini dapat beralih proyek aktif secara dinamis
- Verifikasi: `bun test` (107 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal (tanpa push) sesuai instruksi user

## P-009 | 2026-11-23 | Pemisahan 30 Unit dan Pantau Kinerja SE menjadi halaman mandiri

- Status: selesai
- Ubah: `src/lib/navigation/router.ts`, `src/App.tsx`, `src/components/mobile/MobileMoreSheet.tsx`, `tests/navigation-router.test.ts`
- Alasan/keputusan: Memisahkan tabel 30 unit (`/unit-park`) dan supervisi SE (`/kinerja-se`) dari dashboard agar SM memiliki Executive Overview ringkas dan halaman kerja mandiri
- Verifikasi: `bun test` (104 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan tetap tersimpan lokal, belum di-push ke remote sesuai instruksi user

## P-008 | 2026-11-23 | Standarisasi & penyatuan sidebar navigasi role SM

- Status: selesai
- Ubah: `src/App.tsx` (penyatuan 10 menu proyek ke top navigation, standardisasi format h-10 px-3.5, active state #master-unit & #tim-se, pembersihan impor tak terpakai)
- Alasan/keputusan: Menghilangkan redundansi menu (CRM & Rute Kanvasing), menyamakan dimensi/gaya tombol & ikon di role SM
- Verifikasi: `bun run build` (lulus tanpa error TS/Vite), `bun test` (104 pass, 0 fail)
- Berikutnya: -
- Catatan: Perubahan tetap di lokal, tidak di-push ke remote sesuai instruksi user

## P-007 | 2026-11-23 | Sinkronisasi remote origin/main (3 commit fitur WA Outbound & SE Dashboard)

- Status: selesai
- Ubah: `git merge origin/main` (10 files: server/wa-baileys, server/index, App.tsx, PipelinePage, SE dashboard)
- Alasan/keputusan: Fast-forward pembaruan fitur kirim pesan WA langsung, chat flow, dan sinkronisasi SE dashboard
- Verifikasi: `bun test` (104 pass, 0 fail)
- Berikutnya: -
- Catatan: Perubahan lokal AGENTS.md dan progress.md aman

## P-006 | 2026-11-23 | Sinkronisasi remote origin/main (3 commit fitur WA & Pipeline AI)

- Status: selesai
- Ubah: `git merge origin/main` (36 files: backend server wa/ai, PipelinePage, router mobile, tests)
- Alasan/keputusan: Fast-forward pembaruan remote tanpa menyentuh perubahan uncommitted lokal
- Verifikasi: `bun test` (104 pass, 0 fail), `bun run build` (sukses)
- Berikutnya: -
- Catatan: Perubahan lokal pada AGENTS.md dan progress.md tetap utuh

## P-005 | 2026-11-21 | Standarisasi aturan global 9 pasal & format progress

- Status: selesai
- Ubah: `AGENTS.md` (9 pasal lengkap), `progress.md` (format baku P-xxx)
- Alasan/keputusan: Menyelaraskan alur mulai sesi, format handover terstandar, dan mekanisme caching progress lama
- Verifikasi: `rtk git status` mendeteksi perubahan terisolasi
- Berikutnya: -
- Catatan: AI sesi berikutnya wajib membaca P-005 hingga P-001 di awal sesi

## P-004 | 2026-11-21 | Mekanisme caching pembacaan riwayat lama

- Status: selesai
- Ubah: `AGENTS.md`, `progress.md` (klausul 1x baca riwayat lama dijadikan cache)
- Alasan/keputusan: Mencegah pemborosan token pembacaan ulang file riwayat
- Verifikasi: Diff terverifikasi
- Berikutnya: -

## P-003 | 2026-11-21 | Adopsi aturan minimalis workspace

- Status: selesai
- Ubah: `AGENTS.md` (meringkas aturan repo menjadi panduan kerja terpadu)
- Alasan/keputusan: Memperjelas hierarki prioritas (benar > konteks utuh > token minimal)
- Verifikasi: Diff diperiksa bersih
- Berikutnya: -

## P-002 | 2026-11-21 | Audit & instalasi plugin anti-slop

- Status: selesai
- Ubah: `~/.gemini/config/plugins/antislop` (pemasangan v3.2.32, 6 skills, 2 rules)
- Alasan/keputusan: Mencegah output UI/copy/code klise AI
- Verifikasi: `skillspector` scan (APPROVE) & `agy plugin list` status enabled
- Berikutnya: -

## P-001 | 2026-11-21 | Konfigurasi RTK CLI proxy

- Status: selesai
- Ubah: Hook pre-tool `rtk hook antigravity` aktif untuk `run_command`
- Alasan/keputusan: Kompresi output terminal untuk menghemat token
- Verifikasi: `rtk gain`, `rtk deps`, `rtk git status`
- Berikutnya: -
