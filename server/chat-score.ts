// Skor Chat / Kesiapan Beli (0-100) untuk lead WA: dihitung kode dari isi percakapan, bisa dijelaskan.
// Berbeda dari Skor Lead (kelengkapan data form untuk KPI). Keputusan user 2026-12-02: keduanya tampil berdampingan.
import { PLAYBOOK_UNIT_CATALOG } from '../src/lib/kb/playbook-v1-2-knowledge';
import { parseBudgetIdr, schemeFromText, priceOf, rupiahShort } from './unit-recommender';

export interface ScoreTurn {
  from: 'customer' | 'sales';
  text: string;
  at: string;
}

export type ChatBand = 'DINGIN' | 'HANGAT' | 'PANAS' | 'SIAP_CLOSING';
export const CHAT_BAND_LABEL: Record<ChatBand, string> = { DINGIN: 'Dingin', HANGAT: 'Hangat', PANAS: 'Panas', SIAP_CLOSING: 'Siap closing' };

export interface ChatScore {
  score: number;
  band: ChatBand;
  bant: { b: number; a: number; n: number; t: number; total: number; grade: 'A' | 'B' | 'C' | 'D' };
  parts: { bant: number; sinyal: number; keterlibatan: number; tahap: number; pengurang: number };
  /** Rincian singkat untuk UI, mis. "Budget 3/3 (4 M cash)". */
  reasons: string[];
}

/** Sinyal beli dari ucapan customer (seluruh riwayat), bobot dijumlah lalu dibatasi 25. */
const SIGNALS: Array<{ key: string; re: RegExp; w: number }> = [
  { key: 'minta booking/transfer', re: /booking|tanda jadi|bukti (transfer|tf)|amankan unit|siap (beli|ambil)/i, w: 12 },
  { key: 'minta survei', re: /surve[iy]|lihat (lokasi|unit|langsung|rumah)|mampir|kunjung/i, w: 8 },
  { key: 'minta rekomendasi', re: /rekomendasi|saran(in)?|yang cocok|mending (yang )?mana|enaknya (yang )?mana|bagusnya (yang )?mana/i, w: 7 },
  { key: 'tanya DP/KPR/cicilan', re: /\bdp\b|uang muka|\bkpr\b|cicil/i, w: 6 },
  { key: 'minta pricelist', re: /price ?list|pricelist|daftar harga|harga(nya)?/i, w: 5 },
  { key: 'tanya ketersediaan', re: /masih (ada|tersedia)|\bready\b|sisa unit|unit (yang )?(kosong|tersedia)/i, w: 5 },
  { key: 'libatkan keluarga', re: /istri|suami|pasangan|orang ?tua|keluarga/i, w: 5 },
  { key: 'nego harga', re: /diskon|potongan|\bnego\b|bisa kurang/i, w: 4 },
];

const MIN_CASH = Math.min(...PLAYBOOK_UNIT_CATALOG.map((u) => u.priceCashIdr));
const STAGE_POINTS: Record<string, number> = { APPOINTMENT: 2, VISITED: 3, HOT_NEGOTIATION: 4, BOOKING: 5, DP_KPR_PROCESS: 5, PPJB_AKAD: 5 };

const gradeOf = (total: number): 'A' | 'B' | 'C' | 'D' => (total >= 10 ? 'A' : total >= 7 ? 'B' : total >= 4 ? 'C' : 'D');
export const bandOf = (score: number): ChatBand => (score >= 75 ? 'SIAP_CLOSING' : score >= 50 ? 'PANAS' : score >= 25 ? 'HANGAT' : 'DINGIN');

