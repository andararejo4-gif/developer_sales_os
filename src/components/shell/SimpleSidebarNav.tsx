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
        onClick={() => onNavigate(item.view, item.tab)}
        className={`w-full flex items-center gap-3 h-10 px-3.5 rounded-xl text-xs text-left transition-colors cursor-pointer ${
          active ? 'bg-amber-50 text-terracotta font-bold' : 'text-warmmuted font-medium hover:bg-sandstone hover:text-espresso'
        }`}
      >
        <Icon className="size-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <nav className="space-y-1">
      {nav.main.map(renderItem)}

      {nav.more.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            className="w-full flex items-center justify-between h-9 px-3.5 rounded-xl text-[11px] font-bold uppercase tracking-wider text-warmmuted hover:bg-sandstone cursor-pointer"
          >
            <span>Lainnya</span>
            <ChevronDown className={`size-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
          </button>
          {moreOpen && <div className="mt-1 space-y-1">{nav.more.map(renderItem)}</div>}
        </div>
      )}

      <div className="pt-2 mt-2 border-t border-warmborder space-y-1">
        {onOpenSuperAdmin && (
          <button
            type="button"
            onClick={onOpenSuperAdmin}
            className="w-full flex items-center gap-2 h-9 px-3.5 rounded-xl text-[11px] font-extrabold text-terracotta bg-amber-500/10 border border-amber-300/60 cursor-pointer"
            title="Panel Superadmin Multi-Tenant"
          >
            <ShieldCheck className="size-3.5 shrink-0" />
            <span>Panel Superadmin</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAdvanced}
          className="w-full flex items-center gap-2 h-9 px-3.5 rounded-xl text-[11px] font-semibold text-warmmuted hover:bg-sandstone hover:text-espresso cursor-pointer"
          title="Tampilkan semua menu lama (istilah teknis)"
        >
          <Settings className="size-3.5 shrink-0" />
          <span>Mode Lanjutan</span>
        </button>
      </div>
    </nav>
  );
}
