import { AlertCircle, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

export type TaskTone = 'urgent' | 'warn' | 'info';

interface TaskCardProps {
  title: string;
  hint: string;
  count: number;
  ctaLabel: string;
  tone: TaskTone;
  onAction: () => void;
}

const TONE_STYLES: Record<TaskTone, { wrap: string; badge: string; icon: typeof Clock }> = {
  urgent: {
    wrap: 'border-rose-200 bg-rose-50/60',
    badge: 'bg-rose-600 text-white',
    icon: AlertCircle,
  },
  warn: {
    wrap: 'border-amber-200 bg-amber-50/60',
    badge: 'bg-amber-500 text-white',
    icon: Clock,
  },
  info: {
    wrap: 'border-warmborder bg-white',
    badge: 'bg-sandstone text-espresso',
    icon: CheckCircle2,
  },
};

export function TaskCard({ title, hint, count, ctaLabel, tone, onAction }: TaskCardProps) {
  const style = TONE_STYLES[tone];
  const Icon = style.icon;
  const isEmpty = count <= 0;

  return (
    <div className={`rounded-2xl border p-4 shadow-2xs flex flex-col gap-3 ${isEmpty ? 'border-warmborder bg-white' : style.wrap}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-espresso">{title}</p>
          <p className="text-[11px] text-warmmuted mt-0.5 leading-snug">{hint}</p>
        </div>
        <span className={`shrink-0 size-9 rounded-xl grid place-items-center text-sm font-black ${style.badge}`}>
          {isEmpty ? <Icon className="size-4" /> : count}
        </span>
      </div>
      {isEmpty ? (
        <p className="text-[11px] font-semibold text-emerald-700">Tidak ada yang menunggu.</p>
      ) : (
        <button
          type="button"
          onClick={onAction}
          className="self-start h-9 px-3.5 rounded-xl bg-espresso text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-espresso/90 cursor-pointer"
        >
          {ctaLabel}
          <ArrowRight className="size-3.5" />
        </button>
      )}
    </div>
  );
}
