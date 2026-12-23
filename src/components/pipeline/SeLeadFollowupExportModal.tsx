import { useMemo, useState } from 'react';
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
}: {
  open: boolean;
  onClose: () => void;
  teamScope?: boolean;
}) {
  const today = todayWib();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [date, setDate] = useState(today);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams({ period });
    if (period === 'daily') params.set('date', date);
    if (period === 'weekly') {
      params.set('startDate', startDate);
      params.set('endDate', endDate);
    }
    if (period === 'monthly') params.set('month', month);
    return params.toString();
  }, [period, date, startDate, endDate, month]);

  if (!open) return null;

  const runExport = async (format: 'excel' | 'pdf') => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/se/lead-followup-report?${query}`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal memuat laporan follow-up.');
      const payload = { ...(json.data as LeadFollowupExportParams), teamScope };
      if (format === 'pdf') exportLeadFollowupPdf(payload);
      else exportLeadFollowupExcel(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor laporan.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="se-followup-export-title"
        className="w-full max-w-md bg-white border border-warmborder rounded-[24px] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="se-followup-export-title" className="text-lg font-extrabold text-espresso">
              Export Laporan Follow-up
            </h3>
            <p className="text-xs text-warmmuted mt-1">
              {teamScope
                ? 'Semua lead tiap SE plus hasil follow-up pada periode terpilih.'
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
