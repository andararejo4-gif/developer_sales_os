// =====================================================================
// VIDEO BIBLE — satu sumber kebenaran visual & pesan untuk Reels (Google Flow).
// Arsitektur memakai kunci yang sama dengan carousel (visual-bible / pov-library) supaya
// rumah di video identik dengan di foto. Rencana: docs/poster-engine/plan-video-director.md
// =====================================================================
import type { PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';

export type Cluster = 'Nagoya' | 'Osaka' | 'Tokyo';
export const CLUSTERS: Cluster[] = ['Nagoya', 'Osaka', 'Tokyo'];

/** Aset referensi yang SUDAH ada di project Flow (flow_engine tidak pernah mengunggah file baru). */
export const FACADE_REFERENCE = { portrait: 'ref-fasad-potret.jpg', row: 'ref-fasad-baris.jpg' } as const;

/**
 * Kunci arsitektur versi video (ringkas, diulang di SETIAP klip sesuai panduan Flow:
 * detail penting harus diulang dan tidak boleh bertentangan dengan gambar referensi).
 */
export const VIDEO_ARCHITECTURE_LOCK =
  'HOUSE (match the attached reference exactly, same in every shot): Japandi 2-storey townhouses; mono-pitch roofs all rising low-left to high-right, parallel, teak soffit, charcoal fascia; facade: slanted trapezoid window, ivory stucco panel, tall narrow window, vertical teak louvers, slim white blade wall; ground floor charcoal stone, indoor wooden garage on the left, wood-and-glass door. Never alter design, colours or roof direction.';

/** Interior yang sama dengan carousel (visual-bible INTERIOR_DNA). */
export const VIDEO_INTERIOR_LOCK =
  'INTERIOR LOCK: Japandi modern interior of the same townhouse: warm teak accents, off-white walls, large black-framed window with the slanted trapezoid top, soft beige furniture, indoor plants, warm ambient light, tidy and spacious.';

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
  'Satu kalimat reflektif per klip, maksimal 15 kata, bahasa Indonesia yang hangat.',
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
export const VIDEO_MIN_SEC = 18;
export const VIDEO_MAX_SEC = 30;
export const CLIP_SEC = 8;
export const OUTRO_SEC = 2.5;
