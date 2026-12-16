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
  TOP_METRIC_PLAQUES: {
    id: 'TOP_METRIC_PLAQUES',
    label: '3 Plakat metrik marmer/kaca melayang di langit atas (0% tutup rumah)',
    mode: 'light',
    requiresCleanBg: true,
    roles: ['cover', 'content'],
  },
  SIDE_FROSTED_GLASS: {
    id: 'SIDE_FROSTED_GLASS',
    label: 'Panel kaca frosted ivory melayang utuh di samping kiri (medali emas + divider)',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['content', 'cover'],
  },
  CORNER_BESPOKE_GRID: {
    id: 'CORNER_BESPOKE_GRID',
    label: 'Kartu marmer ivory pojok kanan-bawah 2x2 medali emas + pill emerald',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['content', 'banner'],
  },
  SLIM_IVORY_FLOATING_BAR: {
    id: 'SLIM_IVORY_FLOATING_BAR',
    label: 'Strip marmer ivory tipis melayang di bawah + pill harga emerald',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['banner', 'content'],
  },
  EDITORIAL_OPEN: {
    id: 'EDITORIAL_OPEN',
    label: 'Editorial terbuka tanpa card di langit cerah',
    mode: 'cardless',
    requiresCleanBg: true,
    roles: ['cover', 'content'],
  },
  HERO_METRIC_OPEN: {
    id: 'HERO_METRIC_OPEN',
    label: 'Hero tipografi emas + serif tanpa card',
    mode: 'cardless',
    requiresCleanBg: true,
    roles: ['cover', 'banner'],
  },
  FLOATING_PILLS: {
    id: 'FLOATING_PILLS',
    label: 'Pill tipis melayang berbingkai emas tanpa panel besar',
    mode: 'light',
    requiresCleanBg: false,
    roles: ['content', 'cover'],
  },
  SIDE_GLASS_STACK: {
    id: 'SIDE_GLASS_STACK',
    label: 'Tumpukan chip kaca frosted di sisi aman',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['content'],
  },
  ROYAL_EMERALD_MARBLE_ARCH: {
    id: 'ROYAL_EMERALD_MARBLE_ARCH',
    label: 'Kartu super megah deep-emerald & bingkai emas ganda ber-bevel (hotel bintang 5)',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['banner', 'content'],
  },
  BOTTOM_EMERALD_CARD: {
    id: 'BOTTOM_EMERALD_CARD',
    label: 'Panel emerald-emas elegan di bawah (aksen kontras)',
    mode: 'card',
    requiresCleanBg: false,
    roles: ['banner'],
  },
};

export type LogoPosition = 'top-left' | 'top-center' | 'top-right';
export type LogoStyle = 'cardless_emerald' | 'cardless_white' | 'floating_emerald' | 'floating_ivory' | 'plaque';

