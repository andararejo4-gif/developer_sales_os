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

  const isActive = (item: UxNavItem) =>
    item.view === activeView && (!item.tab || !activeTab || item.tab === activeTab);

  const renderItem = (item: UxNavItem) => {
    const Icon = ICONS[item.icon] ?? Home;
    const active = isActive(item);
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
      <p className="px-3.5 pb-1 text-xs font-bold uppercase tracking-wider text-warmmuted">
        Menu Utama
      </p>
      {nav.main.map(renderItem)}

      {nav.more.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((prev) => !prev)}
            className="w-full flex items-center justify-between min-h-[44px] px-3.5 rounded-xl text-xs font-extrabold uppercase tracking-wider text-warmmuted hover:bg-sandstone hover:text-espresso cursor-pointer"
          >
            <span>Lainnya</span>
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
            className="w-full flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl text-sm font-extrabold text-terracotta bg-amber-500/10 border border-amber-300/60 cursor-pointer"
            title="Panel Superadmin Multi-Tenant"
          >
            <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
            <span>Panel Superadmin</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAdvanced}
          className="w-full flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl text-sm font-semibold text-warmmuted hover:bg-sandstone hover:text-espresso cursor-pointer"
          title="Buka Tampilan Lengkap (Mode Lanjutan)"
        >
          <Settings className="size-4 shrink-0" aria-hidden="true" />
          <span>Mode Lanjutan</span>
        </button>
      </div>
    </nav>
  );
}
