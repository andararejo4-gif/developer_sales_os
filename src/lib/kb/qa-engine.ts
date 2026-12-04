import { THE_PARK_KB_FACTS } from './the-park-facts';
import { KbFact } from './types';

export interface QAResult {
  question: string;
  answer: string;
  source_citation?: string;
  fact_id?: string;
  foundInKb: boolean;
  isOutOfScope: boolean;
}

const NOT_IN_KB = 'Datanya belum ada di brosur/pricelist, perlu dikonfirmasi developer.';

/**
 * Rute kata kunci -> fakta. Urutan penting: rute pertama yang cocok dipakai.
 * Hal yang sengaja tidak dicatat (SHM, PBG, stasiun, mal, nama bank) jatuh ke NOT_IN_KB.
 */
const ROUTES: Array<{ pattern: RegExp; ids: string[]; label: string }> = [
  { pattern: /nama proyek|pengembang|developer|siapa yang bangun/, ids: ['KB-ID-01', 'KB-ID-02'], label: 'Proyek' },
  { pattern: /nagoya/, ids: ['KB-TIPE-01', 'KB-TIPE-02'], label: 'Cluster Nagoya' },
  { pattern: /osaka/, ids: ['KB-TIPE-03', 'KB-TIPE-04'], label: 'Cluster Osaka' },
  { pattern: /tokyo/, ids: ['KB-TIPE-05', 'KB-TIPE-06'], label: 'Cluster Tokyo' },
  { pattern: /promo|bonus|\bac\b|water heater/, ids: ['KB-PROMO-01'], label: 'Promo' },
  { pattern: /booking|tanda jadi/, ids: ['KB-BAYAR-03'], label: 'Booking' },
  { pattern: /balik nama|bphtb|ppjb|\bajb\b|ppn|pajak/, ids: ['KB-BAYAR-04'], label: 'Biaya' },
  { pattern: /kpr|bank/, ids: ['KB-BAYAR-02'], label: 'KPR' },
  { pattern: /tempo|cicil|cash keras|skema bayar|\bdp\b|uang muka/, ids: ['KB-BAYAR-01'], label: 'Skema bayar' },
  { pattern: /rsud|rumah sakit/, ids: ['KB-LOK-05'], label: 'Jarak' },
  { pattern: /alun-alun|alun alun/, ids: ['KB-LOK-06'], label: 'Jarak' },
  { pattern: /solo|wonogiri|pusat kota/, ids: ['KB-LOK-07'], label: 'Akses' },
  { pattern: /stadion|pasar|sekolah|kampus|univet|masjid|dekat/, ids: ['KB-LOK-08'], label: 'Sekitar' },
  { pattern: /alamat|lokasi|dimana|di mana/, ids: ['KB-LOK-01'], label: 'Alamat' },
  { pattern: /clubhouse|kolam renang|gym|golf|game|fasilitas/, ids: ['KB-FAS-02'], label: 'Clubhouse' },
  { pattern: /keamanan|security|cctv|gerbang|satpam/, ids: ['KB-FAS-01'], label: 'Keamanan' },
  { pattern: /kamar|garasi|carport|parkir|laundry/, ids: ['KB-UNIT-01', 'KB-UNIT-02'], label: 'Isi unit' },
  { pattern: /listrik|daya|pln/, ids: ['KB-SPEK-05'], label: 'Listrik' },
  { pattern: /pondasi|struktur/, ids: ['KB-SPEK-01'], label: 'Struktur' },
  { pattern: /dinding|cat/, ids: ['KB-SPEK-02'], label: 'Dinding' },
  { pattern: /lantai|granit/, ids: ['KB-SPEK-03'], label: 'Lantai' },
  { pattern: /plafon|ceiling|tinggi/, ids: ['KB-SPEK-04'], label: 'Tinggi' },
  { pattern: /jalan|avenue/, ids: ['KB-FAS-03'], label: 'Jalan' },
  { pattern: /smart|aplikasi|concierge/, ids: ['KB-FAS-04'], label: 'Smart living' },
  { pattern: /garansi|pemeliharaan|retensi/, ids: ['KB-SK-01'], label: 'Pemeliharaan' },
];

/** Hal di luar data produk / belum berdokumen: dijawab jujur "belum ada". */
const OUT_OF_SCOPE = [
  /(kenaikan|proyeksi)\s+harga|investasi\s+5\s+tahun/,
  /ipo|saham\s+developer/,
  /kontraktor\s+internal|jadwal\s+internal/,
  /laba\s+bersih|profit\s+developer/,
  /shm|sertifikat|pbg|imb|stasiun|mall|\bmal\b/,
];

