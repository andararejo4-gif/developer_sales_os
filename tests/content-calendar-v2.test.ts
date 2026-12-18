import { describe, expect, test } from 'bun:test';
import { detectHolidayForDate, listUpcomingHolidays } from '../server/indonesia-holidays';
import { buildContentCalendarV2, type LoveLetterPointRef } from '../server/content-calendar-v2';
import {
  buildArchetypeNanoBananaPrompts,
  enforceVerifiedClaimsOnly,
  generateArchetypeScriptWithAi,
} from '../server/poster-archetype-ai';
import { auditHookHumanity, sanitizeHookText } from '../server/hook-humanizer';
import { EXAMPLE_HEADS, MOFU_COVERS, POSTER_HOOKS, TOFU_STORIES } from '../server/poster-copy';

const SAMPLE_THE_PARK_POINTS: LoveLetterPointRef[] = [
  { id: 1, category: 'Legalitas', title: 'SHM Pecah & PBG Lengkap', copy: 'Sertifikat sudah pecah per kavling dan PBG resmi terbit sebelum akad.' },
  { id: 2, category: 'Keamanan', title: 'One-Gate System & Security 24 Jam', copy: 'Akses tunggal dengan penjagaan 24 jam dan CCTV lingkungan.' },
  { id: 3, category: 'Lokasi', title: '5 Menit ke RS Indriati & The Park Mall', copy: 'Akses cepat menuju fasilitas kesehatan dan pusat belanja Solo Baru.' },
  { id: 4, category: 'Desain', title: 'Carport Lega & Sirkulasi Udara Silang', copy: 'Tata ruang fungsional 2 lantai dengan pencahayaan alami maksimal.' },
  { id: 5, category: 'Finansial', title: 'Skema Cash Keras, Tempo 24 Bln, & KPR', copy: 'Pilihan pembayaran fleksibel dan transparan tanpa biaya tersembunyi.' },
  { id: 6, category: 'Lingkungan', title: 'Row Jalan Lebar & Bebas Banjir', copy: 'Drainase tertata rapi dan jalan cluster lebar nyaman untuk dua mobil.' },
];

describe('Indonesia Holiday Detector', () => {
  test('mendeteksi Hari Raya Natal 25 Desember sebagai SACRED tanpa hard-sell di Sesi 1', () => {
    const natal = detectHolidayForDate('2026-12-25');
    expect(natal).not.toBeNull();
    expect(natal?.code).toBe('NATAL');
    expect(natal?.sensitivity).toBe('SACRED');
    expect(natal?.allowHardSellOnSesi1).toBe(false);
  });

  test('mendeteksi HUT RI 17 Agustus & Idul Fitri 2026', () => {
    expect(detectHolidayForDate('2026-08-17')?.code).toBe('HUT_RI');
    expect(detectHolidayForDate('2026-03-20')?.code).toBe('IDUL_FITRI');
    expect(detectHolidayForDate('2026-12-16')).toBeNull();
  });

  test('listUpcomingHolidays menemukan Hari Ibu & Natal di bulan Desember 2026', () => {
    const upcoming = listUpcomingHolidays('2026-12-16', 15);
    const codes = upcoming.map((h) => h.code);
    expect(codes).toContain('HARI_IBU');
    expect(codes).toContain('NATAL');
  });
});

