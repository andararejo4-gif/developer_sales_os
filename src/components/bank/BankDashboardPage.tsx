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
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-espresso flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg bg-white border border-warmborder rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <Landmark className="size-6 text-terracotta" />
            <div>
              <h1 className="text-lg font-extrabold text-espresso">Portal Dashboard Bank / BPR</h1>
              <p className="text-xs text-warmmuted">
                Masuk dengan akun <code>BANK_STAFF</code> atau <code>BANK_ADMIN</code>, atau daftarkan bank baru.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{errorMsg}</div>
          )}
          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{feedback}</div>
          )}

          <div className="flex flex-wrap gap-2">
            <a
              href="/login"
              className="px-4 py-2.5 rounded-xl bg-espresso text-white text-xs font-bold hover:opacity-90"
            >
              Masuk di Halaman Login
            </a>
            <button
              type="button"
              onClick={() => setShowOnboard((v) => !v)}
              className="px-4 py-2.5 rounded-xl border border-warmborder text-xs font-bold text-espresso hover:bg-cream cursor-pointer"
            >
              {showOnboard ? 'Tutup Form Pendaftaran Bank' : 'Daftarkan Bank / BPR Baru'}
            </button>
          </div>

          {showOnboard && (
            <form onSubmit={handleOnboardSubmit} className="space-y-3 pt-3 border-t border-warmborder text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  value={obCode}
                  onChange={(e) => setObCode(e.target.value)}
                  placeholder="Kode Bank (mis. BANK_ABC)"
                  className="px-3 py-2 rounded-xl border border-warmborder"
                />
                <select
                  value={obType}
                  onChange={(e) => setObType(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-warmborder bg-white"
                >
                  <option value="BANK_UMUM">Bank Umum</option>
                  <option value="BANK_SYARIAH">Bank Syariah</option>
                  <option value="BPR">BPR</option>
                </select>
              </div>
              <input
                required
                value={obName}
                onChange={(e) => setObName(e.target.value)}
                placeholder="Nama Resmi Lembaga Bank / BPR"
                className="w-full px-3 py-2 rounded-xl border border-warmborder"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={obArea}
                  onChange={(e) => setObArea(e.target.value)}
                  placeholder="Wilayah Layanan (pisahkan koma)"
                  className="px-3 py-2 rounded-xl border border-warmborder"
                />
                <input
                  value={obLicense}
                  onChange={(e) => setObLicense(e.target.value)}
                  placeholder="No. Izin Usaha / OJK"
                  className="px-3 py-2 rounded-xl border border-warmborder"
                />
              </div>
              <input
                value={obContact}
                onChange={(e) => setObContact(e.target.value)}
                placeholder="Kontak Resmi Bank (Email / Telp)"
                className="w-full px-3 py-2 rounded-xl border border-warmborder"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={obAdminName}
                  onChange={(e) => setObAdminName(e.target.value)}
                  placeholder="Nama Bank Admin"
                  className="px-3 py-2 rounded-xl border border-warmborder"
                />
                <input
                  type="email"
                  required
                  value={obAdminEmail}
                  onChange={(e) => setObAdminEmail(e.target.value)}
                  placeholder="Email Bank Admin"
                  className="px-3 py-2 rounded-xl border border-warmborder"
                />
                <input
                  type="password"
                  required
                  value={obAdminPass}
                  onChange={(e) => setObAdminPass(e.target.value)}
                  placeholder="Kata Sandi"
                  className="px-3 py-2 rounded-xl border border-warmborder"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-terracotta text-white font-bold cursor-pointer"
              >
                Kirim Pengajuan Verifikasi Bank
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-espresso">
      <header className="bg-white border-b border-warmborder px-4 py-3 sticky top-0 z-10">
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
              className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold hover:bg-cream cursor-pointer inline-flex items-center gap-1.5"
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
              className="px-3 py-1.5 rounded-xl border border-warmborder text-xs font-bold hover:bg-cream cursor-pointer inline-flex items-center gap-1.5"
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
                    className={`w-full text-left p-4 hover:bg-[#FAF7F2] cursor-pointer transition-colors ${
                      selectedApp?.id === app.id ? 'bg-[#FAF7F2] border-l-4 border-l-terracotta' : ''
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
                      className="px-2.5 py-1.5 rounded-xl bg-cream border border-warmborder text-xs font-bold cursor-pointer"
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
                      className="p-3 rounded-xl border border-warmborder bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2.5 text-xs"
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
                          className="px-2.5 py-1.5 rounded-lg border border-warmborder bg-white text-[11px] font-bold hover:bg-cream cursor-pointer inline-flex items-center gap-1"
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
                className="p-1.5 rounded-lg hover:bg-cream cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="relative bg-[#FAF7F2] border border-warmborder rounded-xl p-4 min-h-[280px] flex items-center justify-center overflow-hidden">
              {viewerDoc.fileDataUrl ? (
                viewerDoc.fileDataUrl.startsWith('data:image/') ? (
                  <img src={viewerDoc.fileDataUrl} alt={viewerDoc.fileName} className="max-h-[60vh] object-contain" />
                ) : (
                  <iframe src={viewerDoc.fileDataUrl} title={viewerDoc.fileName} className="w-full h-[60vh] rounded-lg" />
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
