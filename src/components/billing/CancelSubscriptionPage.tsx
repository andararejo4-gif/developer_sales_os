import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface CancelReasonOption {
  code: string;
  label: string;
  description: string;
}

const CANCELLATION_REASONS: CancelReasonOption[] = [
  {
    code: 'COST_TOO_HIGH',
    label: 'Biaya langganan belum sesuai anggaran saat ini',
    description: 'Pertimbangan efisiensi biaya operasional atau penyesuaian paket.',
  },
  {
    code: 'FEATURE_MISMATCH',
    label: 'Fitur belum sesuai kebutuhan tim saat ini',
    description: 'Ada alur kerja tim sales atau proyek yang belum terakomodasi.',
  },
  {
    code: 'PROJECT_SOLD_OUT',
    label: 'Proyek sudah terjual habis (Sold Out) / selesai',
    description: 'Masa pemasaran proyek telah rampung dan belum ada proyek baru.',
  },
  {
    code: 'SWITCH_PLATFORM',
    label: 'Beralih ke sistem atau metode kerja lain',
    description: 'Perusahaan menggunakan sistem internal atau platform berbeda.',
  },
  {
    code: 'NEEDS_ONBOARDING',
    label: 'Kesulitan penggunaan / butuh pelatihan lebih lanjut',
    description: 'Tim membutuhkan pendampingan atau onboarding tambahan.',
  },
  {
    code: 'OTHER',
    label: 'Lainnya',
    description: 'Tuliskan alasan pembatalan secara spesifik pada kolom di bawah.',
  },
];

