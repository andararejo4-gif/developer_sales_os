import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Landmark,
  LogOut,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { clearAuthSession, loadAuthSession } from '../../lib/auth/dummy-accounts';
import { BankSettingsAndSummaryPanel } from './BankSettingsAndSummaryPanel';

interface BankDocumentShareRow {
  id: string;
  doc_type: string;
  signed_token: string;
  expires_at: string;
  file_name: string;
  file_size: string;
  latest_review?: {
    decision: string;
    notes: string;
    reviewed_at: string;
    bank_user_email: string;
  } | null;
}

interface BankApplicationRow {
  id: string;
  tenant_id: string;
  developer_name?: string | null;
  project_name?: string | null;
  applicant_name: string;
  unit_code: string;
  plafond_idr: number | string;
  status: string;
  bank_stage: string;
  submitted_at: string;
  document_number: string;
  documents: BankDocumentShareRow[];
}

const formatIdr = (val: number | string) =>
  `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;

export const BankDashboardPage: React.FC = () => {
  const session = loadAuthSession();
  const [bankInfo, setBankInfo] = useState<{ bankId: string; bankName: string; role: string } | null>(null);
  const [applications, setApplications] = useState<BankApplicationRow[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterTenant, setFilterTenant] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Document viewer with watermark
  const [viewerDoc, setViewerDoc] = useState<{
    docType: string;
    fileName: string;
    fileDataUrl: string | null;
    watermarkText: string;
    expiresAt: string;
  } | null>(null);

  // Onboarding form state (saat belum login sebagai akun bank)
  const [showOnboard, setShowOnboard] = useState(false);
  const [onboardBusy, setOnboardBusy] = useState(false);
  const [obCode, setObCode] = useState('');
  const [obName, setObName] = useState('');
  const [obType, setObType] = useState<'BANK_UMUM' | 'BANK_SYARIAH' | 'BPR'>('BANK_UMUM');
  const [obArea, setObArea] = useState('Jawa Tengah, DIY');
  const [obContact, setObContact] = useState('');
  const [obLicense, setObLicense] = useState('');
  const [obAdminName, setObAdminName] = useState('');
  const [obAdminEmail, setObAdminEmail] = useState('');
  const [obAdminPass, setObAdminPass] = useState('');

  const loadData = useCallback(async () => {
    if (!session?.token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/bank-portal/applications', {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Gagal memuat Dashboard Bank.');
        return;
      }
      setBankInfo(json.bank);
      const list = Array.isArray(json.applications) ? json.applications : [];
      setApplications(list);
      if (!selectedAppId && list[0]) setSelectedAppId(String(list[0].id));
    } catch {
      setErrorMsg('Kesalahan jaringan saat menghubungi server.');
    } finally {
      setLoading(false);
    }
  }, [session?.token, selectedAppId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setOnboardBusy(true);
    try {
      const res = await fetch('/api/banks/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankCode: obCode,
          name: obName,
          bankType: obType,
          serviceAreas: obArea.split(',').map((s) => s.trim()).filter(Boolean),
          officialContact: obContact,
          licenseNumber: obLicense,
          adminName: obAdminName,
          adminEmail: obAdminEmail,
          adminPassword: obAdminPass,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Pendaftaran bank gagal.');
        return;
      }
      setFeedback('Pendaftaran bank terkirim (status PENDING). Menunggu verifikasi oleh Superadmin TI.');
      setShowOnboard(false);
      setObAdminPass('');
    } catch {
      setErrorMsg('Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.');
    } finally {
      setOnboardBusy(false);
    }
  };

  const openDocument = async (signedToken: string) => {
    if (!session?.token) return;
    setFeedback(null);
    const res = await fetch(`/api/bank-portal/document?token=${encodeURIComponent(signedToken)}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setErrorMsg(json.error || 'Gagal membuka dokumen.');
      return;
    }
    setViewerDoc(json.document);
  };

  const submitReview = async (
    shareId: string,
    decision: 'DITERIMA' | 'DITOLAK' | 'MINTA_REVISI'
  ) => {
    if (!session?.token) return;
    let notes = '';
    if (decision !== 'DITERIMA') {
      const input = window.prompt(
        decision === 'MINTA_REVISI'
          ? 'Masukkan catatan revisi dokumen untuk pembeli & developer (wajib):'
          : 'Masukkan alasan penolakan dokumen (wajib):'
      );
      if (!input || !input.trim()) return;
      notes = input.trim();
    }
    const res = await fetch('/api/bank-portal/review-document', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ shareId, decision, notes }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setErrorMsg(json.error || 'Gagal menyimpan keputusan review.');
      return;
    }
    setFeedback(`Keputusan review dokumen (${decision}) berhasil disimpan.`);
    await loadData();
  };

  const tenantOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of applications) {
      map.set(a.tenant_id, a.developer_name || a.tenant_id);
    }
    return Array.from(map.entries());
  }, [applications]);

  const filteredApps = useMemo(() => {
    return applications.filter((a) => {
      if (filterStatus !== 'ALL' && a.status !== filterStatus) return false;
      if (filterTenant !== 'ALL' && a.tenant_id !== filterTenant) return false;
      return true;
    });
  }, [applications, filterStatus, filterTenant]);

  const selectedApp = filteredApps.find((a) => a.id === selectedAppId) || filteredApps[0] || null;

  if (!session) {
    const inputClass = 'w-full min-h-[50px] rounded-[14px] border border-[#9bbcab] bg-white px-4 text-[15px] text-[#0b2a1f] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#0d5e43]';
    const labelClass = 'block text-sm font-semibold text-[#17392b] mb-2';
    return (
      <main className="min-h-dvh bg-[linear-gradient(135deg,#c0e7d5_0%,#eef8f3_40%,#fff_100%)] px-4 py-8 text-[#0b2a1f] [color-scheme:light] sm:px-6 sm:py-12">
        <div className="mx-auto max-w-5xl">
          <a href="/login" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-[#0d5e43] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d5e43]">
            <span aria-hidden="true">←</span> Kembali ke login
          </a>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
            <section className="rounded-[26px] border border-white bg-[#f3faf6] p-6 shadow-[0_16px_36px_-14px_rgba(9,64,46,0.1)] sm:p-8">
              <div className="grid size-12 place-items-center rounded-2xl bg-[#dcefe5] text-[#0d5e43]">
                <Landmark className="size-6" aria-hidden="true" />
              </div>
              <p className="mt-8 text-sm font-semibold text-[#0d5e43]">Developer Sales OS</p>
              <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-[#0b2a1f] sm:text-4xl">Portal Bank / BPR</h1>
              <p className="mt-4 max-w-md text-[15px] leading-7 text-[#34584a]">
                Akses pengajuan dan dokumen KPR yang dibagikan kepada lembaga Anda.
              </p>
              <div className="mt-8 rounded-2xl border border-[#d9e8e0] bg-[#edf6f1] p-4 text-sm leading-6 text-[#34584a]">
                Sudah memiliki akun bank? Masuk melalui halaman login menggunakan akun yang telah diberikan.
              </div>
            </section>

            <section className="rounded-[26px] border border-[#d4e6dd] bg-[#fbfefc] p-6 shadow-[0_24px_56px_-18px_rgba(9,64,46,0.14)] sm:p-8" aria-labelledby="bank-access-title">
              <h2 id="bank-access-title" className="text-xl font-bold text-[#0b2a1f]">Akses untuk mitra bank</h2>
              <p className="mt-2 text-sm leading-6 text-[#34584a]">Masuk dengan akun Anda atau daftarkan lembaga untuk diverifikasi.</p>

              {errorMsg && (
                <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{errorMsg}</div>
              )}
              {feedback && (
                <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{feedback}</div>
              )}

              <div className="mt-6 grid gap-3">
                <a href="/login" className="inline-flex min-h-[50px] items-center justify-center rounded-[14px] bg-[#0e6246] px-5 text-sm font-semibold text-white hover:bg-[#094934] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d5e43]">
                  Masuk ke akun bank
                </a>
                <button
                  type="button"
                  aria-expanded={showOnboard}
                  aria-controls="bank-onboarding"
                  onClick={() => setShowOnboard((v) => !v)}
                  className="min-h-[50px] cursor-pointer rounded-[14px] border border-[#9bbcab] bg-white px-5 text-sm font-semibold text-[#0d5e43] hover:bg-[#edf6f1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d5e43]"
                >
                  {showOnboard ? 'Tutup formulir pendaftaran' : 'Daftarkan bank / BPR'}
                </button>
              </div>

              {showOnboard && (
                <form id="bank-onboarding" onSubmit={handleOnboardSubmit} className="mt-7 space-y-6 border-t border-[#d4e6dd] pt-6">
                  <div>
                    <h3 className="text-lg font-bold text-[#0b2a1f]">Informasi lembaga</h3>
                    <p className="mt-1 text-sm leading-6 text-[#34584a]">Isi data lembaga sesuai informasi resminya. Kolom bertanda * wajib diisi.</p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="bank-code" className={labelClass}>Kode bank *</label>
                        <input id="bank-code" required value={obCode} onChange={(e) => setObCode(e.target.value)} placeholder="Contoh: BANK_ABC" className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="bank-type" className={labelClass}>Jenis lembaga</label>
                        <select id="bank-type" value={obType} onChange={(e) => setObType(e.target.value as 'BANK_UMUM' | 'BANK_SYARIAH' | 'BPR')} className={`${inputClass} cursor-pointer`}>
                          <option value="BANK_UMUM">Bank Umum</option>
                          <option value="BANK_SYARIAH">Bank Syariah</option>
                          <option value="BPR">BPR</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="bank-name" className={labelClass}>Nama resmi lembaga *</label>
                        <input id="bank-name" required value={obName} onChange={(e) => setObName(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="bank-area" className={labelClass}>Wilayah layanan</label>
                        <input id="bank-area" value={obArea} onChange={(e) => setObArea(e.target.value)} aria-describedby="bank-area-hint" className={inputClass} />
                        <p id="bank-area-hint" className="mt-1.5 text-xs text-[#34584a]">Pisahkan wilayah dengan koma.</p>
                      </div>
                      <div>
                        <label htmlFor="bank-license" className={labelClass}>Nomor izin usaha / OJK</label>
                        <input id="bank-license" value={obLicense} onChange={(e) => setObLicense(e.target.value)} className={inputClass} />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="bank-contact" className={labelClass}>Kontak resmi lembaga</label>
                        <input id="bank-contact" value={obContact} onChange={(e) => setObContact(e.target.value)} placeholder="Email atau nomor telepon" className={inputClass} />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#d4e6dd] pt-6">
                    <h3 className="text-lg font-bold text-[#0b2a1f]">Akun admin bank</h3>
                    <p className="mt-1 text-sm leading-6 text-[#34584a]">Akun ini digunakan oleh admin lembaga setelah pengajuan diverifikasi.</p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="bank-admin-name" className={labelClass}>Nama admin *</label>
                        <input id="bank-admin-name" required autoComplete="name" value={obAdminName} onChange={(e) => setObAdminName(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="bank-admin-email" className={labelClass}>Email admin *</label>
                        <input id="bank-admin-email" type="email" required autoComplete="email" value={obAdminEmail} onChange={(e) => setObAdminEmail(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="bank-admin-password" className={labelClass}>Kata sandi *</label>
                        <input id="bank-admin-password" type="password" required autoComplete="new-password" value={obAdminPass} onChange={(e) => setObAdminPass(e.target.value)} className={inputClass} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <button type="submit" disabled={onboardBusy} className="min-h-[50px] w-full cursor-pointer rounded-[14px] bg-[#0e6246] px-5 text-sm font-semibold text-white hover:bg-[#094934] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d5e43]">
                      {onboardBusy ? 'Mengirim pengajuan...' : 'Kirim pengajuan verifikasi'}
                    </button>
                    <p className="mt-3 text-sm leading-6 text-[#34584a]">Pengajuan akan menunggu verifikasi oleh Superadmin TI.</p>
                  </div>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="forest-role-theme se-role-theme min-h-screen se-console-canvas text-espresso font-sans antialiased">
      <header className="se-dashboard-desktop-header bg-white border-b border-warmborder px-4 py-3 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Landmark className="size-5 text-terracotta" />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-terracotta">
                Dashboard Bank / BPR · {bankInfo?.role || session.role}
              </div>
              <div className="text-sm font-extrabold text-espresso">
                {bankInfo?.bankName || 'Portal Review Berkas KPR'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold hover:bg-sandstone cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearAuthSession();
                window.location.href = '/login';
              }}
              className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold hover:bg-sandstone cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="size-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            {feedback}
          </div>
        )}

        <BankSettingsAndSummaryPanel
          bankRole={bankInfo?.role || session.role}
          onRefreshApps={loadData}
        />

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 bg-white border border-warmborder rounded-2xl p-3.5">
          <select
            value={filterTenant}
            onChange={(e) => setFilterTenant(e.target.value)}
            className="text-xs border border-warmborder rounded-xl px-3 py-1.5 bg-white font-semibold"
          >
            <option value="ALL">Semua Developer Pengaju</option>
            {tenantOptions.map(([tid, name]) => (
              <option key={tid} value={tid}>
                {name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs border border-warmborder rounded-xl px-3 py-1.5 bg-white font-semibold"
          >
            <option value="ALL">Semua Status Pengajuan</option>
            <option value="DIAJUKAN">Diajukan</option>
            <option value="DALAM_REVIEW_BANK">Dalam Review Bank</option>
            <option value="PERLU_REVISI">Perlu Revisi</option>
            <option value="DISETUJUI">Disetujui</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
          <span className="text-xs text-warmmuted ml-auto">
            Menampilkan <strong>{filteredApps.length}</strong> pengajuan ke bank ini
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Tabel Daftar Pengajuan Masuk */}
          <div className="lg:col-span-5 bg-white border border-warmborder rounded-2xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-warmborder text-xs font-extrabold uppercase tracking-wider text-espresso">
              Pengajuan KPR Masuk
            </div>
            {filteredApps.length === 0 ? (
              <div className="p-6 text-center text-xs text-warmmuted">
                Belum ada pengajuan KPR yang disetujui pembeli untuk bank ini.
              </div>
            ) : (
              <div className="divide-y divide-warmborder/60">
                {filteredApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedAppId(app.id)}
                    className={`w-full text-left p-4 hover:bg-sandstone cursor-pointer transition-colors ${
                      selectedApp?.id === app.id ? 'bg-sandstone border-l-4 border-l-terracotta' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-espresso">{app.applicant_name}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        {app.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="text-xs text-warmmuted mt-1 flex items-center gap-1.5">
                      <Building2 className="size-3.5" />
                      <span>
                        {app.developer_name || app.tenant_id} &middot; {app.project_name || '-'} ({app.unit_code})
                      </span>
                    </div>
                    <div className="text-xs font-bold text-espresso mt-1">
                      Plafon: {formatIdr(app.plafond_idr)} &middot; {app.documents.length} dokumen
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detail Pengajuan & Review Lapis 2 Per Dokumen */}
          <div className="lg:col-span-7 bg-white border border-warmborder rounded-2xl p-5 shadow-xs space-y-4">
            {!selectedApp ? (
              <div className="py-16 text-center text-xs text-warmmuted">
                Pilih salah satu pengajuan di sebelah kiri untuk memeriksa dokumen persyaratan KPR.
              </div>
            ) : (
              <>
                <div className="border-b border-warmborder pb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold text-terracotta uppercase">
                      {selectedApp.developer_name || selectedApp.tenant_id} &middot; {selectedApp.project_name || '-'}
                    </div>
                    <h2 className="text-lg font-extrabold text-espresso">{selectedApp.applicant_name}</h2>
                    <p className="text-xs text-warmmuted">
                      Unit: <strong>{selectedApp.unit_code}</strong> &middot; No. Dokumen:{' '}
                      <span className="font-mono">{selectedApp.document_number}</span> &middot; Plafon:{' '}
                      <strong>{formatIdr(selectedApp.plafond_idr)}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedApp.bank_stage}
                      onChange={async (e) => {
                        const nextStage = e.target.value;
                        const nextStatus =
                          nextStage === 'Keputusan / SP3K' || nextStage === 'Akad' || nextStage === 'Pencairan'
                            ? 'DISETUJUI'
                            : 'DALAM_REVIEW_BANK';
                        const res = await fetch('/api/bank-portal/applications/stage', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${session.token}`,
                          },
                          body: JSON.stringify({
                            applicationId: selectedApp.id,
                            bankStage: nextStage,
                            status: nextStatus,
                          }),
                        });
                        if (res.ok) {
                          setFeedback(`Tahap KPR diperbarui menjadi "${nextStage}".`);
                          await loadData();
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-sandstone border border-warmborder text-xs font-bold cursor-pointer"
                    >
                      <option value="Tahap KPR">Tahap KPR</option>
                      <option value="Verifikasi Dokumen">Verifikasi Dokumen</option>
                      <option value="Analisis Kredit">Analisis Kredit</option>
                      <option value="Survei">Survei</option>
                      <option value="Keputusan / SP3K">Keputusan / SP3K</option>
                      <option value="Akad">Akad</option>
                      <option value="Pencairan">Pencairan</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-espresso">
                    Dokumen Persyaratan KPR (Review Lapis 2)
                  </div>
                  {selectedApp.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-xl border border-warmborder bg-sandstone flex flex-wrap items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-espresso flex items-center gap-1.5">
                          <FileText className="size-3.5 text-terracotta" />
                          <span>{doc.doc_type}</span>
                          <span className="text-[11px] font-normal text-warmmuted">({doc.file_name})</span>
                        </div>
                        {doc.latest_review ? (
                          <div className="text-[11px] text-warmmuted">
                            Keputusan terakhir: <strong>{doc.latest_review.decision}</strong>
                            {doc.latest_review.notes ? ` — "${doc.latest_review.notes}"` : ''}
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-800">Menunggu review bank</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openDocument(doc.signed_token)}
                          className="px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-[11px] font-bold hover:bg-sandstone cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="size-3.5" />
                          <span>Lihat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void submitReview(doc.id, 'DITERIMA')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 cursor-pointer inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>Diterima</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void submitReview(doc.id, 'MINTA_REVISI')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700 cursor-pointer inline-flex items-center gap-1"
                        >
                          <ShieldCheck className="size-3.5" />
                          <span>Revisi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void submitReview(doc.id, 'DITOLAK')}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 text-[11px] font-bold hover:bg-rose-50 cursor-pointer inline-flex items-center gap-1"
                        >
                          <XCircle className="size-3.5" />
                          <span>Tolak</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Penampil Dokumen Ber-Watermark */}
      {viewerDoc && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-warmborder pb-2.5">
              <div>
                <div className="text-xs font-extrabold text-espresso">
                  {viewerDoc.docType} &middot; {viewerDoc.fileName}
                </div>
                <div className="text-[11px] font-mono text-terracotta">{viewerDoc.watermarkText}</div>
              </div>
              <button
                type="button"
                onClick={() => setViewerDoc(null)}
                className="p-1.5 rounded-lg hover:bg-sandstone cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="relative bg-sandstone border border-warmborder rounded-xl p-4 min-h-[280px] flex items-center justify-center overflow-hidden">
              {viewerDoc.fileDataUrl ? (
                /^data:image\/(?:png|jpeg|jpg|webp|gif);/i.test(viewerDoc.fileDataUrl) ? (
                  <img src={viewerDoc.fileDataUrl} alt={viewerDoc.fileName} className="max-h-[60vh] object-contain" />
                ) : viewerDoc.fileDataUrl.startsWith('data:application/pdf') ? (
                  <iframe
                    src={viewerDoc.fileDataUrl}
                    title={viewerDoc.fileName}
                    sandbox="allow-downloads"
                    className="w-full h-[60vh] rounded-lg"
                  />
                ) : (
                  <div className="text-xs text-warmmuted text-center space-y-3 max-w-sm">
                    <p>
                      Format berkas <strong>{viewerDoc.fileName}</strong> tidak ditampilkan langsung demi keamanan
                      pratinjau. Gunakan tombol unduh di bawah untuk memeriksa berkas secara lokal.
                    </p>
                    {viewerDoc.fileDataUrl.startsWith('data:') && (
                      <a
                        href={viewerDoc.fileDataUrl}
                        download={viewerDoc.fileName}
                        className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-espresso text-white font-bold hover:bg-espresso/90"
                      >
                        Unduh Dokumen ({viewerDoc.fileName})
                      </a>
                    )}
                  </div>
                )
              ) : (
                <div className="text-xs text-warmmuted text-center">
                  Metadata dokumen terverifikasi tersedia ({viewerDoc.fileName}). File lampiran biner belum diunggah.
                </div>
              )}
              <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center">
                <span className="rotate-[-24deg] text-lg font-extrabold text-espresso/20 tracking-wider uppercase text-center px-4">
                  {viewerDoc.watermarkText}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
