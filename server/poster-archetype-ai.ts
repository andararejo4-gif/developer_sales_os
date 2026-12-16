// ============================================================================
// FULL-AI CAROUSEL & POSTER ENGINE (KALENDER KONTEN V2)
// Stage 1: LLM Copywriter & Creative Director (9router) berbasis 99 Surat Cinta
// Stage 2: Nano Banana 3 Native Typography Prompt Builder (7 Archetypes + Holiday)
// Rule Wajib: Setiap Carousel (> 1 slide) WAJIB diakhiri slide CTA Closing
//             memakai foto arsitektur asli proyek + CTA meyakinkan!
// Stage 3: Auto-route output ke Bank Konten ("Hasil Kalender Konten")
// ============================================================================

import type postgres from 'postgres';
import { POSTER_MODEL, POSTER_REFERENCE } from './poster-planner';
import { uploadGeneratedContentToBank } from './gdrive-client';
import type { CalendarSlotV2, ContentArchetypeV2 } from './content-calendar-v2';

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
5. Kembalikan HANYA JSON valid sesuai skema berikut tanpa markdown tambahan:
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
  const archRef = params.architectureRef || POSTER_REFERENCE;
  const totalSlides = script.slides.length;

  return script.slides.map((slide, idx) => {
    const isFinalCarouselSlide = totalSlides > 1 && idx === totalSlides - 1;
    const isBofuSingle = totalSlides === 1 && (slot.archetype === 'BOFU_OFFER_CLOSING' || slot.archetype === 'ARCHITECTURAL_LIFESTYLE');
    const isSplit = slot.archetype === 'SPLIT_THIS_OR_THAT' && idx === 0;
    const isHolidayGreeting = slot.archetype === 'HOLIDAY_GREETING' && idx === 0;

    // WAJIB: Final slide of any multi-slide carousel ALWAYS uses real architecture reference + CTA!
    if (isFinalCarouselSlide || isBofuSingle) {
      const cta = slide.ctaBadge || `Jadwalkan Survei ${projectName} Sekarang`;
      const expected = [slide.hookTop, slide.hookHighlight || '', cta].filter(Boolean);
      const prompt = [
        'Ultra-clean commercial Indonesian real estate closing poster, vertical 3:4, editorial magazine quality.',
        `STRICT ARCHITECTURAL PRESERVATION: preserve exact house facade geometry, rooflines, openings, and warm materials from the attached reference photo of ${projectName}.`,
        'Warm golden-hour natural daylight, crisp sky, clean landscaped foreground.',
        'Leave clean subtle dark-scrim gradient at bottom 32% and soft sky space at top for ultra-legible native typography.',
        `Top headline in bold crisp white sans-serif: "${slide.hookTop}".`,
        slide.hookHighlight
          ? `Below headline, warm amber-gold rounded pill badge with dark bold text: "${slide.hookHighlight}".`
          : '',
        slide.bodyCopy ? `Short clean sub-copy: "${slide.bodyCopy}".` : '',
        `Prominent bottom CTA button pill in rich terracotta-gold with crisp bold white text: "${cta}".`,
        'Zero typos, zero gibberish text, zero watermarks, sharp readable Indonesian spelling.',
      ]
        .filter(Boolean)
        .join(' ');

      return {
        slideNumber: slide.slideNumber,
        totalSlides,
        prompt,
        headline: slide.hookTop,
        subheadline: slide.bodyCopy,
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
      const left = slide.leftLabel || 'Japandi';
      const right = slide.rightLabel || 'Modern Classic';
      const prompt = [
        'Interactive Instagram "This OR That" vertical 3:4 split comparison poster, crisp sunlit real estate editorial photography.',
        `Exact 50:50 vertical split down the center separated by a clean thin white vertical line. Left half shows ${left} residential facade, right half shows ${right} residential facade, warm inviting lighting and subtle framing foliage.`,
        'Top-left bold white outlined tilted title reading "This". Bottom-right bold white outlined tilted title reading "That".',
        'Center of the vertical divider: warm dark-brown rounded square badge with bold white text reading "OR".',
        `Bottom-left clean rounded pill badge reading "${left}". Bottom-right clean rounded pill badge reading "${right}".`,
        'Zero typos, zero extra random text, clean high-contrast social media aesthetic.',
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
          reference: undefined,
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
    const prompt = isCover
      ? [
          'Editorial Indonesian social media carousel cover, vertical 3:4, natural sunlit indoor photography.',
          `Subject: ${slide.visualDirection || slot.characterPersona || 'Natural young Indonesian woman in cream linen shirt sitting by a bright window with thoughtful relatable expression'}.`,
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
