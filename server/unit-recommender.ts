// Pemilih unit rekomendasi: deterministik dari Pricelist resmi, supaya AI tidak mengarang unit/alasan.
// Keputusan user 2026-12-02: 1 unit utama + 1 alternatif, unit utama = terbaik sesuai budget & persona.
// Budget cukup untuk 2 unit -> opsi 2 unit disebut sepintas saja (tanpa janji investasi/sewa).
import { PLAYBOOK_UNIT_CATALOG } from '../src/lib/kb/playbook-v1-2-knowledge';

export interface RecommenderUnit {
  code?: string;
  label: string;
  cluster: string;
  lt: number;
  lb: number;
  priceCashIdr: number;
  priceCt12Idr: number;
  priceCt24Idr: number;
  priceKprIdr: number;
}

type Unit = RecommenderUnit;
export type Scheme = 'CASH' | 'CT12' | 'CT24' | 'KPR';
export type ClusterName = string;

export interface RecommendInput {
  budgetIdr?: number | null;
  scheme?: Scheme | null;
  cluster?: ClusterName | null;
  bedrooms?: number | null;
  /** Kode persona Playbook (P1-P6/LAINNYA) untuk memilih "terbaik" yang relevan. */
  persona?: string | null;
  /** Katalog unit proyek aktif (wajib diisi untuk proyek non-The Park agar 100% terisolasi). */
  units?: RecommenderUnit[] | null;
  /** Nama proyek aktif untuk alasan rekomendasi. */
  projectName?: string | null;
  /** True hanya untuk proyek default The Park Townhouse Sukoharjo. */
  isDefaultThePark?: boolean;
}

export interface RecommendedUnit {
  code: string;
  label: string;
  cluster: ClusterName;
  price: number;
  reasons: string[];
}

export interface Recommendation {
  primary: RecommendedUnit;
  alternative: RecommendedUnit | null;
  scheme: Scheme;
  /** Konteks singkat untuk penulis, mis. "budget di atas harga tertinggi". */
  situation: 'BUDGET_LEGA' | 'SESUAI_BUDGET' | 'DI_BAWAH_HARGA_MULAI' | 'TANPA_BUDGET';
  /** DP awal bila budget di bawah harga mulai & skema KPR (fakta pricelist: DP 30%). */
  kprDpIdr?: number;
  /** Budget cukup untuk 2 unit: pasangan unit + total (disebut sepintas). */
  twoUnits?: { codes: string[]; total: number };
}

const SCHEME_LABEL: Record<Scheme, string> = { CASH: 'cash keras', CT12: 'cash tempo 12 bulan', CT24: 'cash tempo 24 bulan', KPR: 'KPR' };
export const schemeLabel = (s: Scheme) => SCHEME_LABEL[s];

export const priceOf = (u: Unit, s: Scheme) => (s === 'CT12' ? u.priceCt12Idr : s === 'CT24' ? u.priceCt24Idr : s === 'KPR' ? u.priceKprIdr : u.priceCashIdr);
const codeOf = (u: Unit) => (u.code && u.code.trim()) || u.label.split(' ')[1] || u.label;
export const rupiahShort = (idr: number) => (idr >= 1e9 ? `Rp${String(Math.round(idr / 1e6) / 1e3).replace('.', ',')} M` : `Rp${Math.round(idr / 1e6)} jt`);

/** "4 miliar", "4M", "1,2 M", "800 juta", "800jt", "Rp 750.000.000" -> rupiah. */
export function parseBudgetIdr(text: string): number | null {
  const t = text.toLowerCase().replace(/(\d)\s*m(?:²|2\b)/g, '$1 meter');
  const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));
  let best: number | null = null;
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(miliar|milyar|m\b|juta|jt|an\s*juta)/g)) {
    const v = num(m[1]) * (/^m/.test(m[2]) ? 1e9 : 1e6);
    if (v >= 1e8 && v <= 5e10) best = Math.max(best ?? 0, v);
  }
  for (const m of t.matchAll(/rp\s?(\d{1,3}(?:\.\d{3}){2,})/g)) {
    const v = Number(m[1].replace(/\./g, ''));
    if (v >= 1e8 && v <= 5e10) best = Math.max(best ?? 0, v);
  }
  return best;
}

