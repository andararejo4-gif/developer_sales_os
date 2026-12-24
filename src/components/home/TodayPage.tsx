import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  LayoutGrid,
  Percent,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { DashboardView } from '../../lib/navigation/router';
import { plainRole } from '../../lib/ux/labels';
import { formatLeadDisplayLabel } from '../../lib/pipeline/lead-label';
import { PageEmptyState, PageErrorState } from '../ui/PageStateView';
import { OrgTeamCodeCard } from '../OrgTeamCodeCard';
import { usePageLoading } from '../ui/WorkspaceLoading';
import { TaskCard, type TaskTone } from './TaskCard';

interface TodayTask {
  id: string;
  title: string;
  hint: string;
  count: number;
  ctaLabel: string;
  targetView: DashboardView;
  targetTab?: string;
  tone: TaskTone;
}

interface AttendanceRecord {
  email: string;
  name: string;
  role?: string;
  staffCode?: string;
  checkedIn?: boolean;
  checkInAt: string | null;
  photoUrl: string;
}

interface DueFollowupItem {
  id: string;
  full_name: string;
  phone_wa: string;
  stage: string;
  next_action_date: string;
  owner_se_name: string;
  owner_se_code: string;
  owner_tl_name: string;
  owner_tl_code: string;
}

interface SimpleSummary {
  todayIso: string;
  leadsAddedToday: number;
  targetLeadsDaily: number;
  dueFollowupCount: number;
  dueFollowupList: DueFollowupItem[];
  needResponseCount: number;
  myBookingsCount: number;
  myAttendance: AttendanceRecord | null;
  teamAttendanceList: AttendanceRecord[];
  commissionCapPercent: number;
}

export interface SeKpiSummary {
  dailyKpiScore?: number;
  dailyKpiTier?: string;
  scorecardTotal?: number;
  scorecardCategory?: string;
  qualifiedProspectsCount?: number;
  hotProspectsCount?: number;
  warmProspectsCount?: number;
  totalWaInteractions?: number;
  waSlaCompliancePercent?: number;
  waConnectionStatus?: string;
  netSalesRevenueIdr?: number;
  activePipelineValueIdr?: number;
  monthlyTargetRevenueIdr?: number;
  totalValidLeadsCount?: number;
  visitsCount?: number;
  bookingsCount?: number;
  netSalesCount?: number;
  needsCompletionLeadsCount?: number;
  leadsTodayCount?: number;
  leadsDailyTarget?: number;
}

interface TodayPageProps {
  role: string;
  userName: string;
  projectId: string;
  projectName: string;
  setupDone: number;
  setupTotal: number;
  onNavigate: (view: DashboardView, tab?: string) => void;
  onQuickAddLead?: () => void;
  onOpenMore?: () => void;
  seKpi?: SeKpiSummary;
}

function formatCompactRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Rp 0';
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')} Jt`;
  }
  return `Rp ${Math.round(amount / 1_000)} Rb`;
}

function formatJamWib(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(11, 16) || '-';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB';
}

function isOnTimeAttendance(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const totalMinutes = d.getHours() * 60 + d.getMinutes();
  return totalMinutes >= 7 * 60 + 45 && totalMinutes <= 8 * 60 + 10;
}

