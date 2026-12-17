// ============================================================================
// KALENDER KONTEN V2 PLANNER
// - 3 sesi/hari (21 slot/minggu): 20 slot FOTO + TEPAT 1 slot VIDEO acak/minggu
// - 7 Visual Archetypes anti-monoton (Emosi Manusia, This or That, Mitos vs Fakta,
//   Checklist Saveable, POV Relatable, Architectural Lifestyle, BOFU Closing)
// - Sumber fakta 100% dari 99 Surat Cinta proyek (dengan rotasi & Memory Guard)
// - Auto-override Hari Besar Nasional & Keagamaan via indonesia-holidays.ts
// ============================================================================

import { detectHolidayForDate, type HolidayMatch } from './indonesia-holidays';

export type ContentArchetypeV2 =
  | 'HUMAN_EMOTION_HOOK'
  | 'SPLIT_THIS_OR_THAT'
  | 'MYTH_VS_FACT'
  | 'CHECKLIST_SAVEABLE'
  | 'POV_RELATABLE_STORY'
  | 'ARCHITECTURAL_LIFESTYLE'
  | 'BOFU_OFFER_CLOSING'
  | 'HOLIDAY_GREETING'
  | 'HOLIDAY_CAROUSEL'
  | 'WEEKLY_VIDEO';

export type SlotMediaFormatV2 = 'CAROUSEL' | 'SINGLE_POSTER' | 'VIDEO';
export type SlotFunnelV2 = 'TOFU' | 'MOFU' | 'BOFU';
export type EmotionToneV2 = 'PAIN_STRESS' | 'CONFUSED_THINKING' | 'RELIEF_CONFIDENT' | 'ASPIRATIONAL_WARM';

export interface LoveLetterPointRef {
  id: number;
  category: string;
  title: string;
  copy: string;
}

export interface CalendarSlotV2 {
  slotId: string;
  dateIso: string; // YYYY-MM-DD
  dayOfWeek: number; // 0=Sun..6=Sat
  weekIndex: number;
  sessionIndex: 1 | 2 | 3; // 1=Pagi, 2=Siang, 3=Sore
  sessionLabel: 'Pagi' | 'Siang' | 'Sore';
  mediaFormat: SlotMediaFormatV2;
  /** Carousel > 1 slide WAJIB diakhiri slide CTA Closing dengan foto arsitektur proyek */
  totalSlides: number;
  requiresArchitecturalClosingCta: boolean;
  archetype: ContentArchetypeV2;
  funnel: SlotFunnelV2;
  /** Karakter Indonesia natural berganti-ganti (identitas + busana + setting, bebas kata ekspresi) */
  characterPersona?: string;
  /** Kunci emosi/pose karakter agar 100% selaras dengan urgensi hook (bukan tersenyum saat hook pusing!) */
  emotionTone?: EmotionToneV2;
  /** Poin-poin dari 99 Surat Cinta yang menjadi dasar fakta slot ini */
  sourceLoveLetterPoints: LoveLetterPointRef[];
  holiday: HolidayMatch | null;
  angleDirection: string;
}

const INDONESIAN_CHARACTER_POOL = [
  'Attractive young Indonesian woman (27yo) with sleek shoulder-length dark brown hair, radiant natural complexion, wearing a tailored cream linen blazer over an ivory top, seated at a sunlit oak desk with architectural floor plans in a bright modern interior (NO hijab)',
  'Photogenic young Indonesian woman (28yo) with soft wavy chestnut hair, effortless polished makeup, wearing a warm champagne silk blouse, seated in a bright luxury minimalist living room near tall sunlit windows holding a notebook (NO hijab)',
  'Attractive young Indonesian married couple (29yo) — photogenic woman with neat shoulder-length dark hair in a soft taupe blouse and stylish husband in a crisp off-white linen shirt — seated together at a sunlit modern dining table reviewing home notes (NO hijab)',
  'Stylish young Indonesian woman (26yo) with glossy natural straight black hair tucked neatly behind one ear, wearing an earth-tone knitted polo top, seated by a bright sunlit cafe-style home corner with a warm ceramic mug and house brochures (NO hijab)',
  'Photogenic Indonesian career woman (30yo) with soft layered dark hair, wearing a refined sage-ivory cotton shirt, seated in an airy sunlit modern home office with indoor greenery and architectural layouts on the table (NO hijab)',
  'Attractive Indonesian young couple (31yo) — radiant woman with loose soft-wave dark hair in a warm sand-colored dress and husband in a neat olive cotton shirt — sitting together on a bright modern sofa with floor plan sketches (NO hijab)',
] as const;

