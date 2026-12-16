// ============================================================================
// FULL-AI CAROUSEL & POSTER ENGINE (KALENDER KONTEN V2)
// Stage 1: LLM Copywriter & Creative Director (9router) berbasis 99 Surat Cinta
// Stage 2: Nano Banana 3 Native Typography Prompt Builder (7 Archetypes + Holiday)
// Rule Wajib: Setiap Carousel (> 1 slide) WAJIB diakhiri slide CTA Closing
//             memakai foto arsitektur asli proyek + CTA meyakinkan!
// Stage 3: Auto-route output ke Bank Konten ("Hasil Kalender Konten")
// ============================================================================

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type postgres from 'postgres';
import { POSTER_MODEL } from './poster-planner';
import {
  buildCardPromptBlock,
  type CardStyleId,
  type LogoPosition,
  type LogoStyle,
} from './card-library';
import {
  ARCHITECTURE_LOCK,
  NO_PEOPLE_CLAUSE,
  POVS,
  pickCarouselPovs,
  pickRv2ReferenceForPov,
  type PovId,
} from './pov-library';
import { SKY_SUFFIX, THEMES, TYPO_RULE } from './poster-engine';
import { MASTER_HEAD, MASTER_TAIL } from './visual-bible';
import { uploadGeneratedContentToBank } from './gdrive-client';
import { HUMANIZER_COPYWRITER_RULES_ID, sanitizeHookText } from './hook-humanizer';
import type { CalendarSlotV2, ContentArchetypeV2, EmotionToneV2 } from './content-calendar-v2';

const execFileAsync = promisify(execFile);
const DEFAULT_CLOSEUP_HERO_REF = 'rv2-N06.jpg';
const CLOSING_POV_POOL: PovId[] = [
  'FRONTAL_2UNIT_HERO',
  'FRONTAL_3UNIT_BRIGHT',
  'DIAGONAL_STREET',
  'THREE_QUARTER_GLOW',
];

const NO_AI_LOGO_CLAUSE =
  'STRICTLY NO AI-drawn brand logo, emblem, crest, or watermark anywhere on the image — the official PNG brand logo will be composited separately into the reserved safe zone.';

export type EduLayoutVariant =
  | 'EDITORIAL_TOP_PHOTO'
  | 'SOFT_FOCUS_CARD'
  | 'NUMBERED_SPOTLIGHT'
  | 'SIDE_FRAMED_LIFESTYLE'
  | 'PULL_QUOTE_STRIP'
  | 'CHECKLIST_VISUAL_GRID';

const EDU_LAYOUT_POOL: EduLayoutVariant[] = [
  'EDITORIAL_TOP_PHOTO',
  'SOFT_FOCUS_CARD',
  'NUMBERED_SPOTLIGHT',
  'SIDE_FRAMED_LIFESTYLE',
  'PULL_QUOTE_STRIP',
  'CHECKLIST_VISUAL_GRID',
];

export type CarouselThemeId =
  | 'WARM_SUNLIT_IVORY'
  | 'DEEP_EMERALD_GOLD'
  | 'TERRACOTTA_SANDSTONE'
  | 'NORDIC_SAGE_CHARCOAL'
  | 'GOLDEN_HOUR_LUXURY'
  | 'MIDNIGHT_SLATE_IVORY';

interface CarouselVisualTheme {
  id: CarouselThemeId;
  label: string;
  paletteDirective: string;
  headlineInk: string;
  bodyInk: string;
  accentBox: string;
  surface: string;
}

export const CAROUSEL_VISUAL_THEMES: Record<CarouselThemeId, CarouselVisualTheme> = {
  WARM_SUNLIT_IVORY: {
    id: 'WARM_SUNLIT_IVORY',
    label: 'Warm Sunlit Ivory & Champagne Gold',
    paletteDirective: 'luminous warm ivory background, soft morning daylight, refined champagne-gold hairline accents',
    headlineInk: 'bold deep-emerald sans-serif',
    bodyInk: 'crisp dark-charcoal',
    accentBox: 'warm champagne-gold rounded highlight pill with bold deep-emerald text',
    surface: 'warm sunlit ivory matte editorial surface',
  },
  DEEP_EMERALD_GOLD: {
    id: 'DEEP_EMERALD_GOLD',
    label: 'Deep Emerald & Burnished Gold Editorial',
    paletteDirective: 'rich architectural deep-emerald editorial tone paired with brushed champagne-gold rules and crisp warm-white typography',
    headlineInk: 'bold crisp warm-ivory serif/sans',
    bodyInk: 'clean soft-ivory',
    accentBox: 'brushed champagne-gold rounded highlight badge with deep-emerald bold text',
    surface: 'rich velvety deep-emerald editorial surface with fine gold border',
  },
  TERRACOTTA_SANDSTONE: {
    id: 'TERRACOTTA_SANDSTONE',
    label: 'Terracotta & Warm Sandstone Modern',
    paletteDirective: 'modern warm sandstone beige canvas with tasteful terracotta accent blocks and espresso-brown high-contrast typography',
    headlineInk: 'bold deep-espresso sans-serif',
    bodyInk: 'warm dark-espresso',
    accentBox: 'warm terracotta rounded highlight tag with crisp white bold text',
    surface: 'tactile warm sandstone matte editorial surface',
  },
  NORDIC_SAGE_CHARCOAL: {
    id: 'NORDIC_SAGE_CHARCOAL',
    label: 'Crisp Nordic Sage & Charcoal',
    paletteDirective: 'airy Japandi soft-sage and alabaster palette with minimalist architectural lines and crisp charcoal typography',
    headlineInk: 'bold clean charcoal-green sans-serif',
    bodyInk: 'refined slate-charcoal',
    accentBox: 'muted olive-gold rounded highlight strip with crisp ivory bold text',
    surface: 'clean pale-sage & alabaster minimalist editorial surface',
  },
  GOLDEN_HOUR_LUXURY: {
    id: 'GOLDEN_HOUR_LUXURY',
    label: 'Golden Hour Architectural Warmth',
    paletteDirective: 'warm golden-hour amber sunlight mood, sunlit cream highlights, espresso & burnished-gold luxury typography',
    headlineInk: 'bold deep-bronze/espresso editorial serif',
    bodyInk: 'warm charcoal-brown',
    accentBox: 'warm honey-amber rounded highlight box with deep-espresso bold text',
    surface: 'sunlit warm alabaster-gold editorial surface',
  },
  MIDNIGHT_SLATE_IVORY: {
    id: 'MIDNIGHT_SLATE_IVORY',
    label: 'Midnight Slate & Ivory Luxury',
    paletteDirective: 'sophisticated dark architectural slate-navy canvas with crisp ivory headlines and subtle brushed-gold dividers',
    headlineInk: 'bold luminous ivory sans-serif',
    bodyInk: 'clean light-pearl gray',
    accentBox: 'warm sunlit-gold tilted highlight box with dark-slate bold text',
    surface: 'sleek architectural midnight-slate matte surface with thin gold accent',
  },
};

const CAROUSEL_THEME_IDS = Object.keys(CAROUSEL_VISUAL_THEMES) as CarouselThemeId[];

