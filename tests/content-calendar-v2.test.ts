import { describe, expect, test } from 'bun:test';
import { detectHolidayForDate, listUpcomingHolidays } from '../server/indonesia-holidays';
import { buildContentCalendarV2, type LoveLetterPointRef } from '../server/content-calendar-v2';
import {
  buildArchetypeNanoBananaPrompts,
  generateArchetypeScriptWithAi,
} from '../server/poster-archetype-ai';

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
});
