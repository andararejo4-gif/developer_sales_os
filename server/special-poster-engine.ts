// ============================================================================
// SPECIAL SINGLE-POSTER CAMPAIGN ENGINE (3:4) — 100% DIGAMBAR AI
// Tidak ada tipografi buatan sistem. Modul ini hanya menyusun "Design Brief"
// terukur (zona %, palet hex, resep gradasi, arahan huruf) untuk model gambar.
// Yang ditempel sistem setelahnya hanya logo resmi PNG (poster-composer.py).
//
// 4 Blueprint (masing-masing SATU fokus):
//   CAMPAIGN_3D_METRIC_COUPLE      — angka fakta raksasa emas (dasar: iklan KPR BRI)
//   CAMPAIGN_NEWSPAPER_EDITORIAL   — headline berita di koran yang dipegang (dasar: Green Park)
//   CAMPAIGN_DYNAMIC_INVITE_FLOAT  — wajah + tangan terulur ke kamera (dasar: Kaba)
//   CAMPAIGN_LUXURY_SPEC_PHONE     — papan spek kaca + HP lokasi (dasar: Hegar Sari)
//
// ATURAN MUTLAK:
// - Reference-First: tiap blueprint WAJIB membawa rv2-*.jpg + ARCHITECTURE_LOCK.
// - Fakta HANYA dari bank terverifikasi (verified-campaign-facts.ts, tiap entri
//   menunjuk baris points-data.ts). Teks yang kepanjangan DIGANTI cadangan, tidak dipotong.
// - Palet cerah: ivory + champagne gold dominan, hijau segar hanya aksen garis/ikon kecil.
// ============================================================================

import type { LogoPosition, LogoStyle } from './card-library';
import type { CalendarSlotV2 } from './content-calendar-v2';
import { ARCHITECTURE_LOCK, type PovDef } from './pov-library';
import {
  FACT_LIMITS,
  selectCampaignFacts,
  type CampaignFact,
} from './verified-campaign-facts';

export type SpecialCampaignStyleId =
  | 'CAMPAIGN_3D_METRIC_COUPLE'
  | 'CAMPAIGN_NEWSPAPER_EDITORIAL'
  | 'CAMPAIGN_DYNAMIC_INVITE_FLOAT'
  | 'CAMPAIGN_LUXURY_SPEC_PHONE';

export const ALL_SPECIAL_CAMPAIGN_STYLES: SpecialCampaignStyleId[] = [
  'CAMPAIGN_3D_METRIC_COUPLE',
  'CAMPAIGN_NEWSPAPER_EDITORIAL',
  'CAMPAIGN_DYNAMIC_INVITE_FLOAT',
  'CAMPAIGN_LUXURY_SPEC_PHONE',
];

export type SpecialPaletteId = 'IVORY_GOLD_MORNING' | 'CHAMPAGNE_SUNRISE' | 'PEARL_SKY_GOLD';

interface SpecialPalette {
  id: SpecialPaletteId;
  label: string;
  /** Warna wash atas (hex) + deskripsi suasana langit */
  wash: string;
  sky: string;
}

export const SPECIAL_PALETTES: Record<SpecialPaletteId, SpecialPalette> = {
  IVORY_GOLD_MORNING: {
    id: 'IVORY_GOLD_MORNING',
    label: 'Ivory & Gold Morning',
    wash: '#FFF4D6',
    sky: 'clear bright morning sky',
  },
  CHAMPAGNE_SUNRISE: {
    id: 'CHAMPAGNE_SUNRISE',
    label: 'Champagne Sunrise',
    wash: '#FFE8C2',
    sky: 'soft warm champagne-peach sunrise sky',
  },
  PEARL_SKY_GOLD: {
    id: 'PEARL_SKY_GOLD',
    label: 'Pearl Sky & Gold',
    wash: '#EAF6FB',
    sky: 'luminous pearl-blue daylight sky with soft white clouds',
  },
};

const PALETTE_IDS = Object.keys(SPECIAL_PALETTES) as SpecialPaletteId[];

const PALETTE_TOKENS =
  'COLOR SYSTEM (bright, warm, luxurious — NOT dark): 60% dominant = ivory #FFF9EC / warm white #FFFDF6 / pearl-sky #EAF6FB; ' +
  '30% supporting = champagne gold #D4AF5F (highlight #F3DC9B, deep #B8893A); ' +
  '10% accent = fresh green #3FA66B used ONLY for hairlines, tiny icons and small dots (NEVER large green blocks, NO dark emerald, NO navy, NO black panels). ' +
  'Text color on light areas = warm charcoal #2E261B.';

