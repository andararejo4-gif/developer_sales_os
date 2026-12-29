import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileSpreadsheet, X } from 'lucide-react';
import { loadAuthSession, loadImpersonatorBackup } from '../../lib/auth/dummy-accounts';
import {
  exportLeadFollowupExcel,
  exportLeadFollowupPdf,
  type LeadFollowupExportParams,
} from '../../lib/exporters/lead-followup-exporter';

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function authHeaders(): HeadersInit {
  const session = loadAuthSession();
  const impersonator = loadImpersonatorBackup();
  return {
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...(impersonator && session?.tenantId ? { 'X-Impersonate-Tenant': session.tenantId } : {}),
    ...(impersonator && session?.email ? { 'X-Impersonate-Email': session.email } : {}),
  };
}

export function SeLeadFollowupExportModal({
  open,
  onClose,
  teamScope = false,
  projectId,
}: {
  open: boolean;
  onClose: () => void;
  teamScope?: boolean;
  projectId?: string;
}) {
  const today = todayWib();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [date, setDate] = useState(today);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seScope, setSeScope] = useState<'all' | 'pick'>('all');
  const [availableSe, setAvailableSe] = useState<Array<{ email: string; name: string }>>([]);
  const [selectedSe, setSelectedSe] = useState<string[]>([]);
  const [loadingSe, setLoadingSe] = useState(false);

  const query = useMemo(() => {
    const params = new URLSearchParams({ period });
    if (period === 'daily') params.set('date', date);
    if (period === 'weekly') {
      params.set('startDate', startDate);
      params.set('endDate', endDate);
    }
    if (period === 'monthly') params.set('month', month);
    if (teamScope && seScope === 'pick' && selectedSe.length > 0) {
      params.set('seEmails', selectedSe.join(','));
    }
    if (projectId) {
      params.set('projectId', projectId);
    }
    return params.toString();
  }, [period, date, startDate, endDate, month, teamScope, seScope, selectedSe, projectId]);

  useEffect(() => {
    if (!open || !teamScope) return;
    let cancelled = false;
    setLoadingSe(true);
    void fetch(`/api/se/lead-followup-report?period=daily&date=${encodeURIComponent(today)}${projectId ? `&projectId=${encodeURIComponent(projectId)}` : ''}`, {
      credentials: 'include',
      headers: authHeaders(),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setError(json.error || 'Gagal memuat daftar SE.');
          return;
        }
        const list = Array.isArray(json.data?.availableSe) ? json.data.availableSe : [];
        setAvailableSe(
          list
            .map((item: { email?: string; name?: string }) => ({
              email: String(item.email || ''),
              name: String(item.name || item.email || ''),
            }))
            .filter((item: { email: string }) => item.email)
        );
      })
      .catch(() => {
        if (!cancelled) setError('Tidak dapat memuat daftar SE.');
      })
      .finally(() => {
        if (!cancelled) setLoadingSe(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, teamScope, today, projectId]);

  if (!open) return null;

  const toggleSe = (email: string) => {
    setSelectedSe((prev) =>
      prev.some((item) => item.toLowerCase() === email.toLowerCase())
        ? prev.filter((item) => item.toLowerCase() !== email.toLowerCase())
        : [...prev, email]
    );
  };

  const runExport = async (format: 'excel' | 'pdf') => {
    if (teamScope && seScope === 'pick' && selectedSe.length === 0) {
      setError('Pilih minimal satu SE untuk diekspor.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/se/lead-followup-report?${query}`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal memuat laporan follow-up.');
      const selectedNames = availableSe
        .filter((item) => selectedSe.some((email) => email.toLowerCase() === item.email.toLowerCase()))
        .map((item) => item.name || item.email);
      const payload = {
        ...(json.data as LeadFollowupExportParams),
        teamScope,
        seScopeLabel: teamScope
          ? seScope === 'pick'
            ? selectedNames.join(', ') || selectedSe.join(', ')
            : 'Semua SE'
          : undefined,
      };
      if (format === 'pdf') exportLeadFollowupPdf(payload);
      else exportLeadFollowupExcel(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor laporan.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/60 px-3 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:p-6 flex items-start sm:items-center justify-center overflow-y-auto" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="se-followup-export-title"
        className="w-full max-w-md max-h-[min(78dvh,640px)] overflow-y-auto bg-white border border-warmborder rounded-[24px] p-5 space-y-4 mt-1 sm:mt-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="se-followup-export-title" className="text-lg font-extrabold text-espresso">
              Export Laporan Follow-up
            </h3>
            <p className="text-xs text-warmmuted mt-1">
              {teamScope
                ? 'Pilih semua SE atau hanya SE tertentu, lalu ekspor Excel atau PDF.'
                : 'Semua lead milik Anda plus hasil follow-up pada periode terpilih.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup export" className="size-10 rounded-xl border border-warmborder grid place-items-center">
            <X className="size-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['daily', 'weekly', 'monthly'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`min-h-[40px] rounded-xl text-xs font-bold ${
                period === key ? 'bg-espresso text-white' : 'bg-sandstone text-espresso'
              }`}
            >
              {key === 'daily' ? 'Harian' : key === 'weekly' ? 'Mingguan' : 'Bulanan'}
            </button>
          ))}
        </div>

        {period === 'daily' && (
          <label className="block space-y-1">
            <span className="text-xs font-bold text-warmmuted">Tanggal</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-warmborder px-3" />
          </label>
        )}
        {period === 'weekly' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-warmmuted">Dari</span>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-warmborder px-3" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-warmmuted">Sampai</span>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-warmborder px-3" />
            </label>
          </div>
        )}
        {period === 'monthly' && (
          <label className="block space-y-1">
            <span className="text-xs font-bold text-warmmuted">Bulan</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-warmborder px-3" />
          </label>
        )}

        {teamScope && (
          <div className="space-y-2">
            <span className="text-xs font-bold text-warmmuted">Cakupan SE</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSeScope('all')}
                className={`min-h-[40px] rounded-xl text-xs font-bold ${
                  seScope === 'all' ? 'bg-espresso text-white' : 'bg-sandstone text-espresso'
                }`}
              >
                Semua SE
              </button>
              <button
                type="button"
                onClick={() => setSeScope('pick')}
                className={`min-h-[40px] rounded-xl text-xs font-bold ${
                  seScope === 'pick' ? 'bg-espresso text-white' : 'bg-sandstone text-espresso'
                }`}
              >
                Pilih SE
              </button>
            </div>
            {seScope === 'pick' && (
              <div className="max-h-40 overflow-y-auto rounded-xl border border-warmborder p-2 space-y-1">
                {loadingSe && <p className="text-xs text-warmmuted px-1 py-2">Memuat daftar SE...</p>}
                {!loadingSe && availableSe.length === 0 && (
                  <p className="text-xs text-warmmuted px-1 py-2">Tidak ada SE aktif di tenant ini.</p>
                )}
                {availableSe.map((item) => {
                  const checked = selectedSe.some((email) => email.toLowerCase() === item.email.toLowerCase());
                  return (
                    <label key={item.email} className="flex items-center gap-2 min-h-[36px] px-1 rounded-lg hover:bg-sandstone cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSe(item.email)}
                      />
                      <span className="text-xs font-semibold text-espresso truncate">{item.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-sm font-semibold text-rose-700">{error}</p>}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runExport('excel')}
            className="min-h-[46px] rounded-xl bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <FileSpreadsheet className="size-4" />
            Excel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runExport('pdf')}
            className="min-h-[46px] rounded-xl bg-espresso text-white text-sm font-extrabold disabled:opacity-50"
          >
            PDF
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
