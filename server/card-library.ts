// ============================================================================
// CARD LIBRARY — Variasi tampilan teks & card adaptif.
// Jika background bersih & kontras aman -> TANPA card (editorial / hero metric).
// Jika background padat/gelap -> DENGAN card (emerald panel / side glass / pills).
// ============================================================================

import type { PovDef, SkyZone } from './pov-library';

export type CardMode = 'cardless' | 'light' | 'card';

export interface CardStyleDef {
  id: string;
  label: string;
  mode: CardMode;
  /** Apakah butuh background bersih agar teks langsung terbaca tanpa card. */
  requiresCleanBg: boolean;
  /** Cocok untuk slide peran apa. */
  roles: Array<'cover' | 'content' | 'banner'>;
}

export const CARD_STYLES: Record<string, CardStyleDef> = {
  EDITORIAL_OPEN: {
    id: 'EDITORIAL_OPEN',
    label: 'Editorial terbuka tanpa card (acuan peta 3 cluster)',
    mode: 'cardless',
    requiresCleanBg: true,
    roles: ['cover', 'content'],
  },
  HERO_METRIC_OPEN: {
    id: 'HERO_METRIC_OPEN',
    label: 'Hero tipografi emas + script tanpa card (acuan 1.png)',
    mode: 'cardless',
    requiresCleanBg: true,
    roles: ['cover', 'banner'],
  },
  FLOATING_PILLS: {
    id: 'FLOATING_PILLS',
    label: 'Pill tipis melayang tanpa panel besar',
    mode: 'light',
    requiresCleanBg: false,
    roles: ['content', 'cover'],
  },
  SIDE_GLASS_STACK: {
    id: 'SIDE_GLASS_STACK',
    label: 'Tumpukan chip kaca emerald di sisi aman',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['content'],
  },
  BOTTOM_EMERALD_CARD: {
    id: 'BOTTOM_EMERALD_CARD',
    label: 'Panel emerald-emas elegan di bawah (acuan karousel revisi)',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['content', 'banner'],
  },
};

export type CardStyleId = keyof typeof CARD_STYLES;

function skyPositionPhrase(skyZone: SkyZone): string {
  switch (skyZone) {
    case 'top-left':
      return 'left-aligned inside the open upper-left sky pocket (18-42% height, 6-68% width), never overlapping the taller right roof';
    case 'top-right':
      return 'right-aligned inside the open upper-right sky pocket (18-42% height, 32-94% width)';
    case 'interior-top':
      return 'cleanly placed in the calm upper wall/ceiling band (16-34% height, 8-92% width) with soft readability shadow';
    default:
      return 'centred inside the wide open sky (18-37% height, 10-90% width), never touching the roofs';
  }
}

export interface CardPromptInput {
  cardId: CardStyleId;
  pov: PovDef;
  headline1: string;
  headline2: string;
  subline?: string;
  inkRule: string;
  materialDesc: string;
  panelShapeDesc: string;
  iconStyleDesc: string;
  ornamentDesc: string;
  points?: Array<{ icon: string; title: string; sub: string }>;
  footerText?: string;
  goldBar?: { small: string; big: string } | null;
}

/**
 * Bangun blok instruksi komposisi + tipografi + card (atau tanpa card) sesuai POV & CardStyle.
 */
