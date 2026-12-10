import React, { useEffect, useState } from 'react';
import { Landmark, Plus, CheckCircle2, ShieldCheck } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface KsoAgreementAdminPanelProps {
  projectId: string;
  projectName: string;
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

export const KsoAgreementAdminPanel: React.FC<KsoAgreementAdminPanelProps> = ({
  projectId,
  projectName,
}) => {
  const [agreements, setAgreements] = useState<any[]>([]);
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);

  const [landownerEmail, setLandownerEmail] = useState('');
  const [landownerName, setLandownerName] = useState('');
  const [landownerPassword, setLandownerPassword] = useState('');
  const [schemeType, setSchemeType] = useState<'REV_SHARE_NET' | 'REV_SHARE_GROSS' | 'UNIT_SPLIT' | 'PER_UNIT_RELEASE'>('REV_SHARE_NET');
  const [sharePercentage, setSharePercentage] = useState(35);

  const [settlementAgreementId, setSettlementAgreementId] = useState('');
  const [settlementUnit, setSettlementUnit] = useState('');
  const [unitOptions, setUnitOptions] = useState<{ code: string; label: string }[]>([]);
  const [settlementGross, setSettlementGross] = useState(50000000);
  const [settlementMilestone, setSettlementMilestone] = useState<'BOOKING' | 'DP' | 'KPR_DISBURSEMENT' | 'CASH_TERMIN'>('DP');
  const [settlementStatus, setSettlementStatus] = useState<'ESCROW' | 'PAID'>('ESCROW');

  const [milestoneCode, setMilestoneCode] = useState<'KKPR' | 'PBG' | 'SPLIT_SHGB' | 'AJB' | 'KSO_AKTA'>('KKPR');
  const [milestoneTitle, setMilestoneTitle] = useState('Izin Lokasi / KKPR');
  const [milestoneStatus, setMilestoneStatus] = useState<'PENDING' | 'IN_PROGRESS' | 'VERIFIED'>('IN_PROGRESS');

  const loadAgreements = async () => {
    try {
      const res = await fetch(`/api/v2/kso/projects?projectId=${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setAgreements(Array.isArray(json.agreements) ? json.agreements : []);
      }
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void loadAgreements();
    void fetch(`/api/v2/kso/projects/${encodeURIComponent(projectId)}/siteplan`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.ok || !Array.isArray(json.units)) return;
        setUnitOptions(
          json.units.map((u: any) => ({
            code: String(u.unitCode),
            label: `${u.unitCode} — ${u.cluster}${u.unitType && u.unitType !== '-' ? ` (${u.unitType})` : ''}`,
          })),
        );
      })
      .catch(() => {});
  }, [projectId]);

  useEffect(() => {
    if (agreements.length > 0 && !agreements.some((a) => a.id === settlementAgreementId)) {
      setSettlementAgreementId(String(agreements[0].id));
    }
  }, [agreements]);

  const showMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleSaveAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!landownerEmail.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/v2/kso/agreements', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          landownerEmail: landownerEmail.trim(),
          landownerName: landownerName.trim() || 'Pemilik Lahan KSO',
          password: landownerPassword,
          schemeType,
          sharePercentage: Number(sharePercentage || 35),
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showMsg(
          json.accountCreated
            ? 'Akun Pemilik Lahan dibuat & kontrak KSO disimpan.'
            : 'Kontrak KSO berhasil disimpan.',
        );
        setLandownerPassword('');
        await loadAgreements();
      } else {
        showMsg(json.error || 'Gagal menyimpan kontrak KSO.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeAg =
      agreements.find((a) => String(a.id) === settlementAgreementId) || agreements[0];
    if (!activeAg) {
      showMsg('Buat kontrak KSO terlebih dahulu sebelum mencatat termin.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/v2/kso/settlements', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          agreementId: activeAg.id,
          projectId,
          unitCode: settlementUnit.trim(),
          paymentMilestone: settlementMilestone,
          grossInflow: Number(settlementGross || 0),
          disbursementStatus: settlementStatus,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showMsg('Termin bagi hasil KSO berhasil dicatat.');
      } else {
        showMsg(json.error || 'Gagal mencatat termin KSO.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/v2/kso/legal-milestones', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          milestoneCode,
          title: milestoneTitle.trim() || milestoneCode,
          status: milestoneStatus,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showMsg('Milestone legalitas KSO diperbarui.');
      } else {
        showMsg(json.error || 'Gagal memperbarui milestone legal.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-warmborder rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2">
          <Landmark className="size-5 text-terracotta" />
          <h2 className="text-base font-extrabold text-espresso">
            Pengaturan KSO Pemilik Lahan — {projectName}
          </h2>
        </div>
        <p className="text-xs text-warmmuted">
          Tautkan akun <strong>Pemilik Lahan (LANDOWNER)</strong> ke proyek ini, catat termin bagi hasil, dan perbarui progres legalitas lahan agar tampil real-time di Portal Pemilik Lahan (Read-Only).
        </p>
        {toast && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {/* Daftar Kontrak Aktif */}
      {agreements.length > 0 && (
        <div className="bg-white border border-warmborder rounded-2xl p-5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-warmmuted">
            Kontrak KSO Terdaftar ({agreements.length})
          </h3>
          {agreements.map((a) => (
            <div key={a.id} className="p-3 rounded-xl bg-sandstone/40 border border-warmborder flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong className="text-espresso">{a.landowner_name}</strong> ({a.landowner_email})
              </div>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-terracotta font-bold">
                {a.scheme_type} · {a.share_percentage}%
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Form 1: Kontrak KSO */}
        <form onSubmit={handleSaveAgreement} className="bg-white border border-warmborder rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <Plus className="size-4 text-terracotta" /> 1. Tautkan Kontrak KSO
          </h3>
          <input
            type="email"
            required
            value={landownerEmail}
            onChange={(e) => setLandownerEmail(e.target.value)}
            placeholder="Email akun Pemilik Lahan"
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs"
          />
          <input
            type="text"
            value={landownerName}
            onChange={(e) => setLandownerName(e.target.value)}
            placeholder="Nama Pemilik Lahan"
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs"
          />
          <input
            type="password"
            value={landownerPassword}
            onChange={(e) => setLandownerPassword(e.target.value)}
            placeholder="Password akun (min. 8, hanya jika akun baru)"
            autoComplete="new-password"
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs"
          />
          <select
            value={schemeType}
            onChange={(e) => setSchemeType(e.target.value as any)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            <option value="REV_SHARE_NET">Bagi Hasil Net (%)</option>
            <option value="REV_SHARE_GROSS">Bagi Hasil Gross (%)</option>
            <option value="UNIT_SPLIT">Bagi Unit / Kavling</option>
            <option value="PER_UNIT_RELEASE">Bayar Bertahap per Unit</option>
          </select>
          <input
            type="number"
            min={0}
            max={100}
            value={sharePercentage}
            onChange={(e) => setSharePercentage(Number(e.target.value))}
            placeholder="Porsi Pemilik Lahan (%)"
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full h-9 rounded-xl bg-espresso text-white text-xs font-bold cursor-pointer"
          >
            Simpan Kontrak KSO
          </button>
        </form>

        {/* Form 2: Catat Termin Bagi Hasil */}
        <form onSubmit={handleRecordSettlement} className="bg-white border border-warmborder rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <Landmark className="size-4 text-terracotta" /> 2. Catat Termin Bagi Hasil
          </h3>
          <select
            required
            value={settlementAgreementId}
            onChange={(e) => setSettlementAgreementId(e.target.value)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            {agreements.length === 0 && <option value="">Belum ada kontrak KSO</option>}
            {agreements.map((a) => (
              <option key={a.id} value={a.id}>
                {a.landowner_name} ({a.landowner_email}) · {a.share_percentage}%
              </option>
            ))}
          </select>
          <select
            required
            value={settlementUnit}
            onChange={(e) => setSettlementUnit(e.target.value)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            <option value="">Pilih Kode Kavling</option>
            {unitOptions.map((u) => (
              <option key={u.code} value={u.code}>
                {u.label}
              </option>
            ))}
          </select>
          <select
            value={settlementMilestone}
            onChange={(e) => setSettlementMilestone(e.target.value as any)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            <option value="BOOKING">Booking Fee</option>
            <option value="DP">Down Payment (DP)</option>
            <option value="KPR_DISBURSEMENT">Pencairan KPR Bank</option>
            <option value="CASH_TERMIN">Termin Tunai</option>
          </select>
          <input
            type="number"
            min={0}
            value={settlementGross}
            onChange={(e) => setSettlementGross(Number(e.target.value))}
            placeholder="Dana Masuk Bruto (Rp)"
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs"
          />
          <select
            value={settlementStatus}
            onChange={(e) => setSettlementStatus(e.target.value as any)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            <option value="ESCROW">Tertahan di Escrow</option>
            <option value="PAID">Sudah Dicairkan (Paid)</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="w-full h-9 rounded-xl bg-terracotta text-white text-xs font-bold cursor-pointer"
          >
            Catat Mutasi Bagi Hasil
          </button>
        </form>

        {/* Form 3: Milestone Legalitas */}
        <form onSubmit={handleSaveMilestone} className="bg-white border border-warmborder rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-olive" /> 3. Progres Legalitas Lahan
          </h3>
          <select
            value={milestoneCode}
            onChange={(e) => setMilestoneCode(e.target.value as any)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            <option value="KKPR">KKPR / Izin Lokasi</option>
            <option value="PBG">PBG / IMB</option>
            <option value="SPLIT_SHGB">Pecah Sertifikat (SHGB/SHM)</option>
            <option value="AJB">AJB / Balik Nama</option>
            <option value="KSO_AKTA">Akta Perjanjian KSO</option>
          </select>
          <input
            type="text"
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
            placeholder="Judul Milestone"
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs"
          />
          <select
            value={milestoneStatus}
            onChange={(e) => setMilestoneStatus(e.target.value as any)}
            className="w-full h-9 px-3 rounded-xl border border-warmborder text-xs bg-white"
          >
            <option value="PENDING">PENDING</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="VERIFIED">VERIFIED</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="w-full h-9 rounded-xl bg-olive text-white text-xs font-bold cursor-pointer"
          >
            Perbarui Status Legal
          </button>
        </form>
      </div>
    </div>
  );
};