describe('Kalender Konten v2 Planner (The Park Townhouse)', () => {
  const slots = buildContentCalendarV2({
    projectId: 'proj-the-park-01',
    projectName: 'The Park Townhouse',
    startDateIso: '2026-12-01',
    totalDays: 28,
    loveLetterPoints: SAMPLE_THE_PARK_POINTS,
  });

  test('menghasilkan tepat 84 slot (28 hari x 3 sesi/hari)', () => {
    expect(slots.length).toBe(84);
  });

  test('membatasi VIDEO tepat 1x per minggu (20 foto + 1 video per minggu) dan 2 foto + 1 video pada hari video', () => {
    for (let w = 0; w < 4; w += 1) {
      const weekSlots = slots.filter((s) => s.weekIndex === w);
      expect(weekSlots.length).toBe(21);
      const videos = weekSlots.filter((s) => s.mediaFormat === 'VIDEO');
      expect(videos.length).toBe(1);

      const videoDate = videos[0].dateIso;
      const sameDaySlots = weekSlots.filter((s) => s.dateIso === videoDate);
      const sameDayPhotos = sameDaySlots.filter((s) => s.mediaFormat !== 'VIDEO');
      expect(sameDayPhotos.length).toBe(2);
    }
  });

  test('menerapkan override otomatis Hari Raya Natal (2026-12-25) & Hari Ibu (2026-12-22)', () => {
    const natalSlots = slots.filter((s) => s.dateIso === '2026-12-25');
    expect(natalSlots.length).toBe(3);
    expect(natalSlots[0].archetype).toBe('HOLIDAY_GREETING');
    expect(natalSlots[0].holiday?.code).toBe('NATAL');
    expect(natalSlots[1].archetype).toBe('HOLIDAY_CAROUSEL');
  });

  test('setiap hari biasa memiliki 3 archetype berbeda pada 3 sesi (anti-monoton)', () => {
    const regularDates = Array.from(new Set(slots.filter((s) => !s.holiday).map((s) => s.dateIso)));
    for (const dateIso of regularDates) {
      const daySlots = slots.filter((s) => s.dateIso === dateIso);
      const archetypes = new Set(daySlots.map((s) => s.archetype));
      expect(archetypes.size).toBe(3);
    }
  });

  test('WAJIB: setiap carousel (>1 slide) memiliki Slide Terakhir CTA Closing dengan foto arsitektur asli, sedangkan cover HUMAN_EMOTION_HOOK tanpa ref fasad', async () => {
    const humanSlot = slots.find((s) => s.archetype === 'HUMAN_EMOTION_HOOK');
    expect(humanSlot).toBeDefined();
    if (!humanSlot) return;

    // Gunakan mode fallback deterministik (tanpa hit network di unit test)
    const prevKey = process.env.AI_ROUTER_API_KEY;
    process.env.AI_ROUTER_API_KEY = '';
    try {
      const script = await generateArchetypeScriptWithAi({
        slot: humanSlot,
        projectName: 'The Park Townhouse',
        city: 'Solo Baru, Sukoharjo',
      });
      const images = buildArchetypeNanoBananaPrompts({
        slot: humanSlot,
        script,
        projectName: 'The Park Townhouse',
        architectureRef: 'rv2-N06.jpg',
      });

      expect(images.length).toBeGreaterThan(1);
      // Slide 1 cover manusia: TIDAK pakai foto fasad
      expect(images[0].meta.layout).toBe('cover_human');
      expect(images[0].meta.reference).toBeUndefined();
      expect(images[0].meta.isMandatoryClosingCta).toBe(false);

      // Slide TERAKHIR: WAJIB foto arsitektur asli + CTA meyakinkan!
      const last = images[images.length - 1];
      expect(last.meta.layout).toBe('closing_cta');
      expect(last.meta.isMandatoryClosingCta).toBe(true);
      expect(last.meta.reference).toBe('rv2-N06.jpg');
      expect(last.prompt).toContain('STRICT ARCHITECTURAL PRESERVATION');
      expect((last.ctaText || '').length).toBeGreaterThan(5);
    } finally {
      if (prevKey !== undefined) process.env.AI_ROUTER_API_KEY = prevKey;
    }
  });

  test('WAJIB LOGO & ANTI-IDENTIK: setiap slide carousel punya logoPosition, logoStyle, LOGO SAFE ZONE, larangan AI-logo, dan layout bervariasi', async () => {
    const prevKey = process.env.AI_ROUTER_API_KEY;
    process.env.AI_ROUTER_API_KEY = '';
    try {
      const humanSlot = slots.find((s) => s.archetype === 'HUMAN_EMOTION_HOOK');
      const archSlot = slots.find((s) => s.archetype === 'ARCHITECTURAL_LIFESTYLE');
      const splitSlot = slots.find((s) => s.archetype === 'SPLIT_THIS_OR_THAT');
      const holidaySlot = slots.find((s) => s.archetype === 'HOLIDAY_GREETING');
      expect(humanSlot && archSlot && splitSlot && holidaySlot).toBeTruthy();
      if (!humanSlot || !archSlot || !splitSlot || !holidaySlot) return;

      // 1) Human carousel (Tema Edukasi -> 5..6 slide acak include CTA): logo on every slide, no consecutive duplicate layoutVariant or logo combo, safe sky stretch
      const hScript = await generateArchetypeScriptWithAi({ slot: humanSlot, projectName: 'The Park Townhouse', city: 'Sukoharjo' });
      const hImages = buildArchetypeNanoBananaPrompts({ slot: humanSlot, script: hScript, projectName: 'The Park Townhouse' });
      expect(hImages.length).toBeGreaterThanOrEqual(5);
      expect(hImages.length).toBeLessThanOrEqual(6);
      for (let i = 0; i < hImages.length; i += 1) {
        const img = hImages[i];
        expect(['top-left', 'top-center', 'top-right']).toContain(img.meta.logoPosition);
        expect(img.meta.logoStyle).toBeTruthy();
        expect(img.prompt).toContain('LOGO SAFE ZONE (MANDATORY)');
        expect(img.prompt).toContain('STRICTLY NO AI-drawn brand logo');
        expect(img.prompt).toContain('NO SLIDE NUMBERING');
        expect(img.prompt).not.toMatch(/number tag "0|gold numeral "0|pill "CEK 0/);
        if (i < hImages.length - 1) {
          expect(img.meta.allowSkyStretch).toBe(false);
        } else {
          expect(img.meta.allowSkyStretch).toBe(true);
          expect(img.meta.logoPosition).toBe('top-center');
          expect(img.meta.pov).toBeTruthy();
          expect(img.meta.reference).toBeTruthy();
        }
        if (i > 0) {
          const prev = hImages[i - 1];
          expect(`${img.meta.logoPosition}:${img.meta.logoStyle}`).not.toBe(`${prev.meta.logoPosition}:${prev.meta.logoStyle}`);
          if (img.meta.layoutVariant && prev.meta.layoutVariant) {
            expect(img.meta.layoutVariant).not.toBe(prev.meta.layoutVariant);
          }
        }
      }
      // Cover human harus top-right agar tidak menabrak headline top-left
      expect(hImages[0].meta.logoPosition).toBe('top-right');

      // 2) Architectural Lifestyle carousel: memakai rotasi POV asli dari pov-library (tidak identik antar slide)
      const aScript = await generateArchetypeScriptWithAi({ slot: archSlot, projectName: 'The Park Townhouse', city: 'Sukoharjo' });
      const aImages = buildArchetypeNanoBananaPrompts({ slot: archSlot, script: aScript, projectName: 'The Park Townhouse' });
      const uniquePovs = new Set(aImages.map((img) => img.meta.pov).filter(Boolean));
      expect(uniquePovs.size).toBeGreaterThanOrEqual(Math.min(3, aImages.length));

      // 3) Split This-or-That: kini Carousel Edukasi Dilema 4 slide Multi-POV (Fasad -> Interior -> One Gate -> Closing CTA WA resmi)
      const sScript = await generateArchetypeScriptWithAi({ slot: splitSlot, projectName: 'The Park Townhouse', city: 'Sukoharjo' });
      const sImages = buildArchetypeNanoBananaPrompts({ slot: splitSlot, script: sScript, projectName: 'The Park Townhouse' });
      expect(sImages.length).toBe(4);
      expect(sImages[0].meta.logoPosition).toBe('top-center');
      expect(sImages[0].meta.allowSkyStretch).toBe(false);
      expect(sImages[0].prompt).toContain('LOGO SAFE ZONE (MANDATORY)');
      expect(sImages[0].prompt).toContain('NO SLIDE NUMBERING');
      expect(sImages[0].prompt).toContain('TOP EDUCATIONAL QUESTION');
      expect(sImages[0].prompt).toContain('BOTTOM EDUCATIONAL INSIGHT BAR');
      expect(sImages[0].prompt.toLowerCase()).not.toContain('generic');
      expect(sImages[1].meta.reference).toMatch(/^rv2-I(09|03)\.jpg$/);
      expect(sImages[2].meta.reference).toMatch(/^rv2-(N37|N13|N17|N25|OT\d+)\.jpg$/);
      expect(sImages[3].meta.isMandatoryClosingCta).toBe(true);
      expect(sImages[3].prompt).toContain('0882-0073-92379');

      // 4) Holiday Greeting: logo sopan di top-center & allowSkyStretch false
      const holScript = await generateArchetypeScriptWithAi({ slot: holidaySlot, projectName: 'The Park Townhouse', city: 'Sukoharjo' });
      const holImages = buildArchetypeNanoBananaPrompts({ slot: holidaySlot, script: holScript, projectName: 'The Park Townhouse' });
      expect(holImages[0].meta.logoPosition).toBe('top-center');
      expect(holImages[0].meta.allowSkyStretch).toBe(false);
      expect(holImages[0].prompt).toContain('LOGO SAFE ZONE (MANDATORY)');
    } finally {
      if (prevKey !== undefined) process.env.AI_ROUTER_API_KEY = prevKey;
    }
  });

  test('HOOK HUMANIZER: seluruh bank hook poster-copy.ts bebas AI-slop & sanitizer membersihkan frasa AI', () => {
    const allHooks = [
      ...Object.values(TOFU_STORIES).flatMap((s) => s.covers),
      ...EXAMPLE_HEADS,
      ...MOFU_COVERS,
      ...POSTER_HOOKS,
    ];
    for (const [l1, l2] of allHooks) {
      const full = `${l1} ${l2}`;
      const res = auditHookHumanity(full);
      expect(res.ok).toBe(true);
    }

    // Pastikan detector menangkap pola AI klasik
    expect(auditHookHumanity('Lokasi Bukan Sekadar Peta').ok).toBe(false);
    expect(auditHookHumanity('Hunian Impian untuk Masa Depan Cerah').ok).toBe(false);
    expect(sanitizeHookText('Bukan sekadar rumah — solusi tepat untuk keluarga!')).toBe('rumah, keluarga!');
  });

  test('TEMA, CARDLESS/MEGAH, LAYOUT UNIK, & KARAKTER NATURAL NON-HIJAB: terjamin di seluruh hasil generate', async () => {
    const prevKey = process.env.AI_ROUTER_API_KEY;
    process.env.AI_ROUTER_API_KEY = '';
    try {
      // 1) Seluruh karakter manusia bebas hijab
      for (const s of slots) {
        if (s.characterPersona) {
          expect(s.characterPersona.toLowerCase()).not.toContain('wearing a neat soft-beige hijab');
          expect(s.characterPersona).toContain('(NO hijab)');
        }
      }

      // 2) Uji 6 slot carousel berbeda: tema berganti-ganti, layout Slide 2..N-1 100% unik dalam 1 carousel,
      //    dan Slide Terakhir Closing bergantian antara cardless megah & card super megah (tetap wajib ada logo!)
      const multiSlots = slots.filter((s) => s.totalSlides >= 3).slice(0, 6);
      expect(multiSlots.length).toBeGreaterThanOrEqual(4);

      const usedThemes: any[] = [];
      const usedCards: any[] = [];
      let sawCardless = false;
      let sawLuxuryCard = false;

      for (const s of multiSlots) {
        const script = await generateArchetypeScriptWithAi({ slot: s, projectName: 'The Park Townhouse', city: 'Sukoharjo' });
        const imgs = buildArchetypeNanoBananaPrompts({
          slot: s,
          script,
          projectName: 'The Park Townhouse',
          usedThemeIds: usedThemes,
          usedCardStyles: usedCards,
        });

        // 1 carousel = 1 tema kohesif
        const slideThemes = new Set(imgs.map((i) => i.meta.themeId));
        expect(slideThemes.size).toBe(1);
        usedThemes.push(imgs[0].meta.themeId);

        // Semua slide isi (Slide 2..N-1) punya layoutVariant yang 100% berbeda satu sama lain
        const eduVariants = imgs.filter((i) => i.meta.layout === 'content_edu').map((i) => i.meta.layoutVariant);
        expect(new Set(eduVariants).size).toBe(eduVariants.length);

        // Cover manusia memakai ekspresi natural (tanpa kartun pressing forehead)
        if (imgs[0].meta.layout === 'cover_human' && !imgs[0].meta.pov) {
          expect(imgs[0].prompt).toContain('NATURAL CANDID EXPRESSION');
          expect(imgs[0].prompt).not.toContain('pressing forehead');
        }

        // Closing slide punya cardStyle, logo wajib, dan bergantian cardless vs card megah
        const closing = imgs[imgs.length - 1];
        expect(closing.meta.cardStyle).toBeTruthy();
        expect(closing.meta.logoPosition).toBe('top-center');
        expect(closing.prompt).toContain('LOGO SAFE ZONE (MANDATORY)');
        usedCards.push(closing.meta.cardStyle);
        if (closing.meta.isCardless) sawCardless = true;
        else sawLuxuryCard = true;
      }

      expect(new Set(usedThemes).size).toBeGreaterThanOrEqual(4);
      expect(sawCardless).toBe(true);
      expect(sawLuxuryCard).toBe(true);
    } finally {
      if (prevKey !== undefined) process.env.AI_ROUTER_API_KEY = prevKey;
    }
  });

  test('ATURAN CAROUSEL HARIAN: maksimal 2 sesi carousel (>1 foto) per hari, Tema Edukasi 5-6 slide & non-edukasi 3-5 slide', () => {
    const allDates = Array.from(new Set(slots.map((s) => s.dateIso)));
    const eduArchetypes = new Set(['HUMAN_EMOTION_HOOK', 'MYTH_VS_FACT', 'CHECKLIST_SAVEABLE']);
    const seenEduSlides = new Set<number>();
    const seenOtherSlides = new Set<number>();

    for (const dateIso of allDates) {
      const daySlots = slots.filter((s) => s.dateIso === dateIso);
      const carousels = daySlots.filter((s) => s.mediaFormat === 'CAROUSEL' || s.totalSlides > 1);
      expect(carousels.length).toBeLessThanOrEqual(2);
      for (const c of carousels) {
        if (eduArchetypes.has(c.archetype)) {
          expect(c.totalSlides).toBeGreaterThanOrEqual(5);
          expect(c.totalSlides).toBeLessThanOrEqual(6);
          seenEduSlides.add(c.totalSlides);
        } else {
          expect(c.totalSlides).toBeGreaterThanOrEqual(3);
          expect(c.totalSlides).toBeLessThanOrEqual(5);
          seenOtherSlides.add(c.totalSlides);
        }
      }
    }

    expect(seenEduSlides.has(5)).toBe(true);
    expect(seenEduSlides.has(6)).toBe(true);
    expect(seenOtherSlides.size).toBeGreaterThanOrEqual(2);
  });

  test('5 PILAR EDUKASI FULL-BLEED: 100% full-bleed, selective focus max 10% blur, continuity karakter, murni edukasi di Slide 2..N-1, & gate rv2 saat showsArchitecture=true', async () => {
    const prevKey = process.env.AI_ROUTER_API_KEY;
    process.env.AI_ROUTER_API_KEY = '';
    try {
      const humanSlot = slots.find((s) => s.archetype === 'HUMAN_EMOTION_HOOK');
      expect(humanSlot).toBeDefined();
      if (!humanSlot) return;

      const script = await generateArchetypeScriptWithAi({
        slot: humanSlot,
        projectName: 'The Park Townhouse',
        city: 'Solo Baru, Sukoharjo',
      });
      const imgs = buildArchetypeNanoBananaPrompts({
        slot: humanSlot,
        script,
        projectName: 'The Park Townhouse',
      });

      expect(imgs.length).toBeGreaterThanOrEqual(5);
      // Slide 1..N-1 wajib full-bleed + selective focus max 10% blur + tidak hard-sell nama proyek
      for (let i = 0; i < imgs.length - 1; i += 1) {
        const im = imgs[i];
        expect(im.prompt).toContain('FULL-BLEED 4:5');
        expect(im.prompt).toContain('MAX 10% BLUR');
        expect(im.headline.toLowerCase()).not.toContain('the park');
        if (i > 0) {
          expect(im.prompt).toContain('CHARACTER CONTINUITY (SAME PERSON AS SLIDE 1)');
          const scSlide = script.slides[i];
          if (scSlide.showsArchitecture) {
            expect(im.meta.reference).toBeTruthy();
            expect(im.prompt).toContain('STRICT ARCHITECTURAL PRESERVATION');
          } else {
            expect(im.meta.reference).toBeUndefined();
          }
        }
      }
      // Slide terakhir wajib Closing CTA arsitektur asli
      const last = imgs[imgs.length - 1];
      expect(last.meta.isMandatoryClosingCta).toBe(true);
      expect(last.meta.reference).toBeTruthy();
    } finally {
      if (prevKey !== undefined) process.env.AI_ROUTER_API_KEY = prevKey;
    }
  });

  test('ZERO-HALUSINASI FAKTA: klaim 0 DP / diskon / bunga / gratis biaya yang tidak ada di Surat Cinta & KB otomatis diblokir', () => {
    const corpus = 'SHM Pecah & PBG Lengkap. Skema Cash Keras, Tempo 24 Bln, & KPR. 5 Menit ke RS Indriati.';
    const cleaned1 = enforceVerifiedClaimsOnly('SURVEI WEEKEND • 0 DP • DM MAU', corpus);
    expect(cleaned1.toLowerCase()).not.toContain('0 dp');
    expect(cleaned1).toContain('Skema Bayar Fleksibel');

    const cleaned2 = enforceVerifiedClaimsOnly('Diskon 50% + Bunga 2% + Gratis BPHTB!', corpus);
    expect(cleaned2.toLowerCase()).not.toContain('diskon 50%');
    expect(cleaned2.toLowerCase()).not.toContain('bunga 2%');
    expect(cleaned2.toLowerCase()).not.toContain('gratis bphtb');

    // Klaim yang MEMANG ADA di corpus tidak diubah
    const validCorpus = `${corpus} Promo resmi DP 0% khusus bulan ini.`;
    expect(enforceVerifiedClaimsOnly('Promo DP 0% resmi', validCorpus)).toContain('DP 0%');
  });

  test('ENGINE TERPISAH: Marketing Carousel (>1 slide: BOFU & ARCHITECTURAL_LIFESTYLE) wajib pakai Reference-First Multi-POV Engine, Edukasi tetap sendiri', async () => {
    const prevKey = process.env.AI_ROUTER_API_KEY;
    process.env.AI_ROUTER_API_KEY = '';
    try {
      const baseSlot = slots[0];
      for (const archetype of ['BOFU_OFFER_CLOSING', 'ARCHITECTURAL_LIFESTYLE'] as const) {
        const mktSlot = {
          ...baseSlot,
          slotId: `test-mkt-multi-${archetype}`,
          archetype,
          mediaFormat: 'CAROUSEL' as const,
          totalSlides: 5,
          requiresArchitecturalClosingCta: true,
        };
        const script = await generateArchetypeScriptWithAi({
          slot: mktSlot,
          projectName: 'The Park Townhouse',
          city: 'Solo Baru, Sukoharjo',
        });
        const imgs = buildArchetypeNanoBananaPrompts({
          slot: mktSlot,
          script,
          projectName: 'The Park Townhouse',
        });

        expect(imgs.length).toBe(5);
        const povSet = new Set<string>();
        const refSet = new Set<string>();
        for (const im of imgs) {
          expect(im.meta.engine).toBe('MARKETING_MULTI_POV');
          expect(im.meta.lightingMood).toBeTruthy();
          expect(im.meta.storyRhythm).toBeTruthy();
          expect(im.meta.pov).toBeTruthy();
          expect(im.meta.reference).toMatch(/^rv2-[A-Z0-9]+\.jpg$/);
          expect(im.meta.logoPosition).toBeTruthy();
          povSet.add(im.meta.pov!);
          refSet.add(im.meta.reference!);
        }
        // Semua 5 slide wajib beda POV & beda foto rv2 asli!
        expect(povSet.size).toBe(5);
        expect(refSet.size).toBe(5);
        expect(imgs[4].meta.isMandatoryClosingCta).toBe(true);
      }
    } finally {
      if (prevKey !== undefined) process.env.AI_ROUTER_API_KEY = prevKey;
    }
  });

  test('SPECIAL SINGLE-POSTER CAMPAIGN ENGINE v3 (4 Gaya 3:4): Reference-Guided, Emerald-Gold, Coherent Bundle, logo resmi, non-hijab, bebas klaim fiktif', async () => {
    const prevKey = process.env.AI_ROUTER_API_KEY;
    process.env.AI_ROUTER_API_KEY = '';
    try {
      const baseSlot = slots[0];
      const styles = [
        'CAMPAIGN_3D_METRIC_COUPLE',
        'CAMPAIGN_NEWSPAPER_EDITORIAL',
        'CAMPAIGN_DYNAMIC_INVITE_FLOAT',
        'CAMPAIGN_LUXURY_SPEC_PHONE',
      ] as const;

      for (const style of styles) {
        const bofuSlot = {
          ...baseSlot,
          slotId: `test-special-${style}`,
          archetype: 'BOFU_OFFER_CLOSING' as const,
          mediaFormat: 'SINGLE_POSTER' as const,
          totalSlides: 1,
          requiresArchitecturalClosingCta: true,
        };
        const script = await generateArchetypeScriptWithAi({
          slot: bofuSlot,
          projectName: 'The Park Townhouse',
          city: 'Solo Baru, Sukoharjo',
        });
        const imgs = buildArchetypeNanoBananaPrompts({
          slot: bofuSlot,
          script,
          projectName: 'The Park Townhouse',
          city: 'Solo Baru, Sukoharjo',
          forceSpecialStyle: style,
        });

        expect(imgs.length).toBe(1);
        const im = imgs[0];
        expect(im.meta.specialStyle).toBe(style);
        expect(im.meta.reference).toMatch(/^rv2-[A-Z0-9]+\.jpg$/);
        expect(im.prompt).toContain('4:5');
        expect(im.prompt).toContain('REFERENCE-GUIDED ARCHITECTURE');
        expect(im.prompt).toContain('official logo');
        expect(im.prompt).toContain('0882-0073-92379');
        expect(im.prompt).toContain('TEXT STRINGS:');
        expect(im.prompt.toLowerCase()).toContain('emerald');
        expect(im.prompt).not.toContain('NO dark emerald');
        // Prompt ringkas ala Art Director + Grand Luxury Footer + Typography Director
        expect(im.prompt.length).toBeLessThan(4200);
        expect(im.prompt.toLowerCase()).not.toContain('0 dp');
        expect(im.prompt.toLowerCase()).not.toContain('dp 0%');
        expect(im.prompt.toLowerCase()).not.toContain('cicilan 4 jt');
        expect(im.prompt.toLowerCase()).not.toContain('cicilan 7 juta');
        expect(im.prompt.toLowerCase()).not.toContain('1 jutaan');
        for (const banned of ['Indriati', 'Row 7', 'ROW 7', 'Japandi 2 Lantai', 'mini-golf', 'Clubhouse', 'Pakuwon']) {
          expect(im.prompt).not.toContain(banned);
        }
        expect(im.meta.logoPosition).toBeTruthy();
        expect(im.meta.logoStyle).toMatch(/^cardless_(emerald|white)$/);
        if (style === 'CAMPAIGN_3D_METRIC_COUPLE' || style === 'CAMPAIGN_DYNAMIC_INVITE_FLOAT') {
          expect(im.meta.logoStyle).toBe('cardless_white');
        }
        if (style !== 'CAMPAIGN_LUXURY_SPEC_PHONE') {
          expect(im.prompt).toContain('NO hijab');
        }
      }

      // Multi-POV check: pastikan Exterior, Interior (rv2-I*), Pool (rv2-NC01/N39/N35/N26), & Gate (rv2-N37/OT*) tersedia & prompt adaptif bebas bentrok
      const { buildSpecialCampaignPosterPrompt } = await import('../server/special-poster-engine');
      const { POVS } = await import('../server/pov-library');
      const livingSp = buildSpecialCampaignPosterPrompt({
        slot: { ...baseSlot, slotId: 'test-pov-living', archetype: 'BOFU_OFFER_CLOSING', mediaFormat: 'SINGLE_POSTER', totalSlides: 1, requiresArchitecturalClosingCta: true },
        styleId: 'CAMPAIGN_3D_METRIC_COUPLE',
        projectName: 'The Park Townhouse',
        city: 'Solo Baru, Sukoharjo',
        headline: 'Hidup Tenang Bersama Keluarga',
        subheadline: '',
        ctaText: '',
        pov: POVS.FRONTAL_2UNIT_HERO,
        archRef: 'rv2-N10.jpg',
        forceSceneZone: 'INTERIOR_LIVING',
        sanitizer: (t) => t,
      });
      expect(livingSp.sceneZone).toBe('INTERIOR_LIVING');
      expect(livingSp.archRef).toMatch(/^rv2-I(09|03)\.jpg$/);
      expect(livingSp.prompt).toContain('double-height living room');
      expect(livingSp.prompt).not.toContain('single-slope roof');
      expect(livingSp.prompt).not.toContain('tabebuia');
      expect(livingSp.prompt).toContain('0882-0073-92379');

      const poolSp = buildSpecialCampaignPosterPrompt({
        slot: { ...baseSlot, slotId: 'test-pov-pool', archetype: 'BOFU_OFFER_CLOSING', mediaFormat: 'SINGLE_POSTER', totalSlides: 1, requiresArchitecturalClosingCta: true },
        styleId: 'CAMPAIGN_DYNAMIC_INVITE_FLOAT',
        projectName: 'The Park Townhouse',
        city: 'Solo Baru, Sukoharjo',
        headline: 'Hunian Mewah Harga Mulai Rp 698 Jt',
        subheadline: '',
        ctaText: '',
        pov: POVS.FRONTAL_2UNIT_HERO,
        archRef: 'rv2-N10.jpg',
        forceSceneZone: 'POOL_RESORT',
        sanitizer: (t) => t,
      });
      expect(poolSp.sceneZone).toBe('POOL_RESORT');
      expect(poolSp.archRef).toMatch(/^rv2-(NC01|N39|N35|N26)\.jpg$/);
      expect(poolSp.prompt).toContain('swimming pool');
      expect(poolSp.prompt).not.toContain('Clubhouse');
      expect(poolSp.prompt).toContain('0882-0073-92379');

      const gateSp = buildSpecialCampaignPosterPrompt({
        slot: { ...baseSlot, slotId: 'test-pov-gate', archetype: 'BOFU_OFFER_CLOSING', mediaFormat: 'SINGLE_POSTER', totalSlides: 1, requiresArchitecturalClosingCta: true },
        styleId: 'CAMPAIGN_LUXURY_SPEC_PHONE',
        projectName: 'The Park Townhouse',
        city: 'Solo Baru, Sukoharjo',
        headline: 'Legalitas Jelas, Hati Keluarga Tenang',
        subheadline: '',
        ctaText: '',
        pov: POVS.FRONTAL_2UNIT_HERO,
        archRef: 'rv2-N10.jpg',
        forceSceneZone: 'ONE_GATE_BOULEVARD',
        sanitizer: (t) => t,
      });
      expect(gateSp.sceneZone).toBe('ONE_GATE_BOULEVARD');
      expect(gateSp.archRef).toMatch(/^rv2-(N37|OT34|OT31|OT37)\.jpg$/);
      expect(gateSp.prompt).toContain('One-Gate');
      expect(gateSp.prompt).toContain('0882-0073-92379');
    } finally {
      if (prevKey !== undefined) process.env.AI_ROUTER_API_KEY = prevKey;
    }
  });
});
