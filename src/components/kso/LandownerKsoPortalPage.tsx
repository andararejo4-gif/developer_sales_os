import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Printer,
  ShieldCheck,
  FileText,
  Map as MapIcon,
  Landmark,
  CheckCircle2,
  CheckCheck,
  Clock,
  Lock,
  Search,
  Info,
  X,
  Bookmark,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { CustomDropdown } from '../ui/CustomDropdown';

export interface KsoAgreementSummary {
  id: string;
  project_id: string;
  project_name: string;
  location_label?: string;
  developer_name?: string;
  scheme_type: 'REV_SHARE_GROSS' | 'REV_SHARE_NET' | 'UNIT_SPLIT' | 'PER_UNIT_RELEASE';
  share_percentage: number;
  agreed_land_price_per_sqm?: number;
  deduction_rules?: Record<string, number> | string;
  effective_date?: string;
  status: string;
}

export interface KsoSiteplanUnit {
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
  shareFormulaLabel?: string;
  deductionTotalPct?: number;
  paymentScheme: string;
  kprStatus: string;
  kprBank: string;
  buyerName?: string;
  buyerStage?: string;
  salesName?: string;
  activeLeadsCount?: number;
  activeLeadsPreview?: Array<{
    name: string;
    stage: string;
    paymentScheme?: string;
    salesName?: string;
  }>;
  updatedAt?: string;
}

export interface KsoSettlementRow {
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

export interface KsoDisbursementRow {
  unitCode: string;
  cluster: string;
  soldDate: string | null;
  salePrice: number;
  landownerShare: number;
  status: 'CAIR' | 'DITAHAN' | 'MENUNGGU';
  paidAt: string | null;
}

export interface KsoLegalMilestoneRow {
  id: string;
  milestone_code: string;
  title: string;
  target_date?: string;
  completed_date?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'VERIFIED';
  document_url?: string;
  document_name?: string;
}

export interface KsoKpiSummary {
  totalUnits: number;
  soldOrBookedUnits: number;
  availableUnits: number;
  holdUnits: number;
  bookingUnits: number;
  soldUnits: number;
  absorptionPct: number;
  gmvTotal: number;
  soldGmvTotal?: number;
  bookedGmvTotal?: number;
  totalEntitlement: number;
  confirmedEntitlement?: number;
  estimatedEntitlement?: number;
  totalPaid: number;
  totalEscrow: number;
  totalPending?: number;
  deductionTotalPct?: number;
  formulaLabel?: string;
  payoutRules?: {
    cashKerasTrigger: string;
    kprTrigger: string;
    cashTempoReleasePct: number;
    landInstallmentPct?: number;
    landInstallmentMonths?: number;
    landownerAllotmentNote?: string;
  };
}

type CanonicalUnitStatus = 'tersedia' | 'dipesan' | 'terjual';

const formatIdr = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(Number(val || 0))));

const formatDateId = (raw?: string | null) => {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
};

const MILESTONE_LABELS: Record<string, string> = {
  BOOKING: 'Tanda Jadi',
  DP: 'Uang Muka (DP)',
  KPR_DISBURSEMENT: 'Pencairan Akad KPR',
  CASH_TERMIN: 'Pembayaran Termin',
};

const LEGAL_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Belum Dimulai',
  IN_PROGRESS: 'Sedang Diproses',
  VERIFIED: 'Selesai & Terverifikasi',
};

export function normalizeUnitStatus(raw: string): CanonicalUnitStatus {
  const s = String(raw || '').trim().toLowerCase();
  if (['terjual', 'sold', 'contract', 'akad'].includes(s)) return 'terjual';
  if (['booking', 'booked', 'hold', 'dipesan', 'kpr'].includes(s)) return 'dipesan';
  return 'tersedia';
}

function isPriceRangeLabel(raw?: string): boolean {
  const txt = String(raw || '').trim();
  if (!txt) return true;
  return /rp\s*\d|juta|miliar|</i.test(txt);
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return session?.token ? { Authorization: `Bearer ${session.token}` } : {};
}

const CARD_INFO: Record<string, { title: string; text: string }> = {
  units: {
    title: 'Unit Terjual',
    text: 'Jumlah unit rumah yang sudah terjual resmi (akad) dibandingkan total seluruh kavling proyek.',
  },
  sales: {
    title: 'Total Penjualan',
    text: 'Total nilai harga jual dari seluruh unit yang sudah terjual dan unit yang sedang dipesan.',
  },
  share: {
    title: 'Bagian Anda',
    text: 'Hak bagi hasil bersih pemilik lahan di luar PPN, PPh, komisi, dan biaya lain sesuai kontrak KSO. Dibedakan antara nilai pasti (unit terjual) dan perkiraan (unit dipesan).',
  },
  payout: {
    title: 'Pencairan',
    text: 'Cash Keras cair langsung saat lunas. KPR cair setelah akad. Cash Tempo ditahan (escrow) saat DP/PPJB dan cair saat uang masuk konsumen mencapai ambang batas kontrak (default 80%).',
  },
};

function useCountUp(target: number, triggerKey: number, durationMs = 1350): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    const safeTarget = Number.isFinite(target) ? target : 0;
    if (
      typeof window === 'undefined' ||
      triggerKey === 0 ||
      safeTarget === 0 ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    setDisplay(0);
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, triggerKey, durationMs]);

  return display;
}

