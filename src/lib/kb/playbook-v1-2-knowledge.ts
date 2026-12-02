// ============================================================================
// KNOWLEDGE BASE & PLAYBOOK RESMI V1.2 - THE PARK TOWNHOUSE SUKOHARJO
// Sumber: Sales_Playbook_SOP_KPI_SE_The_Park_Townhousev.1.2.pdf (Hal. 1-31)
// ============================================================================

export type PersonaCode = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'LAINNYA';

export interface BuyerPersonaProfile {
  code: PersonaCode;
  name: string;
  archetype: string;
  profil: string;
  kondisiSaatIni: string;
  motivasi: string;
  kekhawatiran: string;
  unitDanSkema: string;
  kanal: string;
  keunggulanPemicu: string;
  pendekatanClosing: string;
  openingHook: string;
}

export type PipelineStageCode =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'APPOINTMENT'
  | 'VISITED'
  | 'HOT_NEGOTIATION'
  | 'BOOKING'
  | 'DP_KPR_PROCESS'
  | 'PPJB_AKAD'
  | 'CLOSED_LOST';

export interface PipelineStageDefinition {
  code: PipelineStageCode;
  label: string;
  shortLabel: string;
  operationalDefinition: string;
  crmEvidence: string;
  colorClass: string;
}

export type BantGrade = 'A' | 'B' | 'C' | 'D';

export interface BantEvaluationResult {
  b: number; // 0..3
  a: number; // 0..3
  n: number; // 0..3
  t: number; // 0..3
  total: number; // 0..12
  grade: BantGrade;
  statusLabel: 'Hot' | 'Warm (Prospek)' | 'Cold' | 'Tidak layak / Arsip';
  isQualifiedProspect: boolean; // >= 7/12
  isHotGrade: boolean; // >= 10/12
  seAction: string;
  contactFrequency: string;
}

/**
 * 10 Tahapan Pipeline Resmi sesuai Bab 4.1 & Bab 13.3 Playbook v1.2 (Hal. 12 & 30)
 */
