import React, { useEffect, useState } from 'react';

const CIRCUMFERENCE = 314.16;

function useSeEasedProgress(resetKey: string, durationMs = 1150): number {
  const [popupState, setPopupState] = useState<{ open: boolean; ready: boolean }>(() => {
    if (typeof window === 'undefined') return { open: false, ready: true };
    const saved = (window as unknown as { __dsosSePopupState?: { open: boolean; ready: boolean } }).__dsosSePopupState;
    return saved ?? { open: false, ready: false };
  });
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    const onPopupState = (e: Event) => {
      const detail = (e as CustomEvent<{ open?: boolean; ready?: boolean }>).detail;
      setPopupState({
        open: Boolean(detail?.open),
        ready: detail?.ready ?? true,
      });
    };
    window.addEventListener('dsos:se-popup-state', onPopupState);
    const fallbackTimer = window.setTimeout(() => {
      setPopupState((prev) => (prev.ready ? prev : { ...prev, ready: true }));
    }, 1500);
    return () => {
      window.removeEventListener('dsos:se-popup-state', onPopupState);
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  useEffect(() => {
    if (popupState.open || !popupState.ready) {
      setProgress(0);
      return;
    }

    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const raw = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - raw, 3);
      setProgress(eased);
      if (raw < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setProgress(1);
      }
    };

    setProgress(0);
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [resetKey, popupState.open, popupState.ready, durationMs]);

  return progress;
}

interface SeKpiGaugeProps {
  score: number;
  maxScore: number;
  stroke: string;
  periodKey: string;
}

export const SeKpiGauge: React.FC<SeKpiGaugeProps> = ({
  score,
  maxScore,
  stroke,
  periodKey,
}) => {
  const safeTarget = Math.max(0, Number(score || 0));
  const progress = useSeEasedProgress(periodKey);
  const displayScore = safeTarget * progress;

  const pct = Math.min(100, Math.max(0, (displayScore / Math.max(1, maxScore)) * 100));
  const dashOffset = Math.max(0, Math.min(CIRCUMFERENCE, CIRCUMFERENCE - (pct / 100) * CIRCUMFERENCE));
  const formattedScore = Number.isInteger(safeTarget)
    ? Math.round(displayScore).toString()
    : displayScore.toFixed(1);

  return (
    <div className="relative size-22 sm:size-28 shrink-0 grid place-items-center">
      <svg viewBox="0 0 120 120" className="size-22 sm:size-28 -rotate-90">
        <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute text-center">
        <p className="se-display text-2xl font-extrabold tabular-nums leading-none text-white">
          {formattedScore}
        </p>
        <p className="text-[11px] text-white/75 mt-1">/ {maxScore}</p>
      </div>
    </div>
  );
};

export const SeAnimNumber: React.FC<{
  value: number;
  resetKey?: string;
  decimals?: number;
  formatter?: (val: number) => string;
}> = ({ value, resetKey = 'se-dash', decimals = 0, formatter }) => {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const progress = useSeEasedProgress(resetKey);
  const current = safeTarget * progress;

  if (formatter) {
    return <>{formatter(Math.round(current))}</>;
  }
  return <>{decimals > 0 ? current.toFixed(decimals) : Math.round(current)}</>;
};

export const SeAnimBar: React.FC<{
  widthPct: number;
  className?: string;
  resetKey?: string;
}> = ({ widthPct, className = '', resetKey = 'se-dash' }) => {
  const progress = useSeEasedProgress(resetKey);
  const currentWidth = Math.max(0, Math.min(100, widthPct * progress));
  return <div className={className} style={{ width: `${currentWidth}%` }} />;
};
