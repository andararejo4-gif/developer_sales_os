import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  Copy,
  FileDown,
  Landmark,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Unlink,
  Upload,
} from 'lucide-react';
import { CUSTOMER_SESSION_STORAGE_KEY, LoginPage } from '../auth/LoginPage';

interface CustomerSessionData {
  token: string;
  customer: {
    id: string;
    phoneE164: string;
    displayName: string;
  };
}

interface CustomerLinkRow {
  id: string;
  tenant_id: string;
  project_id: string;
  developer_name?: string | null;
  project_name?: string | null;
  document_number?: string | null;
  unit_code?: string | null;
  consent_at?: string | null;
  revoked_at?: string | null;
  disputed_wrong_owner_at?: string | null;
}

interface CustomerReminderRow {
  id: string;
  reminder_type: string;
  title: string;
  message: string;
  due_date?: string | null;
  is_read: boolean;
}

interface CustomerBookingRow {
  id: string;
  tenant_id: string;
  developer_name?: string | null;
  project_name?: string | null;
  document_number: string;
  unit_code: string;
  payment_method: string;
  price_snapshot_idr: number | string;
  canonical_milestone: string;
  status: string;
  issued_at: string;
  branding?: {
    displayName: string;
    logoUrl: string;
    accentColor: string;
    supportPhone: string;
  };
  officialBankAccounts?: Array<{
    bank_name: string;
    account_number: string;
    account_holder: string;
    branch?: string;
  }>;
  schedules: Array<{
    id: string;
    item_label: string;
    due_date: string;
    amount_idr: number | string;
    paid_amount_idr: number | string;
    status: string;
    verified_at?: string | null;
    reject_reason?: string | null;
  }>;
}

