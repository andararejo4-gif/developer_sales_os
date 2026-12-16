// ============================================================================
// SPECIAL SINGLE-POSTER CAMPAIGN ENGINE (3:4 LUXURY VARIATIONS)
// Variasi khusus (~50% rotasi bergantian dengan Gaya Utama Cardless/Card Megah)
// untuk slot Single Poster Marketing / BOFU (non-carousel).
//
// 4 Blueprint Terkurasi (di-upgrade ke kelas Luxury Modern The Park Townhouse):
//   1. CAMPAIGN_3D_METRIC_COUPLE      — Giant 3D metallic hero metric + pasangan bahagia + info pills
//   2. CAMPAIGN_NEWSPAPER_EDITORIAL   — Tangan pegang koran front-page + Header/Footer Emerald-Gold megah
//   3. CAMPAIGN_DYNAMIC_INVITE_FLOAT  — Wanita modern ulurkan tangan ke kamera + 3D frosted glass tiles melayang
//   4. CAMPAIGN_LUXURY_SPEC_PHONE     — Glass spec card + 2 polaroid rapi + tangan pegang iPhone pin lokasi
//
// ATURAN MUTLAK:
// - 100% Reference-First: SETIAP blueprint WAJIB mengunci foto referensi rv2-*.jpg asli + ARCHITECTURE_LOCK!
// - Zero-Hallucination: semua angka & keunggulan diambil hanya dari 99 Surat Cinta / fakta terverifikasi.
// - Karakter manusia: Indonesia modern, photogenic, natural, NON-HIJAB.
// - Logo resmi PNG The Park Townhouse ditempel via poster-composer.py di LOGO SAFE ZONE atas (zero AI logo).
// ============================================================================

import type { LogoPosition, LogoStyle } from './card-library';
import type { CalendarSlotV2, LoveLetterPointRef } from './content-calendar-v2';
import { ARCHITECTURE_LOCK, type PovDef } from './pov-library';
import { MASTER_HEAD, MASTER_TAIL } from './visual-bible';
import { TYPO_RULE } from './poster-engine';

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

export type SpecialPaletteId =
  | 'ROYAL_EMERALD_GOLD'
  | 'MIDNIGHT_NAVY_IVORY'
  | 'WARM_ESPRESSO_CHAMPAGNE'
  | 'NORDIC_SAGE_IVORY';

interface SpecialPalette {
  id: SpecialPaletteId;
  label: string;
  washDesc: string;
  pillDesc: string;
  ctaDesc: string;
  footerDesc: string;
  darkTop: boolean;
}

export const SPECIAL_PALETTES: Record<SpecialPaletteId, SpecialPalette> = {
  ROYAL_EMERALD_GOLD: {
    id: 'ROYAL_EMERALD_GOLD',
    label: 'Royal Emerald & Champagne Gold',
    washDesc: 'rich royal emerald (#0D3B2E) top-down atmospheric luxury gradient wash fading transparently into the real sunlit townhouse facade below',
    pillDesc: 'sleek frosted royal-emerald and warm ivory rounded pill badges with crisp hairline champagne-gold trim',
    ctaDesc: 'high-contrast brushed champagne-gold pill button with bold deep-emerald text',
    footerDesc: 'sculpted deep royal-emerald luxury footer arch with double-bevel brushed champagne-gold border and crisp ivory text',
    darkTop: true,
  },
  MIDNIGHT_NAVY_IVORY: {
    id: 'MIDNIGHT_NAVY_IVORY',
    label: 'Midnight Navy & Warm Ivory',
    washDesc: 'deep midnight architectural navy (#0E223D) top-down atmospheric gradient wash melting seamlessly into the sunlit townhouse facade below',
    pillDesc: 'refined frosted navy-glass and pure white two-tone structured info pills with slim silver-gold border',
    ctaDesc: 'vibrant warm amber-gold CTA pill button with bold deep-navy text',
    footerDesc: 'sculpted midnight-navy luxury footer strip with brushed gold hairline trim and crisp white typography',
    darkTop: true,
  },
  WARM_ESPRESSO_CHAMPAGNE: {
    id: 'WARM_ESPRESSO_CHAMPAGNE',
    label: 'Warm Espresso & Champagne Gold',
    washDesc: 'warm luxury espresso-bronze (#2B2118) atmospheric top-left gradient wash blending smoothly into golden-hour townhouse architecture',
    pillDesc: 'translucent warm champagne-ivory glass pills with fine bronze-gold hairline borders',
    ctaDesc: 'rich metallic champagne-gold pill button with deep espresso text',
    footerDesc: 'sculpted dark espresso-bronze footer bar with brushed champagne-gold bevel frame and warm ivory text',
    darkTop: true,
  },
  NORDIC_SAGE_IVORY: {
    id: 'NORDIC_SAGE_IVORY',
    label: 'Nordic Sage & Luminous Ivory',
    washDesc: 'airy luminous warm ivory-sage sky atmosphere with soft clean daylight clarity over the townhouse architecture',
    pillDesc: 'translucent frosted-ivory glass cards with crisp deep-emerald typography and thin champagne-gold outline',
    ctaDesc: 'deep royal-emerald pill button with luminous champagne-gold text',
    footerDesc: 'grand royal-emerald sculpted footer bar with brushed champagne-gold double-bevel frame and crisp ivory contact text',
    darkTop: false,
  },
};

