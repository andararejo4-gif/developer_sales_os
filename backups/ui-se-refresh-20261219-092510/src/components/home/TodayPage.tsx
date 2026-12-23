import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Percent,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import type { DashboardView } from '../../lib/navigation/router';
import { plainRole } from '../../lib/ux/labels';
import { formatLeadDisplayLabel } from '../../lib/pipeline/lead-label';
import { PageEmptyState, PageErrorState, PageLoadingState } from '../ui/PageStateView';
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

interface TodayPageProps {
  role: string;
  userName: string;
  projectId: string;
  projectName: string;
  setupDone: number;
  setupTotal: number;
  onNavigate: (view: DashboardView, tab?: string) => void;
  onQuickAddLead?: () => void;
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
}: TodayPageProps) {
  const [tasks, setTasks] = useState<TodayTask[]>([]);
  const [summary, setSummary] = useState<SimpleSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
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
    return <PageLoadingState message="Memuat beranda dan tugas hari ini..." />;
  }

  if (error && !summary && tasks.length === 0) {
    return <PageErrorState message={error} onRetry={() => void load()} />;
  }

  // =========================================================================
  // BERANDA SE (Tampilan Sederhana): Tepat 3 hal inti + status absen
  // (Target hari ini, Tugas jatuh tempo, 1 Tombol aksi utama. Tanpa Chat/Call/Door-to-Door)
  // =========================================================================
  if (isSe && summary) {
    const progressPct = Math.min(100, Math.round((summary.leadsAddedToday / Math.max(1, summary.targetLeadsDaily)) * 100));
    const hasAttended = Boolean(summary.myAttendance);

    return (
      <div className="space-y-5 pb-8">
        <header className="bg-[#143321] border border-[#143321] rounded-[24px] p-5 sm:p-6 flex items-center justify-between gap-3 shadow-[0_12px_30px_rgba(14,41,26,0.12)]">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#86EFAC]">Beranda Sales Executive</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 truncate">
              {sapaan}, {userName || 'Tim Sales'}
            </h1>
            <p className="text-sm text-[#D1FAE5]/80 mt-0.5 truncate">{projectName}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Muat ulang beranda"
            className="min-h-[48px] min-w-[48px] px-3.5 rounded-xl border border-white/20 bg-white/10 text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-white/15 shrink-0 focus-visible:ring-white"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Muat Ulang</span>
          </button>
        </header>

        {/* Pengingat Absen 08.00-08.10 jika belum absen */}
        {!hasAttended ? (
          <section className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Camera className="size-6 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-base font-extrabold text-espresso">Belum Absen Hari Ini</h2>
                <p className="text-sm text-espresso/80 mt-0.5">
                  Jam absen pukul 08.00 sampai 08.10 WIB dengan upload foto.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('lapangan', 'absen')}
              className="min-h-[48px] px-5 rounded-xl bg-espresso text-white text-base font-bold shrink-0 hover:opacity-95"
            >
              Absen Sekarang
            </button>
          </section>
        ) : (
          <div className="rounded-2xl border-2 border-lime-700/30 bg-lime-50 px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-olive">
              <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
              <span className="text-sm font-extrabold">
                Sudah Absen pukul {formatJamWib(summary.myAttendance?.checkInAt)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('lapangan', 'absen')}
              className="min-h-[44px] px-3 rounded-lg text-sm font-bold text-olive underline"
            >
              Lihat
            </button>
          </div>
        )}

        {/* 1. TARGET HARI INI */}
        <section aria-labelledby="se-target-heading" className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="se-target-heading" className="text-base font-extrabold text-espresso">
                1. Target Hari Ini
              </h2>
              <p className="text-sm text-warmmuted mt-0.5">
                Lead baru yang Anda catat hari ini
              </p>
            </div>
            <p className="text-3xl font-extrabold text-espresso tabular-nums">
              {summary.leadsAddedToday}
              <span className="text-base font-semibold text-warmmuted"> / {summary.targetLeadsDaily}</span>
            </p>
          </div>
          <div className="h-3.5 rounded-full bg-sandstone overflow-hidden" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
            <div
              className={`h-full rounded-full transition-all ${progressPct >= 100 ? 'bg-olive' : 'bg-terracotta'}`}
              style={{ width: `${Math.max(6, progressPct)}%` }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl bg-sandstone p-3.5">
              <p className="text-sm font-semibold text-warmmuted">Butuh Respons</p>
              <p className="text-2xl font-extrabold text-espresso tabular-nums mt-0.5">{summary.needResponseCount}</p>
            </div>
            <div className="rounded-xl bg-sandstone p-3.5">
              <p className="text-sm font-semibold text-warmmuted">Booking Aktif</p>
              <p className="text-2xl font-extrabold text-espresso tabular-nums mt-0.5">{summary.myBookingsCount}</p>
            </div>
          </div>
        </section>

        {/* 2. TUGAS JATUH TEMPO */}
        <section aria-labelledby="se-due-heading" className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CalendarClock className="size-5 text-rose-700 shrink-0" aria-hidden="true" />
              <h2 id="se-due-heading" className="text-base font-extrabold text-espresso">
                2. Tugas Jatuh Tempo ({summary.dueFollowupCount})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pipeline', 'followup')}
              className="min-h-[44px] px-3 rounded-lg text-sm font-bold text-terracotta hover:bg-sandstone"
            >
              Semua Checklist
            </button>
          </div>

          {summary.dueFollowupList.length === 0 ? (
            <div className="rounded-xl bg-sandstone p-4 text-base text-espresso">
              Tidak ada tindak lanjut yang jatuh tempo hari ini. Anda bisa menambah lead baru atau mengisi KPI harian.
            </div>
          ) : (
            <ul className="divide-y divide-warmborder">
              {summary.dueFollowupList.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('pipeline')}
                    className="w-full min-h-[52px] text-left flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 hover:bg-sandstone"
                  >
                    <div className="min-w-0">
                      <p className="text-base font-bold text-espresso truncate">
                        {formatLeadDisplayLabel(item)}
                      </p>
                      <p className="text-sm text-rose-700 font-semibold mt-0.5">
                        Jadwal: {item.next_action_date} · Tahap: {item.stage}
                      </p>
                    </div>
                    <ChevronRight className="size-5 text-warmmuted shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. TOMBOL AKSI UTAMA */}
        <section aria-label="Aksi Utama" className="space-y-3">
          <button
            type="button"
            onClick={() => (onQuickAddLead ? onQuickAddLead() : onNavigate('pipeline', 'new'))}
            className="w-full min-h-[56px] px-6 rounded-2xl bg-[#143321] text-white text-lg font-extrabold flex items-center justify-center gap-2.5 shadow-[0_8px_20px_rgba(14,41,26,0.16)] hover:bg-[#15803D] active:scale-[0.99] transition-transform focus-visible:ring-[#15803D]"
          >
            <Plus className="size-6 shrink-0" aria-hidden="true" />
            <span>Input Lead Baru</span>
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold hover:bg-sandstone"
            >
              Buka Pipeline
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kinerja_se', 'laporan')}
              className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold hover:bg-sandstone"
            >
              Isi KPI & Laporan
            </button>
          </div>
        </section>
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
        <header className="bg-white border-2 border-warmborder rounded-2xl p-5 flex items-center justify-between gap-3">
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

        <section className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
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
            className="min-h-[54px] px-5 rounded-2xl bg-terracotta text-white text-base font-extrabold flex items-center justify-center gap-2"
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
        <header className="bg-white border-2 border-warmborder rounded-2xl p-5 flex items-center justify-between gap-3">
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
          <div className="bg-white border-2 border-warmborder rounded-2xl p-5">
            <p className="text-sm font-bold text-warmmuted">Lead Baru Hari Ini</p>
            <p className="text-3xl font-extrabold text-espresso tabular-nums mt-1">{summary.leadsAddedToday}</p>
            <p className="text-sm text-warmmuted mt-1">{summary.dueFollowupCount} tindak lanjut jatuh tempo</p>
          </div>
          <div className="bg-white border-2 border-warmborder rounded-2xl p-5">
            <p className="text-sm font-bold text-warmmuted">Booking / Akad Aktif</p>
            <p className="text-3xl font-extrabold text-espresso tabular-nums mt-1">{summary.myBookingsCount}</p>
            <p className="text-sm text-warmmuted mt-1">{summary.needResponseCount} lead butuh respons</p>
          </div>
          <div className="bg-white border-2 border-warmborder rounded-2xl p-5 flex flex-col justify-between gap-3">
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
        <section aria-labelledby="sm-absen-heading" className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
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
            <div className="bg-white rounded-2xl max-w-md w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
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
      <div className="bg-white border-2 border-warmborder rounded-2xl p-5 sm:p-6">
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