export function askProductKnowledge(
  question: string,
  isPublicVisitor = false,
  customFacts: KbFact[] = THE_PARK_KB_FACTS,
  today: string = new Date().toISOString().slice(0, 10)
): QAResult {
  const q = question.toLowerCase().trim();
  // Fakta berbatas waktu (harga, promo) tidak dipakai setelah masa berlakunya lewat.
  const facts = customFacts.filter((f) => (!isPublicVisitor || f.boleh_publik) && (!f.valid_until || f.valid_until >= today));
  const notFound: QAResult = { question, answer: NOT_IN_KB, foundInKb: false, isOutOfScope: true };

  if (OUT_OF_SCOPE.some((p) => p.test(q))) return notFound;

  for (const route of ROUTES) {
    if (!route.pattern.test(q)) continue;
    const found = route.ids.map((id) => facts.find((f) => f.fact_id === id)).filter((f): f is KbFact => Boolean(f));
    if (!found.length) return notFound;
    return {
      question,
      answer: `${route.label}: ${found.map((f) => f.value).join('. ')}.`,
      source_citation: [...new Set(found.map((f) => f.source_citation))].join('; '),
      fact_id: found.map((f) => f.fact_id).join(','),
      foundInKb: true,
      isOutOfScope: false,
    };
  }
  return notFound;
}

// 20 PERTANYAAN UJI PENERIMAAN (fakta resmi Desember 2026)
export const KB_20_ACCEPTANCE_TESTS = [
  // 15 Pertanyaan Faktual
  { q: 'Apa nama proyek dan siapa pengembangnya?', expectedIncludes: 'The Park Townhouse Sukoharjo', expectFound: true },
  { q: 'Berapa tipe luas tanah dan bangunan untuk cluster Nagoya?', expectedIncludes: 'T95 LT 88', expectFound: true },
  { q: 'Berapa harga cash keras termurah di Nagoya?', expectedIncludes: 'Rp698.000.000', expectFound: true },
  { q: 'Berapa harga unit di cluster Osaka?', expectedIncludes: 'Rp900.000.000', expectFound: true },
  { q: 'Berapa luas tanah terbesar di cluster Tokyo?', expectedIncludes: '90/125', expectFound: true },
  { q: 'Berapa jarak ke RSUD Sukoharjo?', expectedIncludes: '2,1 km', expectFound: true },
  { q: 'Berapa jarak ke Alun-Alun Sukoharjo?', expectedIncludes: '1,6 km', expectFound: true },
  { q: 'Berapa lama perjalanan ke Solo?', expectedIncludes: '15 menit ke Solo', expectFound: true },
  { q: 'Apakah dekat sekolah dan pasar?', expectedIncludes: 'Pasar Ir. Soekarno', expectFound: true },
  { q: 'Apakah bisa bayar cicil cash tempo 24 bulan?', expectedIncludes: '24 bulan', expectFound: true },
  { q: 'Berapa DP kalau pakai KPR?', expectedIncludes: 'DP 30%', expectFound: true },
  { q: 'Berapa daya listrik PLN yang dipasang?', expectedIncludes: '1.300 VA', expectFound: true },
  { q: 'Berapa booking fee-nya?', expectedIncludes: 'Rp5.000.000', expectFound: true },
  { q: 'Apakah ada clubhouse dan kolam renang?', expectedIncludes: 'kolam renang', expectFound: true },
  { q: 'Ada promo apa bulan Desember?', expectedIncludes: '2 AC', expectFound: true },

  // 5 Pertanyaan Di Luar Data (wajib 'Datanya belum ada di brosur/pricelist, perlu dikonfirmasi developer.')
  { q: 'Bagaimana status sertifikat SHM unit?', expectedIncludes: 'Datanya belum ada di brosur/pricelist', expectFound: false },
  { q: 'Berapa proyeksi kenaikan harga investasi 5 tahun lagi?', expectedIncludes: 'Datanya belum ada di brosur/pricelist', expectFound: false },
  { q: 'Kapan perusahaan developer ini akan IPO di bursa efek?', expectedIncludes: 'Datanya belum ada di brosur/pricelist', expectFound: false },
  { q: 'Siapa nama kontraktor internal yang mengerjakan jalan?', expectedIncludes: 'Datanya belum ada di brosur/pricelist', expectFound: false },
  { q: 'Berapa target laba bersih developer tahun ini?', expectedIncludes: 'Datanya belum ada di brosur/pricelist', expectFound: false },
];