const PALETTE_IDS = Object.keys(SPECIAL_PALETTES) as SpecialPaletteId[];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export interface VerifiedCampaignFacts {
  heroValue: string;
  heroPrefix: string;
  heroSuffix: string;
  infoPills: Array<{ label: string; value: string }>;
  facilityIcons: Array<{ icon: string; label: string }>;
}

const VERIFIED_HERO_METRICS: Array<{ prefix: string; value: string; suffix: string }> = [
  { prefix: 'Cash Bertahap', value: '24 BLN', suffix: 'Tanpa Ribet' },
  { prefix: 'Akses Mall Solo Baru', value: '12 MNT', suffix: 'The Park & Pakuwon' },
  { prefix: 'Townhouse Japandi', value: '2 LANTAI', suffix: 'Siap Huni' },
  { prefix: 'Legalitas Aman', value: 'SHM', suffix: 'Pecah & PBG Resmi' },
  { prefix: 'Jalan Cluster Lega', value: 'ROW 7M', suffix: 'One-Gate 24 Jam' },
];

/**
 * Ekstrak metrik & poin keunggulan 100% TERVERIFIKASI dari 99 Surat Cinta / fakta resmi proyek.
 * ZERO halusinasi angka promo (tidak pernah mengeluarkan 0 DP, bunga fiktif, atau cicilan 1 jutaan).
 */
export function extractVerifiedCampaignFacts(
  points: LoveLetterPointRef[],
  seed: string,
  sanitizer: (text: string) => string
): VerifiedCampaignFacts {
  const joined = points.map((p) => `${p.title} ${p.copy}`).join(' ').toLowerCase();
  let hero = VERIFIED_HERO_METRICS[stableHash(`${seed}:hero`) % VERIFIED_HERO_METRICS.length];
  if (/24\s*bulan|tempo\s*24|cicil\s*24/.test(joined)) {
    hero = VERIFIED_HERO_METRICS[0];
  } else if (/12\s*menit|the park mall|pakuwon/.test(joined)) {
    hero = VERIFIED_HERO_METRICS[1];
  } else if (/shm|pbg|sertifikat|pecah/.test(joined)) {
    hero = VERIFIED_HERO_METRICS[3];
  } else if (/row\s*7|one-gate|jalan/.test(joined)) {
    hero = VERIFIED_HERO_METRICS[4];
  }

  const defaultPills = [
    { label: 'Legalitas', value: 'SHM Pecah & PBG' },
    { label: 'Skema Bayar', value: 'Tempo 24 Bln / KPR' },
    { label: 'Keamanan', value: 'One-Gate 24 Jam' },
  ];

  const infoPills =
    points.length >= 2
      ? points.slice(0, 3).map((p, i) => ({
          label: sanitizer(p.category || defaultPills[i % defaultPills.length].label).slice(0, 18),
          value: sanitizer(p.title.split(/[:–—]/)[0].trim() || defaultPills[i % defaultPills.length].value).slice(0, 24),
        }))
      : defaultPills;

  const facilityIcons = [
    { icon: 'shield', label: 'SHM & PBG' },
    { icon: 'home', label: '2 Lantai Japandi' },
    { icon: 'lock', label: 'One-Gate 24 Jam' },
    { icon: 'map-pin', label: '12 Mnt Solo Baru' },
  ];

  return {
    heroPrefix: hero.prefix,
    heroValue: hero.value,
    heroSuffix: hero.suffix,
    infoPills,
    facilityIcons,
  };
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
}

