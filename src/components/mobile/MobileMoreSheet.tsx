import React, { useEffect, useRef } from 'react';
import {
  X,
  BookOpen,
  PhoneCall,
  Globe,
  Users,
  Percent,
  Database,
  HeartHandshake,
  ShieldCheck,
  Home,
  Building2,
  ShieldAlert,
  Clock,
  RefreshCw,
  CheckCircle2,
  FileText,
  Megaphone,
  MessageSquare,
  Sparkles,
  Cpu,
  TrendingUp,
  LogOut,
  ArrowLeft,
  ChevronRight,
  Award,
  FileCheck,
  Lock,
  Share2,
  Wrench,
  Landmark,
  ReceiptText,
} from 'lucide-react';
import type { RoleKey, UserProfile } from '../../data';
import type { CompanyProject } from '../../lib/projects/projects-data';
import { formatRoleDisplay } from '../../lib/ux/labels';
import { SeMoreIcon } from '../se/SeMenuIcons';
import { CustomDropdown } from '../ui/CustomDropdown';

export interface MobileMoreActions {
  onOpenTarget: () => void;
  onOpenCalendar: () => void;
  onOpenPlaybook: () => void;
  onOpenDailyRoute: () => void;
  onOpenFieldOps: () => void;
  onOpenWebsite: () => void;
  onOpenCrm: () => void;
  onOpenCommission: () => void;
  onOpenKb: () => void;
  onOpenLoveLetter: () => void;
  onOpenPricelist?: () => void;
  onOpenVault?: () => void;
  onOpenReferral?: () => void;
  onOpenGaransi?: () => void;
  onOpenKprBank?: () => void;
  onOpenKso?: () => void;
  onOpenControlTower?: () => void;
  onOpenSuperadmin: () => void;
  onOpenUnitPark?: () => void;
  onOpenKinerjaSe?: () => void;
  onOpenLaporan?: () => void;
  onOpenOrgUsers?: () => void;
  onGoHomepage: () => void;
  onLogout: () => void;
  onNavigateDashboardSection?: (sectionId: string) => void;
}

interface MobileMoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
  role: RoleKey;
  user: UserProfile;
  actions: MobileMoreActions;
  activeProjectId?: string;
  projects?: CompanyProject[];
  onSelectProject?: (projectId: string) => void;
}

interface SheetActionItem {
  label: string;
  subtitle?: string;
  href?: string;
  onClick?: () => void;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'terracotta' | 'olive' | 'amber' | 'espresso';
}

