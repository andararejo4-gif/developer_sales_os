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
/** 10-14 kata (~23-33 suku kata) menjaga tempo bicara tetap rapat & lantang seperti pilot v4 (~5,5-6,5 syl/s). */
export const SELL_VO_MAX_WORDS = 14;
export const SELL_VO_MIN_WORDS = 10;
export const SELL_VO_MIN_SYL = 23;
export const SELL_VO_MAX_SYL = 34;
/** Kecepatan bicara presenter Veo terukur di pilot v4 (~2,6-3,0 kata/dtk) untuk perkiraan cakupan suara. */
const WORDS_PER_SEC = 2.6;

/** Tekanan/urgensi palsu tetap dilarang; harga & fakta boleh. */
export const URGENCY_WORDS =
  /\b(buruan|terbatas|sisa|segera|jangan sampai|sekarang juga|unit terakhir|limited|promo|diskon|potongan|gratis)\b/i;
export const CTA_WORDS = /\b(survei|lihat langsung|datang)\b/i;

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const SPECIAL_SYL: Record<string, number> = { ac: 2, dp: 2, kpr: 3, cctv: 4, tv: 2, gym: 1, clubhouse: 2, laundry: 2, room: 1 };
export function syllables(t: string): number {
  let total = 0;
  for (const raw of t.toLowerCase().split(/\s+/)) {
    const w = raw.replace(/[^a-z]/g, '');
    if (!w) continue;
    total += SPECIAL_SYL[w] ?? Math.max(1, (w.match(/[aiueo]+/g) || []).length);
  }
  return total;
}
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

