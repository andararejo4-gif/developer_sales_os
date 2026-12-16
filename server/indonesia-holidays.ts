// ============================================================================
// INDONESIA HOLIDAY & MOMENT DETECTOR
// Mendeteksi Hari Besar Nasional, Keagamaan (2026-2028), & Momen Tematik
// untuk override otomatis tema Kalender Konten (Carousel / Poster).
// ============================================================================

export type HolidaySensitivity = 'SACRED' | 'NATIONAL' | 'THEMATIC';

export interface HolidayMatch {
  code: string;
  name: string;
  dateIso: string; // YYYY-MM-DD
  sensitivity: HolidaySensitivity;
  /** Hari keagamaan sakral dilarang hard-sell / harga di Sesi 1 ucapan resmi */
  allowHardSellOnSesi1: boolean;
  greetingHeadline: string;
  greetingSubline: string;
  visualMood: string;
  carouselThemeHint: string;
}

interface FixedHolidayDef {
  mmdd: string;
  code: string;
  name: string;
  sensitivity: HolidaySensitivity;
  greetingHeadline: string;
  greetingSubline: string;
  visualMood: string;
  carouselThemeHint: string;
}

const FIXED_HOLIDAYS: FixedHolidayDef[] = [
  {
    mmdd: '01-01',
    code: 'TAHUN_BARU',
    name: 'Tahun Baru Masehi',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Tahun Baru',
    greetingSubline: 'Semoga tahun ini membawa hunian impian dan keberkahan baru bagi keluarga Anda.',
    visualMood: 'Warm festive golden morning light, subtle celebratory bokeh, refined architectural elegance',
    carouselThemeHint: 'Resolusi punya rumah sendiri tahun ini — 3 langkah finansial & ceklist survei',
  },
  {
    mmdd: '04-21',
    code: 'HARI_KARTINI',
    name: 'Hari Kartini',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Kartini',
    greetingSubline: 'Untuk perempuan Indonesia yang tangguh membangun masa depan dan kehangatan keluarga.',
    visualMood: 'Warm editorial portrait of confident modern Indonesian woman in tasteful kebaya-inspired attire, sunlit home interior',
    carouselThemeHint: 'Peran perempuan dalam memilih lingkungan rumah yang aman & nyaman untuk keluarga',
  },
  {
    mmdd: '05-01',
    code: 'HARI_BURUH',
    name: 'Hari Buruh Internasional',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Buruh',
    greetingSubline: 'Apresiasi bagi setiap pekerja keras yang berjuang mewujudkan rumah terbaik untuk keluarga.',
    visualMood: 'Warm natural morning daylight, relaxing Indonesian family at home on holiday',
    carouselThemeHint: 'Cara cerdas pekerja/profesional menyiapkan DP & cicilan rumah tanpa mengganggu cashflow',
  },
  {
    mmdd: '05-02',
    code: 'HARI_PENDIDIKAN',
    name: 'Hari Pendidikan Nasional',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Pendidikan Nasional',
    greetingSubline: 'Lingkungan rumah yang tenang dan dekat sekolah terbaik adalah investasi masa depan anak.',
    visualMood: 'Bright warm sunlit study corner in a modern family home, Indonesian parent guiding child',
    carouselThemeHint: 'Kenapa kedekatan rumah dengan sekolah & fasilitas pendidikan menaikkan nilai properti',
  },
  {
    mmdd: '06-01',
    code: 'HARI_PANCASILA',
    name: 'Hari Lahir Pancasila',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Lahir Pancasila',
    greetingSubline: 'Bersatu dalam keharmonisan, bertumbuh dalam lingkungan hunian yang saling menjaga.',
    visualMood: 'Clean warm editorial national theme, subtle red-and-white tasteful accents, bright modern neighborhood',
    carouselThemeHint: 'Pentingnya lingkungan tetangga harmonis & one-gate system yang aman',
  },
  {
    mmdd: '08-17',
    code: 'HUT_RI',
    name: 'Hari Kemerdekaan Republik Indonesia',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Dirgahayu Republik Indonesia',
    greetingSubline: 'Merdeka finansial, merdeka dari drama kontrakan — saatnya punya rumah sendiri.',
    visualMood: 'Crisp festive red-and-white Indonesian Independence Day accent, bright proud modern Indonesian family smiling at home',
    carouselThemeHint: 'Merdeka dari sewa/kontrakan: perbandingan biaya ngontrak 5 tahun vs punya rumah sendiri',
  },
  {
    mmdd: '10-28',
    code: 'SUMPAH_PEMUDA',
    name: 'Hari Sumpah Pemuda',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Sumpah Pemuda',
    greetingSubline: 'Generasi muda berani melangkah: mulai bangun aset properti sejak dini.',
    visualMood: 'Energetic sunlit editorial portrait of young Indonesian couple or professional planning their first home',
    carouselThemeHint: 'Strategi anak muda usia 25-32 punya rumah pertama tanpa takut salah langkah',
  },
  {
    mmdd: '11-10',
    code: 'HARI_PAHLAWAN',
    name: 'Hari Pahlawan',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Pahlawan',
    greetingSubline: 'Menghormati jasa pahlawan dengan terus berkarya dan membangun kehidupan keluarga yang lebih baik.',
    visualMood: 'Dignified warm golden-hour editorial composition, tasteful red-and-gold subtle accent',
    carouselThemeHint: 'Menjadi pahlawan bagi keluarga: menyiapkan hunian aman & aset warisan bernilai tinggi',
  },
  {
    mmdd: '12-12',
    code: 'HARBOLNAS_1212',
    name: 'Momen Spesial 12.12',
    sensitivity: 'THEMATIC',
    greetingHeadline: '12.12 Bukan Cuma Belanja Sesaat',
    greetingSubline: 'Saatnya alihkan perhatian ke aset yang nilainya terus naik setiap tahun.',
    visualMood: 'Crisp editorial lifestyle comparison, warm modern aesthetic, bold high-contrast typography',
    carouselThemeHint: 'Belanja konsumtif vs investasi properti di akhir tahun — mana yang bikin tenang 5 tahun lagi?',
  },
  {
    mmdd: '12-22',
    code: 'HARI_IBU',
    name: 'Hari Ibu Nasional',
    sensitivity: 'NATIONAL',
    greetingHeadline: 'Selamat Hari Ibu',
    greetingSubline: 'Terima kasih Ibu, karena rumah selalu terasa hangat berkat kasih sayangmu.',
    visualMood: 'Touching warm sunlit interior scene of Indonesian mother and child smiling together in a cozy living room',
    carouselThemeHint: '5 kriteria rumah yang paling dicari para ibu: dapur nyaman, sirkulasi sehat, lingkungan aman anak',
  },
  {
    mmdd: '12-25',
    code: 'NATAL',
    name: 'Hari Raya Natal',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Raya Natal',
    greetingSubline: 'Semoga damai, sukacita, dan kehangatan Natal senantiasa memenuhi rumah dan keluarga Anda.',
    visualMood: 'Warm elegant Christmas living room ambiance with soft pine greenery, warm fairy lights, gold and cream palette, serene family warmth (NO price tags, NO hard-sell)',
    carouselThemeHint: 'Hangatnya momen kumpul Natal bersama keluarga besar di ruang keluarga lega & nyaman',
  },
];

