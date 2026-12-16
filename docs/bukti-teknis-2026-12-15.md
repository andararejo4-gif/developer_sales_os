# Bukti Teknis untuk Revisi Laporan Divisi TI â€” 15-12-2026

Dikumpulkan 15-12-2026 Â±17.05â€“17.10 WIB dari `contabo-vps` dan laptop `cerberus/IT-kantor`. Semua perintah hanya membaca (read-only). Nilai kunci API tidak dicatat.

## 1. Ketersediaan & kapasitas server
| Item | Hasil | Sumber |
|---|---|---|
| Waktu server | 2026-12-15T17:07:53+07:00 | `date -Is` |
| Uptime OS VPS | up 11 hari 40 menit (sejak Â±4 Des 2026) | `uptime` |
| Load average | 1,12 / 1,21 / 1,24 | `uptime` |
| RAM | 3,3 GiB terpakai dari 47 GiB (Â±7%), tersedia 43 GiB | `free -h` |
| Disk `/` | 36 GB dari 387 GB (10%) | `df -h /` |
| nginx, PostgreSQL | keduanya `active` | `systemctl is-active` |
| PostgreSQL mulai | 2026-12-14 06:03:49 +07 (berjalan Â±35 jam tanpa restart) | `pg_postmaster_start_time()` |
| Proses API `dist-server.mjs` | mulai 2026-12-15 14:43:36 (berjalan Â±2 jam 24 menit saat dicek) | `ps -o lstart` |

Catatan: proses API dimulai ulang pukul 14:43 hari ini. Penyebab restart belum diketahui dan tidak ada log yang bisa dibaca untuk memastikan.

## 2. Uji HTTP 7 domain (dari VPS, 17.08 WIB)
| Domain | HTTP | Waktu respons |
|---|---|---|
| developerproperti.giivepro.com | 200 | 0,21 s |
| os.giivepro.com | 200 | 0,59 s |
| demo.giivepro.com | 200 | 0,34 s |
| erp.giivepro.com | 307 (redirect, kemungkinan ke login) | 0,97 s |
| hermes.giivepro.com | 200 | 0,58 s |
| 9router.giivepro.com | 307 (redirect) | 0,36 s |
| giivepro.com | 200 | 0,32 s |

Dari laptop: developerproperti.giivepro.com, giivepro.com, www.giivepro.com semuanya HTTP 200.

Catatan: ini uji satu titik waktu, bukan persentase uptime. Respons 307 sebaiknya dikonfirmasi sebagai redirect normal, bukan kegagalan, sebelum ditulis sebagai "menjawab".

## 3. Uptime bulanan (KPI-IT-01) â€” TIDAK DAPAT DIHITUNG
- `/var/log/nginx/access.log` dan `error.log` ditolak akses (Permission denied) untuk akun yang dipakai. Tidak ada eskalasi hak akses yang dicoba.
- Tidak ditemukan layanan monitoring uptime terpisah. Layanan terdaftar hanya `flow-api.service` dan `postgrest.service`.
- Kesimpulan: persentase uptime 15-12-2026 belum bisa dilaporkan. Bukti yang valid hanya uptime OS 11 hari dan uji HTTP di atas.
- Untuk mengisi: minta pemilik server menjalankan hitung 5xx dari access log, atau pasang pemantau uptime (mis. cek HTTP berkala).

## 4. Geoapify
| Item | Hasil |
|---|---|
| `GEOAPIFY_API_KEY` di `.env` API | Ada (diawali `e50`, nilai tersamar) |
| `GOOGLE_MAPS_API_KEY` di `.env` API | Ada (diawali `AIz`, nilai tersamar) |
| Tabel `sales_os.poi_cache` | Ada, 2 baris, provider `geoapify`, pembaruan 13:50:37 dan 14:02:47 hari ini |
| Kuota gratis Geoapify | 3.000 credits/hari |
| Pemakaian kuota | 2 request hari ini dari 3.000 (±0,07%). Cocok antara 2 entri cache dan angka di dashboard Geoapify (dikonfirmasi pengguna pada 15-12-2026 ±17.13 WIB). Tangkapan layar dashboard belum dilampirkan. |

Temuan yang perlu dikonfirmasi: kolom `items_json` pada kedua baris bertipe `string` (bukan `array`). Ini menandakan data tersimpan sebagai teks JSON dalam jsonb. Belum diuji apakah pembacaan cache tetap berfungsi.

## 5. Gangguan kode hari ini (dari riwayat commit)
| Kode | Gangguan | Commit perbaikan |
|---|---|---|
| P-329 | Simpan dokumen Vault gagal (parameter Postgres) | `70c2cdc` |
| P-332 | Tombol Simpan Dokumen stuck "Mengunggah..." | `0acce90` |
| P-333 | Crash PlaybookViewer | `7e1ae80` |
| P-338 | Role SUPERADMIN_IT berubah menjadi DIREKSI | `34f127b` |

Jam mulai gangguan tidak tercatat di log yang bisa dibaca. Jam perbaikan hanya dapat diperkirakan dari commit, tidak dari durasi layanan.

## 6. Yang belum dapat dikumpulkan
- Rincian Rp 626.260 per komponen (butuh invoice dari pemilik anggaran).
- Log webhook dan settlement Midtrans (butuh dashboard Midtrans / Divisi Keuangan).
- Hash SHA-256 arsip laporan (dihitung setelah PDF final: `Get-FileHash -Algorithm SHA256 <file>`).
- Persentase tiket sesuai SLA (belum ada sistem tiket).
- Nama Kepala Divisi TI.
- Log nginx (akses ditolak).