export function buildCardPromptBlock(input: CardPromptInput): string[] {
  const {
    cardId,
    pov,
    headline1,
    headline2,
    subline,
    inkRule,
    materialDesc,
    panelShapeDesc,
    iconStyleDesc,
    ornamentDesc,
    points = [],
    footerText,
    goldBar,
  } = input;

  const pos = skyPositionPhrase(pov.skyZone);
  const featStr = points
    .map((p, i) => `${i + 1}) icon: ${p.icon}, title "${p.title}", sub-line "${p.sub}"`)
    .join('; ');

  if (cardId === 'EDITORIAL_OPEN') {
    const lines = [
      `COMPOSITION (clean cardless editorial): 0-15% ABSOLUTELY EMPTY open sky for logo (no text, no box, no leaves in centre); headline ${pos}; architecture/scene fills the lower 58% unobstructed; NO heavy box or opaque panel behind the headline.`,
      `- HEADLINE (cardless editorial serif, Playfair Display bold, clean crisp contrast directly on the luminous sky): line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}.`,
    ];
    if (subline) {
      lines.push(`- SUB-LINE directly under headline (no box, clean medium sans-serif with subtle drop shadow): "${subline}".`);
    }
    if (points.length > 0) {
      lines.push(
        `- MINIMAL FLOATING CALLOUTS near the bottom edge (82-95% height): ${points.length} ultra-clean slim translucent ivory/emerald capsules in one horizontal row, no giant card box: ${featStr}.`
      );
    } else if (footerText) {
      lines.push(`- FOOTER near bottom (91-96% height): small refined wide-spaced gold capitals "${footerText}" with subtle dark shadow, no heavy box.`);
    }
    return lines;
  }

  if (cardId === 'HERO_METRIC_OPEN') {
    const lines = [
      `COMPOSITION (cardless hero magazine poster): 0-15% ABSOLUTELY EMPTY sky for open logo; hero headline ${pos}; grand diagonal townhouse row fills the lower-right to lower-left cleanly without a heavy bottom card.`,
      `- HERO DISPLAY HEADLINE: line 1 "${headline1}" in large gleaming champagne-gold serif with subtle metallic bevel and soft shadow, line 2 "${headline2}" in warm expressive calligraphic script / contrasting bold serif; directly over the clean sky (NO opaque box behind text).`,
    ];
    if (subline) {
      lines.push(`- RIBBON TAG above or below headline: one compact brushed-gold metallic pill with dark-emerald bold text "${subline}".`);
    }
    if (goldBar) {
      lines.push(`- ACCENT OFFER BADGE (bottom-left or under headline): sleek bevelled champagne-gold pill with dark-emerald text "${goldBar.small} ${goldBar.big}".`);
    }
    if (footerText) {
      lines.push(`- FOOTER at 92-96%: subtle crisp text "${footerText}".`);
    }
    return lines;
  }

  if (cardId === 'FLOATING_PILLS') {
    const lines = [
      `COMPOSITION (light floating pills): 0-15% ABSOLUTELY EMPTY headroom for logo; headline ${pos}; main scene occupies 36-80%; 80-95% light floating capsules with breathing room between them (no single heavy wall-to-wall box).`,
      `- HEADLINE, two stacked lines, bold high-contrast Playfair Display serif: line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}. Under line 2 a fine hand-brushed gold stroke.`,
    ];
    if (points.length > 0) {
      lines.push(
        `- FLOATING PILLS (80-95% height): ${points.length} separate sleek rounded pills side-by-side with clear gaps, surface ${materialDesc}, fine champagne-gold 1px rim, each with ${iconStyleDesc} and crisp ivory text: ${featStr}.`
      );
    } else if (subline) {
      lines.push(`- FLOATING RIBBON: slim glossy dark-emerald capsule with gold border, italic ivory serif "${subline}".`);
    }
    if (footerText) {
      lines.push(`- FOOTER (93-97%): tiny gold wide-spaced capitals "${footerText}".`);
    }
    return lines;
  }

  if (cardId === 'SIDE_GLASS_STACK') {
    const side = pov.skyZone === 'top-right' ? 'right' : 'left';
    const lines = [
      `COMPOSITION (asymmetric side glass stack): 0-15% ABSOLUTELY EMPTY headroom for logo; headline ${pos}; ${points.length || 2} compact frosted emerald-glass chips stacked neatly along the lower-${side} margin (48-90% height, max 46% width) leaving the main architecture/interior fully open on the opposite side.`,
      `- HEADLINE, two stacked lines, bold Playfair Display serif: line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}.`,
    ];
    if (points.length > 0) {
      lines.push(
        `- SIDE GLASS CHIPS (stacked vertically on lower-${side}): translucent frosted emerald glass with thin gold border, each chip contains ${iconStyleDesc} on the left and bold ivory title + light sub-line on the right: ${featStr}.`
      );
    }
    if (footerText) {
      lines.push(`- FOOTER (93-97%): crisp subtle gold text "${footerText}".`);
    }
    return lines;
  }

  // Default: BOTTOM_EMERALD_CARD (gaya premium untuk background bawah padat/gelap)
  const lines = [
    `COMPOSITION (luxury bottom card): 0-15% ABSOLUTELY EMPTY open sky for logo (no text, no leaves in centre); headline ${pos}; main townhouses fill 36-74%; 74-98% one grand floating emerald card.`,
    `- HEADLINE, two stacked centred lines, large bold high-contrast Playfair Display serif: line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}. Under line 2 a fine hand-brushed gold stroke.`,
  ];
  if (subline) {
    lines.push(`- RIBBON under headline: slim glossy dark-emerald capsule with gold border and one small fresh leaf, italic ivory serif "${subline}".`);
  }
  lines.push(
    'BOTTOM CARD (five-star hotel invitation feel, real depth, never flat):',
    `- PANEL: floating, inset 5% from left and right, shape: ${panelShapeDesc}. Surface: ${materialDesc}. Double champagne-gold bevelled metallic frame with soft drop shadow.`
  );
  if (points.length > 0) {
    lines.push(
      `- FEATURES: ${points.length} equal columns in one row separated by thin fading vertical gold lines. Every feature uses ${iconStyleDesc}; bold ivory title, thinner sub-line. ${featStr}.`
    );
  }
  if (goldBar) {
    lines.push(
      `- GOLD BAR under the features: wide bevelled brushed champagne-gold pill centred inside the panel: small dark-emerald "${goldBar.small}" and large bold dark-emerald serif "${goldBar.big}".`
    );
  }
  if (footerText) {
    lines.push(`- FOOTER inside bottom of panel: small wide-spaced gold capitals "${footerText}" between two thin gold lines.`);
  }
  lines.push(
    `- FRESH FOLIAGE IN FRONT: ${ornamentDesc}, golden backlight, softly out of focus, sweeping subtly from bottom corners only. Never covering text, icons or the bar.`
  );
  return lines;
}

/**
 * Pilih CardStyle yang kompatibel dengan POV dan belum dipakai pada slide sebelumnya dalam carousel.
 */
export function pickCardStyleForSlide(params: {
  pov: PovDef;
  role: 'cover' | 'content' | 'banner';
  usedCardsInCarousel: Set<CardStyleId>;
  seedIndex: number;
}): CardStyleId {
  const { pov, role, usedCardsInCarousel, seedIndex } = params;
  const compatible = (pov.cardOk as CardStyleId[]).filter((id) => {
    const def = CARD_STYLES[id];
    if (!def) return false;
    if (!def.roles.includes(role)) return false;
    if (def.requiresCleanBg && !pov.allowCardless) return false;
    return true;
  });

  const fresh = compatible.filter((id) => !usedCardsInCarousel.has(id));
  const candidates = fresh.length > 0 ? fresh : compatible;
  if (candidates.length === 0) {
    return role === 'banner' ? 'BOTTOM_EMERALD_CARD' : pov.allowCardless ? 'EDITORIAL_OPEN' : 'BOTTOM_EMERALD_CARD';
  }
  return candidates[seedIndex % candidates.length];
}