const NO_AI_LOGO_CLAUSE =
  'STRICTLY NO AI-drawn brand logo, emblem, crest, or watermark anywhere on the image — the official PNG brand logo will be composited separately into the reserved top LOGO SAFE ZONE.';

/**
 * Bangun prompt 3:4 untuk salah satu dari 4 Special Campaign Poster Styles.
 * WAJIB menerima `archRef` (rv2-*.jpg) + `pov` agar arsitektur 100% sesuai The Park Townhouse!
 */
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
  const { slot, styleId, projectName, city, headline, subheadline, ctaText, pov, archRef, sanitizer } = params;
  const facts = extractVerifiedCampaignFacts(slot.sourceLoveLetterPoints, slot.slotId, sanitizer);
  const paletteId = PALETTE_IDS[stableHash(`${slot.slotId}:pal:${styleId}`) % PALETTE_IDS.length];
  const palette = SPECIAL_PALETTES[paletteId];

  const cleanHeadline = sanitizer(headline).slice(0, 42);
  const cleanSub = sanitizer(subheadline).slice(0, 56);
  const cleanCta = sanitizer(ctaText || `JADWALKAN SURVEI ${projectName.toUpperCase()}`).slice(0, 38);
  const pillTextSummary = facts.infoPills.map((p) => `"${p.label}: ${p.value}"`).join(', ');
  const archLockBlock = `STRICT REFERENCE-FIRST ARCHITECTURE LOCK (MANDATORY): elevate directly from the attached real architect render (${archRef}) of ${projectName}. ${ARCHITECTURE_LOCK} ${pov.camera}`;

  if (styleId === 'CAMPAIGN_3D_METRIC_COUPLE') {
    const logoStyle: LogoStyle = palette.darkTop ? 'cardless_white' : 'cardless_emerald';
    const prompt = [
      MASTER_HEAD,
      `High-converting 3:4 vertical luxury Indonesian real estate campaign poster for ${projectName} (${city}) — 3-Layer Depth Composition.`,
      archLockBlock,
      `BACKGROUND & ATMOSPHERIC WASH: place the exact sunlit ${projectName} Japandi townhouse facade across the middle-to-lower backdrop, overlaid smoothly from the top-left with a ${palette.washDesc} so all typography on the upper-left has ultra-crisp legibility.`,
      'TOP LOGO SAFE ZONE (top 16%): keep top-center / top-left completely clean and unobstructed for the official PNG brand logo.',
      'FOREGROUND SUBJECT (lower-right 44%, natural scale & matched lighting): an attractive, radiant young Indonesian married couple (28-30yo, NO hijab, modern sleek hair, dressed in refined crisp ivory/cream smart-casual linen) standing joyfully hand-in-hand looking warmly ahead in front of the townhouse.',
      `LEFT 54% VERTICAL CAMPAIGN STACK (cleanly below top 17% safe zone, NEVER overlapping the couple):`,
      `- Bold crisp white sans-serif headline: "${cleanHeadline}".`,
      `- GIANT 3D METALLIC CHAMPAGNE-SILVER HERO CALLOUT (focal point catching the eye in 0.5s): small label "${facts.heroPrefix}" beside massive sculpted 3D bevelled letters "${facts.heroValue}" with crisp subtitle "${facts.heroSuffix}".`,
      `- Directly below, 2 sleek structured ${palette.pillDesc} displaying ${facts.infoPills.slice(0, 2).map((p) => `"${p.label} | ${p.value}"`).join(' and ')}.`,
      `- High-contrast ${palette.ctaDesc} reading "${cleanCta}".`,
      `LUXURY FOOTER (bottom 7%): ${palette.footerDesc} reading "${projectName.toUpperCase()} • ${city.toUpperCase()}".`,
      NO_AI_LOGO_CLAUSE,
      MASTER_TAIL,
      TYPO_RULE,
    ].join(' ');

    return {
      styleId,
      paletteId,
      prompt,
      logoPosition: 'top-left',
      logoStyle,
      allowSkyStretch: false,
      expectedText: [cleanHeadline, facts.heroValue, cleanCta],
    };
  }

  if (styleId === 'CAMPAIGN_NEWSPAPER_EDITORIAL') {
    const prompt = [
      MASTER_HEAD,
      `Viral 3:4 vertical luxury editorial "Front-Page Newspaper" real estate poster for ${projectName} (${city}).`,
      archLockBlock,
      'SCENE COMPOSITION: a stylish Indonesian person (hands and forearms neatly visible in a sage/cream linen shirt, face hidden behind the paper) holding up a crisp luxury matte broadsheet newspaper in a bright sunlit Japandi minimalist living room with soft natural bokeh (~10% subtle background blur).',
      'TOP HEADER (top 15%, GRAND & CLEAN): airy luminous upper background cleanly reserved as LOGO SAFE ZONE (top-center) with a subtle horizontal brushed champagne-gold hairline accent framing the top edge — NO boxy flat green sticker.',
      'NEWSPAPER FRONT PAGE (center 68% of canvas, crisp realistic paper texture & subtle fold shadow):',
      `- Classic luxury newspaper masthead top rule with refined serif date line "${city}, Desember 2026" (NO fake AI logo inside the masthead).`,
      `- Bold high-impact black editorial serif front-page headline: "${cleanHeadline}" with crisp subtitle "${cleanSub}".`,
      `- MAIN NEWSPAPER PHOTOGRAPH (occupying lower 52% of the newspaper page): a joyful young Indonesian couple (28yo, NO hijab, stylish cream/olive outfits, woman happily holding up a house key) standing in front of the EXACT real ${projectName} Japandi townhouse facade from the attached reference photo (${archRef}) with bright blue sky and pink tabebuia trees.`,
      '- Clean minimalist newspaper column divider lines neatly below the photo.',
      `GRAND LUXURY FOOTER (bottom 10%, FAR MORE LUXURIOUS than a flat pill): ${palette.footerDesc} with sleek gold-embossed icons reading "${cleanCta} • ${city}".`,
      NO_AI_LOGO_CLAUSE,
      MASTER_TAIL,
      TYPO_RULE,
    ].join(' ');

    return {
      styleId,
      paletteId,
      prompt,
      logoPosition: 'top-center',
      logoStyle: 'cardless_emerald',
      allowSkyStretch: false,
      expectedText: [cleanHeadline, cleanCta],
    };
  }

  if (styleId === 'CAMPAIGN_DYNAMIC_INVITE_FLOAT') {
    const logoStyle: LogoStyle = palette.darkTop ? 'cardless_white' : 'cardless_emerald';
    const prompt = [
      MASTER_HEAD,
      `Ultra-modern 3:4 vertical dynamic-perspective luxury real estate campaign poster for ${projectName} (${city}).`,
      archLockBlock,
      `BACKGROUND & UPPER GLOW: exact sunlit ${projectName} Japandi townhouse row from the attached reference (${archRef}) spanning the lower 45% of the frame, seamlessly blending upward into a luminous ${palette.washDesc}.`,
      'TOP LOGO SAFE ZONE (top 16%): keep top-left completely clean and unobstructed for the official PNG brand logo; subtle crisp hashtag "#TheParkTownhouse" at top-right.',
      'DYNAMIC 3D FOREGROUND SUBJECT (center-lower): an attractive, charismatic young Indonesian woman (27yo, sleek shoulder-length dark brown hair, NO hijab, wearing a refined tailored warm-cream/champagne blazer over an ivory top, radiant genuine smile) reaching one open hand forward toward the camera in an inviting "welcome home" wide-angle 24mm perspective.',
      `UPPER HEADLINE (below top 17% safe zone, dynamic slight editorial tilt): bold crisp white sans-serif headline "${cleanHeadline}" with clean subtitle "${cleanSub}".`,
      `3D FLOATING GLASS INFO TILES (2 tilted translucent frosted-emerald & brushed-gold glass cards floating naturally on the left and right of the woman with subtle depth-of-field parallax, plus 1 softly blurred tiny decorative accent tile at the far edge for cinematic 3D depth): left glass tile displaying bold "${facts.heroValue}" ("${facts.heroPrefix}"), right glass tile displaying "${facts.infoPills[0]?.value || 'SHM Pecah & PBG'}".`,
      `MODERN FROSTED GLASS FOOTER PILL (bottom 7%): sleek translucent frosted-white glass capsule with subtle champagne-gold rim and crisp deep-emerald text reading "${cleanCta} • ${city}".`,
      NO_AI_LOGO_CLAUSE,
      MASTER_TAIL,
      TYPO_RULE,
    ].join(' ');

    return {
      styleId,
      paletteId,
      prompt,
      logoPosition: 'top-left',
      logoStyle,
      allowSkyStretch: false,
      expectedText: [cleanHeadline, facts.heroValue, cleanCta],
    };
  }

  // 4. CAMPAIGN_LUXURY_SPEC_PHONE (Ref 4 Hegar Sari upgraded to Ultra-Modern Luxury Spec Sheet + Polaroid + iPhone CTA)
  const prompt = [
    MASTER_HEAD,
    `Ultra-modern 3:4 vertical informative luxury real estate spec-sheet poster for ${projectName} (${city}) — Architectural Clarity + Interactive Smartphone CTA.`,
    archLockBlock,
    `BACKGROUND: bright luminous morning sky across the upper 52% transitioning cleanly into the exact sunlit ${projectName} Japandi 2-story townhouse facade from the attached reference (${archRef}) filling the lower 45% edge-to-edge with parked car and blooming pink tabebuia trees.`,
    'TOP LOGO SAFE ZONE (top 15%): keep top-left and top-center completely clean and bright for the official PNG brand logo.',
    'CENTER-UPPER LUXURY GLASS SPEC BOARD (spanning 18%..58% vertically, leaving generous breathing room — NEVER cluttered): a sculpted translucent frosted-ivory & subtle royal-emerald glass architectural card with crisp brushed champagne-gold double-hairline border containing:',
    `- Bold luxury title "${cleanHeadline}" paired with hero badge "${facts.heroValue} • ${facts.heroPrefix}".`,
    `- 2 neat mini polaroid architectural detail thumbnails slightly angled at the upper-left corner of the glass board (white thin frames, crisp drop shadows, never covering text).`,
    `- Clean 2-column bullet summary of verified advantages: ${pillTextSummary}.`,
    `- Clean 4-column minimalist gold-line facility icon row: ${facts.facilityIcons.map((f) => `"${f.label}"`).join(' | ')}.`,
    `INTERACTIVE FOREGROUND SMARTPHONE (lower-right corner, overlapping the right edge of the facade cleanly): a realistic hand holding a sleek modern bezel-less smartphone displaying a crisp map pin "${city}" and glowing emerald CTA callout "${cleanCta}".`,
    `LUXURY FOOTER STRIP (bottom 6%): ${palette.footerDesc} reading "${projectName.toUpperCase()} • ${city.toUpperCase()}".`,
    NO_AI_LOGO_CLAUSE,
    MASTER_TAIL,
    TYPO_RULE,
  ].join(' ');

  return {
    styleId,
    paletteId,
    prompt,
    logoPosition: 'top-left',
    logoStyle: 'cardless_emerald',
    allowSkyStretch: false,
    expectedText: [cleanHeadline, facts.heroValue, cleanCta],
  };
}
