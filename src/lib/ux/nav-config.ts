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
  today: { id: 'today', label: 'Hari Ini', view: 'today', icon: 'home' },
  leads: { id: 'leads', label: 'Lead', view: 'pipeline', icon: 'users' },
  leadsTeam: { id: 'leads-team', label: 'Lead Tim', view: 'pipeline', icon: 'users' },
  product: { id: 'product', label: 'Produk & Harga', view: 'product', icon: 'package' },
  files: { id: 'files', label: 'Berkas & Pembayaran', view: 'files', icon: 'folder' },
  approvals: { id: 'approvals', label: 'Persetujuan', view: 'approvals', icon: 'check' },
  team: { id: 'team', label: 'Kinerja Tim', view: 'kinerja_se', icon: 'chart' },
  guide: { id: 'guide', label: 'Panduan', view: 'guide', icon: 'book' },
  settings: { id: 'settings', label: 'Pengaturan', view: 'settings', icon: 'settings' },
  users: { id: 'users', label: 'Pengguna', view: 'org_users', icon: 'users' },
  units: { id: 'units', label: 'Unit', view: 'unit_park', icon: 'layers' },
  partner: { id: 'partner', label: 'Mitra', view: 'referral', icon: 'handshake' },
  referral: { id: 'referral', label: 'Link & Mitra', view: 'referral', icon: 'link' },
  payments: { id: 'payments', label: 'Pembayaran', view: 'files', tab: 'pembayaran', icon: 'receipt' },
  reports: { id: 'reports', label: 'Laporan Harian', view: 'kinerja_se', icon: 'chart' },
  route: { id: 'route', label: 'Rute Harian', view: 'rute', icon: 'map' },
  attendance: { id: 'attendance', label: 'Absen & GPS', view: 'lapangan', icon: 'map' },
  kb: { id: 'kb', label: 'Panduan Produk (KB)', view: 'kb', icon: 'database' },
  calendar: { id: 'calendar', label: 'Kalender Konten', view: 'kalender', icon: 'calendar' },
  playbook: { id: 'playbook', label: 'Playbook', view: 'playbook', icon: 'book' },
  kso: { id: 'kso', label: 'KSO Pemilik Lahan', view: 'kso', icon: 'handshake', advanced: true },
  vault: { id: 'vault', label: 'Berkas Pembeli', view: 'vault', icon: 'folder' },
  kprBank: { id: 'kpr-bank', label: 'Pengajuan Bank', view: 'kpr_bank', icon: 'receipt' },
  transaksi: { id: 'transaksi', label: 'Tagihan & Pembayaran', view: 'transaksi', icon: 'receipt' },
  komisi: { id: 'komisi', label: 'Aturan Komisi', view: 'komisi', icon: 'settings' },
  controlTower: { id: 'control-tower', label: 'Ringkasan Semua Proyek', view: 'control_tower', icon: 'chart' },
  pricelist: { id: 'pricelist', label: 'Pricelist Mitra', view: 'pricelist', icon: 'package' },
  portal: { id: 'portal', label: 'Portal Mitra', view: 'dashboard', icon: 'home' },
  portalReferral: { id: 'portal-referral', label: 'Portal Referral', view: 'dashboard', icon: 'home' },
  portalClip: { id: 'portal-clip', label: 'Portal Clipper', view: 'dashboard', icon: 'home' },
  portalLahan: { id: 'portal-lahan', label: 'Portal Pemilik Lahan', view: 'dashboard', icon: 'home' },
  campaign: { id: 'campaign', label: 'Kampanye Iklan', view: 'dashboard', icon: 'chart' },
  brosur: { id: 'brosur', label: 'Brosur & Promo', view: 'kb', icon: 'database' },
  keunggulan: { id: 'keunggulan', label: '99 Keunggulan', view: 'surat_cinta', icon: 'book' },
  tenant: { id: 'tenant', label: 'Proyek & Tenant', view: 'control_tower', icon: 'layers' },
};

// Maksimal 6 entri utama per peran; sisanya di "Lainnya".
export function getUxNavForRole(role: string): UxRoleNav {
  switch (role) {
    case 'SE':
      return {
        main: [ITEM.today, ITEM.leads, ITEM.product, ITEM.referral, ITEM.guide],
        more: [ITEM.calendar, ITEM.playbook, ITEM.route, ITEM.attendance, ITEM.kb, ITEM.reports, ITEM.settings],
      };
    case 'TL':
      return {
        main: [ITEM.today, ITEM.leadsTeam, ITEM.approvals, ITEM.team, ITEM.guide],
        more: [ITEM.calendar, ITEM.playbook, ITEM.route, ITEM.reports, ITEM.kb, ITEM.settings],
      };
    case 'SM':
    case 'SALES_MANAGER':
      return {
        main: [ITEM.today, ITEM.team, ITEM.leads, ITEM.product, ITEM.files, ITEM.settings],
        more: [ITEM.approvals, ITEM.kso, ITEM.partner, ITEM.vault, ITEM.kprBank, ITEM.transaksi, ITEM.pricelist, ITEM.guide],
      };
    case 'ADMIN':
    case 'IT':
      return {
        main: [ITEM.today, ITEM.files, ITEM.payments, ITEM.units, ITEM.users, ITEM.settings],
        more: [ITEM.approvals, ITEM.kso, ITEM.product, ITEM.partner, ITEM.vault, ITEM.kprBank, ITEM.controlTower, ITEM.guide],
      };
    case 'DIREKSI':
      return {
        main: [ITEM.today, ITEM.files, ITEM.payments, ITEM.units, ITEM.users, ITEM.settings],
        more: [ITEM.approvals, ITEM.kso, ITEM.product, ITEM.controlTower, ITEM.partner, ITEM.vault, ITEM.guide],
      };
    case 'DIGITAL_MARKETING':
      return {
        main: [ITEM.today, ITEM.campaign, ITEM.leads, ITEM.calendar, ITEM.brosur, ITEM.settings],
        more: [ITEM.pricelist, ITEM.files, ITEM.product, ITEM.guide],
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
  'SUPERADMIN',
  'SUPERADMIN_IT',
];
