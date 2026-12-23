import type { DashboardView } from '../navigation/router';

export interface UxNavItem {
  id: string;
  label: string;
  view: DashboardView;
  tab?: string;
  icon: UxNavIcon;
  advanced?: boolean;
}

export type UxNavIcon =
  | 'home'
  | 'users'
  | 'layers'
  | 'handshake'
  | 'book'
  | 'check'
  | 'folder'
  | 'package'
  | 'settings'
  | 'map'
  | 'calendar'
  | 'database'
  | 'chart'
  | 'receipt'
  | 'link';

export interface UxRoleNav {
  main: UxNavItem[];
  more: UxNavItem[];
}

const ITEM: Record<string, UxNavItem> = {
  today: { id: 'today', label: 'Beranda', view: 'today', icon: 'home' },
  itDashboard: { id: 'it-dashboard', label: 'Dashboard IT', view: 'dashboard', icon: 'home' },
  dasborSm: { id: 'dasbor-sm', label: 'Dasbor', view: 'today', icon: 'home' },
  leads: { id: 'leads', label: 'Pipeline', view: 'pipeline', icon: 'users' },
  leadsTeam: { id: 'leads-team', label: 'Pipeline Tim', view: 'pipeline', icon: 'users' },
  product: { id: 'product', label: 'Produk & Harga', view: 'product', icon: 'package' },
  files: { id: 'files', label: 'Berkas & Pembayaran', view: 'files', icon: 'folder' },
  approvals: { id: 'approvals', label: 'Persetujuan', view: 'approvals', icon: 'check' },
  team: { id: 'team', label: 'Tim Saya', view: 'kinerja_se', tab: 'tim', icon: 'users' },
  teamSm: { id: 'team-sm', label: 'Absen & Tim', view: 'kinerja_se', tab: 'absen', icon: 'users' },
  guide: { id: 'guide', label: 'Panduan', view: 'guide', icon: 'book' },
  settings: { id: 'settings', label: 'Pengaturan', view: 'settings', icon: 'settings' },
  users: { id: 'users', label: 'Pengguna', view: 'org_users', icon: 'users' },
  units: { id: 'units', label: 'Unit', view: 'unit_park', icon: 'layers' },
  partner: { id: 'partner', label: 'Mitra', view: 'referral', icon: 'handshake' },
  referral: { id: 'referral', label: 'Link & Mitra', view: 'referral', icon: 'link' },
  payments: { id: 'payments', label: 'Pembayaran', view: 'files', tab: 'pembayaran', icon: 'receipt' },
  reports: { id: 'reports', label: 'KPI & Laporan', view: 'kinerja_se', tab: 'laporan', icon: 'chart' },
  reportsSm: { id: 'reports-sm', label: 'Laporan', view: 'kinerja_se', tab: 'laporan', icon: 'chart' },
  route: { id: 'route', label: 'Rute Harian', view: 'rute', icon: 'map' },
  attendance: { id: 'attendance', label: 'Absen', view: 'lapangan', tab: 'absen', icon: 'map' },
  kb: { id: 'kb', label: 'Panduan Produk (KB)', view: 'kb', icon: 'database' },
  calendar: { id: 'calendar', label: 'Kalender Konten', view: 'kalender', icon: 'calendar' },
  contentBank: { id: 'content-bank', label: 'Bank Konten', view: 'bank_konten', icon: 'folder' },
  socialAnalytics: { id: 'social-analytics', label: 'Analitik Sosmed', view: 'dashboard', tab: 'analitik', icon: 'chart' },
  playbook: { id: 'playbook', label: 'Playbook', view: 'playbook', icon: 'book' },
  kso: { id: 'kso', label: 'KSO Pemilik Lahan', view: 'kso', icon: 'handshake', advanced: true },
  vault: { id: 'vault', label: 'Berkas Pembeli', view: 'vault', icon: 'folder' },
  kprBank: { id: 'kpr-bank', label: 'Pengajuan Bank', view: 'kpr_bank', icon: 'receipt' },
  transaksi: { id: 'transaksi', label: 'Tagihan & Pembayaran', view: 'transaksi', icon: 'receipt' },
  komisi: { id: 'komisi', label: 'Komisi', view: 'komisi', icon: 'receipt' },
  controlTower: { id: 'control-tower', label: 'Ringkasan Semua Proyek', view: 'control_tower', icon: 'chart' },
  pricelist: { id: 'pricelist', label: 'Pricelist Mitra', view: 'pricelist', icon: 'package' },
  portal: { id: 'portal', label: 'Portal Mitra', view: 'dashboard', icon: 'home' },
  portalReferral: { id: 'portal-referral', label: 'Portal Referral', view: 'dashboard', icon: 'home' },
  portalClip: { id: 'portal-clip', label: 'Portal Clipper', view: 'dashboard', icon: 'home' },
  portalLahan: { id: 'portal-lahan', label: 'Portal Pemilik Lahan', view: 'dashboard', icon: 'home' },
  campaign: { id: 'campaign', label: 'Kampanye Iklan', view: 'dashboard', icon: 'chart' },
  brosur: { id: 'brosur', label: 'Brosur & Promo', view: 'kb', icon: 'database' },
  keunggulan: { id: 'keunggulan', label: 'Surat Cinta', view: 'surat_cinta', icon: 'book' },
  tenant: { id: 'tenant', label: 'Proyek & Tenant', view: 'control_tower', icon: 'layers' },
};