export const PLAYBOOK_PIPELINE_STAGES: PipelineStageDefinition[] = [
  {
    code: 'NEW',
    label: '1. Lead Baru (New)',
    shortLabel: 'Lead Baru',
    operationalDefinition: 'Kontak baru dengan nama + nomor WA/telepon aktif + sumber/kode konten, dan memberi izin dihubungi.',
    crmEvidence: 'Nama, nomor, sumber, kode, tanggal',
    colorClass: 'bg-sandstone text-espresso border-warmborder',
  },
  {
    code: 'CONTACTED',
    label: '2. Dihubungi (Contacted)',
    shortLabel: 'Dihubungi',
    operationalDefinition: 'Sudah dibalas <= 5 menit dengan template pembuka WA atau telepon awal, sedang penggalian BANT.',
    crmEvidence: 'Waktu balasan pertama & log kontak',
    colorClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  {
    code: 'QUALIFIED',
    label: '3. Prospek (Qualified BANT >= 7)',
    shortLabel: 'Prospek',
    operationalDefinition: 'Lead yang sudah diajak bicara 2 arah dan skor BANT >= 7/12 (minimal Need + Budget terkonfirmasi).',
    crmEvidence: 'Skor BANT >= 7, persona P1-P6, unit minat',
    colorClass: 'bg-blue-50 text-blue-900 border-blue-200',
  },
  {
    code: 'APPOINTMENT',
    label: '4. Janji Kunjungan (Appointment)',
    shortLabel: 'Appointment',
    operationalDefinition: 'Janji kunjungan/presentasi dengan tanggal & jam pasti.',
    crmEvidence: 'Tanggal, jam kunjungan, SE host',
    colorClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  {
    code: 'VISITED',
    label: '5. Sudah Berkunjung (Visited)',
    shortLabel: 'Visited',
    operationalDefinition: 'Prospek hadir di Marketing Gallery/lokasi atau ikut video-call tour terstruktur (khusus perantau).',
    crmEvidence: 'Form kunjungan / catatan survei lokasi',
    colorClass: 'bg-teal-50 text-teal-900 border-teal-200',
  },
  {
    code: 'HOT_NEGOTIATION',
    label: '6. Hot Prospek / Negosiasi',
    shortLabel: 'Hot Prospek',
    operationalDefinition: 'Sudah berkunjung + skor BANT >= 10/12 + timeline <= 30 hari + meminta penawaran/simulasi tertulis nomor unit.',
    crmEvidence: 'Penawaran tertulis terkirim & BANT >= 10',
    colorClass: 'bg-orange-50 text-terracotta border-orange-300',
  },
  {
    code: 'BOOKING',
    label: '7. Booking (Closing Awal)',
    shortLabel: 'Booking',
    operationalDefinition: 'Booking fee Rp5.000.000 masuk rekening PT Andara Rejo Makmur + formulir pemesanan ditandatangani.',
    crmEvidence: 'Bukti transfer Rp5 jt + formulir pemesanan',
    colorClass: 'bg-purple-50 text-purple-900 border-purple-200',
  },
  {
    code: 'DP_KPR_PROCESS',
    label: '8. Proses DP / KPR Bank',
    shortLabel: 'Proses DP/KPR',
    operationalDefinition: 'Pengumpulan dokumen KPR <= H+7 dan pengajuan ke 2 bank partner paralel <= H+10.',
    crmEvidence: 'Checklist dokumen KPR / jadwal pembayaran DP',
    colorClass: 'bg-cyan-50 text-cyan-900 border-cyan-200',
  },
  {
    code: 'PPJB_AKAD',
    label: '9. Net Sales (PPJB / Akad Lunas)',
    shortLabel: 'Net Sales',
    operationalDefinition: 'DP pertama lunas sesuai jadwal (cash/CT) atau SP3K/akad KPR terbit di notaris/PPAT.',
    crmEvidence: 'Bukti DP lunas / SP3K / PPJB notaris',
    colorClass: 'bg-lime-100 text-olive border-lime-300',
  },
  {
    code: 'CLOSED_LOST',
    label: '10. Batal / Hilang (Closed-Lost)',
    shortLabel: 'Closed-Lost',
    operationalDefinition: 'Prospek batal membeli atau tidak memenuhi syarat; wajib mencatat alasan kalah standar.',
    crmEvidence: 'Alasan kalah standar wajib tercatat',
    colorClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
];

/**
 * 8 Alasan Kalah Standar sesuai Bab 13.4 Playbook v1.2 (Hal. 30)
 */
export const STANDARD_LOST_REASONS: string[] = [
  'Harga/anggaran tidak cukup',
  'KPR ditolak',
  'Memilih proyek lain',
  'Lokasi tidak cocok',
  'Ukuran/denah tidak cocok',
  'Menunda keputusan',
  'Tidak bisa dihubungi',
  'Hanya mencari info/agen',
];

/**
 * 6 User Persona Pembeli Resmi sesuai Bab 3 Playbook v1.2 (Hal. 9-11)
 */
export const PLAYBOOK_BUYER_PERSONAS: Record<PersonaCode, BuyerPersonaProfile> = {
  P1: {
    code: 'P1',
    name: 'Mas Dimas & Mbak Rina',
    archetype: 'Keluarga Muda Profesional (KPR)',
    profil: 'Usia 28–38 th, menikah, 1–2 anak balita/SD. ASN, pegawai BUMN/bank, guru bersertifikasi, karyawan swasta. Penghasilan gabungan Rp15–25 jt/bln.',
    kondisiSaatIni: 'Tinggal di rumah orang tua/mertua atau mengontrak; ingin rumah sendiri sebelum anak masuk SD/SMP.',
    motivasi: 'Kemandirian keluarga, rumah modern yang "Instagramable", aman untuk anak, dekat kantor & sekolah.',
    kekhawatiran: 'DP & biaya awal, besaran cicilan, takut KPR ditolak, LT 63 m² terasa kecil.',
    unitDanSkema: 'Nagoya B.02–B.04 (Rp650 jt), Tokyo B.03, Nagoya A.05/A.06; tipe Gold 3 KT; KPR 15–20 th.',
    kanal: 'Instagram Reels, TikTok, WA Status, iklan Meta, kantor/instansi, grup orang tua sekolah.',
    keunggulanPemicu: '#21–22 Gold 3KT/2KM, #28 garasi dalam, #38 kolam renang, #46 mini golf, #55–58 keamanan, #91–93 harga & booking.',
    pendekatanClosing: 'Simulasi cicilan vs biaya kontrak, ajak pasangan berkunjung bersama, pra-cek KPR dengan bank partner, ingatkan pergantian harga Nov -> Des.',
    openingHook: 'Cicilannya bisa dihitung mirip biaya kontrak, tapi jadi milik sendiri.',
  },
  P2: {
    code: 'P2',
    name: 'Pak Hendra',
    archetype: 'Pengusaha Lokal (Cash / Cash Tempo)',
    profil: 'Usia 38–55 th. Pemilik toko/grosir, konveksi/batik, distributor, kontraktor, dealer, rumah makan di Sukoharjo/Solo Raya. Omzet besar, penghasilan Rp30–100 jt/bln.',
    kondisiSaatIni: 'Memiliki rumah atau ruko usaha, mencari hunian prestisius di koridor utama dengan garasi memadai dan privasi.',
    motivasi: 'Status & kenyamanan, privasi, keamanan aset/keluarga, akses ke jalan utama untuk usaha, tempat menjamu relasi.',
    kekhawatiran: 'Kredibilitas developer, legalitas, kualitas bangunan, nilai uang (harga cash vs tempo).',
    unitDanSkema: 'Osaka A.06/A.08/A.09 (koridor Sudirman), Tokyo B.07 (LT 125), Nagoya B.06/B.07 (LB 110); Diamond 4 KT 2 garasi; cash keras atau CT12/CT24.',
    kanal: 'Canvassing ruko Jl. Jenderal Sudirman & pasar, referral, Facebook, WA, komunitas pengusaha/paguyuban, rekan bank prioritas.',
    keunggulanPemicu: '#12 Osaka koridor utama, #16–18 big lot/LB 110, #30 2 garasi, #41 ruang meeting, #73–81 spesifikasi, #95–96 legal & rekening perusahaan.',
    pendekatanClosing: 'Bicara angka: selisih cash keras vs tempo, spesifikasi teknis, dokumen legal. Ajak bertemu langsung manajemen/owner bila perlu.',
    openingHook: 'Koridor Jenderal Sudirman, 2 garasi dalam, big lot sampai 125 m².',
  },
  P3: {
    code: 'P3',
    name: 'dr. Sari / Pak Arif, M.Pd.',
    archetype: 'Tenaga Kesehatan & Akademisi',
    profil: 'Usia 30–50 th. Dokter, perawat senior, apoteker, bidan (RSUD Ir. Soekarno, klinik), dosen/karyawan kampus (Univet Bantara, UMS, UIN RM Said). Penghasilan Rp18–50 jt/bln.',
    kondisiSaatIni: 'Jadwal kerja padat/shift malam, membutuhkan hunian tenang dan aman dekat RS/kampus dengan ruang kerja di rumah.',
    motivasi: 'Dekat tempat kerja (jam shift), aman saat pulang malam, ruang kerja/belajar di rumah, lingkungan berpendidikan.',
    kekhawatiran: 'Waktu terbatas untuk survei, rasionalitas spesifikasi, kepastian serah terima.',
    unitDanSkema: 'Nagoya A-series 95 m², Osaka A.01–A.05, Tokyo B.01–B.05; Gold/Diamond (kamar ke-4 untuk ruang kerja); KPR atau CT24.',
    kanal: 'Presentasi di RS/kampus (izin), LinkedIn, Instagram, grup profesi, referral sejawat.',
    keunggulanPemicu: '#23 Diamond 4KT, #41–43 ruang meeting/kerja ringan, #57–61 keamanan & PJU, #64 smart lock, #70 concierge 24/7.',
    pendekatanClosing: 'Jadwal kunjungan fleksibel (malam/akhir pekan), kirim materi lengkap tertulis, data spesifikasi. Program korporat/instansi bila tersedia.',
    openingHook: 'Dekat tempat kerja, pulang malam tetap tenang dengan one-gate RFID.',
  },
  P4: {
    code: 'P4',
    name: 'Mas Bayu',
    archetype: 'Perantau / Pekerja Migran',
    profil: 'Usia 27–45 th, asal Sukoharjo/Wonogiri/Klaten/Solo. Bekerja di Jakarta, Batam, Kalimantan, atau di Jepang/Korea/Taiwan. Penghasilan Rp15–40 jt/bln, rutin mengirim uang.',
    kondisiSaatIni: 'Bekerja di luar kota/luar negeri, mencari rumah untuk orang tua sekarang atau hunian sendiri saat pulang kampung.',
    motivasi: 'Bukti keberhasilan, rumah untuk orang tua sekarang dan untuk diri sendiri saat pulang, aset di kampung halaman.',
    kekhawatiran: 'Tidak bisa melihat langsung, takut penipuan, pengawasan pembangunan, pengurusan dokumen jarak jauh.',
    unitDanSkema: 'Nagoya B.02–B.04, A.05/A.06, Tokyo B.03/B.06; CT12/CT24 atau KPR (bila memenuhi syarat bank).',
    kanal: 'Iklan Meta/TikTok target luar kota & luar negeri, YouTube tour, grup Facebook perantau, keluarga di kampung, kunjungan saat mudik.',
    keunggulanPemicu: '#34 Japandi (relevan untuk pekerja di Jepang), #55–60 keamanan untuk orang tua, #65–70 aplikasi & concierge, #95–96 legal & rekening resmi, #99 peninjauan progres.',
    pendekatanClosing: 'Video call tour langsung dari lokasi, kunjungan keluarga yang diberi kuasa, update progres pembangunan bertanggal, jadwalkan pertemuan saat mudik 19 Des–3 Jan.',
    openingHook: 'Bisa dilihat lewat video call hari ini, legal dan pembayaran ke rekening perusahaan.',
  },
  P5: {
    code: 'P5',
    name: 'Pak Bambang & Bu Yuni',
    archetype: 'Upgrader & Pra-Pensiun',
    profil: 'Usia 48–62 th. ASN/guru/pegawai senior, pengusaha mapan. Anak sudah kuliah/menikah. Memiliki rumah lama yang luas atau tabungan/pesangon.',
    kondisiSaatIni: 'Rumah lama terlalu besar dan merepotkan untuk dirawat berdua; ingin lingkungan rapi dengan fasilitas olahraga.',
    motivasi: 'Rumah yang lebih praktis dirawat, aman, ada fasilitas olahraga ringan (kolam, gym, jogging), dekat cucu, lingkungan yang bersih.',
    kekhawatiran: 'Tangga di rumah 2 lantai, penjualan rumah lama, kepastian biaya IPL.',
    unitDanSkema: 'Unit LT besar (Tokyo B.07, Osaka A.08), Nagoya dekat clubhouse; cash keras dari hasil jual rumah lama/tabungan.',
    kanal: 'Referral, komunitas pengajian/gereja/arisan, Facebook, CFD & Gelora Merdeka, kunjungan rumah lama (canvassing perumahan lama).',
    keunggulanPemicu: '#03–05 Gelora Merdeka, #37–39 clubhouse, #57–58 keamanan, #70–71 concierge & teknis on-call, #97 DLP.',
    pendekatanClosing: 'Tenang dan sabar, ajak anak ikut memutuskan, bantu bandingkan biaya merawat rumah lama vs townhouse, rujuk agen untuk membantu menjual rumah lama.',
    openingHook: 'Rumah yang lebih ringan dirawat, ada kolam dan gym di lingkungan sendiri.',
  },
  P6: {
    code: 'P6',
    name: 'Orang Tua untuk Anak / Investor Hunian',
    archetype: 'Orang Tua untuk Anak / Investor Hunian',
    profil: 'Usia 45–60 th, mapan, membelikan rumah untuk anak yang baru menikah atau sebagai rumah kedua/disewakan ke profesional.',
    kondisiSaatIni: 'Memiliki dana likuid untuk membelikan rumah pertama bagi anak atau diversifikasi aset keluarga di pusat kota.',
    motivasi: 'Hadiah untuk anak, aset yang mudah dirawat, lokasi kota yang diminati penyewa.',
    kekhawatiran: 'Nilai jangka panjang, permintaan sewa, legalitas atas nama siapa.',
    unitDanSkema: 'Nagoya B.02–B.04, Tokyo B.03/B.06; cash keras.',
    kanal: 'Referral, WA, Facebook, jaringan bank prioritas.',
    keunggulanPemicu: '#10 boutique, #45 clubhouse tanpa membership, #64–69 smart living, #91 harga entry, #98 harga per periode.',
    pendekatanClosing: 'Fokus pada fungsi dan kualitas lingkungan. Dilarang menjanjikan kenaikan harga atau imbal hasil sewa.',
    openingHook: 'Hadiah rumah pertama untuk putra-putri, dekat pusat kota.',
  },
  LAINNYA: {
    code: 'LAINNYA',
    name: 'Persona Lainnya (Kustom)',
    archetype: 'Lainnya (Isi Sendiri)',
    profil: '',
    kondisiSaatIni: '',
    motivasi: '',
    kekhawatiran: '',
    unitDanSkema: '',
    kanal: '',
    keunggulanPemicu: '',
    pendekatanClosing: '',
    openingHook: 'Saya siapkan pilihan unit dan simulasi terbaik sesuai kebutuhan Bapak/Ibu.',
  },
};

/**
 * Rubrik Skor BANT Resmi (0-3 per huruf, Total 0-12) sesuai Bab 5.2 Playbook v1.2 (Hal. 14)
 */
export function evaluatePlaybookBant(
  b: number,
  a: number,
  n: number,
  t: number
): BantEvaluationResult {
  const clamp = (v: number) => Math.max(0, Math.min(3, Math.round(Number(v) || 0)));
  const cb = clamp(b);
  const ca = clamp(a);
  const cn = clamp(n);
  const ct = clamp(t);
  const total = cb + ca + cn + ct;

  if (total >= 10) {
    return {
      b: cb,
      a: ca,
      n: cn,
      t: ct,
      total,
      grade: 'A',
      statusLabel: 'Hot',
      isQualifiedProspect: true,
      isHotGrade: true,
      seAction: 'Kirim penawaran tertulis per nomor unit, jadwalkan kunjungan ulang/negosiasi dengan SM, dorong booking.',
      contactFrequency: 'Setiap hari sampai keputusan',
    };
  }
  if (total >= 7) {
    return {
      b: cb,
      a: ca,
      n: cn,
      t: ct,
      total,
      grade: 'B',
      statusLabel: 'Warm (Prospek)',
      isQualifiedProspect: true,
      isHotGrade: false,
      seAction: 'Undang kunjungan dalam 7 hari, kirim simulasi KPR/cash tempo, ajak pasangan ikut hadir.',
      contactFrequency: '2–3 kali/minggu',
    };
  }
  if (total >= 4) {
    return {
      b: cb,
      a: ca,
      n: cn,
      t: ct,
      total,
      grade: 'C',
      statusLabel: 'Cold',
      isQualifiedProspect: false,
      isHotGrade: false,
      seAction: 'Nurturing: kirim konten edukasi, undangan open house, cek ulang setiap 2 minggu.',
      contactFrequency: '1 kali/minggu',
    };
  }
  return {
    b: cb,
    a: ca,
    n: cn,
    t: ct,
    total,
    grade: 'D',
    statusLabel: 'Tidak layak / Arsip',
    isQualifiedProspect: false,
    isHotGrade: false,
    seAction: 'Kirim brosur digital, tawarkan alternatif/rujukan bila ada, arsipkan sopan.',
    contactFrequency: 'Bulanan (bila izin)',
  };
}

/** Masa berlaku pricelist resmi; setelah lewat, AI tidak menyebut angka dan meminta SE mengirim pricelist terbaru. */
export const PRICELIST_PERIOD = { label: 'Desember 2026', stage: 'Tahap 5 · Finale Launching', validFrom: '2026-12-01', validUntil: '2026-12-31' };

/**
 * Pricelist Konsumen Desember 2026 (PDF resmi, berlaku 1-31 Desember 2026). 30 unit, urut harga cash.
 * Tipe pada pricelist = luas bangunan (LB). Harga belum termasuk PPN.
 */
export const PLAYBOOK_UNIT_CATALOG = [
  { label: 'Nagoya B.02 (LT 63/LB 75)', cluster: 'Nagoya', lt: 63, lb: 75, priceCashIdr: 698000000, priceCt12Idr: 733000000, priceCt24Idr: 803000000, priceKprIdr: 733000000, group: '< Rp700 juta' },
  { label: 'Nagoya B.03 (LT 63/LB 75)', cluster: 'Nagoya', lt: 63, lb: 75, priceCashIdr: 698000000, priceCt12Idr: 733000000, priceCt24Idr: 803000000, priceKprIdr: 733000000, group: '< Rp700 juta' },
  { label: 'Nagoya B.04 (LT 63/LB 75)', cluster: 'Nagoya', lt: 63, lb: 75, priceCashIdr: 698000000, priceCt12Idr: 733000000, priceCt24Idr: 803000000, priceKprIdr: 733000000, group: '< Rp700 juta' },
  { label: 'Tokyo B.03 (LT 93/LB 75)', cluster: 'Tokyo', lt: 93, lb: 75, priceCashIdr: 830000000, priceCt12Idr: 872000000, priceCt24Idr: 955000000, priceKprIdr: 872000000, group: 'Rp700–899 juta' },
  { label: 'Nagoya A.05 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 860000000, priceCt12Idr: 903000000, priceCt24Idr: 989000000, priceKprIdr: 903000000, group: 'Rp700–899 juta' },
  { label: 'Nagoya A.06 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 860000000, priceCt12Idr: 903000000, priceCt24Idr: 989000000, priceKprIdr: 903000000, group: 'Rp700–899 juta' },
  { label: 'Osaka A.03 (LT 90/LB 95)', cluster: 'Osaka', lt: 90, lb: 95, priceCashIdr: 900000000, priceCt12Idr: 945000000, priceCt24Idr: 1035000000, priceKprIdr: 945000000, group: 'Rp900–999 juta' },
  { label: 'Tokyo B.06 (LT 90/LB 95)', cluster: 'Tokyo', lt: 90, lb: 95, priceCashIdr: 910000000, priceCt12Idr: 956000000, priceCt24Idr: 1047000000, priceKprIdr: 956000000, group: 'Rp900–999 juta' },
  { label: 'Nagoya A.04 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 955000000, priceCt12Idr: 1003000000, priceCt24Idr: 1099000000, priceKprIdr: 1003000000, group: 'Rp900–999 juta' },
  { label: 'Nagoya A.07 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 955000000, priceCt12Idr: 1003000000, priceCt24Idr: 1099000000, priceKprIdr: 1003000000, group: 'Rp900–999 juta' },
  { label: 'Osaka A.07 (LT 100/LB 95)', cluster: 'Osaka', lt: 100, lb: 95, priceCashIdr: 970000000, priceCt12Idr: 1019000000, priceCt24Idr: 1116000000, priceKprIdr: 1019000000, group: 'Rp900–999 juta' },
  { label: 'Nagoya A.03 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 975000000, priceCt12Idr: 1024000000, priceCt24Idr: 1122000000, priceKprIdr: 1024000000, group: 'Rp900–999 juta' },
  { label: 'Nagoya A.08 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 985000000, priceCt12Idr: 1035000000, priceCt24Idr: 1133000000, priceKprIdr: 1035000000, group: 'Rp900–999 juta' },
  { label: 'Nagoya A.02 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 990000000, priceCt12Idr: 1040000000, priceCt24Idr: 1139000000, priceKprIdr: 1040000000, group: 'Rp900–999 juta' },
  { label: 'Nagoya B.05 (LT 99/LB 110)', cluster: 'Nagoya', lt: 99, lb: 110, priceCashIdr: 990000000, priceCt12Idr: 1040000000, priceCt24Idr: 1139000000, priceKprIdr: 1040000000, group: 'Rp900–999 juta' },
  { label: 'Osaka A.02 (LT 90/LB 95)', cluster: 'Osaka', lt: 90, lb: 95, priceCashIdr: 1000000000, priceCt12Idr: 1050000000, priceCt24Idr: 1150000000, priceKprIdr: 1050000000, group: '>= Rp1 miliar' },
  { label: 'Osaka A.04 (LT 90/LB 95)', cluster: 'Osaka', lt: 90, lb: 95, priceCashIdr: 1000000000, priceCt12Idr: 1050000000, priceCt24Idr: 1150000000, priceKprIdr: 1050000000, group: '>= Rp1 miliar' },
  { label: 'Nagoya A.09 (LT 88/LB 95)', cluster: 'Nagoya', lt: 88, lb: 95, priceCashIdr: 1005000000, priceCt12Idr: 1056000000, priceCt24Idr: 1156000000, priceKprIdr: 1056000000, group: '>= Rp1 miliar' },
  { label: 'Tokyo B.02 (LT 90/LB 95)', cluster: 'Tokyo', lt: 90, lb: 95, priceCashIdr: 1010000000, priceCt12Idr: 1061000000, priceCt24Idr: 1162000000, priceKprIdr: 1061000000, group: '>= Rp1 miliar' },
  { label: 'Tokyo B.05 (LT 90/LB 95)', cluster: 'Tokyo', lt: 90, lb: 95, priceCashIdr: 1010000000, priceCt12Idr: 1061000000, priceCt24Idr: 1162000000, priceKprIdr: 1061000000, group: '>= Rp1 miliar' },
  { label: 'Osaka A.01 (LT 90/LB 95)', cluster: 'Osaka', lt: 90, lb: 95, priceCashIdr: 1030000000, priceCt12Idr: 1082000000, priceCt24Idr: 1185000000, priceKprIdr: 1082000000, group: '>= Rp1 miliar' },
  { label: 'Osaka A.05 (LT 90/LB 95)', cluster: 'Osaka', lt: 90, lb: 95, priceCashIdr: 1030000000, priceCt12Idr: 1082000000, priceCt24Idr: 1185000000, priceKprIdr: 1082000000, group: '>= Rp1 miliar' },
  { label: 'Tokyo B.01 (LT 90/LB 95)', cluster: 'Tokyo', lt: 90, lb: 95, priceCashIdr: 1030000000, priceCt12Idr: 1082000000, priceCt24Idr: 1185000000, priceKprIdr: 1082000000, group: '>= Rp1 miliar' },
  { label: 'Tokyo B.04 (LT 90/LB 95)', cluster: 'Tokyo', lt: 90, lb: 95, priceCashIdr: 1030000000, priceCt12Idr: 1082000000, priceCt24Idr: 1185000000, priceKprIdr: 1082000000, group: '>= Rp1 miliar' },
  { label: 'Osaka A.08 (LT 110/LB 110)', cluster: 'Osaka', lt: 110, lb: 110, priceCashIdr: 1080000000, priceCt12Idr: 1134000000, priceCt24Idr: 1242000000, priceKprIdr: 1134000000, group: '>= Rp1 miliar' },
  { label: 'Osaka A.06 (LT 100/LB 95)', cluster: 'Osaka', lt: 100, lb: 95, priceCashIdr: 1100000000, priceCt12Idr: 1155000000, priceCt24Idr: 1265000000, priceKprIdr: 1155000000, group: '>= Rp1 miliar' },
  { label: 'Nagoya B.06 (LT 99/LB 110)', cluster: 'Nagoya', lt: 99, lb: 110, priceCashIdr: 1120000000, priceCt12Idr: 1176000000, priceCt24Idr: 1288000000, priceKprIdr: 1176000000, group: '>= Rp1 miliar' },
  { label: 'Tokyo B.07 (LT 125/LB 95)', cluster: 'Tokyo', lt: 125, lb: 95, priceCashIdr: 1170000000, priceCt12Idr: 1229000000, priceCt24Idr: 1346000000, priceKprIdr: 1229000000, group: '>= Rp1 miliar' },
  { label: 'Nagoya B.07 (LT 99/LB 110)', cluster: 'Nagoya', lt: 99, lb: 110, priceCashIdr: 1175000000, priceCt12Idr: 1234000000, priceCt24Idr: 1352000000, priceKprIdr: 1234000000, group: '>= Rp1 miliar' },
  { label: 'Osaka A.09 (LT 110/LB 110)', cluster: 'Osaka', lt: 110, lb: 110, priceCashIdr: 1235000000, priceCt12Idr: 1297000000, priceCt24Idr: 1421000000, priceKprIdr: 1297000000, group: '>= Rp1 miliar' },
];

/** Ketentuan & skema pembayaran resmi (Pricelist Desember 2026). */
export const PAYMENT_TERMS = [
  'Harga belum termasuk PPN.',
  'FREE biaya balik nama: BPHTB, PPJB, dan AJB ditanggung developer, tidak dibebankan ke konsumen.',
  'Booking fee Rp5.000.000 per unit, bagian dari DP, hanya transfer ke rekening resmi PT Andara Rejo Makmur.',
  'Cash Keras: DP 40%, sisa 60% dilunasi 1 bulan setelah DP.',
  'Cash Tempo 12/24 bulan: DP 40%, sisa dicicil sama rata selama 12/24 bulan.',
  'KPR: DP 30%, sisa 70% melalui pencairan KPR bank (belum termasuk biaya KPR); pengajuan paralel 2 bank.',
  'Harga berlaku 1-31 Desember 2026 dan dapat berubah sewaktu-waktu tanpa pemberitahuan. Unit terbatas.',
];

const ENTRY_UNIT = PLAYBOOK_UNIT_CATALOG[0];
const TOP_UNIT = PLAYBOOK_UNIT_CATALOG[PLAYBOOK_UNIT_CATALOG.length - 1];
const juta = (idr: number) => (idr >= 1e9 ? `Rp${String(idr / 1e9).replace('.', ',')} M` : `Rp${Math.round(idr / 1e6)} jt`);
/** Label harga mulai untuk konten/poster (mis. "Rp698 Jutaan"). */
export const ENTRY_PRICE_LABEL = `Rp${Math.round(ENTRY_UNIT.priceCashIdr / 1e6)} Jutaan`;
export const ENTRY_PRICE_TEXT = `mulai ${juta(ENTRY_UNIT.priceCashIdr)} cash (KPR ${juta(ENTRY_UNIT.priceKprIdr)})`;

/**
 * Ringkasan Konteks Pengetahuan Resmi Playbook v1.2 untuk System Prompt AI (9router)
 */
export const PLAYBOOK_AI_KNOWLEDGE_CONTEXT = `
FAKTA RESMI THE PARK TOWNHOUSE SUKOHARJO (PLAYBOOK V1.2):
1. Lokasi: Jombor, Bendosari, Sukoharjo. Cluster Nagoya di Jl. Tentara Pelajar (lokasi clubhouse & kolam renang); Cluster Osaka & Tokyo di koridor Jl. Jenderal Sudirman, Kp. Duabelasan. Marketing Gallery: RT 1/RW 5, Kp. Duabelasan, Jombor, Bendosari.
2. Inventori 30 Unit: Nagoya 14 unit (A.01 sudah terjual), Osaka 9 unit, Tokyo 7 unit.
3. Konsep & Tipe: Townhouse boutique 2 lantai Japandi Modern, garasi dalam.
   - Tipe Gold: 3 KT, 2 KM, 1 garasi + 1 carport.
   - Tipe Diamond: 4 KT, 3 KM, 2 garasi + 1 carport.
   - Luas: LB 60/70/75/80/95/110 m², LT 63–125 m².
4. Fasilitas Clubhouse (di Nagoya, tanpa biaya membership terpisah): Kolam renang, gym, cafe & resto, ruang meeting, lounge, mini golf 9 hole, game station (PS, Nintendo, TV 4K).
5. Keamanan & Smart Living: One-gate RFID, satpam 24 jam, CCTV 4K (rekaman 30 hari), smart door lock (PIN/sidik jari/RFID/HP), aplikasi Andara Living, concierge 24/7, EV-charging-ready.
6. Harga & Skema Bayar (PRICELIST RESMI ${PRICELIST_PERIOD.label}, ${PRICELIST_PERIOD.stage}, berlaku 1-31 Desember 2026):
   - Harga mulai ${juta(ENTRY_UNIT.priceCashIdr)} cash (Nagoya B.02/B.03/B.04, LT 63/LB 75) sampai ${juta(TOP_UNIT.priceCashIdr)} (Osaka A.09). Harga per unit lengkap ada di DAFTAR HARGA RESMI.
   - Luas tanah terkecil LT 63 m² (Nagoya B.02/B.03/B.04, LB 75 m²); terbesar LT 125 m² (Tokyo B.07). Luas bangunan (tipe) 75, 95, atau 110 m².
   - Jumlah kamar per tipe: tipe 75 = 3 KT (Gold), tipe 110 = 4 KT (Diamond). Jumlah kamar tipe 95 BELUM ada di dokumen resmi: jangan sebut angkanya, katakan akan dikonfirmasi SE.
${PAYMENT_TERMS.map((t) => `   - ${t}`).join('\n')}
   - Berkas awal pemesanan: KTP dan NPWP; untuk KPR ditambah slip gaji. Daftar lengkap & formulir pemesanan dikirim SE.
7. Positioning vs Kompetitor/Alternatif:
   - vs Rumah second Solo Baru/Grogol (Rp700 jt-1,1 M): The Park bangunan baru tanpa biaya renovasi, desain Japandi, garasi dalam, one-gate RFID, clubhouse lengkap.
   - vs Cluster kecil baru tanpa fasilitas (Rp450-850 jt): The Park LB lebih luas (s.d 110 m²), 2 lantai, clubhouse kolam/gym/mini golf, smart living.
   - vs Bangun sendiri: Tanpa repot tukang/izin/biaya membengkak, lingkungan homogen & aman.
8. Rubrik BANT (0-3 per huruf, Total 0-12):
   - Budget (B): 0 (<Rp500jt/tidak tahu), 1 (di bawah harga mulai ${juta(ENTRY_UNIT.priceCashIdr)}), 2 (sesuai unit, sumber dana jelas, DP belum siap penuh), 3 (dana/DP siap, gaji memenuhi KPR atau cash siap).
   - Authority (A): 0 (tidak diketahui), 1 (pencari info/kerabat), 2 (pengambil keputusan utama, pasangan belum terlibat), 3 (suami-istri/orang tua terlibat & ikut berkunjung).
   - Need (N): 0 (belum jelas), 1 (lihat-lihat), 2 (kebutuhan kamar/mobil/lokasi jelas), 3 (spesifik & cocok dengan nomor unit tertentu).
   - Timeline (T): 0 (>12 bln/tidak tahu), 1 (6-12 bln), 2 (1-6 bln), 3 (<=30 hari / ada pemicu kontrak habis, mudik, masa berlaku pricelist).
   - Grade: A (10-12 Hot), B (7-9 Warm/Prospek Qualified), C (4-6 Cold), D (0-3 Arsip).
9. Kriteria Lead Valid (Bab 5.1):
   - Nama jelas (minimal nama panggilan + domisili kecamatan/kota).
   - Nomor WA aktif.
   - Sumber tercatat.
   - Catatan kebutuhan/minat awal jelas (bukan teks acak 1-2 kata seperti "tes", "asdf", "info" tanpa konteks).
10. Kepatuhan & Larangan Keras SE (Bab 7.11):
   - DILARANG menjanjikan "pasti naik harga", "pasti untung", "bebas banjir", "pasti disetujui KPR", atau angka stok palsu.
   - DILARANG menerima transfer ke rekening pribadi.
   - DILARANG memberi diskon/hadiah di luar program resmi tanpa persetujuan SM/Direksi.
`.trim();