const GRADIENT_RECIPE = (wash: string) =>
  `GRADIENT & COLOR CONTINUATION (seamless, no hard edges): a top-down ${wash} ivory-champagne wash — 92% opacity at 0-30% of height, 70% at 40%, fading smoothly to 0% by 62% — so the real photo emerges naturally below it. ` +
  'Add a soft radial warm-gold glow #FFE9A8 (55% at center fading to 0% at 55% radius) behind the main subject. ' +
  'Add a very light warm vignette #2E261B at 25% opacity only in the bottom 12% for footer legibility. ' +
  'Depth: one or two softly out-of-focus foreground leaf/plant edges at the corners; do NOT blur the whole background.';

const TEXT_RULES =
  'TEXT RULES (critical): render ONLY the quoted strings listed under TEXT STRINGS, each exactly once, spelled exactly as given, in Indonesian. ' +
  'NO other words, NO lorem ipsum, NO phone numbers, NO URLs, NO prices, NO invented logos, NO watermarks, NO extra badges. ' +
  'Keep generous margins (72px at 1080 width). Maximum 3 text size levels. Perfect crisp legible typography.';

const NO_AI_LOGO_CLAUSE =
  'STRICTLY NO brand logo or emblem drawn anywhere — the official logo is composited later into the empty bright header zone (top-left or top-center, kept clean).';

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/** Teks harus muat batas karakter; jika tidak, pakai cadangan. TIDAK PERNAH memotong di tengah kata. */
export function fitText(text: string | undefined, max: number, fallback: string): string {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t && t.length <= max ? t : fallback;
}

export function pickSpecialCampaignStyle(
  seed: string,
  excludeStyles?: SpecialCampaignStyleId[]
): SpecialCampaignStyleId {
  const excluded = new Set(excludeStyles || []);
  const ordered = [...ALL_SPECIAL_CAMPAIGN_STYLES].sort(
    (a, b) => stableHash(`${seed}:sp:${a}`) - stableHash(`${seed}:sp:${b}`)
  );
  return ordered.find((s) => !excluded.has(s)) || ordered[0];
}

export interface SpecialPosterBuildResult {
  styleId: SpecialCampaignStyleId;
  paletteId: SpecialPaletteId;
  prompt: string;
  logoPosition: LogoPosition;
  logoStyle: LogoStyle;
  allowSkyStretch: boolean;
  expectedText: string[];
  facts: { hero: CampaignFact; pills: CampaignFact[]; icons: CampaignFact[] };
}

const HEADLINE_FALLBACKS = [
  'Legalitas Jelas, Hati Tenang',
  'Waktunya Punya Rumah Sendiri',
  'Rumah Impian, Langkah Pasti',
];