export function schemeFromText(text: string): Scheme | null {
  const t = text.toLowerCase();
  if (/kpr|bank/.test(t)) return 'KPR';
  if (/24/.test(t) && /tempo|bertahap|cicil/.test(t)) return 'CT24';
  if (/tempo|bertahap/.test(t)) return 'CT12';
  if (/cash|tunai|kontan/.test(t)) return 'CASH';
  return null;
}

export function bedroomsFromText(text: string): number | null {
  const m = text.toLowerCase().match(/(\d)\s*(kamar|kt\b)/);
  return m ? Number(m[1]) : null;
}

/** Alasan berbasis fakta katalog & lokasi resmi proyek aktif saja. */
function reasonsFor(
  u: Unit,
  pool: Unit[],
  allUnits: Unit[],
  scheme: Scheme,
  opts: { isDefaultThePark: boolean; projectName: string }
): string[] {
  const maxLt = Math.max(...allUnits.map((x) => x.lt || 0), 0);
  const maxLb = Math.max(...allUnits.map((x) => x.lb || 0), 0);
  const rooms = opts.isDefaultThePark ? (u.lb === 110 ? ', 4 kamar tidur' : u.lb === 75 ? ', 3 kamar tidur' : '') : '';
  const spec =
    u.lt > 0 && u.lb > 0
      ? `LT ${u.lt} m² / LB ${u.lb} m²${opts.isDefaultThePark ? ` (tipe ${u.lb}${rooms})` : ''}`
      : u.label;
  const extra: string[] = [];
  if (u.lt > 0 && maxLt > 0 && u.lt === maxLt && allUnits.length > 1) {
    extra.push(opts.isDefaultThePark ? 'tanahnya paling luas di The Park' : `tanahnya paling luas di ${opts.projectName}`);
  } else if (pool.length > 1 && u.lt > 0 && u.lt === Math.max(...pool.map((x) => x.lt || 0))) {
    extra.push('tanah paling lega di pilihan ini');
  }
  if (u.lb > 0 && maxLb > 0 && u.lb === maxLb && u.lt !== maxLt && allUnits.length > 1) {
    extra.push('bangunan terbesar');
  }
  const clusterUnits = allUnits.filter((x) => x.cluster === u.cluster);
  if (clusterUnits.length > 1 && priceOf(u, scheme) === Math.min(...clusterUnits.map((x) => priceOf(x, scheme)))) {
    extra.push(`harga paling terjangkau di cluster ${u.cluster}`);
  }
  if (opts.isDefaultThePark) {
    extra.push(u.cluster === 'Nagoya' ? 'satu kawasan dengan clubhouse (kolam renang, gym, mini golf)' : 'di koridor Jl. Jenderal Sudirman');
  }
  if (clusterUnits.length > 0 && clusterUnits.length <= 7 && u.cluster) {
    extra.push(`cluster ${u.cluster} hanya ${clusterUnits.length} unit`);
  }
  return [spec, ...extra].slice(0, 3);
}

const toRec = (
  u: Unit,
  pool: Unit[],
  allUnits: Unit[],
  scheme: Scheme,
  opts: { isDefaultThePark: boolean; projectName: string }
): RecommendedUnit => ({
  code: codeOf(u),
  label: u.label,
  cluster: u.cluster as ClusterName,
  price: priceOf(u, scheme),
  reasons: reasonsFor(u, pool, allUnits, scheme, opts),
});

const space = (u: Unit) => (u.lt || 0) + (u.lb || 0);

