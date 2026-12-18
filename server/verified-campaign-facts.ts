// ============================================================================
// BANK FAKTA KAMPANYE TERVERIFIKASI (poster khusus & carousel closing CTA)
// Setiap entri menunjuk sumber asli di:
//   - src/lib/love-letter/points-data.ts (99 Surat Cinta Keunggulan)
//   - src/lib/kb/playbook-v1-2-knowledge.ts (Playbook v1.2 resmi)
// DILARANG menambah klaim yang tidak ada di sana (mis. "DP 0%", "Cicilan 4 Jt",
// "Cicilan 7 Juta", "Row 7 meter", "5 menit RS Indriati", "clubhouse", "Pakuwon").
// ============================================================================

import type { LoveLetterPointRef } from './content-calendar-v2';

/** Kontak & identitas resmi The Park Townhouse Sukoharjo (WAJIB tampil di footer poster & CTA marketing). */
export const OFFICIAL_CONTACT = {
  brandName: 'THE PARK TOWNHOUSE',
  whatsappName: 'Mr. Andara',
  whatsappNumber: '0882-0073-92379',
  instagram: '@theparktownhouse',
  galleryAddress: 'Jl. Veteran, Jetis, Sukoharjo — Simpang 4 Carikan',
  footerLine: 'WA 0882-0073-92379 (Mr. Andara) • @theparktownhouse',
} as const;

export interface CampaignFact {
  key: string;
  /** Label kecil tegak di atas/kiri angka (<= 14 char) */
  label: string;
  /** Nilai lengkap singkat (<= 24 char) */
  value: string;
  /** Angka/kata fokus 3x lebih besar untuk kartu metrik 2-kolom (3:1 hierarchy) */
  bigValue: string;
  /** Keterangan mini di bawah/samping bigValue */
  microUnit: string;
  /** Angka/kata hero raksasa 3D (opsional) */
  heroBig?: string;
  heroCaption?: string;
  /** <= FACT_LIMITS.icon, dipakai di baris ikon */
  iconLabel: string;
  /** Sumber resmi: baris di points-data.ts atau Playbook v1.2 */
  source: string;
  match: RegExp;
}

export const FACT_LIMITS = {
  headline: 36,
  subhead: 52,
  label: 14,
  value: 24,
  icon: 14,
  cta: 28,
} as const;

