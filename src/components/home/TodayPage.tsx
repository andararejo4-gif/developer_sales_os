import { useCallback, useEffect, useState } from 'react';
import { BookOpen, RefreshCw, Sparkles } from 'lucide-react';
import type { DashboardView } from '../../lib/navigation/router';
import { plainRole } from '../../lib/ux/labels';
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

interface TodayPageProps {
  role: string;
  userName: string;
  projectId: string;
  projectName: string;
  setupDone: number;
  setupTotal: number;
  onNavigate: (view: DashboardView, tab?: string) => void;
}

export function TodayPage({
  role,
  userName,
  projectId,
  projectName,
  setupDone,
  setupTotal,
  onNavigate,
}: TodayPageProps) {
  const [tasks, setTasks] = useState<TodayTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/today-tasks?projectId=${encodeURIComponent(projectId)}`);
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat tugas');
      setTasks(Array.isArray(json.tasks) ? json.tasks : []);
    } catch {
      setError('Daftar tugas belum bisa dimuat. Coba lagi sebentar.');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeTasks = tasks.filter((task) => task.count > 0);
  const clearedTasks = tasks.filter((task) => task.count <= 0);
  const setupComplete = setupTotal > 0 && setupDone >= setupTotal;
  const jam = new Date().getHours();
  const sapaan = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 19 ? 'Selamat sore' : 'Selamat malam';
  const hasLeadMenu = !['REFERRAL_PARTNER', 'CLIPPER', 'LANDOWNER'].includes(role);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-warmborder rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-terracotta">Beranda {plainRole(role)}</span>
            <h2 className="text-lg sm:text-xl font-extrabold text-espresso mt-0.5">
              {sapaan}, {userName || 'Sahabat'}.
            </h2>
            <p className="text-xs text-warmmuted mt-1">
              {activeTasks.length > 0
                ? `Ada ${activeTasks.length} hal yang menunggu Anda hari ini di ${projectName}.`
                : `Tidak ada yang menunggu di ${projectName}. Waktu yang tepat untuk follow-up lead hangat.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="h-9 px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold flex items-center justify-center gap-2 hover:bg-sandstone cursor-pointer shrink-0"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
          </button>
        </div>
      </div>

      {!setupComplete && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="size-9 rounded-xl bg-white border border-amber-200 grid place-items-center shrink-0">
              <Sparkles className="size-4 text-terracotta" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-espresso">Siapkan sistem dalam {setupTotal} langkah</p>
              <p className="text-[11px] text-warmmuted mt-0.5">
                {setupDone} dari {setupTotal} langkah selesai. Ikuti panduan agar proyek bisa dipublikasikan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('guide')}
            className="h-9 px-3.5 rounded-xl bg-espresso text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-espresso/90 cursor-pointer shrink-0"
          >
            <BookOpen className="size-3.5" /> Lanjutkan setup
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">{error}</div>
      )}

      {loading && tasks.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 rounded-2xl border border-warmborder bg-white/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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

          {activeTasks.length === 0 && !error && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="text-sm font-bold text-emerald-800">Semua beres untuk sekarang.</p>
              <p className="text-[11px] text-emerald-700 mt-1">
                Tidak ada tugas yang menunggu. Anda bisa menambah lead baru atau membaca panduan singkat.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => onNavigate(hasLeadMenu ? 'pipeline' : 'dashboard')}
                  className="h-9 px-3.5 rounded-xl bg-espresso text-white text-xs font-semibold hover:bg-espresso/90 cursor-pointer"
                >
                  {hasLeadMenu ? 'Buka daftar lead' : 'Buka portal saya'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('guide')}
                  className="h-9 px-3.5 rounded-xl border border-emerald-300 bg-white text-emerald-800 text-xs font-semibold hover:bg-emerald-50 cursor-pointer"
                >
                  Baca panduan
                </button>
              </div>
            </div>
          )}

          {clearedTasks.length > 0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-warmmuted mb-2">Sudah beres</p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
        </>
      )}
    </div>
  );
}