export function recommendUnits(input: RecommendInput): Recommendation {
  const scheme = input.scheme || 'CASH';
  const isDefaultThePark = input.isDefaultThePark ?? input.units === undefined;
  const projectName = (input.projectName || '').trim() || (isDefaultThePark ? 'The Park' : 'proyek ini');
  const rawUnits: Unit[] = input.units !== undefined ? [...(input.units || [])] : [...PLAYBOOK_UNIT_CATALOG];
  const priced = rawUnits.filter((u) => priceOf(u, scheme) > 0);
  const all = priced.length > 0 ? priced : rawUnits;

  if (all.length === 0) {
    return {
      primary: {
        code: '',
        label: projectName,
        cluster: '',
        price: 0,
        reasons: [`Detail tipe dan harga unit tersedia pada pricelist resmi ${projectName}`],
      },
      alternative: null,
      scheme,
      situation: 'TANPA_BUDGET',
    };
  }

  const maxLb = Math.max(...all.map((u) => u.lb || 0), 0);
  const needFour = (input.bedrooms ?? 0) >= 4;
  const fitsNeed = (u: Unit) => !needFour || (maxLb > 0 && u.lb === maxLb);
  const inCluster = (u: Unit) => !input.cluster || u.cluster.toLowerCase() === input.cluster.toLowerCase();
  const budget = input.budgetIdr ?? null;
  const clusterFiltered = all.filter(inCluster);
  const minPricePool = clusterFiltered.length > 0 ? clusterFiltered : all;
  const minPrice = Math.min(...minPricePool.map((u) => priceOf(u, scheme)));
  const maxPrice = Math.max(...all.map((u) => priceOf(u, scheme)));
  const opts = { isDefaultThePark, projectName };

  // Budget di bawah harga mulai: unit termurah + gambaran DP KPR (tanpa menyimpulkan kelayakan).
  if (budget !== null && minPrice > 0 && budget < minPrice) {
    const pool = [...minPricePool].sort((a, b) => priceOf(a, scheme) - priceOf(b, scheme));
    const primary = pool[0];
    // Alternatif di atas budget tidak membantu; cukup unit terdekat + gambaran DP KPR.
    return {
      primary: toRec(primary, pool, all, scheme, opts),
      alternative: null,
      scheme,
      situation: 'DI_BAWAH_HARGA_MULAI',
      kprDpIdr: primary.priceKprIdr > 0 ? Math.round(primary.priceKprIdr * 0.3) : undefined,
    };
  }

  let pool = all.filter((u) => inCluster(u) && fitsNeed(u) && (budget === null || priceOf(u, scheme) <= budget));
  if (pool.length === 0) pool = all.filter((u) => fitsNeed(u) && (budget === null || priceOf(u, scheme) <= budget));
  if (pool.length === 0) pool = clusterFiltered.length > 0 ? clusterFiltered : all;

  const situation: Recommendation['situation'] =
    budget === null ? 'TANPA_BUDGET' : maxPrice > 0 && budget >= maxPrice ? 'BUDGET_LEGA' : 'SESUAI_BUDGET';
  const byValue = (a: Unit, b: Unit) =>
    (a.lb > 0 ? priceOf(a, scheme) / a.lb : priceOf(a, scheme)) -
      (b.lb > 0 ? priceOf(b, scheme) / b.lb : priceOf(b, scheme)) ||
    priceOf(a, scheme) - priceOf(b, scheme);
  const bySpace = (a: Unit, b: Unit) => space(b) - space(a) || priceOf(b, scheme) - priceOf(a, scheme);
  const persona = String(input.persona || '').toUpperCase();
  let ranked = [...pool].sort(situation === 'TANPA_BUDGET' || persona === 'P1' || persona === 'P6' ? byValue : bySpace);
  if (isDefaultThePark && persona === 'P5' && !input.cluster) {
    ranked = [...ranked.filter((u) => u.cluster === 'Nagoya'), ...ranked.filter((u) => u.cluster !== 'Nagoya')];
  }
  const primary = ranked[0];
  // Alternatif: kelebihan berbeda (cluster lain bila ada), bukan unit kembar.
  const alt =
    ranked.find((u) => u.cluster !== primary.cluster && (u.lt !== primary.lt || u.lb !== primary.lb)) ||
    ranked.find((u) => u !== primary && (u.lt !== primary.lt || u.lb !== primary.lb || priceOf(u, scheme) !== priceOf(primary, scheme))) ||
    null;
  // Opsi 2 unit: utama + unit termurah lain bila masuk budget; jika tidak, dua unit termurah.
  let twoUnits: Recommendation['twoUnits'];
  if (budget !== null && minPrice > 0) {
    const cheapest = [...all].sort((a, b) => priceOf(a, scheme) - priceOf(b, scheme));
    const partner = cheapest.find((u) => u !== primary);
    if (partner && priceOf(primary, scheme) + priceOf(partner, scheme) <= budget)
      twoUnits = { codes: [`${primary.cluster} ${codeOf(primary)}`.trim(), `${partner.cluster} ${codeOf(partner)}`.trim()], total: priceOf(primary, scheme) + priceOf(partner, scheme) };
    else if (cheapest.length > 1 && priceOf(cheapest[0], scheme) + priceOf(cheapest[1], scheme) <= budget)
      twoUnits = { codes: cheapest.slice(0, 2).map((u) => `${u.cluster} ${codeOf(u)}`.trim()), total: priceOf(cheapest[0], scheme) + priceOf(cheapest[1], scheme) };
  }
  return {
    primary: toRec(primary, ranked, all, scheme, opts),
    alternative: alt ? toRec(alt, ranked, all, scheme, opts) : null,
    scheme,
    situation,
    twoUnits,
  };
}