export const CAMPAIGN_FACT_BANK: CampaignFact[] = [
  { key: 'PRICE_START', label: 'Harga Mulai', value: 'Rp 698 Jutaan', bigValue: 'Rp 698 Jt', microUnit: 'Cash Keras', heroBig: 'Rp 698 Jt', heroCaption: 'Harga Mulai dari', iconLabel: 'Mulai 698 Jt', source: 'Playbook L348', match: /harga|698|juta|promo|cash keras|investasi/i },
  { key: 'BOOKING_FEE', label: 'Booking Fee', value: 'Rp 5 Juta Resmi PT', bigValue: 'Rp 5 Jt', microUnit: 'Resmi PT', heroBig: 'Rp 5 Jt', heroCaption: 'Booking Fee Resmi PT', iconLabel: 'Booking 5 Jt', source: 'Playbook L116', match: /booking|tanda jadi|5 juta|kunci unit/i },
  { key: 'SHM', label: 'Legalitas', value: 'SHM Pecah per Unit', bigValue: 'SHM', microUnit: 'Pecah/Unit', heroBig: 'SHM', heroCaption: 'Sudah Pecah per Unit', iconLabel: 'SHM Pecah', source: 'L610', match: /shm|sertifikat hak milik|pecah|legalitas/i },
  { key: 'PBG', label: 'Perizinan', value: 'PBG Lengkap Resmi', bigValue: 'PBG', microUnit: 'Lengkap Resmi', heroBig: 'PBG', heroCaption: 'Lengkap & Resmi', iconLabel: 'PBG Resmi', source: 'L617', match: /pbg|persetujuan bangunan|izin/i },
  { key: 'TEMPO', label: 'Cash Tempo', value: '6, 12 hingga 24 Bln', bigValue: '24 Bln', microUnit: 'Tanpa Bank', heroBig: '24 BLN', heroCaption: 'Cash Tempo Tanpa Bank', iconLabel: 'Tempo 24 Bln', source: 'L652', match: /tempo|cash|24 bulan|cicil|bertahap/i },
  { key: 'SYARIAH', label: 'Skema KPR', value: 'Syariah Tanpa Riba', bigValue: 'Syariah', microUnit: 'Tanpa Riba', iconLabel: 'KPR Syariah', source: 'L638', match: /syariah|riba/i },
  { key: 'KPRBANK', label: 'KPR Bank', value: 'Bank Nasional Resmi', bigValue: 'KPR Bank', microUnit: 'Nasional', iconLabel: 'KPR Bank', source: 'L631', match: /kpr|bank/i },
  { key: 'GATE', label: 'Keamanan', value: 'One Gate System', bigValue: '1 Gate', microUnit: 'System', heroBig: '1 GATE', heroCaption: 'One Gate System', iconLabel: 'One Gate', source: 'L375', match: /gerbang|one gate|akses tunggal/i },
  { key: 'SECURITY', label: 'Keamanan', value: 'Security 24 Jam', bigValue: '24 Jam', microUnit: 'Security', heroBig: '24 JAM', heroCaption: 'Security 7 Hari Penuh', iconLabel: 'Security 24 Jam', source: 'L382', match: /security|satpam|24 jam|keamanan|cctv/i },
  { key: 'WALL', label: 'Perimeter', value: 'Pagar Keliling 3 M', bigValue: '3 Meter', microUnit: 'Pagar Keliling', iconLabel: 'Pagar 3 Meter', source: 'L396', match: /pagar|perimeter/i },
  { key: 'HUB', label: 'Akses Hub', value: '12 Mnt Lifestyle Hub', bigValue: '12 Mnt', microUnit: 'Solo Baru', heroBig: '12 MNT', heroCaption: 'Ke Lifestyle Hub Solo Baru', iconLabel: '12 Mnt ke Hub', source: 'L33', match: /lifestyle hub|solo baru|12 menit|akses/i },
  { key: 'CBD', label: 'Pusat Bisnis', value: '8 Mnt Pusat Bisnis', bigValue: '8 Mnt', microUnit: 'Pusat Bisnis', heroBig: '8 MNT', heroCaption: 'Ke Pusat Bisnis Sukoharjo', iconLabel: '8 Mnt Bisnis', source: 'L26', match: /pusat bisnis|8 menit/i },
  { key: 'STASIUN', label: 'Akses', value: '7 Mnt ke Stasiun', bigValue: '7 Mnt', microUnit: 'Ke Stasiun', iconLabel: '7 Mnt Stasiun', source: 'L47', match: /stasiun/i },
  { key: 'RSUD', label: 'Kesehatan', value: '6 Mnt ke RSUD', bigValue: '6 Mnt', microUnit: 'Ke RSUD', iconLabel: '6 Mnt RSUD', source: 'L54', match: /rsud|rumah sakit|medis/i },
  { key: 'ROAD', label: 'Jalan Cluster', value: 'Lebar, Aspal Hotmix', bigValue: 'Hotmix', microUnit: 'Jalan Lebar', iconLabel: 'Jalan Lebar', source: 'L110', match: /jalan lingkungan|aspal|lebar/i },
  { key: 'CEILING', label: 'Plafon', value: 'High Ceiling 3,8 M', bigValue: '3,8 M', microUnit: 'High Ceiling', heroBig: '3,8 M', heroCaption: 'High Ceiling Lega', iconLabel: 'Ceiling 3,8 M', source: 'L161', match: /high ceiling|plafon|sirkulasi/i },
  { key: 'FLOORS', label: 'Hunian', value: 'Dua Lantai Modern', bigValue: '2 Lantai', microUnit: 'Modern', heroBig: '2 LANTAI', heroCaption: 'Hunian Dua Lantai', iconLabel: '2 Lantai', source: 'L210', match: /lantai|diamond|tipe/i },
  { key: 'CARPORT', label: 'Carport', value: 'Lebar & Berkanopi', bigValue: 'Carport', microUnit: 'Berkanopi', iconLabel: 'Carport Lebar', source: 'L231', match: /carport|mobil|suv/i },
  { key: 'GARDEN', label: 'Taman', value: 'Zen Garden Tematik', bigValue: 'Zen Garden', microUnit: 'Asri', iconLabel: 'Zen Garden', source: 'L438', match: /taman|zen|garden/i },
  { key: 'MASJID', label: 'Ibadah', value: 'Masjid 200 Meter', bigValue: '200 M', microUnit: 'Ke Masjid', iconLabel: 'Masjid 200 M', source: 'L452', match: /masjid/i },
];

