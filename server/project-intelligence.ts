import type {
  ContentCalendarPlan,
  ContentFormat,
  ContentPlatform,
  ContentSlot,
} from '../src/lib/content-calendar/types';
import type { LoveLetterPoint } from '../src/lib/love-letter/points-data';
import type {
  BantDimension,
  DailyRoutePlan,
  DailyRouteWaypoint,
  KpiItem,
  PlaybookPlan,
  PlaybookRole,
  SopStep,
} from '../src/lib/playbook/types';
import type {
  CompetitorProperty,
  FacilityCategory,
  MarketResearchReport,
  MarketShareSlice,
  PricePerM2Benchmark,
  PublicFacility,
  RadiusDistanceMeters,
  TargetPersona,
} from '../src/lib/market-research/types';
import { fetchNearbyPoisFromOsm, type RealPoiItem } from './poi-lookup';
import { runPythonExtractor } from './truth-engine';
import type { OnboardingExtractedUnit } from './tenant-guard';

export interface ProjectUnitRow {
  unit_code?: string;
  unit_type?: string;
  cluster_name?: string;
  lt_sqm?: number | string | null;
  lb_sqm?: number | string | null;
  price_cash_keras?: number | string | null;
  price_kpr?: number | string | null;
  status?: string | null;
}

export interface ProjectClusterInput {
  id?: string;
  namaCluster?: string;
  koordinat?: string;
  keterangan?: string;
  isPrimary?: boolean;
}

