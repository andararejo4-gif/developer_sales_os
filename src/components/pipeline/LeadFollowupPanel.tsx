import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarCheck2, Pencil, X } from 'lucide-react';
import { loadAuthSession, loadImpersonatorBackup } from '../../lib/auth/dummy-accounts';

export type LeadFollowupItem = {
  id: string;
  responseText: string;
  nextPlan: string;
  nextFollowupDate: string;
  createdAt: string;
  seName?: string;
  seEmail?: string;
};

function authHeaders(): HeadersInit {
  const session = loadAuthSession();
  const impersonator = loadImpersonatorBackup();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...(impersonator && session?.tenantId ? { 'X-Impersonate-Tenant': session.tenantId } : {}),
    ...(impersonator && session?.email ? { 'X-Impersonate-Email': session.email } : {}),
  };
}

function formatWhen(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
}

function defaultNextDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
}

export function LeadFollowupBadge({
  count,
  nextActionDate,
}: {
  count?: number;
  nextActionDate?: string | null;
}) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const next = nextActionDate ? String(nextActionDate).slice(0, 10) : '';
  const due = Boolean(next && next <= today);
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 ${
        due ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
      }`}
    >
      <CalendarCheck2 className="size-3" aria-hidden="true" />
      Follow-up {Number(count || 0)}x
      {next ? ` · ${next}` : ' · belum dijadwalkan'}
    </span>
  );
}

export function LeadFollowupModal({
  leadId,
  leadName,
  open,
  onClose,
  onSaved,
}: {
  leadId: string;
  leadName: string;
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const [items, setItems] = useState<LeadFollowupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [nextPlan, setNextPlan] = useState('');
  const [nextFollowupDate, setNextFollowupDate] = useState(defaultNextDate);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editResponse, setEditResponse] = useState('');
  const [editPlan, setEditPlan] = useState('');
  const [editDate, setEditDate] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/pipeline/leads/${encodeURIComponent(leadId)}/followups`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal memuat riwayat follow-up.');
      setItems(Array.isArray(json.items) ? json.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat follow-up.');
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    if (!open) return;
    setResponseText('');
    setNextPlan('');
    setNextFollowupDate(defaultNextDate());
    setEditingId(null);
    void loadHistory();
  }, [open, loadHistory]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/pipeline/leads/${encodeURIComponent(leadId)}/followups`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ responseText, nextPlan, nextFollowupDate }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal menyimpan follow-up.');
      setResponseText('');
      setNextPlan('');
      await loadHistory();
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan follow-up.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: LeadFollowupItem) => {
    setEditingId(item.id);
    setEditResponse(item.responseText);
    setEditPlan(item.nextPlan);
    setEditDate(String(item.nextFollowupDate || '').slice(0, 10));
    setError(null);
  };

  const handleUpdate = async () => {
    if (!editingId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/pipeline/leads/${encodeURIComponent(leadId)}/followups/${encodeURIComponent(editingId)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: authHeaders(),
          body: JSON.stringify({
            responseText: editResponse,
            nextPlan: editPlan,
            nextFollowupDate: editDate,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal mengubah follow-up.');
      setEditingId(null);
      await loadHistory();
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah follow-up.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-followup-title"
        className="w-full max-w-lg bg-white border border-warmborder rounded-[24px] max-h-[90dvh] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-olive uppercase">Follow-up Lead</p>
            <h3 id="lead-followup-title" className="text-lg font-extrabold text-espresso mt-1">
              {leadName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form follow-up"
            className="size-10 rounded-xl border border-warmborder grid place-items-center"
          >
            <X className="size-4" />
          </button>
        </div>

        {error && (
          <p className="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2" role="alert">
            {error}
          </p>
        )}

        <label className="block space-y-1">
          <span className="text-xs font-bold text-warmmuted">Hasil / respons follow-up</span>
          <textarea
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-warmborder px-3 py-2 text-sm text-espresso"
            placeholder="Contoh: Customer minta simulasi KPR, masih bandingkan cicilan."
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-warmmuted">Rencana setelahnya</span>
          <textarea
            value={nextPlan}
            onChange={(e) => setNextPlan(e.target.value)}
            rows={2}
            className="w-full rounded-xl border border-warmborder px-3 py-2 text-sm text-espresso"
            placeholder="Contoh: Kirim simulasi KPR dan jadwalkan survei."
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-warmmuted">Tanggal follow-up berikutnya</span>
          <input
            type="date"
            value={nextFollowupDate}
            onChange={(e) => setNextFollowupDate(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-warmborder px-3 text-sm text-espresso"
          />
        </label>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="w-full min-h-[46px] rounded-xl bg-espresso text-white text-sm font-extrabold disabled:opacity-50"
        >
          {saving ? 'Menyimpan...' : 'Simpan Follow-up'}
        </button>

        <div className="space-y-2">
          <h4 className="text-sm font-bold text-espresso">Riwayat follow-up</h4>
          {loading ? (
            <p className="text-xs text-warmmuted">Memuat riwayat...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-warmmuted">Belum ada follow-up tercatat.</p>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="rounded-xl border border-warmborder p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-bold text-warmmuted min-w-0">
                      {formatWhen(item.createdAt)}
                      {item.seName || item.seEmail ? ` · ${item.seName || item.seEmail}` : ''}
                    </p>
                    {editingId !== item.id && (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-warmborder bg-sandstone text-espresso text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    )}
                  </div>
                  {editingId === item.id ? (
                    <div className="space-y-2">
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-warmmuted">Hasil / respons follow-up</span>
                        <textarea
                          value={editResponse}
                          onChange={(e) => setEditResponse(e.target.value)}
                          rows={3}
                          className="w-full rounded-xl border border-warmborder px-3 py-2 text-sm text-espresso"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-warmmuted">Rencana setelahnya</span>
                        <textarea
                          value={editPlan}
                          onChange={(e) => setEditPlan(e.target.value)}
                          rows={2}
                          className="w-full rounded-xl border border-warmborder px-3 py-2 text-sm text-espresso"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-warmmuted">Tanggal follow-up berikutnya</span>
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-warmborder px-3 text-sm text-espresso"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[44px] rounded-xl border border-warmborder text-sm font-bold text-espresso"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleUpdate()}
                          className="min-h-[44px] rounded-xl bg-espresso text-white text-sm font-extrabold disabled:opacity-50"
                        >
                          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-espresso">{item.responseText}</p>
                      <p className="text-xs text-warmmuted">Rencana: {item.nextPlan}</p>
                      <p className="text-xs text-warmmuted">Berikutnya: {item.nextFollowupDate}</p>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
