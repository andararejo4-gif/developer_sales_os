// ============================================================================
// INDONESIAN HOOK HUMANIZER (Adaptasi blader/humanizer + Scroll-Stopper Properti)
// Membuang pola tulisan khas AI ("Bukan sekadar...", "Hunian impian...",
// klise puitis kosong, rule-of-three brosur) dan mengubahnya menjadi bahasa
// ngobrol Indonesia yang tajam, konkret, dan bikin orang berhenti scroll.
// ============================================================================

export interface HookHumanityAudit {
  ok: boolean;
  score: number; // 0..100
  issues: string[];
}

const AI_SLOP_RULES: Array<{ pattern: RegExp; label: string; penalty: number }> = [
  {
    pattern: /\b(bukan\s+sekadar|lebih\s+dari\s+sekadar|tak\s+sekadar)\b/i,
    label: 'Pola AI klasik "Bukan sekadar X"',
    penalty: 35,
  },
  {
    pattern: /\b(hunian\s+impian|rumah\s+impian|wujudkan\s+impian|masa\s+depan\s+cerah)\b/i,
    label: 'Klise brosur AI ("hunian/rumah impian")',
    penalty: 30,
  },
  {
    pattern: /\b(solusi\s+tepat|pilihan\s+tepat|menghadirkan\s+kenyamanan|dirancang\s+khusus|tak\s+terlupakan|kualitas\s+hidup)\b/i,
    label: 'Bahasa korporat/brosur AI',
    penalty: 28,
  },
  {
    pattern: /\b(detail\s+kecil\s+yang\s+terasa\s+besar|langkah\s+kecil\s+(?:ke|menuju)|bab\s+baru\s+di\s+rumah\s+baru|tempat\s+pulang\s+yang\s+selalu\s+dirindu)\b/i,
    label: 'Frasa puitis-kosong tanpa tegangan emosi',
    penalty: 30,
  },
  {
    pattern: /\b(nyaman,\s*aman,\s*dan\s+strategis|modern,\s*elegan,\s*dan|aman,\s*nyaman,\s*dan)\b/i,
    label: 'Rule-of-three klise AI',
    penalty: 25,
  },
  {
    pattern: /—.*—/,
    label: 'Penggunaan em-dash berlebihan khas AI',
    penalty: 15,
  },
];

/**
 * Mengaudit apakah teks hook/copy masih mengandung pola khas AI atau klise brosur.
 */
export function auditHookHumanity(text: string): HookHumanityAudit {
  const clean = String(text || '').trim();
  if (!clean) return { ok: false, score: 0, issues: ['Teks kosong'] };

  let score = 100;
  const issues: string[] = [];

  for (const rule of AI_SLOP_RULES) {
    if (rule.pattern.test(clean)) {
      score -= rule.penalty;
      issues.push(rule.label);
    }
  }

  score = Math.max(0, Math.min(100, score));
  return {
    ok: issues.length === 0 && score >= 75,
    score,
    issues,
  };
}

/**
 * Pembersih ringan otomatis agar tanda baca & pembuka AI-slop hilang sebelum dirender.
 */
export function sanitizeHookText(text: string): string {
  return String(text || '')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\b(?:bukan|tak)\s+sekadar\s+/gi, '')
    .replace(/\blebih\s+dari\s+sekadar\s+/gi, '')
    .replace(/\b(?:solusi|pilihan)\s+tepat\s+(?:untuk\s+)?/gi, '')
    .replace(/\bmenghadirkan\s+kenyamanan\b/gi, 'nyaman dipakai')
    .replace(/\s{2,}/g, ' ')
    .replace(/!{2,}/g, '!')
    .trim();
}

/**
 * Blok instruksi Humanizer Indonesia + 2-Pass Self-Audit untuk LLM Copywriter
 * (diadaptasi dari blader/humanizer + formula Scroll-Stopper properti Indonesia).
 */
export const HUMANIZER_COPYWRITER_RULES_ID = `STANDAR BAHASA MANUSIA (ADAPTASI HUMANIZER — WAJIB PATUH):
- Tulis seperti teman dekat / praktisi properti yang ngobrol langsung di WhatsApp atau Instagram, BUKAN seperti brosur, BUKAN seperti AI.
- HARAMKAN frasa AI & klise brosur ini: "Bukan sekadar...", "Lebih dari sekadar...", "Hunian impian", "Rumah impian", "Solusi tepat", "Pilihan tepat", "Menghadirkan kenyamanan", "Wujudkan impian", "Detail kecil yang terasa besar", "Bab baru di rumah baru", serta daftar 3 kata klise ("nyaman, aman, dan strategis").
- DILARANG memakai em-dash (—) berulang atau kalimat puitis kosong yang terlalu sopan dan datar.
- FORMULA HOOK SCROLL-STOPPER (Slide 1):
  * Pakai salah satu pemicu nyata: (a) Pain point konkret ("Beli Second Malah Boncos Renov?"), (b) Pertanyaan menohok ("Gaji UMR+, Kapan Punya Rumah?"), (c) Peringatan tajam ("Jangan Akad Sebelum Cek Ini"), atau (d) Fakta kontras ("5 Menit ke RS, Tanpa Macet").
  * Pendek, lugas, langsung kena ke masalah sehari-hari keluarga/pasangan muda Indonesia.
- PROSES 2-PASS INTERNAL SEBELUM OUTPUT:
  * Pass 1: Susun draf hook & slide dari fakta 99 Surat Cinta.
  * Pass 2 (Self-Audit): Cek diam-diam "Apakah ada kalimat yang terdengar seperti buatan AI, terlalu puitis, atau brosur kaku?" — jika ya, tulis ulang lebih tajam, spesifik, dan natural sebelum mengembalikan JSON final.`;