const formatIdr = (val: number | string | null | undefined) =>
  `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  MENUNGGU_PEMBAYARAN: { text: 'Menunggu pembayaran', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  BUKTI_DIKIRIM: { text: 'Bukti dikirim (menunggu verifikasi)', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  TERVERIFIKASI: { text: 'Terverifikasi / sudah masuk', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  TERLAMBAT: { text: 'Terlambat', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
  PERLU_DICEK_ULANG: { text: 'Perlu dicek ulang', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

const TIMELINE_STEPS = [
  { key: 'booking', label: 'Pemesanan Terbit' },
  { key: 'proses_dp_kpr', label: 'Pembayaran DP / KPR' },
  { key: 'akad_lunas', label: 'Akad / Pelunasan' },
];

export const CustomerPortalPage: React.FC = () => {
  const [session, setSession] = useState<CustomerSessionData | null>(() => {
    try {
      const raw = localStorage.getItem(CUSTOMER_SESSION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CustomerSessionData) : null;
    } catch {
      return null;
    }
  });
  const [links, setLinks] = useState<CustomerLinkRow[]>([]);
  const [bookings, setBookings] = useState<CustomerBookingRow[]>([]);
  const [reminders, setReminders] = useState<CustomerReminderRow[]>([]);
  const [kprApps, setKprApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPortalData = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${session.token}` };
      const [lRes, bRes, rRes, kRes] = await Promise.all([
        fetch('/api/customer/links', { headers }),
        fetch('/api/customer/bookings', { headers }),
        fetch('/api/customer/reminders', { headers }),
        fetch('/api/customer/kpr-consents', { headers }),
      ]);
      if (lRes.status === 401 || bRes.status === 401) {
        localStorage.removeItem(CUSTOMER_SESSION_STORAGE_KEY);
        setSession(null);
        return;
      }
      const [lJson, bJson, rJson, kJson] = await Promise.all([lRes.json(), bRes.json(), rRes.json(), kRes.json()]);
      if (lRes.ok && lJson.ok) setLinks(Array.isArray(lJson.links) ? lJson.links : []);
      if (bRes.ok && bJson.ok) setBookings(Array.isArray(bJson.bookings) ? bJson.bookings : []);
      if (rRes.ok && rJson.ok) setReminders(Array.isArray(rJson.reminders) ? rJson.reminders : []);
      if (kRes.ok && kJson.ok) setKprApps(Array.isArray(kJson.applications) ? kJson.applications : []);
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void loadPortalData();
  }, [loadPortalData]);

  if (!session) {
    return (
      <LoginPage
        initialTab="customer"
        onSuccessCustomerLogin={() => {
          try {
            const raw = localStorage.getItem(CUSTOMER_SESSION_STORAGE_KEY);
            if (raw) setSession(JSON.parse(raw));
          } catch {
            /* ignore */
          }
        }}
      />
    );
  }

  const handleLinkAction = async (
    linkId: string,
    action: 'CONSENT' | 'REVOKE' | 'WRONG_OWNER'
  ) => {
    setBusyId(linkId);
    setFeedback(null);
    try {
      const res = await fetch('/api/customer/links/consent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ linkId, action }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback(json.error || 'Gagal memperbarui status tautan.');
        return;
      }
      setFeedback(
        action === 'CONSENT'
          ? 'Tautan developer disetujui. Data pesanan Anda sekarang ditampilkan.'
          : action === 'REVOKE'
          ? 'Tautan dicabut. Data developer ini tidak lagi ditampilkan.'
          : 'Laporan "Nomor bukan milik saya" dicatat dan akses ditutup.'
      );
      await loadPortalData();
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadPdf = async (bookingId: string, documentNumber: string) => {
    setBusyId(`pdf:${bookingId}`);
    try {
      const res = await fetch(`/api/customer/bookings/${encodeURIComponent(bookingId)}/document.pdf`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (!res.ok) {
        setFeedback('Gagal mengunduh salinan dokumen PDF.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${documentNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadProof = async (scheduleId: string, file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setFeedback('Ukuran file maksimal 4 MB.');
      return;
    }
    setBusyId(`proof:${scheduleId}`);
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/customer/payments/proof', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          scheduleId,
          fileDataUrl: dataUrl,
          mimeType: file.type || 'image/jpeg',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback(json.error || 'Gagal mengunggah bukti pembayaran.');
        return;
      }
      setFeedback('Bukti transfer berhasil dikirim dan menunggu verifikasi staf Keuangan/Admin developer.');
      await loadPortalData();
    } finally {
      setBusyId(null);
    }
  };

  const markRead = async (reminderId: string) => {
    await fetch('/api/customer/reminders/read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ reminderId }),
    });
    setReminders((prev) => prev.map((r) => (r.id === reminderId ? { ...r, is_read: true } : r)));
  };

  const logout = () => {
    localStorage.removeItem(CUSTOMER_SESSION_STORAGE_KEY);
    setSession(null);
  };

  const pendingLinks = links.filter(
    (l) => !l.consent_at && !l.revoked_at && !l.disputed_wrong_owner_at
  );
  const activeLinks = links.filter(
    (l) => Boolean(l.consent_at) && !l.revoked_at && !l.disputed_wrong_owner_at
  );
  const unreadReminders = reminders.filter((r) => !r.is_read);

  return (
    <div className="forest-role-theme se-role-theme min-h-screen se-console-canvas text-espresso font-sans antialiased">
      <header className="se-dashboard-desktop-header bg-white border-b border-warmborder px-4 py-3 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-terracotta">
              Portal Pembeli
            </div>
            <div className="text-sm font-extrabold text-espresso">
              {session.customer.displayName || 'Calon Pembeli'}{' '}
              <span className="text-xs font-mono text-warmmuted">({session.customer.phoneE164})</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative px-2.5 py-1.5 rounded-xl border border-warmborder bg-sandstone inline-flex items-center gap-1 text-xs font-bold">
              <Bell className="size-3.5 text-terracotta" />
              <span>{unreadReminders.length}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadPortalData()}
              className="p-2 rounded-xl border border-warmborder hover:bg-sandstone cursor-pointer"
              title="Muat Ulang"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold text-espresso hover:bg-sandstone cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="size-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            {feedback}
          </div>
        )}

        {/* Pengingat Pembayaran In-App (H-7, H-3, H-1, Terlambat, Cek Ulang) */}
        {unreadReminders.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-espresso flex items-center gap-1.5">
              <Bell className="size-3.5 text-terracotta" />
              <span>Pengingat &amp; Notifikasi ({unreadReminders.length})</span>
            </h2>
            {unreadReminders.map((rem) => (
              <div
                key={rem.id}
                className="bg-white border border-amber-200 rounded-2xl p-3.5 shadow-2xs flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-extrabold text-espresso">{rem.title}</div>
                  <p className="text-xs text-warmmuted mt-0.5">{rem.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void markRead(rem.id)}
                  className="text-[11px] font-bold text-terracotta hover:underline shrink-0 cursor-pointer"
                >
                  Tandai dibaca
                </button>
              </div>
            ))}
          </section>
        )}

        {/* Layar Persetujuan Tautan Developer */}
        {pendingLinks.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
              Persetujuan Tautan Developer ({pendingLinks.length})
            </h2>
            {pendingLinks.map((l) => (
              <div key={l.id} className="bg-white border border-amber-300 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="size-5 text-terracotta shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-extrabold text-espresso">
                      Hubungkan akun ke {l.developer_name || l.tenant_id}
                    </div>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Proyek: <strong>{l.project_name || l.project_id}</strong> &middot; Unit:{' '}
                      <strong>{l.unit_code || '-'}</strong> &middot; No. Dokumen:{' '}
                      <span className="font-mono">{l.document_number || '-'}</span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === l.id}
                    onClick={() => void handleLinkAction(l.id, 'CONSENT')}
                    className="px-3.5 py-2 rounded-xl bg-espresso text-white text-xs font-bold hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>Setujui &amp; Hubungkan</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === l.id}
                    onClick={() => void handleLinkAction(l.id, 'WRONG_OWNER')}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <AlertTriangle className="size-3.5" />
                    <span>Nomor Bukan Milik Saya</span>
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Persetujuan Berbagi Dokumen KPR Per Bank */}
        {kprApps.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
              Pengajuan KPR Bank &amp; Persetujuan Dokumen ({kprApps.length})
            </h2>
            {kprApps.map((ka) => (
              <div key={ka.id} className="bg-white border border-warmborder rounded-2xl p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-extrabold text-espresso">{ka.bank_name}</div>
                  <div className="text-[11px] text-warmmuted">
                    {ka.developer_name || ka.tenant_id} &middot; Unit {ka.unit_code} &middot; Tahap: <strong>{(ka.bank_stage || 'Tahap KPR').replace(/_/g, ' ')}</strong>
                  </div>
                </div>
                {!ka.customer_consent_at && ka.status === 'MENUNGGU_PERSETUJUAN_PEMBELI' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/customer/kpr-consents', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${session.token}`,
                          },
                          body: JSON.stringify({ applicationId: ka.id, approve: true }),
                        });
                        setFeedback(`Persetujuan berbagi dokumen ke ${ka.bank_name} disimpan.`);
                        await loadPortalData();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-espresso text-white text-[11px] font-bold cursor-pointer"
                    >
                      Setujui Bagikan Dokumen
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/customer/kpr-consents', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${session.token}`,
                          },
                          body: JSON.stringify({ applicationId: ka.id, approve: false }),
                        });
                        await loadPortalData();
                      }}
                      className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                    >
                      Tolak
                    </button>
                  </div>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                    {String(ka.status || '').replace(/_/g, ' ')}
                  </span>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Daftar Pesanan Per Developer */}
        <section className="space-y-4">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
            Pesanan &amp; Progres Anda ({bookings.length})
          </h2>

          {bookings.length === 0 ? (
            <div className="bg-white border border-warmborder rounded-2xl p-6 text-center text-xs text-warmmuted">
              {pendingLinks.length > 0
                ? 'Silakan setujui tautan developer di atas untuk melihat rincian pesanan Anda.'
                : 'Belum ada tautan developer yang aktif untuk akun ini.'}
            </div>
          ) : (
            bookings.map((b) => {
              const link = activeLinks.find((l) => l.document_number === b.document_number);
              const devName = b.branding?.displayName || b.developer_name || b.tenant_id;
              const totalPrice = Number(b.price_snapshot_idr || 0);
              const totalPaid = (b.schedules || [])
                .filter((s) => s.status === 'TERVERIFIKASI')
                .reduce((acc, s) => acc + Number(s.paid_amount_idr || s.amount_idr || 0), 0);
              const remaining = Math.max(0, totalPrice - totalPaid);
              const activeStepIdx = Math.max(
                0,
                TIMELINE_STEPS.findIndex((st) => st.key === b.canonical_milestone)
              );

              return (
                <div key={b.id} className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
                  {/* Branding Developer & Ringkasan Unit */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-warmborder pb-3">
                    <div className="flex items-start gap-3">
                      {b.branding?.logoUrl ? (
                        <img
                          src={b.branding.logoUrl}
                          alt={devName}
                          className="size-10 rounded-xl object-contain border border-warmborder bg-white p-1"
                        />
                      ) : (
                        <div className="size-10 rounded-xl bg-espresso text-white flex items-center justify-center font-extrabold text-xs shrink-0">
                          {devName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-terracotta">
                          <Building2 className="size-3.5" />
                          <span>{devName}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-espresso">
                          {b.project_name || '-'} &middot; Unit {b.unit_code}
                        </h3>
                        <p className="text-xs text-warmmuted">
                          Dokumen: <span className="font-mono font-semibold">{b.document_number}</span> &middot;{' '}
                          {(b.payment_method || '').replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === `pdf:${b.id}`}
                        onClick={() => void handleDownloadPdf(b.id, b.document_number)}
                        className="px-3 py-1.5 rounded-xl bg-espresso text-white text-xs font-bold hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <FileDown className="size-3.5" />
                        <span>{busyId === `pdf:${b.id}` ? 'Menyiapkan...' : 'Salinan PDF'}</span>
                      </button>
                      {link && (
                        <button
                          type="button"
                          disabled={busyId === link.id}
                          onClick={() => void handleLinkAction(link.id, 'REVOKE')}
                          className="px-2.5 py-1.5 rounded-xl border border-warmborder text-xs font-bold text-warmmuted hover:text-rose-700 cursor-pointer inline-flex items-center gap-1"
                        >
                          <Unlink className="size-3.5" />
                          <span>Cabut</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Ringkasan Harga & Sisa Kewajiban */}
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-sandstone border border-warmborder/70">
                      <div className="text-[10px] text-warmmuted uppercase font-bold">Harga Unit</div>
                      <div className="font-extrabold text-espresso mt-0.5">{formatIdr(totalPrice)}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                      <div className="text-[10px] text-emerald-800 uppercase font-bold">Sudah Masuk</div>
                      <div className="font-extrabold text-emerald-900 mt-0.5">{formatIdr(totalPaid)}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
                      <div className="text-[10px] text-amber-800 uppercase font-bold">Sisa Kewajiban</div>
                      <div className="font-extrabold text-amber-900 mt-0.5">{formatIdr(remaining)}</div>
                    </div>
                  </div>

                  {/* Timeline Progres Kanonik */}
                  {b.status === 'CANCELLED' || b.canonical_milestone === 'batal' ? (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                      Status Pesanan: Dibatalkan (akses pembaruan ditutup).
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {TIMELINE_STEPS.map((step, idx) => {
                        const done = idx <= activeStepIdx;
                        return (
                          <div
                            key={step.key}
                            className={`p-2.5 rounded-xl border text-center text-[11px] font-bold ${
                              done
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-white border-warmborder text-warmmuted'
                            }`}
                          >
                            {idx + 1}. {step.label}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Jadwal Pembayaran & Unggah Bukti Transfer */}
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-espresso">Jadwal Pembayaran</div>
                    {b.schedules.map((s) => {
                      const badge = STATUS_LABEL[s.status] || {
                        text: s.status.replace(/_/g, ' '),
                        cls: 'bg-gray-100 text-gray-700 border-gray-200',
                      };
                      const canUpload = b.status !== 'CANCELLED' && s.status !== 'TERVERIFIKASI';
                      return (
                        <div
                          key={s.id}
                          className="p-3 rounded-xl bg-sandstone border border-warmborder/80 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-espresso">{s.item_label}</div>
                            <div className="text-[11px] text-warmmuted">
                              Jatuh tempo: <strong>{String(s.due_date || '').slice(0, 10)}</strong>
                              {s.verified_at && (
                                <span> &middot; Masuk {String(s.verified_at).slice(0, 10)}</span>
                              )}
                            </div>
                            {s.reject_reason && (
                              <div className="text-[11px] text-rose-700 font-semibold">
                                Alasan: {s.reject_reason}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <div className="text-right">
                              <div className="font-extrabold text-espresso">{formatIdr(s.amount_idr)}</div>
                              <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                                {badge.text}
                              </span>
                            </div>

                            {canUpload && (
                              <label className="px-2.5 py-1.5 rounded-xl border border-warmborder bg-white text-[11px] font-bold text-espresso hover:bg-sandstone cursor-pointer inline-flex items-center gap-1">
                                <Upload className="size-3.5 text-terracotta" />
                                <span>{busyId === `proof:${s.id}` ? 'Mengunggah...' : 'Unggah Bukti'}</span>
                                <input
                                  type="file"
                                  accept="image/*,application/pdf"
                                  className="hidden"
                                  disabled={busyId === `proof:${s.id}`}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) void handleUploadProof(s.id, file);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Petunjuk Pembayaran (Rekening Resmi Tenant) */}
                  {b.officialBankAccounts && b.officialBankAccounts.length > 0 && (
                    <div className="p-3.5 rounded-xl border border-warmborder bg-white space-y-2">
                      <div className="text-xs font-extrabold text-espresso flex items-center gap-1.5">
                        <Landmark className="size-4 text-terracotta" />
                        <span>Petunjuk Pembayaran — Rekening Resmi {devName}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {b.officialBankAccounts.map((acc, idx) => (
                          <div
                            key={`${acc.account_number}-${idx}`}
                            className="p-2.5 rounded-lg bg-sandstone border border-warmborder/70 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-bold text-espresso">{acc.bank_name}</div>
                              <div className="font-mono font-extrabold text-terracotta">{acc.account_number}</div>
                              <div className="text-[11px] text-warmmuted">a.n. {acc.account_holder}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(acc.account_number);
                                setFeedback(`Nomor rekening ${acc.bank_name} (${acc.account_number}) disalin.`);
                              }}
                              className="p-1.5 rounded-lg border border-warmborder bg-white hover:bg-sandstone cursor-pointer"
                              title="Salin nomor rekening"
                            >
                              <Copy className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
};