/** Pasangkan posisi & gaya logo yang serasi dengan komposisi slide + anti-monoton antar slide. */
export function pickLogoForSlide(params: {
  cardId: CardStyleId;
  pov: PovDef;
  slideIndex: number;
  totalSlides: number;
  isDarkTheme: boolean;
  usedCombos?: Set<string>;
}): { logoPosition: LogoPosition; logoStyle: LogoStyle } {
  const { cardId, pov, slideIndex, totalSlides, isDarkTheme, usedCombos } = params;
  const isClosing = slideIndex === totalSlides - 1 && totalSlides > 1;
  const isCornerScene = pov.skyZone === 'top-left' || pov.skyZone === 'interior-top' || cardId === 'SIDE_FROSTED_GLASS' || cardId === 'CORNER_BESPOKE_GRID';

  const candidates: Array<{ logoPosition: LogoPosition; logoStyle: LogoStyle }> = isClosing
    ? [
        { logoPosition: 'top-center', logoStyle: 'plaque' },
        { logoPosition: 'top-center', logoStyle: isDarkTheme ? 'cardless_white' : 'cardless_emerald' },
      ]
    : isCornerScene
      ? [
          { logoPosition: 'top-left', logoStyle: isDarkTheme ? 'floating_emerald' : 'floating_ivory' },
          { logoPosition: 'top-left', logoStyle: 'floating_emerald' },
          { logoPosition: 'top-left', logoStyle: isDarkTheme ? 'cardless_white' : 'cardless_emerald' },
          { logoPosition: 'top-right', logoStyle: 'floating_emerald' },
        ]
      : [
          { logoPosition: 'top-center', logoStyle: isDarkTheme ? 'cardless_white' : 'cardless_emerald' },
          { logoPosition: 'top-left', logoStyle: 'floating_emerald' },
          { logoPosition: 'top-right', logoStyle: isDarkTheme ? 'floating_emerald' : 'floating_ivory' },
          { logoPosition: 'top-center', logoStyle: 'plaque' },
        ];

  const fresh = usedCombos ? candidates.find((c) => !usedCombos.has(`${c.logoPosition}:${c.logoStyle}`)) : undefined;
  const chosen = fresh || candidates[slideIndex % candidates.length];
  if (usedCombos) usedCombos.add(`${chosen.logoPosition}:${chosen.logoStyle}`);
  return chosen;
}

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

  if (cardId === 'TOP_METRIC_PLAQUES') {
    const lines = [
      `COMPOSITION (FLOATING TOP METRIC PLAQUES — ZERO BOTTOM CARD, NEVER COVERING THE BUILDINGS): 0-13% top sky completely clean for logo; place headline and floating architectural metric plaques cleanly in the spacious upper sky (14-42% height), leaving the entire lower 58% of architecture, trees, and lane 100% unobstructed.`,
      `- HEADLINE centred in upper sky, bold luxury high-contrast serif: line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}.`,
    ];
    if (points.length > 0) {
      lines.push(
        `- FLOATING LUXURY METRIC PLAQUES side by side directly under headline (each plaque is a refined frosted warm-ivory marble/glass capsule with double-bevel brushed champagne-gold border, subtle corner metallic glint, soft ambient drop shadow, a tiny circular brushed-gold ring medallion icon on top, bold deep-emerald title, and crisp sub-line): ${featStr}.`
      );
    } else if (subline) {
      lines.push(`- FLOATING RIBBON PLAQUE directly under headline: sleek frosted warm-ivory capsule with double-bevel champagne-gold rim and deep-emerald italic text "${subline}".`);
    }
    if (footerText) {
      lines.push(`- FOOTER at bottom edge (95-97%): tiny crisp ivory capitals with soft shadow "${footerText}".`);
    }
    return lines;
  }

  if (cardId === 'SIDE_FROSTED_GLASS') {
    const lines = [
      `COMPOSITION (COMPLETE FLOATING FROSTED GLASS PANEL — NEVER CUT OFF AT BOTTOM, MAIN SCENE OPEN): keep 0-12% top area clean for logo; keep the right 58% of the architecture/interior completely open and unobstructed from floor to ceiling; place ONE complete floating vertical rounded-rectangle frosted warm-ivory glass panel (inset cleanly with margins from left edge AND bottom edge, height 44-90%, width 38%) on the lower-left.`,
      `LUXURY PANEL DESIGN: translucent refractive frosted ivory glass letting warm ambient light softly glow through, double hairline brushed champagne-gold border with subtle specular light glint at the upper-left corner, soft floating drop shadow behind, fine horizontal gold hairline dividers between rows, and each icon enclosed inside a delicate circular brushed-gold ring medallion.`,
      `- HEADLINE in upper-left clean zone (15-29% height, left-aligned bold luxury serif): line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}.`,
    ];
    if (points.length > 0) {
      lines.push(
        `- INSIDE FLOATING LEFT GLASS PANEL: ${points.length} structured rows separated by fine gold lines, each with a circular brushed-gold ring medallion icon, bold deep-emerald title, and crisp charcoal sub-line: ${featStr}.`
      );
    } else if (subline) {
      lines.push(`- INSIDE FLOATING LEFT GLASS PANEL: refined deep-emerald text "${subline}".`);
    }
    if (footerText) {
      lines.push(`- FOOTER at bottom-right (94-97%): tiny crisp capitals "${footerText}".`);
    }
    return lines;
  }

  if (cardId === 'CORNER_BESPOKE_GRID') {
    const lines = [
      `COMPOSITION (HEADLINE TOP-LEFT + BESPOKE CORNER CARD BOTTOM-RIGHT — MAIN SCENE WIDE OPEN): keep 0-12% upper sky clean for logo; place headline cleanly in the bright upper-left sky (15-31% height); keep the architecture/pool/clubhouse wide open in the centre and left; place ONE elevated bespoke corner card ONLY in the bottom-right corner (width 50%, height 64-94%, cleanly inset with margins).`,
      `BESPOKE CARD DESIGN: luminous Warm Ivory Marble with delicate fine champagne-gold veining, elevated double-bevel brushed champagne-gold metallic border with subtle corner diamond glints, deep soft floating drop shadow.`,
      `- HEADLINE in upper-left sky (bold luxury serif): line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}.`,
    ];
    if (subline) {
      lines.push(`- TOP OF BESPOKE CORNER CARD: brushed champagne-gold bevelled header badge "${subline}".`);
    }
    if (points.length > 0) {
      lines.push(
        `- INSIDE BESPOKE CORNER MARBLE CARD: neat balanced grid separated by thin gold hairlines with circular brushed-gold coin medallion icons and crisp deep-emerald text: ${featStr}.`
      );
    }
    if (goldBar) {
      lines.push(`- BOTTOM OF BESPOKE CORNER CARD: sleek deep-emerald metallic pill with bright champagne-gold bold text "${goldBar.small} ${goldBar.big}".`);
    } else if (footerText) {
      lines.push(`- BOTTOM OF BESPOKE CORNER CARD: sleek deep-emerald metallic pill with bright champagne-gold bold text "${footerText}".`);
    }
    return lines;
  }

  if (cardId === 'SLIM_IVORY_FLOATING_BAR') {
    const lines = [
      `COMPOSITION (SLIM FLOATING WARM IVORY MARBLE BAR — LIGHT LUXURY, PAVING/SCENE VISIBLE BEHIND IT): 0-14% completely empty bright sky for logo; 16-34% majestic centred headline on open sky; 34-76% the sunlit townhouses completely unobstructed; 78-94% ONE sleek, slim floating Warm Ivory Marble horizontal card (only 16% tall, inset 6% left/right, subtle fine gold veining, double-bevel brushed champagne-gold border, soft float shadow over the real paving road below — NEVER add a solid flat cream strip at the bottom).`,
      `- HEADLINE centred in bright sky, large bold luxury serif: line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}.`,
    ];
    if (subline) {
      lines.push(`- RIBBON under headline: slim frosted warm-ivory pill with brushed-gold rim, italic deep-emerald text "${subline}".`);
    }
    if (points.length > 0) {
      lines.push(
        `- INSIDE SLIM FLOATING IVORY MARBLE BAR: clean ${points.length}-column layout separated by thin vertical gold hairlines, circular brushed-gold ring medallion icons, crisp deep-emerald title & sub-line: ${featStr}.`
      );
    }
    if (goldBar) {
      lines.push(`- PRICE PILL overlapping bottom edge of the slim ivory bar: sleek deep-emerald metallic pill with bright champagne-gold bold text "${goldBar.small} ${goldBar.big}".`);
    }
    if (footerText) {
      lines.push(`- FOOTER at bottom (96-98%): tiny crisp capitals with soft readability shadow "${footerText}".`);
    }
    return lines;
  }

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

  if (cardId === 'ROYAL_EMERALD_MARBLE_ARCH') {
    const lines = [
      `COMPOSITION (GRAND ULTRA-LUXURY EMERALD & CHAMPAGNE-GOLD SHOWCASE CARD — FIVE-STAR REAL ESTATE FLAGSHIP): 0-14% completely clean luminous sky for official logo; 16-33% majestic centred serif headline directly on open sky; 33-72% the crisp sunlit townhouses unobstructed and grand; 72-97% ONE sculptural floating royal deep-emerald card (inset 5% left/right, subtle curved architectural top crest line, brushed champagne-gold double-bevelled metallic frame with delicate corner diamond accents, deep soft ambient float shadow).`,
      `- HEADLINE centred in open sky, grand high-contrast Playfair Display bold serif: line 1 "${headline1}", line 2 slightly larger "${headline2}"; ${inkRule}. Subtle brushed-gold hairline ornament directly underneath.`,
    ];
    if (subline) {
      lines.push(`- FLOATING CREST RIBBON under headline: slim luminous ivory-and-gold capsule with deep-emerald italic serif "${subline}".`);
    }
    if (points.length > 0) {
      lines.push(
        `- INSIDE GRAND ROYAL EMERALD CARD: ${points.length} balanced columns separated by delicate vertical gold gradient hairlines, each topped with an embossed circular brushed-gold coin medallion icon, crisp ivory bold title, and champagne-gold sub-line: ${featStr}.`
      );
    }
    if (goldBar) {
      lines.push(
        `- LUMINOUS GOLD CTA BAR inside lower card: wide sculpted brushed champagne-gold metallic pill with subtle specular sheen and bold deep-emerald text "${goldBar.small} ${goldBar.big}".`
      );
    }
    if (footerText) {
      lines.push(`- FOOTER at bottom of royal card: refined wide-spaced champagne-gold capitals "${footerText}" flanked by hairline gold rules.`);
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
