import { KbFact } from './types';

/**
 * Fakta resmi The Park Townhouse (diperbarui 2026-12-04, sumber: docs/fakta-resmi-2026-12.md).
 * Sumber: Pricelist Konsumen Desember 2026, brosur WA (spesifikasi, lokasi, clubhouse), keterangan unit dari user,
 * "Surat Cinta 99 Keunggulan" (harga TIDAK diambil dari dokumen ini). Hal ambigu/tanpa dokumen (SHM, PBG, plafon 3,8 m,
 * jarak stasiun/mal, nama bank KPR) sengaja tidak dicatat. Versi lama: docs/backup/the-park-facts.2026-12-04.ts.bak.
 */
const PRICELIST = 'Pricelist Konsumen Desember 2026';
const PRICELIST_UNTIL = '2026-12-31';

const fact = (
  fact_id: string,
  category: KbFact['category'],
  key: string,
  value: string,
  source_citation: string,
  valid_until?: string
): KbFact => ({ fact_id, category, key, value, source_citation, status: 'terverifikasi', confidence: 1.0, boleh_publik: true, ...(valid_until ? { valid_until } : {}) });

export const THE_PARK_KB_FACTS: KbFact[] = [
  // 1. IDENTITAS PROYEK
  fact('KB-ID-01', 'identitas', 'nama_proyek', 'The Park Townhouse Sukoharjo', 'Pricelist & Brosur Resmi'),
  fact('KB-ID-02', 'identitas', 'pengembang_legal', 'PT Andara Rejo Makmur', '99 Keunggulan (rekening resmi perusahaan)'),
  fact('KB-ID-03', 'identitas', 'konsep_arsitektur', 'Japandi Modern, rumah 2 lantai dengan garasi dalam, atap asimetris', 'Keterangan unit (user) & 99 Keunggulan'),
  fact('KB-ID-04', 'identitas', 'total_unit_dan_cluster', '30 unit eksklusif dalam 3 cluster: Nagoya 14 unit, Osaka 9 unit, Tokyo 7 unit', `Brosur & ${PRICELIST}`),

  // 2. LOKASI & AKSES
  fact('KB-LOK-01', 'lokasi_akses', 'alamat_proyek', 'Jombor, Bendosari, Sukoharjo. Nagoya: Jl. Tentara Pelajar, Gadingan. Osaka & Tokyo: koridor Jl. Jenderal Sudirman, Kampung Duabelasan', '99 Keunggulan Hal. 18'),
  fact('KB-LOK-02', 'lokasi_akses', 'koordinat_cluster_nagoya', '-7.673873, 110.843978', '99 Keunggulan Hal. 18'),
  fact('KB-LOK-03', 'lokasi_akses', 'koordinat_cluster_osaka', '-7.670297, 110.839331', '99 Keunggulan Hal. 18'),
  fact('KB-LOK-04', 'lokasi_akses', 'koordinat_cluster_tokyo', '-7.670599, 110.839239', '99 Keunggulan Hal. 18'),
  fact('KB-LOK-05', 'lokasi_akses', 'jarak_rsud_sukoharjo', 'RSUD Sukoharjo 2,1 km / ±4 menit', 'Brosur Lokasi'),
  fact('KB-LOK-06', 'lokasi_akses', 'jarak_alun_alun', 'Alun-Alun Satya Negara 1,6 km / ±3 menit', 'Brosur Lokasi'),
  fact('KB-LOK-07', 'lokasi_akses', 'akses_kota', '1 menit ke pusat kota Sukoharjo, 15 menit ke Solo, 15 menit ke Wonogiri', 'Brosur Lokasi'),
  fact(
    'KB-LOK-08',
    'lokasi_akses',
    'fasilitas_sekitar',
    'Stadion Merdeka 308 m / ±1 menit; Pasar Ir. Soekarno 1,0 km / ±2 menit; Univet Bantara 945 m / ±4 menit; SMA Unggulan CT Arsa 2,4 km / ±4 menit. Radius 500 m: sekolah, masjid, pasar, kantor pemerintah, sport & recreation',
    'Brosur Lokasi'
  ),

  // 3. TIPE, LUAS & HARGA (tipe = luas bangunan m², harga cash keras, belum PPN)
  fact('KB-TIPE-01', 'tipe_harga', 'unit_nagoya', 'Nagoya: T75 LT 63 (B.02–B.04); T95 LT 88 (A.02–A.09); T110 LT 99 (B.05–B.07)', PRICELIST, PRICELIST_UNTIL),
  fact('KB-TIPE-02', 'tipe_harga', 'harga_nagoya', 'Cash keras Nagoya: T75 Rp698.000.000; T95 Rp860.000.000–Rp1.005.000.000; T110 Rp990.000.000–Rp1.175.000.000', PRICELIST, PRICELIST_UNTIL),
  fact('KB-TIPE-03', 'tipe_harga', 'unit_osaka', 'Osaka: T95 LT 90/100 (A.01–A.07); T110 LT 110 (A.08–A.09)', PRICELIST, PRICELIST_UNTIL),
  fact('KB-TIPE-04', 'tipe_harga', 'harga_osaka', 'Cash keras Osaka: T95 Rp900.000.000–Rp1.100.000.000; T110 Rp1.080.000.000–Rp1.235.000.000', PRICELIST, PRICELIST_UNTIL),
  fact('KB-TIPE-05', 'tipe_harga', 'unit_tokyo', 'Tokyo: T75 LT 93 (B.03); T95 LT 90/125 (B.01, B.02, B.04–B.07)', PRICELIST, PRICELIST_UNTIL),
  fact('KB-TIPE-06', 'tipe_harga', 'harga_tokyo', 'Cash keras Tokyo: T75 Rp830.000.000; T95 Rp910.000.000–Rp1.170.000.000', PRICELIST, PRICELIST_UNTIL),

  // 4. ISI UNIT
  fact('KB-UNIT-01', 'fasilitas_unit', 'ruang_t75_t95', 'T75 & T95: 3 kamar tidur, 2 kamar mandi, ruang tamu, dining room, laundry room, kolam ikan, vertical waterfall, vertical garden, garasi mobil', 'Keterangan unit (user)'),
  fact('KB-UNIT-02', 'fasilitas_unit', 'ruang_t110', 'T110: 4 kamar tidur, 3 kamar mandi, ruang tamu, dining room, laundry room, kolam ikan, vertical waterfall, vertical garden, garasi 2 mobil', 'Keterangan unit (user)'),

  // 5. SPESIFIKASI BANGUNAN
  fact('KB-SPEK-01', 'spesifikasi_bangunan', 'pondasi_dan_struktur', 'Footplat + batu kali, beton bertulang K-225', 'Brosur Spesifikasi'),
  fact('KB-SPEK-02', 'spesifikasi_bangunan', 'dinding_bangunan', 'Bata merah plester-aci, cat weathershield', 'Brosur Spesifikasi'),
  fact('KB-SPEK-03', 'spesifikasi_bangunan', 'lantai_utama', 'Granit tile 60x60 cm homogeneous tile', 'Brosur Spesifikasi'),
  fact('KB-SPEK-04', 'spesifikasi_bangunan', 'tinggi_lantai_1', 'Tinggi lantai 1: 3,4 m', 'Keterangan unit (user)'),
  fact('KB-SPEK-05', 'spesifikasi_bangunan', 'daya_listrik', 'PLN 1.300 VA, siap upgrade 2.200 / 4.400 VA', 'Brosur Spesifikasi'),
  fact('KB-SPEK-06', 'spesifikasi_bangunan', 'kusen_dan_pintu', 'Kusen aluminium powder-coated hitam matte, pintu panel kayu solid', 'Brosur Spesifikasi'),

  // 6. PEMBAYARAN & PROMO
  fact('KB-BAYAR-01', 'skema_pembayaran_promo', 'cash_keras_dan_tempo', 'Cash keras: DP 40%, sisa 60% lunas 1 bulan setelah DP. Cash tempo 12 / 24 bulan: DP 40%, sisa dicicil rata 12 / 24 bulan', PRICELIST, PRICELIST_UNTIL),
  fact('KB-BAYAR-02', 'skema_pembayaran_promo', 'kpr', 'KPR: DP 30%, sisa 70% melalui pencairan KPR bank (belum termasuk biaya KPR)', PRICELIST, PRICELIST_UNTIL),
  fact('KB-BAYAR-03', 'skema_pembayaran_promo', 'booking_fee', 'Booking fee Rp5.000.000 per unit, merupakan bagian dari DP', PRICELIST, PRICELIST_UNTIL),
  fact('KB-BAYAR-04', 'skema_pembayaran_promo', 'biaya_balik_nama', 'Biaya balik nama (BPHTB, PPJB, AJB) ditanggung developer. Harga belum termasuk PPN', PRICELIST, PRICELIST_UNTIL),
  fact('KB-PROMO-01', 'skema_pembayaran_promo', 'promo_desember', 'Promo Desember: bonus 2 AC + 1 water heater (promo fleksibel, bisa berubah)', 'Keterangan promo (user)', PRICELIST_UNTIL),

  // 7. FASILITAS KAWASAN
  fact('KB-FAS-01', 'fasilitas_kawasan', 'keamanan_lingkungan', 'One-gate system, smartgate RFID, security 24 jam, CCTV 4K rekaman hingga 30 hari + live monitoring', '99 Keunggulan Hal. 10'),
  fact('KB-FAS-02', 'fasilitas_kawasan', 'clubhouse', 'Clubhouse di Nagoya untuk semua penghuni tanpa membership terpisah: kolam renang, gym, F&B / cafe & resto, ruang meeting, lounge, mini golf 9 hole, game center', 'Brosur Clubhouse & 99 Keunggulan Hal. 8'),
  fact('KB-FAS-03', 'fasilitas_kawasan', 'jalan_lingkungan', 'Jalan lingkungan 8 m, total avenue 12 m', 'Brosur Spesifikasi'),
  fact('KB-FAS-04', 'fasilitas_kawasan', 'smart_living', 'Smart door lock, aplikasi Andara Living (reservasi fasilitas, IPL, guest pass, panic button), concierge 24/7', '99 Keunggulan Hal. 11'),

  // 8. SYARAT & KETENTUAN
  fact('KB-SK-01', 'syarat_ketentuan', 'masa_pemeliharaan', 'Masa pemeliharaan (DLP) 100 hari setelah BAST', '99 Keunggulan Hal. 15'),
  fact('KB-SK-02', 'syarat_ketentuan', 'rekening_resmi', 'Pembayaran hanya melalui rekening resmi PT Andara Rejo Makmur', '99 Keunggulan Hal. 15'),
];
