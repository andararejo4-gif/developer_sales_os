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
  pickCarouselLightingMood,
  pickCarouselPovs,
  pickCarouselStoryRhythm,
  pickRv2ReferenceForPov,
  type CarouselLightingMoodId,
  type CarouselStoryRhythmId,
  type PovId,
} from './pov-library';
import { SKY_SUFFIX, THEMES, TYPO_RULE } from './poster-engine';
import { MASTER_HEAD, MASTER_TAIL } from './visual-bible';
import { uploadGeneratedContentToBank } from './gdrive-client';
import { HUMANIZER_COPYWRITER_RULES_ID, sanitizeHookText } from './hook-humanizer';
import {
  applyBrandPalette,
  buildSpecialCampaignPosterPrompt,
  pickSpecialCampaignStyle,
  type SpecialCampaignStyleId,
} from './special-poster-engine';
import { pickTypographyPreset } from './typography-director';
import { buildLearnedTypographyDirective } from './typography-learning';
import { visualDnaToPromptFragment, type ProjectVisualContext } from './project-visual-kit';
import type { CalendarSlotV2, ContentArchetypeV2, EmotionToneV2 } from './content-calendar-v2';

const execFileAsync = promisify(execFile);

/** Persingkat di batas kata (tidak pernah memotong di tengah kata). */
function shortenAtWord(text: string, max: number): string {
  const t = String(text || '').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : t.slice(0, max)).trim();
}
const DEFAULT_CLOSEUP_HERO_REF = 'rv2-N06.jpg';
const CLOSING_POV_POOL: PovId[] = [
  'FRONTAL_2UNIT_HERO',
  'FRONTAL_3UNIT_BRIGHT',
  'DIAGONAL_STREET',
  'THREE_QUARTER_GLOW',
];

const NO_AI_LOGO_CLAUSE =
  'STRICTLY NO AI-drawn brand logo, emblem, crest, or watermark anywhere on the image — the official PNG brand logo will be composited separately into the reserved safe zone.';

const NO_SLIDE_NUMBER_CLAUSE =
  'NEGATIVE PROMPT — STRICTLY NO SLIDE NUMBERING: DO NOT draw any slide numbers, step numbers, numeric badges, counters, or pagination labels anywhere on the image (NO "01", "02", "03", "1", "2", "3", "4", "5", "Slide 2", "2/5", "CEK 01", or numbered circles/badges).';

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
  const sideGuard = ' Keep left/right 7% and bottom 12% clean safe margins so all text stays intact inside Instagram 4:5 (1080x1350) carousel & profile grid.';
  if (pos === 'top-left') {
    return `LOGO SAFE ZONE (MANDATORY): keep the top-left corner (top 14% height, left 42% width) 100% uncluttered and FREE of any text, faces, or badges; start all headlines below top 15% of the frame or aligned right so the official logo never overlaps.${sideGuard}`;
  }
  if (pos === 'top-right') {
    return `LOGO SAFE ZONE (MANDATORY): keep the top-right corner (top 14% height, right 42% width) 100% uncluttered and FREE of any text, faces, or badges; keep the subject head cleanly below top 15% of the frame so the official logo never overlaps.${sideGuard}`;
  }
  return `LOGO SAFE ZONE (MANDATORY): keep the top-center strip (top 14% height, middle 46% width) 100% uncluttered clean sky/background with ZERO text or objects; place headlines cleanly below top 15% of the frame.${sideGuard}`;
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

const SELECTIVE_FOCUS_HUMAN_CLAUSE =
  'SELECTIVE FOCUS & DEPTH OF FIELD (MAX 10% BLUR): keep the human subject tack-sharp in crisp photographic focus as the clear hero; apply ONLY subtle natural lens bokeh (maximum ~10% gentle blur, f/2.8-f/4 realism — NEVER heavy artificial blur or muddy background) on the left/right edges and far background so the typography sits cleanly with effortless legibility while the real setting stays recognizable.';

