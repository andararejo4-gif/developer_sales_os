import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, RotateCcw } from 'lucide-react';

interface RundownItem {
  timeRange: string;
  activity: string;
  location: string;
  notes?: string;
}

interface SeRundownCarouselProps {
  schedule: RundownItem[];
}

function parseTimeRange(range: string): { startMin: number; endMin: number } | null {
  const matches = String(range || '').match(/(\d{1,2})[:.](\d{2})/g);
  if (!matches || matches.length < 2) return null;
  const toMin = (s: string) => {
    const [h, m] = s.replace('.', ':').split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    return h * 60 + m;
  };
  const startMin = toMin(matches[0]);
  const endMin = toMin(matches[1]);
  if (startMin === null || endMin === null || endMin <= startMin) return null;
  return { startMin, endMin };
}

function getNowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export const SeRundownCarousel: React.FC<SeRundownCarouselProps> = ({ schedule }) => {
  const [nowMin, setNowMin] = useState<number>(getNowMinutes);
  const parsed = useMemo(() => schedule.map((s) => parseTimeRange(s.timeRange)), [schedule]);

  const activeScheduleIdx = useMemo(() => {
    const hit = parsed.findIndex((p) => p && nowMin >= p.startMin && nowMin < p.endMin);
    return hit >= 0 ? hit : 0;
  }, [parsed, nowMin]);

  const [slideIdx, setSlideIdx] = useState<number>(activeScheduleIdx);
  const [manualPaused, setManualPaused] = useState<boolean>(false);
  const touchStartX = useRef<number | null>(null);
  const lastAutoIdx = useRef<number>(activeScheduleIdx);

  // Perbarui jam setiap 30 detik agar auto-slide & warna urgensi real-time
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMin(getNowMinutes());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Otomatis slide dari kanan ke kiri saat slot jam berganti (bila tidak sedang di-pause user)
  useEffect(() => {
    if (activeScheduleIdx !== lastAutoIdx.current) {
      lastAutoIdx.current = activeScheduleIdx;
      if (!manualPaused) {
        setSlideIdx(activeScheduleIdx);
      }
    }
  }, [activeScheduleIdx, manualPaused]);

  if (!schedule || schedule.length === 0) return null;

  const clampedIdx = Math.max(0, Math.min(schedule.length - 1, slideIdx));

  const goTo = (nextIdx: number, manual = true) => {
    const target = (nextIdx + schedule.length) % schedule.length;
    setSlideIdx(target);
    if (manual) setManualPaused(target !== activeScheduleIdx);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) goTo(clampedIdx + 1, true);
    else goTo(clampedIdx - 1, true);
  };

  const renderSlotState = (idx: number) => {
    const p = parsed[idx];
    if (!p) {
      return {
        tone: 'neutral' as const,
        label: 'Terjadwal',
        progressPct: 0,
        cardCls: 'bg-[#F5FAF6] dark:bg-[#15251C] border-[#D4E4D8] dark:border-[#86EFAC]/16 text-[#0E291A] dark:text-[#EEF7F0]',
        pillCls: 'bg-[#EBF4EE] dark:bg-[#1D3528] text-[#143321] dark:text-[#CBE0D1]',
        barCls: 'bg-[#15803D] dark:bg-[#22C55E]',
      };
    }
    if (nowMin >= p.endMin) {
      return {
        tone: 'done' as const,
        label: 'Selesai',
        progressPct: 100,
        cardCls: 'bg-[#F5FAF6] dark:bg-[#122018] border-[#D4E4D8] dark:border-[#86EFAC]/12 text-[#4F6B59] dark:text-[#9BB6A4]',
        pillCls: 'bg-[#EBF4EE] dark:bg-[#1B2F23] text-[#4F6B59] dark:text-[#9BB6A4]',
        barCls: 'bg-[#15803D]/50',
      };
    }
    if (nowMin < p.startMin) {
      const waitMin = p.startMin - nowMin;
      return {
        tone: 'upcoming' as const,
        label: `Mulai ${waitMin >= 60 ? `${Math.floor(waitMin / 60)}j ${waitMin % 60}m` : `${waitMin} mnt`} lagi`,
        progressPct: 0,
        cardCls: 'bg-white dark:bg-[#15251C] border-[#D4E4D8] dark:border-[#86EFAC]/16 text-[#0E291A] dark:text-[#EEF7F0]',
        pillCls: 'bg-[#EBF4EE] dark:bg-[#1D3528] text-[#143321] dark:text-[#CBE0D1]',
        barCls: 'bg-[#15803D] dark:bg-[#22C55E]',
      };
    }
    const minsLeft = Math.max(0, p.endMin - nowMin);
    const total = Math.max(1, p.endMin - p.startMin);
    const progressPct = Math.min(100, Math.round(((nowMin - p.startMin) / total) * 100));

    if (minsLeft < 5) {
      return {
        tone: 'critical' as const,
        label: `Segera pindah · ${minsLeft} mnt`,
        progressPct,
        cardCls: 'bg-red-50 dark:bg-rose-950/40 border-red-400 dark:border-rose-500/45 text-[#7F1D1D] dark:text-rose-200',
        pillCls: 'bg-[#DC2626] text-white',
        barCls: 'bg-[#DC2626]',
      };
    }
    if (minsLeft <= 15) {
      return {
        tone: 'warning' as const,
        label: `Hampir selesai · ${minsLeft} mnt`,
        progressPct,
        cardCls: 'bg-amber-50 dark:bg-amber-950/35 border-amber-400 dark:border-amber-500/45 text-[#78350F] dark:text-amber-200',
        pillCls: 'bg-[#B45309] text-white',
        barCls: 'bg-[#F59E0B]',
      };
    }
    return {
      tone: 'active' as const,
      label: `Aktif · ${minsLeft} mnt tersisa`,
      progressPct,
      cardCls: 'bg-[#ECFDF3] dark:bg-[#163423] border-[#86EFAC] dark:border-[#86EFAC]/38 text-[#0E291A] dark:text-[#ECFDF3]',
      pillCls: 'bg-[#15803D] text-white',
      barCls: 'bg-[#16A34A]',
    };
  };

  return (
    <section className="space-y-2.5" aria-label="Rundown Jadwal Per Jam">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="size-4 text-[#15803D] shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-espresso truncate">
            Rundown Jam ({clampedIdx + 1}/{schedule.length})
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {manualPaused && (
            <button
              type="button"
              onClick={() => {
                setManualPaused(false);
                setSlideIdx(activeScheduleIdx);
              }}
              className="min-h-[32px] px-2.5 rounded-full bg-[#143321] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>Jam Kini</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Jadwal sebelumnya"
            onClick={() => goTo(clampedIdx - 1, true)}
            className="size-8 rounded-full bg-white dark:bg-[#192C21] border border-[#D4E4D8] dark:border-[#86EFAC]/18 text-[#143321] dark:text-[#EEF7F0] grid place-items-center hover:bg-[#DCFCE7] dark:hover:bg-[#234130] cursor-pointer"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Jadwal berikutnya"
            onClick={() => goTo(clampedIdx + 1, true)}
            className="size-8 rounded-full bg-white dark:bg-[#192C21] border border-[#D4E4D8] dark:border-[#86EFAC]/18 text-[#143321] dark:text-[#EEF7F0] grid place-items-center hover:bg-[#DCFCE7] dark:hover:bg-[#234130] cursor-pointer"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel Track (Slide Halus Kanan ke Kiri) */}
      <div
        className="overflow-hidden rounded-[22px]"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translate3d(-${clampedIdx * 100}%, 0, 0)` }}
        >
          {schedule.map((item, idx) => {
            const st = renderSlotState(idx);
            return (
              <div key={`${item.timeRange}-${idx}`} className="w-full shrink-0">
                <div className={`rounded-[22px] border p-4 space-y-2.5 transition-colors duration-300 ${st.cardCls}`}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono text-xs font-extrabold tracking-tight tabular-nums">
                      {item.timeRange}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${st.pillCls}`}>
                      {st.label}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-extrabold leading-snug">{item.activity}</p>
                    <p className="text-xs opacity-80 mt-0.5 inline-flex items-center gap-1">
                      <MapPin className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.location}</span>
                    </p>
                    {item.notes ? (
                      <p className="text-[11px] opacity-75 mt-1 line-clamp-1">{item.notes}</p>
                    ) : null}
                  </div>

                  <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/12 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${st.barCls}`}
                      style={{ width: `${st.progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dot Indicators */}
      <div className="flex items-center justify-center gap-1.5 pt-0.5">
        {schedule.map((_, idx) => {
          const active = idx === clampedIdx;
          const isNow = idx === activeScheduleIdx;
          return (
            <button
              key={idx}
              type="button"
              aria-label={`Pilih slot jadwal ${idx + 1}`}
              onClick={() => goTo(idx, true)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                active
                  ? 'w-6 bg-[#143321] dark:bg-[#86EFAC]'
                  : isNow
                  ? 'w-2 bg-[#16A34A]'
                  : 'w-2 bg-[#C8DBD0] dark:bg-[#2E4D3B] hover:bg-[#86EFAC]'
              }`}
            />
          );
        })}
      </div>
    </section>
  );
};
