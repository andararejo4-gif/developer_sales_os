## follow-up lead SE/SM + export + deploy | dicari 2026-12-23
- P-482: KPI SM seluruh SE tenant + isolasi — selesai, live via P-484.
- P-483: Follow-up lead SE/SM + laporan harian/mingguan/bulanan — selesai, live via P-484.
- P-484: Sinkron IT-kantor, push main, deploy KPI + follow-up — selesai, live.
- P-492: Rapikan kartu lead + edit hasil follow-up — selesai, live via P-494.
- P-493: Export SM Semua SE / Pilih SE — selesai, live via P-494.
- P-494: Sinkron IT-kantor baru, push main, deploy P-492/P-493 — selesai, live.
- P-498: Grafik KPI tiap SE di laporan harian SM — selesai, live via P-499.
- P-499: Push main `c78f8c4` dan deploy grafik KPI — selesai, live.
- P-500: Grafik KPI dipindah ke bawah ringkasan tiap SE, di atas poin A — selesai, live via P-501.
- P-501: Deploy frontend P-500 — live; belum commit/push saat itu.
- P-502: KPI resmi 0-100 + rincian 7 komponen scorecard di laporan harian SM — selesai, live; push `58f55f0`.
- P-503: Samakan KPI SE tanpa pembulatan + modal export HP — selesai, live; push `0703c8c`.
- P-504: Reassign 11 lead Andara ke Arenda/Ahlul/Taufika (IT-kantor) — selesai.
- P-505: Scorecard Laporan Harian SE ikut periode dashboard (IT-kantor) — selesai, live via P-506.
- P-506: KPI laporan/export ikut periode harian/mingguan/bulanan — selesai, live; push `1720ed4`.

## APK unduh + daftar mitra The Park | dicari 2026-12-30
- P-537: unduh APK lokal 200 APK MIME; path palsu 404.
- P-538: login baca `jenis`/`asal`; kolom `signup_origin`.
- P-540: merge IT-kantor `18edc59` sebelum deploy.
- P-541: live APK + login Mitra + tautan Park; rollback di `deploy-20261230-brief-apk-mitra`.
- P-149/P-230: path lama `/download/DeveloperSalesOS.apk`. `*.apk` gitignore.

## OpenRouter kalender konten | dicari 2026-12-30
- P-532: kode OpenRouter masih ada (`server/image-provider.ts`, worker, tes). Default sekarang Flow (P-539).
- P-539: pindah OpenRouter cukup `IMAGE_GENERATION_PROVIDER=openrouter` + `OPENROUTER_API_KEY`.

## IT-kantor sinkron 2026-12-30 | dicari 2026-12-30
- P-536: merge `ca011fd` P-530..P-535; OpenRouter lokal tetap; konflik hanya progress.md.

## IT-kantor sinkron 2026-12-29 | dicari 2026-12-29
- P-532: migrasi lokal gambar/poster Kalender Konten ke OpenRouter GPT Image Sunburst (`server/image-provider.ts`, `content-media-worker.ts`, rollback `IMAGE_GENERATION_PROVIDER=hermes`, uji live `CAMPAIGN_3D_METRIC_COUPLE` `rv2-N26.jpg` lulus `~$0.0635`).
- P-531: lokal fast-forward ke `origin/IT-kantor` & `origin/main` `4f90d06` (P-529); audit server `hades` aman (PM2 PID 4887, migrasi 0072–0074 live, 752 lead, SSL s.d. 2027-02-14).
- P-530 (eks P-519 lokal): PDF panduan penggunaan DSOS 28 hlm (tanpa bab Superadmin) — selesai.
- DB lokal belum dimigrasi 0072–0074 / belum di-restore dari produksi (butuh konfirmasi).

## IT-kantor sinkron 2026-12-24 | dicari 2026-12-24
- origin/IT-kantor `f01ec2d` = P-505 scorecard periode + P-504 reassign lead; merge ke main sebelum deploy P-506.
- origin/IT-kantor `ea2d504` hanya catatan progress; merge `44796a0`.
- ID kantor P-492/P-493/P-495 dinomori ulang P-495/P-496/P-497.
- P-495 DB Salman/fikaaal, P-496 deploy IT-kantor, P-497 rollback ke main Alexander.

## hermes monitoring | dicari 2026-12-23
- P-473: Monitoring Incident Fase 1–3 live di `hades:/opt/hermes-dashboard/` — selesai.
- P-468: Hermes Fase 3 RBAC/2FA/backup — selesai live.

## hermes | dicari 2026-12-12
- P-255/P-213/P-210/P-141: flow-api lock, Cloudphone panel, clipper 500, 7 agent Hermes — selesai live.

## cloudphone | dicari 2026-12-12
- P-307/P-213/P-202/P-201: uji 4G, playbook phone-01, blueprint 100 cloudphone, audit hades — selesai.

## se-mobile-absen-gps-call | dicari 2026-12-22
- P-434: label bottom nav SE diganti dari Absen & Call menjadi Absen; perubahan tercatat lokal, bukan penghapusan tab GPS/Call pada FieldOpsModal.
- P-015: halaman Operasional Lapangan sebelumnya memuat Absensi GPS, Tracking GPS, Log Panggilan, dan AI Guide.
- Bukti kode saat ini: mode sederhana SE membuka SimpleAttendancePage yang hanya absensi; mode advanced membuka FieldOpsModal yang menyediakan tab Absensi, GPS & Foto, Log Call. Default UX mode simple.

## surat cinta the park | dicari 2026-12-23
- P-385: viewer 99 poin, stage DB versi 4 berisi 83 poin pada 18 Desember.
- P-314: perbaikan parsing payload stage; laporan saat itu menyebut 99 poin tersimpan, belum membuktikan riwayat data proyek yang sama.

## pembaruan 2026-12-23 | dicari 2026-12-23
- 15 entri: P-456, P-460–P-472 (P-468 dobel; P-457–P-459 tanggal 2026-12-22).
- P-472 OpenCode 9Router GiivePro Qwen36 — selesai; P-471 loader rumah + favicon D — selesai live.
- P-470 docs DB (kredensial, jangan commit) — selesai; P-469 logo mark D — selesai live.
- P-468 absen cerah — sebagian live; P-468 Hermes Fase 3 RBAC/2FA/backup — selesai live.
- P-467 wizard+popup — sebagian; P-461–P-466 mode sederhana — sebagian, mayoritas live.
- P-460 sinkron IT kantor + FieldOps SE — selesai lokal; P-456 bubble sidebar — selesai lokal tanpa push.