interface Beat {
  beat: SellingClip['beat'];
  frames: FrameId[];
  vo: string;
  /** Ajakan/tanya di akhir kalimat: diberi angkatan nada hangat di level dialog tanpa memecah kutipan. */
  hasCta: boolean;
  /** Aksi presenter / gerak POV (EN). */
  presenter: string;
  pov: string;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Pilih satu varian kalimat: panjang 10-14 kata & 23-33 suku kata, belum dipakai video terbaru (recent),
 * lalu acak deterministik per seed. Bila semua varian pernah dipakai, yang paling lama tidak dipakai menang.
 */
function choose(cands: string[], recent: string[], seed: string): string {
  const ok = cands.filter((c) => {
    const w = words(c);
    const s = syllables(c);
    return w >= SELL_VO_MIN_WORDS && w <= SELL_VO_MAX_WORDS && s >= SELL_VO_MIN_SYL && s <= SELL_VO_MAX_SYL;
  });
  if (!ok.length) {
    const sample = cands[0] || '';
    throw new Error(
      `tidak ada varian kalimat ${SELL_VO_MIN_WORDS}-${SELL_VO_MAX_WORDS} kata / ${SELL_VO_MIN_SYL}-${SELL_VO_MAX_SYL} suku kata: "${sample}" (${words(sample)}w/${syllables(sample)}syl)`
    );
  }
  const age = (c: string) => {
    const i = recent.lastIndexOf(c);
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

/** Naskah 4 ketukan dari fakta resmi. Kalimat ditulis manusia (bukan LLM) agar angka, ejaan & ritme terjamin; banyak varian agar tidak berulang. */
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

  const hooks: Record<SellingHook, string[]> = {
    HARGA: pres
      ? [
          `Rumah dua lantai di Sukoharjo, cash ${price}. Yuk, lihat!`,
          `Rumah Japandi dua lantai, cash ${price}. Yuk, lihat rumahnya!`,
          `Cukup cash ${price}, sudah dapat rumah Japandi dua lantai.`,
          `Rumah dua lantai gaya Japandi ini, cash ${price}. Yuk, lihat!`,
          `Rumah Japandi dua lantai di Sukoharjo ini, harga cash ${price}.`,
        ]
      : [
          `Bayangkan ini rumahmu, Japandi dua lantai di Sukoharjo, cash ${price}.`,
          `Rumah Japandi dua lantai di Sukoharjo ini, harga cash ${price}.`,
          `Hunian Japandi dua lantai di pusat Sukoharjo, cash ${price}.`,
          `Rumah dua lantai bergaya Japandi di Sukoharjo, cash ${price}.`,
        ],
    TEBAK: pres
      ? [
          'Rumah Japandi dua lantai semewah ini di Sukoharjo, coba tebak berapa harganya?',
          'Kira-kira berapa harga rumah Japandi dua lantai seperti ini? Yuk, coba tebak!',
          'Lihat fasad rumah dua lantai di Sukoharjo ini, menurutmu berapa harganya?',
        ]
      : [
          'Rumah Japandi dua lantai semewah ini di Sukoharjo, menurutmu harganya berapa?',
          'Hunian dua lantai bergaya Japandi di Sukoharjo ini, coba tebak harganya.',
          'Rumah dua lantai sebagus ini di tengah Sukoharjo, kira-kira berapa harganya?',
        ],
    LOKASI: pres
      ? [
          `Rumah Japandi dua lantai, lokasinya cuma ${place.short}. Yuk, lihat rumahnya!`,
          `${cap(place.spoken)}, tapi pulangnya langsung ke rumah Japandi dua lantai ini.`,
          `Cuma ${place.short}, kamu sudah punya rumah dua lantai ini. Yuk, lihat!`,
        ]
      : [
          `Pulang ke rumah Japandi dua lantai ini, jaraknya cuma ${place.short}.`,
          `${cap(place.spoken)}, lalu kamu pulang ke rumah Japandi dua lantai ini.`,
          `Rumah dua lantai bergaya Japandi di Sukoharjo, cuma ${place.short}.`,
        ],
    BALIK_NAMA: pres
      ? [
          'Beli rumah dua lantai di sini, biaya balik namanya ditanggung developer. Yuk, lihat!',
          'Tanpa pusing biaya balik nama, semua sudah ditanggung developer. Yuk, lihat rumahnya!',
          'Rumah Japandi dua lantai ini, biaya balik namanya sudah ditanggung penuh developer.',
        ]
      : [
          'Rumah Japandi dua lantai ini, biaya balik namanya sudah ditanggung developer.',
          'Bayangkan beli rumah dua lantai tanpa pusing biaya balik nama, ditanggung developer.',
          'Beli rumah dua lantai di Sukoharjo ini, biaya balik nama ditanggung developer.',
        ],
    PROMO: pres
      ? [
          'Desember ini, beli rumah dua lantai dapat bonus dua unit AC dan pemanas air!',
          'Rumah Japandi dua lantai ini bonus dua AC plus pemanas air. Yuk, lihat!',
          'Beli rumah dua lantai Desember ini, langsung bonus dua AC dan pemanas air.',
        ]
      : [
          'Desember ini, rumah Japandi dua lantai ini datang dengan bonus dua AC.',
          'Pindah ke rumah dua lantai baru, dua AC dan pemanas air sudah siap.',
          'Hunian dua lantai Desember ini sudah termasuk bonus dua AC dan pemanas air.',
        ],
    BOOKING: pres
      ? [
          'Booking rumah dua lantai ini cuma lima juta, dan sudah termasuk DP. Yuk, lihat!',
          'Mulai dari booking lima juta saja, rumah dua lantai ini bisa jadi milikmu.',
          'Cukup booking lima juta yang sudah termasuk DP, yuk lihat rumah dua lantainya!',
        ]
      : [
          'Langkah pertama cuma booking lima juta, dan itu sudah termasuk hitungan DP.',
          'Booking lima juta saja sudah dihitung DP, untuk rumah Japandi dua lantai ini.',
          'Cukup mulai dari booking lima juta termasuk DP, untuk rumah dua lantai ini.',
        ],
    CLUBHOUSE: pres
      ? [
          'Pulang kerja bisa langsung berenang santai di clubhouse penghuni sendiri. Yuk, lihat!',
          'Ada kolam renang, gym, sampai mini golf di clubhouse penghuni. Yuk, lihat rumahnya!',
          'Rumah dua lantai dengan clubhouse, kolam renang, dan gym khusus penghuni. Yuk, lihat!',
        ]
      : [
          'Sore hari, kamu bisa berenang santai di clubhouse eksklusif khusus penghuni.',
          'Kolam renang, ruang gym, dan mini golf tersedia di clubhouse khusus penghuni.',
          'Hunian dua lantai yang punya clubhouse, kolam renang, dan gym khusus penghuni.',
        ],
    KELUARGA: pres
      ? [
          `Rumah dua lantai dengan ${kt} kamar tidur, jadi anak punya kamar sendiri. Yuk, lihat!`,
          `Keluarga makin besar? Rumah Japandi dua lantai ini punya ${kt} kamar tidur.`,
          `${cap(kt)} kamar tidur di rumah dua lantai ini bikin keluarga makin lega. Yuk, lihat!`,
        ]
      : [
          `Rumah Japandi dua lantai dengan ${kt} kamar tidur, lega untuk keluarga bertumbuh.`,
          `Setiap anak punya kamarnya sendiri di rumah dua lantai dengan ${kt} kamar tidur.`,
          `Hunian dua lantai bergaya Japandi, ${kt} kamar tidur nyaman untuk seluruh keluarga.`,
        ],
    AMAN: pres
      ? [
          'Satu gerbang dengan keamanan dua puluh empat jam plus CCTV aktif. Tenang, kan?',
          'Pulang malam tetap tenang karena satu gerbang dijaga keamanan dua puluh empat jam.',
          'Kawasan satu gerbang, keamanan dua puluh empat jam, dan CCTV. Yuk, lihat rumahnya!',
        ]
      : [
          'Masuk lewat satu gerbang utama yang dijaga keamanan penuh dua puluh empat jam.',
          'Lingkungan satu gerbang dengan keamanan dua puluh empat jam dan pantauan CCTV.',
          'Pulang malam selalu tenang, kawasan satu gerbang dengan keamanan dua puluh empat jam.',
        ],
    BAYAR: pres
      ? [
          'Mau beli rumah tanpa KPR? Kamu bisa cicil dua puluh empat bulan ke developer!',
          'Beli rumah dua lantai tanpa ribet bank, cicil dua puluh empat bulan ke developer.',
          'Tanpa KPR bank pun bisa, cicil langsung ke developer dua puluh empat bulan!',
        ]
      : [
          'Rumah Japandi dua lantai ini bisa dicicil dua puluh empat bulan ke developer.',
          'Tanpa proses bank, cukup cicil langsung ke developer selama dua puluh empat bulan.',
          'Beli rumah dua lantai lebih fleksibel, cicil dua puluh empat bulan ke developer.',
        ],
  };

  // Bukti luar: TEBAK membuka jawabannya di sini.
  const outside: string[] =
    hook === 'TEBAK'
      ? pres
        ? [
            `Jawabannya, cash ${price}, tanah ${lt} meter persegi!`,
            `Jawabannya, cash ${price}, dengan luas tanah ${lt} meter!`,
            `Harganya cash ${price}, luas tanah ${lt} meter, plus ${room.garasi}!`,
            `Cash ${price} saja, tanah ${lt} meter dan bangunan ${lb} meter!`,
          ]
        : [
            `Jawabannya, cash ${price}, tanah ${lt} meter persegi.`,
            `Jawabannya, cash ${price}, dengan luas tanah ${lt} meter.`,
            `Harganya cash ${price}, luas tanah ${lt} meter, dengan ${room.garasi}.`,
            `Cash ${price}, luas tanah ${lt} meter dan bangunan ${lb} meter.`,
          ]
      : pres
        ? [
            `Tanahnya ${lt} meter, bangunan ${lb} meter, plus ${room.garasi}.`,
            `Tanah ${lt} meter, bangunan ${lb} meter, plus garasi di dalam.`,
            `Luas tanah ${lt} meter, bangunan ${lb} meter, dengan ${room.garasi}.`,
            `Bangunan ${lb} meter di tanah ${lt} meter, plus ${room.garasi}.`,
            `Tanahnya ${lt} meter, bangunan ${lb} meter, dengan garasi di dalam.`,
          ]
        : [
            `Tanahnya ${lt} meter, bangunan ${lb} meter, dengan ${room.garasi}.`,
            `Tanah ${lt} meter, bangunan ${lb} meter, plus garasi di dalam.`,
            `Luas tanah ${lt} meter, bangunannya ${lb} meter, plus ${room.garasi}.`,
            `Bangunan ${lb} meter di tanah ${lt} meter, dengan ${room.garasi}.`,
            `Tanah ${lt} meter, bangunan ${lb} meter, dengan garasi di dalam.`,
          ];

  // Bukti dalam: ruang tamu atau kamar tidur; hook KELUARGA sudah menyebut jumlah kamar.
  type Inside = { vo: string; frames: FrameId[]; rooms: boolean };
  const living: FrameId[] = ['INTERIOR_LIVING', 'INTERIOR_KITCHEN'];
  const bedroom: FrameId[] = ['INTERIOR_BEDROOM', 'INTERIOR_LIVING'];
  const insides: Inside[] = pres
    ? [
        { vo: `Di dalamnya ada ${kt} kamar tidur dan ${km} kamar mandi. Lega dan terang!`, frames: living, rooms: true },
        { vo: 'Masuk ke ruang utama, ruang tamu dan ruang makannya terasa lega dan terang!', frames: living, rooms: false },
        { vo: `Ini salah satu dari ${kt} kamar tidurnya, luas, tenang, dan nyaman buat istirahat.`, frames: bedroom, rooms: true },
        { vo: 'Begitu masuk ke dalam, ruang tamu dan ruang makannya menyatu lega sekali!', frames: living, rooms: false },
      ]
    : [
        { vo: `Begitu masuk ada ${kt} kamar tidur, ${km} kamar mandi, ruang makan, dan laundry.`, frames: living, rooms: true },
        { vo: 'Ruang tamu dan ruang makannya terasa sangat lega, terang, plus ruang laundry sendiri.', frames: living, rooms: false },
        { vo: `Salah satu dari ${kt} kamar tidurnya terasa lapang, tenang, dan sangat nyaman.`, frames: bedroom, rooms: true },
        { vo: 'Area ruang tamu, ruang makan, dan dapur menyatu lapang dengan cahaya alami.', frames: living, rooms: false },
      ];
  const insideOk = insides.filter((i) => hook !== 'KELUARGA' || !i.rooms);
  const insideVo = choose(insideOk.map((i) => i.vo), recent, `${seed}:in`);
  const inside = insideOk.find((i) => i.vo === insideVo)!;

  // Penutup: fakta yang belum dipakai hook + ajakan dalam satu kalimat mengalir.
  const ctas = pres
    ? ['Yuk, jadwalkan survei!', 'Yuk, mampir lihat langsung!', 'Yuk, atur jadwal survei!', 'Kabari aku, kita survei!']
    : ['Datang dan lihat langsung.', 'Jadwalkan survei Anda sekarang.', 'Mampir dan lihat langsung.'];
  const closingFacts: string[] =
    hook === 'LOKASI'
      ? [
          ...(priceShown ? ['Biaya balik nama sudah ditanggung developer.'] : []),
          'Satu gerbang utama, keamanan dua puluh empat jam.',
          'Lengkap dengan clubhouse, kolam renang, dan gym.',
        ]
      : [
          `${cap(place.spoken)}, dekat sekolah dan masjid.`,
          ...(hook === 'CLUBHOUSE' ? [] : [`${cap(place.spoken)}, plus clubhouse dan kolam renang.`]),
        ];
  const closing = choose(closingFacts.flatMap((f) => ctas.map((c) => `${f} ${c}`)), recent, `${seed}:close`);

  const lastFrame: FrameId[] = hook === 'LOKASI' ? ['FACADE_HERO', 'GATE'] : hook === 'AMAN' ? ['STREET_ROW', 'FACADE_HERO'] : ['GATE', 'STREET_ROW'];
  const hookVo = choose(hooks[hook], recent, `${seed}:hook`);
  const outsideVo = choose(outside, recent, `${seed}:out`);
  const hasCta = (vo: string) => /[?]$|\b(yuk|survei|lihat langsung|datang)\b/i.test(vo);

  return [
    {
      beat: 'HOOK',
      frames: HOOK_FRAMES[hook] || ['FACADE_HERO'],
      vo: hookVo,
      hasCta: hasCta(hookVo),
      presenter: `the presenter ${HOOK_PLACE[hook] || 'stands in front of the house'}, looks straight into the camera with a bright, confident smile and opens one arm toward the scene`,
      pov:
        hook === 'CLUBHOUSE'
          ? 'first-person view walking along the clubhouse pool edge, the water glittering, the garden opening up ahead'
          : 'first-person view walking up the paving lane toward the house, the facade growing larger with every step',
    },
    {
      beat: 'BUKTI_LUAR',
      frames: ['GARAGE_ENTRY', 'TERRACE'],
      vo: outsideVo,
      hasCta: false,
      presenter: 'the presenter walks beside the garage while talking to the camera, pointing at the garage and then the entrance door',
      pov: 'first-person view passing the garage and stopping in front of the wood-and-glass entrance door, a hand reaches out and opens it',
    },
    {
      beat: 'BUKTI_DALAM',
      frames: inside.frames,
      vo: insideVo,
      hasCta: false,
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
      vo: closing,
      hasCta: true,
      presenter: 'the presenter stands in the lane, smiles warmly into the camera and gives a small inviting wave',
      pov: 'smooth gimbal shot gliding along the calm gated lane past the houses, ending on a wide, inviting view',
    },
  ];
}

const AVOID =
  'AVOID: any on-screen text, captions, subtitles, letters, numbers, signage, logos or watermarks; distorted hands or faces; extra people talking; other house styles; bent building lines; fisheye; cartoon look; shaky camera.';

export function compileSellingPrompt(d: Delivery, b: Beat, ref: ArchitectRef, light: LightId): string {
  const exterior = FRAMES[ref.frames[0]].exterior;
  // Kunci arsitektur lama melarang gerak selain kamera; di video jualan presenter/POV boleh bergerak.
  const anchor = (exterior ? VIDEO_ARCHITECTURE_LOCK : VIDEO_INTERIOR_LOCK).replace(/ Animate only [^.]*\./, '');
  const ctaCue = b.hasCta ? ', lifting warmly and brightly on the invitation at the end' : '';
  const lines =
    d === 'PRESENTER'
      ? [
          'SHOT: vertical 9:16 real-estate presenter video, 8 seconds, smooth gimbal camera at eye level, medium shot, the presenter fills the lower half of the frame.',
          `SCENE: ${ref.desc}. ${anchor}`,
          `PRESENTER: ${PRESENTER_LOOK} — the same woman as the attached presenter photo, natural confident body language. ACTION: ${b.presenter}.`,
          `DIALOGUE: she speaks directly to the camera in natural, crisp, confident Indonesian with a bright, clear, projected voice, lively brisk pace without mid-sentence pauses, warm smile, and accurate lip-sync, starting at second 0.2 and finishing cleanly by second 5.6${ctaCue}: "${b.vo}"`,
          `LIGHT: ${LIGHTS[light]}.`,
          `AUDIO: only her voice plus ${AMBIENCE[light]}; no music, no other voices.`,
        ]
      : [
          'SHOT: vertical 9:16 cinematic real-estate POV video, 8 seconds, the camera is the eyes of the viewer, steady and continuous.',
          `SCENE: ${ref.desc}. ${anchor}`,
          `CAMERA: ${b.pov}.`,
          `DIALOGUE: one warm, energetic Indonesian female narrator (off-screen) speaks in a crisp, clear, projected voice at a lively brisk pace without pauses, starting at second 0.2 and finishing cleanly by second 5.6${ctaCue}: "${b.vo}"`,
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
    const s = syllables(x.vo);
    if (w > SELL_VO_MAX_WORDS) issues.push(`narasi klip ${x.index} ${w} kata (maks ${SELL_VO_MAX_WORDS})`);
    if (w < SELL_VO_MIN_WORDS) issues.push(`narasi klip ${x.index} terlalu pendek (${w} kata)`);
    if (s < SELL_VO_MIN_SYL || s > SELL_VO_MAX_SYL) issues.push(`narasi klip ${x.index} ${s} suku kata (harus ${SELL_VO_MIN_SYL}-${SELL_VO_MAX_SYL})`);
    if (/\d/.test(x.vo)) issues.push(`narasi klip ${x.index} memuat digit (harus ditulis kata)`);
    if (URGENCY_WORDS.test(x.vo)) issues.push(`klip ${x.index} memuat urgensi palsu`);
    if (!x.prompt.includes(`"${x.vo}"`)) issues.push(`prompt klip ${x.index} tidak memuat narasi persis`);
    if (!x.prompt.includes('AVOID: any on-screen text')) issues.push(`prompt klip ${x.index} tanpa larangan teks`);
    if (!x.prompt.includes('DIALOGUE: ')) issues.push(`prompt klip ${x.index} tanpa arahan dialog`);
    if (/"\s*\([^)]+\)\s*then\s*"/.test(x.prompt)) issues.push(`prompt klip ${x.index} memecah dialog dengan then`);
    const pw = words(x.prompt);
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