/** 50% Cardless Editorial Megah + 50% Card Super Megah (bergantian antar poster, wajib tetap ada logo resmi). */
const POSTER_CLOSING_CARD_POOL: Array<{ id: CardStyleId; cardless: boolean }> = [
  { id: 'EDITORIAL_OPEN', cardless: true },
  { id: 'ROYAL_EMERALD_MARBLE_ARCH', cardless: false },
  { id: 'HERO_METRIC_OPEN', cardless: true },
  { id: 'CORNER_BESPOKE_GRID', cardless: false },
  { id: 'TOP_METRIC_PLAQUES', cardless: true },
  { id: 'SLIM_IVORY_FLOATING_BAR', cardless: false },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function archetypeLogoSafeZone(pos: LogoPosition): string {
  if (pos === 'top-left') {
    return 'LOGO SAFE ZONE (MANDATORY): keep the top-left corner (top 15% height, left 44% width) 100% uncluttered and FREE of any text, faces, or badges; start all headlines below top 16% of the frame or aligned right so the official logo never overlaps.';
  }
  if (pos === 'top-right') {
    return 'LOGO SAFE ZONE (MANDATORY): keep the top-right corner (top 15% height, right 44% width) 100% uncluttered and FREE of any text, faces, or badges; keep the subject head cleanly below top 16% of the frame so the official logo never overlaps.';
  }
  return 'LOGO SAFE ZONE (MANDATORY): keep the top-center strip (top 15% height, middle 48% width) 100% uncluttered clean sky/background with ZERO text or objects; place headlines cleanly below top 16% of the frame.';
}

function pickArchetypeLogo(params: {
  layout: ArchetypePlannedImage['meta']['layout'];
  slideIndex: number;
  seed: string;
  usedCombos: Set<string>;
  prevPos?: LogoPosition;
  isDarkTheme?: boolean;
}): { logoPosition: LogoPosition; logoStyle: LogoStyle; allowSkyStretch: boolean } {
  const { layout, slideIndex, seed, usedCombos, prevPos, isDarkTheme } = params;
  const directStyle: LogoStyle = isDarkTheme ? 'cardless_white' : 'cardless_emerald';
  const altDirectStyle: LogoStyle = isDarkTheme ? 'cardless_emerald' : 'cardless_white';

  if (layout === 'closing_cta' || layout === 'bofu_hero') {
    const candidates: Array<{ logoPosition: LogoPosition; logoStyle: LogoStyle }> = [
      { logoPosition: 'top-center', logoStyle: 'cardless_emerald' },
      { logoPosition: 'top-center', logoStyle: 'plaque' },
    ];
    const pick =
      candidates.find((c) => !usedCombos.has(`${c.logoPosition}:${c.logoStyle}`)) ||
      candidates[stableHash(seed) % candidates.length];
    usedCombos.add(`${pick.logoPosition}:${pick.logoStyle}`);
    return { ...pick, allowSkyStretch: true };
  }

  if (layout === 'split_compare') {
    const pick = { logoPosition: 'top-center' as LogoPosition, logoStyle: 'cardless_emerald' as LogoStyle };
    usedCombos.add(`${pick.logoPosition}:${pick.logoStyle}`);
    return { ...pick, allowSkyStretch: false };
  }

  if (layout === 'holiday_greeting') {
    const pick = { logoPosition: 'top-center' as LogoPosition, logoStyle: directStyle };
    usedCombos.add(`${pick.logoPosition}:${pick.logoStyle}`);
    return { ...pick, allowSkyStretch: false };
  }

  if (layout === 'cover_human') {
    // Tanpa card belakang (cardless langsung, besar & tajam di pojok kanan atas)
    const pick = { logoPosition: 'top-right' as LogoPosition, logoStyle: directStyle };
    usedCombos.add(`${pick.logoPosition}:${pick.logoStyle}`);
    return { ...pick, allowSkyStretch: false };
  }

  // content_edu: alternate top-left / top-right dengan gaya cardless bersih (tanpa kotak belakang)
  const preferredPos: LogoPosition =
    prevPos === 'top-left' ? 'top-right' : prevPos === 'top-right' ? 'top-left' : slideIndex % 2 === 1 ? 'top-left' : 'top-right';
  const altPos: LogoPosition = preferredPos === 'top-left' ? 'top-right' : 'top-left';
  const candidates: Array<{ logoPosition: LogoPosition; logoStyle: LogoStyle }> = [
    { logoPosition: preferredPos, logoStyle: directStyle },
    { logoPosition: preferredPos, logoStyle: altDirectStyle },
    { logoPosition: altPos, logoStyle: directStyle },
    { logoPosition: altPos, logoStyle: altDirectStyle },
  ];
  const pick =
    candidates.find((c) => !usedCombos.has(`${c.logoPosition}:${c.logoStyle}`)) ||
    candidates[stableHash(`${seed}:s${slideIndex}`) % candidates.length];
  usedCombos.add(`${pick.logoPosition}:${pick.logoStyle}`);
  return { ...pick, allowSkyStretch: false };
}

function buildEduVariantDirective(params: {
  variant: EduLayoutVariant;
  theme: CarouselVisualTheme;
  slideNumber: number;
  totalSlides: number;
  hookTop: string;
  bodyCopy: string;
  visualDirection: string;
  logoPosition: LogoPosition;
}): string[] {
  const { variant, theme, slideNumber, totalSlides, hookTop, bodyCopy, visualDirection, logoPosition } = params;
  const pointNum = String(Math.max(1, slideNumber - 1)).padStart(2, '0');
  const themeNote = `COHESIVE CAROUSEL VISUAL THEME ("${theme.label}"): ${theme.paletteDirective}.`;

  switch (variant) {
    case 'EDITORIAL_TOP_PHOTO':
      return [
        `Clean Indonesian real estate educational carousel slide ${slideNumber} of ${totalSlides}, vertical 3:4, editorial split top-bottom composition.`,
        themeNote,
        `Top 50% of canvas: bright natural sunlit photography (${visualDirection}), crisp framing with clean upper headroom.`,
        `Bottom 50% of canvas: ${theme.surface} separated by a fine champagne-gold hairline divider.`,
        `Inside the lower panel (left-aligned): ${theme.headlineInk} headline reading "${hookTop}".`,
        bodyCopy ? `Directly below headline, ${theme.bodyInk} body text reading "${bodyCopy}".` : '',
        `Subtle small bottom-right corner indicator reading "Geser →".`,
      ];
    case 'SOFT_FOCUS_CARD':
      return [
        `Clean Indonesian real estate educational carousel slide ${slideNumber} of ${totalSlides}, vertical 3:4, atmospheric sunlit bokeh + floating editorial glass card.`,
        themeNote,
        `Full-bleed soft-focus warm sunlit background (${visualDirection}) harmonized with the theme palette.`,
        `Centered-lower sleek frosted floating rounded panel (${theme.surface}) with subtle thin gold border, leaving the top 18% clean for the logo.`,
        `Inside the panel (center-aligned): ${theme.headlineInk} headline reading "${hookTop}".`,
        bodyCopy ? `Below headline, concise legible ${theme.bodyInk} copy reading "${bodyCopy}".` : '',
        `Subtle small bottom-right corner indicator reading "Geser →".`,
      ];
    case 'NUMBERED_SPOTLIGHT':
      return [
        `Clean Indonesian real estate educational carousel slide ${slideNumber} of ${totalSlides}, vertical 3:4, minimalist numbered spotlight magazine layout.`,
        themeNote,
        `${theme.surface} subtly incorporating an inset sunlit home photo (${visualDirection}) in the lower-right corner.`,
        `Prominent ${theme.accentBox} displaying "${pointNum}" positioned cleanly below the top 18% safe zone.`,
        `Large ${theme.headlineInk} headline reading "${hookTop}".`,
        bodyCopy ? `Clean short ${theme.bodyInk} takeaway paragraph below reading "${bodyCopy}".` : '',
        `Subtle small bottom-right corner indicator reading "Geser →".`,
      ];
    case 'SIDE_FRAMED_LIFESTYLE': {
      const textOnLeft = logoPosition === 'top-right';
      return [
        `Clean Indonesian real estate educational carousel slide ${slideNumber} of ${totalSlides}, vertical 3:4, asymmetric side-framed editorial layout.`,
        themeNote,
        textOnLeft
          ? `Right 45% of canvas: crisp sunlit Indonesian home/lifestyle detail (${visualDirection}). Left 55%: uncluttered ${theme.surface} for typography.`
          : `Left 45% of canvas: crisp sunlit Indonesian home/lifestyle detail (${visualDirection}). Right 55%: uncluttered ${theme.surface} for typography.`,
        `In the clean text column (starting cleanly below top 18%): ${theme.headlineInk} stacked headline reading "${hookTop}".`,
        bodyCopy ? `Below headline with a thin gold accent rule: short readable ${theme.bodyInk} copy reading "${bodyCopy}".` : '',
        `Subtle small bottom corner indicator reading "Geser →".`,
      ];
    }
    case 'PULL_QUOTE_STRIP':
      return [
        `Clean Indonesian real estate educational carousel slide ${slideNumber} of ${totalSlides}, vertical 3:4, bold typographic pull-quote magazine spread (cardless editorial feel).`,
        themeNote,
        `Bright architectural lifestyle photograph (${visualDirection}) softly faded into ${theme.surface} across the middle-upper canvas.`,
        `Thick vertical gold-accent bar on the left side of a generous editorial pull-quote (starting below top 20%): ${theme.headlineInk} headline reading "${hookTop}".`,
        bodyCopy ? `Underneath in a clean ${theme.accentBox}: short punchy takeaway "${bodyCopy}".` : '',
        `Subtle small bottom-right corner indicator reading "Geser →".`,
      ];
    case 'CHECKLIST_VISUAL_GRID':
      return [
        `Clean Indonesian real estate educational carousel slide ${slideNumber} of ${totalSlides}, vertical 3:4, structured modern visual-note layout.`,
        themeNote,
        `${theme.surface} with a crisp rounded horizontal lifestyle photo banner (${visualDirection}) placed in the lower third (62-88% height).`,
        `Upper-middle clean typography zone (20-58% height): compact ${theme.accentBox} tag "POIN ${pointNum}" above ${theme.headlineInk} headline "${hookTop}".`,
        bodyCopy ? `Crisp ${theme.bodyInk} explanation line directly below: "${bodyCopy}".` : '',
        `Subtle small bottom-right corner indicator reading "Geser →".`,
      ];
  }
}

const EMOTION_POSE_DIRECTIVES: Record<EmotionToneV2, string> = {
  PAIN_STRESS:
    'NATURAL CANDID EXPRESSION (CRITICAL — ZERO CARTOONISH ACTING): subtly tired and quietly worried — soft unforced brow tension, gentle contemplative or slightly downcast eyes while looking over notes/floor plans, resting one cheek lightly on fingertips or holding a ceramic mug. Authentic candid Indonesian magazine realism. STRICTLY NO exaggerated soap-opera frowning, NO melodramatic forehead-grabbing stock-photo pose, NO broad grin.',
  CONFUSED_THINKING:
    'NATURAL CANDID EXPRESSION (CRITICAL): authentically curious and thoughtful — relaxed natural features, slight gentle head tilt, eyes glancing calmly toward the text/notes, poised inquisitive look. STRICTLY NO exaggerated squinting, NO cheesy chin-stroking pose, NO broad toothy smile.',
  RELIEF_CONFIDENT:
    'NATURAL CANDID EXPRESSION: quiet authentic relief and poised confidence — relaxed shoulders, soft natural closed-mouth smile, warm composed gaze like an editorial lifestyle portrait.',
  ASPIRATIONAL_WARM:
    'NATURAL CANDID EXPRESSION: effortless genuine warmth — soft natural everyday smile, relaxed unposed posture in warm window daylight, candid Indonesian luxury lifestyle photography (never stiff stock-photo grin).',
};

export interface AiCarouselSlideScript {
  slideNumber: number;
  role: 'COVER_HOOK' | 'EDUCATION_POINT' | 'COMPARISON' | 'HOLIDAY_GREETING' | 'ARCHITECTURAL_CTA_CLOSING';
  hookTop: string;
  hookHighlight?: string;
  bodyCopy: string;
  ctaBadge?: string;
  visualDirection: string;
  /** Khusus SPLIT_THIS_OR_THAT */
  leftLabel?: string;
  rightLabel?: string;
}

export interface AiCarouselScript {
  archetype: ContentArchetypeV2;
  aiGenerated: boolean;
  caption: string;
  hashtags: string[];
  slides: AiCarouselSlideScript[];
}

export interface ArchetypePlannedImage {
  slideNumber: number;
  totalSlides: number;
  prompt: string;
  headline: string;
  subheadline: string;
  ctaText?: string;
  meta: {
    model: string;
    archetype: ContentArchetypeV2;
    layout: 'cover_human' | 'content_edu' | 'split_compare' | 'holiday_greeting' | 'closing_cta' | 'bofu_hero';
    layoutVariant?: EduLayoutVariant;
    themeId: CarouselThemeId;
    cardStyle?: CardStyleId;
    isCardless?: boolean;
    pov?: PovId;
    reference?: string;
    refKey?: string;
    logoPosition: LogoPosition;
    logoStyle: LogoStyle;
    allowSkyStretch: boolean;
    isMandatoryClosingCta: boolean;
    expectedText: string[];
  };
}

function parseRouterContent(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:')) {
    let acc = '';
    for (const line of trimmed.split(/\r?\n/)) {
      const l = line.trim();
      if (!l.startsWith('data:')) continue;
      const payload = l.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const obj = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
        };
        const chunk = obj.choices?.[0]?.delta?.content ?? obj.choices?.[0]?.message?.content ?? '';
        if (chunk) acc += chunk;
      } catch {
        // ignore partial SSE line
      }
    }
    return acc.trim();
  }
  try {
    const obj = JSON.parse(trimmed) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return String(obj.choices?.[0]?.message?.content || '').trim();
  } catch {
    return trimmed;
  }
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const clean = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const first = clean.indexOf('{');
  const last = clean.lastIndexOf('}');
  if (first === -1 || last <= first) return null;
  try {
    return JSON.parse(clean.slice(first, last + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function buildGroundedFallbackScript(slot: CalendarSlotV2, projectName: string): AiCarouselScript {
  const pts = slot.sourceLoveLetterPoints;
  const p1 = pts[0] || { id: 1, category: 'Keunggulan', title: `Hunian Nyaman ${projectName}`, copy: `Desain fungsional, lingkungan tenang, dan legalitas jelas di ${projectName}.` };
  const p2 = pts[1] || p1;
  const p3 = pts[2] || p1;

  if (slot.archetype === 'HOLIDAY_GREETING' && slot.holiday) {
    return {
      archetype: slot.archetype,
      aiGenerated: false,
      caption: `${slot.holiday.greetingHeadline} dari keluarga besar ${projectName}. ${slot.holiday.greetingSubline}`,
      hashtags: [`#${projectName.replace(/[^a-zA-Z0-9]/g, '')}`, `#${slot.holiday.code}`],
      slides: [
        {
          slideNumber: 1,
          role: 'HOLIDAY_GREETING',
          hookTop: slot.holiday.greetingHeadline,
          bodyCopy: slot.holiday.greetingSubline,
          visualDirection: slot.holiday.visualMood,
        },
      ],
    };
  }

  if (slot.archetype === 'SPLIT_THIS_OR_THAT') {
    return {
      archetype: slot.archetype,
      aiGenerated: false,
      caption: `Kalau kamu tim yang mana? Tulis pilihanmu di kolom komentar ya! #${projectName.replace(/[^a-zA-Z0-9]/g, '')}`,
      hashtags: [`#${projectName.replace(/[^a-zA-Z0-9]/g, '')}`, '#ThisOrThat', '#InspirasiRumah'],
      slides: [
        {
          slideNumber: 1,
          role: 'COMPARISON',
          hookTop: 'This OR That',
          bodyCopy: `Pilih gaya hunian favoritmu: ${p1.title}`,
          leftLabel: 'Japandi Modern',
          rightLabel: 'Modern Classic',
          visualDirection: 'Vertical 50:50 split comparison of two elegant sunlit Indonesian house facades',
        },
      ],
    };
  }

  if (slot.totalSlides === 1) {
    return {
      archetype: slot.archetype,
      aiGenerated: false,
      caption: `${p1.title}. ${p1.copy} Jadwalkan survei lokasi ${projectName} minggu ini.`,
      hashtags: [`#${projectName.replace(/[^a-zA-Z0-9]/g, '')}`, '#RumahImpian'],
      slides: [
        {
          slideNumber: 1,
          role: 'ARCHITECTURAL_CTA_CLOSING',
          hookTop: p1.title.slice(0, 42),
          hookHighlight: 'Siap Survei Minggu Ini',
          bodyCopy: p1.copy.slice(0, 95),
          ctaBadge: `Jadwalkan Survei ${projectName}`,
          visualDirection: `Hero architectural exterior of ${projectName} in warm golden daylight`,
        },
      ],
    };
  }

  const clipWords = (text: string, maxChars: number) => {
    const clean = sanitizeHookText(text);
    if (clean.length <= maxChars) return clean;
    const cut = clean.slice(0, maxChars);
    const lastSpace = cut.lastIndexOf(' ');
    return (lastSpace > 10 ? cut.slice(0, lastSpace) : cut).trim();
  };

  // Multi-slide Carousel (WAJIB akhiri dengan Slide CTA Closing Arsitektur!)
  const total = Math.max(2, slot.totalSlides);
  const coverByArchetype: Record<string, { top: string; hi: string; body: string }> = {
    HUMAN_EMOTION_HOOK: {
      top: 'Takut Beli Rumah',
      hi: 'Malah Boncos?',
      body: 'Salah pilih lokasi, biaya tersembunyi, atau SHM belum pecah bikin pusing.',
    },
    MYTH_VS_FACT: {
      top: 'Jangan KPR Dulu',
      hi: 'Sebelum Cek Ini',
      body: 'Banyak pembeli pemula kejebak mitos DP murah tanpa cek legalitas.',
    },
    CHECKLIST_SAVEABLE: {
      top: 'Wajib Cek Ini',
      hi: 'Sebelum Booking',
      body: 'Simpan checklist singkat ini biar nggak salah pilih rumah keluarga.',
    },
    POV_RELATABLE_STORY: {
      top: 'Pulang Kerja',
      hi: 'Langsung Adem',
      body: 'Beda rasanya tinggal di cluster tenang yang dekat semua fasilitas.',
    },
    ARCHITECTURAL_LIFESTYLE: {
      top: 'Bedah Detail',
      hi: '2 Lantai Japandi',
      body: 'Dari sirkulasi udara silang, garasi dalam, sampai akses satu pintu.',
    },
  };
  const cov = coverByArchetype[slot.archetype] || coverByArchetype.HUMAN_EMOTION_HOOK;
  const slides: AiCarouselSlideScript[] = [
    {
      slideNumber: 1,
      role: 'COVER_HOOK',
      hookTop: slot.holiday ? clipWords(slot.holiday.greetingHeadline, 26) : cov.top,
      hookHighlight: slot.holiday ? 'Momen Hangat Keluarga' : cov.hi,
      bodyCopy: cov.body,
      visualDirection:
        slot.characterPersona ||
        'Attractive young Indonesian woman (27yo) with sleek shoulder-length dark brown hair in a cream linen blazer at a sunlit oak desk (NO hijab)',
    },
  ];

  const midPoints = [p1, p2, p3, ...(slot.sourceLoveLetterPoints.slice(3))];
  for (let i = 2; i < total; i += 1) {
    const pt = midPoints[(i - 2) % midPoints.length];
    slides.push({
      slideNumber: i,
      role: 'EDUCATION_POINT',
      hookTop: `0${i - 1}. ${clipWords(pt.title, 30)}`,
      bodyCopy: clipWords(pt.copy, 88),
      visualDirection: 'Clean bright Indonesian home editorial lifestyle scene with soft natural daylight and ample negative space for text',
    });
  }

  // MANDATORY FINAL SLIDE: Architectural CTA Closing
  slides.push({
    slideNumber: total,
    role: 'ARCHITECTURAL_CTA_CLOSING',
    hookTop: `Semua Sudah Beres di ${projectName}`,
    hookHighlight: 'Terima Beres & Transparan',
    bodyCopy: `${p1.title}. Lihat langsung kualitas bangunan & lingkungannya di lokasi.`,
    ctaBadge: 'Jadwalkan Survei Lokasi Sekarang →',
    visualDirection: `Hero real architectural facade of ${projectName}, crisp warm morning light, inviting entrance`,
  });

  return {
    archetype: slot.archetype,
    aiGenerated: false,
    caption: `${slides[0].hookTop} ${slides[0].hookHighlight || ''}\n\nGeser untuk cek poin pentingnya sebelum memilih rumah keluarga. Di ${projectName}, semuanya sudah dirancang transparan & nyaman. Klik link / DM untuk jadwal survei lokasi!`,
    hashtags: [`#${projectName.replace(/[^a-zA-Z0-9]/g, '')}`, '#EdukasiProperti', '#RumahImpian'],
    slides,
  };
}

/**
 * Stage 1: LLM AI Copywriter (via 9router) — mengarang hook emosional, isi carousel simpel
 * (<20 kata/slide), dan Slide Terakhir CTA Closing Arsitektur berdasarkan 99 Surat Cinta.
 */
export async function generateArchetypeScriptWithAi(params: {
  slot: CalendarSlotV2;
  projectName: string;
  city: string;
  timeoutMs?: number;
}): Promise<AiCarouselScript> {
  const { slot, projectName, city } = params;
  const fallback = buildGroundedFallbackScript(slot, projectName);

  const apiKey = String(process.env.AI_ROUTER_API_KEY || '').trim();
  const baseUrl = String(process.env.AI_ROUTER_BASE_URL || 'http://127.0.0.1:20128/v1').replace(/\/+$/, '');
  const model = String(process.env.AI_ROUTER_MODEL || 'andararejomakmurjosjis').trim();
  if (!apiKey) return fallback;

  const factsText = slot.sourceLoveLetterPoints
    .map((p, i) => `${i + 1}. [${p.category}] ${p.title}: ${p.copy}`)
    .join('\n');

  const holidayBlock = slot.holiday
    ? `HARI BESAR HARI INI: ${slot.holiday.name} (${slot.holiday.dateIso}), sensitivitas=${slot.holiday.sensitivity}, allowHardSellOnSesi1=${slot.holiday.allowHardSellOnSesi1}. Mood: ${slot.holiday.visualMood}.`
    : 'Bukan hari besar khusus.';

  const systemPrompt = `Kamu adalah Senior Social Media Copywriter & Creative Director properti Indonesia terbaik.
Tugasmu menulis naskah poster/carousel Instagram & TikTok yang RINGKAS, EMOSIONAL, MUDAH DIBACA, dan 100% berakar pada fakta proyek (JANGAN mengarang harga/spek di luar fakta).

${HUMANIZER_COPYWRITER_RULES_ID}

ATURAN FORMAT KETAT:
1. Bahasa Indonesia ngobrol natural, lugas, tajam — ZERO klise AI atau bahasa brosur kaku.
2. Untuk COVER_HOOK (Slide 1): hookTop MAKSIMAL 3 kata, hookHighlight MAKSIMAL 3 kata (punchline tajam/relatable), bodyCopy MAKSIMAL 12 kata.
3. Untuk EDUCATION_POINT (Slide 2..N-1): 1 slide = 1 ide saja, total teks MAKSIMAL 18 kata agar sangat mudah dibaca dan dirender AI tanpa typo.
4. ATURAN WAJIB CAROUSEL (> 1 slide): Slide TERAKHIR (slideNumber = ${slot.totalSlides}) WAJIB role="ARCHITECTURAL_CTA_CLOSING" yang menampilkan solusi nyata ${projectName} + ctaBadge yang sangat meyakinkan untuk survei lokasi/hubungi tim.
5. KHUSUS SPLIT_THIS_OR_THAT: WAJIB memilih perbandingan VISUAL ARSITEKTUR/RUANG yang nyata (DILARANG konsep abstrak seperti "KPR Ringan" atau "Aman 24 Jam"). leftLabel WAJIB gaya asli ${projectName} (misal "Japandi The Park" atau "2 Lantai Minimalis"), rightLabel gaya pembanding visual (misal "Modern Classic" atau "Tropis Klasik").
6. Kembalikan HANYA JSON valid sesuai skema berikut tanpa markdown tambahan:
{
  "caption": "caption IG/TikTok lengkap dengan ajakan interaksi/CTA",
  "hashtags": ["#tag1", "#tag2", "#tag3"],
  "slides": [
    {
      "slideNumber": 1,
      "role": "COVER_HOOK|EDUCATION_POINT|COMPARISON|HOLIDAY_GREETING|ARCHITECTURAL_CTA_CLOSING",
      "hookTop": "maks 3-5 kata",
      "hookHighlight": "opsional 2-3 kata",
      "bodyCopy": "maks 12-16 kata",
      "ctaBadge": "wajib ada di slide terakhir carousel",
      "visualDirection": "arahan foto editorial natural (bahasa Inggris singkat untuk Nano Banana 3)",
      "leftLabel": "hanya jika SPLIT_THIS_OR_THAT",
      "rightLabel": "hanya jika SPLIT_THIS_OR_THAT"
    }
  ]
}`;

  const userPrompt = `PROYEK: ${projectName} (${city})
ARCHETYPE: ${slot.archetype}
FORMAT: ${slot.mediaFormat}, TOTAL SLIDES: ${slot.totalSlides}, FUNNEL: ${slot.funnel}
KARAKTER MANUSIA (jika relevan): ${slot.characterPersona || 'Sesuaikan natural orang Indonesia'}
ARAHAN SUDUT PANDANG: ${slot.angleDirection}
${holidayBlock}

FAKTA RESMI DARI 99 SURAT CINTA PROYEK (GUNAKAN SEBAGAI DASAR):
${factsText || '- Hunian modern nyaman & legalitas jelas.'}

Tulis tepat ${slot.totalSlides} slide dalam JSON valid.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs || 22_000);
  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.75,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!resp.ok) return fallback;
    const raw = await resp.text();
    const content = parseRouterContent(raw);
    const parsed = extractJsonObject(content);
    if (!parsed || !Array.isArray(parsed.slides) || parsed.slides.length === 0) return fallback;

    const slides: AiCarouselSlideScript[] = parsed.slides
      .slice(0, slot.totalSlides)
      .map((s: Record<string, unknown>, idx: number) => ({
        slideNumber: idx + 1,
        role: (String(s.role || 'EDUCATION_POINT') as AiCarouselSlideScript['role']),
        hookTop: sanitizeHookText(String(s.hookTop || '').trim()) || fallback.slides[Math.min(idx, fallback.slides.length - 1)].hookTop,
        hookHighlight: s.hookHighlight ? sanitizeHookText(String(s.hookHighlight).trim()) : undefined,
        bodyCopy: sanitizeHookText(String(s.bodyCopy || '').trim()),
        ctaBadge: s.ctaBadge ? sanitizeHookText(String(s.ctaBadge).trim()) : undefined,
        visualDirection: String(s.visualDirection || '').trim() || 'Clean warm sunlit Indonesian editorial photography',
        leftLabel: s.leftLabel ? String(s.leftLabel).trim() : undefined,
        rightLabel: s.rightLabel ? String(s.rightLabel).trim() : undefined,
      }));

    // Enforce Mandatory Architectural CTA Closing Slide on EVERY multi-slide carousel
    if (slot.totalSlides > 1 && slides.length > 1) {
      const last = slides[slides.length - 1];
      last.role = 'ARCHITECTURAL_CTA_CLOSING';
      if (!last.ctaBadge) {
        last.ctaBadge = `Jadwalkan Survei ${projectName} Sekarang →`;
      }
    }

    return {
      archetype: slot.archetype,
      aiGenerated: true,
      caption: String(parsed.caption || fallback.caption).trim(),
      hashtags: Array.isArray(parsed.hashtags)
        ? parsed.hashtags.map(String).filter(Boolean).slice(0, 8)
        : fallback.hashtags,
      slides,
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Stage 2: Nano Banana 3 Native Typography Prompt Builder
 * - Slide 1..N-1 untuk HUMAN_EMOTION_HOOK / MYTH_VS_FACT / CHECKLIST / HOLIDAY_GREETING:
 *   TANPA referensi foto fasad (meta.reference = undefined) agar 100% editorial manusia/edukasi natural!
 * - Slide Terakhir untuk SETIAP carousel (> 1 slide) & BOFU_OFFER_CLOSING:
 *   WAJIB memakai foto arsitektur asli proyek (architectureRef) + CTA meyakinkan!
 */
export function buildArchetypeNanoBananaPrompts(params: {
  slot: CalendarSlotV2;
  script: AiCarouselScript;
  projectName: string;
  architectureRef?: string;
  usedRefKeys?: string[];
  usedThemeIds?: CarouselThemeId[];
  usedCardStyles?: CardStyleId[];
}): ArchetypePlannedImage[] {
  const { slot, script, projectName } = params;
  const totalSlides = script.slides.length;
  const usedLogoCombos = new Set<string>();
  const usedRefKeys = new Set<string>(params.usedRefKeys || []);
  const usedThemes = new Set<CarouselThemeId>(params.usedThemeIds || []);
  const usedCards = new Set<CardStyleId>(params.usedCardStyles || []);
  const usedEduVariants = new Set<EduLayoutVariant>();
  let prevLogoPos: LogoPosition | undefined;

  // Pilih 1 tema visual kohesif untuk seluruh carousel ini — wajib berganti-ganti antar slot/generate!
  const themeOrder = [...CAROUSEL_THEME_IDS].sort(
    (a, b) => stableHash(`${slot.slotId}:theme:${a}`) - stableHash(`${slot.slotId}:theme:${b}`)
  );
  const chosenThemeId: CarouselThemeId = themeOrder.find((id) => !usedThemes.has(id)) || themeOrder[0];
  const carouselTheme = CAROUSEL_VISUAL_THEMES[chosenThemeId];

  // Urutkan 6 layout edukasi secara deterministik per slot agar Slide 2..N-1 tidak pernah memakai layout yang sama!
  const shuffledEduLayouts = [...EDU_LAYOUT_POOL].sort(
    (a, b) => stableHash(`${slot.slotId}:edu:${a}`) - stableHash(`${slot.slotId}:edu:${b}`)
  );

  // Untuk ARCHITECTURAL_LIFESTYLE multi-slide, pakai rotasi POV asli dari pov-library.ts (anti-identik!)
  const archCarouselPovs: PovId[] =
    slot.archetype === 'ARCHITECTURAL_LIFESTYLE' && totalSlides > 1
      ? pickCarouselPovs({
          count: totalSlides,
          cluster: 'THE_PARK',
          recentCoverPovs: [],
          seed: `${slot.slotId}:arch-povs`,
        })
      : [];

  return script.slides.map((slide, idx) => {
    const isFinalCarouselSlide = totalSlides > 1 && idx === totalSlides - 1;
    const isBofuSingle = totalSlides === 1 && (slot.archetype === 'BOFU_OFFER_CLOSING' || slot.archetype === 'ARCHITECTURAL_LIFESTYLE');
    const isSplit = slot.archetype === 'SPLIT_THIS_OR_THAT' && idx === 0;
    const isHolidayGreeting = slot.archetype === 'HOLIDAY_GREETING' && idx === 0;

    // WAJIB: Final slide of any multi-slide carousel & BOFU closing ALWAYS use bright luxury SLIM_IVORY_FLOATING_BAR + rotational close-up hero architecture!
    if (isFinalCarouselSlide || isBofuSingle) {
      const cta = slide.ctaBadge || `Jadwalkan Survei ${projectName}`;
      const closingPovId: PovId =
        archCarouselPovs[idx] ||
        CLOSING_POV_POOL[stableHash(`${slot.slotId}:closing-pov`) % CLOSING_POV_POOL.length];
      const pov = POVS[closingPovId] || POVS.FRONTAL_2UNIT_HERO;
      const rv2 = pickRv2ReferenceForPov({
        povId: closingPovId,
        cluster: 'THE_PARK',
        usedKeys: usedRefKeys,
        seed: `${slot.slotId}:closing-ref`,
      });
      if (rv2?.key) usedRefKeys.add(rv2.key);
      const archRef = params.architectureRef || rv2?.file || pov.reference || DEFAULT_CLOSEUP_HERO_REF;

      const layoutKind = isFinalCarouselSlide ? 'closing_cta' : 'bofu_hero';
      const logo = pickArchetypeLogo({
        layout: layoutKind,
        slideIndex: idx,
        seed: `${slot.slotId}:s${idx}:logo`,
        usedCombos: usedLogoCombos,
        prevPos: prevLogoPos,
      });
      prevLogoPos = logo.logoPosition;

      const theme = THEMES.GOLDEN_MORNING_LUXURY;
      const words = slide.hookTop.trim().split(/\s+/);
      const splitAt = Math.max(1, Math.ceil(words.length / 2));
      const headline1 = words.slice(0, splitAt).join(' ');
      const headline2 = words.slice(splitAt).join(' ') || projectName;
      const subline = slide.hookHighlight || slide.bodyCopy.slice(0, 44) || `Hunian Nyaman di ${projectName}`;

      const cardPoints = (slot.sourceLoveLetterPoints.slice(0, 4).length > 0
        ? slot.sourceLoveLetterPoints.slice(0, 4)
        : [
            { id: 1, category: 'Legalitas', title: 'SHM & PBG', copy: 'Legalitas Jelas' },
            { id: 2, category: 'Keamanan', title: 'One-Gate 24 Jam', copy: 'Cluster & CCTV' },
            { id: 3, category: 'Desain', title: 'Japandi 2 Lantai', copy: 'Carport & Taman' },
            { id: 4, category: 'Lokasi', title: 'Dekat Solo Baru', copy: '5 Mnt RS Indriati' },
          ]
      ).map((p, i) => ({
        icon: ['shield', 'home', 'map-pin', 'key'][i % 4],
        title: p.title.split(/[:–—]/)[0].trim().slice(0, 22),
        sub: p.category.slice(0, 22),
      }));

      // Pilih selang-seling ketat 50% Cardless Editorial Megah vs 50% Card Super Megah (anti-repeat & anti-beruntun!)
      const lastUsedCardId = params.usedCardStyles && params.usedCardStyles.length > 0
        ? params.usedCardStyles[params.usedCardStyles.length - 1]
        : undefined;
      const lastWasCardless = lastUsedCardId
        ? POSTER_CLOSING_CARD_POOL.find((c) => c.id === lastUsedCardId)?.cardless
        : undefined;
      const cardCandidates = [...POSTER_CLOSING_CARD_POOL].sort(
        (a, b) => stableHash(`${slot.slotId}:card:${a.id}`) - stableHash(`${slot.slotId}:card:${b.id}`)
      );
      const alternatingPool = lastWasCardless !== undefined
        ? cardCandidates.filter((c) => c.cardless !== lastWasCardless)
        : cardCandidates;
      const chosenCard =
        alternatingPool.find((c) => !usedCards.has(c.id)) ||
        alternatingPool[0] ||
        cardCandidates.find((c) => !usedCards.has(c.id)) ||
        cardCandidates[0];

      const cardLines = buildCardPromptBlock({
        cardId: chosenCard.id,
        pov,
        headline1,
        headline2,
        subline,
        inkRule: theme.ink,
        materialDesc: chosenCard.id === 'ROYAL_EMERALD_MARBLE_ARCH'
          ? 'deep royal emerald lacquer with subtle fine satin sheen and brushed champagne-gold bevel frame'
          : 'warm luminous ivory marble with subtle fine champagne-gold veining',
        panelShapeDesc: chosenCard.cardless
          ? 'clean cardless architectural editorial typography floating over open bright sky'
          : 'grand sculptural floating luxury panel with double-bevel brushed champagne-gold metallic frame',
        iconStyleDesc: 'minimalist embossed circular brushed-gold ring medallion icons',
        ornamentDesc: 'subtle refined champagne-gold hairline accents',
        points: cardPoints,
        goldBar: { small: '', big: cta },
        footerText: `KENALI ${projectName.toUpperCase()} LEBIH DEKAT`,
      });

      const prompt = [
        MASTER_HEAD,
        chosenCard.cardless
          ? 'Format: grand cardless luxury Indonesian real estate editorial poster (NO heavy card box, pure architectural magazine prestige), vertical 3:4.'
          : 'Format: ultra-luxury Indonesian real estate showcase poster with grand bespoke card, vertical 3:4.',
        `STRICT ARCHITECTURAL PRESERVATION: elevated directly from the attached close-up architect render of ${projectName}. Preserve exact 2-story Japandi townhouse geometry, angled roofline, tall windows, wooden cladding, warm glowing interior lights, and crisp realistic morning sunlight shadows. Frame CLOSE and GRAND (2-3 hero units filling the middle 42% of the canvas — NEVER tiny distant row, keep paving foreground compact).`,
        ARCHITECTURE_LOCK,
        pov.camera,
        NO_PEOPLE_CLAUSE,
        theme.scene + SKY_SUFFIX,
        'BRIGHT, AIRY, LUMINOUS LUXURY MOOD: crystal-clear bright warm morning sky (NO dark brown scrim, NO muddy shadows). Realistic architectural sun-cast shadows on facade and paving.',
        archetypeLogoSafeZone(logo.logoPosition),
        NO_AI_LOGO_CLAUSE,
        MASTER_TAIL,
        TYPO_RULE,
        ...cardLines,
      ]
        .filter(Boolean)
        .join(' ');

      const expected = [headline1, headline2, subline, cta].filter(Boolean);
      return {
        slideNumber: slide.slideNumber,
        totalSlides,
        prompt,
        headline: slide.hookTop,
        subheadline: subline,
        ctaText: cta,
        meta: {
          model: POSTER_MODEL,
          archetype: slot.archetype,
          layout: layoutKind,
          themeId: chosenThemeId,
          cardStyle: chosenCard.id,
          isCardless: chosenCard.cardless,
          pov: closingPovId,
          reference: archRef,
          refKey: rv2?.key,
          logoPosition: logo.logoPosition,
          logoStyle: logo.logoStyle,
          allowSkyStretch: logo.allowSkyStretch,
          isMandatoryClosingCta: isFinalCarouselSlide,
          expectedText: expected,
        },
      };
    }

    if (isSplit) {
      const splitPovId: PovId = 'FRONTAL_2UNIT_HERO';
      const rv2 = pickRv2ReferenceForPov({
        povId: splitPovId,
        cluster: 'THE_PARK',
        usedKeys: usedRefKeys,
        seed: `${slot.slotId}:split-ref`,
      });
      if (rv2?.key) usedRefKeys.add(rv2.key);
      const archRef = params.architectureRef || rv2?.file || DEFAULT_CLOSEUP_HERO_REF;

      const logo = pickArchetypeLogo({
        layout: 'split_compare',
        slideIndex: idx,
        seed: `${slot.slotId}:split:logo`,
        usedCombos: usedLogoCombos,
        prevPos: prevLogoPos,
      });
      prevLogoPos = logo.logoPosition;

      const left = slide.leftLabel && !/kpr|aman|cicil/i.test(slide.leftLabel) ? slide.leftLabel : 'Japandi The Park';
      const right = slide.rightLabel && !/kpr|aman|cicil/i.test(slide.rightLabel) ? slide.rightLabel : 'Modern Classic';
      const prompt = [
        'Interactive Instagram "This OR That" vertical 3:4 split architectural comparison poster, bright crisp sunlit real estate editorial photography.',
        `STRICT ARCHITECTURAL PRESERVATION ON LEFT HALF: exact 50:50 vertical split down the center separated by a clean thin white vertical line. The LEFT half MUST faithfully preserve the exact 2-story Japandi townhouse facade from the attached reference photo of ${projectName} (exact angled roof pitch, tall vertical window, warm wood accents, clean white walls, and realistic sunlit shadows).`,
        `The RIGHT half shows a contrasting "${right}" luxury Indonesian 2-story house facade matched in exact camera distance, horizon height, scale, and bright morning daylight so both halves align seamlessly across the center divider.`,
        archetypeLogoSafeZone(logo.logoPosition),
        'Upper-left (cleanly below top 16% safe zone) bold white outlined tilted title reading "This". Bottom-right bold white outlined tilted title reading "That".',
        'Center of the vertical divider: warm dark-brown rounded square badge with bold white text reading "OR".',
        `Bottom-left clean warm dark-brown pill badge with crisp white text reading "${left}". Bottom-right clean warm dark-brown pill badge with crisp white text reading "${right}".`,
        NO_AI_LOGO_CLAUSE,
        'Zero typos, zero extra random text, clean bright high-contrast social media aesthetic.',
      ].join(' ');

      return {
        slideNumber: slide.slideNumber,
        totalSlides,
        prompt,
        headline: `${left} OR ${right}`,
        subheadline: slide.bodyCopy,
        meta: {
          model: POSTER_MODEL,
          archetype: slot.archetype,
          layout: 'split_compare',
          themeId: chosenThemeId,
          pov: splitPovId,
          reference: archRef, // WAJIB pakai referensi asli The Park agar arsitektur sisi kiri 100% akurat!
          refKey: rv2?.key,
          logoPosition: logo.logoPosition,
          logoStyle: logo.logoStyle,
          allowSkyStretch: logo.allowSkyStretch,
          isMandatoryClosingCta: false,
          expectedText: ['This', 'OR', 'That', left, right],
        },
      };
    }

    if (isHolidayGreeting && slot.holiday) {
      const logo = pickArchetypeLogo({
        layout: 'holiday_greeting',
        slideIndex: idx,
        seed: `${slot.slotId}:holiday:logo`,
        usedCombos: usedLogoCombos,
        prevPos: prevLogoPos,
      });
      prevLogoPos = logo.logoPosition;

      const prompt = [
        `Refined, respectful Indonesian holiday greeting poster for ${slot.holiday.name}, vertical 3:4.`,
        `Visual mood: ${slot.holiday.visualMood}.`,
        archetypeLogoSafeZone(logo.logoPosition),
        `Center-aligned elegant bold typography (starting cleanly below top 20%) reading "${slide.hookTop}".`,
        `Clean warm subtitle reading "${slide.bodyCopy}".`,
        `Small tasteful footer brand signature reading "${projectName}".`,
        slot.holiday.allowHardSellOnSesi1
          ? 'Warm inviting tone.'
          : 'STRICT RULE: NO prices, NO discount tags, NO hard-selling CTA — pure dignified holiday greeting.',
        NO_AI_LOGO_CLAUSE,
        'Zero typos, crisp Indonesian spelling, warm editorial quality.',
      ].join(' ');

      return {
        slideNumber: slide.slideNumber,
        totalSlides,
        prompt,
        headline: slide.hookTop,
        subheadline: slide.bodyCopy,
        meta: {
          model: POSTER_MODEL,
          archetype: slot.archetype,
          layout: 'holiday_greeting',
          themeId: chosenThemeId,
          reference: undefined,
          logoPosition: logo.logoPosition,
          logoStyle: logo.logoStyle,
          allowSkyStretch: logo.allowSkyStretch,
          isMandatoryClosingCta: false,
          expectedText: [slide.hookTop, projectName],
        },
      };
    }

    // Cover Hook (Human-Led like reference woman poster) OR Content Education Slide (with 4-variant anti-identical rhythm!)
    const isCover = idx === 0;
    const layoutKind = isCover ? 'cover_human' : 'content_edu';
    const isDarkCarouselTheme = chosenThemeId === 'DEEP_EMERALD_GOLD' || chosenThemeId === 'MIDNIGHT_SLATE_IVORY';
    const logo = pickArchetypeLogo({
      layout: layoutKind,
      slideIndex: idx,
      seed: `${slot.slotId}:s${idx}:logo`,
      usedCombos: usedLogoCombos,
      prevPos: prevLogoPos,
      isDarkTheme: isDarkCarouselTheme,
    });
    prevLogoPos = logo.logoPosition;

    const expected = [slide.hookTop, slide.hookHighlight || '', slide.bodyCopy].filter(Boolean);
    const emotionDirective =
      EMOTION_POSE_DIRECTIVES[slot.emotionTone || (slot.archetype === 'HUMAN_EMOTION_HOOK' ? 'PAIN_STRESS' : 'CONFUSED_THINKING')];

    // Untuk ARCHITECTURAL_LIFESTYLE slide 1..N-1: pakai POV & referensi arsitektur asli The Park yang bervariasi
    const archSlidePovId = archCarouselPovs[idx];
    const archSlidePov = archSlidePovId ? POVS[archSlidePovId] : undefined;
    const archSlideRv2 = archSlidePovId
      ? pickRv2ReferenceForPov({
          povId: archSlidePovId,
          cluster: 'THE_PARK',
          usedKeys: usedRefKeys,
          seed: `${slot.slotId}:arch-s${idx}`,
        })
      : undefined;
    if (archSlideRv2?.key) usedRefKeys.add(archSlideRv2.key);

    let eduVariant: EduLayoutVariant | undefined;
    if (!isCover) {
      eduVariant = shuffledEduLayouts.find((v) => !usedEduVariants.has(v)) || shuffledEduLayouts[(idx - 1) % shuffledEduLayouts.length];
      usedEduVariants.add(eduVariant);
    }

    const prompt = isCover
      ? [
          archSlidePov
            ? `Editorial Indonesian architectural lifestyle carousel cover for ${projectName}, vertical 3:4. ${ARCHITECTURE_LOCK} ${archSlidePov.camera}`
            : 'Editorial Indonesian luxury lifestyle social media carousel cover, vertical 3:4, natural sunlit indoor magazine photography.',
          `COHESIVE CAROUSEL VISUAL THEME ("${carouselTheme.label}"): ${carouselTheme.paletteDirective}.`,
          archSlidePov
            ? ''
            : `Subject: ${slot.characterPersona || slide.visualDirection || 'Attractive young Indonesian woman (27yo) with sleek shoulder-length dark brown hair, radiant natural complexion, wearing a tailored cream linen blazer over an ivory top, seated at a sunlit oak desk by a bright window (NO hijab)'}.`,
          archSlidePov ? '' : emotionDirective,
          archetypeLogoSafeZone(logo.logoPosition),
          archSlidePov
            ? 'Composition: bright open architectural framing with generous clean upper-left typography area cleanly below top 16% safe zone.'
            : 'Composition: position the person cleanly on the right 48% of the frame (head cleanly below top 16% logo safe zone), leaving bright soft-focus uncluttered negative space on the left 52% specifically for bold typography. NEVER cover the face with text.',
          `Upper-left bold chunky white sans-serif stacked headline (starting below top 16%) reading "${slide.hookTop}".`,
          slide.hookHighlight
            ? `Directly below headline, a slightly tilted ${carouselTheme.accentBox} reading "${slide.hookHighlight}" with subtle refined editorial accent strokes.`
            : '',
          slide.bodyCopy
            ? `Below the highlight box, clean legible white body copy reading "${slide.bodyCopy}" with a subtle fine underline stroke underneath.`
            : '',
          NO_AI_LOGO_CLAUSE,
          'Natural candid editorial photography, photogenic realistic skin texture, warm daylight, zero typos, exact Indonesian spelling.',
        ]
          .filter(Boolean)
          .join(' ')
      : [
          ...buildEduVariantDirective({
            variant: eduVariant!,
            theme: carouselTheme,
            slideNumber: slide.slideNumber,
            totalSlides,
            hookTop: slide.hookTop,
            bodyCopy: slide.bodyCopy,
            visualDirection: archSlidePov ? `${archSlidePov.label} of ${projectName}` : slide.visualDirection,
            logoPosition: logo.logoPosition,
          }),
          archSlidePov ? `${ARCHITECTURE_LOCK} ${archSlidePov.camera}` : '',
          archetypeLogoSafeZone(logo.logoPosition),
          NO_AI_LOGO_CLAUSE,
          'Minimalist layout, maximum readability, zero text clutter, exact Indonesian spelling, no typos.',
        ]
          .filter(Boolean)
          .join(' ');

    return {
      slideNumber: slide.slideNumber,
      totalSlides,
      prompt,
      headline: slide.hookTop,
      subheadline: slide.bodyCopy,
      meta: {
        model: POSTER_MODEL,
        archetype: slot.archetype,
        layout: layoutKind,
        themeId: chosenThemeId,
        ...(eduVariant ? { layoutVariant: eduVariant } : {}),
        ...(archSlidePovId ? { pov: archSlidePovId } : {}),
        reference: archSlideRv2?.file || archSlidePov?.reference || undefined,
        ...(archSlideRv2?.key ? { refKey: archSlideRv2.key } : {}),
        logoPosition: logo.logoPosition,
        logoStyle: logo.logoStyle,
        allowSkyStretch: Boolean(archSlidePov) ? true : logo.allowSkyStretch,
        isMandatoryClosingCta: false,
        expectedText: expected,
      },
    };
  });
}

/**
 * Tempel logo resmi The Park Townhouse (PNG asli, bebas distorsi AI) pada hasil render
 * slide Kalender Konten v2 melalui server/poster-composer.py.
 */
export async function applyOfficialLogoToArchetypeImage(params: {
  imagePath: string;
  meta: Pick<ArchetypePlannedImage['meta'], 'layout' | 'logoPosition' | 'logoStyle' | 'allowSkyStretch'>;
  logoPath?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const defaultLogo = path.resolve(process.cwd(), 'public', 'brand', 'logo-the-park.png');
  const fallbackLogo = path.resolve(process.cwd(), 'public', 'brand', 'logo-the-park-townhouse.png');
  const logoPath = params.logoPath || (fs.existsSync(defaultLogo) ? defaultLogo : fallbackLogo);
  const composerPy = path.resolve(process.cwd(), 'server', 'poster-composer.py');
  const pythonBin = process.env.POSTER_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

  const payload = JSON.stringify({
    image_path: params.imagePath,
    logo_path: logoPath,
    logo_position: params.meta.logoPosition || 'auto',
    logo_style: params.meta.logoStyle || 'auto',
    allow_sky_stretch: params.meta.allowSkyStretch,
    layout: params.meta.layout,
  });

  try {
    await execFileAsync(pythonBin, [composerPy, payload], { timeout: 40_000 });
    return { ok: true };
  } catch (err) {
    const e = err as { stderr?: string; message?: string };
    return { ok: false, error: (e.stderr || e.message || 'poster-composer gagal').trim().split('\n').pop() };
  }
}

/**
 * Stage 3: Ready-made Bank Konten Auto-Routing Hook
 * Menyimpan hasil render Kalender Konten v2 ke folder khusus "Hasil Kalender Konten"
 * di Google Drive proyek secara otomatis saat scheduler media diaktifkan.
 */
export async function saveCalendarAssetToBank(
  sql: postgres.Sql,
  params: {
    tenantId: string;
    projectId: string;
    projectName: string;
    slot: CalendarSlotV2;
    slideNumber: number;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    captionNotes: string;
  }
) {
  const tags = [
    'kalender-konten',
    params.slot.archetype.toLowerCase(),
    params.slot.funnel.toLowerCase(),
    ...(params.slot.holiday ? [params.slot.holiday.code.toLowerCase()] : []),
  ];
  return uploadGeneratedContentToBank(sql, {
    tenantId: params.tenantId,
    projectId: params.projectId,
    projectName: params.projectName,
    calendarSlotId: `${params.slot.slotId}_slide${params.slideNumber}`,
    fileName: params.fileName,
    mimeType: params.mimeType,
    buffer: params.buffer,
    funnelStage: params.slot.funnel,
    captionNotes: params.captionNotes,
    tags,
  });
}