export function parseCoordString(coord: unknown): { lat: number; lng: number } | null {
  const parts = String(coord || '')
    .split(',')
    .map((p) => Number(p.trim()));
  if (parts.length < 2) return null;
  const [lat, lng] = parts;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export async function extractTextFromProjectDocs(
  docRows: Array<{ doc_type?: string; filename?: string; storage_path?: string }>
): Promise<string> {
  const chunks: string[] = [];
  for (const doc of docRows) {
    const filePath = String(doc.storage_path || '').trim();
    if (!filePath) continue;
    try {
      const result = await runPythonExtractor(filePath);
      if (result.ok && Array.isArray(result.pages)) {
        const md = result.pages
          .map((p) => String(p.markdown || '').trim())
          .filter(Boolean)
          .join('\n');
        if (md) {
          const label = String(doc.doc_type || 'dokumen').toUpperCase();
          chunks.push(`[${label}: ${doc.filename || ''}]\n${md.slice(0, 8000)}`);
        }
      }
    } catch {
      // Lanjut ke dokumen lain jika ekstraksi gagal
    }
  }
  return chunks.join('\n\n').slice(0, 16000);
}

export function mapDbUnitsToOnboardingUnits(rows: ProjectUnitRow[]): OnboardingExtractedUnit[] {
  return rows.map((u, idx) => {
    const cash = Number(u.price_cash_keras || 0);
    const kpr = Number(u.price_kpr || 0);
    return {
      unit: String(u.unit_code || `U-${idx + 1}`),
      tipe: String(u.unit_type || u.cluster_name || 'Standard'),
      lt: Number(u.lt_sqm || 0),
      lb: Number(u.lb_sqm || 0),
      keras: cash > 0 ? cash : kpr > 0 ? kpr : null,
      tempo24: null,
      kpr: kpr > 0 ? kpr : cash > 0 ? cash : null,
      status: 'terverifikasi',
    };
  });
}

function toRadiusRing(distanceMeters: number): RadiusDistanceMeters {
  const rings: RadiusDistanceMeters[] = [500, 1000, 2000, 3000, 5000, 10000, 15000, 20000, 25000];
  for (const r of rings) {
    if (distanceMeters <= r) return r;
  }
  return 25000;
}

function mapOsmCategory(cat: RealPoiItem['category']): FacilityCategory {
  if (cat === 'Kesehatan') return 'Kesehatan';
  if (cat === 'Pendidikan') return 'Pendidikan';
  if (cat === 'Transportasi') return 'Transportasi & Akses';
  if (cat === 'Perbelanjaan' || cat === 'Ruang Terbuka') return 'Perbelanjaan & Lifestyle';
  return 'Pusat Bisnis & Pemerintahan';
}

function buildPersonasForSegment(
  projectName: string,
  cityLabel: string,
  segment: string,
  priceMinIdr: number,
  priceMaxIdr: number
): TargetPersona[] {
  const isSubsidi = /subsidi|flpp/i.test(segment);
  const isMewah = /mewah|luxury|premium/i.test(segment);
  const loc = cityLabel || 'area proyek';
  const minJt = Math.max(120, Math.round((priceMinIdr || (isSubsidi ? 166_000_000 : isMewah ? 850_000_000 : 450_000_000)) / 1_000_000));
  const maxJt = Math.max(minJt, Math.round((priceMaxIdr || minJt * 1_250_000) / 1_000_000));

  if (isSubsidi) {
    return [
      {
        id: 'p1',
        code: 'P1_MBR_PEKERJA',
        name: 'Pekerja Tetap / Karyawan Swasta (FLPP)',
        subtitle: `Pembeli rumah pertama yang bekerja di ${loc} & koridor industri sekitar`,
        avatarIcon: 'briefcase',
        demographics: {
          ageRange: '24 - 38 tahun',
          profession: ['Karyawan Pabrik / Manufaktur', 'Staf Administrasi', 'Tenaga Kesehatan & Guru Honorer'],
          monthlyIncome: 'Rp 4 Juta - Rp 8 Juta / bulan',
          householdType: 'Pasangan muda / keluarga kecil (1-2 anak)',
          currentResidence: `Kontrak / kos di sekitar ${loc}`,
        },
        needsAndPains: [
          `Lelah membayar sewa/kontrakan di ${loc} dan ingin segera punya rumah sendiri dengan cicilan flat KPR Subsidi.`,
          'Membutuhkan kejelasan syarat SLIK OJK, batas gaji FLPP, dan uang muka ringan sesuai pricelist resmi.',
        ],
        commonObjections: [
          'Khawatir proses berkas KPR Bank BTN/BRI lama atau ditolak karena BI Checking.',
          'Takut ada biaya tambahan tersembunyi di luar tabel cicilan brosur.',
        ],
        preferredChannels: ['TikTok / Reels Cicilan Ringan', 'WhatsApp Sales Langsung', 'Canvassing Pabrik & Kantor'],
        buyingTriggers: [
          `Cicilan KPR Subsidi terjangkau dengan DP ringan untuk unit ${projectName} (mulai Rp ${minJt} Jt).`,
          'Pendampingan penuh pemberkasan KPR hingga akad kredit.',
        ],
        relevantFactIds: ['FAC_PRICELIST', 'FAC_LOKASI'],
      },
      {
        id: 'p2',
        code: 'P2_ASN_P3K',
        name: 'ASN / PPPK & Pegawai Layanan Publik',
        subtitle: `Pegawai instansi di ${loc} yang mengutamakan legalitas aman & akses kerja cepat`,
        avatarIcon: 'shield',
        demographics: {
          ageRange: '26 - 42 tahun',
          profession: ['ASN / PPPK Daerah', 'Perawat / Bidan RSUD', 'Guru Sekolah Negeri'],
          monthlyIncome: 'Rp 5 Juta - Rp 9 Juta / bulan',
          householdType: 'Keluarga muda dengan 1-2 anak',
          currentResidence: `Rumah orang tua / dinas di ${loc}`,
        },
        needsAndPains: [
          `Mencari hunian dekat fasilitas sekolah, puskesmas, dan pusat layanan ${loc}.`,
          'Menuntut kepastian SHM/PBG lengkap serta jadwal serah terima yang jelas.',
        ],
        commonObjections: [
          'Memastikan lingkungan bebas banjir dan kualitas bangunan layak huni jangka panjang.',
        ],
        preferredChannels: ['WhatsApp AI & Konsultasi SE', 'Rekomendasi Rekan Kantor (Referral)'],
        buyingTriggers: [
          'Ketersediaan unit siap pilih di Site Plan & SPKB transparan tanpa biaya terselubung.',
        ],
        relevantFactIds: ['FAC_LEGALITAS', 'FAC_POI'],
      },
      {
        id: 'p3',
        code: 'P3_WIRAUSAHA_MIKRO',
        name: 'Pengusaha Mikro & Pedagang Lokal',
        subtitle: `Pelaku UMKM di sekitar ${loc} dengan arus kas harian/mingguan`,
        avatarIcon: 'store',
        demographics: {
          ageRange: '28 - 45 tahun',
          profession: ['Pemilik Toko / Warung', 'Pedagang Pasar', 'Jasa Bengkel & Logistik'],
          monthlyIncome: 'Rp 6 Juta - Rp 12 Juta / bulan',
          householdType: 'Keluarga inti produktif',
          currentResidence: `Menyewa ruko / rumah di ${loc}`,
        },
        needsAndPains: [
          'Sulit membuktikan slip gaji formal sehingga butuh opsi Cash Tempo bertahap atau pendampingan KPR wirausaha.',
        ],
        commonObjections: [
          'Khawatir tidak lolos verifikasi penghasilan bank tanpa slip gaji.',
        ],
        preferredChannels: ['Kunjungan Lapangan / Open House', 'WhatsApp Edukasi Skema Bayar'],
        buyingTriggers: [
          `Opsi pembayaran fleksibel (Cash Keras / Bertahap / KPR) pada ${projectName} (Rp ${minJt}-${maxJt} Jt).`,
        ],
        relevantFactIds: ['FAC_SKEMA_BAYAR'],
      },
      {
        id: 'p4',
        code: 'P4_PERANTAU_PULANG',
        name: 'Perantau Asal Daerah (Jabodetabek / Luar Kota)',
        subtitle: `Putra daerah ${loc} yang membeli rumah untuk orang tua atau persiapan pulang`,
        avatarIcon: 'home',
        demographics: {
          ageRange: '27 - 44 tahun',
          profession: ['Karyawan Swasta Luar Kota', 'Teknisi / Driver Logistik', 'Pekerja Migran'],
          monthlyIncome: 'Rp 7 Juta - Rp 15 Juta / bulan',
          householdType: 'Membantu orang tua / persiapan keluarga',
          currentResidence: 'Jabodetabek / luar provinsi',
        },
        needsAndPains: [
          'Butuh laporan progres transparan, foto lokasi nyata, dan komunikasi WhatsApp yang cepat karena tidak bisa sering survei langsung.',
        ],
        commonObjections: [
          'Takut transfer booking fee sebelum melihat bukti resmi rekening perusahaan & site plan.',
        ],
        preferredChannels: ['Video Call Survei Lokasi', 'Brosur PDF & Pricelist Resmi via WhatsApp'],
        buyingTriggers: [
          'Transparansi rekening resmi PT, SPKB bernomor resmi, dan koordinat GPS akurat.',
        ],
        relevantFactIds: ['FAC_REKENING_PT', 'FAC_GPS'],
      },
      {
        id: 'p5',
        code: 'P5_INVESTOR_SEWA',
        name: 'Investor Pemula & Pembeli Cash Keras',
        subtitle: `Pembeli dana siap di ${loc} yang mengincar harga perdana`,
        avatarIcon: 'trending-up',
        demographics: {
          ageRange: '32 - 55 tahun',
          profession: ['Wiraswasta Lokal', 'Pensiunan BUMN', 'Pedagang Besar'],
          monthlyIncome: 'Rp 10 Juta - Rp 25 Juta / bulan',
          householdType: 'Keluarga mapan mencari aset tambahan',
          currentResidence: `Area ${loc} dan sekitarnya`,
        },
        needsAndPains: [
          'Mencari harga Cash Keras paling efisien untuk disewakan atau simpanan aset keluarga.',
        ],
        commonObjections: [
          'Membandingkan harga per m² dengan kavling sekitar.',
        ],
        preferredChannels: ['Pertemuan Langsung Sales Manager', 'Analisis Pricelist & Yield Sewa'],
        buyingTriggers: [
          `Diskon / harga Cash Keras kompetitif untuk unit terbatas ${projectName}.`,
        ],
        relevantFactIds: ['FAC_PRICELIST'],
      },
    ];
  }

  return [
    {
      id: 'p1',
      code: 'P1_YOUNG_FAMILY',
      name: `Keluarga Muda Produktif (${segment})`,
      subtitle: `Pasangan mapan di ${loc} yang membutuhkan rumah siap huni dengan lingkungan tertata`,
      avatarIcon: 'home',
      demographics: {
        ageRange: '28 - 40 tahun',
        profession: ['Manajer / Supervisor Swasta', 'Dokter / Tenaga Medis', 'ASN Golongan III-IV'],
        monthlyIncome: isMewah ? 'Rp 25 Juta - Rp 60 Juta / bulan' : 'Rp 12 Juta - Rp 25 Juta / bulan',
        householdType: 'Keluarga muda dengan 1-2 anak usia sekolah',
        currentResidence: `Rumah sewa atau rumah orang tua di ${loc}`,
      },
      needsAndPains: [
        `Membutuhkan akses cepat ke sekolah unggulan, rumah sakit, dan pusat belanja di ${loc}.`,
        'Mengutamakan keamanan cluster, tata ruang modern, dan spesifikasi material jelas.',
      ],
      commonObjections: [
        'Membandingkan rasio luas bangunan vs harga dengan perumahan sekitar.',
      ],
      preferredChannels: ['Instagram / TikTok Properti', 'Konsultasi WhatsApp & Survei Akhir Pekan'],
      buyingTriggers: [
        `Harga resmi transparan ${projectName} (Rp ${minJt}-${maxJt} Jt) dan fasilitas cluster lengkap.`,
      ],
      relevantFactIds: ['FAC_PRICELIST', 'FAC_POI'],
    },
    {
      id: 'p2',
      code: 'P2_UPGRADER',
      name: 'Keluarga Upgrader Rumah Pertama',
      subtitle: `Pemilik rumah lama di ${loc} yang ingin pindah ke cluster lebih nyaman`,
      avatarIcon: 'arrow-up-right',
      demographics: {
        ageRange: '35 - 50 tahun',
        profession: ['Pengusaha Lokal', 'Pimpinan Cabang Bank / BUMN', 'Profesional Senior'],
        monthlyIncome: isMewah ? 'Rp 35 Juta - Rp 80 Juta / bulan' : 'Rp 15 Juta - Rp 35 Juta / bulan',
        householdType: 'Keluarga berkembang dengan anak remaja',
        currentResidence: `Perumahan lama di ${loc}`,
      },
      needsAndPains: [
        'Membutuhkan carport lebih lega, ruang keluarga luas, dan keamanan lingkungan satu pintu.',
      ],
      commonObjections: [
        'Memastikan kelancaran skema Cash Tempo 6/12/24 bulan atau KPR komersial.',
      ],
      preferredChannels: ['Kunjungan Lokasi & Presentasi Pricelist', 'Referral Kolega'],
      buyingTriggers: [
        'Tersedia unit sudut/kavling pilihan dengan skema bayar bertahap tanpa bunga berlebih.',
      ],
      relevantFactIds: ['FAC_SKEMA_BAYAR'],
    },
    {
      id: 'p3',
      code: 'P3_PROFESIONAL_MEDIS',
      name: 'Dokter, Akademisi & Profesional Korporat',
      subtitle: `Profesional dengan mobilitas tinggi di koridor ${loc}`,
      avatarIcon: 'briefcase',
      demographics: {
        ageRange: '30 - 48 tahun',
        profession: ['Dokter Spesialis / Umum', 'Dosen / Pengajar', 'Konsultan'],
        monthlyIncome: 'Rp 20 Juta - Rp 50 Juta / bulan',
        householdType: 'Keluarga modern',
        currentResidence: `Area ${loc} dan kota penyangga`,
      },
      needsAndPains: [
        'Waktu terbatas sehingga membutuhkan layanan sales yang responsif, rapi, dan dokumen legal terverifikasi.',
      ],
      commonObjections: [
        'Khawatir keterlambatan serah terima bangunan atau pengurusan AJB/SHM.',
      ],
      preferredChannels: ['WhatsApp Eksekutif', 'Dokumen Brosur & SPKB Digital'],
      buyingTriggers: [
        'Legalitas terjamin, proses SPKB cepat, dan lokasi dekat pusat fasilitas.',
      ],
      relevantFactIds: ['FAC_LEGALITAS'],
    },
    {
      id: 'p4',
      code: 'P4_DIASPORA_INVESTOR',
      name: 'Pembeli Luar Kota & Diaspora Daerah',
      subtitle: `Perantau sukses yang membeli aset hunian di kampung halaman ${loc}`,
      avatarIcon: 'globe',
      demographics: {
        ageRange: '32 - 55 tahun',
        profession: ['Eksekutif Jakarta / Surabaya', 'Pengusaha Ekspor-Impor', 'Profesional'],
        monthlyIncome: 'Rp 30 Juta - Rp 100 Juta / bulan',
        householdType: 'Pembeli aset keluarga / pensiun',
        currentResidence: 'Jabodetabek / luar pulau',
      },
      needsAndPains: [
        'Mengharapkan transparansi dokumen online, peta lokasi GPS, dan pembayaran ke rekening resmi perusahaan.',
      ],
      commonObjections: [
        'Risiko transaksi jarak jauh tanpa transparansi status unit.',
      ],
      preferredChannels: ['Website Proyek & Pricelist Online', 'Video Tur Lokasi'],
      buyingTriggers: [
        'Ketersediaan unit real-time dan jaminan rekening resmi perusahaan.',
      ],
      relevantFactIds: ['FAC_REKENING_PT'],
    },
    {
      id: 'p5',
      code: 'P5_INVESTOR_YIELD',
      name: 'Investor Properti Lokal',
      subtitle: `Pemodal yang membidik kenaikan nilai tanah & sewa di ${loc}`,
      avatarIcon: 'trending-up',
      demographics: {
        ageRange: '38 - 60 tahun',
        profession: ['Pemilik Bisnis Ritel', 'Kontraktor', 'Investor Properti'],
        monthlyIncome: 'Rp 35 Juta+ / bulan',
        householdType: 'Investor portofolio properti',
        currentResidence: `Sekitar ${loc}`,
      },
      needsAndPains: [
        'Memantau harga per m², laju serapan unit sekitar, dan potensi capital gain kawasan.',
      ],
      commonObjections: [
        'Menghitung perbandingan harga per m² terhadap kompetitor terdekat.',
      ],
      preferredChannels: ['Diskusi Langsung Direksi / SM', 'Ekspor Data Riset & Pricelist'],
      buyingTriggers: [
        'Harga perdana kompetitif dengan stok terbatas dan lokasi berkembang.',
      ],
      relevantFactIds: ['FAC_PRICELIST'],
    },
  ];
}

export function buildDynamicMarketResearchReport(input: {
  projectId: string;
  projectName: string;
  city: string;
  province: string;
  segment: string;
  totalUnits: number;
  facilities: string;
  clusters: ProjectClusterInput[];
  units: ProjectUnitRow[];
  pois: RealPoiItem[];
  extractedText?: string;
  version?: number;
}): MarketResearchReport {
  const version = Math.max(1, Number(input.version || 1));
  const cityLabel = [input.city, input.province].filter((v) => v && v.trim()).join(', ') || 'Lokasi Proyek';
  const shortCity = input.city.trim() || 'Sekitar Proyek';
  const primaryCluster = input.clusters.find((c) => c.isPrimary) || input.clusters[0];
  const parsedPrimary = parseCoordString(primaryCluster?.koordinat) || { lat: -7.705, lng: 110.605 };

  const unitPrices = input.units
    .map((u) => Number(u.price_cash_keras || u.price_kpr || 0))
    .filter((n) => Number.isFinite(n) && n > 0);
  const isSubsidi = /subsidi|flpp/i.test(input.segment);
  const isMewah = /mewah|luxury|premium/i.test(input.segment);
  const priceMinIdr = unitPrices.length > 0 ? Math.min(...unitPrices) : isSubsidi ? 166_000_000 : isMewah ? 850_000_000 : 450_000_000;
  const priceMaxIdr = unitPrices.length > 0 ? Math.max(...unitPrices) : isSubsidi ? 205_000_000 : isMewah ? 1_250_000_000 : 650_000_000;

  const unitPricePerM2List = input.units
    .map((u) => {
      const p = Number(u.price_cash_keras || u.price_kpr || 0);
      const lb = Number(u.lb_sqm || u.lt_sqm || 0);
      return p > 0 && lb > 0 ? Math.round(p / lb) : 0;
    })
    .filter((n) => n > 0);
  const ourPricePerM2 =
    unitPricePerM2List.length > 0
      ? Math.round(unitPricePerM2List.reduce((a, b) => a + b, 0) / unitPricePerM2List.length)
      : isSubsidi
        ? 4_600_000
        : isMewah
          ? 11_000_000
          : 7_800_000;

  const ourUnitCount = Math.max(1, input.units.length || input.totalUnits || 1);

  const facilities: PublicFacility[] =
    input.pois.length > 0
      ? input.pois.slice(0, 18).map((poi, idx) => {
          const distanceMeters = Math.max(250, Math.round(poi.distanceKm * 1000));
          return {
            id: `poi-${idx + 1}`,
            name: poi.name,
            category: mapOsmCategory(poi.category),
            distanceMeters,
            distanceKmFormatted: `${poi.distanceKm.toFixed(1)} km`,
            driveTimeMinutes: poi.driveMinutes,
            coordinates: parsedPrimary,
            radiusRing: toRadiusRing(distanceMeters),
            citation: `OpenStreetMap · ${shortCity}`,
          };
        })
      : [
          {
            id: 'fac-fallback-1',
            name: `Pusat Layanan & Pemerintahan ${shortCity}`,
            category: 'Pusat Bisnis & Pemerintahan',
            distanceMeters: 2000,
            distanceKmFormatted: '2.0 km',
            driveTimeMinutes: 6,
            coordinates: parsedPrimary,
            radiusRing: 2000,
            citation: `Parameter Lokasi (${parsedPrimary.lat.toFixed(4)}, ${parsedPrimary.lng.toFixed(4)})`,
          },
          {
            id: 'fac-fallback-2',
            name: `Fasilitas Kesehatan & Sekolah Sekitar ${shortCity}`,
            category: 'Kesehatan',
            distanceMeters: 3000,
            distanceKmFormatted: '3.0 km',
            driveTimeMinutes: 8,
            coordinates: parsedPrimary,
            radiusRing: 3000,
            citation: input.facilities || 'Dokumen Proyek',
          },
        ];

  const compBase1 = Math.round(ourPricePerM2 * 1.12);
  const compBase2 = Math.round(ourPricePerM2 * 1.05);
  const compBase3 = Math.round(ourPricePerM2 * 0.96);

  const competitors: CompetitorProperty[] = [
    {
      id: 'comp-1',
      name: `Klaster Sekitar ${shortCity} Utara`,
      developer: 'Pengembang Regional A',
      distanceKm: 2.8,
      radiusRing: 3000,
      priceRange: `Rp ${Math.round((priceMinIdr * 1.08) / 1_000_000)} Jt - Rp ${Math.round((priceMaxIdr * 1.15) / 1_000_000)} Jt`,
      priceStartIdr: Math.round(priceMinIdr * 1.08),
      priceEndIdr: Math.round(priceMaxIdr * 1.15),
      avgPricePerM2Idr: compBase1,
      unitTypes: [isSubsidi ? 'Tipe 30/60' : 'Tipe 45/72'],
      strengths: ['Sudah memiliki penghuni tahap 1', 'Akses jalan kabupaten'],
      weaknesses: ['Harga per m² lebih tinggi', 'Opsi skema tempo terbatas'],
      theParkAdvantage: `${input.projectName} menawarkan harga sesuai pricelist resmi dengan proses dokumen & KPR lebih transparan.`,
      advantageFactId: 'FAC_PRICELIST',
      isDemoVerified: false,
    },
    {
      id: 'comp-2',
      name: `Perumahan Koridor ${shortCity} Tengah`,
      developer: 'Pengembang Regional B',
      distanceKm: 4.5,
      radiusRing: 5000,
      priceRange: `Rp ${Math.round((priceMinIdr * 1.02) / 1_000_000)} Jt - Rp ${Math.round((priceMaxIdr * 1.08) / 1_000_000)} Jt`,
      priceStartIdr: Math.round(priceMinIdr * 1.02),
      priceEndIdr: Math.round(priceMaxIdr * 1.08),
      avgPricePerM2Idr: compBase2,
      unitTypes: [isSubsidi ? 'Tipe 36/60' : 'Tipe 54/90'],
      strengths: ['Dekat pasar kecamatan'],
      weaknesses: ['Stok kavling pilihan terbatas'],
      theParkAdvantage: `Koordinat ${input.projectName} (${parsedPrimary.lat.toFixed(4)}, ${parsedPrimary.lng.toFixed(4)}) strategis & didukung brosur spesifikasi terverifikasi.`,
      advantageFactId: 'FAC_GPS',
      isDemoVerified: false,
    },
  ];

  const compUnits1 = Math.max(12, Math.round(ourUnitCount * 1.6));
  const compUnits2 = Math.max(10, Math.round(ourUnitCount * 1.3));
  const compUnits3 = Math.max(8, Math.round(ourUnitCount * 1.1));
  const totalSupply = ourUnitCount + compUnits1 + compUnits2 + compUnits3;
  const pct = (n: number) => Number(((n / totalSupply) * 100).toFixed(1));

  const slices: MarketShareSlice[] = [
    {
      name: `${input.projectName} (Proyek Kita)`,
      sharePercent: pct(ourUnitCount),
      unitsAvailable: ourUnitCount,
      colorHex: '#d97757',
      isOurProject: true,
    },
    {
      name: competitors[0].name,
      sharePercent: pct(compUnits1),
      unitsAvailable: compUnits1,
      colorHex: '#3f3f46',
    },
    {
      name: competitors[1].name,
      sharePercent: pct(compUnits2),
      unitsAvailable: compUnits2,
      colorHex: '#65a30d',
    },
    {
      name: `Klaster Lainnya di ${shortCity}`,
      sharePercent: pct(compUnits3),
      unitsAvailable: compUnits3,
      colorHex: '#78716c',
    },
  ];

  const priceBenchmarks: PricePerM2Benchmark[] = [
    { propertyName: input.projectName, pricePerM2: ourPricePerM2, isOurProject: true },
    { propertyName: competitors[0].name, pricePerM2: compBase1, isOurProject: false },
    { propertyName: competitors[1].name, pricePerM2: compBase2, isOurProject: false },
    { propertyName: `Rata-rata Pasar ${shortCity}`, pricePerM2: compBase3, isOurProject: false },
  ];

  const docNote = input.extractedText ? ' & dokumen brosur/pricelist terunggah' : '';

  return {
    id: `mr-${input.projectId}-v${version}`,
    projectId: input.projectId,
    projectName: input.projectName,
    version,
    projectCoordinates: parsedPrimary,
    personas: buildPersonasForSegment(input.projectName, cityLabel, input.segment, priceMinIdr, priceMaxIdr),
    facilities,
    competitors,
    marketShare: {
      totalEstimatedMarketSupply: totalSupply,
      absorptionRateSukoharjoPerMonth: Math.max(6, Math.round(totalSupply * 0.14)),
      theParkAbsorptionForecastPerMonth: Math.max(2, Math.round(ourUnitCount * 0.28)),
      slices,
      priceBenchmarks,
      competitiveEdgeSummary: `${input.projectName} (${input.segment || 'Hunian'}) di ${cityLabel} memiliki ${ourUnitCount} unit terdaftar berdasarkan koordinat GPS (${parsedPrimary.lat.toFixed(4)}, ${parsedPrimary.lng.toFixed(4)})${docNote}, dengan posisi harga kompetitif Rp ${(ourPricePerM2 / 1_000_000).toFixed(1)} Jt/m².`,
    },
    generatedAt: new Date().toISOString(),
    tokensUsed: 0,
  };
}

export function buildClaimLedgerFromPoints(
  points: Array<LoveLetterPoint & { sourceTag?: string }>
): Record<number, { pointNumber: number; status: 'AKTUAL'; grade: 'GRADE_A' | 'GRADE_B'; verifiedBy: string; evidenceRef: string }> {
  const claims: Record<
    number,
    { pointNumber: number; status: 'AKTUAL'; grade: 'GRADE_A' | 'GRADE_B'; verifiedBy: string; evidenceRef: string }
  > = {};
  for (const pt of points) {
    const tag = String(pt.sourceTag || '').toUpperCase();
    const isGradeA = tag === 'POI_OSM' || tag === 'UNIT_OCR' || tag === 'CLUSTER' || tag === 'OCR_PRICELIST';
    let evidenceRef = 'Brosur & Data Proyek Resmi';
    if (tag === 'POI_OSM') evidenceRef = 'OpenStreetMap & Koordinat GPS Proyek';
    else if (tag === 'UNIT_OCR' || tag === 'OCR_PRICELIST') evidenceRef = 'Pricelist Resmi Unit';
    else if (tag === 'CLUSTER') evidenceRef = 'Titik Koordinat GPS Multi-Cluster';
    else if (tag === 'OCR_BROSUR') evidenceRef = 'Dokumen Brosur Proyek';

    claims[pt.number] = {
      pointNumber: pt.number,
      status: 'AKTUAL',
      grade: isGradeA ? 'GRADE_A' : 'GRADE_B',
      verifiedBy: 'Sistem Grounded (Dokumen & GPS)',
      evidenceRef,
    };
  }
  return claims;
}

export async function lookupPoisForClusters(clusters: ProjectClusterInput[]): Promise<RealPoiItem[]> {
  const primary = clusters.find((c) => c.isPrimary) || clusters[0];
  const parsed = parseCoordString(primary?.koordinat);
  if (!parsed) return [];
  return fetchNearbyPoisFromOsm(parsed.lat, parsed.lng, 10000).catch(() => []);
}

export function buildDynamicContentCalendar(input: {
  projectId: string;
  projectName: string;
  city: string;
  segment: string;
  units: ProjectUnitRow[];
  pois: RealPoiItem[];
  version?: number;
  startDay?: number;
  endDay?: number;
}): ContentCalendarPlan {
  const version = Math.max(1, Number(input.version || 1));
  const loc = input.city.trim() || 'Area Proyek';
  const seg = input.segment.trim() || 'Hunian';
  const projectTag = `#${input.projectName.replace(/[^a-zA-Z0-9]/g, '') || 'Properti'}`;
  const locTag = `#${loc.split(',')[0].replace(/[^a-zA-Z0-9]/g, '') || 'Hunian'}`;
  const unitTypes = Array.from(
    new Set(input.units.map((u) => String(u.unit_type || u.cluster_name || '').trim()).filter(Boolean))
  ).slice(0, 3);
  const sampleType = unitTypes[0] || (seg === 'Subsidi' ? 'Tipe Subsidi' : 'Tipe Pilihan');
  const unitPrices = input.units
    .map((u) => Number(u.price_cash_keras || u.price_kpr || 0))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minJt = unitPrices.length > 0 ? Math.round(Math.min(...unitPrices) / 1_000_000) : /subsidi/i.test(seg) ? 166 : 450;
  const nearPoi = input.pois[0]?.name || `pusat layanan ${loc}`;
  const nearPoi2 = input.pois[1]?.name || `fasilitas pendidikan ${loc}`;

  const tofuTemplates: Array<{
    title: string;
    brief: string;
    caption: string;
    format: ContentFormat;
    platform: ContentPlatform;
    cta: string;
  }> = [
    {
      title: `Tips Cek Legalitas & SHM Sebelum Booking Rumah di ${loc}`,
      brief: `Edukasi pembeli pemula mengenai pentingnya kejelasan sertifikat, PBG, dan rekening resmi PT sebelum transfer tanda jadi.`,
      caption: `Jangan asal booking sebelum cek legalitasnya! Di ${input.projectName} (${loc}), seluruh transaksi memakai rekening resmi developer dan SPKB bernomor resmi.`,
      format: 'Carousel Edukasi',
      platform: 'Instagram',
      cta: 'Simpan checklist ini sebelum Anda survei lokasi akhir pekan ini.',
    },
    {
      title: `Kenapa Lokasi Dekat ${nearPoi} Jadi Incaran Keluarga di ${loc}?`,
      brief: `Video POV rute akses dari ${input.projectName} menuju ${nearPoi} dengan estimasi waktu tempuh nyata.`,
      caption: `Mobilitas harian jauh lebih hemat waktu bila rumah dekat ${nearPoi}. Dari ${input.projectName}, akses ke fasilitas utama di ${loc} sangat terjangkau.`,
      format: 'Reels / Video Pendek',
      platform: 'TikTok',
      cta: 'Komen "LOKASI" untuk kirim pin koordinat Google Maps resmi.',
    },
    {
      title: `Cara Menghitung Kemampuan Cicilan KPR untuk Segmen ${seg}`,
      brief: `Panduan sederhana rasio cicilan maksimal 30% dari penghasilan bulanan beserta simulasi DP ringan.`,
      caption: `Ingin punya rumah ${seg} di ${loc} mulai Rp ${minJt} Jt? Pelajari rumus aman cicilan KPR agar lolos verifikasi bank tanpa beban berlebih.`,
      format: 'Thread / Teks Analisis',
      platform: 'X',
      cta: 'Kirim DM "SIMULASI" untuk rincian angsuran resmi dari pricelist.',
    },
  ];

  const mofuTemplates: Array<{
    title: string;
    brief: string;
    caption: string;
    format: ContentFormat;
    platform: ContentPlatform;
    cta: string;
  }> = [
    {
      title: `Tour Unit ${sampleType} ${input.projectName} — Tata Ruang & Pencahayaan`,
      brief: `Video walkthrough memperlihatkan tata ruang, ventilasi, kamar tidur, dan area carport sesuai brosur resmi.`,
      caption: `Lihat langsung kelegaan ${sampleType} di ${input.projectName} (${loc}). Tata ruang fungsional, nyaman untuk keluarga muda, dan lingkungan tertata.`,
      format: 'Video Walkthrough / Room Tour',
      platform: 'Instagram',
      cta: 'Jadwalkan kunjungan lokasi bersama tim sales kami minggu ini.',
    },
    {
      title: `Perbandingan Skema Bayar: Cash Keras, Cash Tempo, & KPR Bank`,
      brief: `Infografis perbandingan keuntungan masing-masing cara bayar di pricelist resmi ${input.projectName}.`,
      caption: `Pilih cara bayar paling nyaman untuk keluarga Anda di ${input.projectName}. Mulai dari Cash Keras hemat, Cash Tempo bertahap, hingga KPR Bank.`,
      format: 'Carousel Edukasi',
      platform: 'Facebook',
      cta: 'Klik link WhatsApp untuk konsultasi skema pembayaran sesuai budget Anda.',
    },
    {
      title: `Akses Lengkap Sekitar ${input.projectName}: ${nearPoi} & ${nearPoi2}`,
      brief: `Peta visual fasilitas kesehatan, sekolah, dan pusat belanja di sekitar koordinat GPS proyek.`,
      caption: `Tinggal di ${input.projectName} berarti dekat dengan ${nearPoi} serta ${nearPoi2} di kawasan ${loc}. Semua kebutuhan keluarga mudah dijangkau.`,
      format: 'Single Image + Visual Quote',
      platform: 'Instagram',
      cta: 'Tanya jarak dari tempat kerja Anda via WhatsApp kami.',
    },
  ];

  const bofuTemplates: Array<{
    title: string;
    brief: string;
    caption: string;
    format: ContentFormat;
    platform: ContentPlatform;
    cta: string;
  }> = [
    {
      title: `Update Stok Unit ${input.projectName} (${input.units.length || 'Terbatas'} Unit) — Harga Mulai Rp ${minJt} Jt`,
      brief: `Tampilkan ketersediaan kavling terkini dari Site Plan dan ajakan kunci unit sebelum harga naik.`,
      caption: `Kesempatan memiliki hunian ${seg} di ${input.projectName} (${loc}) mulai Rp ${minJt} Jt sesuai pricelist resmi. Amankan blok pilihan Anda sebelum terisi.`,
      format: 'Story Interaktif Q&A',
      platform: 'Instagram',
      cta: 'Klik WhatsApp sekarang untuk kunci unit & dapatkan SPKB resmi.',
    },
    {
      title: `Testimoni & Progres Pemberkasan KPR Pembeli ${input.projectName}`,
      brief: `Cerita pendampingan tim sales & admin mulai dari survei lokasi hingga verifikasi dokumen KPR.`,
      caption: `Beli rumah pertama di ${loc} tidak perlu bingung. Tim ${input.projectName} mendampingi penuh mulai dari pilih kavling hingga akad kredit.`,
      format: 'Reels / Video Pendek',
      platform: 'TikTok',
      cta: 'Konsultasikan kesiapan berkas KPR Anda gratis hari ini.',
    },
  ];

  const slots: ContentSlot[] = [];
  const projectSeed = Array.from(input.projectId).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const cleanPhotoBrief = (raw: string) =>
    raw
      .replace(/^Video\s+(?:POV|walkthrough|pendek)\s+/i, 'Visual editorial ')
      .replace(/^Reels\s+dinamis\s+/i, 'Visual editorial ');

  const startDay = Math.max(1, Math.min(31, Number(input.startDay || 1)));
  const endDay = Math.max(startDay, Math.min(31, Number(input.endDay || 30)));
  for (let day = startDay; day <= endDay; day++) {
    const weekIdx = Math.floor((day - startDay) / 7);
    const weekStart = startDay + weekIdx * 7;
    const weekLen = Math.min(7, endDay - weekStart + 1);
    const videoDayInWeek = weekStart + ((projectSeed + weekIdx * 3) % weekLen);
    const videoOrderInWeek: 1 | 2 | 3 = ((projectSeed + weekIdx) % 2 === 0 ? 2 : 3) as 1 | 2 | 3;

    const t = tofuTemplates[(day - 1) % tofuTemplates.length];
    const m = mofuTemplates[(day - 1) % mofuTemplates.length];
    const b = bofuTemplates[(day - 1) % bofuTemplates.length];
    const rows: Array<{
      order: 1 | 2 | 3;
      time: string;
      stage: 'TOFU' | 'MOFU' | 'BOFU';
      tpl: typeof t;
      llPoint: number;
    }> = [
      { order: 1, time: '09:00 WIB', stage: 'TOFU', tpl: t, llPoint: 1 + ((day - 1) % 25) },
      { order: 2, time: '14:00 WIB', stage: 'MOFU', tpl: m, llPoint: 26 + ((day - 1) % 30) },
      { order: 3, time: '19:30 WIB', stage: 'BOFU', tpl: b, llPoint: 60 + ((day - 1) % 35) },
    ];
    for (const r of rows) {
      const isWeeklyVideo = day === videoDayInWeek && r.order === videoOrderInWeek;
      const isTplVideo = r.tpl.format === 'Reels / Video Pendek' || r.tpl.format === 'Video Walkthrough / Room Tour';
      const resolvedFormat: ContentFormat = isWeeklyVideo
        ? (r.stage === 'MOFU' ? 'Video Walkthrough / Room Tour' : 'Reels / Video Pendek')
        : isTplVideo
          ? (r.stage === 'BOFU' ? 'Single Image + Visual Quote' : 'Carousel Edukasi')
          : r.tpl.format;
      const resolvedPlatform: ContentPlatform =
        !isWeeklyVideo && r.tpl.platform === 'TikTok' ? 'Instagram' : r.tpl.platform;
      const resolvedBrief = isWeeklyVideo
        ? `[Video Mingguan 1x/minggu] ${r.tpl.brief}`
        : cleanPhotoBrief(r.tpl.brief);

      slots.push({
        id: `slot-${input.projectId}-d${day}-${r.order}`,
        dayNumber: day,
        slotOrder: r.order,
        scheduledTime: r.time,
        funnelStage: r.stage,
        track: day % 2 === 0 ? 'SALES_IN_HOUSE' : 'OFFICIAL',
        platform: resolvedPlatform,
        format: resolvedFormat,
        title: `Hari ${day}: ${r.tpl.title}`,
        brief: resolvedBrief,
        caption: r.tpl.caption,
        hashtags: [projectTag, locTag, `#Rumah${seg.replace(/\s+/g, '')}`, '#DeveloperSalesOS'],
        cta: r.tpl.cta,
        sourceFactId: `FAC_${r.stage}_${day}`,
        sourceLoveLetterPoint: r.llPoint,
        status: 'DRAFT',
      });
    }
  }

  return {
    id: `calendar-${input.projectId}-v${version}`,
    projectId: input.projectId,
    projectName: input.projectName,
    version,
    monthPeriod: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
    activePlatforms: ['Instagram', 'TikTok', 'Facebook', 'X', 'YouTube Shorts'],
    hasSalesTrack: true,
    slots,
    totalSlots: slots.length,
    postedSlotsCount: 0,
    generatedAt: new Date().toISOString(),
  };
}

export function buildDynamicDailyRoutes(input: {
  projectId: string;
  projectName: string;
  city: string;
  clusters: ProjectClusterInput[];
  pois: RealPoiItem[];
}): Record<string, DailyRoutePlan> {
  const loc = input.city.trim() || 'Area Proyek';
  const primaryCluster = input.clusters.find((c) => c.isPrimary) || input.clusters[0];
  const parsedPrimary = parseCoordString(primaryCluster?.koordinat) || { lat: -7.705, lng: 110.605 };
  const startPoint = {
    name: `${primaryCluster?.namaCluster || 'Lokasi Proyek'} — ${input.projectName}`,
    lat: parsedPrimary.lat,
    lng: parsedPrimary.lng,
  };

  const toWaypointCategory = (cat: RealPoiItem['category']): DailyRouteWaypoint['category'] => {
    if (cat === 'Kesehatan' || cat === 'Pendidikan') return 'Perkantoran & RS';
    if (cat === 'Perbelanjaan') return 'Pasar & Sentra Niaga';
    if (cat === 'Transportasi') return 'Perbankan & Finansial';
    return 'Perumahan Sekitar';
  };

  const poiWaypoints: DailyRouteWaypoint[] =
    input.pois.length > 0
      ? input.pois.slice(0, 12).map((poi, idx) => ({
          order: idx + 1,
          name: poi.name,
          category: toWaypointCategory(poi.category),
          coordinates: {
            lat: Number((parsedPrimary.lat + ((idx % 4) - 1.5) * 0.008).toFixed(6)),
            lng: Number((parsedPrimary.lng + (Math.floor(idx / 4) - 1) * 0.008).toFixed(6)),
          },
          estimatedDriveMinutes: poi.driveMinutes,
          canvassingDurationMinutes: 75,
          canvassingObjective: `Penyebaran brosur ${input.projectName} & edukasi prospek di sekitar ${poi.name} (${poi.distanceKm.toFixed(1)} km).`,
          flyersTarget: 15,
          leadTarget: 2,
        }))
      : [
          {
            order: 1,
            name: `Pusat Perkantoran & Layanan Publik ${loc}`,
            category: 'Perkantoran & RS',
            coordinates: { lat: Number((parsedPrimary.lat + 0.006).toFixed(6)), lng: Number((parsedPrimary.lng + 0.006).toFixed(6)) },
            estimatedDriveMinutes: 7,
            canvassingDurationMinutes: 90,
            canvassingObjective: `Kanvasing karyawan & pengunjung di sekitar pusat layanan ${loc}.`,
            flyersTarget: 15,
            leadTarget: 2,
          },
          {
            order: 2,
            name: `Sentra Pasar & Ruko Komersial ${loc}`,
            category: 'Pasar & Sentra Niaga',
            coordinates: { lat: Number((parsedPrimary.lat - 0.005).toFixed(6)), lng: Number((parsedPrimary.lng + 0.007).toFixed(6)) },
            estimatedDriveMinutes: 9,
            canvassingDurationMinutes: 90,
            canvassingObjective: `Kunjungan pemilik usaha & pedagang di koridor niaga ${loc}.`,
            flyersTarget: 15,
            leadTarget: 3,
          },
          {
            order: 3,
            name: `Kantor Cabang Bank & Lembaga Pembiayaan ${loc}`,
            category: 'Perbankan & Finansial',
            coordinates: { lat: Number((parsedPrimary.lat + 0.004).toFixed(6)), lng: Number((parsedPrimary.lng - 0.006).toFixed(6)) },
            estimatedDriveMinutes: 10,
            canvassingDurationMinutes: 60,
            canvassingObjective: `Koordinasi marketing officer KPR & edukasi nasabah sekitar ${loc}.`,
            flyersTarget: 10,
            leadTarget: 2,
          },
        ];

  const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const plans: Record<string, DailyRoutePlan> = {};
  for (let dIdx = 0; dIdx < days.length; dIdx++) {
    const dayName = days[dIdx];
    const slice: DailyRouteWaypoint[] = [];
    for (let k = 0; k < Math.min(4, poiWaypoints.length); k++) {
      const wp = poiWaypoints[(dIdx * 2 + k) % poiWaypoints.length];
      slice.push({ ...wp, order: k + 1 });
    }
    const totalLead = slice.reduce((s, w) => s + w.leadTarget, 0);
    plans[dayName] = {
      id: `route-${input.projectId}-${dayName.toLowerCase()}`,
      projectId: input.projectId,
      projectName: input.projectName,
      dayName,
      routeName: `Rute Kanvasing ${dayName} — Koridor ${loc}`,
      startPoint,
      waypoints: slice,
      totalDistanceKm: Number((slice.length * 3.2).toFixed(1)),
      estimatedHours: 6,
      totalLeadTarget: totalLead,
      hourlySchedule: [
        {
          timeRange: '08:00 - 08:30 WIB',
          activity: 'Morning Briefing & Cek Stok Unit',
          location: `Kantor Pemasaran ${input.projectName}`,
          notes: `Siapkan brosur & pricelist resmi ${input.projectName} sebelum berangkat.`,
        },
        ...slice.map((wp, i) => ({
          timeRange: `${9 + i * 2}:00 - ${11 + i * 2}:00 WIB`,
          activity: `Kanvasing Titik ${wp.order}: ${wp.name}`,
          location: `${wp.name} (${loc})`,
          notes: wp.canvassingObjective,
        })),
        {
          timeRange: '16:30 - 17:30 WIB',
          activity: 'Input Laporan Harian & Follow-Up WhatsApp',
          location: `Basecamp ${input.projectName}`,
          notes: 'Catat seluruh kontak prospek ke Pipeline CRM sebelum jam 18:00 WIB.',
        },
      ],
    };
  }
  return plans;
}

export function buildDynamicPlaybookByRole(input: {
  projectId: string;
  projectName: string;
  city: string;
  segment: string;
  units: ProjectUnitRow[];
  totalUnits: number;
}): Record<PlaybookRole, PlaybookPlan> {
  const loc = input.city.trim() || 'Area Proyek';
  const seg = input.segment.trim() || 'Hunian';
  const isSubsidi = /subsidi|flpp/i.test(seg);
  const unitPrices = input.units
    .map((u) => Number(u.price_cash_keras || u.price_kpr || 0))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minJt = unitPrices.length > 0 ? Math.round(Math.min(...unitPrices) / 1_000_000) : isSubsidi ? 166 : 450;
  const maxJt = unitPrices.length > 0 ? Math.round(Math.max(...unitPrices) / 1_000_000) : isSubsidi ? 205 : 650;

  const bantCriteria: BantDimension[] = [
    {
      dimension: 'Budget',
      weightPercent: 30,
      minScoreToPass: 7,
      indicatorPassing: isSubsidi
        ? `Penghasilan memenuhi syarat KPR Subsidi / FLPP atau siap DP & cicilan unit ${input.projectName} (Rp ${minJt}-${maxJt} Jt).`
        : `Penghasilan keluarga atau kesiapan dana DP/Cash sesuai pricelist ${input.projectName} (Rp ${minJt}-${maxJt} Jt).`,
      qualificationQuestions: [
        'Apakah Anda berencana membeli dengan skema KPR Bank, Cash Tempo, atau Cash Keras?',
        'Berapa estimasi cicilan bulanan atau DP yang paling nyaman bagi keluarga Anda?',
      ],
    },
    {
      dimension: 'Authority',
      weightPercent: 25,
      minScoreToPass: 7,
      indicatorPassing: 'Calon pembeli adalah pengambil keputusan utama bersama pasangan/keluarga.',
      qualificationQuestions: [
        `Siapa yang akan mendampingi Anda saat survei lokasi ${input.projectName} di ${loc}?`,
        'Atas nama siapa sertifikat dan pengajuan KPR/SPKB akan diproses?',
      ],
    },
    {
      dimension: 'Need',
      weightPercent: 25,
      minScoreToPass: 7,
      indicatorPassing: `Membutuhkan hunian ${seg} di kawasan ${loc} dengan akses dekat pusat aktivitas harian.`,
      qualificationQuestions: [
        'Apakah rumah ini untuk hunian pribadi keluarga atau investasi?',
        `Apakah lokasi di ${loc} sudah sesuai dengan jarak kerja & sekolah keluarga Anda?`,
      ],
    },
    {
      dimension: 'Timeline',
      weightPercent: 20,
      minScoreToPass: 7,
      indicatorPassing: 'Target survei dan booking dalam 14-30 hari ke depan.',
      qualificationQuestions: [
        'Kapan target Anda mulai menempati rumah atau mengunci kavling pilihan?',
      ],
    },
  ];

  const monthlyTarget = Math.max(1, Math.min(10, Math.ceil((input.units.length || input.totalUnits || 4) / 3)));
  const roles: PlaybookRole[] = ['SE', 'TL', 'SM', 'DIGITAL_MARKETING', 'ADMIN'];
  const out = {} as Record<PlaybookRole, PlaybookPlan>;

  for (const role of roles) {
    const sopSteps: SopStep[] =
      role === 'SE'
        ? [
            {
              timeOrFrequency: '08:00 - 09:00 WIB',
              channel: 'WhatsApp / DM',
              activityName: 'Morning Briefing & Respon Lead Masuk (Kantor / Marketing Gallery)',
              instruction: `Mulai hari di kantor pemasaran / pos jaga ${input.projectName}. Balas seluruh lead baru dalam SLA <= 5 menit, siapkan brosur cetak, pricelist resmi, dan cek titik penempatan dari Sales Manager.`,
              targetOutput: '100% lead baru terespons & perlengkapan kanvasing siap.',
              slaMinutes: 5,
            },
            {
              timeOrFrequency: '09:00 - 12:00 WIB',
              channel: 'Canvassing',
              activityName: `Kanvasing Lapangan Pagi & Sebar Brosur (${loc})`,
              instruction: `Bergerak sesuai penempatan SM di sekitar ${loc}: datangi komplek perkantoran/instansi, RS/puskesmas, sekolah/kampus, pasar/pusat belanja, serta area perumahan pembanding. Bagikan brosur resmi ${input.projectName}, ambil foto check-in GPS, dan kumpulkan kontak prospek.`,
              targetOutput: '15+ brosur terdistribusi, foto GPS tercatat, & 3+ kontak prospek baru.',
            },
            {
              timeOrFrequency: '12:00 - 13:30 WIB',
              channel: 'Supervisi',
              activityName: 'Input Kontak Siang & Kualifikasi Awal (Pos Jaga / Gallery)',
              instruction: `Kembali ke pos penempatan / marketing gallery untuk rekap kontak hasil kanvasing pagi ke Pipeline CRM, lengkapi domisili, kebutuhan unit, dan estimasi skema bayar.`,
              targetOutput: 'Seluruh prospek pagi tercatat rapi di Pipeline CRM.',
            },
            {
              timeOrFrequency: '13:30 - 15:30 WIB',
              channel: 'Telepon / Calling',
              activityName: `Follow-Up Telepon & Dampingi Survei Lokasi (${input.projectName})`,
              instruction: `Telepon prospek hangat untuk konfirmasi janji survei. Jika ada tamu survei, sambut dan dampingi langsung melihat kavling/show unit di ${input.projectName} (${loc}) sambil jelaskan simulasi KPR/Cash.`,
              targetOutput: 'Minimal 2 janji survei terkonfirmasi atau 1 pendampingan survei lokasi.',
            },
            {
              timeOrFrequency: '15:30 - 17:00 WIB',
              channel: 'Posting Medsos',
              activityName: `Eksekusi Konten Medsos & Kanvasing Sore (${loc})`,
              instruction: `Unggah konten POV/edukasi sesuai Kalender Konten di akun medsos sales, lalu lanjutkan kanvasing sore di titik keramaian sekitar ${loc} (area kuliner, perumahan, atau pusat aktivitas warga).`,
              targetOutput: '1 postingan medsos live + tambahan kontak prospek sore.',
            },
            {
              timeOrFrequency: '17:00 - 17:30 WIB',
              channel: 'Supervisi',
              activityName: 'Laporan Harian 13 Item & Sinkronisasi Tim',
              instruction: `Evaluasi skor BANT >= 7 untuk prospek potensial, unggah bukti absen GPS, log telepon, dan tutup laporan harian SE di Developer Sales OS sebelum pulang.`,
              targetOutput: 'Laporan harian 13 item terisi 100%.',
            },
          ]
        : role === 'TL'
        ? [
            {
              timeOrFrequency: '08:00 - 09:00 WIB',
              channel: 'Supervisi',
              activityName: `Audit Radar SLA 5 Menit & Briefing Tim SE (${input.projectName})`,
              instruction: `Cek kecepatan respon seluruh SE di ${input.projectName}. Lead yang lewat 5 menit segera dialihkan ke SE piket agar tidak ada prospek dingin.`,
              targetOutput: '0 lead terlewat > 5 menit.',
            },
            {
              timeOrFrequency: '10:00 - 14:00 WIB',
              channel: 'Canvassing',
              activityName: `Inspeksi Lapangan & Pendampingan Kanvasing (${loc})`,
              instruction: `Pantau posisi check-in GPS SE di titik penempatan sekitar ${loc} dan bantu coaching langsung jika ada prospek yang butuh pendampingan.`,
              targetOutput: 'Seluruh SE aktif di titik penempatan yang ditetapkan.',
            },
            {
              timeOrFrequency: '14:00 - 16:30 WIB',
              channel: 'Telepon / Calling',
              activityName: 'Pendampingan Negosiasi & Review BANT >= 7',
              instruction: `Evaluasi kualitas prospek yang akan masuk tahap booking dan bantu negosiasi awal sebelum diteruskan ke SM.`,
              targetOutput: 'Pipeline hot prospect tervalidasi BANT >= 7.',
            },
            {
              timeOrFrequency: '17:00 - 17:30 WIB',
              channel: 'Supervisi',
              activityName: 'Rekap Laporan Harian Tim & Eskalasi Kendala',
              instruction: `Periksa kelengkapan 13 item laporan harian tiap SE dan laporkan kendala lapangan ke Sales Manager.`,
              targetOutput: '100% laporan harian tim terverifikasi.',
            },
          ]
        : role === 'SM'
        ? [
            {
              timeOrFrequency: '08:30 - 09:30 WIB',
              channel: 'Supervisi',
              activityName: `Atur Penempatan Lokasi SE & Review Pipeline (${input.projectName})`,
              instruction: `Tetapkan area penempatan dan titik tujuan kanvasing harian SE di ${loc}, lalu pantau status stok unit serta lead masuk.`,
              targetOutput: 'Penempatan SE tersinkron dan target harian jelas.',
            },
            {
              timeOrFrequency: '10:00 - 15:00 WIB',
              channel: 'Supervisi',
              activityName: `Pendampingan Closing, Diskon, & Approval KPR (${input.projectName})`,
              instruction: `Standby di Marketing Gallery / lokasi proyek untuk mendampingi negosiasi closing, persetujuan diskon, dan skema pembayaran khusus.`,
              targetOutput: 'Keputusan negosiasi & approval berjalan cepat.',
            },
            {
              timeOrFrequency: '15:00 - 17:00 WIB',
              channel: 'Supervisi',
              activityName: 'Audit Riset Pasar, Kalender Konten, & Performa Tim',
              instruction: `Evaluasi hasil kunjungan lokasi, konversi iklan digital, dan kesesuaian materi promosi ${input.projectName}.`,
              targetOutput: 'Strategi mingguan dan penempatan SE teroptimasi.',
            },
          ]
        : role === 'DIGITAL_MARKETING'
        ? [
            {
              timeOrFrequency: '08:00 - 09:30 WIB',
              channel: 'Iklan Berbayar',
              activityName: `Audit Budget & CPL Iklan (${input.projectName})`,
              instruction: `Cek performa Meta/TikTok Ads radius 25km sekitar ${loc} dan hentikan ad-set dengan CPL di atas batas wajar.`,
              targetOutput: 'CPL iklan terjaga efisien.',
            },
            {
              timeOrFrequency: '10:00 - 14:00 WIB',
              channel: 'Posting Medsos',
              activityName: 'Produksi & Publikasi Konten Kalender Official',
              instruction: `Publikasikan konten TOFU/MOFU/BOFU akun official ${input.projectName} sesuai jadwal Kalender Konten dan Bank Konten.`,
              targetOutput: 'Slot konten official tayang tepat waktu.',
            },
            {
              timeOrFrequency: '14:30 - 17:00 WIB',
              channel: 'Supervisi',
              activityName: 'Sinkronisasi Kualitas Lead Inbound dengan SE/TL',
              instruction: `Review feedback kecocokan prospek BANT dari tim SE untuk menyempurnakan targeting iklan hari berikutnya.`,
              targetOutput: 'Kualitas lead inbound meningkat.',
            },
          ]
        : [
            {
              timeOrFrequency: '08:30 - 10:30 WIB',
              channel: 'Supervisi',
              activityName: `Verifikasi Mutasi Booking Fee & Kwitansi (${input.projectName})`,
              instruction: `Cek mutasi rekening resmi developer untuk setiap tanda jadi yang masuk dan terbitkan kwitansi resmi serta kunci status unit.`,
              targetOutput: 'Kwitansi terbit & status kavling sinkron.',
            },
            {
              timeOrFrequency: '11:00 - 15:00 WIB',
              channel: 'WhatsApp / DM',
              activityName: 'Checklist Berkas Pembeli & Pengajuan KPR Bank Mitra',
              instruction: `Lengkapi dokumen KTP, NPWP, slip gaji, dan SLIK di Dokumen Vault Pembeli lalu ajukan ke bank tujuan.`,
              targetOutput: 'Berkas pengajuan KPR lengkap & terpantau.',
            },
            {
              timeOrFrequency: '15:00 - 17:00 WIB',
              channel: 'Supervisi',
              activityName: 'Koordinasi Notaris, SHM/PBG, & Jadwal Akad',
              instruction: `Pastikan legalitas kavling di ${input.projectName} siap akad dan perbarui progres tahap berkas di sistem.`,
              targetOutput: 'Jadwal akad & dokumen legalitas aman.',
            },
          ];

    const kpiMetrics: KpiItem[] = [
      {
        metric: `Closing / Booking Unit ${input.projectName}`,
        targetPeriod: 'Bulanan',
        targetValue: `${monthlyTarget} Unit`,
        scoringWeightPercent: 50,
        minimumAcceptableValue: `${Math.max(1, Math.floor(monthlyTarget * 0.7))} Unit`,
      },
      {
        metric: 'SLA Respon Lead Pertama',
        targetPeriod: 'Harian',
        targetValue: '<= 5 Menit',
        scoringWeightPercent: 25,
        minimumAcceptableValue: '<= 15 Menit',
      },
      {
        metric: 'Kelengkapan Input Pipeline & Dokumen',
        targetPeriod: 'Mingguan',
        targetValue: '100%',
        scoringWeightPercent: 25,
        minimumAcceptableValue: '90%',
      },
    ];

    out[role] = {
      id: `pb-${input.projectId}-${role.toLowerCase()}`,
      projectId: input.projectId,
      projectName: input.projectName,
      role,
      version: 1,
      title: `Playbook ${role} — ${input.projectName} (${loc})`,
      aiMode: 'semi_ai',
      monthlyUnitTarget: monthlyTarget,
      reverseFunnelTargets: {
        leads: monthlyTarget * 40,
        hotProspects: monthlyTarget * 8,
        surveyVisits: monthlyTarget * 4,
        bookings: monthlyTarget,
      },
      bantCriteria,
      sopSteps,
      dailySop: sopSteps,
      kpiMetrics,
    } as PlaybookPlan & { dailySop: SopStep[] };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Grounded-AI Enrichment (Fakta Riil Pricelist/Brosur/Unit/POI -> Dipoles AI)
// ---------------------------------------------------------------------------

export interface ProjectFactsBrief {
  projectName: string;
  city: string;
  province: string;
  segment: string;
  facilities: string;
  unitSummary: string;
  pricelistExcerpt: string;
  poiSummary: string;
}

export function buildProjectFactsBrief(input: {
  projectName: string;
  city: string;
  province: string;
  segment: string;
  facilities: string;
  units: ProjectUnitRow[];
  pois: RealPoiItem[];
  extractedText?: string;
}): ProjectFactsBrief {
  const fmtRp = (n: number) => `Rp ${Math.round(n / 1_000_000).toLocaleString('id-ID')} Jt`;
  const unitLines = input.units.slice(0, 15).map((u) => {
    const cash = Number(u.price_cash_keras || 0);
    const kpr = Number(u.price_kpr || 0);
    const pStr = cash > 0 && kpr > 0 && cash !== kpr
      ? `Cash ${fmtRp(cash)} / KPR ${fmtRp(kpr)}`
      : cash > 0
        ? fmtRp(cash)
        : kpr > 0
          ? `KPR ${fmtRp(kpr)}`
          : 'sesuai pricelist';
    const dim = u.lb_sqm || u.lt_sqm ? ` (LB ${u.lb_sqm || '-'}m² / LT ${u.lt_sqm || '-'}m²)` : '';
    return `- ${u.unit_code || 'Unit'} · ${u.unit_type || u.cluster_name || 'Standard'}${dim}: ${pStr} [${u.status || 'tersedia'}]`;
  });
  const poiLines = input.pois
    .slice(0, 12)
    .map((p) => `- ${p.name} (${p.category}, ${p.distanceKm.toFixed(1)} km / ±${p.driveMinutes} menit)`);

  return {
    projectName: input.projectName,
    city: input.city,
    province: input.province,
    segment: input.segment,
    facilities: input.facilities,
    unitSummary: unitLines.length > 0 ? unitLines.join('\n') : '(Belum ada daftar unit di DB, rujuk teks pricelist terunggah)',
    pricelistExcerpt: String(input.extractedText || '').trim().slice(0, 3500) || '(Teks dokumen tidak tersedia)',
    poiSummary: poiLines.length > 0 ? poiLines.join('\n') : '(POI sekitar belum tersedia)',
  };
}

function formatFactsBlock(facts: ProjectFactsBrief): string {
  return [
    `PROYEK: ${facts.projectName} | KOTA: ${facts.city}${facts.province ? `, ${facts.province}` : ''} | SEGMEN: ${facts.segment}`,
    `FASILITAS: ${facts.facilities}`,
    `UNIT & HARGA RESMI (DB/PRICELIST):\n${facts.unitSummary}`,
    `FASILITAS PUBLIK SEKITAR (GPS/OSM RIIL):\n${facts.poiSummary}`,
    `KUTIPAN PRICELIST & BROSUR TERUNGGAH:\n${facts.pricelistExcerpt}`,
  ].join('\n\n');
}

async function callGroundedJsonAi<T>(systemPrompt: string, userPrompt: string, timeoutMs = 28000): Promise<T | null> {
  const apiKey = String(process.env.AI_ROUTER_API_KEY || '').trim();
  if (!apiKey) return null;
  const apiUrl = (process.env.AI_ROUTER_URL || 'https://9router.giivepro.com/v1').replace(/\/$/, '');
  const model = process.env.AI_ROUTER_MODEL || 'andararejomakmurjosjis';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.35,
        max_tokens: 2200,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const rawBody = await resp.text();
    let raw = '';
    if (rawBody.trimStart().startsWith('data:')) {
      for (const line of rawBody.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:') || trimmed === 'data: [DONE]') continue;
        try {
          const chunk = JSON.parse(trimmed.slice(5).trim()) as {
            choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          };
          const part = chunk?.choices?.[0]?.delta?.content ?? chunk?.choices?.[0]?.message?.content ?? '';
          if (part) raw += part;
        } catch {
          // skip partial chunk
        }
      }
    } else {
      const data = JSON.parse(rawBody) as { choices?: Array<{ message?: { content?: string } }> };
      raw = String(data?.choices?.[0]?.message?.content || '').trim();
    }
    raw = raw.trim();
    if (!raw) return null;
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const STRICT_GROUNDING_SYSTEM =
  'Kamu adalah analis properti senior Indonesia. WAJIB menulis hanya berdasarkan FAKTA PRICELIST, UNIT DB, BROSUR, dan POI GPS yang diberikan. ' +
  'DILARANG KERAS mengarang harga, promo, cicilan, luas, atau nama tempat yang tidak ada di data fakta. ' +
  'DILARANG menyebut proyek lain (seperti The Park Sukoharjo / Solo Baru) jika bukan proyek yang diminta. Balas HANYA JSON valid tanpa teks lain.';

export async function enrichMarketResearchWithAi(
  report: MarketResearchReport,
  facts: ProjectFactsBrief
): Promise<MarketResearchReport> {
  const res = await callGroundedJsonAi<{
    competitiveEdgeSummary?: string;
    competitorAdvantages?: string[];
    personaNotes?: Array<{ painPoints?: string[]; buyingTriggers?: string[] }>;
  }>(
    STRICT_GROUNDING_SYSTEM,
    `Perkaya analisis Riset Pasar untuk "${facts.projectName}" berdasarkan fakta resmi berikut:\n\n${formatFactsBlock(facts)}\n\n` +
      `Balas JSON persis dengan format:\n` +
      `{"competitiveEdgeSummary":"ringkasan keunggulan kompetitif 2-3 kalimat berbasis harga pricelist & POI nyata","competitorAdvantages":["keunggulan proyek kita vs kompetitor 1","keunggulan proyek kita vs kompetitor 2"],"personaNotes":[{"painPoints":["2 poin"],"buyingTriggers":["2 poin"]}]}`
  );
  if (!res) return report;
  const next = JSON.parse(JSON.stringify(report)) as MarketResearchReport;
  if (typeof res.competitiveEdgeSummary === 'string' && res.competitiveEdgeSummary.trim().length > 20) {
    next.marketShare.competitiveEdgeSummary = res.competitiveEdgeSummary.trim();
  }
  if (Array.isArray(res.competitorAdvantages)) {
    next.competitors.forEach((c, idx) => {
      const adv = res.competitorAdvantages?.[idx];
      if (typeof adv === 'string' && adv.trim().length > 15) c.theParkAdvantage = adv.trim();
    });
  }
  if (Array.isArray(res.personaNotes)) {
    next.personas.forEach((p, idx) => {
      const note = res.personaNotes?.[idx];
      if (note && Array.isArray(note.painPoints) && note.painPoints.length > 0) {
        p.painPoints = note.painPoints.map((x) => String(x).trim()).filter(Boolean).slice(0, 4);
      }
      if (note && Array.isArray(note.buyingTriggers) && note.buyingTriggers.length > 0) {
        p.buyingTriggers = note.buyingTriggers.map((x) => String(x).trim()).filter(Boolean).slice(0, 4);
      }
    });
  }
  return next;
}

export async function enrichPlaybookWithAi(
  byRole: Record<PlaybookRole, PlaybookPlan>,
  facts: ProjectFactsBrief
): Promise<Record<PlaybookRole, PlaybookPlan>> {
  const res = await callGroundedJsonAi<{
    budgetIndicator?: string;
    needIndicator?: string;
    seSopInstructions?: string[];
    qualificationQuestions?: string[];
  }>(
    STRICT_GROUNDING_SYSTEM,
    `Perkaya Playbook Sales untuk "${facts.projectName}" berdasarkan fakta pricelist & POI berikut:\n\n${formatFactsBlock(facts)}\n\n` +
      `Balas JSON persis:\n` +
      `{"budgetIndicator":"indikator lolos BANT Budget sesuai harga pricelist proyek","needIndicator":"indikator kebutuhan sesuai lokasi & POI proyek","seSopInstructions":["instruksi pagi WA/DM","instruksi kanvasing lapangan","instruksi calling & kualifikasi"],"qualificationQuestions":["pertanyaan kualifikasi 1","pertanyaan kualifikasi 2"]}`
  );
  if (!res) return byRole;
  const next = JSON.parse(JSON.stringify(byRole)) as Record<PlaybookRole, PlaybookPlan>;
  for (const role of Object.keys(next) as PlaybookRole[]) {
    const plan = next[role];
    plan.aiMode = 'full_ai';
    if (res.budgetIndicator && plan.bantCriteria[0]) {
      plan.bantCriteria[0].indicatorPassing = String(res.budgetIndicator).trim();
    }
    if (Array.isArray(res.qualificationQuestions) && res.qualificationQuestions.length > 0 && plan.bantCriteria[0]) {
      plan.bantCriteria[0].qualificationQuestions = res.qualificationQuestions.map((x) => String(x).trim()).filter(Boolean).slice(0, 3);
    }
    if (res.needIndicator && plan.bantCriteria[2]) {
      plan.bantCriteria[2].indicatorPassing = String(res.needIndicator).trim();
    }
    if (role === 'SE' && Array.isArray(res.seSopInstructions)) {
      plan.sopSteps.forEach((st, idx) => {
        const ins = res.seSopInstructions?.[idx];
        if (typeof ins === 'string' && ins.trim().length > 15) st.instruction = ins.trim();
      });
    }
  }
  return next;
}

export async function enrichContentCalendarWithAi(
  calendar: ContentCalendarPlan,
  facts: ProjectFactsBrief
): Promise<ContentCalendarPlan> {
  const sampleSlots = calendar.slots.slice(0, 9).map((s) => ({
    id: s.id,
    stage: s.funnelStage,
    format: s.format,
    title: s.title,
  }));
  const res = await callGroundedJsonAi<{
    slots?: Array<{ id: string; title?: string; brief?: string; caption?: string }>;
  }>(
    STRICT_GROUNDING_SYSTEM,
    `Perkaya 9 slot konten awal (Hari 1-3) untuk "${facts.projectName}" dengan judul, brief, dan caption natural berbahasa Indonesia berbasis harga pricelist & fasilitas nyata:\n\n${formatFactsBlock(facts)}\n\n` +
      `Slot target:\n${JSON.stringify(sampleSlots)}\n\n` +
      `Balas JSON: {"slots":[{"id":"...","title":"...","brief":"...","caption":"..."}]}`
  );
  if (!res || !Array.isArray(res.slots)) return calendar;
  const byId = new Map(res.slots.map((s) => [String(s.id), s]));
  const next = JSON.parse(JSON.stringify(calendar)) as ContentCalendarPlan;
  for (const slot of next.slots) {
    const aiSlot = byId.get(slot.id);
    if (!aiSlot) continue;
    if (typeof aiSlot.title === 'string' && aiSlot.title.trim().length > 8) slot.title = aiSlot.title.trim();
    if (typeof aiSlot.brief === 'string' && aiSlot.brief.trim().length > 15) slot.brief = aiSlot.brief.trim();
    if (typeof aiSlot.caption === 'string' && aiSlot.caption.trim().length > 25) slot.caption = aiSlot.caption.trim();
  }
  return next;
}

export async function enrichDailyRoutesWithAi(
  routes: Record<string, DailyRoutePlan>,
  facts: ProjectFactsBrief
): Promise<Record<string, DailyRoutePlan>> {
  const days = Object.keys(routes);
  const summary = days.map((d) => ({
    day: d,
    waypoints: routes[d].waypoints.map((w) => w.name),
  }));
  const res = await callGroundedJsonAi<{
    days?: Array<{ day: string; routeName?: string; objectiveHint?: string }>;
  }>(
    STRICT_GROUNDING_SYSTEM,
    `Perkaya nama rute & strategi kanvasing harian untuk "${facts.projectName}" berdasarkan POI sekitar & harga pricelist resmi:\n\n${formatFactsBlock(facts)}\n\n` +
      `Daftar hari & titik:\n${JSON.stringify(summary)}\n\n` +
      `Balas JSON: {"days":[{"day":"Senin","routeName":"...","objectiveHint":"1 kalimat pendekatan kanvasing berbasis harga pricelist & lokasi"}]}`
  );
  if (!res || !Array.isArray(res.days)) return routes;
  const byDay = new Map(res.days.map((d) => [String(d.day), d]));
  const next = JSON.parse(JSON.stringify(routes)) as Record<string, DailyRoutePlan>;
  for (const d of days) {
    const aiDay = byDay.get(d);
    if (!aiDay) continue;
    if (typeof aiDay.routeName === 'string' && aiDay.routeName.trim().length > 8) {
      next[d].routeName = aiDay.routeName.trim();
    }
    if (typeof aiDay.objectiveHint === 'string' && aiDay.objectiveHint.trim().length > 15 && next[d].waypoints[0]) {
      next[d].waypoints[0].canvassingObjective = aiDay.objectiveHint.trim();
    }
  }
  return next;
}