// Kalender Hari Besar Keagamaan / Lunar / Hijriah Indonesia (2026-2028)
const MOVABLE_HOLIDAYS: Record<string, Omit<FixedHolidayDef, 'mmdd'>> = {
  // --- 2026 ---
  '2026-01-16': {
    code: 'ISRA_MIKRAJ',
    name: 'Isra Mikraj Nabi Muhammad SAW',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Memperingati Isra Mikraj',
    greetingSubline: 'Semoga keberkahan dan ketenangan senantiasa menyertai langkah keluarga Anda.',
    visualMood: 'Serene warm Islamic geometric gold-and-ivory aesthetic, peaceful evening lantern glow, dignified and respectful',
    carouselThemeHint: 'Menciptakan sudut ibadah yang tenang dan nyaman di dalam rumah keluarga',
  },
  '2026-02-17': {
    code: 'IMLEK',
    name: 'Tahun Baru Imlek',
    sensitivity: 'SACRED',
    greetingHeadline: 'Gong Xi Fa Cai — Selamat Tahun Baru Imlek',
    greetingSubline: 'Semoga tahun baru membawa kesehatan, keharmonisan, dan kemakmuran bagi keluarga Anda.',
    visualMood: 'Refined warm crimson and gold Chinese New Year editorial aesthetic, subtle lantern glow, modern luxury',
    carouselThemeHint: 'Tips penataan pencahayaan & sirkulasi rumah agar energi ruang terasa lapang dan harmonis',
  },
  '2026-02-19': {
    code: 'AWAL_RAMADAN',
    name: 'Marhaban Ya Ramadan',
    sensitivity: 'SACRED',
    greetingHeadline: 'Marhaban Ya Ramadan',
    greetingSubline: 'Selamat menunaikan ibadah puasa, semoga rumah selalu penuh kedamaian dan berkah.',
    visualMood: 'Warm serene twilight gold and sage aesthetic, cozy Indonesian family dinner atmosphere, graceful',
    carouselThemeHint: 'Nyaman sahur & buka puasa bersama keluarga di ruang makan open-space yang lega',
  },
  '2026-03-19': {
    code: 'NYEPI',
    name: 'Hari Suci Nyepi',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Suci Nyepi',
    greetingSubline: 'Dalam keheningan, semoga kedamaian dan keseimbangan senantiasa hadir di hati dan rumah kita.',
    visualMood: 'Tranquil serene tropical minimalist sanctuary, soft morning mist, natural stone and warm sunlight',
    carouselThemeHint: 'Mengapa ketenangan lingkungan perumahan one-gate sangat berpengaruh pada kualitas istirahat',
  },
  '2026-03-20': {
    code: 'IDUL_FITRI',
    name: 'Hari Raya Idul Fitri',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Raya Idul Fitri',
    greetingSubline: 'Mohon Maaf Lahir dan Batin. Semoga kebahagiaan berkumpul bersama keluarga selalu terjaga.',
    visualMood: 'Warm radiant ivory, sage, and gold Eid Mubarak editorial aesthetic, welcoming home warmth, zero hard-sell',
    carouselThemeHint: 'Hangatnya silaturahmi Lebaran di rumah sendiri — carport lega & ruang tamu nyaman untuk tamu',
  },
  '2026-03-21': {
    code: 'IDUL_FITRI_2',
    name: 'Hari Raya Idul Fitri (Hari Kedua)',
    sensitivity: 'SACRED',
    greetingHeadline: 'Hangatnya Silaturahmi Lebaran',
    greetingSubline: 'Momen terbaik berkumpul bersama keluarga tercinta di rumah yang nyaman dan penuh kenangan.',
    visualMood: 'Warm Indonesian family gathering in bright modern living room, joyful natural smiles',
    carouselThemeHint: 'Momen mudik & libur Lebaran: ide cek lokasi hunian impian bersama orang tua & pasangan',
  },
  '2026-04-03': {
    code: 'WAFAT_ISA_ALMASIH',
    name: 'Wafat Yesus Kristus',
    sensitivity: 'SACRED',
    greetingHeadline: 'Memperingati Wafat Yesus Kristus',
    greetingSubline: 'Semoga kasih, pengorbanan, dan kedamaian senantiasa menyertai keluarga Anda.',
    visualMood: 'Calm, respectful warm muted ivory and soft gold light, peaceful minimalist aesthetic',
    carouselThemeHint: 'Refleksi ketenangan akhir pekan panjang bersama keluarga di rumah',
  },
  '2026-05-14': {
    code: 'KENAIKAN_YESUS',
    name: 'Kenaikan Yesus Kristus',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Kenaikan Yesus Kristus',
    greetingSubline: 'Semoga damai sejahtera dan harapan baik selalu hadir di tengah keluarga Anda.',
    visualMood: 'Bright peaceful morning sky, soft warm light, clean respectful editorial layout',
    carouselThemeHint: 'Memanfaatkan libur panjang untuk survei lingkungan perumahan impian bersama keluarga',
  },
  '2026-05-27': {
    code: 'IDUL_ADHA',
    name: 'Hari Raya Idul Adha',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Raya Idul Adha',
    greetingSubline: 'Semoga semangat keikhlasan dan kebersamaan membawa keberkahan bagi seluruh keluarga.',
    visualMood: 'Graceful warm emerald, ivory, and gold Eid al-Adha aesthetic, serene and dignified',
    carouselThemeHint: 'Kebersamaan keluarga & lingkungan tetangga yang saling peduli di cluster eksklusif',
  },
  '2026-05-31': {
    code: 'WAISAK',
    name: 'Hari Raya Waisak',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Raya Waisak',
    greetingSubline: 'Semoga kebijaksanaan, ketenangan, dan cinta kasih senantiasa menerangi kehidupan kita.',
    visualMood: 'Peaceful warm golden lantern light, serene lotus-inspired minimal elegance',
    carouselThemeHint: 'Hunian dengan pencahayaan alami & lingkungan tenang untuk kesehatan pikiran',
  },
  '2026-06-16': {
    code: 'TAHUN_BARU_ISLAM',
    name: 'Tahun Baru Islam 1 Muharram',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Tahun Baru Islam',
    greetingSubline: 'Semoga langkah baru di tahun ini penuh keberkahan, kesehatan, dan ketenteraman keluarga.',
    visualMood: 'Refined warm crescent gold and deep emerald/ivory editorial greeting, serene',
    carouselThemeHint: 'Awal tahun baru hijriah: mulai rencanakan hunian penuh berkah untuk keluarga',
  },
  '2026-08-25': {
    code: 'MAULID_NABI',
    name: 'Maulid Nabi Muhammad SAW',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Memperingati Maulid Nabi',
    greetingSubline: 'Meneladani akhlak mulia dalam membangun keluarga harmonis dan lingkungan penuh kebaikan.',
    visualMood: 'Dignified warm ivory and gold Islamic calligraphy-inspired subtle ornament, calm daylight',
    carouselThemeHint: 'Membangun keharmonisan keluarga dimulai dari lingkungan rumah yang aman dan nyaman',
  },

  // --- 2027 ---
  '2027-01-05': {
    code: 'ISRA_MIKRAJ',
    name: 'Isra Mikraj Nabi Muhammad SAW',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Memperingati Isra Mikraj',
    greetingSubline: 'Semoga keberkahan dan ketenangan senantiasa menyertai langkah keluarga Anda.',
    visualMood: 'Serene warm Islamic geometric gold-and-ivory aesthetic, peaceful evening lantern glow',
    carouselThemeHint: 'Menciptakan ruang ibadah yang tenang di dalam rumah keluarga',
  },
  '2027-02-06': {
    code: 'IMLEK',
    name: 'Tahun Baru Imlek',
    sensitivity: 'SACRED',
    greetingHeadline: 'Gong Xi Fa Cai — Selamat Tahun Baru Imlek',
    greetingSubline: 'Semoga tahun baru membawa kesehatan, keharmonisan, dan kemakmuran bagi keluarga Anda.',
    visualMood: 'Refined warm crimson and gold Chinese New Year editorial aesthetic, modern luxury',
    carouselThemeHint: 'Tips penataan pencahayaan & sirkulasi rumah agar energi ruang terasa lapang',
  },
  '2027-03-08': {
    code: 'NYEPI',
    name: 'Hari Suci Nyepi',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Suci Nyepi',
    greetingSubline: 'Semoga kedamaian dan keseimbangan senantiasa hadir di hati dan rumah kita.',
    visualMood: 'Tranquil serene tropical minimalist sanctuary, soft morning mist',
    carouselThemeHint: 'Ketenangan lingkungan cluster one-gate untuk kualitas istirahat keluarga',
  },
  '2027-03-10': {
    code: 'IDUL_FITRI',
    name: 'Hari Raya Idul Fitri',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Raya Idul Fitri',
    greetingSubline: 'Mohon Maaf Lahir dan Batin. Semoga kebahagiaan berkumpul bersama keluarga selalu terjaga.',
    visualMood: 'Warm radiant ivory, sage, and gold Eid Mubarak editorial aesthetic, zero hard-sell',
    carouselThemeHint: 'Hangatnya silaturahmi Lebaran di rumah sendiri — ruang tamu lega & carport nyaman',
  },
  '2027-05-16': {
    code: 'IDUL_ADHA',
    name: 'Hari Raya Idul Adha',
    sensitivity: 'SACRED',
    greetingHeadline: 'Selamat Hari Raya Idul Adha',
    greetingSubline: 'Semoga semangat keikhlasan dan kebersamaan membawa keberkahan bagi seluruh keluarga.',
    visualMood: 'Graceful warm emerald, ivory, and gold Eid al-Adha aesthetic',
    carouselThemeHint: 'Kebersamaan keluarga & lingkungan tetangga yang saling peduli',
  },
};

