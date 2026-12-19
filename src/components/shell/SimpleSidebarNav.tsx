import { useState } from 'react';
import type { ComponentType } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Database,
  FolderOpen,
  HeartHandshake,
  Home,
  Layers,
  MapPin,
  Package,
  ReceiptText,
  Settings,
  Share2,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getUxNavForRole, type UxNavIcon, type UxNavItem } from '../../lib/ux/nav-config';
import type { DashboardView } from '../../lib/navigation/router';

const ICONS: Record<UxNavIcon, ComponentType<{ className?: string }>> = {
  home: Home,
  users: Users,
  layers: Layers,
  handshake: HeartHandshake,
  book: BookOpen,
  check: CheckCircle2,
  folder: FolderOpen,
  package: Package,
  settings: Settings,
  map: MapPin,
  calendar: Calendar,
  database: Database,
  chart: TrendingUp,
  receipt: ReceiptText,
  link: Share2,
};

interface SimpleSidebarNavProps {
  role: string;
  activeView: DashboardView;
  activeTab?: string;
  onNavigate: (view: DashboardView, tab?: string) => void;
  onOpenAdvanced: () => void;
  onOpenSuperAdmin?: () => void;
}

export function SimpleSidebarNav({
  role,
  activeView,
  activeTab,
  onNavigate,
  onOpenAdvanced,
  onOpenSuperAdmin,
}: SimpleSidebarNavProps) {
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const nav = getUxNavForRole(role);

  const isSe = role === 'SE';

  const isActive = (item: UxNavItem) =>
    item.view === activeView && (!item.tab || !activeTab || item.tab === activeTab);

  const shortLabel = (label: string) => {
    const map: Record<string, string> = {
      Beranda: 'Beranda',
      Absen: 'Absen',
      Pipeline: 'Pipeline',
      'KPI & Laporan': 'Laporan',
      'Bank Konten': 'Konten',
      'Produk & Harga': 'Produk',
      'Link & Mitra': 'Referral',
      Panduan: 'Panduan',
      Pengaturan: 'Atur',
    };
    return map[label] || label.split(' ')[0];
  };

  const renderItem = (item: UxNavItem) => {
    const Icon = ICONS[item.icon] ?? Home;
    const active = isActive(item);
    if (isSe) {
      return (
        <button
          key={item.id}
          type="button"
          aria-current={active ? 'page' : undefined}
          aria-label={item.label}
          title={item.label}
          onClick={() => onNavigate(item.view, item.tab)}
          className={`group w-full flex flex-col lg:flex-row items-center lg:gap-3 gap-1 min-h-[48px] py-1.5 lg:py-0 lg:px-4 rounded-2xl lg:rounded-full text-center lg:text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
            active
              ? 'lg:bg-[#C6F3D5] lg:text-[#0E291A] lg:font-extrabold dark:lg:bg-[#225438] dark:lg:text-[#ECFDF3]'
              : 'lg:text-[#2D4F3B] lg:font-semibold lg:hover:bg-[#143321]/7 lg:hover:text-[#0E291A] dark:lg:text-[#A8C4B2] dark:lg:hover:bg-white/5'
          }`}
        >
          <span
            className={`flex h-8 w-14 lg:h-auto lg:w-auto items-center justify-center rounded-full transition-colors ${
              active
                ? 'bg-[#C6F3D5] text-[#0E291A] lg:bg-transparent dark:bg-[#225438] dark:text-[#ECFDF3]'
                : 'text-[#2D4F3B] group-hover:bg-[#143321]/8 lg:group-hover:bg-transparent dark:text-[#A8C4B2]'
            }`}
          >
            <Icon className="size-5 shrink-0" aria-hidden="true" />
          </span>
          <span
            className={`text-[11px] lg:text-sm leading-tight truncate max-w-full ${
              active ? 'font-extrabold text-[#0E291A] dark:text-[#ECFDF3]' : 'font-medium lg:font-semibold'
            }`}
          >
            <span className="lg:hidden">{shortLabel(item.label)}</span>
            <span className="hidden lg:inline">{item.label}</span>
          </span>
        </button>
      );
    }
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => onNavigate(item.view, item.tab)}
        className={`w-full flex items-center gap-3 min-h-[48px] px-3.5 rounded-xl text-sm text-left transition-colors cursor-pointer border-l-4 ${
          active
            ? 'border-terracotta bg-amber-50 text-terracotta font-extrabold'
            : 'border-transparent text-espresso/80 font-semibold hover:bg-sandstone hover:text-espresso'
        }`}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <nav aria-label="Navigasi Utama" className="space-y-1.5">
      <p className={`px-3.5 pb-1 text-xs font-bold uppercase tracking-wider text-warmmuted ${isSe ? 'hidden lg:block' : ''}`}>
        Menu Utama
      </p>
      {nav.main.map(renderItem)}

      {nav.more.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-label="Lainnya"
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`w-full flex items-center min-h-[44px] rounded-xl text-xs font-extrabold uppercase tracking-wider text-warmmuted hover:bg-sandstone hover:text-espresso cursor-pointer ${
              isSe ? 'justify-center lg:justify-between px-1 lg:px-4' : 'justify-between px-3.5'
            }`}
          >
            <span className={isSe ? 'hidden lg:inline' : ''}>Lainnya</span>
            <ChevronDown className={`size-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {moreOpen && <div className="mt-1 space-y-1">{nav.more.map(renderItem)}</div>}
        </div>
      )}

      <div className="pt-3 mt-3 border-t border-warmborder space-y-1.5">
        {onOpenSuperAdmin && (
          <button
            type="button"
            onClick={onOpenSuperAdmin}
            aria-label="Panel Superadmin"
            className={`w-full flex items-center gap-2.5 min-h-[44px] rounded-xl text-sm font-extrabold text-terracotta bg-amber-500/10 border border-amber-300/60 cursor-pointer ${
              isSe ? 'justify-center lg:justify-start px-2 lg:px-3.5' : 'px-3.5'
            }`}
            title="Panel Superadmin Multi-Tenant"
          >
            <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
            <span className={isSe ? 'hidden lg:inline' : ''}>Panel Superadmin</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAdvanced}
          aria-label="Mode Lanjutan"
          className={`w-full flex items-center gap-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-warmmuted hover:bg-sandstone hover:text-espresso cursor-pointer ${
            isSe ? 'justify-center lg:justify-start px-2 lg:px-4' : 'px-3.5'
          }`}
          title="Buka Tampilan Lengkap (Mode Lanjutan)"
        >
          <Settings className="size-4 shrink-0" aria-hidden="true" />
          <span className={isSe ? 'hidden lg:inline' : ''}>Mode Lanjutan</span>
        </button>
      </div>
    </nav>
  );
}