const FACT_BY_KEY = new Map<string, CampaignFact>(CAMPAIGN_FACT_BANK.map((f) => [f.key, f]));

function getFact(key: string): CampaignFact {
  return FACT_BY_KEY.get(key) || CAMPAIGN_FACT_BANK[0];
}

export interface CoherentCampaignBundle {
  id: string;
  headline: string;
  subheadline: string;
  newspaperHeadline: string;
  /** Pita urgensi 100% terverifikasi Playbook v1.2 / 99 Surat Cinta (nol klaim fiktif). */
  urgencyLine: string;
  cta: string;
  hero: CampaignFact;
  pills: CampaignFact[];
  icons: CampaignFact[];
  match: RegExp;
}

export const COHERENT_CAMPAIGN_BUNDLES: CoherentCampaignBundle[] = [
  {
    id: 'HARGA_MASUK_AKAL',
    headline: 'Temukan Kehidupan Baru di Hunian Impian',
    subheadline: 'The Park Townhouse — Modern Living, Better Future.',
    newspaperHeadline: 'Townhouse 2 Lantai Dekat Solo Baru Mulai Rp 698 Jt',
    urgencyLine: 'Eksklusif Hanya 30 Unit!',
    cta: 'Jadwalkan Kunjungan',
    hero: getFact('PRICE_START'),
    pills: [getFact('BOOKING_FEE'), getFact('TEMPO'), getFact('KPRBANK')],
    icons: [getFact('SHM'), getFact('FLOORS'), getFact('SECURITY'), getFact('HUB')],
    match: /harga|698|juta|bayar|investasi|hunian|impian/i,
  },
  {
    id: 'BOOKING_RESMI',
    headline: 'Amankan Unit Impian Keluarga Hari Ini',
    subheadline: 'Booking resmi langsung ke rekening PT developer.',
    newspaperHeadline: 'Cukup Booking Rp 5 Juta, Kunci Unit Siap Huni',
    urgencyLine: 'Kavling Pilihan Terbatas!',
    cta: 'Kunci Kavling Sekarang',
    hero: getFact('BOOKING_FEE'),
    pills: [getFact('PRICE_START'), getFact('SHM'), getFact('SYARIAH')],
    icons: [getFact('BOOKING_FEE'), getFact('SHM'), getFact('PBG'), getFact('GATE')],
    match: /booking|kunci|kavling|tanda jadi|survei/i,
  },
  {
    id: 'CASH_TEMPO_24',
    headline: 'Punya Rumah Tanpa Ribet Proses Bank',
    subheadline: 'Skema Cash Tempo fleksibel langsung ke developer.',
    newspaperHeadline: 'Makin Banyak Keluarga Pilih Cash Tempo 24 Bulan',
    urgencyLine: 'Unit Butik Terbatas — 30 Unit!',
    cta: 'Minta Simulasi Bayar',
    hero: getFact('TEMPO'),
    pills: [getFact('BOOKING_FEE'), getFact('SYARIAH'), getFact('SHM')],
    icons: [getFact('TEMPO'), getFact('SYARIAH'), getFact('SHM'), getFact('SECURITY')],
    match: /tempo|cash|cicil|syariah|riba|bank|kpr/i,
  },
  {
    id: 'LEGALITAS_CLEAR',
    headline: 'Legalitas Jelas, Hati Keluarga Tenang',
    subheadline: 'SHM sudah pecah per unit & PBG lengkap resmi.',
    newspaperHeadline: 'Beli Rumah Tanpa Was-Was: SHM Sudah Pecah per Unit',
    urgencyLine: 'SHM Pecah — Siap Balik Nama!',
    cta: 'Cek Legalitas di Lokasi',
    hero: getFact('SHM'),
    pills: [getFact('PBG'), getFact('KPRBANK'), getFact('BOOKING_FEE')],
    icons: [getFact('SHM'), getFact('PBG'), getFact('KPRBANK'), getFact('GATE')],
    match: /shm|pbg|legalitas|sertifikat|izin|aman/i,
  },
  {
    id: 'AKSES_SOLO_BARU',
    headline: 'Dekat Pusat Gaya Hidup Solo Baru',
    subheadline: 'Mobilitas harian keluarga jauh lebih hemat waktu.',
    newspaperHeadline: 'Lokasi Strategis 12 Menit ke Lifestyle Hub Solo Baru',
    urgencyLine: 'Survei Privat Akhir Pekan Ini!',
    cta: 'Jadwalkan Survei Lokasi',
    hero: getFact('HUB'),
    pills: [getFact('CBD'), getFact('RSUD'), getFact('STASIUN')],
    icons: [getFact('HUB'), getFact('CBD'), getFact('RSUD'), getFact('ROAD')],
    match: /lokasi|akses|solo baru|menit|stasiun|rsud|bisnis/i,
  },
  {
    id: 'KEAMANAN_RUANG',
    headline: 'Hidup Tenang Bersama Keluarga Tercinta',
    subheadline: 'Hunian 2 lantai lega dengan sistem keamanan penuh.',
    newspaperHeadline: 'Townhouse Modern 2 Lantai dengan Security 24 Jam',
    urgencyLine: 'Eksklusif Hanya 30 Unit!',
    cta: 'Rasakan Langsung di Lokasi',
    hero: getFact('SECURITY'),
    pills: [getFact('GATE'), getFact('CEILING'), getFact('CARPORT')],
    icons: [getFact('SECURITY'), getFact('GATE'), getFact('CEILING'), getFact('GARDEN')],
    match: /aman|security|one gate|plafon|ceiling|2 lantai|taman|carport|keluarga/i,
  },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export function selectCoherentCampaignBundle(
  points: LoveLetterPointRef[],
  seed: string,
  headlineHint = ''
): CoherentCampaignBundle {
  const corpus = points.map((p) => `${p.category} ${p.title} ${p.copy}`).join(' ');
  const scored = COHERENT_CAMPAIGN_BUNDLES.map((b) => ({
    b,
    score:
      (headlineHint && b.match.test(headlineHint) ? 40 : 0) +
      (b.match.test(corpus) ? 15 : 0) +
      (stableHash(`${seed}:bundle:${b.id}`) % 11),
  })).sort((a, b) => b.score - a.score);
  return scored[0]?.b || COHERENT_CAMPAIGN_BUNDLES[0];
}

export function selectCampaignFacts(
  points: LoveLetterPointRef[],
  seed: string,
  headlineHint = ''
): { hero: CampaignFact; pills: CampaignFact[]; icons: CampaignFact[] } {
  const bundle = selectCoherentCampaignBundle(points, seed, headlineHint);
  return {
    hero: bundle.hero,
    pills: bundle.pills,
    icons: bundle.icons,
  };
}

export interface DynamicCampaignProjectInput {
  projectId: string;
  brandName: string;
  tagline?: string;
  priceSegment?: 'PREMIUM' | 'MENENGAH' | 'SUBSIDI';
  loveLetterPoints?: LoveLetterPointRef[];
  /** Harga termurah riil dari sales_os.project_units / units (Rupiah). */
  minPriceIdr?: number | null;
  /** Ringkasan tipe unit riil (mis. "Tipe 75 / 95 / 110"). */
  unitTypeSummary?: string;
  /** Jumlah unit tersedia riil (opsional). */
  availableUnits?: number | null;
}

function formatCompactRupiah(idr: number): string {
  if (!Number.isFinite(idr) || idr <= 0) return '';
  if (idr >= 1_000_000_000) {
    const m = idr / 1_000_000_000;
    return `Rp ${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace('.', ',')} M`;
  }
  const jt = Math.round(idr / 1_000_000);
  return `Rp ${jt} Jt`;
}

function shortText(text: string, max: number): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return cut.slice(0, Math.max(1, cut.lastIndexOf(' '))).trim() || cut;
}

