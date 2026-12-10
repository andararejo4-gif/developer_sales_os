import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { APPROVAL_TYPE_LABELS } from '../../lib/ux/labels';

interface ApprovalItem {
  id: string;
  approvalType: string;
  resourceType: string;
  resourceId: string;
  payload: Record<string, any>;
  requiresDual: boolean;
  requestedBy: string;
  approver1: string | null;
  status: string;
  expiresAt: string | null;
  createdAt: string | null;
}

interface ApprovalsInboxPageProps {
  canDecide: boolean;
  onToast: (message: string) => void;
}

function formatWaktu(value: string | null): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function ringkasPayload(payload: Record<string, any>): string {
  const entries = Object.entries(payload || {}).filter(
    ([, v]) => v !== null && v !== undefined && typeof v !== 'object'
  );
  if (entries.length === 0) return 'Tanpa detail tambahan.';
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(' · ');
}

export function ApprovalsInboxPage({ canDecide, onToast }: ApprovalsInboxPageProps) {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/approvals');
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat');
      setItems(Array.isArray(json.approvals) ? json.approvals : []);
    } catch {
      setError('Daftar persetujuan belum bisa dimuat.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const approve = async (item: ApprovalItem) => {
    setBusyId(item.id);
    try {
      const res = await fetch('/api/approvals/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalId: item.id }),
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        onToast(
          json.status === 'APPROVED_1'
            ? 'Sudah disetujui tahap 1. Menunggu satu pejabat lain.'
            : 'Pengajuan disetujui.'
        );
      } else {
        onToast(json?.error || 'Pengajuan gagal disetujui.');
      }
      await load();
    } catch {
      onToast('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (item: ApprovalItem) => {
    const reason = window.prompt('Alasan penolakan (wajib diisi):', '');
    if (!reason || reason.trim().length < 3) {
      onToast('Alasan penolakan wajib diisi minimal 3 karakter.');
      return;
    }
    setBusyId(item.id);
    try {
      const res = await fetch('/api/approvals/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalId: item.id, reason: reason.trim() }),
      });
      const json = await res.json();
      onToast(res.ok && json?.ok ? 'Pengajuan ditolak.' : json?.error || 'Pengajuan gagal ditolak.');
      await load();
    } catch {
      onToast('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-espresso">Persetujuan</h2>
          <p className="text-xs text-warmmuted mt-1">
            Semua permintaan diskon, refund, bank, dan skema mitra ada di satu tempat.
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

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">{error}</div>
      )}

      {!loading && items.length === 0 && !error && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="text-sm font-bold text-emerald-800">Tidak ada persetujuan yang menunggu.</p>
          <p className="text-[11px] text-emerald-700 mt-1">Semua permintaan sudah diproses.</p>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="bg-white border border-warmborder rounded-2xl p-4 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-terracotta border border-amber-200">
                    {APPROVAL_TYPE_LABELS[item.approvalType] || 'Permintaan persetujuan'}
                  </span>
                  {item.requiresDual && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sandstone text-espresso">
                      Butuh 2 pejabat
                    </span>
                  )}
                  {item.status === 'APPROVED_1' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Tahap 1 selesai
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-espresso mt-1.5">{item.resourceType || 'Pengajuan'} · {item.resourceId || '-'}</p>
                <p className="text-[11px] text-warmmuted mt-0.5 leading-snug">{ringkasPayload(item.payload)}</p>
                <p className="text-[10px] text-warmmuted mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>Diajukan: {item.requestedBy || '-'}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" /> {formatWaktu(item.createdAt)}
                  </span>
                  {item.expiresAt && <span>Batas: {formatWaktu(item.expiresAt)}</span>}
                </p>
              </div>

              {canDecide && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void approve(item)}
                    className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="size-3.5" /> Setujui
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void reject(item)}
                    className="h-9 px-3.5 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
                  >
                    <XCircle className="size-3.5" /> Tolak
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
