import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  Settings2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface PaymentScheduleItem {
  id: string;
  item_code: string;
  item_label: string;
  sequence_no: number;
  due_date: string;
  amount_idr: number | string;
  paid_amount_idr: number | string;
  status: string;
  verified_by?: string | null;
  verified_at?: string | null;
  reject_reason?: string | null;
  note?: string;
}

interface BookingRecord {
  id: string;
  project_id: string;
  lead_id: string;
  document_number: string;
  unit_code: string;
  payment_method: string;
  price_snapshot_idr: number | string;
  buyer_name: string;
  buyer_phone_e164: string;
  status: string;
  issued_at: string;
  current_pipeline_stage?: string | null;
  schedules: PaymentScheduleItem[];
}

interface MilestoneRow {
  tenant_stage: string;
  stage_label: string;
  canonical_milestone: string;
  display_order: number;
}

const CANONICAL_OPTIONS = [
  { value: 'pra_booking', label: 'Pra Booking (Internal Only)' },
  { value: 'booking', label: 'Booking (Terbit Dokumen)' },
  { value: 'proses_dp_kpr', label: 'Proses DP / KPR' },
  { value: 'akad_lunas', label: 'Akad / Lunas' },
  { value: 'batal', label: 'Batal (Ditutup)' },
];

const STATUS_BADGE: Record<string, string> = {
  MENUNGGU_PEMBAYARAN: 'bg-amber-50 text-amber-800 border-amber-200',
  BUKTI_DIKIRIM: 'bg-sky-50 text-sky-800 border-sky-200',
  TERVERIFIKASI: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  TERLAMBAT: 'bg-rose-50 text-rose-800 border-rose-200',
  PERLU_DICEK_ULANG: 'bg-rose-50 text-rose-800 border-rose-200',
};