export function detectHolidayForDate(dateIso: string): HolidayMatch | null {
  const clean = String(dateIso || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;

  const movable = MOVABLE_HOLIDAYS[clean];
  if (movable) {
    return {
      ...movable,
      dateIso: clean,
      allowHardSellOnSesi1: movable.sensitivity !== 'SACRED',
    };
  }

  const mmdd = clean.slice(5, 10);
  const fixed = FIXED_HOLIDAYS.find((h) => h.mmdd === mmdd);
  if (fixed) {
    return {
      code: fixed.code,
      name: fixed.name,
      dateIso: clean,
      sensitivity: fixed.sensitivity,
      allowHardSellOnSesi1: fixed.sensitivity !== 'SACRED',
      greetingHeadline: fixed.greetingHeadline,
      greetingSubline: fixed.greetingSubline,
      visualMood: fixed.visualMood,
      carouselThemeHint: fixed.carouselThemeHint,
    };
  }

  return null;
}

export function listUpcomingHolidays(fromDateIso: string, days = 30): HolidayMatch[] {
  const start = new Date(`${fromDateIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return [];
  const results: HolidayMatch[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = d.toISOString().slice(0, 10);
    const match = detectHolidayForDate(iso);
    if (match) results.push(match);
  }
  return results;
}
