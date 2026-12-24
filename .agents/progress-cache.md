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
- P-505: Scorecard Laporan Harian SE ikut periode dashboard (IT-kantor) — merge main, deploy bersama P-506.
- P-506: KPI laporan/export ikut periode harian/mingguan/bulanan — selesai lokal, siap push/deploy.

## IT-kantor sinkron 2026-12-24 | dicari 2026-12-24
- origin/IT-kantor `f01ec2d` = P-505 scorecard periode + P-504 reassign lead; merge ke main sebelum deploy P-506.
- origin/IT-kantor `ea2d504` hanya catatan progress; merge `44796a0`.
- ID kantor P-492/P-493/P-495 dinomori ulang P-495/P-496/P-497.
- P-495 DB Salman/fikaaal, P-496 deploy IT-kantor, P-497 rollback ke main Alexander.

## hermes monitoring | dicari 2026-12-23
- P-473: Monitoring Incident Fase 1–3 live di `hades:/opt/hermes-dashboard/` — selesai.
- P-468: Hermes Fase 3 RBAC/2FA/backup — selesai live.

## hermes | dicari 2026-12-12
- P-255 (main): Kunci global `flow-api` (`FLOW_PAUSED=true`, `FLOW_ALLOW_PUBLIC=false`), `HERMES_MEDIA_PAUSED=true`, fix `reference_count`, polish poster QC 10/10 — selesai (live di `hades`).
- P-213: Panel Live Monitor Cloudphone di Hermes (`hades:/opt/hermes-dashboard/cloudphone.py` + `cloudphone.js`, live di `https://hermes.giivepro.com/#/cloudphone`) — selesai.
- P-210: Perbaikan HTTP 500 workflow & riwayat `video-clipper-agy` di Hermes Control Center (`agents.py`) — selesai.
- P-141: Registrasi 7 Agent AI Developer Sales OS ke Hermes Control Center — selesai.

## cloudphone | dicari 2026-12-12
- P-307: Konfirmasi uji Mobile Proxy 4G >3 hari aman tanpa pelanggaran (like, comment, follow) + audit live Hermes & Cloudphone `hades` — selesai.
- P-213: Uji Mobile Proxy 4G HP fisik (Redmi Note 10S `gost` -> USB `adb forward` -> `ssh -R 10800` -> `proxy-bridge.py` -> `redroid-internal-net` -> `proxy-01` `sing-box` TUN `rmnet_data0` kill-switch -> `phone-01` Headless-Lite `540x960 @10fps`), panel Hermes Cloudphone, playbook `ig_playbook.py` (`uiautomator2` ~14-17 dtk); `phone-01` & `proxy-01` di-stop aman — selesai (siap cek *trust* akun `ur_loverinnn` 10-11+ Des & lanjut playbook/scale).
- P-202: Blueprint Arsitektur v2.0 100 Cloudphone + Stateless Video Clipper (`docs/cloudphone/arsitektur-server-100-cloudphone-contabo.md`, Contabo VPS 8 vs VPS 12) — selesai.
- P-201: Audit Cloudphone `hades` (`phone-01..05` Redroid 11) & uji live otomasi IG `phone-01` — selesai.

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