/** Teks rekomendasi tanpa LLM (cadangan) — tetap memenuhi permintaan & ditutup pertanyaan pilihan. */
export function recommendationFallback(rec: Recommendation, budgetIdr: number | null): string {
  const p = rec.primary;
  const scheme = schemeLabel(rec.scheme);
  const intro =
    rec.situation === 'DI_BAWAH_HARGA_MULAI'
      ? `Untuk budget ${budgetIdr ? rupiahShort(budgetIdr) : 'tersebut'}, yang paling dekat adalah ${p.cluster} ${p.code} (${rupiahShort(p.price)} ${scheme}).`
      : rec.situation === 'BUDGET_LEGA'
      ? `Dengan budget ${budgetIdr ? rupiahShort(budgetIdr) : 'tersebut'} ${scheme}, semua unit masuk. Saya sarankan ${p.cluster} ${p.code} (${rupiahShort(p.price)}).`
      : `Saya sarankan ${p.cluster} ${p.code} (${rupiahShort(p.price)} ${scheme}).`;
  const why = `Alasannya: ${p.reasons.join(', ')}.`;
  const kpr = rec.kprDpIdr ? ` Kalau lewat KPR, DP 30%-nya sekitar ${rupiahShort(rec.kprDpIdr)}, sisanya dicicil lewat bank.` : '';
  const alt = rec.alternative
    ? ` Alternatifnya ${rec.alternative.cluster} ${rec.alternative.code} (${rupiahShort(rec.alternative.price)}): ${rec.alternative.reasons.slice(0, 2).join(', ')}.`
    : '';
  const two = rec.twoUnits
    ? `\n\nSebagai gambaran, budget tersebut juga cukup untuk 2 unit (mis. ${rec.twoUnits.codes.join(' + ')}, total ${rupiahShort(rec.twoUnits.total)}) bila ingin sekalian untuk keluarga.`
    : '';
  const close = rec.alternative
    ? `Dari dua ini, lebih sreg yang ${p.code} atau ${rec.alternative.code}? Bisa juga saya atur lihat langsung keduanya.`
    : `Mau saya atur jadwal lihat langsung unitnya?`;
  return `${intro}\n\n${why}${kpr}${alt ? `\n\n${alt.trim()}` : ''}${two}\n\n${close}`;
}
