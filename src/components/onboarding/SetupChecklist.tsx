import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { SETUP_STEPS, countDoneSteps, type SetupStepId } from '../../lib/ux/preferences';

interface SetupChecklistProps {
  setup: Record<string, boolean>;
  onToggle: (stepId: SetupStepId, done: boolean) => void;
  onOpenStep?: (stepId: SetupStepId) => void;
  compact?: boolean;
}

export function SetupChecklist({ setup, onToggle, onOpenStep, compact }: SetupChecklistProps) {
  const done = countDoneSteps(setup);
  const progressPct = Math.round((done / SETUP_STEPS.length) * 100);

  return (
    <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-warmborder">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-espresso">Persiapan sistem</h3>
            <p className="text-xs text-warmmuted mt-0.5">
              {done} dari {SETUP_STEPS.length} langkah selesai. Checklist hilang otomatis setelah semua beres.
            </p>
          </div>
          <span className="text-xs font-black text-terracotta">{progressPct}%</span>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-sandstone overflow-hidden">
          <div className="h-full rounded-full bg-terracotta transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <ul className="divide-y divide-warmborder">
        {SETUP_STEPS.map((step, index) => {
          const isDone = Boolean(setup[step.id]);
          return (
            <li key={step.id} className="p-4 flex items-start gap-3">
              <button
                type="button"
                onClick={() => onToggle(step.id, !isDone)}
                aria-label={isDone ? `Tandai ${step.title} belum selesai` : `Tandai ${step.title} selesai`}
                className="shrink-0 mt-0.5 cursor-pointer"
              >
                {isDone ? (
                  <CheckCircle2 className="size-5 text-emerald-600" />
                ) : (
                  <Circle className="size-5 text-warmmuted" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-bold ${isDone ? 'text-warmmuted line-through' : 'text-espresso'}`}>
                  {index + 1}. {step.title}
                </p>
                {!compact && <p className="text-[11px] text-warmmuted mt-0.5 leading-snug">{step.hint}</p>}
              </div>
              {onOpenStep && (
                <button
                  type="button"
                  onClick={() => onOpenStep(step.id)}
                  className="shrink-0 h-8 px-3 rounded-lg border border-warmborder bg-white text-[11px] font-semibold text-espresso hover:bg-sandstone cursor-pointer inline-flex items-center gap-1"
                >
                  Buka <ArrowRight className="size-3" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