export function buildSpecialCampaignPosterPrompt(params: {
  slot: CalendarSlotV2;
  styleId: SpecialCampaignStyleId;
  projectName: string;
  city: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  pov: PovDef;
  archRef: string;
  sanitizer: (text: string) => string;
}): SpecialPosterBuildResult {
  const { slot, styleId, projectName, city, pov, archRef, sanitizer } = params;
  const seed = slot.slotId;
  const paletteId = PALETTE_IDS[stableHash(`${seed}:pal:${styleId}`) % PALETTE_IDS.length];
  const palette = SPECIAL_PALETTES[paletteId];

  const fbHeadline = HEADLINE_FALLBACKS[stableHash(`${seed}:hl`) % HEADLINE_FALLBACKS.length];
  const headline = fitText(sanitizer(params.headline), FACT_LIMITS.headline, fbHeadline);
  const facts = selectCampaignFacts(slot.sourceLoveLetterPoints, seed, headline);
  const subline = fitText(sanitizer(params.subheadline), FACT_LIMITS.subhead, facts.hero.heroCaption || 'Legalitas Jelas');
  const cta = fitText(sanitizer(params.ctaText), FACT_LIMITS.cta, 'Jadwalkan Survei Sekarang');
  const heroBig = facts.hero.heroBig || facts.hero.value;
  const heroCaption = facts.hero.heroCaption || facts.hero.value;
  const pillStr = (f: CampaignFact) => `${f.label} | ${f.value}`;
  const projectUpper = projectName.toUpperCase();
  const footerLine = `${projectUpper} • ${city.toUpperCase()}`;

  const archBlock =
    `REFERENCE-FIRST ARCHITECTURE (mandatory): rebuild the real ${projectName} townhouse exactly from the attached architect render (${archRef}). ` +
    `${ARCHITECTURE_LOCK} ${pov.camera}`;

  const base = [
    'Bright luxury Indonesian real-estate campaign poster, vertical 3:4 (1080x1440), magazine-ad quality, airy and warm, high-converting.',
    PALETTE_TOKENS,
    GRADIENT_RECIPE(palette.wash),
    `Sky mood: ${palette.sky}.`,
    TEXT_RULES,
    NO_AI_LOGO_CLAUSE,
  ];

  if (styleId === 'CAMPAIGN_3D_METRIC_COUPLE') {
    const texts = [headline, heroCaption, heroBig, pillStr(facts.pills[0]), pillStr(facts.pills[1]), cta, footerLine];
    const prompt = [
      ...base,
      'BLUEPRINT = HERO NUMBER. Single focus: one giant fact number that the eye reads in half a second.',
      archBlock,
      'LAYOUT (percent of canvas height; text stack on the LEFT 54% width, subject on the RIGHT 46%):',
      '0-13%: clean bright empty header zone (top-left) reserved for the official logo.',
      `15-27%: headline "${headline}" — heavy geometric sans-serif (Poppins ExtraBold style), warm charcoal, 2 lines max, left-aligned.`,
      `29-33%: small caption "${heroCaption}" in medium-weight sans, charcoal.`,
      `33-50%: GIANT HERO "${heroBig}" — ultra-bold geometric sans, about 3x the headline size, filled with a champagne-gold metallic gradient (#F7E3A1 top to #C99A3E bottom), subtle 3D bevel and soft warm drop shadow.`,
      `52-62%: two stacked rounded pills (frosted ivory fill, 1px champagne-gold border, tiny fresh-green dot icon): "${pillStr(facts.pills[0])}" and "${pillStr(facts.pills[1])}".`,
      `64-72%: ONE solid champagne-gold rounded CTA button with warm-charcoal bold text "${cta}" (the only solid gold block).`,
      'SUBJECT (right 46%): a radiant young Indonesian married couple, 28-30yo, NO hijab, modern neat hair, ivory and soft-cream smart-casual linen, standing close and happy. They must be LARGE and dominant: occupy at least 58% of the canvas height (head tops at about 34% from top, feet near 96%), clearly bigger than the house door, natural scale, same warm daylight direction as the facade, soft contact shadow, gentle warm rim light. Both bodies fully visible, never tiny, never floating.',
      `BACKGROUND PHOTO: the real ${projectName} facade fills the lower 62% edge-to-edge in bright warm daylight, sharp and clean.`,
      `93-100%: bright ivory footer bar, thin champagne-gold top border and a hairline fresh-green accent, charcoal letters "${footerLine}".`,
      `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
    ].join(' ');
    return {
      styleId, paletteId, prompt,
      logoPosition: 'top-left', logoStyle: 'cardless_emerald', allowSkyStretch: false,
      expectedText: texts, facts,
    };
  }

  if (styleId === 'CAMPAIGN_NEWSPAPER_EDITORIAL') {
    const masthead = 'KABAR PROPERTI SOLO BARU';
    const dateLine = `${city}, Desember 2026`;
    const texts = [masthead, dateLine, headline, subline, pillStr(facts.pills[0]), cta, footerLine];
    const prompt = [
      ...base,
      'BLUEPRINT = CURIOSITY. Single focus: a news headline on a newspaper held in the hands. This is a pattern-interrupt ad.',
      'SCENE: a stylish Indonesian person (face hidden behind the paper; only both hands and forearms visible) holds a large broadsheet newspaper toward the camera. Their sleeves are a soft FRESH sage-green linen shirt (#8FBF9F, light and bright) echoing the brand accent. Background: a bright Japandi living room, creamy and warm, with strong soft bokeh blur (the newspaper is the only sharp object).',
      'LAYOUT (percent of canvas height):',
      '0-13%: bright cream header zone (top-center) reserved for the official logo, with a thin champagne-gold hairline under it.',
      `14-84%: the newspaper, crisp paper texture, subtle fold shadow. Masthead "${masthead}" in a high-contrast bold serif (Playfair Display style) between two thin fresh-green rules; date line "${dateLine}" small serif.`,
      `Front-page headline "${headline}" in large bold high-contrast serif, charcoal, then subheadline "${subline}" in regular serif.`,
      `Newspaper photograph (lower half of the paper): a happy young Indonesian couple (NO hijab) holding a house key, standing in front of the real ${projectName} townhouses, bright blue morning sky and pink tabebuia trees. ${archBlock}`,
      `86-93%: a thin ivory rounded pill with gold border and tiny green icon reading "${pillStr(facts.pills[0])}".`,
      `94-100%: bright ivory footer bar, champagne-gold top border, with CTA text "${cta}" and "${footerLine}".`,
      `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
    ].join(' ');
    return {
      styleId, paletteId, prompt,
      logoPosition: 'top-center', logoStyle: 'cardless_emerald', allowSkyStretch: false,
      expectedText: texts, facts,
    };
  }

  if (styleId === 'CAMPAIGN_DYNAMIC_INVITE_FLOAT') {
    const texts = [headline, heroBig, heroCaption, pillStr(facts.pills[0]), cta, footerLine];
    const prompt = [
      ...base,
      'BLUEPRINT = INVITATION. Single focus: a welcoming person reaching toward the viewer, with two floating fact badges.',
      archBlock,
      'LAYOUT (percent of canvas height):',
      '0-12%: clean bright header zone (top-left) reserved for the official logo.',
      `14-30%: headline "${headline}" centered, 2 lines, rounded geometric sans ExtraBold (Poppins style), warm charcoal on the ivory wash; key word may be gold.`,
      'SUBJECT (30-96%): an attractive Indonesian woman, 27yo, sleek shoulder-length dark-brown hair, NO hijab, warm cream blazer over ivory top, genuine radiant smile, wide-angle 24mm perspective, ONE open hand reaching toward the camera (hand slightly larger, inviting "come in"). Large: at least 50% of canvas height, centered, soft golden rim light, warm glow behind head.',
      `BADGES: two tilted (about 7 degrees, opposite directions) frosted-ivory rounded badges with thin champagne-gold borders and soft shadows floating at left and right of the subject at 52-66% height. Left badge: bold "${heroBig}" with small "${heroCaption}". Right badge: "${pillStr(facts.pills[0])}". Add one tiny out-of-focus decorative badge at the far edge for depth.`,
      `BACKGROUND: the real ${projectName} facade in the lower 45%, bright and sharp, blending upward into the ivory-champagne wash.`,
      `92-98%: frosted ivory glass capsule with gold rim, charcoal bold text "${cta}", small "${footerLine}" beneath inside the capsule area.`,
      `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
    ].join(' ');
    return {
      styleId, paletteId, prompt,
      logoPosition: 'top-left', logoStyle: 'cardless_emerald', allowSkyStretch: false,
      expectedText: texts, facts,
    };
  }

  // CAMPAIGN_LUXURY_SPEC_PHONE
  const specRows = facts.pills.slice(0, 3).map(pillStr);
  const iconLabels = facts.icons.slice(0, 4).map((f) => f.iconLabel);
  const texts = [headline, heroBig, heroCaption, ...specRows, ...iconLabels, city, cta, footerLine];
  const prompt = [
    ...base,
    'BLUEPRINT = CLEAR INFORMATION. Single focus: one neat spec panel; calm and uncluttered, never crowded.',
    archBlock,
    'LAYOUT (percent of canvas height):',
    '0-13%: clean bright header zone (top-left) reserved for the official logo.',
    `14-23%: title "${headline}" — heavy geometric sans ExtraBold, warm charcoal, left-aligned.`,
    `24-62%: ONE large frosted-ivory glass panel (rounded corners ~28px, 1px champagne-gold border, soft shadow, subtle backdrop blur) containing: top-left a gold chip with "${heroBig}" and caption "${heroCaption}"; two small white-framed polaroid photo thumbnails (architectural details, NO text on them) angled gently at the upper-right of the panel; three clean rows (medium-weight sans) "${specRows.join('", "')}" separated by hairline fresh-green dividers; and a row of four thin champagne-gold line icons with labels ${iconLabels.map((l) => `"${l}"`).join(', ')}.`,
    `BACKGROUND PHOTO (58-100%): the real ${projectName} townhouse row in bright warm daylight, sharp, with pink tabebuia trees.`,
    `FOREGROUND (bottom-right, overlapping the facade): a realistic hand holding a modern smartphone whose screen shows a clean map with a gold location pin and the text "${city}", plus a small gold rounded button reading "${cta}".`,
    `95-100%: bright ivory footer bar, champagne-gold top border, charcoal letters "${footerLine}".`,
    `TEXT STRINGS: ${texts.map((t) => `"${t}"`).join(', ')}.`,
  ].join(' ');
  return {
    styleId, paletteId, prompt,
    logoPosition: 'top-left', logoStyle: 'cardless_emerald', allowSkyStretch: false,
    expectedText: texts, facts,
  };
}
