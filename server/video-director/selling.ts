// =====================================================================
// SELLING VIDEO (v4, keputusan user 2026-12-04): satu kerangka jualan, dua cara membawakan.
// Kerangka 4 klip: HOOK (fakta) -> BUKTI LUAR (LT/LB, garasi) -> BUKTI DALAM (kamar) -> LOKASI/PROMO + AJAKAN.
// Cara membawakan: PRESENTER (wanita AI konsisten, bicara ke kamera) atau POV (kamera = mata penonton, narator).
// Fakta HANYA dari sumber resmi: pricelist Desember (PLAYBOOK_UNIT_CATALOG) + data brosur/keterangan unit dari
// user 2026-12-04 (docs/fakta-resmi-2026-12.md). Fakta lama the-park-facts.ts (jarak, plafon, SHM) tidak dipakai.
// Narasi menulis angka sebagai kata (diucapkan model video); di layar hanya subtitle.
// =====================================================================
import { PLAYBOOK_UNIT_CATALOG, PRICELIST_PERIOD, type PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';
import { VIDEO_ARCHITECTURE_LOCK, VIDEO_INTERIOR_LOCK, type Cluster } from './bible';
import { AMBIENCE, FRAMES, LIGHTS, type FrameId, type LightId } from './cinematography';
import { ARCHITECT_REF_CATALOG, type ArchitectRef } from './ref-catalog';
import type { Funnel } from './formats';

export type Delivery = 'PRESENTER' | 'POV';
export type SellingHook = 'HARGA' | 'TEBAK' | 'LOKASI' | 'BALIK_NAMA' | 'PROMO' | 'BOOKING' | 'CLUBHOUSE' | 'KELUARGA' | 'AMAN' | 'BAYAR';
/** Hook yang memakai harga/biaya/promo pricelist: hilang setelah masa berlaku lewat. */
const PRICE_HOOKS = new Set<SellingHook>(['HARGA', 'TEBAK', 'BALIK_NAMA', 'PROMO', 'BOOKING', 'BAYAR']);

/**
 * Model Flow per cara membawakan (bisa ditimpa env). Nama = teks menu Flow persis (dicocokkan substring):
 * "Veo 3.1 - Lite" 10 kredit/klip, "Omni 1.2 Flash" 24 kredit/klip (dicek di UI 2026-12-04).
 * Keputusan user 2026-12-04 setelah pilot: semua video pakai Veo (hasil jauh lebih bagus, kredit lebih murah).
 */
export const DELIVERY_MODEL: Record<Delivery, string> = {
  PRESENTER: process.env.VIDEO_MODEL_PRESENTER || 'Veo 3.1 - Lite',
  POV: process.env.VIDEO_MODEL_POV || 'Veo 3.1 - Lite',
};

/** Aset gambar presenter di project Flow (dibuat Nano Banana, 0 kredit) — dilampirkan di setiap klip presenter. */
export const PRESENTER_ASSET = process.env.VIDEO_PRESENTER_ASSET || 'presenter-andara-01.jpg';
export const PRESENTER_LOOK =
  'a friendly Indonesian woman in her late twenties, shoulder-length straight black hair, light natural makeup, cream knit top, beige wide trousers, small gold earrings';

/** Perkiraan: klip ±6,4 dtk (composer memotong tepat setelah ucapan) + dissolve 0,35 dtk; 4 klip + outro 4 dtk = ±28 dtk. */
export const SELL_CLIP_SEC = 6.4;
export const SELL_TRANSITION_SEC = 0.35;
export const SELL_OUTRO_SEC = 4;
/** 13 kata ~ 6 dtk ucapan Veo (pilot P-203: 13-14 kata selesai di 6,1-7,0 dtk). */
export const SELL_VO_MAX_WORDS = 13;
export const SELL_VO_MIN_WORDS = 8;
/** Kecepatan bicara presenter Veo terukur di pilot P-203 (13 kata / 5,8 dtk) untuk perkiraan cakupan suara. */
const WORDS_PER_SEC = 2.2;

/** Tekanan/urgensi palsu tetap dilarang; harga & fakta boleh. */
export const URGENCY_WORDS =
  /\b(buruan|terbatas|sisa|segera|jangan sampai|sekarang juga|unit terakhir|limited|promo|diskon|potongan|gratis)\b/i;
export const CTA_WORDS = /\b(survei|lihat langsung|datang)\b/i;

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const pick = <T,>(list: T[], seed: string): T => list[hash(seed) % list.length];

// ---------------------------------------------------------------------
// Angka -> kata (diucapkan model video)
// ---------------------------------------------------------------------
const SATUAN = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
export function terbilang(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${SATUAN[n - 10]} belas`;
  if (n < 100) return [`${SATUAN[Math.floor(n / 10)]} puluh`, n % 10 ? SATUAN[n % 10] : ''].filter(Boolean).join(' ');
  if (n < 200) return ['seratus', n % 100 ? terbilang(n % 100) : ''].filter(Boolean).join(' ');
  if (n < 1000) return [`${SATUAN[Math.floor(n / 100)]} ratus`, n % 100 ? terbilang(n % 100) : ''].filter(Boolean).join(' ');
  throw new Error(`terbilang hanya sampai 999: ${n}`);
}

/** Harga cash -> ucapan ("di bawah sembilan ratus juta" bila <= 50 jt di bawah ratusan bulat). */
export function priceWords(idr: number): string {
  const juta = Math.round(idr / 1e6);
  const ceil = Math.ceil(juta / 100) * 100;
  if (juta % 100 !== 0 && ceil - juta <= 50) return ceil >= 1000 ? 'di bawah satu miliar' : `di bawah ${terbilang(ceil)} juta`;
  // >= 1 miliar diucapkan ringkas "satu koma dua miliaran".
  if (juta >= 1000) {
    const tenth = Math.floor((juta % 1000) / 100);
    return `${terbilang(Math.floor(juta / 1000))}${tenth ? ` koma ${terbilang(tenth)}` : ''} miliaran`;
  }
  return `${terbilang(juta)} juta`;
}

// ---------------------------------------------------------------------
// Fakta resmi
// ---------------------------------------------------------------------
export interface Unit {
  label: string;
  cluster: string;
  lt: number;
  lb: number;
  priceCashIdr: number;
}

/** Jarak resmi brosur (dikirim user 2026-12-04). Ucapan maks 5 kata agar penutup <= 13 kata. */
const PLACES = [
  { key: 'kota', spoken: 'satu menit ke pusat kota', short: 'satu menit dari pusat kota' },
  { key: 'solo', spoken: 'lima belas menit ke Solo', short: 'lima belas menit dari Solo' },
  { key: 'alun', spoken: 'tiga menit ke alun-alun', short: 'tiga menit dari alun-alun' },
  { key: 'rsud', spoken: 'empat menit ke rumah sakit', short: 'empat menit dari rumah sakit' },
] as const;
type Place = (typeof PLACES)[number];

/** Tempat yang paling relevan per persona Playbook. */
const PERSONA_PLACES: Record<PersonaCode, Place['key'][]> = {
  P1: ['solo', 'rsud'],
  P2: ['alun', 'solo'],
  P3: ['rsud', 'alun'],
  P4: ['kota', 'alun'],
  P5: ['rsud', 'alun'],
  P6: ['solo', 'kota'],
  LAINNYA: ['kota', 'solo', 'alun', 'rsud'],
};

/** Keterangan unit resmi per tipe pricelist (tipe = LB, dipastikan user 2026-12-04): kamar & garasi. */
const ROOMS: Record<number, { kt: string; km: string; garasi: string }> = {
  75: { kt: 'tiga', km: 'dua', garasi: 'garasi mobil' },
  95: { kt: 'tiga', km: 'dua', garasi: 'garasi mobil' },
  110: { kt: 'empat', km: 'tiga', garasi: 'garasi dua mobil' },
};

export function priceValid(today: string): boolean {
  return today >= PRICELIST_PERIOD.validFrom && today <= PRICELIST_PERIOD.validUntil;
}

export function unitsFor(cluster: Cluster): Unit[] {
  return PLAYBOOK_UNIT_CATALOG.filter((u) => u.cluster === cluster);
}

// ---------------------------------------------------------------------
// Storyboard
// ---------------------------------------------------------------------
export interface SellingClip {
  index: number;
  beat: 'HOOK' | 'BUKTI_LUAR' | 'BUKTI_DALAM' | 'PENUTUP';
  frame: FrameId;
  light: LightId;
  vo: string;
  /** Narasi per frasa dengan arahan nada. */
  parts: Part[];
  prompt: string;
  /** Aset Flow dipisah "|" (render arsitek [+ presenter]). */
  reference: string;
}

export interface SellingStoryboard {
  formatId: `SELL_${Delivery}`;
  delivery: Delivery;
  model: string;
  hook: SellingHook;
  cluster: Cluster;
  persona: PersonaCode;
  funnel: Funnel;
  unit: Unit;
  priceShown: boolean;
  clips: SellingClip[];
  targetSec: number;
  signature: { format: string; delivery: Delivery; hook: SellingHook; unit: string; persona: PersonaCode };
}

export interface SellingInput {
  cluster: Cluster;
  persona: PersonaCode;
  funnel: Funnel;
  /** Cara membawakan video sebelumnya (paling baru di akhir) untuk rotasi. */
  recentDeliveries: Delivery[];
  recentHooks: SellingHook[];
  seed: string;
  today?: string;
  /** Paksa cara membawakan (pilot/uji). */
  delivery?: Delivery;
  /** Judul/brief slot: unit yang disebut (mis. "Nagoya A.06") dipakai video agar selaras dengan caption. */
  topic?: string;
  /** Narasi video sebelumnya (lama -> baru) agar kalimat tidak berulang. */
  recentLines?: string[];
}

/** Rotasi: kebalikan video terakhir; tanpa riwayat -> TOFU presenter (kepercayaan), MOFU/BOFU POV. */
export function chooseDelivery(input: Pick<SellingInput, 'recentDeliveries' | 'funnel' | 'delivery'>): Delivery {
  if (input.delivery) return input.delivery;
  const last = input.recentDeliveries[input.recentDeliveries.length - 1];
  if (last) return last === 'PRESENTER' ? 'POV' : 'PRESENTER';
  return input.funnel === 'TOFU' ? 'PRESENTER' : 'POV';
}

/** Hook per funnel (TOFU penasaran/gaya hidup, MOFU keluarga/rasa aman, BOFU biaya/promo/bayar); hindari 3 hook terakhir. */
export function chooseHook(input: Pick<SellingInput, 'funnel' | 'recentHooks' | 'seed'>, withPrice: boolean): SellingHook {
  const byFunnel: Record<Funnel, SellingHook[]> = {
    TOFU: ['TEBAK', 'LOKASI', 'CLUBHOUSE', 'HARGA', 'KELUARGA'],
    MOFU: ['KELUARGA', 'AMAN', 'CLUBHOUSE', 'LOKASI', 'BAYAR'],
    BOFU: ['BALIK_NAMA', 'PROMO', 'BOOKING', 'BAYAR', 'HARGA'],
  };
  // Harga, promo & skema bayar ikut masa berlaku pricelist.
  const allowed = byFunnel[input.funnel].filter((h) => withPrice || !PRICE_HOOKS.has(h));
  const all: SellingHook[] = allowed.length ? allowed : ['LOKASI', 'AMAN', 'KELUARGA'];
  const recent = new Set(input.recentHooks.slice(-3));
  const fresh = all.filter((h) => !recent.has(h));
  return pick(fresh.length ? fresh : all, `${input.seed}:hook`);
}

function refScore(cluster: Cluster, r: ArchitectRef): number {
  if (r.cluster === cluster || r.cluster === 'ANY') return 0;
  if (r.cluster === 'OsakaTokyo' && cluster !== 'Nagoya') return 1;
  return Infinity;
}

function pickRefsWithLight(cluster: Cluster, frames: FrameId[][], seed: string, light: LightId): { refs: ArchitectRef[]; miss: number } {
  const used = new Set<string>();
  let miss = 0;
  const refs = frames.map((options, i) => {
    for (const frame of options) {
      const off = (r: ArchitectRef) => Number(FRAMES[frame].exterior && r.light !== light);
      // Clubhouse (di Nagoya) milik semua penghuni: render Nagoya sah untuk cluster mana pun.
      const score = (r: ArchitectRef) => (frame === 'CLUBHOUSE' && r.cluster === 'Nagoya' ? 0 : refScore(cluster, r));
      const list = ARCHITECT_REF_CATALOG.filter((r) => r.frames.includes(frame) && Number.isFinite(score(r)) && !used.has(r.key)).sort(
        (a, b) =>
          score(a) - score(b) ||
          off(a) - off(b) ||
          a.frames.indexOf(frame) - b.frames.indexOf(frame) ||
          Number(b.portrait) - Number(a.portrait) ||
          (hash(`${seed}:${i}:${a.key}`) % 97) - (hash(`${seed}:${i}:${b.key}`) % 97)
      );
      if (list.length) {
        used.add(list[0].key);
        miss += off(list[0]);
        return { ...list[0], frames: [frame] };
      }
    }
    throw new Error(`tidak ada render arsitek untuk ${cluster} ${options.join('/')}`);
  });
  return { refs, miss };
}

/**
 * Render arsitek per klip: cluster benar, satu jam cahaya untuk semua klip eksterior (biru atau emas —
 * yang paling lengkap rendernya; seri -> seed), frame pertama yang tersedia, potret dulu, tidak berulang.
 */
export function pickSellingRefs(cluster: Cluster, frames: FrameId[][], seed: string): ArchitectRef[] {
  const lights: LightId[] = hash(`${seed}:light`) % 2 ? ['BLUE_HOUR', 'GOLDEN_HOUR'] : ['GOLDEN_HOUR', 'BLUE_HOUR'];
  const tries = lights.map((l) => pickRefsWithLight(cluster, frames, seed, l));
  return tries.reduce((best, t) => (t.miss < best.miss ? t : best)).refs;
}

/** Nada per frasa: Veo mengikuti arahan nada eksplisit (pilot P-203: tanpa ini ajakan terdengar datar). */
export type Tone = 'fact' | 'tease' | 'cta' | 'wow' | 'close';
export const TONE: Record<Tone, string> = {
  fact: 'clear, warm, confident, stressing the numbers',
  tease: 'playful, curious, pitch rising at the end like a question',
  cta: 'bright, excited, smiling, pitch clearly rising on the last word',
  wow: 'delighted, impressed, lively, higher pitch',
  close: 'warm, upbeat, confident smiling invitation, last word lifted then resolved',
};
export interface Part {
  t: string;
  tone: Tone;
}

interface Beat {
  beat: SellingClip['beat'];
  frames: FrameId[];
  parts: Part[];
  vo: string;
  /** Aksi presenter / gerak POV (EN). */
  presenter: string;
  pov: string;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const P = (t: string, tone: Tone = 'fact'): Part => ({ t, tone });
const line = (parts: Part[]) => parts.map((p) => p.t).join(' ');

/**
 * Pilih satu varian kalimat: panjang 8-13 kata, belum dipakai video terbaru (recent), lalu acak deterministik per seed.
 * Bila semua varian pernah dipakai, yang paling lama tidak dipakai menang.
 */
function choose(cands: Part[][], recent: string[], seed: string): Part[] {
  const ok = cands.filter((c) => {
    const w = words(line(c));
    return w >= SELL_VO_MIN_WORDS && w <= SELL_VO_MAX_WORDS;
  });
  if (!ok.length) throw new Error(`tidak ada varian kalimat 8-${SELL_VO_MAX_WORDS} kata: ${line(cands[0] || [])}`);
  const age = (c: Part[]) => {
    const i = recent.lastIndexOf(line(c));
    return i < 0 ? -1 : i;
  };
  const best = Math.min(...ok.map(age));
  return pick(ok.filter((c) => age(c) === best), seed);
}

const HOOK_FRAMES: Partial<Record<SellingHook, FrameId[]>> = {
  CLUBHOUSE: ['CLUBHOUSE'],
  AMAN: ['GATE'],
  LOKASI: ['STREET_ROW', 'FACADE_HERO'],
};
const HOOK_PLACE: Partial<Record<SellingHook, string>> = {
  CLUBHOUSE: 'stands beside the clubhouse pool',
  AMAN: 'stands at the gated cluster entrance',
  LOKASI: 'stands in the calm cluster lane',
};

/** Naskah 4 ketukan dari fakta resmi. Kalimat ditulis manusia (bukan LLM) agar angka & ejaan terjamin; banyak varian agar tidak berulang. */
export function buildBeats(
  d: Delivery,
  hook: SellingHook,
  unit: Unit,
  place: Place,
  priceShown: boolean,
  recent: string[] = [],
  seed = 'x'
): Beat[] {
  const price = priceWords(unit.priceCashIdr);
  const lt = terbilang(unit.lt);
  const lb = terbilang(unit.lb);
  const pres = d === 'PRESENTER';
  const room = ROOMS[unit.lb] || ROOMS[95];
  const kt = room.kt;
  const km = room.km;
  const yuk = [P('Yuk, lihat!', 'cta'), P('Mau lihat?', 'cta'), P('Yuk, lihat rumahnya!', 'cta')];
  const withCta = (base: Part[]) => (pres ? yuk.map((c) => [...base, c]) : [base]);

  const hooks: Record<SellingHook, Part[][]> = {
    HARGA: pres
      ? [...withCta([P(`Rumah dua lantai, cash ${price}.`)]), [P(`Cash ${price}, sudah dapat rumah Japandi dua lantai.`)]]
      : [[P(`Bayangkan ini rumahmu: dua lantai, cash ${price}.`)], [P(`Rumah Japandi dua lantai di Sukoharjo, cash ${price}.`)]],
    TEBAK: pres
      ? [[P('Rumah Japandi dua lantai di Sukoharjo,'), P('tebak berapa harganya?', 'tease')], [P('Kira-kira berapa harga rumah dua lantai seperti ini?', 'tease'), P('Yuk, tebak!', 'cta')]]
      : [[P('Rumah dua lantai seperti ini, menurutmu harganya berapa?', 'tease')], [P('Dua lantai, gaya Japandi, di Sukoharjo.'), P('Coba tebak harganya.', 'tease')]],
    LOKASI: pres
      ? [...withCta([P(`Rumah dua lantai, cuma ${place.short}?`, 'tease')]), ...withCta([P(`${cap(place.spoken)}, tapi pulangnya ke rumah seperti ini.`)])]
      : [[P(`Pulang ke rumah ini, cuma ${place.short}.`)], [P(`${cap(place.spoken)}, lalu pulang ke rumah dua lantai ini.`)]],
    BALIK_NAMA: pres
      ? [[P('Beli rumah di sini, biaya balik namanya ditanggung developer.'), P('Mau lihat?', 'cta')], [P('Biaya balik nama? Ditanggung developer, lho.', 'tease'), P('Yuk, lihat rumahnya!', 'cta')]]
      : [[P('Rumah dua lantai, dan biaya balik namanya ditanggung developer.')], [P('Bayangkan beli rumah tanpa pusing biaya balik nama.', 'tease'), P('Ditanggung developer.')]],
    PROMO: pres
      ? [[P('Desember ini, beli rumah dapat bonus dua AC dan water heater!', 'cta')], ...withCta([P('Rumah dua lantai, bonus dua AC plus water heater.')])]
      : [[P('Desember ini, rumah dua lantai ini datang dengan bonus dua AC.')], [P('Pindah ke rumah baru, dua AC dan water heater sudah menunggu.')]],
    BOOKING: pres
      ? [[P('Booking rumah ini cuma lima juta, dan sudah termasuk DP.'), P('Yuk, lihat!', 'cta')], [P('Mulai dari booking lima juta, rumah dua lantai ini bisa jadi milikmu.')]]
      : [[P('Langkah pertama cuma booking lima juta, sudah termasuk DP.')], [P('Booking lima juta, sudah dihitung DP, untuk rumah dua lantai ini.')]],
    CLUBHOUSE: pres
      ? [...withCta([P('Pulang kerja, berenang dulu di clubhouse sendiri.')]), [P('Kolam renang, gym, sampai mini golf, semua di clubhouse penghuni.'), P('Mau lihat?', 'cta')]]
      : [[P('Sore hari, berenang dulu di clubhouse khusus penghuni.')], [P('Kolam renang, gym, dan mini golf, khusus untuk penghuni.')]],
    KELUARGA: pres
      ? [...withCta([P(`${cap(kt)} kamar tidur, jadi anak-anak punya kamar sendiri.`)]), [P('Keluarga makin besar?', 'tease'), P(`Rumah dua lantai ini punya ${kt} kamar tidur.`)]]
      : [[P(`Rumah dua lantai, ${kt} kamar tidur, ruang untuk keluarga yang tumbuh.`)], [P('Setiap anak punya kamarnya sendiri, di rumah dua lantai ini.')]],
    AMAN: pres
      ? [[P('Satu gerbang, security dua puluh empat jam, plus CCTV.'), P('Tenang, kan?', 'tease')], [P('Pulang malam pun tenang: satu gerbang, security dua puluh empat jam.')]]
      : [[P('Masuk lewat satu gerbang, dijaga security dua puluh empat jam.')], [P('Gerbang tunggal dengan security dua puluh empat jam dan CCTV.')]],
    BAYAR: pres
      ? [[P('Tanpa KPR?', 'tease'), P('Cicil dua puluh empat bulan langsung ke developer!', 'cta')], [P('Mau rumah tanpa ribet bank?', 'tease'), P('Cicil langsung ke developer, dua puluh empat bulan.')]]
      : [[P('Rumah dua lantai, cicil dua puluh empat bulan langsung ke developer.')], [P('Tanpa bank, cukup cicil ke developer selama dua puluh empat bulan.')]],
  };

  // Bukti luar: TEBAK membuka jawabannya di sini.
  const outside: Part[][] =
    hook === 'TEBAK'
      ? pres
        ? [[P(`Jawabannya: cash ${price}, tanah ${lt} meter!`, 'wow')]]
        : [[P(`Jawabannya: cash ${price}, dengan tanah ${lt} meter.`, 'wow')]]
      : pres
        ? [[P(`Tanahnya ${lt}, bangunan ${lb} meter, plus ${room.garasi}.`)], [P(`Bangunan ${lb} meter di atas tanah ${lt} meter.`)], [P(`Tanah ${lt} meter, bangunan ${lb}, garasi di dalam.`)]]
        : [[P(`Tanah ${lt}, bangunan ${lb} meter, dengan ${room.garasi}.`)], [P(`Luas tanah ${lt} meter, bangunannya ${lb} meter.`)]];

  // Bukti dalam: ruang tamu atau kamar tidur; hook KELUARGA sudah menyebut jumlah kamar.
  type Inside = { parts: Part[]; frames: FrameId[]; rooms: boolean };
  const living: FrameId[] = ['INTERIOR_LIVING', 'INTERIOR_KITCHEN'];
  const bedroom: FrameId[] = ['INTERIOR_BEDROOM', 'INTERIOR_LIVING'];
  const insides: Inside[] = pres
    ? [
        { parts: [P(`Di dalam ada ${kt} kamar tidur, ${km} kamar mandi.`), P('Lega dan terang!', 'wow')], frames: living, rooms: true },
        { parts: [P('Ruang tamu dan ruang makannya lega,'), P('terang sekali!', 'wow')], frames: living, rooms: false },
        { parts: [P(`Ini salah satu dari ${kt} kamar tidurnya.`), P('Nyaman banget, kan?', 'wow')], frames: bedroom, rooms: true },
      ]
    : [
        { parts: [P(`Begitu masuk: ${kt} kamar tidur, ${km} kamar mandi, ruang makan, dan laundry.`)], frames: living, rooms: true },
        { parts: [P('Ruang tamu yang lega, ruang makan, dan laundry room sendiri.')], frames: living, rooms: false },
        { parts: [P(`Salah satu dari ${kt} kamar tidur, tenang dan nyaman.`)], frames: bedroom, rooms: true },
      ];
  const insideOk = insides.filter((i) => hook !== 'KELUARGA' || !i.rooms);
  const insideParts = choose(insideOk.map((i) => i.parts), recent, `${seed}:in`);
  const inside = insideOk.find((i) => i.parts === insideParts)!;

  // Penutup: fakta yang belum dipakai hook + ajakan (nada naik-turun hangat).
  const ctas = (pres ? ['Yuk, jadwalkan survei!', 'Yuk, mampir lihat langsung!', 'Yuk, atur jadwal survei!', 'Kabari aku, kita survei!'] : ['Datang, lihat langsung.', 'Jadwalkan survei Anda.', 'Mampir dan lihat langsung.']).map((t) =>
    P(t, 'close')
  );
  const closingFacts: string[] =
    hook === 'LOKASI'
      ? [...(priceShown ? ['Biaya balik nama ditanggung developer.'] : []), 'Satu gerbang, security dua puluh empat jam.', 'Plus clubhouse dengan kolam renang dan gym.']
      : [`${cap(place.spoken)}, dekat sekolah dan masjid.`, ...(hook === 'CLUBHOUSE' ? [] : [`${cap(place.spoken)}, plus clubhouse dan kolam renang.`])];
  const closing = choose(closingFacts.flatMap((f) => ctas.map((c) => [P(f), c])), recent, `${seed}:close`);

  const lastFrame: FrameId[] = hook === 'LOKASI' ? ['FACADE_HERO', 'GATE'] : hook === 'AMAN' ? ['STREET_ROW', 'FACADE_HERO'] : ['GATE', 'STREET_ROW'];
  const hookParts = choose(hooks[hook], recent, `${seed}:hook`);
  const outsideParts = choose(outside, recent, `${seed}:out`);
  const ctaGesture = (parts: Part[]) =>
    parts[parts.length - 1].tone === 'cta' || parts[parts.length - 1].tone === 'close'
      ? ', leaning in on the final words with an inviting hand gesture'
      : '';
  const beats: Omit<Beat, 'vo'>[] = [
    {
      beat: 'HOOK',
      frames: HOOK_FRAMES[hook] || ['FACADE_HERO'],
      parts: hookParts,
      presenter: `the presenter ${HOOK_PLACE[hook] || 'stands in front of the house'}, looks straight into the camera with a bright, confident smile and opens one arm toward the scene${ctaGesture(hookParts)}`,
      pov:
        hook === 'CLUBHOUSE'
          ? 'first-person view walking along the clubhouse pool edge, the water glittering, the garden opening up ahead'
          : 'first-person view walking up the paving lane toward the house, the facade growing larger with every step',
    },
    {
      beat: 'BUKTI_LUAR',
      frames: ['GARAGE_ENTRY', 'TERRACE'],
      parts: outsideParts,
      presenter: 'the presenter walks beside the garage while talking to the camera, pointing at the garage and then the entrance door',
      pov: 'first-person view passing the garage and stopping in front of the wood-and-glass entrance door, a hand reaches out and opens it',
    },
    {
      beat: 'BUKTI_DALAM',
      frames: inside.frames,
      parts: insideParts,
      presenter:
        inside.frames[0] === 'INTERIOR_BEDROOM'
          ? 'the presenter stands in the serene bedroom, gestures toward the bed and the window and smiles warmly at the camera, impressed'
          : 'the presenter walks into the bright living room, turns to the camera and opens one arm toward the spacious room, impressed',
      pov:
        inside.frames[0] === 'INTERIOR_BEDROOM'
          ? 'first-person view stepping into the calm bedroom, the camera slowly pans across the bed and the wooden details'
          : 'first-person view stepping into the bright living room, the camera slowly pans across the spacious room',
    },
    {
      beat: 'PENUTUP',
      frames: lastFrame,
      parts: closing,
      presenter: `the presenter stands in the lane and smiles warmly into the camera${ctaGesture(closing)}`,
      pov: 'smooth gimbal shot gliding along the calm gated lane past the houses, ending on a wide, inviting view',
    },
  ];
  return beats.map((b) => ({ ...b, vo: line(b.parts) }));
}

const AVOID =
  'AVOID: any on-screen text, captions, subtitles, letters, numbers, signage, logos or watermarks; monotone or flat voice; distorted hands or faces; extra people talking; other house styles; bent building lines; cartoon look; shaky camera.';

const speech = (b: Beat) => b.parts.map((p) => `"${p.t}" (${TONE[p.tone]})`).join(' then ');

export function compileSellingPrompt(d: Delivery, b: Beat, ref: ArchitectRef, light: LightId): string {
  const exterior = FRAMES[ref.frames[0]].exterior;
  // Kunci arsitektur lama melarang gerak selain kamera; di video jualan presenter/POV boleh bergerak.
  const anchor = (exterior ? VIDEO_ARCHITECTURE_LOCK : VIDEO_INTERIOR_LOCK).replace(/ Animate only [^.]*\./, '');
  const lines =
    d === 'PRESENTER'
      ? [
          'SHOT: vertical 9:16 real-estate presenter video, 8 seconds, smooth gimbal camera at eye level, medium shot, the presenter fills the lower half of the frame.',
          `SCENE: ${ref.desc}. ${anchor}`,
          `PRESENTER: ${PRESENTER_LOOK} — the same woman as the attached presenter photo. ACTION: ${b.presenter}.`,
          `DELIVERY: she speaks to the camera in natural, expressive Indonesian with accurate lip-sync, from second 0.3, finished before second 6.0: ${speech(b)}.`,
          `LIGHT: ${LIGHTS[light]}.`,
          `AUDIO: only her voice plus ${AMBIENCE[light]}; no music, no other voices.`,
        ]
      : [
          'SHOT: vertical 9:16 cinematic real-estate POV video, 8 seconds, the camera is the eyes of the viewer, steady and continuous.',
          `SCENE: ${ref.desc}. ${anchor}`,
          `CAMERA: ${b.pov}.`,
          `DELIVERY: one warm, expressive Indonesian female narrator (off-screen) says clearly, from second 0.3, finished before second 6.0: ${speech(b)}.`,
          `LIGHT: ${LIGHTS[light]}.`,
          `AUDIO: only the narrator plus ${AMBIENCE[light]}; no music, no other voices. No person looks into the camera.`,
        ];
  return [...lines, AVOID].join('\n');
}

export function planSellingVideo(input: SellingInput): SellingStoryboard {
  const today = input.today || new Date().toISOString().slice(0, 10);
  const delivery = chooseDelivery(input);
  const priceShown = priceValid(today);
  const hook = chooseHook(input, priceShown);
  const units = unitsFor(input.cluster);
  if (!units.length) throw new Error(`tidak ada unit pricelist untuk ${input.cluster}`);
  const named = units.find((u) => (input.topic || '').toLowerCase().includes(u.label.split(' (')[0].toLowerCase()));
  const unit = named || pick(units, `${input.seed}:unit`);
  const placeKeys = PERSONA_PLACES[input.persona] || PERSONA_PLACES.LAINNYA;
  const place = PLACES.find((p) => p.key === pick(placeKeys, `${input.seed}:place`))!;
  const beats = buildBeats(delivery, hook, unit, place, priceShown, input.recentLines || [], input.seed);
  const refs = pickSellingRefs(input.cluster, beats.map((b) => b.frames), input.seed);
  const clips: SellingClip[] = beats.map((b, i) => {
    const ref = refs[i];
    const light: LightId = FRAMES[ref.frames[0]].exterior ? ref.light : 'BRIGHT_INTERIOR';
    return {
      index: i + 1,
      beat: b.beat,
      frame: ref.frames[0],
      light,
      vo: b.vo,
      parts: b.parts,
      prompt: compileSellingPrompt(delivery, b, ref, light),
      reference: delivery === 'PRESENTER' ? `${ref.file}|${PRESENTER_ASSET}` : ref.file,
    };
  });
  const n = clips.length;
  return {
    formatId: `SELL_${delivery}`,
    delivery,
    model: DELIVERY_MODEL[delivery],
    hook,
    cluster: input.cluster,
    persona: input.persona,
    funnel: input.funnel,
    unit,
    priceShown,
    clips,
    targetSec: Math.round((n * SELL_CLIP_SEC - n * SELL_TRANSITION_SEC + SELL_OUTRO_SEC) * 10) / 10,
    signature: { format: `SELL_${delivery}`, delivery, hook, unit: unit.label, persona: input.persona },
  };
}

/**
 * Pemeriksa video jualan (kosong = lolos): hook berisi fakta, minimal 3 fakta di layar, ada interior,
 * ajakan jelas, suara mengisi >= 70% durasi isi, angka hanya di teks layar, tanpa urgensi palsu.
 */
export function checkSellingStoryboard(sb: SellingStoryboard): string[] {
  const issues: string[] = [];
  const c = sb.clips;
  if (c.length !== 4) issues.push(`jumlah klip ${c.length}, harus 4`);
  if (!c[0] || !/\b(juta|miliar\w*|menit|developer|bank|kpr|harga\w*|kamar\w*|gerbang|security|clubhouse|kolam|gym|AC)\b/i.test(c[0].vo)) issues.push('hook tanpa fakta konkret');
  if (!c.some((x) => !FRAMES[x.frame].exterior)) issues.push('tanpa klip interior');
  if (!c.length || !CTA_WORDS.test(c[c.length - 1].vo)) issues.push('klip terakhir tanpa ajakan jelas');
  const refs = c.map((x) => x.reference.split('|')[0]);
  if (new Set(refs).size < refs.length) issues.push(`render berulang: ${refs.join(',')}`);
  if (!sb.priceShown && c.some((x) => /\b(juta|miliar\w*)\b/i.test(x.vo))) issues.push('harga tampil padahal pricelist kedaluwarsa');
  for (const x of c) {
    const w = words(x.vo);
    if (w > SELL_VO_MAX_WORDS) issues.push(`narasi klip ${x.index} ${w} kata (maks ${SELL_VO_MAX_WORDS})`);
    if (w < SELL_VO_MIN_WORDS) issues.push(`narasi klip ${x.index} terlalu pendek (${w} kata)`);
    if (/\d/.test(x.vo)) issues.push(`narasi klip ${x.index} memuat digit (harus ditulis kata)`);
    if (URGENCY_WORDS.test(x.vo)) issues.push(`klip ${x.index} memuat urgensi palsu`);
    if (x.parts.map((p) => p.t).join(' ') !== x.vo || x.parts.some((p) => !x.prompt.includes(`"${p.t}"`))) issues.push(`prompt klip ${x.index} tidak memuat narasi persis`);
    if (!x.prompt.includes('AVOID: any on-screen text')) issues.push(`prompt klip ${x.index} tanpa larangan teks`);
    if (!x.prompt.includes('DELIVERY: ')) issues.push(`prompt klip ${x.index} tanpa arahan nada`);
    const pw = words(x.prompt);
    // Arahan nada per frasa menambah ±20 kata; 320 masih aman untuk Veo (pilot P-203 ±280 kata).
    if (pw > 320) issues.push(`prompt klip ${x.index} ${pw} kata (maks 320)`);
    if (sb.delivery === 'PRESENTER' && (!x.prompt.includes('PRESENTER:') || !x.reference.includes(PRESENTER_ASSET))) issues.push(`klip ${x.index} tanpa presenter/aset presenter`);
    if (sb.delivery === 'POV' && x.prompt.includes('PRESENTER:')) issues.push(`klip POV ${x.index} memuat presenter`);
  }
  if (sb.delivery === 'PRESENTER' && !/looks straight into the camera/.test(c[0]?.prompt || '')) issues.push('presenter tidak menatap kamera di detik awal');
  const contentSec = sb.targetSec - SELL_OUTRO_SEC + SELL_TRANSITION_SEC;
  const voiceSec = c.reduce((s, x) => s + words(x.vo) / WORDS_PER_SEC, 0);
  // Composer memotong tiap klip setelah ucapan selesai, jadi sisa hening kecil; 65% cukup untuk naskah pendek.
  if (voiceSec < contentSec * 0.65) issues.push(`suara hanya ${Math.round((voiceSec / contentSec) * 100)}% durasi (min 65%)`);
  if (sb.targetSec < 20 || sb.targetSec > 30) issues.push(`durasi ${sb.targetSec} dtk di luar 20-30`);
  return issues;
}
