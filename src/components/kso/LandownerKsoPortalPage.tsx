import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Printer,
  ShieldCheck,
  FileText,
  Map as MapIcon,
  Landmark,
  CheckCircle2,
  Clock,
  TrendingUp,
  Lock,
  Search,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface KsoAgreementSummary {
  id: string;
  project_id: string;
  project_name: string;
  location_label?: string;
  developer_name?: string;
  scheme_type: 'REV_SHARE_GROSS' | 'REV_SHARE_NET' | 'UNIT_SPLIT' | 'PER_UNIT_RELEASE';
  share_percentage: number;
  agreed_land_price_per_sqm?: number;
  effective_date?: string;
  status: string;
}

interface KsoSiteplanUnit {
  id: string;
  unitCode: string;
  cluster: string;
  unitType: string;
  ltSqm: number;
  lbSqm: number;
  priceCash: number;
  status: string;
  allocationOwner: string;
  estimatedLandownerShare: number;
  paymentScheme: string;
  kprStatus: string;
  kprBank: string;
  updatedAt?: string;
}

interface KsoSettlementRow {
  id: string;
  unit_code: string;
  payment_milestone: string;
  gross_inflow: number;
  deductions_total: number;
  landowner_net_entitlement: number;
  disbursement_status: 'ESCROW' | 'PAID';
  transfer_receipt_url?: string;
  notes?: string;
  paid_at?: string;
  created_at: string;
}

interface KsoLegalMilestoneRow {
  id: string;
  milestone_code: string;
  title: string;
  target_date?: string;
  completed_date?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'VERIFIED';
  document_url?: string;
  document_name?: string;
}

const formatIdr = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(Number(val || 0))));

const SCHEME_LABELS: Record<string, string> = {
  REV_SHARE_GROSS: 'Bagi Hasil Gross',
  REV_SHARE_NET: 'Bagi Hasil Net',
  UNIT_SPLIT: 'Bagi Unit / Kavling',
  PER_UNIT_RELEASE: 'Bayar Bertahap per Unit',
};

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return session?.token ? { Authorization: `Bearer ${session.token}` } : {};
}

