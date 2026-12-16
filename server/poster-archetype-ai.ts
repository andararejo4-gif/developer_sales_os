// ============================================================================
// FULL-AI CAROUSEL & POSTER ENGINE (KALENDER KONTEN V2)
// Stage 1: LLM Copywriter & Creative Director (9router) berbasis 99 Surat Cinta
// Stage 2: Nano Banana 3 Native Typography Prompt Builder (7 Archetypes + Holiday)
// Rule Wajib: Setiap Carousel (> 1 slide) WAJIB diakhiri slide CTA Closing
//             memakai foto arsitektur asli proyek + CTA meyakinkan!
// Stage 3: Auto-route output ke Bank Konten ("Hasil Kalender Konten")
// ============================================================================

import type postgres from 'postgres';
import { POSTER_MODEL } from './poster-planner';
import { buildCardPromptBlock } from './card-library';
import { ARCHITECTURE_LOCK, NO_PEOPLE_CLAUSE, POVS } from './pov-library';
import { SKY_SUFFIX, THEMES, TYPO_RULE } from './poster-engine';
import { MASTER_HEAD, MASTER_TAIL } from './visual-bible';
import { uploadGeneratedContentToBank } from './gdrive-client';
import type { CalendarSlotV2, ContentArchetypeV2, EmotionToneV2 } from './content-calendar-v2';

const DEFAULT_CLOSEUP_HERO_REF = 'rv2-N06.jpg';

