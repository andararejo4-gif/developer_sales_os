// Kamus istilah internal -> bahasa awam. Dipakai di nav, kartu, dan judul halaman.
export const PLAIN_LABELS: Record<string, string> = {
  'Radar SLA ≤5 Menit': 'Lead Telat Direspons',
  'Aturan Pool 72 Jam': 'Aturan Pembagian Lead',
  'Vault KPR': 'Dokumen Vault',
  'KSO Pemilik Lahan': 'Bagi Hasil Pemilik Lahan',
  Scorecard: 'Nilai Kinerja',
  'Scorecard Bulanan': 'Nilai Kinerja Bulanan',
  AIC: 'Saldo AI',
  'Knowledge AI': 'Asisten Pengetahuan',
  'Audit Trail': 'Riwayat Perubahan',
  'Migrasi Schema': 'Pembaruan Struktur Data',
  'Multi-Bank KPR': 'Pengajuan ke Beberapa Bank',
  'Control Tower': 'Ringkasan Semua Proyek',
  'Laporan Harian (13 Item)': 'Laporan Harian',
  Pipeline: 'Lead',
  'Pipeline Lead': 'Daftar Lead',
  Transaksi: 'Tagihan & Pembayaran',
  Referral: 'Mitra Perujuk',
};

export const PLAIN_ROLE_LABELS: Record<string, string> = {
  SE: 'Sales',
  TL: 'Team Leader',
  SM: 'Sales Manager',
  ADMIN: 'Admin',
  DIREKSI: 'Pemilik',
  IT: 'Tim IT',
  DIGITAL_MARKETING: 'Marketing',
  SALES_PARTNER: 'Mitra Sales',
  REFERRAL_PARTNER: 'Mitra Perujuk',
  CLIPPER: 'Afiliator',
  LANDOWNER: 'Pemilik Lahan',
  SUPERADMIN: 'Superadmin Platform',
  SUPERADMIN_IT: 'Superadmin TI',
};

const ROLE_DISPLAY_MAP: Record<string, string> = {
  SUPERADMIN_IT: 'Superadmin TI',
  SUPERADMIN: 'Superadmin',
  DIGITAL_MARKETING: 'Digital Marketing',
  SALES_PARTNER: 'Sales Partner',
  REFERRAL_PARTNER: 'Referral Partner',
};

export function formatRoleDisplay(role?: string | null): string {
  const raw = String(role || '').trim();
  if (!raw) return '';
  const upper = raw.toUpperCase();
  return ROLE_DISPLAY_MAP[upper] ?? raw.replace(/_/g, ' ');
}

const ESCALATION_JENIS_MAP: Record<string, string> = {
  DISKON_MARGIN: 'Diskon',
  DISKON_KHUSUS: 'Diskon Khusus',
  REFUND: 'Refund',
  REFUND_BOOKING: 'Refund Booking',
  PEMBATALAN_REFUND: 'Pembatalan & Refund',
  KERINGANAN_DP: 'Keringanan DP',
};

export function formatEscalationJenis(jenis?: string | null): string {
  const raw = String(jenis || '').trim();
  if (!raw) return 'Diskon / Refund';
  const upper = raw.toUpperCase();
  return ESCALATION_JENIS_MAP[upper] ?? raw.replace(/_/g, ' ');
}

export function formatHumanLabel(value?: string | null): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  return raw.replace(/_/g, ' ');
}

export function plainLabel(term: string, fallback?: string): string {
  return PLAIN_LABELS[term] ?? fallback ?? term;
}

export function plainRole(role: string): string {
  return PLAIN_ROLE_LABELS[role] ?? role;
}

export interface GlossaryEntry {
  term: string;
  simple: string;
}

// 15 istilah inti untuk modal bantuan "?"
export const GLOSSARY: GlossaryEntry[] = [
  { term: 'Lead', simple: 'Calon pembeli yang meninggalkan nomor WhatsApp atau menghubungi Anda.' },
  { term: 'Pool', simple: 'Daftar lead yang belum diambil sales mana pun. Bisa diklaim siapa saja di tim.' },
  { term: 'SLA Respons', simple: 'Batas waktu maksimal untuk membalas lead baru. Di sistem ini 5 menit.' },
  { term: 'Follow-up', simple: 'Menghubungi calon pembeli lagi setelah percakapan pertama.' },
  { term: 'Booking', simple: 'Calon pembeli sudah membayar tanda jadi dan mengunci satu unit.' },
  { term: 'DP', simple: 'Uang muka sebelum akad kredit atau pembelian tunai.' },
  { term: 'KPR', simple: 'Kredit pemilikan rumah lewat bank.' },
  { term: 'SP3K', simple: 'Surat persetujuan kredit dari bank sebelum akad.' },
  { term: 'PPJB', simple: 'Perjanjian jual beli yang ditandatangani sebelum akad.' },
  { term: 'Akad', simple: 'Penandatanganan final. Setelah ini unit resmi jadi milik pembeli.' },
  { term: 'Berkas Pembeli', simple: 'Kumpulan dokumen pembeli (KTP, KK, slip gaji, SPKB, AJB, BAST) di Dokumen Vault.' },
  { term: 'Skema Pembayaran', simple: 'Cara bayar: tunai, tempo 12/24 bulan, atau KPR.' },
  { term: 'Komisi', simple: 'Bagian penghasilan sales atau mitra dari penjualan unit.' },
  { term: 'Mitra Perujuk', simple: 'Orang luar yang merekomendasikan pembeli dan mendapat imbalan.' },
  { term: 'Persetujuan', simple: 'Permintaan izin untuk diskon, refund, atau perubahan skema.' },
];

// Jenis persetujuan -> kalimat awam.
export const APPROVAL_TYPE_LABELS: Record<string, string> = {
  DISCOUNT_OVERRIDE: 'Permintaan diskon di atas batas',
  BANK_WHITELIST: 'Penambahan bank rekanan',
  MATERIAL_CHANGE: 'Perubahan material bangunan',
  PARTNER_SCHEME: 'Perubahan skema komisi mitra',
  REFUND: 'Permintaan pengembalian dana',
  GENERAL: 'Permintaan persetujuan',
};