const SESSION_LABELS: Record<1 | 2 | 3, 'Pagi' | 'Siang' | 'Sore'> = {
  1: 'Pagi',
  2: 'Siang',
  3: 'Sore',
};

const SESI_1_ARCHETYPES: ContentArchetypeV2[] = [
  'HUMAN_EMOTION_HOOK',
  'CHECKLIST_SAVEABLE',
  'MYTH_VS_FACT',
];

const SESI_2_ARCHETYPES: ContentArchetypeV2[] = [
  'SPLIT_THIS_OR_THAT',
  'POV_RELATABLE_STORY',
  'ARCHITECTURAL_LIFESTYLE',
];

const SESI_3_ARCHETYPES: ContentArchetypeV2[] = [
  'ARCHITECTURAL_LIFESTYLE',
  'BOFU_OFFER_CLOSING',
  'CHECKLIST_SAVEABLE',
];

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return (h >>> 0);
}

/**
 * Memilih tepat 1 hari (0..6) dan 1 sesi (1..3) secara acak deterministik per minggu
 * untuk menjadi satu-satunya slot VIDEO di minggu tersebut (20 slot sisanya FOTO).
 */
export function pickWeeklyVideoSlot(projectId: string, weekIndex: number, startDateIso: string): {
  dayOffsetInWeek: number; // 0..6
  sessionIndex: 1 | 2 | 3;
} {
  const seed = `${projectId}:week-${weekIndex}:${startDateIso.slice(0, 7)}`;
  const h1 = fnv1aHash(`${seed}:day`);
  const h2 = fnv1aHash(`${seed}:session`);
  const dayOffsetInWeek = h1 % 7;
  const sessionIndex = ((h2 % 3) + 1) as 1 | 2 | 3;
  return { dayOffsetInWeek, sessionIndex };
}

function classifyLoveLetterPillar(point: LoveLetterPointRef): string {
  const text = `${point.category} ${point.title} ${point.copy}`.toLowerCase();
  if (/shm|pbg|legal|sertifikat|kpr|cicil|dp|tempo|harga|cash|biaya|bunga|bank/.test(text)) return 'FINANSIAL_LEGALITAS';
  if (/rs|indriati|mall|solo baru|akses|lokasi|dekat|menit|sekolah|kampus|tol|investasi|nilai/.test(text)) return 'LOKASI_INVESTASI';
  if (/aman|security|one-gate|cctv|banjir|jalan|row|cluster|privasi|tenang/.test(text)) return 'KEAMANAN_LINGKUNGAN';
  if (/ruang|kamar|carport|fasad|desain|sirkulasi|cahaya|lantai|taman|spek|bangunan|bata/.test(text)) return 'DESAIN_LIFESTYLE';
  return 'UMUM';
}

function pickPointsForArchetype(
  allPoints: LoveLetterPointRef[],
  archetype: ContentArchetypeV2,
  usedIds: Set<number>,
  count: number,
  seed: string
): LoveLetterPointRef[] {
  if (allPoints.length === 0) return [];
  const preferredPillars: Record<ContentArchetypeV2, string[]> = {
    HUMAN_EMOTION_HOOK: ['FINANSIAL_LEGALITAS', 'KEAMANAN_LINGKUNGAN', 'DESAIN_LIFESTYLE'],
    SPLIT_THIS_OR_THAT: ['DESAIN_LIFESTYLE', 'FINANSIAL_LEGALITAS', 'KEAMANAN_LINGKUNGAN'],
    MYTH_VS_FACT: ['FINANSIAL_LEGALITAS', 'LOKASI_INVESTASI'],
    CHECKLIST_SAVEABLE: ['FINANSIAL_LEGALITAS', 'KEAMANAN_LINGKUNGAN', 'LOKASI_INVESTASI'],
    POV_RELATABLE_STORY: ['DESAIN_LIFESTYLE', 'KEAMANAN_LINGKUNGAN'],
    ARCHITECTURAL_LIFESTYLE: ['DESAIN_LIFESTYLE', 'LOKASI_INVESTASI'],
    BOFU_OFFER_CLOSING: ['FINANSIAL_LEGALITAS', 'LOKASI_INVESTASI', 'DESAIN_LIFESTYLE'],
    HOLIDAY_GREETING: ['KEAMANAN_LINGKUNGAN', 'DESAIN_LIFESTYLE'],
    HOLIDAY_CAROUSEL: ['DESAIN_LIFESTYLE', 'KEAMANAN_LINGKUNGAN'],
    WEEKLY_VIDEO: ['DESAIN_LIFESTYLE', 'LOKASI_INVESTASI'],
  };

  const prefs = preferredPillars[archetype] || [];
  let pool = allPoints.filter((p) => !usedIds.has(p.id) && prefs.includes(classifyLoveLetterPillar(p)));
  if (pool.length < count) {
    pool = allPoints.filter((p) => !usedIds.has(p.id));
  }
  if (pool.length < count) {
    usedIds.clear();
    pool = [...allPoints];
  }

  const ordered = [...pool].sort((a, b) => fnv1aHash(`${seed}:${a.id}`) - fnv1aHash(`${seed}:${b.id}`));
  const picked = ordered.slice(0, Math.max(1, count));
  for (const p of picked) usedIds.add(p.id);
  return picked;
}

