import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { APPROVAL_TYPE_LABELS, formatEscalationJenis, formatHumanLabel } from '../../lib/ux/labels';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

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

interface EscalationRow {
  id: string;
  jenis?: string;
  pembeli?: string;
  unit?: string;
  proyek?: string;
  nilai?: string;
  rekomendasi_ai?: string;
  requested_by?: string;
  status?: string;
  created_at?: string;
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
  const [escalations, setEscalations] = useState<EscalationRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = loadAuthSession()?.token;
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      const [appRes, escRes] = await Promise.all([
        fetch('/api/approvals', { credentials: 'include', headers }),
        fetch('/api/escalations', { credentials: 'include', headers }),
      ]);
      const appJson = await appRes.json();
      if (!appRes.ok || !appJson?.ok) throw new Error(appJson?.error || 'Gagal memuat');
      setItems(Array.isArray(appJson.approvals) ? appJson.approvals : []);
      if (escRes.ok) {
        const escJson = await escRes.json();
        setEscalations(Array.isArray(escJson?.escalations) ? escJson.escalations : []);
      }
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

  const decideEscalation = async (id: string, status: 'Disetujui' | 'Ditolak' | 'Menunggu Review') => {
    setBusyId(id);
    try {
      const token = loadAuthSession()?.token;
      const res = await fetch('/api/escalations', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        onToast(json?.error || 'Gagal memperbarui status eskalasi.');
        return;
      }
      onToast(
        status === 'Menunggu Review'
          ? 'Eskalasi dibuka kembali untuk Review Ulang.'
          : `Eskalasi ${status}.`
      );
      await load();
    } catch {
      onToast('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setBusyId(null);
    }
  };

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
                <p className="text-sm font-bold text-espresso mt-1.5">{formatHumanLabel(item.resourceType) || 'Pengajuan'} · {item.resourceId || '-'}</p>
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

      {/* Eskalasi Diskon / Refund (dari SE / Admin ke SM & Direksi) */}
      <div className="pt-3 border-t border-warmborder space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-amber-600 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-espresso">
                Eskalasi Diskon, Refund &amp; Keringanan ({escalations.length})
              </h3>
              <p className="text-[11px] text-warmmuted">
                Pengajuan dari SE/Admin yang diteruskan ke SM &amp; Direksi dan tercatat di Audit Log.
              </p>
            </div>
          </div>
        </div>

        {escalations.length === 0 ? (
          <div className="rounded-xl border border-warmborder bg-white p-4 text-xs text-warmmuted text-center">
            Belum ada pengajuan eskalasi diskon atau refund.
          </div>
        ) : (
          <div className="space-y-2.5">
            {escalations.map((esc) => {
              const st = String(esc.status || 'Menunggu Review');
              const isPending = st === 'Menunggu Review';
              return (
                <div
                  key={esc.id}
                  className="rounded-2xl border border-warmborder bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                        {formatEscalationJenis(esc.jenis)}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          st === 'Disetujui'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : st === 'Ditolak'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-sandstone text-espresso'
                        }`}
                      >
                        {st}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-espresso">
                      {esc.pembeli || '-'} · Unit {esc.unit || '-'}
                      {esc.proyek ? ` (${esc.proyek})` : ''}
                    </p>
                    <p className="text-xs font-semibold text-espresso">
                      {esc.nilai || '-'}
                    </p>
                    <p className="text-[11px] text-warmmuted leading-snug">
                      {esc.rekomendasi_ai || 'Menunggu evaluasi margin oleh SM / Direksi.'}
                    </p>
                    <p className="text-[10px] text-warmmuted">
                      Diajukan oleh: {esc.requested_by || '-'} · {formatWaktu(esc.created_at || null)}
                    </p>
                  </div>

                  {canDecide && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isPending ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === esc.id}
                            onClick={() => void decideEscalation(esc.id, 'Disetujui')}
                            className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                          >
                            <CheckCircle2 className="size-3.5" /> Setujui
                          </button>
                          <button
                            type="button"
                            disabled={busyId === esc.id}
                            onClick={() => void decideEscalation(esc.id, 'Ditolak')}
                            className="h-9 px-3.5 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
                          >
                            <XCircle className="size-3.5" /> Tolak
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === esc.id}
                          onClick={() => void decideEscalation(esc.id, 'Menunggu Review')}
                          className="h-9 px-3 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold hover:bg-sandstone disabled:opacity-60 cursor-pointer"
                        >
                          Review Ulang
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
