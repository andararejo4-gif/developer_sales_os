// =====================================================================
// VIDEO BIBLE — satu sumber kebenaran visual & pesan untuk Reels (Google Flow).
// Arsitektur memakai kunci yang sama dengan carousel (visual-bible / pov-library) supaya
// rumah di video identik dengan di foto. Rencana: docs/poster-engine/plan-video-director.md
// =====================================================================
import type { PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';

export type Cluster = 'Nagoya' | 'Osaka' | 'Tokyo';
export type HouseType = 'GOLD' | 'PLATINUM' | 'DIAMOND';
export const CLUSTERS: Cluster[] = ['Nagoya', 'Osaka', 'Tokyo'];

/** Aset referensi fallback lama yang sudah ada di project Flow. */
export const FACADE_REFERENCE = { portrait: 'ref-fasad-potret.jpg', row: 'ref-fasad-baris.jpg' } as const;

/** Master Reference Pack — render arsitek asli per cluster, tipe rumah, & ruangan di project Flow. */
export const ARCHITECT_REFERENCES = {
  nagoya: {
    GOLD: 'ref-nagoya-gold.jpg',
    PLATINUM: 'ref-nagoya-plat.jpg',
    DIAMOND: 'ref-nagoya-diamond.jpg',
    row: 'ref-nagoya-row.jpg',
    gate: 'ref-nagoya-gate.jpg',
    clubhouse: 'ref-nagoya-clubhouse.jpg',
  },
  osaka: {
    unit: 'ref-osaka-unit.jpg',
    gate: 'ref-osaka-gate.jpg',
    row: 'ref-osaka-tokyo-boulevard.jpg',
  },
  tokyo: {
    unit: 'ref-tokyo-unit.jpg',
    gate: 'ref-tokyo-gate.jpg',
    row: 'ref-osaka-tokyo-boulevard.jpg',
  },
  interior: {
    living: 'ref-int-living.jpg',
    kitchen: 'ref-int-kitchen.jpg',
    dining: 'ref-int-dining.jpg',
    bedroom: 'ref-int-bedroom.jpg',
    garden: 'ref-int-garden.jpg',
  },
} as const;

/**
 * Kunci arsitektur versi video (diselaraskan dengan render arsitek asli, diulang di SETIAP klip eksterior).
 */
export const VIDEO_ARCHITECTURE_LOCK =
  'STRICT VISUAL ANCHOR (match attached architect render exactly; keep roof slope, proportions and materials): Japandi 2-storey townhouses, mono-pitch roofs rising low-left to high-right with teak soffit and charcoal fascia; ivory stucco facade, slanted trapezoid windows, warm uplighting; grass-block carport, dark stone and wood entry, pink tabebuia trees along paving-block lane. Animate only camera, light and atmosphere.';

/** Interior yang diselaraskan dengan render arsitek interior asli. */
export const VIDEO_INTERIOR_LOCK =
  'STRICT INTERIOR ANCHOR (match the attached architect interior render exactly; keep exact layout, ceiling height, furniture and materials): high-ceiling Japandi modern interior with warm teak cabinetry/wood accents, clean off-white stucco walls, minimalist black pendant lights, warm neutral furniture, soft ambient lighting. Animate only smooth camera motion and natural light.';

/** Larangan visual (dipasang di akhir setiap prompt). */
export const VIDEO_NEGATIVE =
  'AVOID: any text, letters, numbers, signage, logos or subtitles; close-up faces (people only from behind, silhouette or hands); bent building lines; fisheye; design changes between shots; other house styles; neon; cartoon look; shaky camera.';

/** Fakta cluster yang boleh diceritakan (sumber: knowledge Playbook + pricelist). */
export const CLUSTER_FACTS: Record<Cluster, { street: string; clubhouse: boolean; feel: string }> = {
  Nagoya: { street: 'Jl. Tentara Pelajar', clubhouse: true, feel: 'clubhouse with pool, gym and mini golf in the same area' },
  Osaka: { street: 'koridor Jl. Jenderal Sudirman', clubhouse: false, feel: 'larger plots along the main city corridor' },
  Tokyo: { street: 'koridor Jl. Jenderal Sudirman', clubhouse: false, feel: 'only seven units with the largest plot in the project' },
};

/**
 * Doktrin soft selling (keputusan user 2026-12-02): jual perasaan & momen, bukan spesifikasi;
 * penonton jadi tokoh utama; tanpa harga/promo/ajakan beli di narasi; CTA lembut di akhir.
 */
export const SOFT_SELL_RULES = [
  'Jual perasaan dan momen, bukan spesifikasi. Fitur hanya muncul sebagai bagian cerita.',
  'Penonton adalah tokoh utama: ia membayangkan hidupnya di sana tanpa disuruh.',
  'Narasi tanpa harga, angka, promo, diskon, booking, atau ajakan beli.',
  'Satu kalimat per klip, maksimal 12 kata (selesai diucapkan sebelum transisi), bahasa Indonesia yang hangat.',
  'Penutup berupa undangan lembut, bukan tekanan. Kelangkaan tidak diucapkan.',
];

/** Kata yang membuat narasi menjadi hard selling (ditolak pemeriksa). */
export const HARD_SELL_WORDS =
  /\b(beli|membeli|harga|rp|juta|miliar|promo|diskon|potongan|booking|dp|cicil|cicilan|kpr|sekarang juga|segera|terbatas|buruan|jangan sampai|limited|unit terakhir|sisa)\b/i;

/** Makna terselubung per persona Playbook (dipakai sutradara memilih nada & kalimat penutup). */
export const PERSONA_MEANING: Record<PersonaCode, { meaning: string; endLine: string }> = {
  P1: { meaning: 'anak tumbuh di lingkungan yang aman, keluarga muda mulai babak baru', endLine: 'Tempat cerita keluargamu dimulai.' },
  P2: { meaning: 'privasi, prestise yang tenang, ruang untuk kerja dan keluarga', endLine: 'Ketenangan yang layak kamu miliki.' },
  P3: { meaning: 'pulang lelah disambut tenang, waktu istirahat yang utuh', endLine: 'Pulang yang benar-benar menenangkan.' },
  P4: { meaning: 'orang tua aman di kampung halaman, rumah siap saat pulang', endLine: 'Rumah yang menunggumu pulang.' },
  P5: { meaning: 'hidup tanpa repot, anak cucu senang berkunjung', endLine: 'Rumah tempat keluarga berkumpul.' },
  P6: { meaning: 'anak mandiri yang tetap terlindungi, bekal masa depan', endLine: 'Awal yang baik untuk masa depannya.' },
  LAINNYA: { meaning: 'rasa pulang dan ketenangan sehari-hari', endLine: 'Ada rumah yang menunggu ceritamu.' },
};

/** Batas durasi akhir (keputusan user: menyesuaikan konsep, 18-30 detik). */
/** Narasi per klip: Omni bicara di detik 1-6 lalu ada jeda untuk crossfade (keputusan 2026-12-03). */
export const VO_MAX_WORDS = 12;
export const VIDEO_MIN_SEC = 18;
export const VIDEO_MAX_SEC = 30;
export const CLIP_SEC = 8;
export const OUTRO_SEC = 2.5;