function defaultFormatAndSlides(archetype: ContentArchetypeV2, slideSeed: string): {
  mediaFormat: SlotMediaFormatV2;
  totalSlides: number;
  funnel: SlotFunnelV2;
  needsHumanCharacter: boolean;
  emotionTone?: EmotionToneV2;
} {
  // Aturan wajib:
  // - Carousel Tema Edukasi (HUMAN_EMOTION_HOOK, MYTH_VS_FACT, CHECKLIST_SAVEABLE): random 5..6 foto (include CTA closing di akhir)
  // - Carousel Non-Edukasi (POV_RELATABLE_STORY, ARCHITECTURAL_LIFESTYLE, HOLIDAY_CAROUSEL): random 3..5 foto (include CTA closing)
  const eduCarouselSlides = 5 + (fnv1aHash(`${slideSeed}:edu-slides`) % 2); // 5 atau 6
  const generalCarouselSlides = 3 + (fnv1aHash(`${slideSeed}:slides`) % 3); // 3, 4, atau 5
  switch (archetype) {
    case 'HUMAN_EMOTION_HOOK':
      return { mediaFormat: 'CAROUSEL', totalSlides: eduCarouselSlides, funnel: 'TOFU', needsHumanCharacter: true, emotionTone: 'PAIN_STRESS' };
    case 'SPLIT_THIS_OR_THAT':
      return { mediaFormat: 'SINGLE_POSTER', totalSlides: 1, funnel: 'TOFU', needsHumanCharacter: false };
    case 'MYTH_VS_FACT':
      return { mediaFormat: 'CAROUSEL', totalSlides: eduCarouselSlides, funnel: 'TOFU', needsHumanCharacter: true, emotionTone: 'CONFUSED_THINKING' };
    case 'CHECKLIST_SAVEABLE':
      return { mediaFormat: 'CAROUSEL', totalSlides: eduCarouselSlides, funnel: 'MOFU', needsHumanCharacter: false };
    case 'POV_RELATABLE_STORY':
      return { mediaFormat: 'CAROUSEL', totalSlides: generalCarouselSlides, funnel: 'MOFU', needsHumanCharacter: true, emotionTone: 'ASPIRATIONAL_WARM' };
    case 'ARCHITECTURAL_LIFESTYLE':
      return { mediaFormat: 'CAROUSEL', totalSlides: generalCarouselSlides, funnel: 'MOFU', needsHumanCharacter: false };
    case 'BOFU_OFFER_CLOSING':
      return { mediaFormat: 'SINGLE_POSTER', totalSlides: 1, funnel: 'BOFU', needsHumanCharacter: false };
    case 'HOLIDAY_GREETING':
      return { mediaFormat: 'SINGLE_POSTER', totalSlides: 1, funnel: 'TOFU', needsHumanCharacter: false };
    case 'HOLIDAY_CAROUSEL':
      return { mediaFormat: 'CAROUSEL', totalSlides: generalCarouselSlides, funnel: 'MOFU', needsHumanCharacter: true, emotionTone: 'ASPIRATIONAL_WARM' };
    case 'WEEKLY_VIDEO':
      return { mediaFormat: 'VIDEO', totalSlides: 1, funnel: 'TOFU', needsHumanCharacter: true, emotionTone: 'ASPIRATIONAL_WARM' };
  }
}

