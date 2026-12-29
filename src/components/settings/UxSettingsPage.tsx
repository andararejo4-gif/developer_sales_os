import { BookOpen, CheckCircle2, LayoutDashboard, Settings, User } from 'lucide-react';
import { PLAIN_LABELS } from '../../lib/ux/labels';
import type { SetupStepId, UxMode } from '../../lib/ux/preferences';
import { SetupChecklist } from '../onboarding/SetupChecklist';
import { SalesTargetSettingsCard } from './SalesTargetSettingsCard';

interface UxSettingsPageProps {
  role: string;
  rawRole?: string;
  projectName: string;
  mode: UxMode;
  setup: Record<string, boolean>;
  onChangeMode: (mode: UxMode) => void;
  onToggleStep: (stepId: SetupStepId, done: boolean) => void;
  onOpenGuide: () => void;
  onOpenProfile: () => void;
}

const MODE_OPTIONS: { id: UxMode; title: string; hint: string; icon: typeof LayoutDashboard }[] = [
  {
    id: 'simple',
    title: 'Tampilan Sederhana',
    hint: 'Menu dibatasi 6 entri berbahasa awam. Cocok untuk pemakaian harian.',
    icon: LayoutDashboard,
  },
  {
    id: 'advanced',
    title: 'Mode Lanjutan',
    hint: 'Semua menu lama tampil, termasuk istilah teknis untuk operator berpengalaman.',
    icon: Settings,
  },
];

export function UxSettingsPage({
  role,
  rawRole,
  projectName,
  mode,
  setup,
  onChangeMode,
  onToggleStep,
  onOpenGuide,
  onOpenProfile,
}: UxSettingsPageProps) {
  return (
    <div className="space-y-5">
      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
        <h2 className="text-lg font-extrabold text-espresso">Pengaturan</h2>
        <p className="text-xs text-warmmuted mt-1">
          Atur tampilan, profil, dan persiapan sistem untuk {projectName} sebagai {role}.
        </p>
      </div>

      <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-warmborder">
          <p className="text-sm font-bold text-espresso">Tampilan</p>
          <p className="text-[11px] text-warmmuted mt-0.5">Pilihan disimpan per akun dan bisa diubah kapan saja.</p>
        </div>
        <div className="divide-y divide-warmborder">
          {MODE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangeMode(option.id)}
                className={`w-full text-left p-4 flex items-start gap-3 cursor-pointer transition-colors ${
                  active ? 'bg-amber-50/70' : 'hover:bg-sandstone/60'
                }`}
              >
                <span className={`size-9 rounded-xl grid place-items-center shrink-0 border ${active ? 'bg-white border-amber-200' : 'bg-sandstone border-warmborder'}`}>
                  <Icon className="size-4 text-terracotta" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-bold text-espresso">{option.title}</span>
                    {active && <CheckCircle2 className="size-4 text-emerald-600" />}
                  </span>
                  <span className="block text-[11px] text-warmmuted mt-0.5 leading-snug">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <SetupChecklist setup={setup} onToggle={onToggleStep} compact />

      <SalesTargetSettingsCard role={rawRole || role} />

      <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-warmborder">
          <p className="text-sm font-bold text-espresso">Bantuan &amp; akun</p>
        </div>
        <div className="divide-y divide-warmborder">
          <button
            type="button"
            onClick={onOpenGuide}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-sandstone/60 cursor-pointer"
          >
            <BookOpen className="size-4 text-terracotta shrink-0" />
            <span className="text-xs font-semibold text-espresso">Buka panduan &amp; daftar istilah</span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-sandstone/60 cursor-pointer"
          >
            <User className="size-4 text-terracotta shrink-0" />
            <span className="text-xs font-semibold text-espresso">Profil &amp; keamanan akun</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-warmborder">
          <p className="text-sm font-bold text-espresso">Istilah lama yang diganti</p>
          <p className="text-[11px] text-warmmuted mt-0.5">Referensi cepat bila melihat istilah di menu Mode Lanjutan.</p>
        </div>
        <ul className="divide-y divide-warmborder">
          {Object.entries(PLAIN_LABELS)
            .slice(0, 10)
            .map(([term, simple]) => (
              <li key={term} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold text-warmmuted line-through">{term}</span>
                <span className="text-[11px] font-bold text-espresso text-right">{simple}</span>
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}