const EMOTION_POSE_DIRECTIVES: Record<EmotionToneV2, string> = {
  PAIN_STRESS:
    'EXPRESSION & GESTURE LOCK (CRITICAL): visibly stressed, worried, and overwhelmed — deeply furrowed/knitted eyebrows, tense lips, one hand rubbing her/his temple or pressing forehead in headache/frustration while looking slightly troubled. STRICTLY NO SMILING, NO GRINNING, NO HAPPY FACE.',
  CONFUSED_THINKING:
    'EXPRESSION & GESTURE LOCK (CRITICAL): puzzled and skeptical thinking expression — slightly knitted eyebrows, chin resting on hand, eyes glancing thoughtfully toward the left text. STRICTLY NO BROAD SMILE.',
  RELIEF_CONFIDENT:
    'EXPRESSION & GESTURE LOCK: genuine calm relieved expression, relaxed shoulders, warm confident half-smile.',
  ASPIRATIONAL_WARM:
    'EXPRESSION & GESTURE LOCK: warm natural welcoming smile, relaxed authentic everyday posture.',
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
    reference?: string;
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

  // Multi-slide Carousel (WAJIB akhiri dengan Slide CTA Closing Arsitektur!)
  const total = Math.max(2, slot.totalSlides);
  const slides: AiCarouselSlideScript[] = [
    {
      slideNumber: 1,
      role: 'COVER_HOOK',
      hookTop: slot.holiday ? slot.holiday.greetingHeadline.slice(0, 26) : 'Takut Beli Rumah...',
      hookHighlight: slot.holiday ? 'Momen Hangat Keluarga' : 'Malah Bikin Pusing?',
      bodyCopy: 'Salah pilih lokasi, biaya tak terduga, atau legalitas belum jelas.',
      visualDirection:
        slot.characterPersona ||
        'Wanita Indonesia usia 28 tahun berkemeja linen krem duduk di meja kayu terang dekat jendela, ekspresi berpikir relatable',
    },
  ];

  const midPoints = [p1, p2, p3];
  for (let i = 2; i < total; i += 1) {
    const pt = midPoints[(i - 2) % midPoints.length];
    slides.push({
      slideNumber: i,
      role: 'EDUCATION_POINT',
      hookTop: `0${i - 1}. ${pt.title.slice(0, 32)}`,
      bodyCopy: pt.copy.slice(0, 90),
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
ATURAN KETAT:
1. Bahasa Indonesia natural, modern, hangat, tidak kaku seperti brosur.
2. Untuk COVER_HOOK (Slide 1): hookTop MAKSIMAL 3 kata, hookHighlight MAKSIMAL 3 kata (punchline emosional), bodyCopy MAKSIMAL 12 kata.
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
        hookTop: String(s.hookTop || '').trim() || fallback.slides[Math.min(idx, fallback.slides.length - 1)].hookTop,
        hookHighlight: s.hookHighlight ? String(s.hookHighlight).trim() : undefined,
        bodyCopy: String(s.bodyCopy || '').trim(),
        ctaBadge: s.ctaBadge ? String(s.ctaBadge).trim() : undefined,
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
}): ArchetypePlannedImage[] {
  const { slot, script, projectName } = params;
  const archRef = params.architectureRef || DEFAULT_CLOSEUP_HERO_REF;
  const totalSlides = script.slides.length;

  return script.slides.map((slide, idx) => {
    const isFinalCarouselSlide = totalSlides > 1 && idx === totalSlides - 1;
    const isBofuSingle = totalSlides === 1 && (slot.archetype === 'BOFU_OFFER_CLOSING' || slot.archetype === 'ARCHITECTURAL_LIFESTYLE');
    const isSplit = slot.archetype === 'SPLIT_THIS_OR_THAT' && idx === 0;
    const isHolidayGreeting = slot.archetype === 'HOLIDAY_GREETING' && idx === 0;

    // WAJIB: Final slide of any multi-slide carousel & BOFU closing ALWAYS use bright luxury SLIM_IVORY_FLOATING_BAR + close-up hero architecture!
    if (isFinalCarouselSlide || isBofuSingle) {
      const cta = slide.ctaBadge || `Jadwalkan Survei ${projectName}`;
      const pov = POVS.FRONTAL_2UNIT_HERO;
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

      const cardLines = buildCardPromptBlock({
        cardId: 'SLIM_IVORY_FLOATING_BAR',
        pov,
        headline1,
        headline2,
        subline,
        inkRule: theme.ink,
        materialDesc: 'warm luminous ivory marble with subtle fine champagne-gold veining',
        panelShapeDesc: 'sleek slim floating horizontal luxury bar with double-bevel brushed gold hairline border',
        iconStyleDesc: 'minimalist circular brushed-gold ring medallion icons',
        ornamentDesc: 'subtle refined champagne-gold hairline accents',
        points: cardPoints,
        goldBar: { small: '', big: cta },
        footerText: `KENALI ${projectName.toUpperCase()} LEBIH DEKAT`,
      });

      const prompt = [
        MASTER_HEAD,
        'Format: bright luxury Indonesian real estate closing poster, vertical 3:4.',
        `STRICT ARCHITECTURAL PRESERVATION: elevated directly from the attached close-up architect render of ${projectName}. Preserve exact 2-story Japandi townhouse geometry, angled roofline, tall windows, wooden cladding, warm glowing interior lights, and crisp realistic morning sunlight shadows. Frame CLOSE and GRAND (2-3 hero units filling the middle 42% of the canvas — NEVER tiny distant row, keep paving foreground compact).`,
        ARCHITECTURE_LOCK,
        pov.camera,
        NO_PEOPLE_CLAUSE,
        theme.scene + SKY_SUFFIX,
        'BRIGHT, AIRY, LUMINOUS LUXURY MOOD: crystal-clear bright warm morning sky (NO dark brown scrim, NO muddy shadows). Realistic architectural sun-cast shadows on facade and paving.',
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
          layout: isFinalCarouselSlide ? 'closing_cta' : 'bofu_hero',
          reference: archRef,
          isMandatoryClosingCta: isFinalCarouselSlide,
          expectedText: expected,
        },
      };
    }

    if (isSplit) {
      const left = slide.leftLabel && !/kpr|aman|cicil/i.test(slide.leftLabel) ? slide.leftLabel : 'Japandi The Park';
      const right = slide.rightLabel && !/kpr|aman|cicil/i.test(slide.rightLabel) ? slide.rightLabel : 'Modern Classic';
      const prompt = [
        'Interactive Instagram "This OR That" vertical 3:4 split architectural comparison poster, bright crisp sunlit real estate editorial photography.',
        `STRICT ARCHITECTURAL PRESERVATION ON LEFT HALF: exact 50:50 vertical split down the center separated by a clean thin white vertical line. The LEFT half MUST faithfully preserve the exact 2-story Japandi townhouse facade from the attached reference photo of ${projectName} (exact angled roof pitch, tall vertical window, warm wood accents, clean white walls, and realistic sunlit shadows).`,
        `The RIGHT half shows a contrasting "${right}" luxury Indonesian 2-story house facade matched in exact camera distance, horizon height, scale, and bright morning daylight so both halves align seamlessly across the center divider.`,
        'Top-left bold white outlined tilted title reading "This". Bottom-right bold white outlined tilted title reading "That".',
        'Center of the vertical divider: warm dark-brown rounded square badge with bold white text reading "OR".',
        `Bottom-left clean warm dark-brown pill badge with crisp white text reading "${left}". Bottom-right clean warm dark-brown pill badge with crisp white text reading "${right}".`,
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
          reference: archRef, // WAJIB pakai referensi asli The Park agar arsitektur sisi kiri 100% akurat!
          isMandatoryClosingCta: false,
          expectedText: ['This', 'OR', 'That', left, right],
        },
      };
    }

    if (isHolidayGreeting && slot.holiday) {
      const prompt = [
        `Refined, respectful Indonesian holiday greeting poster for ${slot.holiday.name}, vertical 3:4.`,
        `Visual mood: ${slot.holiday.visualMood}.`,
        `Center-aligned elegant bold typography reading "${slide.hookTop}".`,
        `Clean warm subtitle reading "${slide.bodyCopy}".`,
        `Small tasteful footer brand signature reading "${projectName}".`,
        slot.holiday.allowHardSellOnSesi1
          ? 'Warm inviting tone.'
          : 'STRICT RULE: NO prices, NO discount tags, NO hard-selling CTA — pure dignified holiday greeting.',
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
          reference: undefined,
          isMandatoryClosingCta: false,
          expectedText: [slide.hookTop, projectName],
        },
      };
    }

    // Cover Hook (Human-Led like reference woman poster) OR Content Education Slide
    const isCover = idx === 0;
    const expected = [slide.hookTop, slide.hookHighlight || '', slide.bodyCopy].filter(Boolean);
    const emotionDirective =
      EMOTION_POSE_DIRECTIVES[slot.emotionTone || (slot.archetype === 'HUMAN_EMOTION_HOOK' ? 'PAIN_STRESS' : 'CONFUSED_THINKING')];
    const prompt = isCover
      ? [
          'Editorial Indonesian social media carousel cover, vertical 3:4, natural sunlit indoor photography.',
          `Subject: ${slot.characterPersona || slide.visualDirection || 'Young Indonesian woman (28yo) in cream linen shirt sitting at a bright wooden desk by a sunlit window'}.`,
          emotionDirective,
          'Composition: position the person cleanly on the right 48% of the frame, leaving bright soft-focus uncluttered negative space on the left 52% specifically for bold typography. NEVER cover the face with text.',
          `Top-left bold chunky white sans-serif stacked headline reading "${slide.hookTop}".`,
          slide.hookHighlight
            ? `Directly below headline, a slightly tilted warm yellow rounded highlight box with bold dark charcoal text reading "${slide.hookHighlight}" and 3 tiny white hand-drawn accent burst lines on its right edge.`
            : '',
          slide.bodyCopy
            ? `Below the highlight box, clean legible white body copy reading "${slide.bodyCopy}" with a subtle hand-drawn white underline stroke underneath.`
            : '',
          'Natural candid photography, realistic skin texture, warm daylight, zero typos, exact Indonesian spelling, no watermarks.',
        ]
          .filter(Boolean)
          .join(' ')
      : [
          `Clean Indonesian educational carousel slide ${slide.slideNumber} of ${totalSlides}, vertical 3:4, matching warm editorial design language.`,
          `Visual background: ${slide.visualDirection}. Keep generous clean negative space for crisp readable typography.`,
          `Bold clean headline reading "${slide.hookTop}".`,
          slide.bodyCopy ? `Short easy-to-read body text reading "${slide.bodyCopy}".` : '',
          `Subtle small corner indicator reading "Geser →".`,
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
        layout: isCover ? 'cover_human' : 'content_edu',
        reference: undefined, // Zero facade ref on educational human slides!
        isMandatoryClosingCta: false,
        expectedText: expected,
      },
    };
  });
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