function getAuthHeaders(): Record<string, string> {
  const session = loadAuthSession();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  return headers;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export interface CancelSubscriptionPageProps {
  userRole: string;
  onBack: () => void;
}

export const CancelSubscriptionPage: React.FC<CancelSubscriptionPageProps> = ({
  userRole,
  onBack,
}) => {
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState('Developer Sales OS');
  const [planCode, setPlanCode] = useState('platinum');
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(null);
  const [daysRemaining, setDaysRemaining] = useState<number>(0);
  const [autoRenew, setAutoRenew] = useState(true);
  const [cancelRequestedAt, setCancelRequestedAt] = useState<string | null>(null);
  const [existingReasonCode, setExistingReasonCode] = useState('');
  const [existingReasonNote, setExistingReasonNote] = useState('');

  const [selectedReason, setSelectedReason] = useState<string>('');
  const [reasonNote, setReasonNote] = useState<string>('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canCancel = ['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(userRole);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/summary', { headers: getAuthHeaders() });
      const json = await res.json();
      if (res.ok && json.ok && json.tenant) {
        setCompanyName(String(json.tenant.companyName || 'Developer Sales OS'));
        setPlanCode(String(json.tenant.planCode || 'platinum').toLowerCase());
        setPlanExpiresAt(json.tenant.planExpiresAt || null);
        setDaysRemaining(Number(json.tenant.daysRemaining ?? 0));
        setAutoRenew(json.tenant.autoRenew !== false);
        setCancelRequestedAt(json.tenant.cancelRequestedAt || null);
        setExistingReasonCode(String(json.tenant.cancelReasonCode || ''));
        setExistingReasonNote(String(json.tenant.cancelReasonNote || ''));
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal memuat status langganan.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server billing.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  const selectedReasonObj = CANCELLATION_REASONS.find((r) => r.code === selectedReason) || null;
  const trimmedNote = reasonNote.trim();
  const isOtherInvalid = selectedReason === 'OTHER' && trimmedNote.length < 5;
  const canProceed = canCancel && Boolean(selectedReasonObj) && !isOtherInvalid && !submitting;

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!selectedReasonObj) {
      setFeedback({ type: 'err', text: 'Pilih salah satu alasan pembatalan terlebih dahulu.' });
      return;
    }
    if (isOtherInvalid) {
      setFeedback({ type: 'err', text: 'Tuliskan alasan pembatalan minimal 5 karakter pada kolom keterangan.' });
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmCancel = async () => {
    if (!selectedReasonObj) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing/cancel-subscription', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          reasonCode: selectedReasonObj.code,
          reasonLabel: selectedReasonObj.label,
          reasonNote: trimmedNote,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setShowConfirmModal(false);
        setAutoRenew(false);
        setCancelRequestedAt(json.tenant?.cancelRequestedAt || new Date().toISOString());
        setExistingReasonCode(selectedReasonObj.code);
        setExistingReasonNote(trimmedNote);
        setFeedback({
          type: 'ok',
          text: 'Permintaan pembatalan langganan berhasil dicatat. Perpanjangan otomatis telah dihentikan.',
        });
      } else {
        setShowConfirmModal(false);
        setFeedback({ type: 'err', text: json.error || 'Gagal memproses pembatalan langganan.' });
      }
    } catch {
      setShowConfirmModal(false);
      setFeedback({ type: 'err', text: 'Gagal menghubungi server billing.' });
    } finally {
      setSubmitting(false);
    }
  };

  const existingReasonLabel =
    CANCELLATION_REASONS.find((r) => r.code === existingReasonCode)?.label || existingReasonCode || '-';

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-xs font-bold text-espresso cursor-pointer"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali ke Transaksi &amp; Invoice</span>
        </button>

        <button
          type="button"
          onClick={() => void fetchSummary()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso cursor-pointer"
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Header & Ringkasan Paket */}
      <section className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 shrink-0">
            <ShieldAlert className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-espresso">Batalkan Langganan SaaS</h1>
            <p className="text-xs text-warmmuted mt-0.5">
              Kelola penghentian perpanjangan paket untuk <strong className="text-espresso">{companyName}</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-sandstone/60 border border-warmborder">
            <div className="text-warmmuted font-semibold">Paket Aktif</div>
            <div className="text-sm font-extrabold text-espresso mt-0.5 uppercase flex items-center gap-1.5">
              <CreditCard className="size-3.5 text-terracotta" />
              <span>{planCode}</span>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-sandstone/60 border border-warmborder">
            <div className="text-warmmuted font-semibold">Masa Aktif Hingga</div>
            <div className="text-sm font-extrabold text-espresso mt-0.5">{formatDate(planExpiresAt)}</div>
            <div className="text-[11px] text-warmmuted mt-0.5">
              {daysRemaining > 0 ? `Tersisa ${daysRemaining} hari` : 'Periode aktif selesai'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-sandstone/60 border border-warmborder">
            <div className="text-warmmuted font-semibold">Status Perpanjangan</div>
            <div className={`text-sm font-extrabold mt-0.5 ${autoRenew ? 'text-olive' : 'text-rose-600'}`}>
              {autoRenew ? 'Aktif (Berjalan)' : 'Dibatalkan'}
            </div>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {!autoRenew && cancelRequestedAt && (
        <section className="bg-amber-50/80 border border-amber-300 rounded-2xl p-5 space-y-2 text-xs text-espresso">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <CheckCircle2 className="size-4 text-terracotta shrink-0" />
            <span>Langganan Sudah Dalam Status Dibatalkan</span>
          </div>
          <p className="text-warmmuted">
            Diajukan pada <strong>{formatDate(cancelRequestedAt)}</strong>. Akses sistem tetap berjalan hingga{' '}
            <strong>{formatDate(planExpiresAt)}</strong> dan tidak akan diperpanjang otomatis.
          </p>
          <div className="pt-1 space-y-1">
            <div>
              <span className="text-warmmuted">Alasan tercatat:</span> <strong>{existingReasonLabel}</strong>
            </div>
            {existingReasonNote && (
              <div>
                <span className="text-warmmuted">Catatan:</span> <span>{existingReasonNote}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {!canCancel ? (
        <section className="bg-white border border-warmborder rounded-2xl p-5 text-xs text-warmmuted">
          Hanya role <strong>Admin</strong>, <strong>Direksi</strong>, atau <strong>IT</strong> yang memiliki otoritas untuk membatalkan langganan developer.
        </section>
      ) : (
        <form onSubmit={handleOpenConfirm} className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-5">
          <div>
            <h2 className="text-sm font-extrabold text-espresso">1. Pilih Alasan Pembatalan *</h2>
            <p className="text-xs text-warmmuted mt-0.5">
              Masukan Anda membantu tim kami meningkatkan kualitas layanan Developer Sales OS.
            </p>
            <div className="mt-3 space-y-2">
              {CANCELLATION_REASONS.map((option) => {
                const checked = selectedReason === option.code;
                return (
                  <label
                    key={option.code}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-terracotta bg-terracotta/5'
                        : 'border-warmborder hover:bg-sandstone/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      value={option.code}
                      checked={checked}
                      onChange={() => setSelectedReason(option.code)}
                      className="mt-0.5 accent-terracotta"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-espresso">{option.label}</div>
                      <div className="text-[11px] text-warmmuted mt-0.5">{option.description}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="cancel-reason-note" className="block text-sm font-extrabold text-espresso">
              2. Keterangan / Alasan Tambahan {selectedReason === 'OTHER' ? '*' : '(Opsional)'}
            </label>
            <p className="text-xs text-warmmuted mt-0.5 mb-2">
              Ketikkan detail kendala, saran perbaikan, atau alasan pembatalan Anda di bawah ini.
            </p>
            <textarea
              id="cancel-reason-note"
              rows={4}
              value={reasonNote}
              onChange={(e) => setReasonNote(e.target.value)}
              placeholder="Tuliskan alasan atau catatan pembatalan langganan Anda di sini..."
              className="w-full rounded-xl border border-warmborder bg-sandstone/30 px-3.5 py-2.5 text-xs text-espresso placeholder:text-warmmuted focus:outline-none focus:ring-2 focus:ring-terracotta/40"
            />
            {isOtherInvalid && (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">
                Wajib diisi minimal 5 karakter karena Anda memilih alasan &quot;Lainnya&quot;.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-warmborder">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={!canProceed}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="size-3.5" />
              <span>Batalkan Langganan</span>
            </button>
          </div>
        </form>
      )}

      {/* Modal Konfirmasi Ulang */}
      {showConfirmModal && selectedReasonObj && (
        <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-warmborder rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 shrink-0">
                  <AlertTriangle className="size-4" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Konfirmasi Ulang</p>
                  <h3 className="text-base font-extrabold text-espresso mt-0.5">
                    Yakin Ingin Batalkan Langganan?
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setShowConfirmModal(false)}
                aria-label="Tutup konfirmasi"
                className="p-1.5 rounded-lg hover:bg-sandstone text-warmmuted cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl bg-sandstone/50 border border-warmborder p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-warmmuted">Perusahaan</span>
                <span className="font-bold text-espresso text-right">{companyName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-warmmuted">Paket</span>
                <span className="font-bold text-espresso uppercase">{planCode}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-warmmuted">Akses Berlaku s.d.</span>
                <span className="font-bold text-espresso">{formatDate(planExpiresAt)}</span>
              </div>
              <div className="border-t border-warmborder pt-2">
                <div className="text-warmmuted">Alasan Pembatalan:</div>
                <div className="font-bold text-espresso mt-0.5">{selectedReasonObj.label}</div>
                {trimmedNote && (
                  <div className="text-warmmuted mt-1 italic">&ldquo;{trimmedNote}&rdquo;</div>
                )}
              </div>
            </div>

            <p className="text-[11px] text-warmmuted leading-relaxed">
              Setelah dikonfirmasi, perpanjangan otomatis paket akan dihentikan. Tim Anda tetap dapat mengakses data proyek hingga masa aktif berakhir.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso cursor-pointer"
              >
                Tidak, Pertahankan
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmCancel()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                {submitting ? 'Memproses...' : 'Ya, Konfirmasi Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
