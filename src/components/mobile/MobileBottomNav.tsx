import React from 'react';
import {
  LayoutDashboard,
  Layers,
  Compass,
  Users,
  LayoutGrid,
  MapPin,
  PhoneCall,
  Database,
  HeartHandshake,
  ReceiptText,
  Camera,
  TrendingUp,
  FolderOpen,
} from 'lucide-react';
import { SeNavIcon } from '../se/SeMenuIcons';

export type MobileNavTab =
  | 'dashboard'
  | 'today'
  | 'jalur'
  | 'riset'
  | 'pipeline'
  | 'rute'
  | 'lapangan'
  | 'kinerja_se'
  | 'komisi'
  | 'kalender'
  | 'kb'
  | 'surat_cinta'
  | 'pricelist'
  | 'unit_park'
  | 'it_hierarchy'
  | 'org_users'
  | 'superadmin_panel'
  | 'control_tower'
  | 'lainnya';

interface MobileBottomNavProps {
  activeTab: MobileNavTab;
  isMoreOpen: boolean;
  isOtherViewActive?: boolean;
  role?: string;
  simpleMode?: boolean;
  onSelectTab: (tab: MobileNavTab) => void;
}

const DEFAULT_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'jalur', label: 'Jalur Proyek', icon: Layers },
  { id: 'riset', label: 'Riset Pasar', icon: Compass },
  { id: 'pipeline', label: 'Pipeline', icon: Users },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const SE_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pipeline', label: 'Pipeline', icon: Users },
  { id: 'rute', label: 'Rute', icon: MapPin },
  { id: 'lapangan', label: 'Absen & Call', icon: PhoneCall },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const SE_SIMPLE_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Beranda', icon: LayoutDashboard },
  { id: 'lapangan', label: 'Absen', icon: Camera },
  { id: 'pipeline', label: 'Pipeline', icon: Users },
  { id: 'kinerja_se', label: 'Laporan', icon: TrendingUp },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const TL_SIMPLE_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Beranda', icon: LayoutDashboard },
  { id: 'lapangan', label: 'Absen', icon: Camera },
  { id: 'kinerja_se', label: 'Tim', icon: TrendingUp },
  { id: 'pipeline', label: 'Pipeline', icon: Users },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const SM_SIMPLE_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Dasbor', icon: LayoutDashboard },
  { id: 'kinerja_se', label: 'Tim', icon: Users },
  { id: 'komisi', label: 'Komisi', icon: ReceiptText },
  { id: 'pipeline', label: 'Pipeline', icon: TrendingUp },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const DM_SIMPLE_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Analitik', icon: TrendingUp },
  { id: 'kalender', label: 'Bank Konten', icon: FolderOpen },
];

const SALES_PARTNER_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'kb', label: 'Brosur', icon: Database },
  { id: 'surat_cinta', label: 'Surat Cinta', icon: HeartHandshake },
  { id: 'pipeline', label: 'Pipeline', icon: Users },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const PARTNER_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'kb', label: 'Brosur', icon: Database },
  { id: 'pricelist', label: 'Pricelist', icon: ReceiptText },
  { id: 'surat_cinta', label: 'Surat Cinta', icon: HeartHandshake },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const SUPERADMIN_IT_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'it_hierarchy', label: 'Hierarki', icon: Layers },
  { id: 'org_users', label: 'Buat Akun', icon: Users },
  { id: 'superadmin_panel', label: 'Multi-Tenant', icon: FolderOpen },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const SUPERADMIN_NAV_ITEMS: {
  id: MobileNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'control_tower', label: 'Proyek', icon: TrendingUp },
  { id: 'superadmin_panel', label: 'Multi-Tenant', icon: FolderOpen },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
];