export const LandownerKsoPortalPage: React.FC<{
  userName?: string;
  userEmail?: string;
}> = ({ userName = 'Pemilik Lahan KSO' }) => {
  const [agreements, setAgreements] = useState<KsoAgreementSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [kpis, setKpis] = useState<any>(null);
  const [activeAgreement, setActiveAgreement] = useState<KsoAgreementSummary | null>(null);
  const [siteplanUnits, setSiteplanUnits] = useState<KsoSiteplanUnit[]>([]);
  const [settlements, setSettlements] = useState<KsoSettlementRow[]>([]);
  const [milestones, setMilestones] = useState<KsoLegalMilestoneRow[]>([]);

  const [statusFilter, setStatusFilter] = useState<string>('semua');
  const [selectedUnit, setSelectedUnit] = useState<KsoSiteplanUnit | null>(null);
  const [activeTab, setActiveTab] = useState<'keuangan' | 'kpr' | 'legal' | 'lapangan'>('keuangan');
  const [unitSearch, setUnitSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/v2/kso/projects', { credentials: 'include', headers: getAuthHeaders() })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.ok && Array.isArray(json.agreements)) {
          setAgreements(json.agreements);
          if (json.agreements[0]) {
            setSelectedProjectId(String(json.agreements[0].project_id));
          }
        } else {
          setError(json?.error || 'Belum ada kontrak KSO aktif untuk akun Anda.');
        }
      })
      .catch(() => {
        if (active) setError('Gagal memuat data portal KSO.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;
    let active = true;
    const headers = getAuthHeaders();
    const pid = encodeURIComponent(selectedProjectId);
    Promise.all([
      fetch(`/api/v2/kso/projects/${pid}/summary`, { credentials: 'include', headers }).then((r) => r.json()),
      fetch(`/api/v2/kso/projects/${pid}/siteplan`, { credentials: 'include', headers }).then((r) => r.json()),
      fetch(`/api/v2/kso/projects/${pid}/settlements`, { credentials: 'include', headers }).then((r) => r.json()),
      fetch(`/api/v2/kso/projects/${pid}/legal-milestones`, { credentials: 'include', headers }).then((r) => r.json()),
    ])
      .then(([sumRes, siteRes, setRes, legRes]) => {
        if (!active) return;
        if (sumRes?.ok) {
          setKpis(sumRes.kpis || null);
          setActiveAgreement(sumRes.agreement || agreements.find((a) => a.project_id === selectedProjectId) || null);
        }
        if (siteRes?.ok && Array.isArray(siteRes.units)) {
          setSiteplanUnits(siteRes.units);
          setSelectedUnit(siteRes.units[0] || null);
        } else {
          setSiteplanUnits([]);
          setSelectedUnit(null);
        }
        if (setRes?.ok && Array.isArray(setRes.settlements)) {
          setSettlements(setRes.settlements);
        } else {
          setSettlements([]);
        }
        if (legRes?.ok && Array.isArray(legRes.milestones)) {
          setMilestones(legRes.milestones);
        } else {
          setMilestones([]);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [selectedProjectId, agreements]);

  const filteredSiteplan = useMemo(() => {
    return siteplanUnits.filter((u) => {
      const s = u.status.toLowerCase();
      if (statusFilter === 'tersedia') return s === 'tersedia' || s === 'available';
      if (statusFilter === 'booking') return s === 'booking' || s === 'booked' || s === 'hold';
      if (statusFilter === 'terjual') return s === 'terjual' || s === 'sold' || s === 'contract';
      if (statusFilter === 'jatah') return u.allocationOwner === 'LANDOWNER';
      return true;
    });
  }, [siteplanUnits, statusFilter]);

  const filteredSettlements = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return settlements;
    return settlements.filter(
      (s) =>
        s.unit_code.toLowerCase().includes(q) ||
        s.payment_milestone.toLowerCase().includes(q)
    );
  }, [settlements, unitSearch]);

  if (loading) {
    return (
      <div className="bg-white border border-warmborder rounded-2xl p-8 text-center text-xs text-warmmuted">
        Memuat Portal Transparansi Pemilik Lahan KSO...
      </div>
    );
  }

  if (agreements.length === 0) {
    return (
      <div className="bg-white border border-warmborder rounded-2xl p-8 text-center space-y-2">
        <Landmark className="size-8 text-terracotta mx-auto" />
        <h2 className="text-base font-extrabold text-espresso">
          Portal Pemilik Lahan KSO ({userName})
        </h2>
        <p className="text-xs text-warmmuted max-w-md mx-auto">
          {error || 'Belum ada perjanjian KSO aktif yang ditautkan ke email akun Anda. Hubungi Admin atau Sales Manager developer untuk menautkan proyek KSO.'}
        </p>
      </div>
    );
  }

  const currentProjMeta = agreements.find((a) => a.project_id === selectedProjectId) || agreements[0];
  const schemeBadge = activeAgreement
    ? `${SCHEME_LABELS[activeAgreement.scheme_type] || activeAgreement.scheme_type} ${activeAgreement.share_percentage}%`
    : 'Skema KSO Aktif';

  return (
    <div className="space-y-5 mb-20 md:mb-0">
      {/* Header & Konteks Proyek */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1">
              <Lock className="size-3" /> Read-Only Portal KSO
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-terracotta border border-amber-200 text-[11px] font-bold">
              {schemeBadge}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-espresso">
            {currentProjMeta.project_name}
          </h2>
          <p className="text-xs text-warmmuted">
            Developer: <strong className="text-espresso">{currentProjMeta.developer_name || '-'}</strong> · {currentProjMeta.location_label || '-'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          {agreements.length > 1 && (
            <select
              aria-label="Pilih Proyek KSO"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs font-bold text-espresso cursor-pointer"
            >
              {agreements.map((a) => (
                <option key={a.id} value={a.project_id}>
                  {a.project_name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="size-3.5" />
            <span>Unduh Laporan PDF Bulanan</span>
          </button>
        </div>
      </div>

      {/* Baris 1: 4 Kartu KPI Utama (F126) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] text-warmmuted font-medium">Serapan Unit</p>
          <p className="text-xl font-extrabold text-espresso mt-1">
            {kpis?.soldOrBookedUnits ?? 0} / {kpis?.totalUnits ?? 0}
          </p>
          <p className="text-[11px] text-olive font-semibold mt-0.5">
            {kpis?.absorptionPct ?? 0}% Terserap
          </p>
        </div>
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] text-warmmuted font-medium">Total Nilai Penjualan (GMV)</p>
          <p className="text-lg sm:text-xl font-extrabold text-espresso mt-1 truncate">
            {formatIdr(kpis?.gmvTotal ?? 0)}
          </p>
          <p className="text-[11px] text-warmmuted mt-0.5">Akumulasi unit terjual/booking</p>
        </div>
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] text-warmmuted font-medium">Total Hak Bagi Hasil KSO</p>
          <p className="text-lg sm:text-xl font-extrabold text-terracotta mt-1 truncate">
            {formatIdr(kpis?.totalEntitlement ?? 0)}
          </p>
          <p className="text-[11px] text-warmmuted mt-0.5">Hak bersih pemilik lahan</p>
        </div>
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] text-warmmuted font-medium">Status Pencairan</p>
          <p className="text-sm sm:text-base font-extrabold text-olive mt-1 truncate">
            Cair: {formatIdr(kpis?.totalPaid ?? 0)}
          </p>
          <p className="text-[11px] text-amber-700 font-semibold mt-0.5 truncate">
            Escrow: {formatIdr(kpis?.totalEscrow ?? 0)}
          </p>
        </div>
      </div>

      {/* Baris 2: Peta Siteplan Kavling Interaktif (65% kiri + 35% kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
              <MapIcon className="size-4 text-terracotta" />
              <span>Peta Kavling Real-Time ({filteredSiteplan.length} Unit)</span>
            </h3>
            <div className="flex flex-wrap gap-1.5 print:hidden">
              {[
                { id: 'semua', label: 'Semua' },
                { id: 'tersedia', label: 'Tersedia' },
                { id: 'booking', label: 'Booking / KPR' },
                { id: 'terjual', label: 'Akad / Sold' },
                { id: 'jatah', label: 'Jatah Pemilik Lahan' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                    statusFilter === f.id
                      ? 'bg-espresso text-white border-espresso'
                      : 'bg-sandstone/50 text-espresso border-warmborder hover:bg-sandstone'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredSiteplan.length === 0 ? (
            <div className="py-8 text-center text-xs text-warmmuted">
              Belum ada unit kavling yang tercatat pada filter ini.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {filteredSiteplan.map((u) => {
                const s = u.status.toLowerCase();
                const isSelected = selectedUnit?.id === u.id;
                const isLandownerAllot = u.allocationOwner === 'LANDOWNER';
                const colorCls = isLandownerAllot
                  ? 'bg-amber-100 border-amber-400 text-amber-900'
                  : s === 'terjual' || s === 'sold' || s === 'contract'
                  ? 'bg-stone-200 border-stone-400 text-stone-700'
                  : s === 'booking' || s === 'booked' || s === 'hold'
                  ? 'bg-sky-50 border-sky-300 text-sky-900'
                  : 'bg-lime-50 border-lime-300 text-olive';
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUnit(u)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${colorCls} ${
                      isSelected ? 'ring-2 ring-espresso shadow-xs' : 'hover:opacity-90'
                    }`}
                  >
                    <div className="font-extrabold text-xs truncate">{u.unitCode}</div>
                    <div className="text-[10px] opacity-80 truncate">{u.unitType}</div>
                    <div className="text-[9px] font-bold uppercase mt-1 truncate">
                      {isLandownerAllot ? 'Jatah Lahan' : u.status}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Panel Kanan: Detail Kavling Terpilih (PII Disamarkan) */}
        <div className="lg:col-span-4 bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
            <Building2 className="size-4 text-terracotta" />
            <span>Detail Kavling Terpilih</span>
          </h3>
          {selectedUnit ? (
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-sandstone/40 border border-warmborder flex items-center justify-between">
                <div>
                  <p className="font-extrabold text-sm text-espresso">{selectedUnit.unitCode}</p>
                  <p className="text-[11px] text-warmmuted">{selectedUnit.cluster} · {selectedUnit.unitType}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-white border border-warmborder font-bold text-[11px] uppercase">
                  {selectedUnit.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-sandstone/30 border border-warmborder">
                  <p className="text-[10px] text-warmmuted">Luas Tanah / Bangunan</p>
                  <p className="font-bold text-espresso">LT {selectedUnit.ltSqm} / LB {selectedUnit.lbSqm} m²</p>
                </div>
                <div className="p-2.5 rounded-lg bg-sandstone/30 border border-warmborder">
                  <p className="text-[10px] text-warmmuted">Alokasi Kavling</p>
                  <p className="font-bold text-espresso">{selectedUnit.allocationOwner}</p>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-sandstone/30 border border-warmborder flex justify-between">
                <span className="text-warmmuted">Harga Jual Resmi</span>
                <strong className="text-espresso">{formatIdr(selectedUnit.priceCash)}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex justify-between">
                <span className="text-terracotta font-semibold">Estimasi Hak KSO</span>
                <strong className="text-terracotta">{formatIdr(selectedUnit.estimatedLandownerShare)}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-sandstone/30 border border-warmborder space-y-1">
                <div className="flex justify-between">
                  <span className="text-warmmuted">Skema / Tahap KPR</span>
                  <strong className="text-espresso">{selectedUnit.paymentScheme} · {selectedUnit.kprStatus}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-warmmuted">Bank Mitra</span>
                  <strong className="text-espresso">{selectedUnit.kprBank}</strong>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-warmmuted">Klik salah satu kavling di peta untuk melihat detail.</p>
          )}
        </div>
      </div>

      {/* Baris 3: 4 Tab Navigasi Detail */}
      <div className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-xs">
        <div className="p-3 sm:p-4 border-b border-warmborder bg-sandstone/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'keuangan', label: 'Keuangan & Pencairan KSO', icon: Landmark },
              { id: 'kpr', label: 'Progres KPR & Akad', icon: TrendingUp },
              { id: 'legal', label: 'Legalitas & Dokumen', icon: ShieldCheck },
              { id: 'lapangan', label: 'Progres Penjualan Unit', icon: FileText },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-espresso text-white'
                      : 'bg-white border border-warmborder text-warmmuted hover:text-espresso'
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-56 print:hidden">
            <Search className="size-3.5 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              placeholder="Cari nomor kavling..."
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-warmborder text-xs bg-white"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {activeTab === 'keuangan' && (
            filteredSettlements.length === 0 ? (
              <p className="text-xs text-warmmuted text-center py-6">
                Belum ada mutasi bagi hasil atau termin pencairan yang dicatat pada proyek ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-warmborder text-[11px] uppercase text-warmmuted">
                      <th className="py-2.5 px-3">Unit</th>
                      <th className="py-2.5 px-3">Termin</th>
                      <th className="py-2.5 px-3 text-right">Dana Masuk</th>
                      <th className="py-2.5 px-3 text-right">Pengurang</th>
                      <th className="py-2.5 px-3 text-right">Hak Bersih KSO</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder/60">
                    {filteredSettlements.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 px-3 font-bold text-espresso">{s.unit_code}</td>
                        <td className="py-2.5 px-3">{s.payment_milestone}</td>
                        <td className="py-2.5 px-3 text-right">{formatIdr(s.gross_inflow)}</td>
                        <td className="py-2.5 px-3 text-right text-warmmuted">{formatIdr(s.deductions_total)}</td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-terracotta">
                          {formatIdr(s.landowner_net_entitlement)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              s.disbursement_status === 'PAID'
                                ? 'bg-lime-100 text-olive'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {s.disbursement_status === 'PAID' ? 'SUDAH CAIR' : 'ESCROW'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activeTab === 'kpr' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-warmborder text-[11px] uppercase text-warmmuted">
                    <th className="py-2.5 px-3">Kavling</th>
                    <th className="py-2.5 px-3">Tipe</th>
                    <th className="py-2.5 px-3">Skema</th>
                    <th className="py-2.5 px-3">Bank Mitra</th>
                    <th className="py-2.5 px-3">Tahap Penjualan / KPR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warmborder/60">
                  {siteplanUnits
                    .filter((u) => !unitSearch.trim() || u.unitCode.toLowerCase().includes(unitSearch.trim().toLowerCase()))
                    .map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-3 font-bold text-espresso">{u.unitCode}</td>
                        <td className="py-2.5 px-3">{u.unitType}</td>
                        <td className="py-2.5 px-3">{u.paymentScheme}</td>
                        <td className="py-2.5 px-3">{u.kprBank}</td>
                        <td className="py-2.5 px-3 font-semibold">{u.kprStatus}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'legal' && (
            milestones.length === 0 ? (
              <p className="text-xs text-warmmuted text-center py-6">
                Belum ada milestone legalitas lahan (KKPR, PBG, Pecah SHGB, Akta KSO) yang diinput developer.
              </p>
            ) : (
              <div className="space-y-2.5">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl border border-warmborder bg-sandstone/20 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5">
                      {m.status === 'VERIFIED' ? (
                        <CheckCircle2 className="size-4 text-olive shrink-0" />
                      ) : (
                        <Clock className="size-4 text-terracotta shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-espresso">
                          {m.milestone_code} · {m.title}
                        </p>
                        <p className="text-[11px] text-warmmuted">
                          Target: {m.target_date || '-'} · Selesai: {m.completed_date || '-'}
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white border border-warmborder text-[10px] font-bold">
                      {m.status}
                    </span>
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'lapangan' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-lime-50/80 border border-lime-200">
                  <p className="text-olive font-medium">Unit Tersedia</p>
                  <p className="text-xl font-extrabold text-olive mt-1">{kpis?.availableUnits ?? 0}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                  <p className="text-amber-800 font-medium">Unit Hold</p>
                  <p className="text-xl font-extrabold text-amber-800 mt-1">{kpis?.holdUnits ?? 0}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200">
                  <p className="text-sky-800 font-medium">Booking / Proses KPR</p>
                  <p className="text-xl font-extrabold text-sky-800 mt-1">{kpis?.bookingUnits ?? 0}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-stone-100 border border-warmborder">
                  <p className="text-espresso font-medium">Akad / Terjual</p>
                  <p className="text-xl font-extrabold text-espresso mt-1">{kpis?.soldUnits ?? 0}</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-warmborder text-[11px] uppercase text-warmmuted">
                      <th className="py-2.5 px-3">Kavling</th>
                      <th className="py-2.5 px-3">Cluster &amp; Tipe</th>
                      <th className="py-2.5 px-3 text-right">Harga Jual</th>
                      <th className="py-2.5 px-3">Status Penjualan</th>
                      <th className="py-2.5 px-3 text-right">Estimasi Hak KSO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder/60">
                    {siteplanUnits
                      .filter((u) => !unitSearch.trim() || u.unitCode.toLowerCase().includes(unitSearch.trim().toLowerCase()))
                      .map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 px-3 font-bold text-espresso">{u.unitCode}</td>
                          <td className="py-2.5 px-3">{u.cluster} · {u.unitType}</td>
                          <td className="py-2.5 px-3 text-right">{formatIdr(u.priceCash)}</td>
                          <td className="py-2.5 px-3 font-semibold uppercase">{u.status}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-terracotta">{formatIdr(u.estimatedLandownerShare)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
