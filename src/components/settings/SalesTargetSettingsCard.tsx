import React, { useEffect, useState } from 'react';
import { Check, Target } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface SalesTargetSettingsCardProps {
  role: string;
  onSaved?: () => void;
}

const EDITABLE_ROLES = new Set(['SM', 'SALES_MANAGER', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT']);

export const SalesTargetSettingsCard: React.FC<SalesTargetSettingsCardProps> = ({ role, onSaved }) => {
  const canEdit = EDITABLE_ROLES.has(String(role || '').toUpperCase());
  const [dailyLeadTarget, setDailyLeadTarget] = useState(8);
  const [weeklyWorkingDays, setWeeklyWorkingDays] = useState(6);
  const [monthlyWorkingDays, setMonthlyWorkingDays] = useState(26);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const session = loadAuthSession();
    const headers: Record<string, string> = {};
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
    let cancelled = false;
    fetch('/api/tenant/sales-targets', { credentials: 'include', headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.config) return;
        setDailyLeadTarget(Number(json.config.dailyLeadTarget) || 8);
        setWeeklyWorkingDays(Number(json.config.weeklyWorkingDays) || 6);
        setMonthlyWorkingDays(Number(json.config.monthlyWorkingDays) || 26);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setMsg(null);
    const session = loadAuthSession();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
    try {
      const res = await fetch('/api/tenant/sales-targets', {
        method: 'PUT',
        credentials: 'include',
        headers,
        body: JSON.stringify({ dailyLeadTarget, weeklyWorkingDays, monthlyWorkingDays }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setMsg({ type: 'err', text: json.error || 'Gagal menyimpan pengaturan target.' });
        return;
      }
      setMsg({ type: 'ok', text: 'Target lead & hari kerja tersimpan ke database.' });
      if (onSaved) onSaved();
    } catch {
      setMsg({ type: 'err', text: 'Koneksi ke server gagal.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
      <div className="p-4 border-b border-warmborder flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="size-9 rounded-xl bg-emerald-50 border border-emerald-200 grid place-items-center shrink-0">
            <Target className="size-4 text-emerald-700" />
          </span>
          <div>
            <p className="text-sm font-bold text-espresso">Target Lead &amp; Hari Kerja SE</p>
            <p className="text-[11px] text-warmmuted">
              Standar: 8 lead/hari · {weeklyWorkingDays} hari/minggu ({dailyLeadTarget * weeklyWorkingDays}) · {monthlyWorkingDays} hari/bulan ({dailyLeadTarget * monthlyWorkingDays})
            </p>
          </div>
        </div>
      </div>
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="target-daily-lead" className="block text-xs font-bold text-espresso mb-1">
              Target Lead Harian / SE
            </label>
            <input
              id="target-daily-lead"
              type="number"
              min={1}
              max={500}
              disabled={!canEdit || loading}
              value={dailyLeadTarget}
              onChange={(e) => setDailyLeadTarget(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[40px] px-3 rounded-xl border border-warmborder text-xs font-bold disabled:bg-sandstone"
            />
          </div>
          <div>
            <label htmlFor="target-weekly-days" className="block text-xs font-bold text-espresso mb-1">
              Hari Kerja / Minggu
            </label>
            <input
              id="target-weekly-days"
              type="number"
              min={1}
              max={7}
              disabled={!canEdit || loading}
              value={weeklyWorkingDays}
              onChange={(e) => setWeeklyWorkingDays(Math.max(1, Math.min(7, Number(e.target.value) || 6)))}
              className="w-full min-h-[40px] px-3 rounded-xl border border-warmborder text-xs font-bold disabled:bg-sandstone"
            />
          </div>
          <div>
            <label htmlFor="target-monthly-days" className="block text-xs font-bold text-espresso mb-1">
              Hari Kerja / Bulan
            </label>
            <input
              id="target-monthly-days"
              type="number"
              min={1}
              max={31}
              disabled={!canEdit || loading}
              value={monthlyWorkingDays}
              onChange={(e) => setMonthlyWorkingDays(Math.max(1, Math.min(31, Number(e.target.value) || 26)))}
              className="w-full min-h-[40px] px-3 rounded-xl border border-warmborder text-xs font-bold disabled:bg-sandstone"
            />
          </div>
        </div>
        {msg && (
          <p className={`text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-700' : 'text-rose-700'}`}>
            {msg.text}
          </p>
        )}
        {canEdit && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || loading}
              className="min-h-[38px] px-4 rounded-xl bg-espresso text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="size-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Target'}</span>
            </button>
          </div>
        )}
      </div>
    </form>
  );
};