function buildEduVariantDirective(params: {
  variant: EduLayoutVariant;
  theme: CarouselVisualTheme;
  slideNumber: number;
  totalSlides: number;
  hookTop: string;
  bodyCopy: string;
  characterPersona?: string;
  sceneAction: string;
  cameraPov?: string;
  logoPosition: LogoPosition;
  hasHuman: boolean;
}): string[] {
  const {
    variant,
    theme,
    slideNumber,
    totalSlides,
    hookTop,
    bodyCopy,
    characterPersona,
    sceneAction,
    cameraPov,
    logoPosition,
    hasHuman,
  } = params;
  const subjectLine = hasHuman && characterPersona
    ? `CHARACTER CONTINUITY (SAME PERSON AS SLIDE 1): ${characterPersona}. ACTION IN THIS SLIDE: ${sceneAction}.`
    : `SCENE & ACTION: ${sceneAction}.`;
  const povLine = cameraPov ? `CAMERA POV: ${cameraPov}.` : 'CAMERA POV: natural candid 35mm editorial lifestyle framing.';
  const focusLine = hasHuman ? SELECTIVE_FOCUS_HUMAN_CLAUSE : 'Crisp full-bleed architectural/editorial daylight focus across the frame.';
  const fullBleedBase = `FULL-BLEED 4:5 (1080x1350 IG compact portrait) CINEMATIC EDITORIAL PHOTOGRAPHY (ZERO opaque PowerPoint boxes, ZERO 50:50 split cardboard panels; the real photograph fills 100% of the canvas edge-to-edge). COHESIVE COLOR GRADING ("${theme.label}"): ${theme.paletteDirective}.`;

  // Always keep typography away from the reserved logo corner and never covering the subject's face
  switch (variant) {
    case 'EDITORIAL_TOP_PHOTO':
      return [
        fullBleedBase,
        subjectLine,
        povLine,
        focusLine,
        'COMPOSITION: subject framed cleanly in the upper-middle 65% of the full-bleed photo with natural breathing room at the lower third; soft natural cinematic shadow falloff along the bottom 30% for crisp cardless text.',
        `LOWER-LEFT EDITORIAL TYPOGRAPHY (directly over the photo, no heavy box): bold crisp white/ivory headline "${hookTop}" accented with a thin brushed-gold hairline rule.`,
        bodyCopy ? `Directly below headline, clean legible light copy reading "${bodyCopy}".` : '',
        'Subtle small bottom-right corner indicator reading "Geser →".',
        NO_SLIDE_NUMBER_CLAUSE,
      ];
    case 'SOFT_FOCUS_CARD':
      return [
        fullBleedBase,
        subjectLine,
        povLine,
        focusLine,
        logoPosition === 'top-left'
          ? 'COMPOSITION: position the subject cleanly on the right 52% of the full-bleed frame; keep the left 48% softly out-of-focus (~10% subtle bokeh) as natural negative space below the top 18% logo zone.'
          : 'COMPOSITION: position the subject cleanly on the left 52% of the full-bleed frame; keep the right 48% softly out-of-focus (~10% subtle bokeh) as natural negative space below the top 18% logo zone.',
        `TYPOGRAPHY IN OPEN SIDE SPACE (floating cleanly over the subtle bokeh without covering the subject): bold crisp white headline "${hookTop}" with a subtle brushed-gold accent line.`,
        bodyCopy ? `Directly beneath headline, short punchy white body text with soft readability shadow reading "${bodyCopy}".` : '',
        'Subtle small bottom corner indicator reading "Geser →".',
        NO_SLIDE_NUMBER_CLAUSE,
      ];
    case 'NUMBERED_SPOTLIGHT':
      return [
        fullBleedBase,
        subjectLine,
        povLine,
        focusLine,
        'COMPOSITION: environmental wide-medium full-bleed portrait with the subject positioned naturally in the lower-right 55%, leaving clean airy architectural/window space on the upper-left (cleanly below top 18% safe zone).',
        `UPPER-LEFT MAGAZINE CALLOUT (cardless): bold crisp editorial headline "${hookTop}" with a sleek vertical champagne-gold accent bar beside it.`,
        bodyCopy ? `Short 1-line readable takeaway directly underneath: "${bodyCopy}".` : '',
        'Subtle small bottom-right corner indicator reading "Geser →".',
        NO_SLIDE_NUMBER_CLAUSE,
      ];
    case 'SIDE_FRAMED_LIFESTYLE': {
      const textOnLeft = logoPosition === 'top-right';
      return [
        fullBleedBase,
        subjectLine,
        povLine,
        focusLine,
        textOnLeft
          ? 'COMPOSITION: subject framed candidly on the right half of the full-bleed frame (head below top 16%); left half holds calm natural room/daylight background with gentle ~10% edge bokeh for crisp typography.'
          : 'COMPOSITION: subject framed candidly on the left half of the full-bleed frame (head below top 16%); right half holds calm natural room/daylight background with gentle ~10% edge bokeh for crisp typography.',
        `STACKED EDITORIAL TYPOGRAPHY (no heavy panel): bold high-contrast headline "${hookTop}" with a thin brushed-gold accent line underneath.`,
        bodyCopy ? `Concise crisp subtitle directly below: "${bodyCopy}".` : '',
        'Subtle small bottom corner indicator reading "Geser →".',
        NO_SLIDE_NUMBER_CLAUSE,
      ];
    }
    case 'PULL_QUOTE_STRIP':
      return [
        fullBleedBase,
        subjectLine,
        povLine,
        focusLine,
        'COMPOSITION: cinematic candid full-bleed frame with subject centered-upper (cleanly below top 16%) and clean open lower-center foreground.',
        `LOWER-CENTER PULL-QUOTE TYPOGRAPHY (cardless with thin vertical champagne-gold accent bar on left): bold crisp headline "${hookTop}".`,
        bodyCopy ? `Directly below inside a sleek slim ${theme.accentBox}: "${bodyCopy}".` : '',
        'Subtle small bottom-right corner indicator reading "Geser →".',
        NO_SLIDE_NUMBER_CLAUSE,
      ];
    case 'CHECKLIST_VISUAL_GRID':
      return [
        fullBleedBase,
        subjectLine,
        povLine,
        focusLine,
        'COMPOSITION: dynamic three-quarter candid full-bleed shot with subject in sharp focus on one side and clean natural ambient space along the lower-opposite edge.',
        `CLEAN EDITORIAL CHECKLIST CALLOUT (floating lightly over the full-bleed photo, zero big opaque box): small minimalist gold checkmark icon beside bold legible headline "${hookTop}".`,
        bodyCopy ? `Crisp short body line directly below: "${bodyCopy}".` : '',
        'Subtle small bottom-right corner indicator reading "Geser →".',
        NO_SLIDE_NUMBER_CLAUSE,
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
  /** Aksi spesifik karakter manusia yang selaras dengan poin slide ini (continuity dengan Slide 1) */
  sceneAction?: string;
  /** Sudut kamera / POV sinematik unik untuk slide ini */
  cameraPov?: string;
  /** WAJIB true jika slide menampilkan eksterior/fasad/cluster rumah -> otomatis mengunci referensi rv2 asli The Park! */
  showsArchitecture?: boolean;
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
    engine?: 'MARKETING_MULTI_POV' | 'EDUKASI_EDITORIAL' | 'SINGLE_POSTER' | 'HOLIDAY';
    archetype: ContentArchetypeV2;
    layout: 'cover_human' | 'content_edu' | 'marketing_pov' | 'split_compare' | 'holiday_greeting' | 'closing_cta' | 'bofu_hero';
    layoutVariant?: EduLayoutVariant;
    themeId: CarouselThemeId;
    lightingMood?: CarouselLightingMoodId;
    storyRhythm?: CarouselStoryRhythmId;
    specialStyle?: SpecialCampaignStyleId;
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

function repairJsonString(raw: string): string {
  let out = '';
  let inStr = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inStr) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inStr = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inStr = true;
      out += ch;
    }
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const clean = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const first = clean.indexOf('{');
  const last = clean.lastIndexOf('}');
  if (first === -1 || last <= first) return null;
  const slice = clean.slice(first, last + 1);
  try {
    return JSON.parse(slice) as Record<string, unknown>;
  } catch {
    try {
      return JSON.parse(repairJsonString(slice)) as Record<string, unknown>;
    } catch {
      return null;
    }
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
      caption: `Beli rumah itu soal prioritas jangka panjang. Dari 3 dilema ini, kamu tim kiri atau tim kanan? Tulis pilihanmu di komentar ya! #${projectName.replace(/[^a-zA-Z0-9]/g, '')}`,
      hashtags: [`#${projectName.replace(/[^a-zA-Z0-9]/g, '')}`, '#EdukasiProperti', '#TipsBeliRumah', '#SoloBaru'],
      slides: [
        {
          slideNumber: 1,
          role: 'COMPARISON',
          hookTop: 'Pilih Lokasi atau Value Ruang?',
          bodyCopy: 'Selisih 10 menit akses, dapat rumah 2 lantai lebih lega & hemat ratusan juta.',
          leftLabel: '12 Mnt Solo Baru',
          rightLabel: 'Tengah Kota Padat',
          visualDirection: 'Vertical 50:50 split educational comparison of authentic sunlit The Park townhouse vs dense city house',
        },
        {
          slideNumber: 2,
          role: 'COMPARISON',
          hookTop: 'Kenapa Plafon Tinggi Lebih Sejuk?',
          bodyCopy: 'Udara panas naik ke atas — plafon 3,8 M bikin ruang keluarga adem & hemat AC.',
          leftLabel: 'High Ceiling 3,8 M',
          rightLabel: 'Plafon Standar 2,8 M',
          visualDirection: 'Vertical 50:50 split educational comparison of authentic double-height living room vs standard ceiling room',
        },
        {
          slideNumber: 3,
          role: 'COMPARISON',
          hookTop: 'Lingkungan Ramai atau Privat?',
          bodyCopy: 'One Gate System & Security 24 Jam jaga privasi dan kenyamanan anak tiap hari.',
          leftLabel: 'One Gate 24 Jam',
          rightLabel: 'Akses Terbuka',
          visualDirection: 'Vertical 50:50 split educational comparison of authentic One-Gate exclusive entrance vs open residential street',
        },
        {
          slideNumber: 4,
          role: 'ARCHITECTURAL_CTA_CLOSING',
          hookTop: 'Prioritas Keluargamu yang Mana?',
          hookHighlight: 'SHM Pecah • Mulai Rp 698 Jt',
          bodyCopy: `Di ${projectName}, legalitas SHM sudah pecah per unit, Booking Rp 5 Juta resmi PT, tersedia Cash Tempo 24 bulan.`,
          ctaBadge: 'Jadwalkan Kunjungan',
          visualDirection: `Hero luxury architectural closing poster of ${projectName} in warm daylight`,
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

  const isEduArchetype =
    slot.archetype === 'HUMAN_EMOTION_HOOK' ||
    slot.archetype === 'MYTH_VS_FACT' ||
    slot.archetype === 'CHECKLIST_SAVEABLE';

  const EDU_FALLBACK_TIPS: Array<{
    hookTop: string;
    bodyCopy: string;
    sceneAction: string;
    cameraPov: string;
    showsArchitecture: boolean;
  }> = [
    {
      hookTop: 'Cek Jarak ke Fasum di Jam Sibuk',
      bodyCopy: 'Jangan cuma percaya brosur. Tes rute ke RS, sekolah, dan kantor pagi & sore hari.',
      sceneAction: 'checking a navigation map on her smartphone inside a sunlit car parked near a leafy main road, thoughtful focused expression',
      cameraPov: 'Candid over-the-shoulder three-quarter 35mm portrait inside bright car interior',
      showsArchitecture: false,
    },
    {
      hookTop: 'Pastikan SHM Pecah, Bukan Induk',
      bodyCopy: 'Sertifikat induk bikin AJB & KPR tertahan lama. Minta bukti SHM pecah + PBG sebelum booking.',
      sceneAction: 'reviewing neatly arranged property certificate folders and PBG documents on a bright oak table with a pen in hand, calm attentive expression',
      cameraPov: 'Medium close-up editorial 50mm side-angle across sunlit wooden table',
      showsArchitecture: false,
    },
    {
      hookTop: 'Hitung Biaya di Luar DP & Cicilan',
      bodyCopy: 'Siapkan pos BPHTB, AJB, balik nama, dan biaya provisi bank agar kas keluarga tetap aman.',
      sceneAction: 'jotting down budget notes in a sleek notebook beside a tablet and warm coffee cup in a bright modern living room, calm analytical gaze',
      cameraPov: 'Warm environmental medium shot 35mm angled slightly from the left near sunlit window',
      showsArchitecture: false,
    },
    {
      hookTop: 'Cek Lingkungan & Fasad Cluster Asli',
      bodyCopy: 'Lihat langsung lebar jalan, drainase, dan kualitas bangunan di lokasi sebelum tanda tangan.',
      sceneAction: 'standing calmly along the sunlit paved cluster lane admiring the 2-storey Japandi townhouses, relaxed confident natural expression',
      cameraPov: 'Wide environmental editorial 35mm lifestyle shot along the paved townhouse row',
      showsArchitecture: true,
    },
  ];

  const midPoints = [p1, p2, p3, ...(slot.sourceLoveLetterPoints.slice(3))];
  for (let i = 2; i < total; i += 1) {
    if (isEduArchetype) {
      const tip = EDU_FALLBACK_TIPS[(i - 2) % EDU_FALLBACK_TIPS.length];
      slides.push({
        slideNumber: i,
        role: 'EDUCATION_POINT',
        hookTop: tip.hookTop,
        bodyCopy: tip.bodyCopy,
        visualDirection: tip.sceneAction,
        sceneAction: tip.sceneAction,
        cameraPov: tip.cameraPov,
        showsArchitecture: tip.showsArchitecture,
      });
    } else {
      const pt = midPoints[(i - 2) % midPoints.length];
      slides.push({
        slideNumber: i,
        role: 'EDUCATION_POINT',
        hookTop: clipWords(pt.title, 30),
        bodyCopy: clipWords(pt.copy, 88),
        visualDirection: 'Clean bright Indonesian home editorial lifestyle scene with soft natural daylight',
        sceneAction: 'enjoying a calm everyday moment inside a bright airy modern Indonesian home',
        cameraPov: 'Natural 35mm candid lifestyle framing',
        showsArchitecture: slot.archetype === 'ARCHITECTURAL_LIFESTYLE',
      });
    }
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
/**
 * Programmatic Anti-Hallucination Guard (Zero Blunder Klaim Finansial/Promo):
 * Memastikan AI TIDAK PERNAH mengarang klaim angka/promo berbahaya ("0 DP", "DP 0%", "Tanpa DP",
 * "Bunga X%", "Diskon X%", "Cashback", "Cicilan X jt") yang TIDAK ADA di 99 Surat Cinta / Knowledge Base proyek!
 */
export function enforceVerifiedClaimsOnly(text: string, allowedCorpus: string): string {
  const clean = sanitizeHookText(text);
  if (!clean) return '';
  const corpusLower = String(allowedCorpus || '').toLowerCase();

  const guardedPatterns: Array<{ regex: RegExp; checkTerm: RegExp; replacement: string }> = [
    { regex: /\b(?:skema\s+)?(?:0\s*dp|dp\s*0%?|tanpa\s+dp|nol\s+dp)\b/gi, checkTerm: /\b(?:0\s*dp|dp\s*0|tanpa\s+dp)\b/, replacement: 'Skema Bayar Fleksibel' },
    { regex: /\b(?:diskon|potongan|cashback)\s+\d+(?:[.,]\d+)?\s*(?:%|jt|juta|rb|ribu)?\b/gi, checkTerm: /\b(?:diskon|potongan|cashback)\b/, replacement: 'Penawaran Resmi' },
    { regex: /\bbunga\s+\d+(?:[.,]\d+)?\s*%/gi, checkTerm: /\bbunga\s+\d/, replacement: 'Skema KPR Transparan' },
    { regex: /\bcicilan\s+(?:mulai\s+)?(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu)\b/gi, checkTerm: /\bcicilan\s+(?:mulai\s+)?(?:rp\.?\s*)?\d/, replacement: 'Simulasi KPR Transparan' },
    { regex: /\bgratis\s+(?:biaya|bphtb|ajb|notaris|pajak|kanopi|furniture)\b/gi, checkTerm: /\bgratis\s+(?:biaya|bphtb|ajb|notaris|pajak|kanopi|furniture)\b/, replacement: 'Transparan di Awal' },
  ];

  let out = clean;
  for (const rule of guardedPatterns) {
    if (rule.regex.test(out) && !rule.checkTerm.test(corpusLower)) {
      out = out.replace(rule.regex, rule.replacement);
    }
  }
  return out.replace(/\s{2,}/g, ' ').replace(/\s*•\s*•\s*/g, ' • ').trim();
}

export async function generateArchetypeScriptWithAi(params: {
  slot: CalendarSlotV2;
  projectName: string;
  city: string;
  knowledgeFacts?: string[];
  timeoutMs?: number;
}): Promise<AiCarouselScript> {
  const { slot, projectName, city } = params;
  const fallback = buildGroundedFallbackScript(slot, projectName);

  const apiKey = String(process.env.AI_ROUTER_API_KEY || '').trim();
  const baseUrl = String(
    process.env.AI_ROUTER_URL || process.env.AI_ROUTER_BASE_URL || 'https://9router.giivepro.com/v1'
  )
    .replace(/\/chat\/completions\/?$/i, '')
    .replace(/\/+$/, '');
  const model = String(process.env.AI_ROUTER_MODEL || 'andararejomakmurjosjis').trim();
  if (!apiKey) return fallback;

  const factsText = slot.sourceLoveLetterPoints
    .map((p, i) => `${i + 1}. [${p.category}] ${p.title}: ${p.copy}`)
    .join('\n');
  const kbText = (params.knowledgeFacts || []).length > 0
    ? `\nDATA KNOWLEDGE BASE RESMI PROYEK:\n${(params.knowledgeFacts || []).map((f, i) => `- [KB${i + 1}] ${f}`).join('\n')}`
    : '';
  const allowedFactCorpus = `${factsText}\n${kbText}`;

  const holidayBlock = slot.holiday
    ? `HARI BESAR HARI INI: ${slot.holiday.name} (${slot.holiday.dateIso}), sensitivitas=${slot.holiday.sensitivity}, allowHardSellOnSesi1=${slot.holiday.allowHardSellOnSesi1}. Mood: ${slot.holiday.visualMood}.`
    : 'Bukan hari besar khusus.';

  const isEduArchetype =
    slot.archetype === 'HUMAN_EMOTION_HOOK' ||
    slot.archetype === 'MYTH_VS_FACT' ||
    slot.archetype === 'CHECKLIST_SAVEABLE';
  const isMarketingCarousel =
    (slot.archetype === 'BOFU_OFFER_CLOSING' || slot.archetype === 'ARCHITECTURAL_LIFESTYLE') &&
    slot.totalSlides > 1;

  const eduIsolationRule = isEduArchetype
    ? `ATURAN MUTLAK TEMA EDUKASI (WAJIB PATUH 100%):
- Slide 1..${Math.max(1, slot.totalSlides - 1)} WAJIB 100% EDUKASI OBJEKTIF & BERGUNA bagi calon pembeli rumah (tips cek legalitas, cek biaya tersembunyi, cek rute jam sibuk, cek sirkulasi/bangunan, mitos vs fakta KPR).
- DILARANG KERAS menyebut nama proyek "${projectName}" atau menyalin fakta jarak/brosur lokasi proyek di Slide 1..${Math.max(1, slot.totalSlides - 1)}!
- BARU di Slide TERAKHIR (Slide ${slot.totalSlides}) hubungkan edukasi tersebut secara elegan ke solusi nyata "${projectName}" + CTA survei lokasi.`
    : isMarketingCarousel
      ? `ATURAN MUTLAK CAROUSEL TEMA MARKETING (MULTI-POV ARSITEKTUR — ENGINE KHUSUS MARKETING):
- Setiap slide (Slide 1..${slot.totalSlides}) adalah tur visual nyata "${projectName}" dari SUDUT POV BERBEDA-BEDA (Gerbang/Boulevard, Jalan Cluster, Interior Ruang Keluarga/Dapur/Courtyard, Clubhouse, hingga Fasad Hero Closing).
- SET "showsArchitecture": true di SEMUA slide (Slide 1..${slot.totalSlides}) — JANGAN gunakan format tips edukasi umum atau karakter wanita sedang duduk di meja.
- Setiap slide WAJIB menonjolkan 1 keunggulan nyata berbeda dari 99 Surat Cinta / Knowledge Base "${projectName}", ditutup CTA survei lokasi yang tajam di Slide ${slot.totalSlides}.`
      : `Hubungkan fakta resmi "${projectName}" secara natural & storytelling, tutup dengan CTA kuat di Slide ${slot.totalSlides}.`;

  const systemPrompt = `Kamu adalah Executive Creative Director & Senior Social Media Copywriter properti Indonesia kelas agensi top.
Tugasmu merancang naskah + arahan fotografi FULL-BLEED SINEMATIK untuk carousel/poster Instagram & TikTok yang TAJAM, CERDAS, RELATABLE, dan BIKIN ORANG BERHENTI SCROLL.

${HUMANIZER_COPYWRITER_RULES_ID}

${eduIsolationRule}

ATURAN CREATIVE DIRECTION & CONTINUITY (WAJIB):
1. CHARACTER CONTINUITY: Jika carousel memakai karakter manusia, Slide 2..${Math.max(1, slot.totalSlides - 1)} WAJIB menampilkan ORANG YANG SAMA dari Slide 1, tetapi sedang melakukan AKSI NYATA YANG BERBEDA & 100% NYAMBUNG dengan teks slide tersebut! Contoh: jika teks bicara soal "jarak ke fasilitas umum", tampilkan wanita itu sedang cek peta rute di mobil/HP; jika soal "SHM pecah", tampilkan dia sedang memeriksa map sertifikat di meja terang.
2. VARIASI POV KAMERA: Setiap slide WAJIB punya "cameraPov" yang berbeda (contoh: medium close-up, over-the-shoulder, three-quarter candid, wide environmental portrait, eye-level architectural).
3. ATURAN ARSITEKTUR ("showsArchitecture"): Set "showsArchitecture": true HANYA jika slide tersebut menampilkan eksterior rumah / fasad / jalan cluster townhouse (agar sistem mengunci foto referensi asli ${projectName}). Jika murni scene manusia di dalam mobil/meja/interior umum tanpa fasad rumah, set "showsArchitecture": false.
4. TEKS SINGKAT & TAJAM:
   - Slide 1 (COVER_HOOK): hookTop MAKS 3-4 kata, hookHighlight MAKS 3 kata (punchline tajam), bodyCopy MAKS 12 kata.
   - Slide 2..N-1 (EDUCATION_POINT): 1 slide = 1 ide tajam, hookTop MAKS 5-6 kata, bodyCopy MAKS 14 kata.
   - Slide Terakhir (ARCHITECTURAL_CTA_CLOSING): role="ARCHITECTURAL_CTA_CLOSING", showsArchitecture=true, ctaBadge kuat & meyakinkan.
5. KHUSUS SPLIT_THIS_OR_THAT (WAJIB 4 slide — EDUKASI DILEMA PEMBELI BERKELAS):
   - Slide 1-3 mengangkat DILEMA NYATA & LOGIS pembeli rumah (Slide 1 Lokasi vs Value Ruang, Slide 2 Desain & Sirkulasi Plafon 3,8M, Slide 3 Privasi One Gate / Finansial Cash Tempo & SHM Pecah).
   - WAJIB: hookTop = pertanyaan edukatif singkat (maks 6 kata), leftLabel & rightLabel MAKS 22 karakter (ringkas, sopan, elegan), bodyCopy = 1 kalimat insight edukasi properti (maks 12 kata).
   - DILARANG KERAS menulis kata "Generic", "${projectName}:", "lo", "nemplok", atau mengejek kompetitor secara kasar!
   - Slide 4 WAJIB role="ARCHITECTURAL_CTA_CLOSING".
6. Kembalikan HANYA JSON RINGKAS & VALID (tanpa newline mentah di dalam string, tanpa markdown):
{
  "caption": "caption IG/TikTok 2-3 kalimat natural bahasa ngobrol + CTA",
  "hashtags": ["#tag1", "#tag2", "#tag3"],
  "slides": [
    {
      "slideNumber": 1,
      "role": "COVER_HOOK|EDUCATION_POINT|COMPARISON|HOLIDAY_GREETING|ARCHITECTURAL_CTA_CLOSING",
      "hookTop": "2-5 kata tajam & lugas",
      "hookHighlight": "opsional 2-3 kata punchline",
      "bodyCopy": "1 kalimat konkret maks 14 kata",
      "ctaBadge": "wajib di slide terakhir",
      "sceneAction": "English concise vivid action (max 18 words) of the woman/scene matching this slide text",
      "cameraPov": "English camera lens & angle (max 10 words), distinct per slide",
      "showsArchitecture": false
    }
  ]
}`;

  const userPrompt = `PROYEK: ${projectName} (${city})
ARCHETYPE: ${slot.archetype}
FORMAT: ${slot.mediaFormat}, TOTAL SLIDES: ${slot.totalSlides}, FUNNEL: ${slot.funnel}
KARAKTER MANUSIA TERKUNCI (JAGA KONSISTENSI DI SEMUA SLIDE): ${slot.characterPersona || 'Attractive young Indonesian woman (27yo), sleek shoulder-length dark hair, cream linen blazer (NO hijab)'}
ARAHAN SUDUT PANDANG: ${slot.angleDirection}
${holidayBlock}

ATURAN ZERO-HALUSINASI FAKTA (PELANGGARAN BERAT JIKA DILANGGAR):
- DILARANG KERAS mengarang angka, harga, "0 DP", "Tanpa DP", "DP 0%", "bunga X%", "diskon X%", "gratis BPHTB/notaris", atau jarak tempuh yang TIDAK ADA di daftar FAKTA 99 SURAT CINTA & KNOWLEDGE BASE di bawah!
- Semua klaim produk/skema bayar/lokasi WAJIB 100% bersumber dari data resmi yang diberikan. Jika tidak tertulis angka DP/harga, tulis ajakan cek skema/simulasi resmi tanpa mengarang angka!

FAKTA RESMI 99 SURAT CINTA (sebagai landasan topik & jembatan Slide Terakhir — JANGAN dijadikan brosur mentah di slide edukasi!):
${factsText || '- Hunian modern nyaman & legalitas jelas.'}${kbText}

Rancang tepat ${slot.totalSlides} slide dengan kualitas agensi kreatif terbaik dalam JSON valid.`;

  const callRouter = async (messages: Array<{ role: string; content: string }>, temperature: number, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          stream: false,
          temperature,
          max_tokens: 5000,
          response_format: { type: 'json_object' },
          messages,
        }),
        signal: controller.signal,
      });
      const raw = await resp.text();
      if (!resp.ok) {
        console.warn(`[poster-archetype-ai] router HTTP ${resp.status}: ${raw.slice(0, 220)}`);
        return null;
      }
      const content = parseRouterContent(raw);
      const parsed = extractJsonObject(content);
      if (!parsed) {
        console.warn(`[poster-archetype-ai] JSON parse failed (len=${content.length}): ${content.slice(0, 240)}`);
      }
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    // PASS 1: Creative Director & Copywriter (model thinking butuh 20-55 dtk untuk JSON 6 slide penuh)
    const pass1 = await callRouter(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      0.8,
      params.timeoutMs || 90_000
    );
    if (!pass1 || !Array.isArray(pass1.slides) || pass1.slides.length === 0) return fallback;

    // PASS 2: Strict Editorial Critic & Humanizer (mengkritisi & mempertajam draf Pass 1!)
    let finalParsed = pass1;
    try {
      const criticPrompt = `Kamu adalah Chief Editor & Humanizer (standar blader/humanizer + Creative Director properti Indonesia).
Audit & PERBAIKI JSON draf carousel berikut secara tegas:
1. HOOK & TEKS: Jika ada kalimat datar, klise AI ("bukan sekadar", "hunian impian", "solusi tepat"), atau bahasa brosur kaku -> TULIS ULANG jadi bahasa ngobrol Indonesia yang tajam, konkret, bikin berhenti scroll!
2. KEMURNIAN EDUKASI (${isEduArchetype ? 'AKTIF' : 'NON-AKTIF'}): ${isEduArchetype ? `Pastikan Slide 1..${slot.totalSlides - 1} 100% tips edukasi pembeli rumah (ZERO hard-sell atau menyebut "${projectName}"); hanya Slide ${slot.totalSlides} yang menawarkan "${projectName}".` : 'Pastikan alur storytelling mengalir natural.'}
3. ZERO-HALUSINASI KLAIM (KRITIS): Periksa semua teks — HAPUS/GANTI segera jika ada klaim yang TIDAK ADA di data resmi (mis. "0 DP", "Tanpa DP", "diskon X%", "bunga X%", "gratis biaya", atau harga/jarak karangan sendiri).
4. CONTINUITY & POV: Pastikan tiap slide punya "sceneAction" yang benar-benar nyambung dengan teksnya dan "cameraPov" yang berbeda antar slide.
5. ARSITEKTUR GATE: Pastikan "showsArchitecture" bernilai true HANYA jika slide menampilkan eksterior rumah/cluster (dan selalu true pada slide terakhir).

Kembalikan HANYA JSON final yang sudah disempurnakan dengan skema persis sama.`;

      const pass2 = await callRouter(
        [
          { role: 'system', content: criticPrompt },
          { role: 'user', content: JSON.stringify(pass1) },
        ],
        0.55,
        45_000
      );
      if (pass2 && Array.isArray(pass2.slides) && pass2.slides.length >= Math.min(pass1.slides.length, slot.totalSlides)) {
        finalParsed = pass2;
      }
    } catch {
      // Jika Pass 2 timeout, tetap gunakan hasil Pass 1 yang sudah valid
    }

    const slides: AiCarouselSlideScript[] = (finalParsed.slides as Array<Record<string, unknown>>)
      .slice(0, slot.totalSlides)
      .map((s: Record<string, unknown>, idx: number) => {
        const fb = fallback.slides[Math.min(idx, fallback.slides.length - 1)];
        const sceneAction = String(s.sceneAction || s.visualDirection || fb.sceneAction || fb.visualDirection).trim();
        return {
          slideNumber: idx + 1,
          role: (String(s.role || fb.role || 'EDUCATION_POINT') as AiCarouselSlideScript['role']),
          hookTop: enforceVerifiedClaimsOnly(String(s.hookTop || '').trim(), allowedFactCorpus) || fb.hookTop,
          hookHighlight: s.hookHighlight ? enforceVerifiedClaimsOnly(String(s.hookHighlight).trim(), allowedFactCorpus) : undefined,
          bodyCopy: enforceVerifiedClaimsOnly(String(s.bodyCopy || '').trim(), allowedFactCorpus) || fb.bodyCopy,
          ctaBadge: s.ctaBadge ? enforceVerifiedClaimsOnly(String(s.ctaBadge).trim(), allowedFactCorpus) : undefined,
          visualDirection: String(s.visualDirection || sceneAction).trim(),
          sceneAction,
          cameraPov: String(s.cameraPov || fb.cameraPov || 'Natural 35mm candid editorial framing').trim(),
          showsArchitecture: typeof s.showsArchitecture === 'boolean' ? s.showsArchitecture : Boolean(fb.showsArchitecture),
          leftLabel: s.leftLabel ? String(s.leftLabel).trim() : undefined,
          rightLabel: s.rightLabel ? String(s.rightLabel).trim() : undefined,
        };
      });

    // Enforce Mandatory Architectural CTA Closing Slide on EVERY multi-slide carousel
    if (slot.totalSlides > 1 && slides.length > 1) {
      const last = slides[slides.length - 1];
      last.role = 'ARCHITECTURAL_CTA_CLOSING';
      last.showsArchitecture = true;
      if (!last.ctaBadge) {
        last.ctaBadge = `Jadwalkan Survei ${projectName} Sekarang →`;
      }
    }

    return {
      archetype: slot.archetype,
      aiGenerated: true,
      caption: enforceVerifiedClaimsOnly(String(finalParsed.caption || fallback.caption).trim(), allowedFactCorpus),
      hashtags: Array.isArray(finalParsed.hashtags)
        ? finalParsed.hashtags.map(String).filter(Boolean).slice(0, 8)
        : fallback.hashtags,
      slides,
    };
  } catch {
    return fallback;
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
  city?: string;
  architectureRef?: string;
  usedRefKeys?: string[];
  usedThemeIds?: CarouselThemeId[];
  usedCardStyles?: CardStyleId[];
  usedSpecialStyles?: SpecialCampaignStyleId[];
  forceSpecialStyle?: SpecialCampaignStyleId;
  visualContext?: ProjectVisualContext;
}): ArchetypePlannedImage[] {
  const { slot, script, projectName } = params;
  const visualContext = params.visualContext;
  const nonPark = Boolean(visualContext && !visualContext.isDefaultThePark);
  const brandKit = nonPark ? visualContext!.brandKit : null;
  const contactWa = brandKit?.whatsappNumber || '0882-0073-92379';
  const contactName = brandKit?.whatsappName || 'Mr. Andara';
  const contactIg = brandKit?.instagramHandle || '@theparktownhouse';
  const footerContactText = `Hubungi Kami: ${contactWa} (${contactName}${contactIg ? ` • ${contactIg}` : ''}) | ${projectName.toUpperCase()} — Exclusive Residential & Townhouse`;
  const nonParkAssetForPov = (povId: string, seed: string) => {
    if (!nonPark || !visualContext) return undefined;
    const zones = visualContext.availableZones;
    if (zones.length === 0) return undefined;
    const preferredZone = /INTERIOR/i.test(povId)
      ? zones.find((z) => z === 'INTERIOR_LIVING' || z === 'INTERIOR_KITCHEN_BEDROOM') ||
        zones.find((z) => z.startsWith('INTERIOR'))
      : /GATE|BOULEVARD/i.test(povId)
      ? zones.find((z) => z === 'GERBANG_FASILITAS')
      : /STREET/i.test(povId)
      ? zones.find((z) => z === 'JALAN_CLUSTER')
      : zones.find((z) => z === 'FASAD_UTAMA');
    const zone = preferredZone || zones[0];
    const assets = visualContext.assetsByZone[zone] || [];
    if (assets.length === 0) return undefined;
    return assets[stableHash(`${seed}:projref:${zone}`) % assets.length];
  };
  const nonParkDna = (asset?: { extractedVisualDna?: string }) =>
    asset ? visualDnaToPromptFragment(asset.extractedVisualDna || '') : '';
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

  // Engine terpisah: SEMUA carousel Tema Marketing (BOFU_OFFER_CLOSING & ARCHITECTURAL_LIFESTYLE > 1 slide)
  // WAJIB memakai Reference-First Multi-POV Engine (pov-library.ts: 19 POV nyata + 4 Lighting Mood + 4 Story Rhythm).
  // Edukasi (HUMAN_EMOTION_HOOK / MYTH_VS_FACT / CHECKLIST_SAVEABLE) tetap 100% di engine edukasi sendiri.
  const isMarketingCarousel =
    (slot.archetype === 'ARCHITECTURAL_LIFESTYLE' || slot.archetype === 'BOFU_OFFER_CLOSING') &&
    totalSlides > 1;
  const storyRhythm: CarouselStoryRhythmId | undefined = isMarketingCarousel
    ? pickCarouselStoryRhythm(`${slot.slotId}:rhythm`)
    : undefined;
  const lightingMood = isMarketingCarousel
    ? pickCarouselLightingMood(`${slot.slotId}:light`)
    : undefined;
  const archCarouselPovs: PovId[] = isMarketingCarousel
    ? pickCarouselPovs({
        count: totalSlides,
        recentCoverPovs: [],
        seed: `${slot.slotId}:arch-povs`,
        rhythm: storyRhythm,
        includeInterior: true,
      })
    : [];

  const planned = script.slides.map((slide, idx) => {
    const isFinalCarouselSlide = totalSlides > 1 && idx === totalSlides - 1;
    const isBofuSingle = totalSlides === 1 && (slot.archetype === 'BOFU_OFFER_CLOSING' || slot.archetype === 'ARCHITECTURAL_LIFESTYLE');
    const isSplit = slot.archetype === 'SPLIT_THIS_OR_THAT' && !isFinalCarouselSlide;
    const isHolidayGreeting = slot.archetype === 'HOLIDAY_GREETING' && idx === 0;

    // WAJIB: Final slide of any multi-slide carousel & BOFU closing ALWAYS use bright luxury Cardless/Card Megah + rotational hero architecture!
    if (isFinalCarouselSlide || isBofuSingle) {
      const cta = slide.ctaBadge || `Jadwalkan Survei ${projectName}`;
      const closingPovId: PovId =
        archCarouselPovs[idx] ||
        CLOSING_POV_POOL[stableHash(`${slot.slotId}:closing-pov`) % CLOSING_POV_POOL.length];
      const pov = POVS[closingPovId] || POVS.FRONTAL_2UNIT_HERO;
      const rv2 = pickRv2ReferenceForPov({
        povId: closingPovId,
        cluster: 'ALL',
        usedRefKeys,
        seed: `${slot.slotId}:closing-ref`,
      });
      if (rv2?.key) usedRefKeys.add(rv2.key);
      const closingProjAsset = nonPark
        ? nonParkAssetForPov(closingPovId, `${slot.slotId}:closing-ref`)
        : undefined;
      const archRef = nonPark
        ? params.architectureRef || closingProjAsset?.fileName || ''
        : params.architectureRef || rv2?.file || pov.reference || DEFAULT_CLOSEUP_HERO_REF;

      // VARIASI KHUSUS SINGLE POSTER MARKETING / BOFU (~50% bergantian dengan Gaya Utama Cardless/Card Megah)
      // 4 gaya: 3D Hero Metric Couple, Editorial Newspaper, Dynamic Hand-Out Float, Luxury Spec + Phone (100% Reference-First rv2!)
      // Semua Single Poster BOFU memakai Special Campaign Poster Engine v6 (Multi-POV + Grand Luxury Footer WA Resmi)
      const useSpecialCampaign = isBofuSingle || Boolean(params.forceSpecialStyle);
      if (useSpecialCampaign) {
        const chosenSpecial =
          params.forceSpecialStyle ||
          pickSpecialCampaignStyle(`${slot.slotId}:special`, params.usedSpecialStyles);
        const corpus = slot.sourceLoveLetterPoints.map((p) => `${p.title} ${p.copy}`).join(' ');
        const sp = buildSpecialCampaignPosterPrompt({
          slot,
          styleId: chosenSpecial,
          projectName,
          city: params.city || 'Solo Baru, Sukoharjo',
          headline: slide.hookTop,
          subheadline: slide.hookHighlight || slide.bodyCopy,
          ctaText: cta,
          pov,
          archRef,
          visualContext: params.visualContext,
          sanitizer: (t) => enforceVerifiedClaimsOnly(t, corpus),
        });

        return {
          slideNumber: slide.slideNumber,
          totalSlides,
          prompt: sp.prompt,
          headline: sp.bundle.headline,
          subheadline: sp.bundle.subheadline,
          ctaText: sp.bundle.cta,
          meta: {
            model: POSTER_MODEL,
            engine: 'SINGLE_POSTER',
            archetype: slot.archetype,
            layout: 'bofu_hero',
            themeId: chosenThemeId,
            specialStyle: sp.styleId,
            pov: sp.sceneZone,
            reference: sp.archRef,
            refKey: nonPark ? undefined : sp.archRef.replace(/^rv2-|\.jpg$/gi, ''),
            logoPosition: sp.logoPosition,
            logoStyle: sp.logoStyle,
            allowSkyStretch: sp.allowSkyStretch,
            isMandatoryClosingCta: false,
            expectedText: sp.expectedText,
          },
        };
      }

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
            { id: 1, category: 'Legalitas', title: 'SHM Pecah per Unit', copy: 'Legalitas Jelas' },
            { id: 2, category: 'Keamanan', title: 'One Gate System', copy: 'Security 24 Jam' },
            { id: 3, category: 'Hunian', title: 'Dua Lantai', copy: 'Carport Lebar' },
            { id: 4, category: 'Akses', title: '12 Mnt Lifestyle Hub', copy: 'Solo Baru' },
          ]
      ).map((p, i) => ({
        icon: ['shield', 'home', 'map-pin', 'key'][i % 4],
        title: shortenAtWord(p.title.split(/[:–—]/)[0].trim(), 22),
        sub: shortenAtWord(p.category, 22),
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
        subline: '',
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
        footerText: footerContactText,
      });

      const prompt = [
        MASTER_HEAD,
        chosenCard.cardless
          ? 'Format: grand cardless luxury Indonesian real estate closing poster (NO heavy card box, pure architectural magazine prestige, bold punchy headline with NO tiny filler subheadline), vertical 4:5 (1080x1350 IG compact).'
          : 'Format: ultra-luxury Indonesian real estate closing poster with grand emerald-gold bespoke card (bold punchy headline with NO tiny filler subheadline), vertical 4:5 (1080x1350 IG compact).',
        nonPark
          ? `STRICT ARCHITECTURAL PRESERVATION: elevated directly from the attached reference render of ${projectName}${nonParkDna(closingProjAsset) ? ` (${nonParkDna(closingProjAsset)})` : ''}. Preserve exact floors, roof form, wall colors, materials, and proportions from the attached reference; frame CLOSE and GRAND (2-3 hero units filling the middle 42% of the canvas, keep paving foreground compact).`
          : `STRICT ARCHITECTURAL PRESERVATION: elevated directly from the attached close-up architect render of ${projectName}. Preserve exact 2-story Japandi townhouse geometry, angled roofline, tall windows, wooden cladding, warm glowing interior lights, and realistic architectural shadows. Frame CLOSE and GRAND (2-3 hero units filling the middle 42% of the canvas — NEVER tiny distant row, keep paving foreground compact).`,
        ARCHITECTURE_LOCK,
        pov.camera,
        NO_PEOPLE_CLAUSE,
        lightingMood ? lightingMood.directive : theme.scene + SKY_SUFFIX,
        lightingMood
          ? ''
          : 'RICH EMERALD-GOLD LUXURY MOOD: deep-emerald atmospheric top contrast melting smoothly into bright sunlit architecture with warm sun-cast shadows.',
        nonPark && brandKit
          ? `GRAND LUXURY ARCHITECTURAL FOOTER (bottom 10-12% of canvas, prestigious split curved design): LEFT HALF smooth curved warm-ivory panel with ${brandKit.accentHex} upper border & ${brandKit.primaryHex} WhatsApp icon reading "Hubungi Kami:", bold "${contactWa}", and "${contactName}${contactIg ? ` • ${contactIg}` : ''}"; RIGHT HALF ${brandKit.primaryHex} bar with ${brandKit.accentHex} hairline reading "${projectName.toUpperCase()}" and "${brandKit.tagline || 'Residential Property'}".`
          : `GRAND LUXURY ARCHITECTURAL FOOTER (bottom 10-12% of canvas, prestigious split curved design): LEFT HALF smooth curved warm-ivory panel with gold upper border & emerald WhatsApp icon reading "Hubungi Kami:", bold "0882-0073-92379", and "Mr. Andara • @theparktownhouse"; RIGHT HALF deep-emerald (#0A3D2C) bar with gold hairline reading "${projectName.toUpperCase()}" and "Exclusive Residential & Townhouse".`,
        archetypeLogoSafeZone(logo.logoPosition),
        NO_AI_LOGO_CLAUSE,
        NO_SLIDE_NUMBER_CLAUSE,
        MASTER_TAIL,
        pickTypographyPreset({ seed: `${slot.slotId}:closing-typo` }).closingCtaRule,
        buildLearnedTypographyDirective('CLOSING_CTA'),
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
          engine: isMarketingCarousel ? 'MARKETING_MULTI_POV' : isBofuSingle ? 'SINGLE_POSTER' : 'EDUKASI_EDITORIAL',
          archetype: slot.archetype,
          layout: layoutKind,
          themeId: chosenThemeId,
          ...(lightingMood ? { lightingMood: lightingMood.id } : {}),
          ...(storyRhythm ? { storyRhythm } : {}),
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

    // =========================================================================
    // ENGINE KHUSUS CAROUSEL MARKETING MULTI-POV (Slide 1..N-1)
    // 100% Reference-First dari 66 render rv2 asli + 19 POV + 4 Lighting Mood + 4 Story Rhythm
    // Terpisah total dari engine Edukasi (zero human classroom / zero edu template)!
    // =========================================================================
    if (isMarketingCarousel && archCarouselPovs[idx]) {
      const mktPovId = archCarouselPovs[idx];
      const mktPov = POVS[mktPovId] || POVS.DIAGONAL_STREET;
      const mktRv2 = pickRv2ReferenceForPov({
        povId: mktPovId,
        cluster: 'ALL',
        usedRefKeys,
        seed: `${slot.slotId}:mkt-s${idx}`,
      });
      if (mktRv2?.key) usedRefKeys.add(mktRv2.key);
      const mktRef = params.architectureRef || mktRv2?.file || mktPov.reference || DEFAULT_CLOSEUP_HERO_REF;

      const isTwilight = lightingMood?.id === 'TWILIGHT_BLUE_HOUR' || mktPovId === 'TWILIGHT_FACADE_GLOW' || mktPovId === 'GATE_NIGHT_ILLUMINATED';
      const logo = pickArchetypeLogo({
        layout: 'closing_cta',
        slideIndex: idx,
        seed: `${slot.slotId}:mkt-s${idx}:logo`,
        usedCombos: usedLogoCombos,
        prevPos: prevLogoPos,
        isDarkTheme: isTwilight,
      });
      prevLogoPos = logo.logoPosition;

      const useCardless = idx % 2 === 0;
      const expected = [slide.hookTop, slide.hookHighlight || '', slide.bodyCopy].filter(Boolean);
      const isInteriorOrSpecial = mktPov.sceneKind === 'INTERIOR' || mktPov.sceneKind === 'CLUBHOUSE' || mktPov.sceneKind === 'GATE';
      const prompt = [
        MASTER_HEAD,
        `FULL-BLEED 4:5 (1080x1350 IG compact) luxury Indonesian real estate marketing carousel slide for ${projectName} — Reference-First Multi-POV Architectural Showcase (${storyRhythm}, POV: ${mktPov.label}).`,
        `STRICT ARCHITECTURAL FIDELITY (REFERENCE-FIRST): elevate directly from the attached architect render (${mktRef}) WITHOUT altering building geometry, roof slope, window shapes, or layout. ${isInteriorOrSpecial ? mktPov.rowRule : `${ARCHITECTURE_LOCK} ${mktPov.rowRule}`}`,
        mktPov.camera,
        lightingMood ? lightingMood.directive : '',
        NO_PEOPLE_CLAUSE,
        `COHESIVE VISUAL THEME ("${carouselTheme.label}"): ${carouselTheme.paletteDirective}.`,
        archetypeLogoSafeZone(logo.logoPosition),
        useCardless
          ? `CARDLESS EDITORIAL TYPOGRAPHY (placed cleanly in open ${mktPov.skyZone} negative space below top 16% safe zone, NEVER blocking focal architecture): bold luxury headline "${slide.hookTop}"${slide.hookHighlight ? ` paired with sleek ${carouselTheme.accentBox} reading "${slide.hookHighlight}"` : ''}, and crisp concise subtitle "${slide.bodyCopy}".`
          : `BESPOKE FLOATING LUXURY ACCENT BAR (compact frosted ivory/champagne card placed cleanly in ${mktPov.skyZone} or lower safe margin, preserving 75%+ unobstructed architectural view): headline "${slide.hookTop}"${slide.hookHighlight ? ` • "${slide.hookHighlight}"` : ''}, concise subtitle "${slide.bodyCopy}".`,
        'Subtle small bottom-right corner indicator reading "Geser →".',
        NO_AI_LOGO_CLAUSE,
        NO_SLIDE_NUMBER_CLAUSE,
        MASTER_TAIL,
        TYPO_RULE,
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
          engine: 'MARKETING_MULTI_POV',
          archetype: slot.archetype,
          layout: 'marketing_pov',
          themeId: chosenThemeId,
          ...(lightingMood ? { lightingMood: lightingMood.id } : {}),
          ...(storyRhythm ? { storyRhythm } : {}),
          isCardless: useCardless,
          pov: mktPovId,
          reference: mktRef,
          refKey: mktRv2?.key,
          logoPosition: logo.logoPosition,
          logoStyle: logo.logoStyle,
          allowSkyStretch: !mktPov.interiorFocus,
          isMandatoryClosingCta: false,
          expectedText: expected,
        },
      };
    }

    if (isSplit) {
      const roundIdx = idx % 3;
      const splitRoundConfig: Array<{
        povId: PovId;
        fallbackRef: string;
        leftFidelity: string;
        rightContrast: (rightLabel: string) => string;
        defaultQuestion: string;
        defaultLeft: string;
        defaultRight: string;
        defaultInsight: string;
      }> = [
        {
          povId: 'FRONTAL_2UNIT_HERO',
          fallbackRef: 'rv2-N10.jpg',
          leftFidelity: `The LEFT half MUST faithfully preserve the exact 2-story modern tropical townhouse facade from the attached reference photo of ${projectName} (asymmetric single-slope roof with warm teak soffit, tall vertical & trapezoid windows, clean white walls, dark charcoal ground level, pink tabebuia).`,
          rightContrast: (r) => `The RIGHT half shows a contrasting "${r}" Indonesian house facade matched in exact camera distance, horizon height, scale, and bright morning daylight.`,
          defaultQuestion: 'Pilih Lokasi atau Value Ruang?',
          defaultLeft: '12 Mnt Solo Baru',
          defaultRight: 'Tengah Kota Padat',
          defaultInsight: 'Selisih 10 menit akses, dapat 2 lantai lega & hemat ratusan juta.',
        },
        {
          povId: 'INTERIOR_LIVING_TRAPEZOID',
          fallbackRef: 'rv2-I09.jpg',
          leftFidelity: `The LEFT half MUST faithfully preserve the exact bright double-height living room interior from the attached interior render of ${projectName} (tall slanted high ceiling, black pendant lamps, warm teak staircase, beige linen sofas, airy daylight — NO exterior roof).`,
          rightContrast: (r) => `The RIGHT half shows a contrasting "${r}" standard low-ceiling living room matched in exact eye-level camera height and perspective.`,
          defaultQuestion: 'Kenapa Plafon Tinggi Lebih Sejuk?',
          defaultLeft: 'High Ceiling 3,8 M',
          defaultRight: 'Plafon Standar 2,8 M',
          defaultInsight: 'Udara panas naik ke atas — ruang keluarga lebih adem & hemat AC.',
        },
        {
          povId: 'GATE_BOULEVARD_EXCLUSIVE',
          fallbackRef: 'rv2-N37.jpg',
          leftFidelity: `The LEFT half MUST faithfully preserve the exact prestigious One-Gate cluster entrance canopy, patterned paving boulevard, and lush greenery from the attached render of ${projectName}.`,
          rightContrast: (r) => `The RIGHT half shows a contrasting "${r}" ordinary open residential street without security gate, matched in exact perspective and daylight.`,
          defaultQuestion: 'Lingkungan Ramai atau Privat?',
          defaultLeft: 'One Gate 24 Jam',
          defaultRight: 'Akses Terbuka',
          defaultInsight: 'One Gate System & Security 24 Jam jaga privasi keluarga tiap hari.',
        },
      ];
      const round = splitRoundConfig[roundIdx];
      const rv2 = pickRv2ReferenceForPov({
        povId: round.povId,
        cluster: 'ALL',
        usedRefKeys,
        seed: `${slot.slotId}:split-ref-s${idx}`,
      });
      if (rv2?.key) usedRefKeys.add(rv2.key);
      const archRef = params.architectureRef || rv2?.file || round.fallbackRef;

      const logo = pickArchetypeLogo({
        layout: 'split_compare',
        slideIndex: idx,
        seed: `${slot.slotId}:split-s${idx}:logo`,
        usedCombos: usedLogoCombos,
        prevPos: prevLogoPos,
      });
      prevLogoPos = logo.logoPosition;

      const badSplitTone = /generic|the park:|nemplok|\blo\b|pengap|jelek|murahan|pusing|kpr|cicil/i;
      const rawLeft = String(slide.leftLabel || '').trim();
      const rawRight = String(slide.rightLabel || '').trim();
      const left = rawLeft && rawLeft.length <= 24 && !badSplitTone.test(rawLeft) ? rawLeft : round.defaultLeft;
      const right = rawRight && rawRight.length <= 24 && !badSplitTone.test(rawRight) ? rawRight : round.defaultRight;
      const rawQuestion = String(slide.hookTop || '').trim();
      const eduQuestion =
        rawQuestion && rawQuestion.length <= 42 && !/^this\s+or\s+that$/i.test(rawQuestion) && !badSplitTone.test(rawQuestion)
          ? rawQuestion
          : round.defaultQuestion;
      const rawInsight = String(slide.bodyCopy || '').trim();
      const eduInsight =
        rawInsight && rawInsight.length <= 82 && !badSplitTone.test(rawInsight) && !/^kiri:/i.test(rawInsight)
          ? rawInsight
          : round.defaultInsight;

      const prompt = [
        'Educational Instagram "This OR That" vertical 4:5 (1080x1350) split real-estate buyer guide carousel slide, ultra-crisp sunlit architectural editorial photography.',
        `EXACT 50:50 VERTICAL SPLIT separated by a sleek thin metallic champagne-gold & white vertical line down the center. ${round.leftFidelity}`,
        round.rightContrast(right),
        archetypeLogoSafeZone(logo.logoPosition),
        `TOP EDUCATIONAL QUESTION (cleanly below top 16% safe zone, centered over a subtle dark-emerald top atmospheric vignette for crisp readability): commanding bold crisp white geometric sans headline "${eduQuestion}".`,
        'SPLIT VISUAL MARKERS (Pearl-White Bold Italic with 3D metallic gold bevel rim): left side subtle "This", right side subtle "That"; center of the vertical divider holds a sleek deep-emerald (#0A3D2C) rounded square badge with gleaming gold border reading "OR".',
        `COMPARISON PILLS (above the bottom insight bar): bottom-left sleek dark-emerald pill with gold border reading "${left}"; bottom-right sleek dark-emerald pill with gold border reading "${right}".`,
        `BOTTOM EDUCATIONAL INSIGHT BAR (sleek frosted deep-emerald strip with thin gold top border along the bottom edge): crisp legible ivory takeaway sentence reading "${eduInsight}" plus a tiny subtle "Geser →" indicator at the far right.`,
        NO_AI_LOGO_CLAUSE,
        NO_SLIDE_NUMBER_CLAUSE,
        'Zero typos, zero extra random text, refined high-value educational real-estate aesthetic.',
      ].join(' ');

      return {
        slideNumber: slide.slideNumber,
        totalSlides,
        prompt,
        headline: eduQuestion,
        subheadline: `${left} OR ${right} — ${eduInsight}`,
        meta: {
          model: POSTER_MODEL,
          archetype: slot.archetype,
          layout: 'split_compare',
          themeId: chosenThemeId,
          pov: round.povId,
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
        `Refined, respectful Indonesian holiday greeting poster for ${slot.holiday.name}, vertical 4:5 (1080x1350 IG compact).`,
        `Visual mood: ${slot.holiday.visualMood}.`,
        archetypeLogoSafeZone(logo.logoPosition),
        `Center-aligned elegant bold typography (starting cleanly below top 20%) reading "${slide.hookTop}".`,
        `Clean warm subtitle reading "${slide.bodyCopy}".`,
        nonPark && brandKit
          ? `Grand split curved luxury bottom footer bar (ivory left wing with ${brandKit.accentHex} border & WhatsApp icon reading "Hubungi Kami: ${contactWa}" / "${contactName}${contactIg ? ` • ${contactIg}` : ''}", ${brandKit.primaryHex} right wing with gold hairline reading "${projectName.toUpperCase()}").`
          : `Grand split curved luxury bottom footer bar (ivory left wing with gold border & WhatsApp icon reading "Hubungi Kami: 0882-0073-92379" / "Mr. Andara • @theparktownhouse", deep-emerald right wing with gold hairline reading "${projectName.toUpperCase()}").`,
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

    // GATE ARSITEKTUR WAJIB:
    // Jika slide ARCHITECTURAL_LIFESTYLE ATAU AI Creative Director menandai slide.showsArchitecture === true,
    // WAJIB lampirkan foto referensi rv2 asli The Park + ARCHITECTURE_LOCK agar tidak muncul rumah ngawur!
    const needsArchRef = Boolean(archCarouselPovs[idx]) || (!isCover && Boolean(slide.showsArchitecture));
    const archSlidePovId: PovId | undefined = needsArchRef
      ? archCarouselPovs[idx] || CLOSING_POV_POOL[stableHash(`${slot.slotId}:edu-arch:${idx}`) % CLOSING_POV_POOL.length]
      : undefined;
    const archSlidePov = archSlidePovId ? POVS[archSlidePovId] : undefined;
    const archSlideRv2 = archSlidePovId
      ? pickRv2ReferenceForPov({
          povId: archSlidePovId,
          cluster: 'ALL',
          usedRefKeys,
          seed: `${slot.slotId}:arch-s${idx}`,
        })
      : undefined;
    if (archSlideRv2?.key) usedRefKeys.add(archSlideRv2.key);

    let eduVariant: EduLayoutVariant | undefined;
    if (!isCover) {
      eduVariant = shuffledEduLayouts.find((v) => !usedEduVariants.has(v)) || shuffledEduLayouts[(idx - 1) % shuffledEduLayouts.length];
      usedEduVariants.add(eduVariant);
    }

    const defaultWoman =
      'Attractive young Indonesian woman (27yo) with sleek shoulder-length dark brown hair, radiant natural complexion, wearing a tailored cream linen blazer over an ivory top (NO hijab)';
    const activeCharacter = slot.characterPersona || defaultWoman;
    const hasHumanInSlide = slot.archetype !== 'ARCHITECTURAL_LIFESTYLE';

    const prompt = isCover
      ? [
          archSlidePov
            ? `FULL-BLEED 4:5 (1080x1350 IG compact) editorial Indonesian architectural lifestyle carousel cover for ${projectName}. ${ARCHITECTURE_LOCK} ${archSlidePov.camera}`
            : 'FULL-BLEED 4:5 (1080x1350 IG compact) editorial Indonesian luxury lifestyle social media carousel cover, natural sunlit indoor magazine photography (ZERO boxed panels).',
          `COHESIVE CAROUSEL VISUAL THEME ("${carouselTheme.label}"): ${carouselTheme.paletteDirective}.`,
          pickTypographyPreset({ seed: `${slot.slotId}:cover-typo` }).carouselCoverRule,
          buildLearnedTypographyDirective('CAROUSEL_COVER'),
          NO_SLIDE_NUMBER_CLAUSE,
          archSlidePov
            ? ''
            : `Subject: ${activeCharacter}. ${slide.sceneAction ? `ACTION: ${slide.sceneAction}.` : ''}`,
          archSlidePov ? '' : emotionDirective,
          archSlidePov ? '' : SELECTIVE_FOCUS_HUMAN_CLAUSE,
          archetypeLogoSafeZone(logo.logoPosition),
          archSlidePov
            ? 'Composition: bright open architectural framing with generous clean upper-left typography area cleanly below top 16% safe zone.'
            : 'Composition: position the woman cleanly on the right 48% of the full-bleed frame (head cleanly below top 16% logo safe zone), leaving calm softly defocused (~10% gentle bokeh) negative space on the left 52% specifically for bold typography. NEVER cover the face with text.',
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
            characterPersona: hasHumanInSlide ? activeCharacter : undefined,
            sceneAction: slide.sceneAction || slide.visualDirection || `${archSlidePov?.label || 'modern sunlit home setting'}`,
            cameraPov: slide.cameraPov,
            logoPosition: logo.logoPosition,
            hasHuman: hasHumanInSlide,
          }),
          archSlidePov
            ? `STRICT ARCHITECTURAL PRESERVATION (MANDATORY — NEVER INVENT GENERIC HOUSES): ${ARCHITECTURE_LOCK} ${archSlidePov.camera}`
            : '',
          archetypeLogoSafeZone(logo.logoPosition),
          NO_AI_LOGO_CLAUSE,
          'Cinematic magazine-grade full-bleed photography, maximum text legibility, zero text clutter, exact Indonesian spelling, zero typos.',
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
        engine: 'EDUKASI_EDITORIAL',
        archetype: slot.archetype,
        layout: layoutKind,
        themeId: chosenThemeId,
        ...(eduVariant ? { layoutVariant: eduVariant } : {}),
        ...(archSlidePovId ? { pov: archSlidePovId } : {}),
        reference: archSlideRv2?.file || archSlidePov?.reference || undefined,
        ...(archSlideRv2?.key ? { refKey: archSlideRv2.key } : {}),
        logoPosition: logo.logoPosition,
        // Logo Contrast Guard: slide arsitektur/langit terang wajib pakai emerald agar tajam (tidak tipis di langit cerah)
        logoStyle: Boolean(archSlidePov) && !isDarkCarouselTheme ? 'cardless_emerald' : logo.logoStyle,
        allowSkyStretch: Boolean(archSlidePov) && !hasHumanInSlide ? true : logo.allowSkyStretch,
        isMandatoryClosingCta: false,
        expectedText: expected,
      },
    };
  });
  return nonPark && brandKit
    ? planned.map((p) => ({
        ...p,
        prompt: applyBrandPalette(p.prompt, brandKit.primaryHex, brandKit.accentHex),
      }))
    : planned;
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
