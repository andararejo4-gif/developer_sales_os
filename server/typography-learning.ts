// ============================================================================
// CONTINUOUS TYPOGRAPHY & VISUAL LEARNING REGISTRY
// Menyimpan pelajaran kurasi visual nyata (apa yang terbukti menang vs apa yang
// terbukti gagal) agar 9router Creative Director & semua engine poster terus
// belajar lintas sesi tanpa perlu bongkar ulang prompt satu per satu.
// ============================================================================

export interface LearnedVisualRule {
  id: string;
  date: string;
  polarity: 'DO' | 'DONT';
  scope: 'ALL' | 'SPECIAL_POSTER' | 'CAROUSEL_COVER' | 'CLOSING_CTA';
  rule: string;
  evidence: string;
}

export const TYPOGRAPHY_LEARNED_RULES: LearnedVisualRule[] = [
  {
    id: 'TL-001',
    date: '2026-12-17',
    polarity: 'DO',
    scope: 'ALL',
    rule: 'Enforce 3:1 typographic size contrast: micro upright label paired with 3x larger Bold/Italic key metric or power word — never flat uniform single-line text.',
    evidence: 'Kurasi referensi Rp 1,29 M vs v5 flat pill.',
  },
  {
    id: 'TL-002',
    date: '2026-12-17',
    polarity: 'DONT',
    scope: 'ALL',
    rule: 'Never place tiny filler subheadline sentences beneath the main headline; let a commanding 2-line headline lead directly into the hero metric or visual focal point.',
    evidence: 'Feedback kurasi Alexander v5 (hapus subheadline kecil).',
  },
  {
    id: 'TL-003',
    date: '2026-12-17',
    polarity: 'DO',
    scope: 'SPECIAL_POSTER',
    rule: 'Use luminous Pearl-White face with 3D metallic gold bevel rim + subtle light flares (or rich extruded champagne gold) over deep-emerald atmospheric wash for maximum scroll-stopping contrast.',
    evidence: 'Kurasi v5 & referensi Rp 1,29 M.',
  },
  {
    id: 'TL-004',
    date: '2026-12-17',
    polarity: 'DO',
    scope: 'SPECIAL_POSTER',
    rule: 'Include a verified urgency trigger (e.g. "Eksklusif Hanya 30 Unit!", "SHM Pecah — Siap Balik Nama!") right above the main CTA button, strictly backed by Playbook v1.2 / 99 Surat Cinta.',
    evidence: 'Kurasi referensi Rp 1,29 M (dual-tier urgency + CTA stack).',
  },
  {
    id: 'TL-005',
    date: '2026-12-17',
    polarity: 'DO',
    scope: 'ALL',
    rule: 'Keep Single-Ref authentic architecture (rv2-*.jpg) smooth and cohesive; always render the Grand Split Curved Luxury Footer with official WA 0882-0073-92379 (Mr. Andara • @theparktownhouse) unobtrusively at the bottom.',
    evidence: 'Pilot v5 special_1–4 (0 typo, 0 rate limit, smooth integration).',
  },
  {
    id: 'TL-006',
    date: '2026-12-17',
    polarity: 'DONT',
    scope: 'ALL',
    rule: 'Never use washed-out pale ivory skies behind gold text, never truncate words mid-sentence, and never let hair or graphic elements overlap the reserved official logo safe zone.',
    evidence: 'Audit v2-4special & v3-ab.',
  },
  {
    id: 'TL-007',
    date: '2026-12-17',
    polarity: 'DONT',
    scope: 'ALL',
    rule: 'Never draw slide numbers, step numbers, or pagination badges (e.g. 01, 02, 2, 3, 4, 5, Slide 2/5, CEK 01) on carousel slides.',
    evidence: 'Feedback kurasi Alexander — hilangkan penomoran slide carousel.',
  },
  {
    id: 'TL-008',
    date: '2026-12-17',
    polarity: 'DO',
    scope: 'ALL',
    rule: 'For This-or-That carousels, frame genuine buyer education dilemmas with a top educational question, concise <=24-char labels, and a 1-line educational insight bar — never mock "generic" competitors.',
    evidence: 'Feedback kurasi Alexander Sesi 2 — fokus edukasi dilema pembeli berkelas.',
  },
];

/** Ringkasan padat pelajaran aktif untuk disuntikkan ke prompt visual & Creative Director. */
export function buildLearnedTypographyDirective(
  scope: LearnedVisualRule['scope'] = 'ALL'
): string {
  const relevant = TYPOGRAPHY_LEARNED_RULES.filter(
    (r) => r.scope === 'ALL' || r.scope === scope
  );
  const dos = relevant.filter((r) => r.polarity === 'DO').map((r) => r.rule);
  const donts = relevant.filter((r) => r.polarity === 'DONT').map((r) => r.rule);
  return `TYPOGRAPHY CRAFT (learned): ${dos[0] || ''} ${donts[0] || ''}`.trim();
}