export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({
  isOpen,
  onClose,
  role,
  user,
  actions,
  activeProjectId,
  projects,
  onSelectProject,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isPlatformSuperadmin = role === 'SUPERADMIN' || role === 'SUPERADMIN_IT';
  const isSeMenu = true;

  const runAction = (fn?: () => void) => {
    onClose();
    if (fn) fn();
  };

  const roleSectionItems: Record<RoleKey, SheetActionItem[]> = {
    SE: [
      { label: 'Scorecard Bulanan', subtitle: '7 komponen berbobot Playbook §6.4', href: '#scorecard-bulanan', icon: Award },
      { label: 'Laporan Harian (13 Item)', subtitle: 'Realisasi harian SE Playbook §13.1', href: '#laporan-harian', icon: FileCheck },
    ],
    TL: [
      { label: 'Radar SLA <= 5 Menit', href: '#live-sla', icon: Clock },
      { label: 'Aturan Pool 72 Jam', href: '#aturan-72jam', icon: RefreshCw },
    ],
    SM: [
      { label: 'Kelola Unit Proyek', onClick: actions.onOpenUnitPark, href: '#master-unit', icon: Home },
      { label: 'Absen & Tim', onClick: actions.onOpenKinerjaSe, href: '#tim-se', icon: Users },
      { label: 'Laporan Kinerja Tim & SM', onClick: actions.onOpenLaporan, href: '#laporan', icon: TrendingUp },
    ],
    DIREKSI: [
      { label: 'Portofolio Proyek', href: '#portofolio-proyek', icon: Building2 },
      { label: 'Eskalasi Diskon & Refund', href: '#eskalasi-persetujuan', icon: ShieldAlert },
    ],
    ADMIN: [
      { label: 'Verifikasi Booking H+1', href: '#booking-pipeline', icon: CheckCircle2 },
      { label: 'Checklist KPR & Multi-Bank', href: '#dokumen-kpr', icon: FileText },
    ],
    KEUANGAN: [
      { label: 'Jadwal & Validasi Pembayaran', href: '#transaksi', icon: ReceiptText },
    ],
    BANK_STAFF: [
      { label: 'Dashboard Bank/BPR', href: '/bank', icon: Landmark },
    ],
    BANK_ADMIN: [
      { label: 'Dashboard Bank/BPR', href: '/bank', icon: Landmark },
    ],
    IT: [
      { label: 'Permission Fitur Pengguna', href: '#it-permissions', icon: ShieldCheck },
      { label: 'Knowledge AI Terpusat', href: '#it-knowledge', icon: Database },
      { label: 'Buat Akun & Daftar Mitra', onClick: actions.onOpenOrgUsers, href: '#org-users', icon: Users },
      { label: 'Migrasi Schema devos', href: '#db-schema', icon: Database },
      { label: 'Audit Trail Log 100%', href: '#audit-log', icon: ShieldCheck },
    ],
    DIGITAL_MARKETING: [
      { label: 'Kampanye & CPL Iklan', href: '#ad-campaigns', icon: Megaphone },
      { label: 'Umpan Balik Kualitas Lead', href: '#se-feedback', icon: MessageSquare },
      { label: 'AI Ad Optimizer', href: '#ai-ad-optimizer', icon: Sparkles },
    ],
    SUPERADMIN: [
      { label: 'Panel Superadmin Multi-Tenant', onClick: actions.onOpenSuperadmin, href: '#superadmin', icon: ShieldCheck },
      { label: 'Audit Konsumsi AI Platform', onClick: actions.onOpenSuperadmin, href: '#ai-audit', icon: Cpu },
    ],
    SUPERADMIN_IT: [
      { label: 'Hierarki Tenant & Support', subtitle: 'Inspeksi developer, proyek & bantuan akun', href: '#it-hierarchy', icon: Building2 },
      { label: 'Buat Akun & Daftar Mitra', subtitle: 'Kelola akun lintas developer / tenant', onClick: actions.onOpenOrgUsers, href: '#org-users', icon: Users },
      { label: 'Panel Superadmin Multi-Tenant', subtitle: 'Manajemen tenant & paket platform', onClick: actions.onOpenSuperadmin, href: '#superadmin', icon: ShieldCheck },
    ],
    REFERRAL_PARTNER: [
      { label: 'Pricelist Proyek', onClick: actions.onOpenPricelist, href: '#pricelist', icon: ReceiptText },
      { label: 'Materi Storytelling Unit', onClick: actions.onOpenLoveLetter, href: '#surat-cinta', icon: HeartHandshake },
      { label: 'Brosur & Materi Promo', onClick: actions.onOpenKb, href: '#kb', icon: Database },
    ],
    SALES_PARTNER: [
      { label: 'Pricelist Proyek', onClick: actions.onOpenPricelist, href: '#pricelist', icon: ReceiptText },
      { label: 'Brosur & Materi Promo', onClick: actions.onOpenKb, href: '#kb', icon: Database },
      { label: 'Keunggulan Unit', onClick: actions.onOpenLoveLetter, href: '#surat-cinta', icon: HeartHandshake },
      { label: 'Pipeline Lead', onClick: actions.onOpenCrm, href: '#pipeline', icon: Users },
    ],
    CLIPPER: [
      { label: 'Brosur & Materi Promo', onClick: actions.onOpenKb, href: '#kb', icon: Database },
      { label: 'Keunggulan Unit', onClick: actions.onOpenLoveLetter, href: '#surat-cinta', icon: HeartHandshake },
    ],
    LANDOWNER: [],
  };

  const seMenuItems: SheetActionItem[] = [
    { label: 'Bank Konten', subtitle: 'Kalender & materi siap posting', icon: Sparkles, onClick: actions.onOpenCalendar, tone: 'olive' },
    { label: 'Rute Harian', subtitle: 'Checklist lokasi & canvassing', icon: Clock, onClick: actions.onOpenDailyRoute, tone: 'terracotta' },
    { label: 'Playbook', subtitle: 'SOP, skrip & surat cinta', icon: BookOpen, onClick: actions.onOpenPlaybook, tone: 'terracotta' },
    { label: 'Absen & GPS', subtitle: 'Presensi foto & log panggilan', icon: PhoneCall, onClick: actions.onOpenFieldOps, tone: 'olive' },
    { label: 'Brosur & Simulasi', subtitle: 'Spesifikasi, harga & KPR', icon: Database, onClick: actions.onOpenKb, tone: 'olive' },
    { label: 'Pricelist', subtitle: 'Daftar harga unit aktif', icon: ReceiptText, onClick: actions.onOpenPricelist, tone: 'amber' },
    { label: 'Vault Pembeli', subtitle: 'Berkas terenkripsi AES-256', icon: Lock, onClick: actions.onOpenVault, tone: 'olive' },
    { label: 'Referral', subtitle: 'Link & reward Rp 5 Juta', icon: Share2, onClick: actions.onOpenReferral, tone: 'terracotta' },
    { label: 'Garansi Unit', subtitle: 'Klaim 100 hari & tiket', icon: Wrench, onClick: actions.onOpenGaransi, tone: 'amber' },
    { label: 'KPR Bank', subtitle: 'SLIK, appraisal & SP3K', icon: Building2, onClick: actions.onOpenKprBank, tone: 'olive' },
    { label: 'KSO Lahan', subtitle: 'Bagi hasil & progres unit', icon: Landmark, onClick: actions.onOpenKso, tone: 'terracotta' },
    { label: 'KPI & Laporan', subtitle: 'Scorecard & 13 item harian', icon: TrendingUp, onClick: actions.onOpenLaporan, tone: 'olive' },
  ];

  const isPlatformInternal = role === 'SUPERADMIN' || role === 'SUPERADMIN_IT';
  const defaultProjectMenuItems: SheetActionItem[] = [
    { label: 'Playbook Sales (SE/TL/SM)', subtitle: 'Playbook, surat cinta, riset, target, kalender & rute', icon: BookOpen, onClick: actions.onOpenPlaybook, tone: 'terracotta' },
    { label: 'Absen, GPS, Call & AI Guide', subtitle: 'Operasional lapangan harian', icon: PhoneCall, onClick: actions.onOpenFieldOps, tone: 'olive' },
    { label: 'Website Landing Page', subtitle: 'Pratinjau & kalkulator KPR', icon: Globe, onClick: actions.onOpenWebsite, tone: 'terracotta' },
    { label: 'CRM & Pipeline (7 Stage)', subtitle: 'Prospek aktif & jadwal follow-up', icon: Users, onClick: actions.onOpenCrm, tone: 'terracotta' },
    { label: 'Aturan Komisi Penjualan', subtitle: 'Skema pembagian komisi 100%', icon: Percent, onClick: actions.onOpenCommission, tone: 'olive' },
    { label: 'Materi, Brosur & Simulasi', subtitle: 'Fakta terverifikasi & kuis produk', icon: Database, onClick: actions.onOpenKb, tone: 'olive' },
    { label: 'Dokumen Vault Pembeli', subtitle: 'Semua berkas konsumen tersimpan terenkripsi AES-256', icon: Lock, onClick: actions.onOpenVault, tone: 'olive' },
    { label: 'Program Referral', subtitle: 'Pelacakan link referral & reward Rp 5 Juta', icon: Share2, onClick: actions.onOpenReferral, tone: 'terracotta' },
    { label: 'Komplain & Garansi Unit', subtitle: 'Klaim garansi 100 hari & tiket perbaikan', icon: Wrench, onClick: actions.onOpenGaransi, tone: 'amber' },
    { label: 'Pantau Proses KPR Bank', subtitle: 'Status SLIK, appraisal & SP3K bank mitra', icon: Building2, onClick: actions.onOpenKprBank, tone: 'olive' },
    { label: 'KSO Pemilik Lahan', subtitle: 'Akun pemilik lahan, skema bagi hasil & progres unit', icon: Landmark, onClick: actions.onOpenKso, tone: 'terracotta' },
  ];

  const isExternalPartner =
    role === 'SALES_PARTNER' || role === 'REFERRAL_PARTNER' || role === 'CLIPPER';

  const projectMenuItems: SheetActionItem[] =
    role === 'SE'
      ? seMenuItems
      : role === 'DIREKSI' || isPlatformInternal || isExternalPartner
      ? []
      : defaultProjectMenuItems;

  if (isPlatformInternal) {
    projectMenuItems.push({
      label: 'Panel Superadmin Multi-Tenant',
      subtitle: 'Kelola tenant, AI token & kurasi',
      icon: ShieldCheck,
      onClick: actions.onOpenSuperadmin,
      tone: 'amber',
    });
  }
  if (actions.onOpenKso && role === 'DIREKSI') {
    projectMenuItems.push({
      label: 'KSO Pemilik Lahan',
      subtitle: 'Akun pemilik lahan, skema bagi hasil & progres unit',
      icon: Landmark,
      onClick: actions.onOpenKso,
      tone: 'terracotta',
    });
  }

  const iconToneClass = (tone?: SheetActionItem['tone']) => {
    if (tone === 'olive') return 'bg-lime-100 text-olive';
    if (tone === 'amber') return 'bg-amber-100 text-amber-700';
    if (tone === 'espresso') return 'bg-sandstone text-espresso';
    return 'bg-amber-50 text-terracotta';
  };

  return (
    <div
      id="mobile-more-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Menu Lainnya"
      className="fixed inset-0 z-50 md:hidden flex flex-col justify-end"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 transition-opacity ${
          isSeMenu ? 'bg-[#0E291A]/48' : 'bg-espresso/60'
        }`}
      />

      {/* Bottom-to-Top Sheet (Nexa mint gradient 2-col grid for SE) */}
      <div
        className={`relative z-10 w-full flex flex-col overflow-hidden ${
          isSeMenu
            ? 'h-[74dvh] max-h-[80dvh] rounded-t-[32px] se-more-sheet-surface se-sheet-up shadow-[0_-18px_48px_rgba(14,41,26,0.22)] border-t border-[#143321]/10'
            : 'h-[92dvh] bg-white rounded-t-3xl border-t border-warmborder animate-in slide-in-from-bottom duration-200'
        }`}
      >
        {/* Handle & Header */}
        <div
          className={`shrink-0 pt-2.5 pb-3 px-5 ${
            isSeMenu
              ? 'border-b border-[#143321]/8 bg-white/80'
              : 'border-b border-warmborder bg-white'
          }`}
        >
          <div
            className={`w-12 h-1.5 rounded-full mx-auto mb-3 ${
              isSeMenu ? 'bg-[#143321]/18' : 'bg-warmborder'
            }`}
            aria-hidden="true"
          />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2
                className={`font-extrabold truncate ${
                  isSeMenu ? 'se-display text-lg text-espresso tracking-tight' : 'text-base text-espresso'
                }`}
              >
                Menu Lainnya
              </h2>
              <p className="text-xs text-warmmuted truncate">
                {user.name} · {user.roleLabel}
              </p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup menu lainnya"
              className={`size-11 flex items-center justify-center shrink-0 cursor-pointer transition active:scale-95 ${
                isSeMenu
                  ? 'rounded-full bg-[#EBF4EE] text-[#143321] hover:bg-[#DCFCE7] dark:bg-[#1E3528] dark:text-[#EDF5EE]'
                  : 'rounded-xl bg-sandstone hover:bg-warmborder text-espresso'
              }`}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          {/* Universal Project Selector Mobile (Disembunyikan untuk SE & Superadmin Platform) */}
          {!isPlatformSuperadmin && role !== 'SE' && projects && projects.length > 0 && onSelectProject ? (
            <div className="p-3 rounded-2xl bg-sandstone border border-warmborder">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-warmmuted mb-1.5">
                Pilih Proyek Aktif
              </label>
              <CustomDropdown
                ariaLabel="Pilih Proyek Aktif Mobile"
                value={activeProjectId || ''}
                onChange={(val) => onSelectProject(val)}
                icon={<Building2 className="size-4" aria-hidden="true" />}
                options={projects.map((proj) => ({
                  value: proj.id,
                  label: proj.nama,
                  sublabel: proj.tipe,
                }))}
              />
            </div>
          ) : isPlatformSuperadmin ? (
            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-terracotta">
                  Cakupan Akses
                </span>
                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-terracotta text-white">
                  Global Core
                </span>
              </div>
              <p className="text-xs font-bold text-espresso flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>Lintas Seluruh Developer &amp; Proyek</span>
              </p>
            </div>
          ) : null}

          {/* Bagian 1: Bagian Halaman Role (disembunyikan untuk SE di Menu Lainnya) */}
          {role !== 'SE' && roleSectionItems[role].length > 0 && (
            <section>
              <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-warmmuted mb-2">
                Bagian Dashboard {formatRoleDisplay(role)}
              </p>
              <div className="space-y-2">
                {roleSectionItems[role].map((item) => {
                  const Icon = item.icon;
                  const sectionId = (item.href || '').replace(/^#/, '');
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (item.onClick) {
                          runAction(item.onClick);
                        } else {
                          onClose();
                          if (actions.onNavigateDashboardSection && sectionId) {
                            actions.onNavigateDashboardSection(sectionId);
                          }
                        }
                      }}
                      className="w-full flex items-center gap-3 min-h-[52px] px-3.5 py-2.5 rounded-2xl bg-sandstone/60 border border-warmborder active:bg-sandstone text-left transition-colors cursor-pointer"
                    >
                      <div className="size-10 rounded-xl bg-white border border-warmborder flex items-center justify-center text-terracotta shrink-0">
                        <Icon className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-espresso truncate">{item.label}</p>
                        {item.subtitle && (
                          <p className="text-xs text-warmmuted truncate">{item.subtitle}</p>
                        )}
                      </div>
                      <ChevronRight className="size-4 text-warmmuted shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Bagian 2: Menu Pemasaran & Operasional Proyek */}
          <section>
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-warmmuted mb-2.5">
              {role === 'SE' ? 'Akses Cepat Semua Fitur SE' : 'Modul & Operasional Proyek'}
            </p>
            {isSeMenu ? (
              <div className="grid grid-cols-2 gap-2.5">
                {projectMenuItems.map((item) => {
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => runAction(item.onClick)}
                      className="se-clay-tile rounded-2xl px-3 py-3.5 flex flex-col items-center justify-center gap-2 text-center transition active:scale-[0.97] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                    >
                      <span
                        className={`flex size-12 items-center justify-center rounded-2xl ring-1 ring-[#143321]/8 ${
                          item.tone === 'amber'
                            ? 'bg-amber-50 dark:bg-amber-950/50'
                            : item.tone === 'terracotta'
                            ? 'bg-[#DCFCE7]/85 dark:bg-[#1E3B2B]'
                            : 'bg-[#EBF4EE] dark:bg-[#1A3325]'
                        }`}
                      >
                        <SeMoreIcon label={item.label} className="size-7" />
                      </span>
                      <span className="min-w-0 w-full">
                        <span className="block text-xs font-extrabold text-espresso truncate">
                          {item.label}
                        </span>
                        {item.subtitle ? (
                          <span className="mt-0.5 block text-[10px] leading-tight text-warmmuted truncate">
                            {item.subtitle}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {projectMenuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => runAction(item.onClick)}
                      className="w-full flex items-center gap-3 min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-white border border-warmborder hover:bg-sandstone/50 active:bg-sandstone text-left transition-colors cursor-pointer"
                    >
                      <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${iconToneClass(item.tone)}`}>
                        <Icon className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-espresso truncate">{item.label}</p>
                        {item.subtitle && (
                          <p className="text-xs text-warmmuted truncate">{item.subtitle}</p>
                        )}
                      </div>
                      <ChevronRight className="size-4 text-warmmuted shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bagian 3: Akun & Navigasi */}
          <section className="pt-2 border-t border-warmborder space-y-2.5">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-warmmuted">
              Akun &amp; Sesi
            </p>
            <div className="px-3 py-2 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center gap-2.5">
              <ShieldCheck className="size-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-[#0B3D2E] dark:text-emerald-200 leading-tight">
                  Data Terenkripsi TLS &amp; AES-256
                </p>
                <p className="text-[10px] text-warmmuted leading-tight mt-0.5">
                  Transfer HTTPS aman · data sensitif &amp; berkas terenkripsi di server
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => runAction(actions.onGoHomepage)}
                className="min-h-[48px] px-3 rounded-2xl bg-sandstone border border-warmborder text-xs font-bold text-espresso flex items-center justify-center gap-2 active:bg-warmborder cursor-pointer"
              >
                <ArrowLeft className="size-4" />
                <span>Beranda Publik</span>
              </button>
              <button
                type="button"
                onClick={() => runAction(actions.onLogout)}
                className="min-h-[48px] px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 border border-rose-500 text-xs font-bold text-white flex items-center justify-center gap-2 active:bg-rose-800 shadow-xs cursor-pointer"
              >
                <LogOut className="size-4" />
                <span>Keluar</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