export function computeChatScore(p: {
  turns: ScoreTurn[];
  stage: string;
  /** Maksud pesan terakhir customer (dari pembaca), dipakai untuk penolakan/opt-out. */
  intent?: string;
  /** Info yang disebut customer menurut pembaca (opsional, melengkapi pola teks). */
  known?: Partial<Record<'kebutuhan' | 'budget' | 'skema' | 'waktu' | 'domisili' | 'pengambil_keputusan', string>>;
  now?: Date;
}): ChatScore {
  const now = p.now || new Date();
  const customer = p.turns.filter((t) => t.from === 'customer');
  const text = customer.map((t) => t.text).join(' \n ');
  const known = p.known || {};
  const reasons: string[] = [];

  // ---- BANT dari percakapan
  const budget = parseBudgetIdr(`${text} ${known.budget || ''}`);
  const scheme = schemeFromText(`${text} ${known.skema || ''}`);
  let b = 0;
  if (budget !== null) b = budget >= MIN_CASH ? 3 : 1;
  else if (scheme === 'CASH') b = 2;
  else if (scheme) b = 1;
  if (b) reasons.push(`Budget ${b}/3${budget ? ` (${rupiahShort(budget)}${scheme ? ` ${scheme === 'CASH' ? 'cash' : scheme}` : ''})` : scheme ? ` (${scheme === 'CASH' ? 'cash' : scheme})` : ''}`);

  let a = 0;
  if (/istri|suami|pasangan|orang ?tua|keluarga/i.test(text) && /(ajak|bareng|bersama|diskusi|sama (istri|suami))/i.test(text)) a = 3;
  else if (known.pengambil_keputusan) a = 2;
  else if (/\bsaya\b|\baku\b/i.test(text) && (budget !== null || scheme || /beli|ambil|rekomendasi/i.test(text))) a = 1;
  if (a) reasons.push(`Authority ${a}/3`);

  let n = 0;
  if (/\b[AB]\s*[.\-]\s*0?\d{1,2}\b|\b(unit|blok)\s*[AB]\s*\d/i.test(text)) n = 3;
  else if (/nagoya|osaka|tokyo|\d\s*(kamar|kt\b)|rekomendasi/i.test(text) || known.kebutuhan) n = 2;
  else if (customer.length) n = 1;
  if (n) reasons.push(`Need ${n}/3`);

  const waktu = `${known.waktu || ''} ${text}`;
  let t = 0;
  if (/bulan ini|minggu ini|segera|secepatnya|akhir tahun|desember/i.test(waktu)) t = 3;
  else if (/bulan depan|januari|februari|maret|awal tahun|3 bulan/i.test(waktu)) t = 2;
  else if (known.waktu) t = 1;
  if (t) reasons.push(`Timeline ${t}/3`);
  const total = b + a + n + t;
  const bantPts = total * 5;

  // ---- sinyal beli
  const hit = SIGNALS.filter((s) => s.re.test(text));
  const sinyal = Math.min(25, hit.reduce((s, x) => s + x.w, 0));
  if (hit.length) reasons.push(`sinyal: ${hit.map((x) => x.key).join(', ')}`);

  // ---- keterlibatan
  let keterlibatan = 0;
  if (customer.length >= 2) keterlibatan += 3;
  if (customer.length >= 4) keterlibatan += 2;
  if (/\?|\b(berapa|bagaimana|gimana|apa|kapan|bisa)\b/i.test(text)) keterlibatan += 2;
  const lastCustomer = customer[customer.length - 1];
  const sinceLast = lastCustomer ? now.getTime() - new Date(lastCustomer.at).getTime() : Infinity;
  if (sinceLast <= 24 * 3_600_000) keterlibatan += 3;
  keterlibatan = Math.min(10, keterlibatan);

  const tahap = STAGE_POINTS[p.stage?.toUpperCase()] || 0;

  // ---- pengurang
  let pengurang = 0;
  const days = sinceLast / 86_400_000;
  if (days > 30) pengurang += 20;
  else if (days > 14) pengurang += 10;
  let score = Math.max(0, Math.min(100, bantPts + sinyal + keterlibatan + tahap - pengurang));
  if (p.intent === 'TOLAK' || p.intent === 'OPT_OUT') {
    score = Math.min(score, 10);
    reasons.push('customer menolak/berhenti');
  }
  return {
    score,
    band: bandOf(score),
    bant: { b, a, n, t, total, grade: gradeOf(total) },
    parts: { bant: bantPts, sinyal, keterlibatan, tahap, pengurang },
    reasons,
  };
}

/** Harga skema untuk unit (dipakai penulis nilai/selisih). */
export { priceOf };