function angleDirectionFor(archetype: ContentArchetypeV2, projectName: string, holiday: HolidayMatch | null): string {
  if (holiday && archetype === 'HOLIDAY_GREETING') {
    return holiday.allowHardSellOnSesi1
      ? `Poster ucapan ${holiday.name} hangat & elegan untuk ${projectName}.`
      : `Poster ucapan resmi ${holiday.name} yang tulus, elegan, dan sopan untuk ${projectName} (TANPA harga & TANPA hard-sell).`;
  }
  if (holiday && archetype === 'HOLIDAY_CAROUSEL') {
    return `Carousel tematik ${holiday.name}: ${holiday.carouselThemeHint}. Slide terakhir WAJIB CTA hangat dengan foto arsitektur ${projectName}.`;
  }
  switch (archetype) {
    case 'HUMAN_EMOTION_HOOK':
      return `Carousel edukasi emosional (gaya cover manusia Indonesia ekspresif + highlight box kuning/terracotta miring + 3 pain point singkat). Slide 1-4 murni edukasi relatable tanpa foto fasad; Slide 5 WAJIB CTA Closing meyakinkan dengan foto arsitektur asli ${projectName}.`;
    case 'SPLIT_THIS_OR_THAT':
      return `Poster interaktif Split 50:50 "This OR That" dengan badge OR di tengah & 2 pill label di bawah untuk memancing komentar audiens.`;
    case 'MYTH_VS_FACT':
      return `Carousel "Mitos vs Fakta" seputar beli rumah / KPR / legalitas. Slide terakhir WAJIB CTA Closing dengan foto arsitektur asli ${projectName}.`;
    case 'CHECKLIST_SAVEABLE':
      return `Carousel Checklist Saveable (tipografi bersih, 1 poin per slide, mudah di-save calon pembeli). Slide terakhir WAJIB CTA Closing dengan foto arsitektur asli ${projectName}.`;
    case 'POV_RELATABLE_STORY':
      return `Carousel storytelling POV kehidupan nyata keluarga/pasangan muda. Slide terakhir WAJIB CTA Closing dengan foto arsitektur asli ${projectName}.`;
    case 'ARCHITECTURAL_LIFESTYLE':
      return `Carousel manfaat hidup & kualitas lingkungan/arsitektur ${projectName} memakai foto referensi asli. Slide terakhir WAJIB CTA Closing survei lokasi.`;
    case 'BOFU_OFFER_CLOSING':
      return `Poster penawaran BOFU tegas memakai foto hero arsitektur asli ${projectName}, soroti skema bayar & ajakan survei akhir pekan.`;
    case 'WEEKLY_VIDEO':
      return `1x Video Mingguan unggulan (Reels/TikTok 15-25 detik) menggabungkan hook emosional/POV & showcase nyata ${projectName}.`;
    default:
      return `Konten edukasi & promosi ${projectName}.`;
  }
}

/**
 * Membangun jadwal Kalender Konten v2 selama `totalDays` (default 28 hari = 4 minggu = 84 slot):
 * - Tepat 1 slot VIDEO per minggu (hari & sesi acak deterministik per minggu)
 * - 20 slot sisanya per minggu adalah FOTO (Carousel / Single Poster)
 * - Setiap hari (3 sesi) memiliki 3 archetype berbeda & Sesi 1 tidak mengulang archetype hari sebelumnya
 * - Otomatis mendeteksi Hari Besar Nasional/Keagamaan Indonesia dan menerapkan override bertema hari itu
 */
