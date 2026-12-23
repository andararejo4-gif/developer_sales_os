// Pemilih unit rekomendasi: deterministik dari Pricelist resmi, supaya AI tidak mengarang unit/alasan.
// Keputusan user 2026-12-02: 1 unit utama + 1 alternatif, unit utama = terbaik sesuai budget & persona.
// Budget cukup untuk 2 unit -> opsi 2 unit disebut sepintas saja (tanpa janji investasi/sewa).
import { PLAYBOOK_UNIT_CATALOG } from '../src/lib/kb/playbook-v1-2-knowledge';

type Unit = (typeof PLAYBOOK_UNIT_CATALOG)[number];
export type Scheme = 'CASH' | 'CT12' | 'CT24' | 'KPR';
export type ClusterName = 'Nagoya' | 'Osaka' | 'Tokyo';

export interface RecommendInput {
  budgetIdr?: number | null;
  scheme?: Scheme | null;
  cluster?: ClusterName | null;
  bedrooms?: number | null;
  /** Kode persona Playbook (P1-P6/LAINNYA) untuk memilih "terbaik" yang relevan. */
  persona?: string | null;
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
const codeOf = (u: Unit) => u.label.split(' ')[1];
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

const MAX_LT = Math.max(...PLAYBOOK_UNIT_CATALOG.map((u) => u.lt));
const MAX_LB = Math.max(...PLAYBOOK_UNIT_CATALOG.map((u) => u.lb));

/** Alasan berbasis fakta katalog & lokasi resmi saja. */
function reasonsFor(u: Unit, pool: Unit[], scheme: Scheme): string[] {
  const rooms = u.lb === 110 ? ', 4 kamar tidur' : u.lb === 75 ? ', 3 kamar tidur' : '';
  const spec = `LT ${u.lt} m² / LB ${u.lb} m² (tipe ${u.lb}${rooms})`;
  const extra: string[] = [];
  if (u.lt === MAX_LT) extra.push('tanahnya paling luas di The Park');
  else if (pool.length > 1 && u.lt === Math.max(...pool.map((x) => x.lt))) extra.push('tanah paling lega di pilihan ini');
  if (u.lb === MAX_LB && u.lt !== MAX_LT) extra.push('bangunan terbesar');
  const clusterUnits = PLAYBOOK_UNIT_CATALOG.filter((x) => x.cluster === u.cluster);
  if (priceOf(u, scheme) === Math.min(...clusterUnits.map((x) => priceOf(x, scheme)))) extra.push(`harga paling terjangkau di cluster ${u.cluster}`);
  extra.push(u.cluster === 'Nagoya' ? 'satu kawasan dengan clubhouse (kolam renang, gym, mini golf)' : 'di koridor Jl. Jenderal Sudirman');
  if (clusterUnits.length <= 7) extra.push(`cluster ${u.cluster} hanya ${clusterUnits.length} unit`);
  return [spec, ...extra].slice(0, 3);
}

const toRec = (u: Unit, pool: Unit[], scheme: Scheme): RecommendedUnit => ({
  code: codeOf(u),
  label: u.label,
  cluster: u.cluster as ClusterName,
  price: priceOf(u, scheme),
  reasons: reasonsFor(u, pool, scheme),
});

const space = (u: Unit) => u.lt + u.lb;

export function recommendUnits(input: RecommendInput): Recommendation {
  const scheme = input.scheme || 'CASH';
  const all = [...PLAYBOOK_UNIT_CATALOG];
  const needFour = (input.bedrooms ?? 0) >= 4;
  const fitsNeed = (u: Unit) => !needFour || u.lb === MAX_LB;
  const inCluster = (u: Unit) => !input.cluster || u.cluster === input.cluster;
  const budget = input.budgetIdr ?? null;
  const minPrice = Math.min(...all.filter(inCluster).map((u) => priceOf(u, scheme)));
  const maxPrice = Math.max(...all.map((u) => priceOf(u, scheme)));

  // Budget di bawah harga mulai: unit termurah + gambaran DP KPR (tanpa menyimpulkan kelayakan).
  if (budget !== null && budget < minPrice) {
    const pool = all.filter(inCluster).sort((a, b) => priceOf(a, scheme) - priceOf(b, scheme));
    const primary = pool[0];
    // Alternatif di atas budget tidak membantu; cukup unit terdekat + gambaran DP KPR.
    return {
      primary: toRec(primary, pool, scheme),
      alternative: null,
      scheme,
      situation: 'DI_BAWAH_HARGA_MULAI',
      kprDpIdr: Math.round(primary.priceKprIdr * 0.3),
    };
  }

  let pool = all.filter((u) => inCluster(u) && fitsNeed(u) && (budget === null || priceOf(u, scheme) <= budget));
  if (pool.length === 0) pool = all.filter((u) => fitsNeed(u) && (budget === null || priceOf(u, scheme) <= budget));
  if (pool.length === 0) pool = all.filter(inCluster);

  const situation: Recommendation['situation'] = budget === null ? 'TANPA_BUDGET' : budget >= maxPrice ? 'BUDGET_LEGA' : 'SESUAI_BUDGET';
  // "Terbaik" menurut persona Playbook: P1/P6 = nilai terbaik per m² (keluarga muda / untuk anak),
  // P5 = Nagoya (clubhouse satu kawasan, kamar lantai 1), lainnya = ruang terbesar dalam budget.
  const byValue = (a: Unit, b: Unit) => priceOf(a, scheme) / a.lb - priceOf(b, scheme) / b.lb || priceOf(a, scheme) - priceOf(b, scheme);
  const bySpace = (a: Unit, b: Unit) => space(b) - space(a) || priceOf(b, scheme) - priceOf(a, scheme);
  const persona = String(input.persona || '').toUpperCase();
  let ranked = [...pool].sort(situation === 'TANPA_BUDGET' || persona === 'P1' || persona === 'P6' ? byValue : bySpace);
  if (persona === 'P5' && !input.cluster) ranked = [...ranked.filter((u) => u.cluster === 'Nagoya'), ...ranked.filter((u) => u.cluster !== 'Nagoya')];
  const primary = ranked[0];
  // Alternatif: kelebihan berbeda (cluster lain bila ada), bukan unit kembar.
  const alt =
    ranked.find((u) => u.cluster !== primary.cluster && (u.lt !== primary.lt || u.lb !== primary.lb)) ||
    ranked.find((u) => u !== primary && (u.lt !== primary.lt || u.lb !== primary.lb || priceOf(u, scheme) !== priceOf(primary, scheme))) ||
    null;
  // Opsi 2 unit: utama + unit termurah lain bila masuk budget; jika tidak, dua unit termurah.
  let twoUnits: Recommendation['twoUnits'];
  if (budget !== null) {
    const cheapest = [...all].sort((a, b) => priceOf(a, scheme) - priceOf(b, scheme));
    const partner = cheapest.find((u) => u !== primary);
    if (partner && priceOf(primary, scheme) + priceOf(partner, scheme) <= budget)
      twoUnits = { codes: [`${primary.cluster} ${codeOf(primary)}`, `${partner.cluster} ${codeOf(partner)}`], total: priceOf(primary, scheme) + priceOf(partner, scheme) };
    else if (cheapest.length > 1 && priceOf(cheapest[0], scheme) + priceOf(cheapest[1], scheme) <= budget)
      twoUnits = { codes: cheapest.slice(0, 2).map((u) => `${u.cluster} ${codeOf(u)}`), total: priceOf(cheapest[0], scheme) + priceOf(cheapest[1], scheme) };
  }
  return { primary: toRec(primary, ranked, scheme), alternative: alt ? toRec(alt, ranked, scheme) : null, scheme, situation, twoUnits };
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
