// ============================================================================
// TYPOGRAPHY & URGENCY DIRECTOR (v7)
// Mengatur 5 sistem tipografi kelas agensi dengan rotasi anti-generik (poster 1
// & poster berikutnya wajib berbeda gaya tipografi/penataan teksnya) serta
// berlaku universal lintas Special Poster, Carousel Edukasi, Marketing Multi-POV,
// & Closing CTA Carousel.
// ============================================================================

import type { CampaignFact } from './verified-campaign-facts';

export type TypographyPresetId =
  | 'PEARL_GOLD_ITALIC_3D'
  | 'CHAMPAGNE_EXTRUDED_PILLS'
  | 'EDITORIAL_SERIF_MAGAZINE'
  | 'DYNAMIC_TILTED_GLASS'
  | 'ARCHITECTURAL_MINIMAL_GOLD';

export const ALL_TYPOGRAPHY_PRESETS: TypographyPresetId[] = [
  'PEARL_GOLD_ITALIC_3D',
  'CHAMPAGNE_EXTRUDED_PILLS',
  'EDITORIAL_SERIF_MAGAZINE',
  'DYNAMIC_TILTED_GLASS',
  'ARCHITECTURAL_MINIMAL_GOLD',
];

export interface TypographyPresetSpec {
  id: TypographyPresetId;
  label: string;
  headlineStyle: string;
  heroMetricStyle: string;
  /** Cara menata 2 fakta pendukung + urgensi + CTA (bukan 1 kalimat datar!). */
  buildMetricsAndUrgencyBlock: (params: {
    f1: CampaignFact;
    f2: CampaignFact;
    urgency: string;
    cta: string;
  }) => string;
  carouselCoverRule: string;
  closingCtaRule: string;
}

const fLabel = (f: CampaignFact) => f.label;
const fBig = (f: CampaignFact) => f.bigValue || f.heroBig || f.value;
const fUnit = (f: CampaignFact) => f.microUnit || '';