function factFromPoint(point: LoveLetterPointRef, index: number): CampaignFact {
  const label = shortText(point.category || 'Keunggulan', 14);
  const value = shortText(point.title || point.copy || 'Keunggulan Proyek', 24);
  const words = value.split(' ').filter(Boolean);
  const bigValue = shortText(words.slice(0, 2).join(' ') || value, 14);
  return {
    key: `PROJECT_POINT_${index}`,
    label,
    value,
    bigValue,
    microUnit: '',
    iconLabel: label,
    source: `Surat Cinta Proyek #${point.id}`,
    match: new RegExp(
      (point.category || point.title || 'proyek')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .slice(0, 4)
        .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|') || 'proyek',
      'i'
    ),
  };
}

/**
 * Bank fakta kampanye dinamis per proyek dari data riil (harga unit, tipe unit,
 * 99 Surat Cinta proyek, brand kit). Proyek The Park memakai bank terverifikasi
 * lama tanpa perubahan agar backward-compatible 100%.
 */
export function buildDynamicCampaignBundlesForProject(
  input: DynamicCampaignProjectInput
): CoherentCampaignBundle[] {
  const pid = String(input.projectId || '').trim().toLowerCase();
  if (pid === 'the-park-sukoharjo' || pid === 'proj-the-park-01' || pid === '') {
    return COHERENT_CAMPAIGN_BUNDLES;
  }

  const brandName = String(input.brandName || 'Proyek Ini').trim() || 'Proyek Ini';
  const points = Array.isArray(input.loveLetterPoints) ? input.loveLetterPoints : [];
  const facts: CampaignFact[] = [];

  if (input.minPriceIdr && input.minPriceIdr > 0) {
    const big = formatCompactRupiah(input.minPriceIdr);
    facts.push({
      key: 'PRICE_START',
      label: 'Harga Mulai',
      value: big,
      bigValue: big,
      microUnit: 'Harga Resmi',
      heroBig: big,
      heroCaption: 'Harga Mulai dari',
      iconLabel: shortText(`Mulai ${big}`, 14),
      source: 'Data unit proyek (sales_os.project_units)',
      match: /harga|mulai|jt|juta|miliar|investasi/i,
    });
  }

  if (input.availableUnits && input.availableUnits > 0) {
    const count = String(input.availableUnits);
    facts.push({
      key: 'UNITS_AVAILABLE',
      label: 'Unit Tersedia',
      value: `${count} Unit Tersedia`,
      bigValue: `${count} Unit`,
      microUnit: 'Siap Pilih',
      heroBig: `${count} UNIT`,
      heroCaption: 'Unit Tersedia',
      iconLabel: shortText(`${count} Unit`, 14),
      source: 'Data unit proyek (sales_os.project_units)',
      match: /unit|tersedia|stok|pilih/i,
    });
  }

  if (input.unitTypeSummary) {
    const summary = shortText(input.unitTypeSummary, 24);
    facts.push({
      key: 'UNIT_TYPES',
      label: 'Tipe Unit',
      value: summary,
      bigValue: shortText(summary, 14),
      microUnit: 'Pilihan Tipe',
      iconLabel: shortText('Tipe Unit', 14),
      source: 'Data unit proyek (sales_os.project_units)',
      match: /tipe|unit|lantai|luas|bangunan/i,
    });
  }

  points.slice(0, 8).forEach((p, i) => {
    const f = factFromPoint(p, i);
    if (f.value) facts.push(f);
  });

  if (facts.length === 0) {
    facts.push({
      key: 'KONSULTASI_RESMI',
      label: 'Konsultasi',
      value: 'Tim Resmi Proyek',
      bigValue: 'Resmi',
      microUnit: 'Developer',
      heroBig: 'RESMI',
      heroCaption: 'Konsultasi Tim Resmi',
      iconLabel: 'Tim Resmi',
      source: 'Brand kit proyek',
      match: /konsultasi|resmi|informasi|tim/i,
    });
    facts.push({
      key: 'SURVEI_LOKASI',
      label: 'Survei Lokasi',
      value: 'Jadwalkan Kunjungan',
      bigValue: 'Survei',
      microUnit: 'Lokasi Proyek',
      heroBig: 'SURVEI',
      heroCaption: 'Jadwalkan Kunjungan',
      iconLabel: 'Survei Lokasi',
      source: 'Brand kit proyek',
      match: /survei|kunjungan|lokasi|jadwal/i,
    });
  }

  const pick = (i: number) => facts[i % facts.length];
  const tagline = String(input.tagline || '').trim();
  const segmentNote =
    input.priceSegment === 'SUBSIDI'
      ? 'Solusi hunian terjangkau untuk keluarga muda'
      : input.priceSegment === 'MENENGAH'
      ? 'Pilihan hunian nyaman untuk keluarga berkembang'
      : 'Hunian berkualitas untuk keluarga modern';

  const baseBundle = (params: {
    id: string;
    headline: string;
    subheadline: string;
    newspaperHeadline: string;
    urgencyLine: string;
    cta: string;
    hero: CampaignFact;
    pills: CampaignFact[];
    icons: CampaignFact[];
    match: RegExp;
  }): CoherentCampaignBundle => ({
    id: params.id,
    headline: shortText(params.headline, 64),
    subheadline: shortText(params.subheadline, 96),
    newspaperHeadline: shortText(params.newspaperHeadline, 72),
    urgencyLine: params.urgencyLine,
    cta: params.cta,
    hero: params.hero,
    pills: params.pills,
    icons: params.icons,
    match: params.match,
  });

  const p0 = pick(0);
  const p1 = pick(1);
  const p2 = pick(2);
  const p3 = pick(3);
  return [
    baseBundle({
      id: 'PROJECT_VALUE',
      headline: `Temukan Hunian Pilihan di ${brandName}`,
      subheadline: tagline || segmentNote,
      newspaperHeadline: `${brandName}: ${segmentNote}`,
      urgencyLine: 'Jadwalkan Survei Lokasi',
      cta: 'Hubungi Kami',
      hero: p0,
      pills: [p1, p2, p3],
      icons: [p0, p1, p2, p3],
      match: /harga|nilai|investasi|hunian|impian|mulai/i,
    }),
    baseBundle({
      id: 'PROJECT_KEUNGGULAN',
      headline: `Keunggulan Nyata ${brandName}`,
      subheadline: p1.value || tagline || segmentNote,
      newspaperHeadline: `Mengapa Memilih ${brandName}`,
      urgencyLine: 'Konsultasi Langsung Tim Resmi',
      cta: 'Konsultasi Sekarang',
      hero: p1,
      pills: [p2, p3, p0],
      icons: [p1, p2, p3, p0],
      match: /keunggulan|legal|aman|fasilitas|desain|lingkungan/i,
    }),
    baseBundle({
      id: 'PROJECT_LOKASI',
      headline: `Lokasi Strategis ${brandName}`,
      subheadline: p2.value || tagline || segmentNote,
      newspaperHeadline: `Akses Mudah ke ${brandName}`,
      urgencyLine: 'Jadwalkan Survei Lokasi',
      cta: 'Jadwalkan Survei',
      hero: p2,
      pills: [p3, p0, p1],
      icons: [p2, p3, p0, p1],
      match: /lokasi|akses|dekat|menit|jalan|kota/i,
    }),
    baseBundle({
      id: 'PROJECT_KUNJUNGAN',
      headline: `Lihat Langsung Hunian ${brandName}`,
      subheadline: p3.value || tagline || segmentNote,
      newspaperHeadline: `Kunjungi Lokasi ${brandName} Hari Ini`,
      urgencyLine: 'Konsultasi Langsung Tim Resmi',
      cta: 'Hubungi Kami',
      hero: p3,
      pills: [p0, p1, p2],
      icons: [p3, p0, p1, p2],
      match: /kunjungan|survei|booking|jadwal|konsultasi|hubungi/i,
    }),
  ];
}