export function TodayPage({
  role,
  userName,
  projectId,
  projectName,
  onNavigate,
  onQuickAddLead,
  onOpenMore,
  seKpi,
}: TodayPageProps) {
  const [tasks, setTasks] = useState<TodayTask[]>([]);
  const [summary, setSummary] = useState<SimpleSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  usePageLoading(loading, 'Memuat tugas hari ini…', !!error);
  const [previewPhoto, setPreviewPhoto] = useState<{ name: string; url: string; time: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/today-tasks?projectId=${encodeURIComponent(projectId)}`);
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat data beranda');
      setTasks(Array.isArray(json.tasks) ? json.tasks : []);
      setSummary(json.simpleSummary || null);
    } catch {
      setError('Data beranda belum bisa dimuat. Periksa koneksi internet lalu tekan Coba Muat Ulang.');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!previewPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewPhoto]);

  const jam = new Date().getHours();
  const sapaan = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 19 ? 'Selamat sore' : 'Selamat malam';
  const normalizedRole = String(role || '').toUpperCase();
  const isSe = normalizedRole === 'SE';
  const isTl = normalizedRole === 'TL';
  const isSm = normalizedRole === 'SM' || normalizedRole === 'SALES_MANAGER';

  if (loading && !summary && tasks.length === 0) {
    return <div className="page-placeholder" aria-hidden="true" />;
  }

  if (error && !summary && tasks.length === 0) {
    return <PageErrorState message={error} onRetry={() => void load()} />;
  }

  // =========================================================================
  // BERANDA TERPADU SE (Beranda + Dashboard KPI ala Nexa Botanical Clay/Glass)
  // Mobile: Split Clay Card + 2x2 KPI + 4 Shortcut Bulat + Tugas Flat + Omzet
  // Tablet/Desktop: Hero Gelap + Glass Radial Gauge + 4 KPI + Split 7:5
  // =========================================================================
  if (isSe && summary) {
    const leadsToday = seKpi?.leadsTodayCount ?? summary.leadsAddedToday;
    const leadsTarget = seKpi?.leadsDailyTarget ?? summary.targetLeadsDaily;
    const progressPct = Math.min(100, (leadsToday / Math.max(1, leadsTarget)) * 100);
    const hasAttended = Boolean(summary.myAttendance);
    const firstName = (userName || 'Sales').trim().split(/\s+/)[0];
    const scorecardScore = Number.isFinite(Number(seKpi?.dailyKpiScore ?? seKpi?.scorecardTotal))
      ? Number(seKpi?.dailyKpiScore ?? seKpi?.scorecardTotal)
      : 0;
    const scorecardText = Number.isInteger(scorecardScore) ? String(scorecardScore) : String(scorecardScore);
    const scorecardLabel = seKpi?.dailyKpiTier || seKpi?.scorecardCategory || 'Aktif';
    const qualifiedCount = seKpi?.qualifiedProspectsCount ?? 0;
    const hotCount = seKpi?.hotProspectsCount ?? 0;
    const waTotal = seKpi?.totalWaInteractions ?? 0;
    const waSla = seKpi?.waSlaCompliancePercent ?? 100;
    const waConnected = seKpi?.waConnectionStatus === 'CONNECTED';
    const netSalesIdr = seKpi?.netSalesRevenueIdr ?? 0;
    const targetRevenueIdr = seKpi?.monthlyTargetRevenueIdr || 1_700_000_000;
    const revenuePct = Math.min(100, Math.round((netSalesIdr / targetRevenueIdr) * 100));
    const activePipeIdr = seKpi?.activePipelineValueIdr ?? 0;
    const totalValidLeads = seKpi?.totalValidLeadsCount ?? 0;
    const visitsCount = seKpi?.visitsCount ?? 0;
    const bookingsCount = seKpi?.bookingsCount ?? summary.myBookingsCount;
    const netSalesCount = seKpi?.netSalesCount ?? 0;
    const incompleteCount = seKpi?.needsCompletionLeadsCount ?? 0;
    const handleAddLead = () => (onQuickAddLead ? onQuickAddLead() : onNavigate('pipeline', 'new'));

    const leadUrgency = progressPct >= 100 ? 'success' : progressPct >= 40 ? 'warning' : 'critical';
    const revUrgency = revenuePct >= 80 ? 'success' : revenuePct >= 30 ? 'warning' : 'critical';
    const badgeClass = (tone: 'success' | 'warning' | 'critical' | 'neutral') =>
      tone === 'success'
        ? 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] dark:bg-[#1E3B2B] dark:text-[#86EFAC] dark:border-[#2D5940]'
        : tone === 'warning'
        ? 'bg-amber-100 text-[#B45309] border border-amber-300/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60'
        : tone === 'critical'
        ? 'bg-red-100 text-[#B91C1C] border border-red-200 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700/60'
        : 'bg-[#EBF4EE] text-[#143321] border border-[#D4E4D8] dark:bg-[#1E3528] dark:text-[#EDF5EE] dark:border-white/15';
    const dotClass = (tone: 'success' | 'warning' | 'critical') =>
      tone === 'success' ? 'bg-[#16A34A]' : tone === 'warning' ? 'bg-[#F59E0B]' : 'bg-[#DC2626]';
    const barClass = (tone: 'success' | 'warning' | 'critical') =>
      tone === 'success' ? 'bg-[#16A34A]' : tone === 'warning' ? 'bg-[#F59E0B]' : 'bg-[#DC2626]';

    const urgentAlerts: Array<{
      id: string;
      tone: 'critical' | 'warning';
      title: string;
      desc: string;
      cta: string;
      onClick: () => void;
    }> = [];
    if (!waConnected) {
      urgentAlerts.push({
        id: 'wa-down',
        tone: 'critical',
        title: 'WhatsApp belum terhubung',
        desc: 'Pesan prospek baru tidak masuk otomatis ke Pipeline.',
        cta: 'Cek WA',
        onClick: () => onNavigate('pipeline'),
      });
    }
    if (!hasAttended) {
      urgentAlerts.push({
        id: 'no-checkin',
        tone: 'warning',
        title: 'Belum absen hari ini',
        desc: 'Jam absen pukul 08.00 sampai 08.10 WIB dengan bukti foto.',
        cta: 'Absen',
        onClick: () => onNavigate('lapangan', 'absen'),
      });
    }
    if (summary.dueFollowupCount > 0) {
      urgentAlerts.push({
        id: 'due-followup',
        tone: 'critical',
        title: `${summary.dueFollowupCount} tindak lanjut jatuh tempo`,
        desc: 'Segera hubungi prospek agar SLA balas dan konversi terjaga.',
        cta: 'Tindak Lanjut',
        onClick: () => onNavigate('pipeline', 'followup'),
      });
    }
    if (incompleteCount > 0) {
      urgentAlerts.push({
        id: 'incomplete-leads',
        tone: 'warning',
        title: `${incompleteCount} lead perlu dilengkapi`,
        desc: 'Data kontak atau kebutuhan belum lengkap untuk skoring AI.',
        cta: 'Lengkapi',
        onClick: () => onNavigate('pipeline'),
      });
    }

    const ringRadius = 38;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const gaugePct = scorecardScore > 0 ? Math.min(100, Math.max(0, scorecardScore)) : progressPct;
    const ringOffset = ringCircumference * (1 - gaugePct / 100);
    const ringStroke = gaugePct >= 80 ? '#86EFAC' : gaugePct >= 45 ? '#FBBF24' : '#FCA5A5';

    return (
      <div className="pb-6">
        {/* ================= MOBILE (< md): Nexa-Inspired Botanical Clay Hierarchy ================= */}
        <div className="space-y-4 md:hidden">
          {/* Status Absen ringkas di bawah header hijau */}
          {!hasAttended ? (
            <section className="se-attendance-reminder rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 shadow-[0_8px_20px_rgba(14,41,26,0.08)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="se-attendance-reminder-icon size-9 rounded-xl grid place-items-center shrink-0">
                  <Camera className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#1c1917] truncate">Belum Absen Hari Ini</p>
                  <p className="text-[11px] text-[#57534e] truncate">08.00 - 08.10 WIB + foto</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('lapangan', 'absen')}
                className="min-h-[38px] px-3.5 rounded-full bg-[#143321] text-white text-xs font-bold shrink-0 active:scale-95 transition cursor-pointer"
              >
                Absen
              </button>
            </section>
          ) : (
            <div className="rounded-full bg-white/18 border border-white/25 px-3.5 py-2 flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="size-4 text-[#C6F3D5] shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold truncate">
                  Sudah Absen {formatJamWib(summary.myAttendance?.checkInAt)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('lapangan', 'absen')}
                className="text-xs font-bold text-[#DCFCE7] underline shrink-0 cursor-pointer"
              >
                Lihat
              </button>
            </div>
          )}

          {/* Band 1: Split Clay Card (2 Metrik Inti + Garis Putus Vertikal) */}
          <section className="se-clay-card relative rounded-[26px]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-5 bottom-5 left-1/2 -translate-x-1/2 border-l border-dashed border-[#143321]/16"
            />
            <div className="grid grid-cols-2">
              {/* Kiri: Target Hari Ini */}
              <div className="flex flex-col justify-between p-4 pr-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('kinerja_se', 'laporan')}
                  className="flex items-center justify-between gap-1 text-left cursor-pointer"
                >
                  <span className="truncate text-xs font-bold text-warmmuted">Target Lead</span>
                  <ChevronRight className="size-3.5 text-warmmuted shrink-0" aria-hidden="true" />
                </button>
                <div className="mt-2.5">
                  <p className="se-display text-[24px] font-extrabold leading-none tracking-tight tabular-nums text-espresso">
                    {leadsToday}
                    <span className="text-sm font-semibold text-warmmuted">/{leadsTarget}</span>
                  </p>
                  <div
                    className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EBF4EE] dark:bg-white/10"
                    role="progressbar"
                    aria-valuenow={progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barClass(leadUrgency)}`}
                      style={{ width: `${Math.max(progressPct > 0 ? 8 : 0, progressPct)}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddLead}
                  className="mt-3.5 inline-flex min-h-[38px] w-full items-center justify-center gap-1 rounded-full bg-[#143321] px-2.5 text-xs font-bold text-white transition active:scale-[0.97] cursor-pointer dark:bg-[#1f8a48]"
                >
                  <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>Input Lead</span>
                </button>
              </div>

              {/* Kanan: Tugas Jatuh Tempo */}
              <div className="flex flex-col justify-between p-4 pl-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline', 'followup')}
                  className="flex items-center justify-between gap-1 text-left cursor-pointer"
                >
                  <span className="truncate text-xs font-bold text-warmmuted">Jatuh Tempo</span>
                  <ChevronRight className="size-3.5 text-warmmuted shrink-0" aria-hidden="true" />
                </button>
                <div className="mt-2.5">
                  <p
                    className={`se-display text-[24px] font-extrabold leading-none tracking-tight tabular-nums ${
                      summary.dueFollowupCount > 0 ? 'text-[#DC2626] dark:text-rose-400' : 'text-[#15803D] dark:text-[#86EFAC]'
                    }`}
                  >
                    {summary.dueFollowupCount}
                  </p>
                  <p className="mt-2 truncate text-[11px] font-medium text-warmmuted">
                    {summary.needResponseCount} respons · {bookingsCount} booking
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline')}
                  className="mt-3.5 inline-flex min-h-[38px] w-full items-center justify-center rounded-full border border-[#15803D]/55 bg-white px-2.5 text-xs font-bold text-[#15803D] transition active:scale-[0.97] cursor-pointer dark:bg-transparent dark:text-[#86EFAC] dark:border-[#86EFAC]/50"
                >
                  Buka Pipeline
                </button>
              </div>
            </div>
          </section>

          {/* Band 2: Grid 2x2 KPI Ringkas + Notifikasi Urgensi ala Nexa */}
          <section aria-label="Ringkasan KPI SE" className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'laporan')}
              className="se-clay-tile flex flex-col justify-between rounded-[20px] p-3.5 text-left transition active:scale-[0.98] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-[11px] font-semibold text-warmmuted">Skor Harian</span>
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    scorecardScore >= 85 ? 'bg-[#16A34A]' : scorecardScore >= 50 ? 'bg-[#F59E0B]' : 'bg-[#DC2626]'
                  }`}
                />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="se-display text-2xl font-extrabold tracking-tight tabular-nums text-espresso">
                  {scorecardText}
                </span>
                <span className="text-xs font-medium text-warmmuted">/100</span>
              </div>
              <span className={`mt-0.5 truncate text-[11px] font-semibold ${
                scorecardScore >= 85 ? 'text-[#15803D] dark:text-[#86EFAC]' : scorecardScore >= 50 ? 'text-[#B45309] dark:text-amber-300' : 'text-[#B91C1C] dark:text-rose-300'
              }`}>
                {scorecardLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="se-clay-tile flex flex-col justify-between rounded-[20px] p-3.5 text-left transition active:scale-[0.98] cursor-pointer"
            >
              <span className="truncate text-[11px] font-semibold text-warmmuted">BANT &ge; 7</span>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="se-display text-2xl font-extrabold tracking-tight tabular-nums text-espresso">
                  {qualifiedCount}
                </span>
                <span className="text-xs font-medium text-warmmuted">prospek</span>
              </div>
              <span className={`mt-0.5 truncate text-[11px] font-semibold ${hotCount > 0 ? 'text-[#B45309] dark:text-amber-300' : 'text-warmmuted'}`}>
                {hotCount} Hot · {seKpi?.warmProspectsCount ?? 0} Warm
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="se-clay-tile flex flex-col justify-between rounded-[20px] p-3.5 text-left transition active:scale-[0.98] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-[11px] font-semibold text-warmmuted">WA &amp; SLA</span>
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${waConnected ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}`}
                />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="se-display text-2xl font-extrabold tracking-tight tabular-nums text-espresso">
                  {waSla}%
                </span>
                <span className="text-[11px] font-medium text-warmmuted tabular-nums">({waTotal})</span>
              </div>
              <span
                className={`mt-0.5 truncate text-[11px] font-bold ${
                  waConnected ? 'text-[#15803D] dark:text-[#86EFAC]' : 'text-[#B91C1C] dark:text-rose-300'
                }`}
              >
                {waConnected ? 'WA Terhubung' : 'WA Putus'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'laporan')}
              className="se-clay-tile flex flex-col justify-between rounded-[20px] p-3.5 text-left transition active:scale-[0.98] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-[11px] font-semibold text-warmmuted">Net Sales</span>
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass(revUrgency)}`} />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="se-display text-xl font-extrabold tracking-tight tabular-nums text-espresso truncate">
                  {formatCompactRupiah(netSalesIdr)}
                </span>
              </div>
              <span className="mt-0.5 truncate text-[11px] font-medium text-warmmuted tabular-nums">
                {revenuePct}% target · {netSalesCount} closing
              </span>
            </button>
          </section>

          {/* Prioritas Perhatian Mobile (ala Nexa Attention Feed) */}
          {urgentAlerts.length > 0 && (
            <section aria-label="Prioritas Perhatian" className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm font-extrabold text-espresso">Prioritas Perhatian</h2>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${badgeClass(
                  urgentAlerts.some((a) => a.tone === 'critical') ? 'critical' : 'warning'
                )}`}>
                  {urgentAlerts.length}
                </span>
              </div>
              <ul className="space-y-2">
                {urgentAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 ${
                      alert.tone === 'critical'
                        ? 'border-red-200 bg-red-50/95 text-[#7F1D1D] dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-amber-300/80 bg-amber-50/95 text-[#78350F] dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-100'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span aria-hidden="true" className={`mt-1.5 size-2 rounded-full shrink-0 ${alert.tone === 'critical' ? 'bg-[#DC2626]' : 'bg-[#F59E0B]'}`} />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{alert.title}</p>
                        <p className="text-[11px] opacity-85 line-clamp-1">{alert.desc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={alert.onClick}
                      className={`min-h-[36px] shrink-0 rounded-full px-3 text-[11px] font-extrabold cursor-pointer active:scale-95 transition ${
                        alert.tone === 'critical'
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#B45309] text-white'
                      }`}
                    >
                      {alert.cta}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Band 3: 4 Shortcut Bulat Clay (Akses 1 Tap) */}
          <section aria-label="Pintasan Cepat SE" className="grid grid-cols-4 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onNavigate('lapangan', 'absen')}
              className="group flex flex-col items-center gap-1.5 text-center focus:outline-none cursor-pointer"
            >
              <span className="se-clay-tile relative flex size-14 items-center justify-center rounded-full text-[#15803D] dark:text-[#86EFAC] transition group-active:scale-95">
                <Camera className="size-5" aria-hidden="true" />
                {!hasAttended && (
                  <span aria-hidden="true" className="absolute top-1 right-1 size-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white" />
                )}
              </span>
              <span className="text-[11px] font-bold text-espresso truncate max-w-full">Absen</span>
            </button>

            <button
              type="button"
              onClick={handleAddLead}
              className="group flex flex-col items-center gap-1.5 text-center focus:outline-none cursor-pointer"
            >
              <span className="se-clay-cta relative flex size-14 items-center justify-center rounded-full transition group-active:scale-95">
                <Plus className="size-6" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-espresso truncate max-w-full">Lead Baru</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'laporan')}
              className="group flex flex-col items-center gap-1.5 text-center focus:outline-none cursor-pointer"
            >
              <span className="se-clay-tile relative flex size-14 items-center justify-center rounded-full text-[#15803D] dark:text-[#86EFAC] transition group-active:scale-95">
                <TrendingUp className="size-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-espresso truncate max-w-full">Laporan</span>
            </button>

            <button
              type="button"
              onClick={() => (onOpenMore ? onOpenMore() : onNavigate('guide'))}
              className="group flex flex-col items-center gap-1.5 text-center focus:outline-none cursor-pointer"
            >
              <span className="se-clay-tile relative flex size-14 items-center justify-center rounded-full text-[#143321] dark:text-[#EDF5EE] transition group-active:scale-95">
                <LayoutGrid className="size-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-espresso truncate max-w-full">Lainnya</span>
            </button>
          </section>

          {/* Band 4: Prioritas Tugas Jatuh Tempo (Langsung di Kanvas, Tanpa Nested Card) */}
          <section aria-labelledby="se-due-heading" className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-2">
                <h2 id="se-due-heading" className="text-sm font-extrabold tracking-tight text-espresso">
                  Tugas Jatuh Tempo
                </h2>
                <span
                  className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    summary.dueFollowupCount > 0
                      ? 'bg-red-100 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#1E3B2B] dark:text-[#86EFAC]'
                  }`}
                >
                  {summary.dueFollowupCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pipeline', 'followup')}
                className="text-xs font-bold text-[#15803D] dark:text-[#86EFAC] cursor-pointer"
              >
                Semua
              </button>
            </div>

            {summary.dueFollowupList.length === 0 ? (
              <div className="rounded-2xl border border-[#16A34A]/20 bg-[#ECFDF3]/90 px-4 py-3.5 flex items-center justify-between gap-3 dark:bg-[#15291E] dark:border-[#86EFAC]/20">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-espresso">Semua tindak lanjut aman</p>
                  <p className="text-[11px] text-warmmuted mt-0.5">
                    Belum ada jadwal jatuh tempo. Catat lead baru atau lengkapi laporan harian.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddLead}
                  className="min-h-[36px] shrink-0 rounded-full bg-[#143321] px-3 text-[11px] font-bold text-white cursor-pointer"
                >
                  Tambah
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#143321]/8 overflow-hidden rounded-2xl border border-[#143321]/8 bg-white dark:bg-[#16261d] dark:border-white/10 dark:divide-white/8">
                {summary.dueFollowupList.slice(0, 5).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('pipeline')}
                      className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-[#F5FAF6] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#DC2626] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-espresso truncate">
                            {formatLeadDisplayLabel(item)}
                          </p>
                          <p className="text-[11px] text-warmmuted truncate mt-0.5">
                            {item.next_action_date} · {item.stage}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="size-4 text-warmmuted shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Band 5: Ringkasan Pipeline & Pintasan Dokumen Pembeli (SPKB/NIK <= 2 tap) */}
          <section className="rounded-2xl border border-[#143321]/8 bg-white p-4 space-y-3 dark:bg-[#16261d] dark:border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-espresso">Progres Pipeline &amp; Closing</p>
                <p className="text-[11px] text-warmmuted mt-0.5">
                  Potensi aktif: <strong className="text-espresso">{formatCompactRupiah(activePipeIdr)}</strong>
                </p>
              </div>
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] tabular-nums dark:bg-[#1E3B2B] dark:text-[#86EFAC]">
                {revenuePct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EBF4EE] overflow-hidden dark:bg-white/10">
              <div
                className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                style={{ width: `${Math.max(revenuePct > 0 ? 6 : 0, revenuePct)}%` }}
              />
            </div>
            <div className="grid grid-cols-4 gap-2 pt-1 text-center">
              <div>
                <p className="text-base font-extrabold tabular-nums text-espresso">{totalValidLeads}</p>
                <p className="text-[10px] font-semibold text-warmmuted">Lead Valid</p>
              </div>
              <div>
                <p className="text-base font-extrabold tabular-nums text-espresso">{visitsCount}</p>
                <p className="text-[10px] font-semibold text-warmmuted">Kunjungan</p>
              </div>
              <div>
                <p className="text-base font-extrabold tabular-nums text-espresso">{bookingsCount}</p>
                <p className="text-[10px] font-semibold text-warmmuted">Booking</p>
              </div>
              <div>
                <p className="text-base font-extrabold tabular-nums text-espresso">{netSalesCount}</p>
                <p className="text-[10px] font-semibold text-warmmuted">Closing</p>
              </div>
            </div>
            <div className="pt-2 border-t border-[#143321]/8 flex items-center justify-between gap-2 dark:border-white/8">
              <span className="text-[11px] text-warmmuted truncate">
                {incompleteCount > 0 ? `${incompleteCount} lead perlu dilengkapi` : 'Cepat isi data pemesan / SPKB'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('pipeline', 'BOOKING')}
                className="min-h-[34px] shrink-0 rounded-full bg-[#EBF4EE] px-3 text-[11px] font-bold text-[#143321] cursor-pointer dark:bg-[#1E3B2B] dark:text-[#86EFAC]"
              >
                Data / SPKB
              </button>
            </div>
          </section>
        </div>

        {/* ================= TABLET & DESKTOP (>= md): Botanical Dark Hero + Clay KPI Grid + Split 7:5 ================= */}
        <div className="hidden space-y-6 md:block">
          <section className="se-m3-hero relative overflow-hidden rounded-[28px] p-6 lg:p-8 text-white shadow-[0_18px_44px_rgba(14,41,26,0.16)]">
            <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/14 px-3.5 py-1 text-xs font-semibold text-[#D6F9E1]">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${hasAttended ? 'bg-[#4ADE80]' : 'bg-[#FBBF24]'}`}
                  />
                  {hasAttended
                    ? `Sudah Absen ${formatJamWib(summary.myAttendance?.checkInAt)}`
                    : 'Belum Absen (08.00 - 08.10 WIB)'}
                </span>
                <h1 className="se-display text-2xl lg:text-3xl font-extrabold tracking-tight text-white">
                  {sapaan}, {firstName}
                </h1>
                <p className="text-sm text-[#E2F5E8]/90">
                  {projectName} · Target hari ini {leadsToday}/{leadsTarget} lead baru, {summary.dueFollowupCount} tugas jatuh tempo.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleAddLead}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#C6F3D5] px-5 text-sm font-extrabold text-[#0E291A] transition hover:bg-white cursor-pointer"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Input Lead Baru</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(hasAttended ? 'kinerja_se' : 'lapangan', hasAttended ? 'laporan' : 'absen')}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20 cursor-pointer"
                  >
                    {hasAttended ? 'Isi KPI & Laporan' : 'Absen Sekarang'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void load()}
                    aria-label="Muat ulang beranda"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
                  >
                    <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Glass Radial Gauge (strict R-10 blur element #2 on desktop) */}
              <div className="se-glass-chip flex shrink-0 items-center gap-4 self-start rounded-[24px] px-5 py-4 lg:self-center">
                <div className="relative size-22">
                  <svg className="size-full -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                    <circle cx="48" cy="48" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="8" />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke={ringStroke}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-[stroke-dashoffset] duration-500 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="se-display text-xl font-extrabold tabular-nums text-white">{gaugePct}%</span>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-[#E2F5E8]">
                  <p className="font-extrabold text-white">
                    {scorecardScore > 0 ? 'Skor Harian' : 'Target Harian'}
                  </p>
                  <p>{scorecardScore > 0 ? `${scorecardText}/100 (${scorecardLabel})` : `${leadsToday}/${leadsTarget} Lead`}</p>
                  <p className="text-[#BBF7D0]">{qualifiedCount} BANT &ge; 7 · {hotCount} Hot</p>
                </div>
              </div>
            </div>
          </section>

          {/* 4 Clay KPI Cards with semantic urgency badges (Merah / Kuning / Hijau) */}
          <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="se-clay-tile rounded-[24px] p-5 text-left transition hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-warmmuted">Target Lead</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${badgeClass(leadUrgency)}`}>
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${dotClass(leadUrgency)}`} />
                  {progressPct}%
                </span>
              </div>
              <p className="se-display mt-3 text-3xl font-extrabold tabular-nums text-espresso">
                {leadsToday}
                <span className="ml-1 text-base font-medium text-warmmuted">/ {leadsTarget}</span>
              </p>
              <p className={`mt-1 text-xs font-semibold ${summary.needResponseCount > 0 ? 'text-[#B45309] dark:text-amber-300' : 'text-warmmuted'}`}>
                {summary.needResponseCount} butuh respons
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="se-clay-tile rounded-[24px] p-5 text-left transition hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-warmmuted">Prospek BANT &ge; 7</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${badgeClass(hotCount > 0 ? 'warning' : 'neutral')}`}>
                  {hotCount} Hot
                </span>
              </div>
              <p className="se-display mt-3 text-3xl font-extrabold tabular-nums text-espresso">{qualifiedCount}</p>
              <p className="mt-1 text-xs text-warmmuted">{totalValidLeads} total lead valid</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="se-clay-tile rounded-[24px] p-5 text-left transition hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-warmmuted">WA &amp; SLA &le; 5m</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass(waConnected ? 'success' : 'critical')}`}>
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${dotClass(waConnected ? 'success' : 'critical')}`} />
                  {waConnected ? 'Aktif' : 'Putus'}
                </span>
              </div>
              <p className="se-display mt-3 text-3xl font-extrabold tabular-nums text-espresso">{waSla}%</p>
              <p className="mt-1 text-xs text-warmmuted">{waTotal} interaksi WA tercatat</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'laporan')}
              className="se-clay-tile rounded-[24px] p-5 text-left transition hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-warmmuted">Net Sales</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${badgeClass(revUrgency)}`}>
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${dotClass(revUrgency)}`} />
                  {revenuePct}%
                </span>
              </div>
              <p className="se-display mt-3 text-2xl lg:text-3xl font-extrabold tabular-nums text-espresso truncate">
                {formatCompactRupiah(netSalesIdr)}
              </p>
              <p className="mt-1 text-xs text-warmmuted">Potensi {formatCompactRupiah(activePipeIdr)}</p>
            </button>
          </section>

          {/* Prioritas Perhatian / Notifikasi Urgensi ala Nexa */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <div>
                <h2 className="text-sm font-extrabold text-espresso">Prioritas Perhatian</h2>
                <p className="text-xs text-warmmuted">Merah perlu tindakan segera, kuning pengingat hari ini, hijau aman</p>
              </div>
              <span className={`inline-flex min-w-[26px] items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${badgeClass(
                urgentAlerts.some((a) => a.tone === 'critical') ? 'critical' : urgentAlerts.length > 0 ? 'warning' : 'success'
              )}`}>
                {urgentAlerts.length}
              </span>
            </div>

            {urgentAlerts.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3.5 text-[#143321] dark:border-[#2D5940] dark:bg-[#15291E] dark:text-[#ECFDF3]">
                <CheckCircle2 className="size-5 text-[#16A34A] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">Semua kondisi kerja SE aman</p>
                  <p className="text-xs opacity-80">WA terhubung, absen selesai, dan tidak ada tindak lanjut terlambat.</p>
                </div>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {urgentAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                      alert.tone === 'critical'
                        ? 'border-red-200 bg-red-50/90 text-[#7F1D1D] dark:border-rose-700/50 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-amber-300/80 bg-amber-50/95 text-[#78350F] dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-100'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 size-2.5 rounded-full shrink-0 ${
                          alert.tone === 'critical' ? 'bg-[#DC2626]' : 'bg-[#F59E0B]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold truncate">{alert.title}</p>
                        <p className="text-xs opacity-85 line-clamp-1 mt-0.5">{alert.desc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={alert.onClick}
                      className={`min-h-[38px] shrink-0 rounded-full px-4 text-xs font-extrabold transition active:scale-95 cursor-pointer ${
                        alert.tone === 'critical'
                          ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                          : 'bg-[#B45309] text-white hover:bg-[#92400E]'
                      }`}
                    >
                      {alert.cta}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Split 7 : 5 */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-[26px] border border-[#143321]/8 bg-white p-6 space-y-4 lg:col-span-7 dark:bg-[#16261d] dark:border-white/10">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CalendarClock className="size-5 text-[#DC2626] dark:text-rose-400 shrink-0" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-extrabold text-espresso">Tugas Jatuh Tempo ({summary.dueFollowupCount})</h2>
                    <p className="text-xs text-warmmuted">Prioritas tindak lanjut lead hari ini</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline', 'followup')}
                  className="min-h-[38px] rounded-full bg-[#EBF4EE] px-4 text-xs font-bold text-[#143321] hover:bg-[#C6F3D5] transition cursor-pointer dark:bg-[#1E3B2B] dark:text-[#86EFAC]"
                >
                  Semua Checklist
                </button>
              </div>

              {summary.dueFollowupList.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#15803D]/25 bg-[#F5FAF6] p-5 text-sm text-espresso dark:bg-[#122118] dark:border-[#86EFAC]/25">
                  Tidak ada tindak lanjut jatuh tempo hari ini. Kamu bisa tambah lead baru atau lengkapi laporan harian.
                </div>
              ) : (
                <ul className="divide-y divide-[#143321]/8 dark:divide-white/8">
                  {summary.dueFollowupList.map((item) => (
                    <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onNavigate('pipeline')}
                        className="w-full min-h-[52px] rounded-xl px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-[#F5FAF6] transition cursor-pointer dark:hover:bg-white/5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-espresso truncate">
                            {formatLeadDisplayLabel(item)}
                          </p>
                          <p className="text-xs font-semibold text-[#DC2626] dark:text-rose-400 mt-0.5">
                            Jadwal: {item.next_action_date} · Tahap: {item.stage}
                          </p>
                        </div>
                        <ChevronRight className="size-4 text-warmmuted shrink-0" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[26px] border border-[#143321]/8 bg-white p-6 space-y-4 lg:col-span-5 dark:bg-[#16261d] dark:border-white/10">
              <div>
                <h2 className="text-base font-extrabold text-espresso">Ringkasan Pipeline &amp; Pintasan</h2>
                <p className="text-xs text-warmmuted">Akses cepat maksimal 1 klik tanpa pindah banyak layar</p>
              </div>
              <div className="h-2.5 rounded-full bg-[#EBF4EE] overflow-hidden dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                  style={{ width: `${Math.max(revenuePct > 0 ? 6 : 0, revenuePct)}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#F5FAF6] p-3 dark:bg-[#122118]">
                  <p className="text-warmmuted font-semibold">Kunjungan</p>
                  <p className="text-lg font-extrabold text-espresso tabular-nums mt-0.5">{visitsCount}</p>
                </div>
                <div className="rounded-xl bg-[#F5FAF6] p-3 dark:bg-[#122118]">
                  <p className="text-warmmuted font-semibold">Booking Aktif</p>
                  <p className="text-lg font-extrabold text-espresso tabular-nums mt-0.5">{bookingsCount}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('kinerja_se', 'laporan')}
                  className="min-h-[44px] rounded-full border border-[#15803D]/35 bg-white px-3 text-xs font-bold text-[#143321] hover:bg-[#ECFDF3] transition cursor-pointer dark:bg-transparent dark:text-[#86EFAC]"
                >
                  Isi KPI &amp; Laporan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline', 'BOOKING')}
                  className="min-h-[44px] rounded-full bg-[#EBF4EE] px-3 text-xs font-bold text-[#143321] hover:bg-[#C6F3D5] transition cursor-pointer dark:bg-[#1E3B2B] dark:text-[#86EFAC]"
                >
                  Data Pembeli / SPKB
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('bank_konten')}
                  className="min-h-[44px] rounded-full border border-[#143321]/12 bg-white px-3 text-xs font-bold text-espresso hover:bg-[#F5FAF6] transition cursor-pointer dark:bg-white/5 dark:border-white/10"
                >
                  Bank Konten
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('lapangan', 'absen')}
                  className="min-h-[44px] rounded-full border border-[#143321]/12 bg-white px-3 text-xs font-bold text-espresso hover:bg-[#F5FAF6] transition cursor-pointer dark:bg-white/5 dark:border-white/10"
                >
                  Absen &amp; GPS
                </button>
              </div>
            </section>
          </div>
        </div>

        <div className="mt-4 md:mt-6">
          <OrgTeamCodeCard role="SE" collapsible />
        </div>
      </div>
    );
  }

  // =========================================================================
  // BERANDA TL (Tampilan Sederhana): Absen, Pantau Tim, Pipeline Tim, Laporan
  // =========================================================================
  if (isTl && summary) {
    const attendedCount = summary.teamAttendanceList.filter((m) => m.checkedIn).length;
    const totalTeam = summary.teamAttendanceList.length;
    return (
      <div className="space-y-5 pb-8">
        <header className="se-clay-card rounded-[24px] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-terracotta">Beranda Team Leader</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-espresso mt-0.5 truncate">
              {sapaan}, {userName || 'Team Leader'}
            </h1>
            <p className="text-sm text-warmmuted mt-0.5 truncate">{projectName}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold inline-flex items-center gap-2 hover:bg-sandstone shrink-0"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Muat Ulang</span>
          </button>
        </header>

        {!summary.myAttendance && (
          <section className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-extrabold text-espresso">Absen Harian Team Leader</h2>
              <p className="text-sm text-espresso/80 mt-0.5">Upload foto absen Anda hari ini (08.00 - 08.10 WIB).</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('lapangan', 'absen')}
              className="min-h-[48px] px-5 rounded-xl bg-espresso text-white text-base font-bold shrink-0"
            >
              Absen Sekarang
            </button>
          </section>
        )}

        <section className="se-clay-card rounded-[24px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users className="size-5 text-terracotta shrink-0" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-espresso">
                Absen Tim Hari Ini ({attendedCount} / {totalTeam})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'tim')}
              className="min-h-[44px] px-3 rounded-lg text-sm font-bold text-terracotta hover:bg-sandstone"
            >
              Buka Halaman Tim
            </button>
          </div>
          {totalTeam === 0 ? (
            <p className="text-base text-warmmuted">Belum ada anggota SE yang ditautkan ke tim Anda.</p>
          ) : (
            <ul className="divide-y divide-warmborder">
              {summary.teamAttendanceList.map((m) => (
                <li key={m.email} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {m.photoUrl ? (
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto({ name: m.name, url: m.photoUrl, time: formatJamWib(m.checkInAt) })}
                        className="size-12 rounded-xl overflow-hidden border border-warmborder shrink-0"
                        aria-label={`Perbesar foto absen ${m.name}`}
                      >
                        <img src={m.photoUrl} alt={`Foto absen ${m.name}`} width={48} height={48} className="size-full object-cover" />
                      </button>
                    ) : (
                      <div className="size-12 rounded-xl bg-sandstone grid place-items-center text-sm font-extrabold text-espresso shrink-0">
                        {m.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-base font-bold text-espresso truncate">
                        {m.name} {m.staffCode ? `(${m.staffCode})` : ''}
                      </p>
                      <p className="text-sm text-warmmuted">
                        {m.checkedIn ? `Masuk: ${formatJamWib(m.checkInAt)}` : 'Belum absen hari ini'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold shrink-0 ${
                      !m.checkedIn
                        ? 'bg-rose-100 text-rose-800'
                        : isOnTimeAttendance(m.checkInAt)
                        ? 'bg-lime-100 text-olive'
                        : 'bg-amber-100 text-terracotta'
                    }`}
                  >
                    {!m.checkedIn ? 'Belum' : isOnTimeAttendance(m.checkInAt) ? 'Tepat Waktu' : 'Terlambat'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="min-h-[54px] px-5 rounded-2xl se-clay-cta text-white text-base font-extrabold flex items-center justify-center gap-2"
          >
            <Users className="size-5" aria-hidden="true" />
            <span>Buka Pipeline Tim</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('kinerja_se', 'laporan')}
            className="min-h-[54px] px-5 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-extrabold flex items-center justify-center gap-2 hover:bg-sandstone"
          >
            <FileText className="size-5" aria-hidden="true" />
            <span>Cek Laporan Tim</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DASBOR RINGKAS SM (Tampilan Sederhana):
  // Absen tim (foto & jam), Performa, Komisi (3,5% CRUD), Laporan
  // =========================================================================
  if (isSm && summary) {
    const attendedCount = summary.teamAttendanceList.filter((m) => m.checkedIn).length;
    const totalTeam = summary.teamAttendanceList.length;
    return (
      <div className="space-y-5 pb-8">
        <header className="se-clay-card rounded-[24px] p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-terracotta">Dasbor Ringkas Sales Manager</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-espresso mt-0.5 truncate">
              {sapaan}, {userName || 'Sales Manager'}
            </h1>
            <p className="text-sm text-warmmuted mt-0.5 truncate">{projectName}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold inline-flex items-center gap-2 hover:bg-sandstone shrink-0"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Muat Ulang</span>
          </button>
        </header>

        {/* 1. PERFORMA TIM & KOMISI RINGKAS */}
        <section aria-label="Performa dan Komisi" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="se-clay-card rounded-[24px] p-5">
            <p className="text-sm font-bold text-warmmuted">Lead Baru Hari Ini</p>
            <p className="text-3xl font-extrabold text-espresso tabular-nums mt-1">{summary.leadsAddedToday}</p>
            <p className="text-sm text-warmmuted mt-1">{summary.dueFollowupCount} tindak lanjut jatuh tempo</p>
          </div>
          <div className="se-clay-card rounded-[24px] p-5">
            <p className="text-sm font-bold text-warmmuted">Booking / Akad Aktif</p>
            <p className="text-3xl font-extrabold text-espresso tabular-nums mt-1">{summary.myBookingsCount}</p>
            <p className="text-sm text-warmmuted mt-1">{summary.needResponseCount} lead butuh respons</p>
          </div>
          <div className="se-clay-card rounded-[24px] p-5 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-warmmuted">Pagu Komisi Perusahaan</p>
              <p className="text-3xl font-extrabold text-terracotta tabular-nums mt-1">
                {String(summary.commissionCapPercent).replace('.', ',')}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('komisi')}
              className="min-h-[48px] px-4 rounded-xl bg-terracotta text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95"
            >
              <Percent className="size-4" aria-hidden="true" />
              <span>Kelola Komisi</span>
            </button>
          </div>
        </section>

        {/* 2. ABSEN TIM BESERTA FOTO DAN JAM */}
        <section aria-labelledby="sm-absen-heading" className="se-clay-card rounded-[24px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="size-5 text-terracotta shrink-0" aria-hidden="true" />
              <h2 id="sm-absen-heading" className="text-base font-extrabold text-espresso">
                Absen Tim Hari Ini ({attendedCount} / {totalTeam})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'laporan')}
              className="min-h-[44px] px-3 rounded-lg text-sm font-bold text-terracotta hover:bg-sandstone"
            >
              Buka Laporan
            </button>
          </div>

          {totalTeam === 0 ? (
            <PageEmptyState
              title="Belum ada anggota tim aktif"
              description="Tambahkan Sales Executive atau Team Leader agar absensi dan performanya tampil di sini."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.teamAttendanceList.map((m) => (
                <div
                  key={m.email}
                  className="rounded-xl border border-warmborder bg-sandstone/40 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {m.photoUrl ? (
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto({ name: m.name, url: m.photoUrl, time: formatJamWib(m.checkInAt) })}
                        className="size-14 rounded-xl overflow-hidden border-2 border-warmborder shrink-0"
                        aria-label={`Lihat foto absen ${m.name}`}
                      >
                        <img src={m.photoUrl} alt={`Foto absen ${m.name}`} width={56} height={56} className="size-full object-cover" />
                      </button>
                    ) : (
                      <div className="size-14 rounded-xl bg-white border border-warmborder grid place-items-center text-sm font-extrabold text-espresso shrink-0">
                        {m.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-base font-bold text-espresso truncate">
                        {m.name} {m.staffCode ? `(${m.staffCode})` : ''}
                      </p>
                      <p className="text-sm text-warmmuted">
                        {m.checkedIn ? `Jam: ${formatJamWib(m.checkInAt)}` : 'Belum absen'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold shrink-0 ${
                      !m.checkedIn
                        ? 'bg-rose-100 text-rose-800'
                        : isOnTimeAttendance(m.checkInAt)
                        ? 'bg-lime-100 text-olive'
                        : 'bg-amber-100 text-terracotta'
                    }`}
                  >
                    {!m.checkedIn ? 'Belum' : isOnTimeAttendance(m.checkInAt) ? 'Tepat Waktu' : 'Terlambat'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 3. NAVIGASI CEPAT SM */}
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('komisi')}
            className="min-h-[54px] px-5 rounded-2xl bg-espresso text-white text-base font-extrabold flex items-center justify-center gap-2"
          >
            <Percent className="size-5" aria-hidden="true" />
            <span>Pengelolaan Komisi (CRUD)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('kinerja_se', 'laporan')}
            className="min-h-[54px] px-5 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-extrabold flex items-center justify-center gap-2 hover:bg-sandstone"
          >
            <FileText className="size-5" aria-hidden="true" />
            <span>Laporan Tim</span>
          </button>
        </div>

        {/* Modal Perbesar Foto Absen */}
        {previewPhoto && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Foto absen ${previewPhoto.name}`}
            className="fixed inset-0 z-50 bg-black/70 p-4 grid place-items-center"
            onClick={() => setPreviewPhoto(null)}
          >
            <div className="se-clay-card rounded-[24px] max-w-md w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-base font-extrabold text-espresso">{previewPhoto.name}</p>
                  <p className="text-sm text-warmmuted">Waktu absen: {previewPhoto.time}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(null)}
                  aria-label="Tutup pratinjau foto"
                  className="size-11 rounded-xl border border-warmborder grid place-items-center text-espresso"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
              <img
                src={previewPhoto.url}
                alt={`Foto absen ${previewPhoto.name}`}
                className="w-full aspect-square object-cover rounded-xl border border-warmborder"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // BERANDA DEFAULT (Role lain di Tampilan Sederhana: ADMIN, DIREKSI, SUPERADMIN, dll.)
  // =========================================================================
  const activeTasks = tasks.filter((task) => task.count > 0);
  const clearedTasks = tasks.filter((task) => task.count <= 0);
  const hasLeadMenu = !['REFERRAL_PARTNER', 'CLIPPER', 'LANDOWNER'].includes(normalizedRole);

  return (
    <div className="space-y-6 pb-8">
      <div className="se-clay-card rounded-[24px] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-sm font-extrabold text-terracotta">Beranda {plainRole(role)}</span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-espresso mt-0.5">
              {sapaan}, {userName || 'Sahabat'}.
            </h1>
            <p className="text-sm text-warmmuted mt-1">
              {activeTasks.length > 0
                ? `Ada ${activeTasks.length} hal yang menunggu Anda hari ini di ${projectName}.`
                : `Semua tugas hari ini di ${projectName} sudah ditangani.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-sandstone shrink-0"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" /> Muat Ulang
          </button>
        </div>
      </div>

      {error && <PageErrorState message={error} onRetry={() => void load()} />}

      {activeTasks.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activeTasks.map((task) => (
            <TaskCard
              key={task.id}
              title={task.title}
              hint={task.hint}
              count={task.count}
              ctaLabel={task.ctaLabel}
              tone={task.tone}
              onAction={() => onNavigate(task.targetView, task.targetTab)}
            />
          ))}
        </div>
      ) : (
        !error && (
          <PageEmptyState
            title="Semua beres untuk sekarang"
            description="Tidak ada tugas yang menunggu. Anda bisa membuka daftar lead atau menu utama lainnya."
            actionLabel={hasLeadMenu ? 'Buka Pipeline' : 'Buka Portal Saya'}
            onAction={() => onNavigate(hasLeadMenu ? 'pipeline' : 'dashboard')}
          />
        )
      )}

      {clearedTasks.length > 0 && (
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-warmmuted mb-3">Sudah beres</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {clearedTasks.map((task) => (
              <TaskCard
                key={task.id}
                title={task.title}
                hint={task.hint}
                count={0}
                ctaLabel={task.ctaLabel}
                tone="info"
                onAction={() => onNavigate(task.targetView, task.targetTab)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