// Maksimal 4-5 entri utama per peran di Tampilan Sederhana; sisanya di "Lainnya".
export function getUxNavForRole(role: string): UxRoleNav {
  switch (role) {
    case 'SE':
      return {
        main: [ITEM.today, ITEM.attendance, ITEM.leads, ITEM.reports],
        more: [ITEM.contentBank, ITEM.product, ITEM.referral, ITEM.guide, ITEM.settings],
      };
    case 'TL':
      return {
        main: [ITEM.today, ITEM.attendance, ITEM.team, ITEM.leadsTeam],
        more: [ITEM.contentBank, ITEM.reports, ITEM.approvals, ITEM.product, ITEM.settings],
      };
    case 'SM':
    case 'SALES_MANAGER':
      return {
        main: [ITEM.dasborSm, ITEM.teamSm, ITEM.komisi, ITEM.reportsSm],
        more: [ITEM.contentBank, ITEM.leadsTeam, ITEM.approvals, ITEM.product, ITEM.files, ITEM.kso, ITEM.settings],
      };
    case 'ADMIN':
      return {
        main: [ITEM.today, ITEM.files, ITEM.payments, ITEM.units, ITEM.users],
        more: [ITEM.contentBank, ITEM.approvals, ITEM.kso, ITEM.product, ITEM.partner, ITEM.vault, ITEM.kprBank, ITEM.controlTower, ITEM.settings],
      };
    case 'IT':
      return {
        main: [ITEM.itDashboard, ITEM.users, ITEM.transaksi, ITEM.leads],
        more: [ITEM.today, ITEM.units, ITEM.approvals, ITEM.settings, ITEM.guide],
      };
    case 'DIREKSI':
      return {
        main: [ITEM.today, ITEM.files, ITEM.payments, ITEM.units, ITEM.users],
        more: [ITEM.contentBank, ITEM.approvals, ITEM.kso, ITEM.product, ITEM.controlTower, ITEM.partner, ITEM.vault, ITEM.settings],
      };
    case 'DIGITAL_MARKETING':
      return {
        main: [ITEM.socialAnalytics, ITEM.contentBank],
        more: [],
      };
    case 'SALES_PARTNER':
      return {
        main: [ITEM.today, ITEM.portal, ITEM.leads, ITEM.pricelist, ITEM.brosur, ITEM.keunggulan],
        more: [ITEM.guide, ITEM.settings],
      };
    case 'REFERRAL_PARTNER':
      return {
        main: [ITEM.today, ITEM.portalReferral, ITEM.brosur, ITEM.pricelist, ITEM.keunggulan, ITEM.guide],
        more: [],
      };
    case 'CLIPPER':
      return {
        main: [ITEM.today, ITEM.portalClip, ITEM.brosur, ITEM.keunggulan, ITEM.guide],
        more: [],
      };
    case 'LANDOWNER':
      return {
        main: [ITEM.today, ITEM.portalLahan, ITEM.brosur, ITEM.guide],
        more: [],
      };
    case 'SUPERADMIN':
    case 'SUPERADMIN_IT':
      return {
        main: [ITEM.today, ITEM.tenant, ITEM.users, ITEM.approvals, ITEM.settings],
        more: [ITEM.kso, ITEM.product, ITEM.files, ITEM.partner, ITEM.pricelist, ITEM.guide],
      };
    default:
      return {
        main: [ITEM.today, ITEM.leads, ITEM.guide],
        more: [ITEM.kb, ITEM.product, ITEM.settings],
      };
  }
}

// Peran yang memakai tata letak sederhana pada fase ini.
export const SIMPLE_LAYOUT_ROLES = [
  'SE',
  'TL',
  'SM',
  'SALES_MANAGER',
  'ADMIN',
  'DIREKSI',
  'IT',
  'DIGITAL_MARKETING',
  'SALES_PARTNER',
  'REFERRAL_PARTNER',
  'LANDOWNER',
  'CLIPPER',
];