const formatIdr = (val: number | string) =>
  `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;

export const BookingPaymentSchedulePanel: React.FC<{
  projectId: string;
  userRole: string;
}> = ({ projectId, userRole }) => {
  const canVerifyPayment = ['ADMIN', 'KEUANGAN'].includes(String(userRole || '').toUpperCase());
  const canEditConfig = ['ADMIN', 'KEUANGAN', 'SM', 'DIREKSI', 'IT'].includes(String(userRole || '').toUpperCase());

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const authHeaders = () => {
    const token = loadAuthSession()?.token || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes] = await Promise.all([
        fetch(`/api/bookings?projectId=${encodeURIComponent(projectId)}`, { headers: authHeaders() }),
        fetch('/api/booking-lifecycle/config', { headers: authHeaders() }),
      ]);
      const bJson = await bRes.json();
      const cJson = await cRes.json();
      if (bRes.ok && bJson.ok) setBookings(Array.isArray(bJson.bookings) ? bJson.bookings : []);
      if (cRes.ok && cJson.ok) setMilestones(Array.isArray(cJson.milestones) ? cJson.milestones : []);
    } catch {
      setFeedback({ type: 'err', text: 'Gagal memuat data jadwal pembayaran booking.' });
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleVerify = async (
    schedule: PaymentScheduleItem,
    decision: 'TERVERIFIKASI' | 'PERLU_DICEK_ULANG'
  ) => {
    let rejectReason: string | undefined;
    if (decision === 'PERLU_DICEK_ULANG') {
      const reason = window.prompt('Masukkan alasan perlu dicek ulang (wajib):');
      if (!reason || !reason.trim()) return;
      rejectReason = reason.trim();
    }
    setBusyId(schedule.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/bookings/payments/verify', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          scheduleId: schedule.id,
          decision,
          paidAmountIdr: decision === 'TERVERIFIKASI' ? Number(schedule.amount_idr || 0) : 0,
          rejectReason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({ type: 'err', text: json.error || 'Gagal memvalidasi pembayaran.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text:
          decision === 'TERVERIFIKASI'
            ? `Pembayaran ${schedule.item_label} berhasil diverifikasi.`
            : `Tagihan ${schedule.item_label} ditandai perlu dicek ulang.`,
      });
      await fetchData();
    } catch {
      setFeedback({ type: 'err', text: 'Kesalahan jaringan saat memvalidasi pembayaran.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveMilestones = async () => {
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/booking-lifecycle/config', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ milestones }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({ type: 'err', text: json.error || 'Gagal menyimpan pemetaan milestone.' });
        return;
      }
      setFeedback({ type: 'ok', text: 'Pemetaan milestone tenant berhasil disimpan.' });
      setShowConfig(false);
    } catch {
      setFeedback({ type: 'err', text: 'Kesalahan jaringan saat menyimpan konfigurasi.' });
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-warmborder rounded-2xl p-4 shadow-sm">
        <div>
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
            <CalendarClock className="size-4 text-terracotta" />
            <span>Jadwal Pembayaran Booking &amp; Validasi Mutasi</span>
          </h3>
          <p className="text-xs text-warmmuted mt-0.5">
            Otomatis terbentuk saat kejadian <code>booking_document_issued</code>. Validasi mutasi hanya dapat dilakukan oleh peran <strong>ADMIN</strong> atau <strong>KEUANGAN</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEditConfig && (
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold text-espresso hover:bg-cream cursor-pointer inline-flex items-center gap-1.5"
            >
              <Settings2 className="size-3.5" />
              <span>{showConfig ? 'Tutup Pemetaan Milestone' : 'Pemetaan Milestone'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void fetchData()}
            className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold text-espresso hover:bg-cream cursor-pointer inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {showConfig && (
        <div className="bg-white border border-warmborder rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider">
                Pemetaan Tahap Pipeline Tenant &rarr; Milestone Kanonik
              </h4>
              <p className="text-[11px] text-warmmuted">
                Dashboard Pengguna &amp; Bank membaca milestone kanonik, bukan nama tahap internal tenant.
              </p>
            </div>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveMilestones()}
              className="px-3 py-1.5 rounded-xl bg-espresso text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {savingConfig ? 'Menyimpan...' : 'Simpan Pemetaan'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {milestones.map((m, idx) => (
              <div key={m.tenant_stage} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-warmborder bg-cream/40">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-espresso truncate">{m.stage_label || m.tenant_stage.replace(/_/g, ' ')}</div>
                  <div className="text-[10px] text-warmmuted font-mono">{m.tenant_stage.replace(/_/g, ' ')}</div>
                </div>
                <select
                  value={m.canonical_milestone}
                  onChange={(e) => {
                    const next = [...milestones];
                    next[idx] = { ...m, canonical_milestone: e.target.value };
                    setMilestones(next);
                  }}
                  className="text-xs border border-warmborder rounded-lg px-2 py-1 bg-white text-espresso font-semibold"
                >
                  {CANONICAL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-warmborder rounded-2xl p-8 text-center text-xs text-warmmuted">
          Memuat daftar booking dan jadwal pembayaran...
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-warmborder rounded-2xl p-8 text-center text-xs text-warmmuted">
          Belum ada dokumen pemesanan yang terbit pada proyek ini.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="bg-white border border-warmborder rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-warmborder pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-espresso">{b.buyer_name || 'Pemesan'}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-cream border border-warmborder text-espresso">
                      {b.document_number}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-terracotta/10 text-terracotta">
                      {(b.payment_method || '').replace(/_/g, ' ')}
                    </span>
                    {b.status === 'CANCELLED' && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">
                        DIBATALKAN
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-warmmuted mt-1">
                    Unit: <strong>{b.unit_code || '-'}</strong> &middot; Harga Snapshot:{' '}
                    <strong>{formatIdr(b.price_snapshot_idr)}</strong> &middot; HP:{' '}
                    <span className="font-mono">{b.buyer_phone_e164 || '-'}</span>
                  </p>
                </div>
              </div>

              {b.schedules.length === 0 ? (
                <p className="text-xs text-warmmuted italic">
                  Jadwal pembayaran belum terbentuk untuk booking ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-warmborder text-[11px] uppercase text-warmmuted">
                        <th className="py-2 pr-3">Tagihan</th>
                        <th className="py-2 pr-3">Jatuh Tempo</th>
                        <th className="py-2 pr-3">Nominal</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Validasi ({canVerifyPayment ? 'ADMIN/KEUANGAN' : 'Read-Only'})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {b.schedules.map((s) => (
                        <tr key={s.id} className="border-b border-warmborder/50 last:border-none">
                          <td className="py-2.5 pr-3 font-semibold text-espresso">
                            {s.item_label}
                            {s.reject_reason && (
                              <div className="text-[11px] text-rose-700 font-normal mt-0.5">
                                Catatan: {s.reject_reason}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-warmmuted">
                            {String(s.due_date || '').slice(0, 10)}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-espresso">{formatIdr(s.amount_idr)}</td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                STATUS_BADGE[s.status] || 'bg-gray-100 text-gray-700 border-gray-200'
                              }`}
                            >
                              {s.status.replace(/_/g, ' ')}
                            </span>
                            {s.verified_by && (
                              <div className="text-[10px] text-warmmuted mt-0.5">oleh {s.verified_by}</div>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            {canVerifyPayment && b.status !== 'CANCELLED' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyId === s.id || s.status === 'TERVERIFIKASI'}
                                  onClick={() => void handleVerify(s, 'TERVERIFIKASI')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                                >
                                  <ShieldCheck className="size-3" />
                                  <span>Verifikasi</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === s.id}
                                  onClick={() => void handleVerify(s, 'PERLU_DICEK_ULANG')}
                                  className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50 disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                                >
                                  <XCircle className="size-3" />
                                  <span>Cek Ulang</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-warmmuted">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
