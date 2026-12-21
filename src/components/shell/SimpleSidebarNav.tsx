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
import { ThreeMenuIcon3D } from '../se/ThreeMenuIcons3D';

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
  collapsed?: boolean;
  onNavigate: (view: DashboardView, tab?: string) => void;
  onOpenAdvanced: () => void;
  onOpenSuperAdmin?: () => void;
}

export function SimpleSidebarNav({
  role,
  activeView,
  activeTab,
  collapsed = false,
  onNavigate,
  onOpenAdvanced,
  onOpenSuperAdmin,
}: SimpleSidebarNavProps) {
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const nav = getUxNavForRole(role);

  const isActive = (item: UxNavItem) =>
    item.view === activeView && (!item.tab || !activeTab || item.tab === activeTab);

  const renderItem = (item: UxNavItem, branchDotColor?: string) => {
    const Icon = ICONS[item.icon] ?? Home;
    const active = isActive(item);
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        aria-label={item.label}
        data-tooltip={item.label}
        title={collapsed ? undefined : item.label}
        onClick={() => onNavigate(item.view, item.tab)}
        className={`group w-full flex items-center min-h-[44px] rounded-2xl text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${
          active
            ? 'text-[#0B2918] font-extrabold dark:text-[#ECFDF3]'
            : 'text-[#1E4730] font-semibold hover:text-[#0B2918] dark:text-[#A8C4B2] dark:hover:text-[#ECFDF3]'
        }`}
      >
        <span className="glassy-icon-wrap flex items-center justify-center rounded-full shrink-0">
          {branchDotColor && !collapsed ? (
            <span className={`size-2 rounded-full ${branchDotColor} shadow-xs`} aria-hidden="true" />
          ) : (
            <ThreeMenuIcon3D
              name={item.label || item.icon}
              className="size-[25px] shrink-0"
              fallback={<Icon className="size-[19px] shrink-0" aria-hidden="true" />}
            />
          )}
        </span>
        <span className="text-[13.5px] leading-tight truncate max-w-full pr-2">
          {item.label}
        </span>
      </button>
    );
  };

  const branchColors = [
    'bg-emerald-500',
    'bg-teal-500',
    'bg-lime-500',
    'bg-green-600',
  ];

  return (
    <nav aria-label="Navigasi Utama" className="space-y-1">
      <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#1f5135]/70 dark:text-[#86efac]/70">
        Menu Utama
      </p>
      {nav.main.map((item) => renderItem(item))}

      {nav.more.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-label="Lainnya"
            data-tooltip="Lainnya"
            onClick={() => setMoreOpen((prev) => !prev)}
            className="w-full flex items-center min-h-[44px] rounded-2xl text-xs font-extrabold uppercase tracking-wider text-[#1f5135]/80 dark:text-[#a8c4b2] hover:text-espresso cursor-pointer"
          >
            <span className="glassy-icon-wrap flex items-center justify-center shrink-0">
              <ThreeMenuIcon3D
                name="lainnya"
                className="size-[24px] shrink-0"
                fallback={<Layers className="size-[18px] shrink-0" aria-hidden="true" />}
              />
            </span>
            <span className="flex-1 text-left">Lainnya</span>
            <ChevronDown
              className={`size-4 mr-1 shrink-0 transition-transform duration-300 ${moreOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          <div className="glassy-accordion" data-open={moreOpen ? 'true' : 'false'}>
            <div className="glassy-accordion-inner">
              <div className="mt-1 space-y-1 glassy-tree-branch">
                {nav.more.map((item, idx) => renderItem(item, branchColors[idx % branchColors.length]))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="pt-2.5 mt-2.5 border-t border-warmborder/70 space-y-1">
        {onOpenSuperAdmin && (
          <button
            type="button"
            onClick={onOpenSuperAdmin}
            aria-label="Panel Superadmin"
            data-tooltip="Panel Superadmin"
            className="w-full flex items-center min-h-[44px] rounded-2xl text-[13px] font-extrabold text-terracotta cursor-pointer"
            title={collapsed ? undefined : 'Panel Superadmin Multi-Tenant'}
          >
            <span className="glassy-icon-wrap flex items-center justify-center shrink-0">
              <ThreeMenuIcon3D
                name="superadmin"
                className="size-[24px] shrink-0"
                fallback={<ShieldCheck className="size-[19px] shrink-0" aria-hidden="true" />}
              />
            </span>
            <span className="truncate">Panel Superadmin</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAdvanced}
          aria-label="Mode Lanjutan"
          data-tooltip="Mode Lanjutan"
          className="w-full flex items-center min-h-[44px] rounded-2xl text-[13px] font-semibold text-[#1f5135]/85 dark:text-[#a8c4b2] hover:text-espresso cursor-pointer"
          title={collapsed ? undefined : 'Buka Tampilan Lengkap (Mode Lanjutan)'}
        >
          <span className="glassy-icon-wrap flex items-center justify-center shrink-0">
            <ThreeMenuIcon3D
              name="settings"
              className="size-[24px] shrink-0"
              fallback={<Settings className="size-[19px] shrink-0" aria-hidden="true" />}
            />
          </span>
          <span className="truncate">Mode Lanjutan</span>
        </button>
      </div>
    </nav>
  );
}
