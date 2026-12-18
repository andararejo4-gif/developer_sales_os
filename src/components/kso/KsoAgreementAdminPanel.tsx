import React, { useEffect, useState } from 'react';
import { Landmark, Plus, CheckCircle2, ShieldCheck, Pencil, AlertCircle, RotateCcw } from 'lucide-react';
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

function parseRules(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? raw : {};
}

export const KsoAgreementAdminPanel: React.FC<KsoAgreementAdminPanelProps> = ({
  projectId,
  projectName,
}) => {
  const currentRole = String(loadAuthSession()?.role || '').toUpperCase();
  const canEditKsoAgreement = ['SUPERADMIN', 'SUPERADMIN_IT'].includes(currentRole);
  const [agreements, setAgreements] = useState<any[]>([]);
  const [toast, setToast] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [settlementNotice, setSettlementNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [milestoneNotice, setMilestoneNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [confirmRevertRow, setConfirmRevertRow] = useState<any | null>(null);
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [landownerEmail, setLandownerEmail] = useState('');
  const [landownerName, setLandownerName] = useState('');
  const [landownerPassword, setLandownerPassword] = useState('');
  const [schemeType, setSchemeType] = useState<'REV_SHARE_NET' | 'REV_SHARE_GROSS' | 'UNIT_SPLIT' | 'PER_UNIT_RELEASE'>('REV_SHARE_NET');
  const [sharePercentage, setSharePercentage] = useState(15);

  // Pengaturan KSO adjustable per proyek/developer
  const [landInstallmentPct, setLandInstallmentPct] = useState(30);
  const [landInstallmentMonths, setLandInstallmentMonths] = useState(12);
  const [ppnPct, setPpnPct] = useState(0);
  const [pphFinalPct, setPphFinalPct] = useState(0);
  const [agentCommissionPct, setAgentCommissionPct] = useState(0);
  const [marketingFeePct, setMarketingFeePct] = useState(0);
  const [cashKerasTrigger, setCashKerasTrigger] = useState('Langsung dibayarkan saat pelunasan');
  const [kprTrigger, setKprTrigger] = useState('Cair setelah akad KPR');
  const [cashTempoReleasePct, setCashTempoReleasePct] = useState(80);
  const [landownerAllotmentNote, setLandownerAllotmentNote] = useState(
    'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.'
  );

  const [settlementAgreementId, setSettlementAgreementId] = useState('');
  const [settlementUnit, setSettlementUnit] = useState('');
  const [unitOptions, setUnitOptions] = useState<{ code: string; label: string; allocationOwner: string }[]>([]);
  const [leadOptions, setLeadOptions] = useState<Array<{ id: string; fullName: string; unitInterest: string; stage: string; salesName: string }>>([]);
  const [settlementLeadId, setSettlementLeadId] = useState('');
  const [togglingUnitCode, setTogglingUnitCode] = useState<string | null>(null);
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

  const loadSettlements = async () => {
    try {
      const res = await fetch(`/api/v2/kso/projects/${encodeURIComponent(projectId)}/settlements`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setSettlements(Array.isArray(json.settlements) ? json.settlements : []);
      }
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void loadAgreements();
    void loadSettlements();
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
            label: `${u.unitCode} (${u.cluster})`,
            allocationOwner: String(u.allocationOwner || 'DEVELOPER').toUpperCase(),
          })),
        );
        if (Array.isArray(json.leadOptions)) {
          setLeadOptions(json.leadOptions);
        }
      })
      .catch(() => {});
  }, [projectId]);

  useEffect(() => {
    if (agreements.length > 0 && !agreements.some((a) => a.id === settlementAgreementId)) {
      setSettlementAgreementId(String(agreements[0].id));
    }
  }, [agreements]);

  // Auto-hubungkan lead dari Pipeline jika unit yang dipilih sudah punya prospek/pembeli
  useEffect(() => {
    const code = settlementUnit.trim().toLowerCase();
    if (!code || leadOptions.length === 0) return;
    const matched = leadOptions.find((l) => {
      const ui = l.unitInterest.trim().toLowerCase();
      return ui === code || ui.startsWith(`${code} `) || ui.startsWith(`${code}(`) || ui.includes(code);
    });
    if (matched) {
      setSettlementLeadId(matched.id);
    }
  }, [settlementUnit, leadOptions]);

  const showMsg = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastType(type);
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleEditAgreement = (ag: any) => {
    const r = parseRules(ag.deduction_rules);
    setLandownerEmail(String(ag.landowner_email || ''));
    setLandownerName(String(ag.landowner_name || ''));
    setLandownerPassword('');
    setSchemeType((ag.scheme_type || 'REV_SHARE_NET') as any);
    setSharePercentage(Number(ag.share_percentage ?? 15));
    setLandInstallmentPct(Number(r.land_installment_pct ?? 0));
    setLandInstallmentMonths(Number(r.land_installment_months ?? 0));
    setPpnPct(Number(r.ppn_pct ?? 0));
    setPphFinalPct(Number(r.pph_final_pct ?? 0));
    setAgentCommissionPct(Number(r.agent_commission_pct ?? 0));
    setMarketingFeePct(Number(r.marketing_fee_pct ?? 0));
    setCashKerasTrigger(String(r.cash_keras_trigger || 'Langsung dibayarkan saat pelunasan'));
    setKprTrigger(String(r.kpr_trigger || 'Cair setelah akad KPR'));
    setCashTempoReleasePct(Number(r.cash_tempo_release_pct ?? 80));
    setLandownerAllotmentNote(
      String(
        r.landowner_allotment_note ||
          'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.'
      )
    );
    showMsg(`Memuat kontrak ${ag.landowner_name} ke form pengaturan.`);
  };

  const handleApplyTheParkPreset = () => {
    setSchemeType('REV_SHARE_NET');
    setSharePercentage(15);
    setLandInstallmentPct(30);
    setLandInstallmentMonths(12);
    setPpnPct(0);
    setPphFinalPct(0);
    setAgentCommissionPct(0);
    setMarketingFeePct(0);
    setCashKerasTrigger('Langsung dibayarkan saat pelunasan');
    setKprTrigger('Cair setelah akad KPR');
    setCashTempoReleasePct(80);
    setLandownerAllotmentNote(
      'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.'
    );
    showMsg('Preset skema KSO (Net 15%, Lahan 30% / 12 bln, Cair Tempo 80%) diterapkan ke form.');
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
          sharePercentage: Number(sharePercentage || 0),
          deductionRules: {
            ppn_pct: Number(ppnPct || 0),
            pph_final_pct: Number(pphFinalPct || 0),
            agent_commission_pct: Number(agentCommissionPct || 0),
            marketing_fee_pct: Number(marketingFeePct || 0),
            land_installment_pct: Number(landInstallmentPct || 0),
            land_installment_months: Number(landInstallmentMonths || 0),
            cash_keras_trigger: cashKerasTrigger.trim() || 'Langsung dibayarkan saat pelunasan',
            kpr_trigger: kprTrigger.trim() || 'Cair setelah akad KPR',
            cash_tempo_release_pct: Number(cashTempoReleasePct || 80),
            landowner_allotment_note:
              landownerAllotmentNote.trim() ||
              'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.',
          },
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showMsg(
          json.accountCreated
            ? 'Akun Pemilik Lahan dibuat & kontrak KSO disimpan.'
            : 'Kontrak KSO & aturan pencairan berhasil disimpan.',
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
    setSettlementNotice(null);
    const activeAg =
      agreements.find((a) => String(a.id) === settlementAgreementId) || agreements[0];
    if (!activeAg) {
      const msg = 'Buat kontrak KSO terlebih dahulu sebelum mencatat termin.';
      setSettlementNotice({ ok: false, text: msg });
      showMsg(msg, 'error');
      return;
    }
    setSaving(true);
    try {
      const selectedLead = leadOptions.find((l) => l.id === settlementLeadId);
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
          ...(settlementLeadId ? { leadId: settlementLeadId } : {}),
          ...(selectedLead?.fullName ? { buyerName: selectedLead.fullName } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        const msg = `Termin ${settlementUnit.trim()} (Rp ${new Intl.NumberFormat('id-ID').format(Number(settlementGross || 0))}) berhasil dicatat.`;
        setSettlementNotice({ ok: true, text: msg });
        showMsg(msg, 'success');
        void loadSettlements();
      } else {
        const msg = json.error || `Gagal mencatat termin KSO (HTTP ${res.status}).`;
        setSettlementNotice({ ok: false, text: msg });
        showMsg(msg, 'error');
      }
    } catch {
      const msg = 'Koneksi gagal saat mencatat termin KSO. Silakan coba lagi.';
      setSettlementNotice({ ok: false, text: msg });
      showMsg(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRevertSettlement = async () => {
    if (!confirmRevertRow?.id) return;
    const rowId = String(confirmRevertRow.id);
    const unitLabel = String(confirmRevertRow.unit_code || '-');
    setRevertingId(rowId);
    try {
      const res = await fetch(`/api/v2/kso/settlements/${encodeURIComponent(rowId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        const statusLabel =
          json.nextUnitStatus === 'AVAILABLE'
            ? 'Tersedia'
            : json.nextUnitStatus === 'BOOKING'
              ? 'Dipesan'
              : 'Terjual';
        const msg = `Mutasi ${unitLabel} dibatalkan. Status unit dikembalikan ke ${statusLabel}.`;
        setSettlementNotice({ ok: true, text: msg });
        showMsg(msg, 'success');
        setConfirmRevertRow(null);
        void loadSettlements();
      } else {
        const msg = json.error || `Gagal membatalkan mutasi (HTTP ${res.status}).`;
        setSettlementNotice({ ok: false, text: msg });
        showMsg(msg, 'error');
      }
    } catch {
      const msg = 'Koneksi gagal saat membatalkan mutasi KSO.';
      setSettlementNotice({ ok: false, text: msg });
      showMsg(msg, 'error');
    } finally {
      setRevertingId(null);
    }
  };

  const handleToggleUnitAllocation = async (unitCode: string, currentOwner: string) => {
    const activeAg =
      agreements.find((a) => String(a.id) === settlementAgreementId) || agreements[0];
    if (!activeAg) {
      showMsg('Buat kontrak KSO terlebih dahulu sebelum mengatur jatah kavling.', 'error');
      return;
    }
    const nextOwner = currentOwner === 'LANDOWNER' ? 'DEVELOPER' : 'LANDOWNER';
    setTogglingUnitCode(unitCode);
    try {
      const res = await fetch('/api/v2/kso/unit-allocations', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          agreementId: activeAg.id,
          projectId,
          unitCode,
          allocationOwner: nextOwner,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setUnitOptions((prev) =>
          prev.map((u) => (u.code === unitCode ? { ...u, allocationOwner: nextOwner } : u)),
        );
        showMsg(
          nextOwner === 'LANDOWNER'
            ? `${unitCode} ditandai sebagai Jatah Pemilik Lahan (Jatah Anda).`
            : `${unitCode} dikembalikan menjadi Jatah Penjualan Developer.`,
          'success',
        );
      } else {
        showMsg(json.error || `Gagal memperbarui jatah kavling (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showMsg('Koneksi gagal saat menyimpan jatah kavling.', 'error');
    } finally {
      setTogglingUnitCode(null);
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setMilestoneNotice(null);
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
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        const msg = 'Milestone legalitas KSO berhasil diperbarui.';
        setMilestoneNotice({ ok: true, text: msg });
        showMsg(msg, 'success');
      } else {
        const msg = json.error || `Gagal memperbarui milestone legal (HTTP ${res.status}).`;
        setMilestoneNotice({ ok: false, text: msg });
        showMsg(msg, 'error');
      }
    } catch {
      const msg = 'Koneksi gagal saat memperbarui milestone legal.';
      setMilestoneNotice({ ok: false, text: msg });
      showMsg(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 text-sm">
      <div className="bg-white border border-warmborder rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2">
          <Landmark className="size-5 text-terracotta shrink-0" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-espresso">
            Pengaturan KSO Pemilik Lahan: {projectName}
          </h2>
        </div>
        <p className="text-sm text-warmmuted leading-relaxed">
          Atur porsi bagi hasil, alokasi pembayaran lahan, syarat pencairan (Cash Keras, KPR, dan ambang Cash Tempo), serta catat termin dan legalitas agar tampil real-time di Portal Pemilik Lahan (Read-Only).
        </p>
        {toast && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900 flex items-center gap-2"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {/* Daftar Kontrak Aktif */}
      {agreements.length > 0 && (
        <div className="bg-white border border-warmborder rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-warmmuted">
            Kontrak KSO Terdaftar ({agreements.length})
          </h3>
          <div className="space-y-2">
            {agreements.map((a) => {
              const r = parseRules(a.deduction_rules);
              const tempoPct = Number(r.cash_tempo_release_pct ?? 80);
              const landPct = Number(r.land_installment_pct ?? 0);
              const landM = Number(r.land_installment_months ?? 0);
              return (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl bg-sandstone/40 border border-warmborder flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-espresso">
                      {a.landowner_name}{' '}
                      <span className="font-normal text-warmmuted">({a.landowner_email})</span>
                    </p>
                    <p className="text-xs text-warmmuted mt-0.5">
                      Bagi Hasil: <strong className="text-terracotta">{a.share_percentage}%</strong> ({(a.scheme_type || '').replace(/_/g, ' ')})
                      {landPct > 0 ? ` · Lahan ${landPct}% (${landM} bln)` : ''} · Cair Tempo {tempoPct}%
                    </p>
                  </div>
                  {canEditKsoAgreement && (
                    <button
                      type="button"
                      onClick={() => handleEditAgreement(a)}
                      className="min-h-10 px-3 rounded-xl border border-warmborder bg-white hover:bg-sandstone text-espresso text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                      <span>Ubah Aturan</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Form 1: Kontrak KSO & Aturan Pencairan Adjustable */}
        <form onSubmit={handleSaveAgreement} className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3 lg:col-span-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
              <Plus className="size-4 text-terracotta" aria-hidden="true" /> 1. Kontrak &amp; Skema KSO
            </h3>
            {canEditKsoAgreement && (
              <button
                type="button"
                onClick={handleApplyTheParkPreset}
                className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer hover:bg-amber-100"
              >
                Isi Preset 15% / 30%
              </button>
            )}
          </div>
          {!canEditKsoAgreement && (
            <p className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
              Hanya Superadmin Platform atau Superadmin IT yang dapat mengubah kontrak dan skema KSO.
            </p>
          )}

          <div className="space-y-1">
            <label htmlFor="kso-email" className="text-xs font-semibold text-warmmuted">Email Pemilik Lahan</label>
            <input
              id="kso-email"
              type="email"
              required
              value={landownerEmail}
              onChange={(e) => setLandownerEmail(e.target.value)}
              placeholder="landowner@proyek.co.id"
              className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="kso-name" className="text-xs font-semibold text-warmmuted">Nama Pemilik Lahan</label>
            <input
              id="kso-name"
              type="text"
              value={landownerName}
              onChange={(e) => setLandownerName(e.target.value)}
              placeholder="Nama pemilik lahan"
              className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="kso-pass" className="text-xs font-semibold text-warmmuted">Password Akun Baru (opsional)</label>
            <input
              id="kso-pass"
              type="password"
              value={landownerPassword}
              onChange={(e) => setLandownerPassword(e.target.value)}
              placeholder="Min. 8 karakter jika akun belum ada"
              autoComplete="new-password"
              className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="kso-scheme" className="text-xs font-semibold text-warmmuted">Skema</label>
              <select
                id="kso-scheme"
                value={schemeType}
                onChange={(e) => setSchemeType(e.target.value as any)}
                className="w-full min-h-10 px-2.5 rounded-xl border border-warmborder text-sm bg-white text-espresso"
              >
                <option value="REV_SHARE_NET">Bagi Hasil Bersih</option>
                <option value="REV_SHARE_GROSS">Bagi Hasil Gross</option>
                <option value="UNIT_SPLIT">Bagi Unit / Kavling</option>
                <option value="PER_UNIT_RELEASE">Bayar per Unit</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="kso-pct" className="text-xs font-semibold text-warmmuted">Bagi Hasil (%)</label>
              <input
                id="kso-pct"
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={sharePercentage}
                onChange={(e) => setSharePercentage(Number(e.target.value))}
                className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-sandstone/40 border border-warmborder space-y-2.5">
            <p className="text-xs font-bold text-espresso">Pembayaran Lahan &amp; Syarat Cair (Adjustable)</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="kso-land-pct" className="text-xs text-warmmuted">Alokasi Lahan (%)</label>
                <input
                  id="kso-land-pct"
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  value={landInstallmentPct}
                  onChange={(e) => setLandInstallmentPct(Number(e.target.value))}
                  className="w-full min-h-10 px-2.5 rounded-lg border border-warmborder text-sm bg-white text-espresso"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="kso-land-months" className="text-xs text-warmmuted">Tenor Lahan (Bln)</label>
                <input
                  id="kso-land-months"
                  type="number"
                  min={0}
                  max={120}
                  value={landInstallmentMonths}
                  onChange={(e) => setLandInstallmentMonths(Number(e.target.value))}
                  className="w-full min-h-10 px-2.5 rounded-lg border border-warmborder text-sm bg-white text-espresso"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="kso-tempo-pct" className="text-xs text-warmmuted">
                Ambang Cair Cash Tempo / Escrow (%)
              </label>
              <input
                id="kso-tempo-pct"
                type="number"
                min={1}
                max={100}
                value={cashTempoReleasePct}
                onChange={(e) => setCashTempoReleasePct(Number(e.target.value))}
                className="w-full min-h-10 px-2.5 rounded-lg border border-warmborder text-sm bg-white text-espresso"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="kso-cash-trigger" className="text-xs text-warmmuted">Syarat Cair Cash Keras</label>
              <input
                id="kso-cash-trigger"
                type="text"
                value={cashKerasTrigger}
                onChange={(e) => setCashKerasTrigger(e.target.value)}
                className="w-full min-h-10 px-2.5 rounded-lg border border-warmborder text-sm bg-white text-espresso"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="kso-kpr-trigger" className="text-xs text-warmmuted">Syarat Cair KPR</label>
              <input
                id="kso-kpr-trigger"
                type="text"
                value={kprTrigger}
                onChange={(e) => setKprTrigger(e.target.value)}
                className="w-full min-h-10 px-2.5 rounded-lg border border-warmborder text-sm bg-white text-espresso"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="kso-allot-note" className="text-xs text-warmmuted">Catatan Jatah Pemilik Lahan</label>
              <input
                id="kso-allot-note"
                type="text"
                value={landownerAllotmentNote}
                onChange={(e) => setLandownerAllotmentNote(e.target.value)}
                className="w-full min-h-10 px-2.5 rounded-lg border border-warmborder text-sm bg-white text-espresso"
              />
            </div>

            <div className="pt-1 border-t border-warmborder/70">
              <p className="text-xs text-warmmuted mb-1.5">
                Potongan Tambahan (%, isi 0 jika % Net sudah bersih di luar pajak/komisi):
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  aria-label="PPN persen"
                  value={ppnPct}
                  onChange={(e) => setPpnPct(Number(e.target.value))}
                  placeholder="PPN %"
                  className="w-full min-h-9 px-2.5 rounded-lg border border-warmborder text-xs bg-white text-espresso"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  aria-label="PPh Final persen"
                  value={pphFinalPct}
                  onChange={(e) => setPphFinalPct(Number(e.target.value))}
                  placeholder="PPh %"
                  className="w-full min-h-9 px-2.5 rounded-lg border border-warmborder text-xs bg-white text-espresso"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  aria-label="Komisi Agen persen"
                  value={agentCommissionPct}
                  onChange={(e) => setAgentCommissionPct(Number(e.target.value))}
                  placeholder="Komisi %"
                  className="w-full min-h-9 px-2.5 rounded-lg border border-warmborder text-xs bg-white text-espresso"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  aria-label="Marketing Fee persen"
                  value={marketingFeePct}
                  onChange={(e) => setMarketingFeePct(Number(e.target.value))}
                  placeholder="Marketing %"
                  className="w-full min-h-9 px-2.5 rounded-lg border border-warmborder text-xs bg-white text-espresso"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || !canEditKsoAgreement}
            className="w-full min-h-11 rounded-xl bg-espresso text-white text-sm font-bold cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {canEditKsoAgreement ? 'Simpan Kontrak KSO' : 'Khusus Superadmin Platform / IT'}
          </button>
        </form>

        {/* Form 2: Catat Termin Bagi Hasil */}
        <form onSubmit={handleRecordSettlement} className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3 self-start">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <Landmark className="size-4 text-terracotta" aria-hidden="true" /> 2. Catat Termin Bagi Hasil
          </h3>
          <select
            required
            aria-label="Pilih kontrak pemilik lahan"
            value={settlementAgreementId}
            onChange={(e) => setSettlementAgreementId(e.target.value)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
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
            aria-label="Pilih kode kavling"
            value={settlementUnit}
            onChange={(e) => setSettlementUnit(e.target.value)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          >
            <option value="">Pilih Kode Kavling</option>
            {unitOptions.map((u) => (
              <option key={u.code} value={u.code}>
                {u.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih pembeli atau lead dari Pipeline"
            value={settlementLeadId}
            onChange={(e) => setSettlementLeadId(e.target.value)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          >
            <option value="">Hubungkan Pembeli / Lead (Opsional)</option>
            {leadOptions.map((l) => (
              <option key={l.id} value={l.id}>
                {l.fullName}{l.unitInterest ? ` · ${l.unitInterest}` : ''}{l.salesName ? ` (${l.salesName})` : ''}
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih tahap pembayaran"
            value={settlementMilestone}
            onChange={(e) => setSettlementMilestone(e.target.value as any)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          >
            <option value="BOOKING">Booking Fee</option>
            <option value="DP">Down Payment (DP)</option>
            <option value="KPR_DISBURSEMENT">Pencairan Akad KPR</option>
            <option value="CASH_TERMIN">Termin Cash Tempo / Cash Keras</option>
          </select>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-xs font-bold text-warmmuted pointer-events-none">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label="Dana masuk bruto"
              value={settlementGross > 0 ? new Intl.NumberFormat('id-ID').format(settlementGross) : ''}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setSettlementGross(digits ? Number(digits) : 0);
              }}
              placeholder="Dana Masuk Bruto (contoh: 50.000.000)"
              className="w-full min-h-10 pl-9 pr-3 rounded-xl border border-warmborder text-sm bg-white text-espresso tabular-nums"
            />
          </div>
          <select
            aria-label="Status pencairan"
            value={settlementStatus}
            onChange={(e) => setSettlementStatus(e.target.value as any)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          >
            <option value="ESCROW">Dana Ditahan (Escrow)</option>
            <option value="PAID">Sudah Dicairkan (Cair)</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-11 rounded-xl bg-terracotta text-white text-sm font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Catat Mutasi Bagi Hasil'}
          </button>
          {settlementNotice && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                settlementNotice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {settlementNotice.ok ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{settlementNotice.text}</span>
            </div>
          )}
        </form>

        {/* Form 3: Milestone Legalitas */}
        <form onSubmit={handleSaveMilestone} className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3 self-start">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-olive" aria-hidden="true" /> 3. Progres Legalitas Lahan
          </h3>
          <select
            aria-label="Kode milestone legalitas"
            value={milestoneCode}
            onChange={(e) => setMilestoneCode(e.target.value as any)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          >
            <option value="KKPR">KKPR / Izin Lokasi</option>
            <option value="PBG">PBG / IMB</option>
            <option value="SPLIT_SHGB">Pecah Sertifikat (SHGB/SHM)</option>
            <option value="AJB">AJB / Balik Nama</option>
            <option value="KSO_AKTA">Akta Perjanjian KSO</option>
          </select>
          <input
            type="text"
            aria-label="Judul milestone legalitas"
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
            placeholder="Judul Milestone"
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          />
          <select
            aria-label="Status milestone legalitas"
            value={milestoneStatus}
            onChange={(e) => setMilestoneStatus(e.target.value as any)}
            className="w-full min-h-10 px-3 rounded-xl border border-warmborder text-sm bg-white text-espresso"
          >
            <option value="PENDING">Belum Dimulai (Pending)</option>
            <option value="IN_PROGRESS">Sedang Diproses</option>
            <option value="VERIFIED">Selesai &amp; Terverifikasi</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-11 rounded-xl bg-olive text-white text-sm font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Perbarui Status Legal'}
          </button>
          {milestoneNotice && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                milestoneNotice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {milestoneNotice.ok ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span>{milestoneNotice.text}</span>
            </div>
          )}
        </form>
      </div>

      {/* 4. Atur Jatah Kavling Pemilik Lahan (Jatah Anda) */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <Landmark className="size-4 text-amber-600" aria-hidden="true" /> 4. Atur Jatah Kavling Pemilik Lahan (Jatah Anda)
          </h3>
          <span className="text-xs text-warmmuted">
            Klik kavling untuk menandai / melepas status <strong>Jatah Anda</strong> di Portal Pemilik Lahan
          </span>
        </div>
        {unitOptions.length === 0 ? (
          <p className="text-xs text-warmmuted py-2">Belum ada unit terdaftar pada proyek ini.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unitOptions.map((u) => {
              const isLandowner = u.allocationOwner === 'LANDOWNER';
              return (
                <button
                  key={u.code}
                  type="button"
                  disabled={togglingUnitCode === u.code}
                  onClick={() => handleToggleUnitAllocation(u.code, u.allocationOwner)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    isLandowner
                      ? 'bg-amber-100 border-amber-400 text-amber-950 ring-1 ring-amber-400/50'
                      : 'bg-sandstone/40 border-warmborder text-espresso hover:bg-sandstone'
                  }`}
                >
                  <span>{u.code}</span>
                  {isLandowner && <span className="ml-1.5 text-[10px] font-black text-terracotta">· Jatah Anda</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Riwayat Mutasi Bagi Hasil & Pembalikan Status Unit */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
            <RotateCcw className="size-4 text-terracotta" aria-hidden="true" /> Riwayat Mutasi Bagi Hasil ({settlements.length})
          </h3>
          <span className="text-xs text-warmmuted">Batalkan mutasi untuk mengembalikan status kavling</span>
        </div>
        {settlements.length === 0 ? (
          <p className="text-xs text-warmmuted py-2">Belum ada mutasi bagi hasil tercatat pada proyek ini.</p>
        ) : (
          <div className="space-y-2">
            {settlements.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl bg-sandstone/40 border border-warmborder flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-espresso">{s.unit_code}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-warmborder text-espresso">
                      {(s.payment_milestone || '').replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        s.disbursement_status === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {s.disbursement_status === 'PAID' ? 'Sudah Cair' : 'Escrow (Ditahan)'}
                    </span>
                  </div>
                  <p className="text-xs text-warmmuted tabular-nums">
                    Masuk: <strong className="text-espresso">Rp {new Intl.NumberFormat('id-ID').format(Number(s.gross_inflow || 0))}</strong>
                    {' · '}
                    Hak Lahan: <strong className="text-terracotta">Rp {new Intl.NumberFormat('id-ID').format(Number(s.landowner_net_entitlement || 0))}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmRevertRow(s)}
                  disabled={revertingId === s.id}
                  className="px-3 min-h-9 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Balikkan Status</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {confirmRevertRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi pembalikan status mutasi KSO"
          className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-warmborder rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-rose-100 text-rose-700 grid place-items-center shrink-0">
                <AlertCircle className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-extrabold text-espresso">
                  Konfirmasi Batalkan Mutasi &amp; Balikkan Status
                </h4>
                <p className="text-xs text-warmmuted leading-relaxed">
                  Anda yakin ingin membatalkan mutasi{' '}
                  <strong className="text-espresso">{confirmRevertRow.unit_code}</strong> ({(confirmRevertRow.payment_milestone || '').replace(/_/g, ' ')}) senilai{' '}
                  <strong className="text-espresso tabular-nums">
                    Rp {new Intl.NumberFormat('id-ID').format(Number(confirmRevertRow.gross_inflow || 0))}
                  </strong>
                  ? Jika tidak ada mutasi lain pada kavling ini, status unit akan dikembalikan ke{' '}
                  <strong className="text-emerald-700">Tersedia</strong>.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmRevertRow(null)}
                disabled={Boolean(revertingId)}
                className="px-4 min-h-10 rounded-xl border border-warmborder bg-white text-espresso text-xs font-bold cursor-pointer hover:bg-sandstone disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmRevertSettlement}
                disabled={Boolean(revertingId)}
                className="px-4 min-h-10 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer hover:bg-rose-700 disabled:opacity-50"
              >
                {revertingId ? 'Memproses...' : 'Ya, Balikkan Status'}
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 sm:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 p-3.5 rounded-2xl border shadow-xl text-xs font-bold flex items-center gap-2 ${
            toastType === 'success'
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : 'bg-rose-600 border-rose-500 text-white'
          }`}
        >
          {toastType === 'success' ? (
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