const SIMPLE_NAV_BY_ROLE: Record<string, { id: MobileNavTab; label: string; icon: React.ComponentType<{ className?: string }> }[]> = {
  SE: SE_SIMPLE_NAV_ITEMS,
  TL: TL_SIMPLE_NAV_ITEMS,
  SM: SM_SIMPLE_NAV_ITEMS,
  SALES_MANAGER: SM_SIMPLE_NAV_ITEMS,
  DIGITAL_MARKETING: DM_SIMPLE_NAV_ITEMS,
  SALES_PARTNER: [
    { id: 'today', label: 'Hari Ini', icon: LayoutDashboard },
    { id: 'pipeline', label: 'Lead', icon: Users },
    { id: 'kb', label: 'Brosur', icon: Database },
    { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
  ],
  REFERRAL_PARTNER: [
    { id: 'today', label: 'Hari Ini', icon: LayoutDashboard },
    { id: 'kb', label: 'Brosur', icon: Database },
    { id: 'surat_cinta', label: 'Surat Cinta', icon: HeartHandshake },
    { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
  ],
  CLIPPER: [
    { id: 'today', label: 'Hari Ini', icon: LayoutDashboard },
    { id: 'kb', label: 'Brosur', icon: Database },
    { id: 'surat_cinta', label: 'Surat Cinta', icon: HeartHandshake },
    { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
  ],
  LANDOWNER: [
    { id: 'today', label: 'Hari Ini', icon: LayoutDashboard },
    { id: 'kb', label: 'Brosur', icon: Database },
    { id: 'surat_cinta', label: 'Surat Cinta', icon: HeartHandshake },
    { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
  ],
  ADMIN: [
    { id: 'today', label: 'Hari Ini', icon: LayoutDashboard },
    { id: 'pricelist', label: 'Pricelist', icon: ReceiptText },
    { id: 'kb', label: 'Brosur', icon: Database },
    { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid },
  ],
};
SIMPLE_NAV_BY_ROLE.IT = SIMPLE_NAV_BY_ROLE.ADMIN;
SIMPLE_NAV_BY_ROLE.DIREKSI = SIMPLE_NAV_BY_ROLE.ADMIN;
SIMPLE_NAV_BY_ROLE.SUPERADMIN = SIMPLE_NAV_BY_ROLE.ADMIN;
SIMPLE_NAV_BY_ROLE.SUPERADMIN_IT = SIMPLE_NAV_BY_ROLE.ADMIN;

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  isMoreOpen,
  isOtherViewActive = false,
  role,
  simpleMode = false,
  onSelectTab,
}) => {
  const forestRoleTheme = true;
  const navItems = simpleMode
    ? SIMPLE_NAV_BY_ROLE[role || ''] || SE_SIMPLE_NAV_ITEMS
    : role === 'SUPERADMIN_IT'
    ? SUPERADMIN_IT_NAV_ITEMS
    : role === 'SUPERADMIN'
    ? SUPERADMIN_NAV_ITEMS
    : role === 'SE'
    ? SE_NAV_ITEMS
    : role === 'SALES_PARTNER'
    ? SALES_PARTNER_NAV_ITEMS
    : role === 'REFERRAL_PARTNER' || role === 'CLIPPER'
    ? PARTNER_NAV_ITEMS
    : DEFAULT_NAV_ITEMS;
  const gridColsClass =
    navItems.length === 2
      ? 'grid-cols-2'
      : navItems.length === 3
      ? 'grid-cols-3'
      : navItems.length === 4
      ? 'grid-cols-4'
      : 'grid-cols-5';
  return (
    <nav
      aria-label="Navigasi Bawah Mobile"
      className={`fixed inset-x-0 bottom-0 z-30 md:hidden border-t pb-[calc(0.45rem+env(safe-area-inset-bottom))] ${
        forestRoleTheme
          ? 'se-glass-bar pt-1.5 shadow-[0_-10px_28px_rgba(14,41,26,0.10)]'
          : 'bg-white border-warmborder'
      }`}
    >
      <div className={`grid ${gridColsClass} ${forestRoleTheme ? 'min-h-[58px]' : 'min-h-[64px]'} max-w-lg mx-auto px-1.5`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'lainnya'
              ? isMoreOpen || isOtherViewActive
              : !isMoreOpen && !isOtherViewActive && activeTab === item.id;

          if (forestRoleTheme) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive && item.id !== 'lainnya' ? 'page' : undefined}
                aria-expanded={item.id === 'lainnya' ? isMoreOpen : undefined}
                aria-controls={item.id === 'lainnya' ? 'mobile-more-sheet' : undefined}
                className="group flex flex-col items-center justify-center gap-1 min-h-[52px] min-w-[48px] px-0.5 rounded-2xl transition active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
              >
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-200 ${
                    isActive
                      ? 'bg-[#C6F3D5] text-[#0E291A] dark:bg-[#225438] dark:text-[#ECFDF3]'
                      : 'text-[#355943] group-active:bg-[#143321]/10 dark:text-[#A8C4B2]'
                  }`}
                >
                  <SeNavIcon tab={item.id} active={isActive} className="size-[21px] shrink-0" />
                </span>
                <span
                  className={`text-[11px] leading-none tracking-tight truncate max-w-full ${
                    isActive
                      ? 'font-extrabold text-[#0E291A] dark:text-[#ECFDF3]'
                      : 'font-semibold text-[#3B5E49] dark:text-[#9CB4A3]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive && item.id !== 'lainnya' ? 'page' : undefined}
              aria-expanded={item.id === 'lainnya' ? isMoreOpen : undefined}
              aria-controls={item.id === 'lainnya' ? 'mobile-more-sheet' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[56px] min-w-[48px] px-1 transition-colors cursor-pointer active:bg-sandstone/70 ${
                isActive
                  ? 'text-terracotta font-extrabold'
                  : 'text-espresso/75 font-semibold hover:text-espresso'
              }`}
            >
              {/* Indikator aktif berbasis bentuk (garis atas 3px) */}
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-3 h-[3px] rounded-b-full transition-opacity ${
                  isActive ? 'bg-terracotta opacity-100' : 'opacity-0'
                }`}
              />
              <Icon className={`size-5 shrink-0 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} aria-hidden="true" />
              <span className="text-xs leading-tight tracking-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