export function buildContentCalendarV2(params: {
  projectId: string;
  projectName: string;
  startDateIso: string; // YYYY-MM-DD
  totalDays?: number;
  loveLetterPoints: LoveLetterPointRef[];
}): CalendarSlotV2[] {
  const totalDays = Math.max(1, Math.min(90, Number(params.totalDays || 30)));
  const start = new Date(`${params.startDateIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) {
    throw new Error(`Tanggal startDateIso tidak valid: ${params.startDateIso}`);
  }

  const usedPointIds = new Set<number>();
  const slots: CalendarSlotV2[] = [];
  let prevSesi1Archetype: ContentArchetypeV2 | null = null;

  for (let dayIdx = 0; dayIdx < totalDays; dayIdx += 1) {
    const d = new Date(start.getTime() + dayIdx * 24 * 60 * 60 * 1000);
    const dateIso = d.toISOString().slice(0, 10);
    const dayOfWeek = d.getUTCDay();
    const weekIndex = Math.floor(dayIdx / 7);
    const dayOffsetInWeek = dayIdx % 7;

    const holiday = detectHolidayForDate(dateIso);
    const weeklyVideo = pickWeeklyVideoSlot(params.projectId, weekIndex, params.startDateIso);
    const isVideoDay = weeklyVideo.dayOffsetInWeek === dayOffsetInWeek;

    // Pick 3 distinct archetypes for the 3 sessions of this day (maksimal 2 sesi CAROUSEL > 1 foto per hari)
    const dayArchetypes: ContentArchetypeV2[] = [];
    let dayCarouselCount = 0;

    for (const sessionIndex of [1, 2, 3] as const) {
      let archetype: ContentArchetypeV2;

      if (isVideoDay && weeklyVideo.sessionIndex === sessionIndex && !holiday) {
        archetype = 'WEEKLY_VIDEO';
      } else if (holiday) {
        if (sessionIndex === 1) archetype = 'HOLIDAY_GREETING';
        else if (sessionIndex === 2) archetype = 'HOLIDAY_CAROUSEL';
        else archetype = holiday.allowHardSellOnSesi1 ? 'BOFU_OFFER_CLOSING' : 'ARCHITECTURAL_LIFESTYLE';
      } else {
        const pool =
          sessionIndex === 1
            ? SESI_1_ARCHETYPES
            : sessionIndex === 2
              ? SESI_2_ARCHETYPES
              : SESI_3_ARCHETYPES;
        const seed = fnv1aHash(`${params.projectId}:${dateIso}:s${sessionIndex}`);
        const candidates = pool.filter(
          (a) => !dayArchetypes.includes(a) && !(sessionIndex === 1 && a === prevSesi1Archetype)
        );
        const finalPool = candidates.length > 0 ? candidates : pool.filter((a) => !dayArchetypes.includes(a));
        archetype = finalPool[seed % finalPool.length] || pool[0];
      }

      // Enforce maksimal 2 sesi CAROUSEL (> 1 foto) per hari: jika sesi ke-3 ikut CAROUSEL, ubah ke SINGLE_POSTER
      const tentativeSpec = defaultFormatAndSlides(archetype, `${params.projectId}:${dateIso}:s${sessionIndex}`);
      if (tentativeSpec.mediaFormat === 'CAROUSEL' && dayCarouselCount >= 2) {
        const singleFallback: ContentArchetypeV2 = !dayArchetypes.includes('BOFU_OFFER_CLOSING')
          ? 'BOFU_OFFER_CLOSING'
          : 'SPLIT_THIS_OR_THAT';
        archetype = singleFallback;
      }

      if (sessionIndex === 1) prevSesi1Archetype = archetype;
      dayArchetypes.push(archetype);

      const spec = defaultFormatAndSlides(archetype, `${params.projectId}:${dateIso}:s${sessionIndex}`);
      if (spec.mediaFormat === 'CAROUSEL') dayCarouselCount += 1;
      const pointsNeeded = spec.totalSlides > 1 ? 3 : 2;
      const sourceLoveLetterPoints = pickPointsForArchetype(
        params.loveLetterPoints,
        archetype,
        usedPointIds,
        pointsNeeded,
        `${params.projectId}:${dateIso}:s${sessionIndex}`
      );

      const characterPersona = spec.needsHumanCharacter
        ? INDONESIAN_CHARACTER_POOL[
            fnv1aHash(`${params.projectId}:${dateIso}:char:${sessionIndex}`) % INDONESIAN_CHARACTER_POOL.length
          ]
        : undefined;

      slots.push({
        slotId: `${params.projectId}_${dateIso}_s${sessionIndex}`,
        dateIso,
        dayOfWeek,
        weekIndex,
        sessionIndex,
        sessionLabel: SESSION_LABELS[sessionIndex],
        mediaFormat: spec.mediaFormat,
        totalSlides: spec.totalSlides,
        requiresArchitecturalClosingCta: spec.mediaFormat === 'CAROUSEL' && spec.totalSlides > 1,
        archetype,
        funnel: spec.funnel,
        characterPersona,
        emotionTone: spec.emotionTone,
        sourceLoveLetterPoints,
        holiday,
        angleDirection: angleDirectionFor(archetype, params.projectName, holiday),
      });
    }
  }

  // Edge case: if a week's random video slot landed on a Holiday day, reassign 1 non-holiday slot in that week to WEEKLY_VIDEO
  const totalWeeks = Math.ceil(totalDays / 7);
  for (let w = 0; w < totalWeeks; w += 1) {
    const weekSlots = slots.filter((s) => s.weekIndex === w);
    const hasVideo = weekSlots.some((s) => s.mediaFormat === 'VIDEO');
    if (!hasVideo && weekSlots.length >= 3) {
      const candidate = weekSlots.find((s) => !s.holiday && s.sessionIndex === 2) || weekSlots.find((s) => !s.holiday);
      if (candidate) {
        candidate.archetype = 'WEEKLY_VIDEO';
        candidate.mediaFormat = 'VIDEO';
        candidate.totalSlides = 1;
        candidate.requiresArchitecturalClosingCta = false;
        candidate.angleDirection = angleDirectionFor('WEEKLY_VIDEO', params.projectName, null);
      }
    }
  }

  return slots;
}