export const TYPOGRAPHY_PRESETS: Record<TypographyPresetId, TypographyPresetSpec> = {
  PEARL_GOLD_ITALIC_3D: {
    id: 'PEARL_GOLD_ITALIC_3D',
    label: 'Pearl-White 3D Gold-Bevel Italic + Split 2-Col Card',
    headlineStyle:
      'LARGE, ULTRA-BOLD tight-leading geometric sans-serif (Montserrat/Plus Jakarta Sans ExtraBold), crisp pure white with subtle deep shadow, 2 punchy lines, ZERO tiny subheadline beneath it.',
    heroMetricStyle:
      'MASSIVE ExtraBold ITALIC display numeral with luminous PEARL-WHITE face, gleaming 3D metallic gold bevel rim, and 2 tiny specular light glints for dynamic forward momentum.',
    buildMetricsAndUrgencyBlock: ({ f1, f2, urgency, cta }) =>
      `SPLIT 2-COLUMN FROSTED EMERALD METRIC CARD (one unified translucent dark-emerald glass card with rounded corners and a thin VERTICAL GOLD DIVIDER LINE in the center — 3:1 size contrast): ` +
      `LEFT COLUMN stacks small upright "${fLabel(f1)}" over HUGE Bold Italic "${fBig(f1)}"${fUnit(f1) ? ` with small "${fUnit(f1)}"` : ''}; ` +
      `RIGHT COLUMN stacks small upright "${fLabel(f2)}" over HUGE Bold Italic "${fBig(f2)}"${fUnit(f2) ? ` with small "${fUnit(f2)}"` : ''}. ` +
      `DUAL-TIER GOLD CONVERSION STACK directly beneath the card: ` +
      `(1) glowing metallic gold urgency ribbon with small stopwatch icon reading "${urgency}", ` +
      `(2) luminous metallic gold rounded CTA button with small calendar icon and right chevron ">" reading "${cta.toUpperCase()}".`,
    carouselCoverRule:
      'TYPOGRAPHY SYSTEM (Pearl-Gold Italic Contrast): bold tight-leading ExtraBold sans headline with the single strongest power word/number rendered in Pearl-White Italic with subtle gold glow (3:1 scale hierarchy, zero subheadline clutter).',
    closingCtaRule:
      'TYPOGRAPHY SYSTEM (Pearl-Gold Italic Conversion): commanding ExtraBold white headline, high-contrast Pearl-White & 3D Gold-Bevel focal metric, glowing gold urgency ribbon with stopwatch icon, and tracked all-caps gold CTA button with calendar icon & chevron ">".',
  },

  CHAMPAGNE_EXTRUDED_PILLS: {
    id: 'CHAMPAGNE_EXTRUDED_PILLS',
    label: 'Champagne Metallic 3D + Sculpted Emerald Pills',
    headlineStyle:
      'COMMANDING Bold geometric sans-serif (Poppins Bold), pure crisp white, tight balanced 2 lines, ZERO small subheadline beneath it.',
    heroMetricStyle:
      'MASSIVE 3D extruded champagne-gold metallic numeral (#F7E3A1 to #C99A3E) with thick specular bevel and deep soft shadow.',
    buildMetricsAndUrgencyBlock: ({ f1, f2, urgency, cta }) =>
      `SCULPTED METRIC BADGES (3:1 weight contrast inside dark-emerald glass pills with gleaming gold borders): ` +
      `Pill 1 shows small "${fLabel(f1)}" beside bold larger "${fBig(f1)}"${fUnit(f1) ? ` (${fUnit(f1)})` : ''}; ` +
      `Pill 2 shows small "${fLabel(f2)}" beside bold larger "${fBig(f2)}"${fUnit(f2) ? ` (${fUnit(f2)})` : ''}. ` +
      `URGENCY & CTA: subtle champagne-gold urgency tag "${urgency}" directly above one solid luminous metallic gold CTA pill with arrow icon reading "${cta}".`,
    carouselCoverRule:
      'TYPOGRAPHY SYSTEM (Champagne Gold Accent): crisp bold geometric sans headline with key emotional/numeric phrase highlighted in luminous champagne gold, generous clean margins.',
    closingCtaRule:
      'TYPOGRAPHY SYSTEM (Champagne Extruded Prestige): bold white headline, extruded metallic gold focal offer, sculpted dark-emerald gold-rimmed proof pills, and solid gold CTA button.',
  },

  EDITORIAL_SERIF_MAGAZINE: {
    id: 'EDITORIAL_SERIF_MAGAZINE',
    label: 'High-Contrast Editorial Serif & Italic Emphasis',
    headlineStyle:
      'HIGH-CONTRAST editorial Bold Serif (Playfair Display / Cormorant style) with tight kerning and refined italic emphasis on the most important 1-2 words, ZERO small subheadline clutter.',
    heroMetricStyle:
      'SCULPTURAL high-contrast serif/display numeral in gleaming champagne gold with crisp hairline rules framing it.',
    buildMetricsAndUrgencyBlock: ({ f1, f2, urgency, cta }) =>
      `EDITORIAL METRIC STRIP (refined magazine hierarchy with thin gold dividers): ` +
      `"${fLabel(f1)}" paired with large bold "${fBig(f1)}"${fUnit(f1) ? ` ${fUnit(f1)}` : ''} | ` +
      `"${fLabel(f2)}" paired with large bold "${fBig(f2)}"${fUnit(f2) ? ` ${fUnit(f2)}` : ''}. ` +
      `URGENCY & CTA: crisp gold-bordered urgency badge "${urgency}" above a sleek deep-emerald-and-gold CTA button "${cta}".`,
    carouselCoverRule:
      'TYPOGRAPHY SYSTEM (Editorial Magazine Serif): high-contrast bold serif headline with italic emphasis on the key hook phrase, Architectural Digest magazine elegance.',
    closingCtaRule:
      'TYPOGRAPHY SYSTEM (Editorial Serif Luxury): high-contrast bold serif headline with italic emphasis, refined hairline-framed proof metrics, urgency tag, and gleaming gold CTA.',
  },

  DYNAMIC_TILTED_GLASS: {
    id: 'DYNAMIC_TILTED_GLASS',
    label: 'Energetic Tilted Display + 3D Floating Numeral Cards',
    headlineStyle:
      'ENERGETIC Plus Jakarta Sans ExtraBold with a subtle dynamic upward tilt (3-5 degrees), crisp white with layered depth shadow, ZERO small subheadline beneath it.',
    heroMetricStyle:
      'OVERSIZED Bold Italic metallic gold numeral inside a tilted translucent emerald-gold glass card.',
    buildMetricsAndUrgencyBlock: ({ f1, f2, urgency, cta }) =>
      `FLOATING 3D GLASS METRIC CARDS (tilted gently in opposite directions, 3:1 number-to-label scale): ` +
      `Left card highlights huge bold "${fBig(f1)}" with small "${fLabel(f1)}"${fUnit(f1) ? ` · ${fUnit(f1)}` : ''}; ` +
      `Right card highlights huge bold "${fBig(f2)}" with small "${fLabel(f2)}"${fUnit(f2) ? ` · ${fUnit(f2)}` : ''}. ` +
      `URGENCY & CTA: glowing gold urgency pill "${urgency}" and bold gold CTA button "${cta}".`,
    carouselCoverRule:
      'TYPOGRAPHY SYSTEM (Dynamic Modern Display): bold slightly angled geometric sans headline with punchy gold highlight word and crisp shadow separation.',
    closingCtaRule:
      'TYPOGRAPHY SYSTEM (Dynamic 3D Display): bold energetic headline, floating glass numeral badges with 3:1 size contrast, glowing urgency pill, and gold CTA button.',
  },

  ARCHITECTURAL_MINIMAL_GOLD: {
    id: 'ARCHITECTURAL_MINIMAL_GOLD',
    label: 'Architectural Minimalist + Tracked Gold Hierarchy',
    headlineStyle:
      'ARCHITECTURAL ultra-clean Bold Sans with crisp tight tracking, strong pure contrast, ZERO filler subheadline.',
    heroMetricStyle:
      'SHARP architectural geometric display numeral in bright metallic gold with clean precision bevel and thin emerald-gold accent rule.',
    buildMetricsAndUrgencyBlock: ({ f1, f2, urgency, cta }) =>
      `CLEAN ARCHITECTURAL SPEC GRID (2 crisp columns separated by a hairline gold rule): ` +
      `Col 1: small uppercase "${fLabel(f1)}" over bold large "${fBig(f1)}"${fUnit(f1) ? ` ${fUnit(f1)}` : ''}; ` +
      `Col 2: small uppercase "${fLabel(f2)}" over bold large "${fBig(f2)}"${fUnit(f2) ? ` ${fUnit(f2)}` : ''}. ` +
      `URGENCY & CTA: sharp gold urgency bar "${urgency}" above a clean all-caps tracked gold CTA "${cta.toUpperCase()} >".`,
    carouselCoverRule:
      'TYPOGRAPHY SYSTEM (Architectural Minimalist): crisp tracked uppercase micro-kicker above a bold high-contrast architectural sans headline, clean Swiss-luxury spacing.',
    closingCtaRule:
      'TYPOGRAPHY SYSTEM (Architectural Minimalist Luxury): sharp bold sans headline, 2-column hairline-divided metric block (3:1 scale), urgency bar, and tracked all-caps gold CTA.',
  },
};

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/**
 * Memilih 1 dari 5 sistem tipografi dengan anti-repeat agar poster 1 & poster berikutnya
 * selalu terasa beda namun tetap satu kelas agensi The Park Townhouse.
 */
export function pickTypographyPreset(params: {
  seed: string;
  preferred?: TypographyPresetId[];
  forcePreset?: TypographyPresetId;
  excludePresets?: TypographyPresetId[];
}): TypographyPresetSpec {
  const { seed, preferred, forcePreset, excludePresets } = params;
  if (forcePreset && TYPOGRAPHY_PRESETS[forcePreset]) {
    return TYPOGRAPHY_PRESETS[forcePreset];
  }
  const excluded = new Set(excludePresets || []);
  const pool = (preferred && preferred.length > 0 ? preferred : ALL_TYPOGRAPHY_PRESETS).filter(
    (id) => !excluded.has(id)
  );
  const finalPool = pool.length > 0 ? pool : ALL_TYPOGRAPHY_PRESETS;
  const chosenId = finalPool[stableHash(`${seed}:typo`) % finalPool.length];
  return TYPOGRAPHY_PRESETS[chosenId];
}
