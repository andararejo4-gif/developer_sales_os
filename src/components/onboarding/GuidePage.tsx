import { useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import { GLOSSARY, plainRole } from '../../lib/ux/labels';
import type { SetupStepId } from '../../lib/ux/preferences';
import type { DashboardView } from '../../lib/navigation/router';
import { SetupChecklist } from './SetupChecklist';

interface GuidePageProps {
  role: string;
  setup: Record<string, boolean>;
  onToggleStep: (stepId: SetupStepId, done: boolean) => void;
  onNavigate: (view: DashboardView, tab?: string) => void;
}

const STEP_TARGETS: Record<SetupStepId, { view: DashboardView; tab?: string }> = {
  project: { view: 'settings' },
  units: { view: 'unit_park' },
  pricing: { view: 'product', tab: 'komisi' },
  team: { view: 'org_users' },
  publish: { view: 'website' },
};

export function GuidePage({ role, setup, onToggleStep, onNavigate }: GuidePageProps) {
  const [glossaryOpen, setGlossaryOpen] = useState<boolean>(false);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-warmborder rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="size-10 rounded-xl bg-amber-50 border border-amber-200 grid place-items-center shrink-0">
            <BookOpen className="size-5 text-terracotta" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-espresso">Panduan {plainRole(role)}</h2>
            <p className="text-xs text-warmmuted mt-1 leading-relaxed">
              Lima langkah singkat untuk menyiapkan sistem sampai siap dipakai dan dipublikasikan.
              Setiap langkah punya satu tombol aksi, dan boleh dilewati dulu.
            </p>
          </div>
        </div>
      </div>

      <SetupChecklist
        setup={setup}
        onToggle={onToggleStep}
        onOpenStep={(stepId) => {
          const target = STEP_TARGETS[stepId];
          onNavigate(target.view, target.tab);
        }}
      />

      <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setGlossaryOpen((prev) => !prev)}
          className="w-full p-4 flex items-center justify-between gap-3 hover:bg-sandstone/60 cursor-pointer"
        >
          <div className="text-left">
            <p className="text-sm font-bold text-espresso">Arti istilah penting</p>
            <p className="text-[11px] text-warmmuted mt-0.5">{GLOSSARY.length} istilah yang sering muncul di sistem.</p>
          </div>
          <ChevronDown className={`size-4 text-warmmuted transition-transform ${glossaryOpen ? 'rotate-180' : ''}`} />
        </button>
        {glossaryOpen && (
          <ul className="divide-y divide-warmborder border-t border-warmborder">
            {GLOSSARY.map((entry) => (
              <li key={entry.term} className="px-4 py-3">
                <p className="text-xs font-bold text-espresso">{entry.term}</p>
                <p className="text-[11px] text-warmmuted mt-0.5 leading-snug">{entry.simple}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
