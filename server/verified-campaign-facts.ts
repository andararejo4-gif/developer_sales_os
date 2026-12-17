// ============================================================================
// BANK FAKTA KAMPANYE TERVERIFIKASI (poster khusus)
// Setiap entri menunjuk judul asli di src/lib/love-letter/points-data.ts (99 Surat Cinta).
// DILARANG menambah klaim yang tidak ada di sana (mis. "Row 7 meter", "Japandi",
// "5 menit RS Indriati", "clubhouse" — semuanya TIDAK ada di Surat Cinta).
// ============================================================================

import type { LoveLetterPointRef } from './content-calendar-v2';

export interface CampaignFact {
  key: string;
  /** <= FACT_LIMITS.label */
  label: string;
  /** <= FACT_LIMITS.value */
  value: string;
  /** Angka/kata hero (opsional): hanya fakta yang cocok jadi hero */
  heroBig?: string;
  heroCaption?: string;
  /** <= FACT_LIMITS.icon, dipakai di baris ikon */
  iconLabel: string;
  /** Sumber: baris judul di points-data.ts */
  source: string;
  match: RegExp;
}

export const FACT_LIMITS = {
  headline: 30,
  subhead: 44,
  label: 14,
  value: 22,
  icon: 14,
  cta: 28,
} as const;

export const CAMPAIGN_FACT_BANK: CampaignFact[] = [
  { key: 'SHM', label: 'Legalitas', value: 'SHM Pecah per Unit', heroBig: 'SHM', heroCaption: 'Sudah Pecah per Unit', iconLabel: 'SHM Pecah', source: 'L610', match: /shm|sertifikat hak milik|pecah/i },
  { key: 'PBG', label: 'Perizinan', value: 'PBG Lengkap Resmi', heroBig: 'PBG', heroCaption: 'Lengkap & Resmi', iconLabel: 'PBG Resmi', source: 'L617', match: /pbg|persetujuan bangunan|izin/i },
  { key: 'TEMPO', label: 'Cash Tempo', value: '6, 12 hingga 24 Bln', heroBig: '24 BLN', heroCaption: 'Cash Tempo Tanpa Bank', iconLabel: 'Tempo 24 Bln', source: 'L652', match: /tempo|cash|24 bulan|cicil/i },
  { key: 'SYARIAH', label: 'KPR', value: 'Syariah Tanpa Riba', iconLabel: 'KPR Syariah', source: 'L638', match: /syariah|riba/i },
  { key: 'KPRBANK', label: 'Kerja Sama KPR', value: 'Bank Nasional', iconLabel: 'KPR Bank', source: 'L631', match: /kpr|bank/i },
  { key: 'GATE', label: 'Keamanan', value: 'One Gate System', heroBig: '1 GATE', heroCaption: 'One Gate System', iconLabel: 'One Gate', source: 'L375', match: /gerbang|one gate|akses tunggal/i },
  { key: 'SECURITY', label: 'Keamanan', value: 'Security 24 Jam', heroBig: '24 JAM', heroCaption: 'Security 7 Hari Penuh', iconLabel: 'Security 24 Jam', source: 'L382', match: /security|satpam|24 jam|keamanan|cctv/i },
  { key: 'WALL', label: 'Perimeter', value: 'Pagar Keliling 3 M', iconLabel: 'Pagar 3 Meter', source: 'L396', match: /pagar|perimeter/i },
  { key: 'HUB', label: 'Akses', value: '12 Mnt Lifestyle Hub', heroBig: '12 MNT', heroCaption: 'ke Lifestyle Hub Solo Baru', iconLabel: '12 Mnt ke Hub', source: 'L33', match: /lifestyle hub|solo baru|12 menit/i },
  { key: 'CBD', label: 'Akses', value: '8 Mnt Pusat Bisnis', heroBig: '8 MNT', heroCaption: 'ke Pusat Bisnis Sukoharjo', iconLabel: '8 Mnt Bisnis', source: 'L26', match: /pusat bisnis|8 menit/i },
  { key: 'STASIUN', label: 'Akses', value: '7 Mnt ke Stasiun', iconLabel: '7 Mnt Stasiun', source: 'L47', match: /stasiun/i },
  { key: 'RSUD', label: 'Kesehatan', value: '6 Mnt ke RSUD', iconLabel: '6 Mnt RSUD', source: 'L54', match: /rsud|rumah sakit|medis/i },
  { key: 'ROAD', label: 'Jalan Cluster', value: 'Lebar, Aspal Hotmix', iconLabel: 'Jalan Lebar', source: 'L110', match: /jalan lingkungan|aspal|lebar/i },
  { key: 'CEILING', label: 'Plafon', value: 'High Ceiling 3,8 M', heroBig: '3,8 M', heroCaption: 'High Ceiling Lega', iconLabel: 'Ceiling 3,8 M', source: 'L161', match: /high ceiling|plafon|sirkulasi/i },
  { key: 'FLOORS', label: 'Hunian', value: 'Dua Lantai', heroBig: '2 LANTAI', heroCaption: 'Hunian Dua Lantai', iconLabel: '2 Lantai', source: 'L210', match: /lantai|diamond|tipe/i },
  { key: 'CARPORT', label: 'Carport', value: 'Lebar & Berkanopi', iconLabel: 'Carport Lebar', source: 'L231', match: /carport|mobil|suv/i },
  { key: 'GARDEN', label: 'Taman', value: 'Zen Garden Tematik', iconLabel: 'Zen Garden', source: 'L438', match: /taman|zen|garden/i },
  { key: 'MASJID', label: 'Ibadah', value: 'Masjid 200 Meter', iconLabel: 'Masjid 200 M', source: 'L452', match: /masjid/i },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export function selectCampaignFacts(
  points: LoveLetterPointRef[],
  seed: string,
  headlineHint = ''
): { hero: CampaignFact; pills: CampaignFact[]; icons: CampaignFact[] } {
  const corpus = points.map((p) => `${p.category} ${p.title} ${p.copy}`).join(' ');
  const scored = CAMPAIGN_FACT_BANK.map((f) => ({
    f,
    // Hero WAJIB sejalan dengan headline (mis. headline "SHM Udah Pecah" -> hero SHM, bukan jarak tempuh)
    score:
      (headlineHint && f.match.test(headlineHint) ? 50 : 0) +
      (f.match.test(corpus) ? 10 : 0) +
      (stableHash(`${seed}:${f.key}`) % 7),
  })).sort((a, b) => b.score - a.score);

  const hero = scored.find((s) => s.f.heroBig)?.f || CAMPAIGN_FACT_BANK[0];
  const rest = scored.map((s) => s.f).filter((f) => f.key !== hero.key);
  const pills = rest.slice(0, 3);
  const icons = [hero, ...rest.slice(0, 3)];
  return { hero, pills, icons };
}