export const LandownerKsoPortalPage: React.FC<{
  userName?: string;
  userEmail?: string;
}> = ({ userName = 'Pemilik Lahan KSO' }) => {
  const [agreements, setAgreements] = useState<KsoAgreementSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [loadingProject, setLoadingProject] = useState(false);
  const [error, setError] = useState('');

  const [kpis, setKpis] = useState<KsoKpiSummary | null>(null);
  const [, setActiveAgreement] = useState<KsoAgreementSummary | null>(null);
  const [siteplanUnits, setSiteplanUnits] = useState<KsoSiteplanUnit[]>([]);
  const [settlements, setSettlements] = useState<KsoSettlementRow[]>([]);
  const [disbursementRows, setDisbursementRows] = useState<KsoDisbursementRow[]>([]);
  const [milestones, setMilestones] = useState<KsoLegalMilestoneRow[]>([]);

  const [statusFilter, setStatusFilter] = useState<'semua' | 'tersedia' | 'dipesan' | 'terjual' | 'jatah'>('semua');
  const [selectedUnit, setSelectedUnit] = useState<KsoSiteplanUnit | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [openInfoKey, setOpenInfoKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pencairan' | 'legal' | 'semua_unit'>('pencairan');
  const [unitSearch, setUnitSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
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
        if (active) setError('Gagal memuat data portal pemilik lahan. Periksa koneksi lalu muat ulang halaman.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const [refreshTick, setRefreshTick] = useState(0);
  const [entranceTick, setEntranceTick] = useState(0);
  const siteplanGridRef = useRef<HTMLDivElement | null>(null);
  const animatedProjectsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const triggerRefresh = () => {
      if (document.visibilityState === 'visible') {
        setRefreshTick((t) => t + 1);
      }
    };
    window.addEventListener('focus', triggerRefresh);
    document.addEventListener('visibilitychange', triggerRefresh);
    return () => {
      window.removeEventListener('focus', triggerRefresh);
      document.removeEventListener('visibilitychange', triggerRefresh);
    };
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;
    let active = true;
    setLoadingProject(true);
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
          setActiveAgreement(
            sumRes.agreement || agreements.find((a) => a.project_id === selectedProjectId) || null
          );
          setDisbursementRows(Array.isArray(sumRes.disbursementRows) ? sumRes.disbursementRows : []);
        } else {
          setDisbursementRows([]);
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
      .catch(() => {
        if (active) setError('Sebagian data proyek gagal dimuat. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (active) {
          setLoadingProject(false);
          if (!animatedProjectsRef.current.has(selectedProjectId)) {
            animatedProjectsRef.current.add(selectedProjectId);
            setEntranceTick((t) => t + 1);
          }
        }
      });

    return () => {
      active = false;
    };
  }, [selectedProjectId, agreements, refreshTick]);

  // Tutup bottom sheet & tooltip saat tombol Escape ditekan (R-32)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileSheetOpen) setMobileSheetOpen(false);
        if (openInfoKey) setOpenInfoKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSheetOpen, openInfoKey]);

  // Animasi card-dealing: kartu melayang dulu di tengah layar pengguna, lalu menyebar ke slot masing-masing
  useLayoutEffect(() => {
    if (
      entranceTick === 0 ||
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const container = siteplanGridRef.current;
    if (!container) return;

    const cards = Array.from(container.querySelectorAll<HTMLElement>('[data-deal-card="true"]'));
    if (cards.length === 0) return;

    const originX = window.innerWidth / 2;
    const originY = window.innerHeight / 2;

    const animations: Animation[] = [];
    cards.forEach((el, idx) => {
      if (typeof el.animate !== 'function') return;
      const rect = el.getBoundingClientRect();
      const stackOffsetX = ((idx % 5) - 2) * 8;
      const stackOffsetY = ((idx % 4) - 1.5) * 6;
      const dx = Math.round(originX + stackOffsetX - (rect.left + rect.width / 2));
      const dy = Math.round(originY + stackOffsetY - (rect.top + rect.height / 2));
      const tilt = (idx % 2 === 0 ? -1 : 1) * (3 + (idx % 3) * 1.6);
      const stackZ = String(50 - Math.min(idx, 35));

      const anim = el.animate(
        [
          {
            opacity: 0.92,
            transform: `translate3d(${dx}px, ${dy + 14}px, 0) scale(1.1) rotate(${tilt}deg)`,
            boxShadow: '0 22px 42px rgba(14, 41, 26, 0.22)',
            zIndex: stackZ,
          },
          {
            opacity: 1,
            transform: `translate3d(${dx}px, ${dy - 8}px, 0) scale(1.14) rotate(${(tilt * 1.1).toFixed(2)}deg)`,
            boxShadow: '0 26px 48px rgba(14, 41, 26, 0.24)',
            zIndex: stackZ,
            offset: 0.3,
          },
          {
            opacity: 1,
            transform: `translate3d(${Math.round(dx * 0.12)}px, ${Math.round(dy * 0.12)}px, 0) scale(1.03) rotate(${(tilt * 0.2).toFixed(2)}deg)`,
            boxShadow: '0 10px 20px rgba(14, 41, 26, 0.12)',
            zIndex: stackZ,
            offset: 0.76,
          },
          {
            opacity: 1,
            transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)',
            boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
            zIndex: 'auto',
          },
        ],
        {
          duration: 1350,
          delay: Math.min(idx, 20) * 52,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        }
      );
      animations.push(anim);
    });

    return () => {
      animations.forEach((a) => a.cancel());
    };
  }, [entranceTick, selectedProjectId]);

  const filterCounts = useMemo(() => {
    let tersedia = 0;
    let dipesan = 0;
    let terjual = 0;
    let jatah = 0;
    for (const u of siteplanUnits) {
      const st = normalizeUnitStatus(u.status);
      if (st === 'tersedia') tersedia += 1;
      else if (st === 'dipesan') dipesan += 1;
      else terjual += 1;
      if (String(u.allocationOwner || '').toUpperCase() === 'LANDOWNER') jatah += 1;
    }
    return { semua: siteplanUnits.length, tersedia, dipesan, terjual, jatah };
  }, [siteplanUnits]);

  const filteredSiteplan = useMemo(() => {
    return siteplanUnits.filter((u) => {
      const st = normalizeUnitStatus(u.status);
      if (statusFilter === 'tersedia') return st === 'tersedia';
      if (statusFilter === 'dipesan') return st === 'dipesan';
      if (statusFilter === 'terjual') return st === 'terjual';
      if (statusFilter === 'jatah') return String(u.allocationOwner || '').toUpperCase() === 'LANDOWNER';
      return true;
    });
  }, [siteplanUnits, statusFilter]);

  const clusteredSiteplan = useMemo(() => {
    const groups = new Map<
      string,
      { cluster: string; units: KsoSiteplanUnit[]; totalInCluster: number; soldInCluster: number; bookedInCluster: number }
    >();
    const allStats = new Map<string, { total: number; sold: number; booked: number }>();

    for (const u of siteplanUnits) {
      const key = String(u.cluster || 'Utama').trim() || 'Utama';
      const cur = allStats.get(key) || { total: 0, sold: 0, booked: 0 };
      cur.total += 1;
      const st = normalizeUnitStatus(u.status);
      if (st === 'terjual') cur.sold += 1;
      if (st === 'dipesan') cur.booked += 1;
      allStats.set(key, cur);
    }

    for (const u of filteredSiteplan) {
      const key = String(u.cluster || 'Utama').trim() || 'Utama';
      const existing = groups.get(key);
      if (existing) {
        existing.units.push(u);
      } else {
        const st = allStats.get(key) || { total: 0, sold: 0, booked: 0 };
        groups.set(key, {
          cluster: key,
          units: [u],
          totalInCluster: st.total,
          soldInCluster: st.sold,
          bookedInCluster: st.booked,
        });
      }
    }

    return Array.from(groups.values());
  }, [siteplanUnits, filteredSiteplan]);

  const allClusterProgress = useMemo(() => {
    const map = new Map<string, { cluster: string; total: number; tersedia: number; dipesan: number; terjual: number }>();
    for (const u of siteplanUnits) {
      const key = String(u.cluster || 'Utama').trim() || 'Utama';
      const cur = map.get(key) || { cluster: key, total: 0, tersedia: 0, dipesan: 0, terjual: 0 };
      cur.total += 1;
      const st = normalizeUnitStatus(u.status);
      cur[st] += 1;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [siteplanUnits]);

  const filteredDisbursements = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return disbursementRows;
    return disbursementRows.filter(
      (r) => r.unitCode.toLowerCase().includes(q) || r.cluster.toLowerCase().includes(q)
    );
  }, [disbursementRows, unitSearch]);

  const filteredSettlements = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return settlements;
    return settlements.filter(
      (s) =>
        s.unit_code.toLowerCase().includes(q) ||
        s.payment_milestone.toLowerCase().includes(q)
    );
  }, [settlements, unitSearch]);

  const filteredUnitList = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return siteplanUnits;
    return siteplanUnits.filter(
      (u) => u.unitCode.toLowerCase().includes(q) || u.cluster.toLowerCase().includes(q)
    );
  }, [siteplanUnits, unitSearch]);

  const totalUnits = kpis?.totalUnits ?? siteplanUnits.length;
  const soldUnits = kpis?.soldUnits ?? filterCounts.terjual;
  const bookedUnits = kpis?.bookingUnits ?? filterCounts.dipesan;
  const availableUnits = kpis?.availableUnits ?? filterCounts.tersedia;
  const soldPct = totalUnits > 0 ? Math.min(100, Math.round((soldUnits / totalUnits) * 100)) : 0;

  const totalSales = kpis?.gmvTotal ?? 0;
  const confirmedShare = kpis?.confirmedEntitlement ?? kpis?.totalEntitlement ?? 0;
  const estimatedShare = kpis?.estimatedEntitlement ?? 0;
  const totalPaid = kpis?.totalPaid ?? 0;
  const totalHeld = kpis?.totalEscrow ?? 0;
  const totalPending = kpis?.totalPending ?? Math.max(0, confirmedShare - totalPaid - totalHeld);
  const hasAnyActivity = soldUnits > 0 || bookedUnits > 0 || totalSales > 0 || confirmedShare > 0 || totalPaid > 0 || totalHeld > 0;

  const animSoldUnits = useCountUp(soldUnits, entranceTick);
  const animTotalSales = useCountUp(totalSales, entranceTick);
  const animConfirmedShare = useCountUp(confirmedShare, entranceTick);
  const animTotalPaid = useCountUp(totalPaid, entranceTick);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-white border border-warmborder rounded-2xl p-8 text-center text-sm text-warmmuted"
      >
        Memuat ringkasan proyek dan bagian pemilik lahan...
      </div>
    );
  }

  if (agreements.length === 0) {
    return (
      <div className="bg-white border border-warmborder rounded-2xl p-6 sm:p-8 text-center space-y-3">
        <Landmark className="size-9 text-terracotta mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-extrabold text-espresso">
          Portal Pemilik Lahan ({userName})
        </h2>
        <p className="text-sm text-warmmuted max-w-md mx-auto leading-relaxed">
          {error ||
            'Belum ada proyek yang ditautkan ke akun Anda. Hubungi pengelola developer untuk menautkan perjanjian bagi hasil proyek Anda.'}
        </p>
      </div>
    );
  }

  const currentProjMeta = agreements.find((a) => a.project_id === selectedProjectId) || agreements[0];

  const handleSelectUnit = (unit: KsoSiteplanUnit) => {
    setSelectedUnit(unit);
    setMobileSheetOpen(true);
  };

  const selectedUnitIdx = selectedUnit
    ? siteplanUnits.findIndex((u) => u.id === selectedUnit.id)
    : -1;

  const handleStepUnit = (delta: -1 | 1) => {
    if (siteplanUnits.length === 0) return;
    const baseIdx = selectedUnitIdx >= 0 ? selectedUnitIdx : 0;
    const nextIdx = (baseIdx + delta + siteplanUnits.length) % siteplanUnits.length;
    setSelectedUnit(siteplanUnits[nextIdx]);
  };

  const renderStatusBadge = (rawStatus: string, large = false) => {
    const st = normalizeUnitStatus(rawStatus);
    const sizeCls = large ? 'px-3 py-1.5 text-sm font-bold gap-1.5' : 'px-2.5 py-1 text-sm font-semibold gap-1.5';
    if (st === 'terjual') {
      return (
        <span
          className={`inline-flex items-center rounded-lg border bg-stone-100 border-stone-400 text-stone-900 ${sizeCls}`}
        >
          <CheckCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>Terjual</span>
        </span>
      );
    }
    if (st === 'dipesan') {
      return (
        <span
          className={`inline-flex items-center rounded-lg border bg-sky-100 border-sky-300 text-sky-900 ${sizeCls}`}
        >
          <Clock className="size-4 shrink-0" aria-hidden="true" />
          <span>Dipesan</span>
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center rounded-lg border bg-emerald-100 border-emerald-300 text-emerald-900 ${sizeCls}`}
      >
        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
        <span>Tersedia</span>
      </span>
    );
  };

  const renderPayoutStatusBadge = (status: 'CAIR' | 'DITAHAN' | 'MENUNGGU') => {
    if (status === 'CAIR') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>Cair</span>
        </span>
      );
    }
    if (status === 'DITAHAN') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-bold bg-amber-100 text-amber-900 border border-amber-300">
          <Clock className="size-4 shrink-0" aria-hidden="true" />
          <span>Ditahan</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-bold bg-stone-100 text-espresso border border-warmborder">
        <Clock className="size-4 shrink-0" aria-hidden="true" />
        <span>Menunggu</span>
      </span>
    );
  };

  const renderInfoButton = (key: keyof typeof CARD_INFO) => {
    const isOpen = openInfoKey === key;
    return (
      <button
        type="button"
        onClick={() => setOpenInfoKey(isOpen ? null : key)}
        aria-label={`Penjelasan ${CARD_INFO[key].title}`}
        aria-expanded={isOpen}
        className="size-9 -mr-1.5 -mt-1.5 rounded-lg inline-flex items-center justify-center text-warmmuted hover:text-espresso hover:bg-sandstone/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer shrink-0"
      >
        <Info className="size-4" aria-hidden="true" />
      </button>
    );
  };

  const renderUnitDetailBody = (unit: KsoSiteplanUnit) => {
    const st = normalizeUnitStatus(unit.status);
    const isLandownerAllot = String(unit.allocationOwner || '').toUpperCase() === 'LANDOWNER';
    const hasCustomType = !isPriceRangeLabel(unit.unitType);

    return (
      <div className="space-y-4 text-sm">
        {/* 1. Nama Unit & Status Besar */}
        <div className="p-4 rounded-xl bg-sandstone/60 border border-warmborder flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-espresso leading-tight">{unit.unitCode}</p>
            <p className="text-sm text-warmmuted mt-0.5">Cluster {unit.cluster}</p>
            {isLandownerAllot && (
              <span className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-400 text-sm font-bold">
                <Bookmark className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Jatah Anda</span>
              </span>
            )}
          </div>
          <div className="shrink-0">{renderStatusBadge(unit.status, true)}</div>
        </div>

        {/* 2. Tipe & Luas Tanah / Bangunan */}
        <div className="p-3.5 rounded-xl bg-sandstone/40 border border-warmborder space-y-1">
          <p className="text-sm font-medium text-warmmuted">Tipe &amp; Luas Unit</p>
          <p className="text-base font-bold text-espresso">
            {hasCustomType ? `${unit.unitType} · ` : ''}
            Luas Tanah {unit.ltSqm} m² / Bangunan {unit.lbSqm} m²
          </p>
        </div>

        {/* 3. Harga Jual Pasti */}
        <div className="p-3.5 rounded-xl bg-sandstone/40 border border-warmborder flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-warmmuted">Harga Jual</span>
          <strong className="text-base font-extrabold text-espresso tabular-nums">
            {formatIdr(unit.priceCash)}
          </strong>
        </div>

        {/* 4. Bagian Anda + Rincian Cara Hitung */}
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-terracotta">Bagian Anda</span>
            <strong className="text-lg font-extrabold text-terracotta tabular-nums">
              {formatIdr(unit.estimatedLandownerShare)}
            </strong>
          </div>
        </div>

        {/* 5. Alokasi dengan penjelasan 1 kalimat */}
        <div className="p-3.5 rounded-xl bg-sandstone/40 border border-warmborder space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-warmmuted">Alokasi Kavling</span>
            <strong className="text-sm font-bold text-espresso">
              {isLandownerAllot ? 'Jatah Pemilik Lahan' : 'Jatah Penjualan Developer'}
            </strong>
          </div>
          <p className="text-sm text-warmmuted leading-snug">
            {isLandownerAllot
              ? kpis?.payoutRules?.landownerAllotmentNote ||
                'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.'
              : 'Unit ini dipasarkan developer dan hasil penjualannya dibagi sesuai persentase perjanjian.'}
          </p>
        </div>

        {/* 6. Info Proses Penjualan / KPR & Progres CRM Pipeline (tanpa No. HP / data pribadi) */}
        {(st !== 'tersedia' || (unit.activeLeadsPreview?.length ?? 0) > 0) && (
          <div className="p-3.5 rounded-xl bg-sandstone/40 border border-warmborder space-y-2">
            <p className="text-sm font-bold text-espresso">Progres CRM / Pipeline &amp; Pembeli</p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-warmmuted">Nama Pembeli / Lead</span>
              <strong className="text-sm text-espresso text-right">
                {unit.buyerName || 'Belum ada lead terhubung di Pipeline'}
              </strong>
            </div>
            {unit.buyerStage && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-warmmuted">Tahap CRM / Pipeline</span>
                <strong className="text-sm text-terracotta">{unit.buyerStage}</strong>
              </div>
            )}
            {unit.salesName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-warmmuted">Sales Penanggung Jawab</span>
                <strong className="text-sm text-espresso">{unit.salesName}</strong>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-warmmuted">Pembaruan Terakhir</span>
              <strong className="text-sm text-espresso">{formatDateId(unit.updatedAt)}</strong>
            </div>
            {unit.paymentScheme && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-warmmuted">Cara Bayar</span>
                <strong className="text-sm text-espresso">{unit.paymentScheme}</strong>
              </div>
            )}
            {unit.kprStatus && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-warmmuted">Tahap Proses</span>
                <strong className="text-sm text-espresso">{unit.kprStatus}</strong>
              </div>
            )}
            {unit.kprBank && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-warmmuted">Bank Penyalur</span>
                <strong className="text-sm text-espresso">{unit.kprBank}</strong>
              </div>
            )}
            {(unit.activeLeadsPreview?.length ?? 0) > 1 && (
              <div className="pt-2 border-t border-warmborder/70 space-y-1">
                <p className="text-xs font-bold text-warmmuted">
                  Prospek Aktif di Pipeline ({unit.activeLeadsPreview!.length})
                </p>
                {unit.activeLeadsPreview!.map((lp, idx) => (
                  <div key={`${lp.name}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-espresso font-semibold truncate">{lp.name}</span>
                    <span className="text-warmmuted shrink-0">
                      {lp.stage}{lp.salesName ? ` · ${lp.salesName}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] text-warmmuted pt-1 border-t border-warmborder/70">
              Nomor HP, email &amp; data pribadi lead disembunyikan demi privasi.
            </p>
          </div>
        )}
      </div>
    );
  };

  const todayPrintLabel = formatDateId(new Date().toISOString());

  return (
    <div className="space-y-6 pb-24 lg:pb-8 text-sm">
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm flex items-start gap-2.5 print:hidden"
        >
          <AlertCircle className="size-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Header & Konteks Proyek */}
      <header className="bg-white border border-warmborder rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-sm font-bold inline-flex items-center gap-1.5">
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Read-Only Portal KSO</span>
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-espresso leading-snug">
            {currentProjMeta.project_name}
          </h1>
          <p className="text-sm text-warmmuted">
            Developer: <strong className="text-espresso">{currentProjMeta.developer_name || '-'}</strong>
            {currentProjMeta.location_label ? ` · ${currentProjMeta.location_label}` : ''}
          </p>
          <p className="hidden print:block text-sm text-warmmuted">
            Tanggal Cetak Laporan: <strong className="text-espresso">{todayPrintLabel}</strong>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 print:hidden">
          {agreements.length > 1 && (
            <div className="min-w-[200px]">
              <CustomDropdown
                ariaLabel="Pilih Proyek KSO"
                value={selectedProjectId}
                onChange={setSelectedProjectId}
                triggerClassName="bg-[#F5FAF6]"
                options={agreements.map((a) => ({
                  value: a.project_id,
                  label: a.project_name,
                }))}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 px-4 rounded-xl bg-espresso hover:opacity-90 active:scale-[0.99] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta transition-opacity"
          >
            <Printer className="size-4 shrink-0" aria-hidden="true" />
            <span>Unduh Laporan PDF Bulanan</span>
          </button>
        </div>
      </header>

      {/* 4 Kartu Ringkasan Utama (2 kolom di HP, 4 kolom di Desktop) */}
      <section
        key={`kpi-${selectedProjectId}-${entranceTick}`}
        aria-label="Ringkasan Proyek"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        {/* Kartu 1: Unit Terjual */}
        <div
          style={{ '--deal-idx': 0 } as React.CSSProperties}
          className="dsos-landowner-kpi-card bg-white border border-warmborder rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 min-w-0"
        >
          <div>
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm font-semibold text-warmmuted">Unit Terjual</p>
              <span className="print:hidden">{renderInfoButton('units')}</span>
            </div>
            {openInfoKey === 'units' && (
              <p className="mt-2 p-2.5 rounded-lg bg-sandstone text-sm text-espresso border border-warmborder leading-snug">
                {CARD_INFO.units.text}
              </p>
            )}
            <p className="text-xl sm:text-2xl font-extrabold text-espresso mt-1.5 tabular-nums">
              {animSoldUnits} <span className="text-base font-semibold text-warmmuted">dari {totalUnits}</span>
            </p>
            <div
              className="w-full h-2.5 rounded-full bg-sandstone border border-warmborder mt-2.5 overflow-hidden"
              role="progressbar"
              aria-valuenow={soldPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progres unit terjual ${soldPct} persen`}
            >
              <div
                className="dsos-landowner-progress-fill h-full bg-olive rounded-full transition-all"
                style={{ width: `${soldPct}%` }}
              />
            </div>
          </div>
          <div className="pt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-warmmuted">
            <span>Tersedia: <strong className="text-espresso">{availableUnits}</strong></span>
            <span>Dipesan: <strong className="text-espresso">{bookedUnits}</strong></span>
            <span>Terjual: <strong className="text-espresso">{soldUnits}</strong></span>
          </div>
        </div>

        {/* Kartu 2: Total Penjualan */}
        <div
          style={{ '--deal-idx': 1 } as React.CSSProperties}
          className="dsos-landowner-kpi-card bg-white border border-warmborder rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 min-w-0"
        >
          <div>
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm font-semibold text-warmmuted">Total Penjualan</p>
              <span className="print:hidden">{renderInfoButton('sales')}</span>
            </div>
            {openInfoKey === 'sales' && (
              <p className="mt-2 p-2.5 rounded-lg bg-sandstone text-sm text-espresso border border-warmborder leading-snug">
                {CARD_INFO.sales.text}
              </p>
            )}
            <p className="text-lg sm:text-2xl font-extrabold text-espresso mt-1.5 break-words tabular-nums">
              {formatIdr(animTotalSales)}
            </p>
          </div>
          <p className="text-sm text-warmmuted leading-snug">
            {totalSales === 0
              ? 'Belum ada penjualan. Angka akan muncul setelah unit pertama dipesan.'
              : `Dari ${soldUnits} unit terjual dan ${bookedUnits} unit dipesan.`}
          </p>
        </div>

        {/* Kartu 3: Bagian Anda */}
        <div
          style={{ '--deal-idx': 2 } as React.CSSProperties}
          className="dsos-landowner-kpi-card bg-white border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 min-w-0"
        >
          <div>
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm font-bold text-terracotta">Bagian Anda</p>
              <span className="print:hidden">{renderInfoButton('share')}</span>
            </div>
            {openInfoKey === 'share' && (
              <p className="mt-2 p-2.5 rounded-lg bg-sandstone text-sm text-espresso border border-warmborder leading-snug">
                {CARD_INFO.share.text}
              </p>
            )}
            <p className="text-lg sm:text-2xl font-extrabold text-terracotta mt-1.5 break-words tabular-nums">
              {formatIdr(animConfirmedShare)}
            </p>
            <p className="text-sm text-warmmuted mt-0.5">Sudah pasti (unit terjual)</p>
          </div>
          <div className="pt-1 border-t border-warmborder/70 text-sm">
            {confirmedShare === 0 && estimatedShare === 0 ? (
              <p className="text-warmmuted leading-snug">
                Belum ada penjualan.
              </p>
            ) : (
              <p className="text-warmmuted">
                Perkiraan dipesan:{' '}
                <strong className="text-espresso tabular-nums">{formatIdr(estimatedShare)}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Kartu 4: Pencairan */}
        <div
          style={{ '--deal-idx': 3 } as React.CSSProperties}
          className="dsos-landowner-kpi-card bg-white border border-warmborder rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 min-w-0"
        >
          <div>
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm font-semibold text-warmmuted">Pencairan</p>
              <span className="print:hidden">{renderInfoButton('payout')}</span>
            </div>
            {openInfoKey === 'payout' && (
              <p className="mt-2 p-2.5 rounded-lg bg-sandstone text-sm text-espresso border border-warmborder leading-snug">
                {CARD_INFO.payout.text}
              </p>
            )}
            <p className="text-lg sm:text-2xl font-extrabold text-olive mt-1.5 break-words tabular-nums">
              {formatIdr(animTotalPaid)}
            </p>
            <p className="text-sm text-warmmuted mt-0.5">
              Sudah Cair (Cash Keras langsung · KPR akad · Tempo {kpis?.payoutRules?.cashTempoReleasePct ?? 80}%)
            </p>
          </div>
          <div className="pt-1 border-t border-warmborder/70 space-y-1 text-sm">
            {!hasAnyActivity ? (
              <p className="text-warmmuted leading-snug">
                Pencairan mulai tercatat setelah ada unit dipesan dan akad.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-warmmuted">Dana Ditahan</span>
                  <strong className="text-amber-800 tabular-nums">{formatIdr(totalHeld)}</strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-warmmuted">Menunggu</span>
                  <strong className="text-espresso tabular-nums">{formatIdr(totalPending)}</strong>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Ringkasan Progress per Cluster khusus untuk Cetak PDF (identik dengan Peta) */}
      <section className="hidden print:block bg-white border border-warmborder rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-extrabold text-espresso">Progres Penjualan per Cluster</h2>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-warmborder text-warmmuted">
              <th className="py-2 pr-3">Cluster</th>
              <th className="py-2 px-3 text-right">Total Unit</th>
              <th className="py-2 px-3 text-right">Tersedia</th>
              <th className="py-2 px-3 text-right">Dipesan</th>
              <th className="py-2 pl-3 text-right">Terjual</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-warmborder/60">
            {allClusterProgress.map((c) => (
              <tr key={c.cluster}>
                <td className="py-2 pr-3 font-bold text-espresso">{c.cluster}</td>
                <td className="py-2 px-3 text-right tabular-nums">{c.total}</td>
                <td className="py-2 px-3 text-right tabular-nums">{c.tersedia}</td>
                <td className="py-2 px-3 text-right tabular-nums">{c.dipesan}</td>
                <td className="py-2 pl-3 text-right font-bold tabular-nums">{c.terjual}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Peta Kavling (Dikelompokkan per Cluster) + Panel Detail Kavling Desktop */}
      <section aria-label="Peta Kavling" className="grid grid-cols-1 lg:grid-cols-12 gap-5 print:hidden">
        <div className="lg:col-span-8 bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-espresso flex items-center gap-2">
                <MapIcon className="size-5 text-terracotta shrink-0" aria-hidden="true" />
                <span>Peta Kavling ({filteredSiteplan.length} Unit)</span>
              </h2>
              {loadingProject && (
                <span className="text-sm text-warmmuted">Memperbarui data...</span>
              )}
            </div>

            {/* Legenda Status (Warna + Ikon + Teks) */}
            <div
              aria-label="Legenda status kavling"
              className="flex flex-wrap items-center gap-2 sm:gap-3 p-3 rounded-xl bg-sandstone/50 border border-warmborder text-sm"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                <span>Tersedia</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-900">
                <Clock className="size-4 shrink-0" aria-hidden="true" />
                <span>Dipesan</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
                <CheckCheck className="size-4 shrink-0" aria-hidden="true" />
                <span>Terjual</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900 px-2 py-0.5 rounded-md border-2 border-dashed border-amber-500 bg-amber-50">
                <Bookmark className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Jatah Anda</span>
              </span>
            </div>

            {/* Filter dengan Counter */}
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status kavling">
              {(
                [
                  { id: 'semua', label: `Semua (${filterCounts.semua})` },
                  { id: 'tersedia', label: `Tersedia (${filterCounts.tersedia})` },
                  { id: 'dipesan', label: `Dipesan (${filterCounts.dipesan})` },
                  { id: 'terjual', label: `Terjual (${filterCounts.terjual})` },
                  { id: 'jatah', label: `Jatah Anda (${filterCounts.jatah})` },
                ] as const
              ).map((f) => {
                const active = statusFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(f.id)}
                    className={`min-h-11 px-3.5 rounded-xl text-sm font-bold cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                      active
                        ? 'bg-espresso text-white border-espresso'
                        : 'bg-sandstone/50 text-espresso border-warmborder hover:bg-sandstone'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {clusteredSiteplan.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl bg-sandstone/40 border border-warmborder space-y-2">
              <p className="text-sm font-bold text-espresso">Tidak ada kavling pada filter ini.</p>
              <p className="text-sm text-warmmuted">
                Pilih filter Semua untuk melihat seluruh kavling yang tersedia di proyek ini.
              </p>
            </div>
          ) : (
            <div ref={siteplanGridRef} key={`siteplan-${selectedProjectId}-${entranceTick}`} className="space-y-5 overflow-visible">
              {clusteredSiteplan.map((group) => (
                <div key={group.cluster} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-warmborder">
                    <h3 className="text-base font-extrabold text-espresso">
                      Cluster {group.cluster}
                    </h3>
                    <span className="text-sm font-semibold text-warmmuted">
                      Terjual {group.soldInCluster} dari {group.totalInCluster}
                      {group.bookedInCluster > 0 ? ` · Dipesan ${group.bookedInCluster}` : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                    {group.units.map((u) => {
                      const st = normalizeUnitStatus(u.status);
                      const isSelected = selectedUnit?.id === u.id;
                      const isLandownerAllot = String(u.allocationOwner || '').toUpperCase() === 'LANDOWNER';

                      const statusCls =
                        st === 'terjual'
                          ? 'bg-stone-100 border-stone-400 text-stone-900'
                          : st === 'dipesan'
                          ? 'bg-sky-50 border-sky-400 text-sky-900'
                          : 'bg-emerald-50 border-emerald-400 text-emerald-900';

                      const statusText = st === 'terjual' ? 'Terjual' : st === 'dipesan' ? 'Dipesan' : 'Tersedia';

                      return (
                        <button
                          key={u.id}
                          type="button"
                          data-deal-card="true"
                          onClick={() => handleSelectUnit(u)}
                          aria-pressed={isSelected}
                          aria-label={`Kavling ${u.unitCode}, status ${statusText}${isLandownerAllot ? ', Jatah Anda' : ''}`}
                          className={`min-h-[68px] p-3 rounded-xl text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${statusCls} ${
                            isLandownerAllot ? 'border-2 border-dashed border-amber-500' : 'border'
                          } ${isSelected ? 'ring-2 ring-espresso ring-offset-1 shadow-xs' : 'hover:opacity-90 active:scale-[0.98]'}`}
                        >
                          <div className="flex items-start justify-between gap-1 w-full">
                            <span className="font-extrabold text-sm leading-tight break-words">
                              {u.unitCode}
                            </span>
                            {st === 'terjual' ? (
                              <CheckCheck className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                            ) : st === 'dipesan' ? (
                              <Clock className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold leading-none">{statusText}</span>
                            {isLandownerAllot && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-400 text-xs font-bold leading-none">
                                Jatah Anda
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Panel Detail Kavling: Desktop (lg+) */}
        <aside
          aria-label="Detail Kavling Terpilih"
          className="hidden lg:block lg:col-span-4 bg-white border border-warmborder rounded-2xl p-5 space-y-4 lg:sticky lg:top-4 self-start"
        >
          <h2 className="text-base font-extrabold text-espresso flex items-center gap-2">
            <Building2 className="size-5 text-terracotta shrink-0" aria-hidden="true" />
            <span>Detail Kavling Terpilih</span>
          </h2>
          {selectedUnit ? (
            renderUnitDetailBody(selectedUnit)
          ) : (
            <p className="text-sm text-warmmuted">
              Pilih salah satu kavling di peta untuk melihat harga jual dan hitungan bagian Anda.
            </p>
          )}
        </aside>
      </section>

      {/* Pop-up Interaktif Detail Kavling (Mobile Bottom Sheet + Desktop Modal) */}
      {mobileSheetOpen && selectedUnit && (
        <div
          className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 lg:p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-unit-sheet-title"
        >
          <button
            type="button"
            aria-label="Tutup panel detail kavling"
            onClick={() => setMobileSheetOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-xl lg:max-w-lg bg-white border-t lg:border border-warmborder rounded-t-2xl lg:rounded-2xl p-5 pb-7 max-h-[88dvh] overflow-y-auto shadow-2xl space-y-4">
            <div className="w-12 h-1.5 rounded-full bg-warmborder mx-auto lg:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="mobile-unit-sheet-title"
                  className="text-base font-extrabold text-espresso flex items-center gap-2"
                >
                  <Building2 className="size-5 text-terracotta shrink-0" aria-hidden="true" />
                  <span>Detail Kavling Terpilih</span>
                </h2>
                {siteplanUnits.length > 1 && selectedUnitIdx >= 0 && (
                  <p className="text-xs text-warmmuted mt-0.5">
                    Kavling {selectedUnitIdx + 1} dari {siteplanUnits.length}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Tutup detail kavling"
                className="min-h-10 min-w-10 rounded-xl border border-warmborder bg-sandstone/50 text-espresso inline-flex items-center justify-center cursor-pointer hover:bg-sandstone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            {renderUnitDetailBody(selectedUnit)}
            {siteplanUnits.length > 1 && (
              <div className="pt-2 border-t border-warmborder flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleStepUnit(-1)}
                  className="px-3.5 min-h-10 rounded-xl border border-warmborder bg-sandstone/50 hover:bg-sandstone text-xs font-bold text-espresso inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  <span>Kavling Sebelumnya</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStepUnit(1)}
                  className="px-3.5 min-h-10 rounded-xl border border-warmborder bg-sandstone/50 hover:bg-sandstone text-xs font-bold text-espresso inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Kavling Berikutnya</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bagian Bawah: Rincian Pencairan (Prioritas 5), Legalitas, & Daftar Semua Unit */}
      <section aria-label="Rincian Pencairan dan Laporan" className="bg-white border border-warmborder rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-warmborder bg-sandstone/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tab rincian proyek">
            {(
              [
                { id: 'pencairan', label: 'Rincian Pencairan', icon: Landmark },
                { id: 'legal', label: 'Legalitas Lahan', icon: ShieldCheck },
                { id: 'semua_unit', label: 'Daftar Semua Unit', icon: FileText },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-11 px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                    active
                      ? 'bg-espresso text-white border-espresso'
                      : 'bg-white border-warmborder text-espresso hover:bg-sandstone/60'
                  }`}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <label htmlFor="kso-unit-search" className="sr-only">
              Cari nomor kavling
            </label>
            <Search
              className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="kso-unit-search"
              type="text"
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              placeholder="Cari nomor kavling..."
              className="w-full min-h-11 pl-10 pr-3.5 rounded-xl border border-warmborder text-sm bg-white text-espresso placeholder:text-warmmuted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {/* Tab 1: Rincian Pencairan (juga selalu tampil saat Cetak PDF) */}
          <div className={activeTab === 'pencairan' ? 'block space-y-5' : 'hidden print:block space-y-5'}>
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-espresso">
                Rincian Pencairan per Unit Terjual
              </h2>
              <p className="text-sm text-warmmuted">
                Syarat cair: Cash Keras ({kpis?.payoutRules?.cashKerasTrigger || 'langsung saat lunas'}), KPR ({kpis?.payoutRules?.kprTrigger || 'setelah akad'}), Cash Tempo (dana ditahan saat DP/PPJB) cair saat uang masuk mencapai {kpis?.payoutRules?.cashTempoReleasePct ?? 80}%. Data pribadi pembeli tidak ditampilkan.
              </p>
            </div>

            {filteredDisbursements.length === 0 ? (
              <div className="p-5 rounded-xl bg-sandstone/40 border border-warmborder text-center space-y-1">
                <p className="text-sm font-bold text-espresso">Belum ada unit terjual.</p>
                <p className="text-sm text-warmmuted">
                  Daftar pencairan per unit akan muncul otomatis setelah unit pertama terjual dan masuk tahap akad.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="space-y-3 md:hidden print:hidden">
                  {filteredDisbursements.map((row) => (
                    <div
                      key={row.unitCode}
                      className="p-4 rounded-xl border border-warmborder bg-sandstone/30 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-base font-extrabold text-espresso">{row.unitCode}</p>
                          <p className="text-sm text-warmmuted">Tanggal: {formatDateId(row.soldDate)}</p>
                        </div>
                        {renderPayoutStatusBadge(row.status)}
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-warmborder/70">
                        <div>
                          <p className="text-sm text-warmmuted">Nilai Penjualan</p>
                          <p className="text-sm font-bold text-espresso tabular-nums">{formatIdr(row.salePrice)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-warmmuted">Bagian Anda</p>
                          <p className="text-sm font-extrabold text-terracotta tabular-nums">
                            {formatIdr(row.landownerShare)}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm text-warmmuted">
                        Tanggal Cair: <strong className="text-espresso">{formatDateId(row.paidAt)}</strong>
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop & Print Table (md+) */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-warmborder text-warmmuted">
                        <th className="py-3 px-3">Unit</th>
                        <th className="py-3 px-3">Tanggal</th>
                        <th className="py-3 px-3 text-right">Nilai Penjualan</th>
                        <th className="py-3 px-3 text-right">Bagian Anda</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Tanggal Cair</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder/60">
                      {filteredDisbursements.map((row) => (
                        <tr key={row.unitCode}>
                          <td className="py-3 px-3 font-bold text-espresso">{row.unitCode}</td>
                          <td className="py-3 px-3 text-espresso">{formatDateId(row.soldDate)}</td>
                          <td className="py-3 px-3 text-right text-espresso tabular-nums">
                            {formatIdr(row.salePrice)}
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold text-terracotta tabular-nums">
                            {formatIdr(row.landownerShare)}
                          </td>
                          <td className="py-3 px-3">{renderPayoutStatusBadge(row.status)}</td>
                          <td className="py-3 px-3 text-espresso">{formatDateId(row.paidAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Riwayat Transfer / Termin Dicatat (jika ada) */}
            {filteredSettlements.length > 0 && (
              <div className="pt-4 border-t border-warmborder space-y-3">
                <h3 className="text-base font-extrabold text-espresso">Riwayat Pencatatan Pencairan</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-warmborder text-warmmuted">
                        <th className="py-2.5 px-3">Unit</th>
                        <th className="py-2.5 px-3">Tahap</th>
                        <th className="py-2.5 px-3 text-right">Dana Masuk</th>
                        <th className="py-2.5 px-3 text-right">Bagian Anda</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Tanggal Cair</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-warmborder/60">
                      {filteredSettlements.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 px-3 font-bold text-espresso">{s.unit_code}</td>
                          <td className="py-2.5 px-3 text-espresso">
                            {MILESTONE_LABELS[s.payment_milestone] || (s.payment_milestone || '').replace(/_/g, ' ')}
                          </td>
                          <td className="py-2.5 px-3 text-right text-espresso tabular-nums">
                            {formatIdr(s.gross_inflow)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-terracotta tabular-nums">
                            {formatIdr(s.landowner_net_entitlement)}
                          </td>
                          <td className="py-2.5 px-3">
                            {renderPayoutStatusBadge(s.disbursement_status === 'PAID' ? 'CAIR' : 'DITAHAN')}
                          </td>
                          <td className="py-2.5 px-3 text-espresso">{formatDateId(s.paid_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Tab 2: Legalitas Lahan */}
          {activeTab === 'legal' && (
            <div className="space-y-3 print:hidden">
              <h2 className="text-base font-extrabold text-espresso">Tahapan Legalitas Lahan</h2>
              {milestones.length === 0 ? (
                <div className="p-5 rounded-xl bg-sandstone/40 border border-warmborder text-center">
                  <p className="text-sm text-warmmuted">
                    Belum ada catatan tahapan legalitas (perizinan, pecah sertifikat, atau akta KSO) yang diunggah developer.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {milestones.map((m) => (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl border border-warmborder bg-sandstone/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        {m.status === 'VERIFIED' ? (
                          <CheckCircle2 className="size-5 text-olive shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <Clock className="size-5 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div>
                          <p className="text-sm font-bold text-espresso">
                            {(m.milestone_code || '').replace(/_/g, ' ')} · {m.title}
                          </p>
                          <p className="text-sm text-warmmuted mt-0.5">
                            Target: {formatDateId(m.target_date)} · Selesai: {formatDateId(m.completed_date)}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-lg bg-white border border-warmborder text-sm font-bold text-espresso self-start sm:self-center">
                        {LEGAL_STATUS_LABELS[m.status] || (m.status || '').replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Daftar Semua Unit */}
          {activeTab === 'semua_unit' && (
            <div className="space-y-3 print:hidden">
              <h2 className="text-base font-extrabold text-espresso">
                Daftar Semua Kavling ({filteredUnitList.length} Unit)
              </h2>
              {filteredUnitList.length === 0 ? (
                <div className="p-5 rounded-xl bg-sandstone/40 border border-warmborder text-center">
                  <p className="text-sm text-warmmuted">Tidak ada kavling yang cocok dengan pencarian Anda.</p>
                </div>
              ) : (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="space-y-2.5 md:hidden">
                    {filteredUnitList.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleSelectUnit(u)}
                        className="w-full text-left p-4 rounded-xl border border-warmborder bg-sandstone/30 hover:bg-sandstone/50 cursor-pointer space-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-base font-extrabold text-espresso">{u.unitCode}</p>
                            <p className="text-sm text-warmmuted">Cluster {u.cluster}</p>
                          </div>
                          {renderStatusBadge(u.status)}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-warmborder/70">
                          <span className="text-sm text-warmmuted">Harga: {formatIdr(u.priceCash)}</span>
                          <span className="text-sm font-extrabold text-terracotta">
                            Bagian: {formatIdr(u.estimatedLandownerShare)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Desktop Table (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-warmborder text-warmmuted">
                          <th className="py-3 px-3">Kavling</th>
                          <th className="py-3 px-3">Cluster</th>
                          <th className="py-3 px-3 text-right">Harga Jual</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3 text-right">Bagian Anda</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-warmborder/60">
                        {filteredUnitList.map((u) => (
                          <tr
                            key={u.id}
                            onClick={() => handleSelectUnit(u)}
                            className="hover:bg-sandstone/40 cursor-pointer"
                          >
                            <td className="py-3 px-3 font-bold text-espresso">{u.unitCode}</td>
                            <td className="py-3 px-3 text-espresso">{u.cluster}</td>
                            <td className="py-3 px-3 text-right text-espresso tabular-nums">
                              {formatIdr(u.priceCash)}
                            </td>
                            <td className="py-3 px-3">{renderStatusBadge(u.status)}</td>
                            <td className="py-3 px-3 text-right font-extrabold text-terracotta tabular-nums">
                              {formatIdr(u.estimatedLandownerShare)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
