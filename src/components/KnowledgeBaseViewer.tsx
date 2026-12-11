import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Sparkles,
  Printer,
  Search,
  Calculator,
  Home,
  ChevronDown,
  CheckCircle2,
  X,
} from 'lucide-react';
import { THE_PARK_KB_FACTS } from '../lib/kb/the-park-facts';
import type { KbFact } from '../lib/kb/types';
import { generateProductCardHtml } from '../lib/kb/product-card';
import { PLAYBOOK_UNIT_CATALOG } from '../lib/kb/playbook-v1-2-knowledge';
import {
  getQueryParam,
  setQueryParam,
  loadPersistedState,
  savePersistedState,
} from '../lib/navigation/router';
import {
  fetchProjectStageStates,
  generateProjectIntelligenceStages,
} from '../lib/projects/project-stages';
import { loadAuthSession } from '../lib/auth/dummy-accounts';

type KbTab = 'facts' | 'unit_sim';
const VALID_KB_TABS: KbTab[] = ['facts', 'unit_sim'];

export const KnowledgeBaseViewer: React.FC<{
  syncUrlTab?: boolean;
  projectId?: string;
  projectName?: string;
}> = ({
  syncUrlTab = true,
  projectId = 'the-park-sukoharjo',
  projectName = 'The Park Townhouse Sukoharjo',
}) => {
  const isThePark = projectId === 'the-park-sukoharjo' || projectId === 'proj-the-park-01';

  const [activeTab, setActiveTab] = useState<KbTab>(() => {
    const urlTab = syncUrlTab ? getQueryParam('tab') : null;
    if (urlTab && VALID_KB_TABS.includes(urlTab as KbTab)) {
      return urlTab as KbTab;
    }
    return loadPersistedState<KbTab>(`devos_kb_tab_${projectId}`, 'facts');
  });
  const [searchFact, setSearchFact] = useState(() =>
    loadPersistedState<string>(`devos_kb_search_${projectId}`, '')
  );
  const [selectedCategory, setSelectedCategory] = useState(() =>
    loadPersistedState<string>(`devos_kb_category_${projectId}`, 'semua')
  );

  const isStaleKbForProject = (list: KbFact[]): boolean => {
    if (!Array.isArray(list) || list.length === 0) return true;
    if (isThePark) return false;
    const sample = JSON.stringify(list.slice(0, 6));
    return /The Park|Solo Baru|RS Indriati|Nagoya|Osaka|Tokyo/i.test(sample);
  };

  const buildKbFactsFromStages = (
    suratPayload: any,
    risetPayload: any,
  ): KbFact[] => {
    const out: KbFact[] = [];
    const points = Array.isArray(suratPayload?.points)
      ? suratPayload.points
      : Array.isArray(suratPayload?.poin_keunggulan)
        ? suratPayload.poin_keunggulan
        : [];
    const toKbCategory = (raw: string): KbFact['category'] => {
      const s = raw.toLowerCase();
      if (s.includes('lokasi') || s.includes('akses')) return 'lokasi_akses';
      if (s.includes('fasilitas') && s.includes('unit')) return 'fasilitas_unit';
      if (s.includes('fasilitas')) return 'fasilitas_kawasan';
      if (s.includes('legal')) return 'legalitas';
      if (s.includes('harga') || s.includes('tipe')) return 'tipe_harga';
      if (s.includes('bayar') || s.includes('skema') || s.includes('promo')) return 'skema_pembayaran_promo';
      if (s.includes('spesifikasi') || s.includes('bangun')) return 'spesifikasi_bangunan';
      return 'identitas';
    };
    points.slice(0, 18).forEach((pt: any, idx: number) => {
      const title = String(pt?.title || pt?.judul || `Keunggulan #${idx + 1}`).trim();
      const desc = String(pt?.description || pt?.deskripsi || pt?.narrative || '').trim();
      const cat = toKbCategory(String(pt?.category || pt?.kategori || ''));
      if (title || desc) {
        out.push({
          fact_id: `kb-sc-${idx + 1}`,
          category: cat,
          key: title,
          value: desc || title,
          source_citation: `Surat Cinta 99 — ${projectName}`,
          status: 'terverifikasi',
          confidence: 0.95,
          boleh_publik: true,
        });
      }
    });
    const report = risetPayload?.report || risetPayload?.market_research;
    const facilities = Array.isArray(report?.publicFacilities) ? report.publicFacilities : [];
    facilities.slice(0, 8).forEach((f: any, idx: number) => {
      out.push({
        fact_id: `kb-fac-${idx + 1}`,
        category: 'lokasi_akses',
        key: String(f?.name || `Fasilitas #${idx + 1}`),
        value: `${String(f?.category || 'Fasilitas Publik')} · Jarak ${String(f?.distanceLabel || f?.travelTime || '-')}`,
        source_citation: `Riset Pasar OSM — ${projectName}`,
        status: 'terverifikasi',
        confidence: 0.95,
        boleh_publik: true,
      });
    });
    return out;
  };

  // Facts store per project (hanya The Park yang memiliki fakta kurasi awal)
  const [facts, setFacts] = useState<KbFact[]>(() => {
    const saved = loadPersistedState<KbFact[]>(
      `devos_kb_facts_${projectId}`,
      isThePark ? THE_PARK_KB_FACTS : []
    );
    return isStaleKbForProject(saved) && !isThePark ? [] : saved;
  });

  const [dynamicUnitCatalog, setDynamicUnitCatalog] = useState<
    Array<{ label: string; priceKprIdr: number }>
  >([]);
  const [dynamicSiteplanCards, setDynamicSiteplanCards] = useState<
    Array<{ cluster: string; badge: string; specs: string }>
  >([]);
  const [dynamicUnitsCount, setDynamicUnitsCount] = useState<number>(0);

  const hydrateKbFromServer = async (forceRegen = false) => {
    if (isThePark) {
      setFacts(THE_PARK_KB_FACTS);
      return;
    }
    const states = await fetchProjectStageStates(projectId);
    let suratState = states?.find((s) => s.stageKey === 'surat_cinta_99')?.payload;
    let risetState = states?.find((s) => s.stageKey === 'riset_pasar')?.payload;
    if (forceRegen || !suratState || !risetState) {
      const gen = await generateProjectIntelligenceStages(projectId, ['surat_cinta_99', 'riset_pasar']);
      if (gen.ok) {
        if (gen.suratCinta) suratState = { points: gen.suratCinta.points, claims: gen.suratCinta.claims };
        if (gen.risetPasar) risetState = { report: gen.risetPasar.report };
      }
    }
    const generated = buildKbFactsFromStages(suratState, risetState);
    if (generated.length > 0) {
      setFacts(generated);
      savePersistedState(`devos_kb_facts_${projectId}`, generated);
    }
  };

  useEffect(() => {
    if (isThePark) {
      setFacts(THE_PARK_KB_FACTS);
      setDynamicUnitCatalog([]);
      setDynamicSiteplanCards([]);
      setDynamicUnitsCount(0);
      return;
    }
    const loaded = loadPersistedState<KbFact[]>(`devos_kb_facts_${projectId}`, []);
    if (!isStaleKbForProject(loaded)) {
      setFacts(loaded);
    } else {
      setFacts([]);
      void hydrateKbFromServer(false);
    }
    let active = true;
    const session = loadAuthSession();
    const headers: HeadersInit = session?.token
      ? { Authorization: `Bearer ${session.token}` }
      : {};
    fetch(`/api/units?projectId=${encodeURIComponent(projectId)}`, {
      credentials: 'include',
      headers,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.ok) return;
        const rawRows = Array.isArray(json.data)
          ? json.data
          : Array.isArray(json.units)
            ? json.units
            : [];
        setDynamicUnitsCount(rawRows.length);
        const mapped = rawRows
          .map((u: any) => ({
            label: `${String(u.unit_code || u.block || 'Unit')} (${String(u.unit_type || u.type || 'Tipe Standar')})`,
            priceKprIdr: Number(u.price_kpr || u.price_cash || u.price || 0),
          }))
          .filter((u: { label: string; priceKprIdr: number }) => u.priceKprIdr > 0);
        setDynamicUnitCatalog(mapped);

        const byCluster = new Map<string, any[]>();
        for (const u of rawRows) {
          const cl = String(u.cluster || 'Utama').trim() || 'Utama';
          const arr = byCluster.get(cl) || [];
          arr.push(u);
          byCluster.set(cl, arr);
        }
        const cards = Array.from(byCluster.entries()).map(([clusterName, list]) => {
          const prices = list
            .map((u) => Number(u.price_kpr || u.price_cash || u.price || 0))
            .filter((n) => n > 0);
          const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
          const types = Array.from(
            new Set(list.map((u) => String(u.unit_type || '').trim()).filter(Boolean)),
          );
          const lts = list.map((u) => Number(u.lt_sqm || 0)).filter((n) => n > 0);
          const lbs = list.map((u) => Number(u.lb_sqm || 0)).filter((n) => n > 0);
          const ltText =
            lts.length > 0
              ? Math.min(...lts) === Math.max(...lts)
                ? `${Math.min(...lts)} m²`
                : `${Math.min(...lts)}–${Math.max(...lts)} m²`
              : '-';
          const lbText =
            lbs.length > 0
              ? Math.min(...lbs) === Math.max(...lbs)
                ? `${Math.min(...lbs)} m²`
                : `${Math.min(...lbs)}–${Math.max(...lbs)} m²`
              : '-';
          const avail = list.filter((u) =>
            ['tersedia', 'available'].includes(String(u.status || 'tersedia').toLowerCase()),
          ).length;
          const minPriceText =
            minPrice >= 1_000_000_000
              ? `Rp${(minPrice / 1_000_000_000).toFixed(2).replace(/\.00$/, '')} M`
              : minPrice > 0
                ? `Rp${Math.round(minPrice / 1_000_000)} Jt`
                : 'Sesuai Pricelist';
          return {
            cluster: `Cluster ${clusterName}`,
            badge: `${types.slice(0, 2).join(' / ') || 'Tipe Standar'} · Mulai ${minPriceText}`,
            specs: `LT ${ltText} / LB ${lbText} · ${list.length} Unit (${avail} Tersedia) · ${projectName}`,
          };
        });
        setDynamicSiteplanCards(cards);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [projectId, isThePark, projectName]);

  const handleInitKb = () => {
    if (isThePark) {
      setFacts(THE_PARK_KB_FACTS);
      savePersistedState(`devos_kb_facts_${projectId}`, THE_PARK_KB_FACTS);
      return;
    }
    void hydrateKbFromServer(true);
  };

  const [expandedFactId, setExpandedFactId] = useState<string | null>(null);
  const [activePicker, setActivePicker] = useState<null | 'category' | 'unit' | 'dp' | 'tenor'>(null);

  // Simulasi KPR & Siteplan State (mendukung opsi Lainnya / Custom)
  const [simUnitMode, setSimUnitMode] = useState<string>('0');
  const [customUnitPriceIdr, setCustomUnitPriceIdr] = useState<number>(850_000_000);
  const [simDpMode, setSimDpMode] = useState<string>('10');
  const [customDpPercent, setCustomDpPercent] = useState<number>(25);
  const [simTenorMode, setSimTenorMode] = useState<string>('15');
  const [customTenorYears, setCustomTenorYears] = useState<number>(12);
  const [simInterestRate, setSimInterestRate] = useState(6.5);

  const effectiveUnitCatalog = isThePark
    ? PLAYBOOK_UNIT_CATALOG
    : dynamicUnitCatalog.length > 0
      ? dynamicUnitCatalog
      : [{ label: `${projectName} - Tipe Standar`, priceKprIdr: 500_000_000 }];
  const isCustomUnit = simUnitMode === 'CUSTOM';
  const selectedSimUnit = !isCustomUnit
    ? effectiveUnitCatalog[Number(simUnitMode)] || effectiveUnitCatalog[0]
    : null;
  const simPrice = isCustomUnit
    ? Math.max(0, Number(customUnitPriceIdr) || 0)
    : selectedSimUnit!.priceKprIdr;
  const simDpPercent =
    simDpMode === 'CUSTOM'
      ? Math.max(0, Math.min(90, Number(customDpPercent) || 0))
      : Number(simDpMode);
  const simTenorYears =
    simTenorMode === 'CUSTOM'
      ? Math.max(1, Math.min(35, Number(customTenorYears) || 1))
      : Number(simTenorMode);
  const simDpAmount = Math.round((simPrice * simDpPercent) / 100);
  const simPlafon = Math.max(0, simPrice - simDpAmount);
  const monthlyRate = simInterestRate / 100 / 12;
  const totalMonths = simTenorYears * 12;
  const simMonthlyInstallment =
    monthlyRate > 0
      ? Math.round(
          (simPlafon * (monthlyRate * Math.pow(1 + monthlyRate, totalMonths))) /
            (Math.pow(1 + monthlyRate, totalMonths) - 1)
        )
      : Math.round(simPlafon / Math.max(1, totalMonths));
  const formatIdr = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  useEffect(() => {
    savePersistedState('devos_kb_tab', activeTab);
    if (syncUrlTab) {
      setQueryParam('tab', activeTab);
    }
  }, [activeTab, syncUrlTab]);

  useEffect(() => {
    savePersistedState('devos_kb_search', searchFact);
    savePersistedState('devos_kb_category', selectedCategory);
  }, [searchFact, selectedCategory]);

  const categories = [
    { key: 'semua', label: 'Semua Kategori' },
    { key: 'identitas', label: 'Identitas Proyek' },
    { key: 'lokasi_akses', label: 'Lokasi & Akses' },
    { key: 'tipe_harga', label: 'Tipe & Harga' },
    { key: 'spesifikasi_bangunan', label: 'Spesifikasi Teknis' },
    { key: 'skema_pembayaran_promo', label: 'Skema Bayar' },
    { key: 'legalitas', label: 'Legalitas' },
    { key: 'fasilitas_kawasan', label: 'Fasilitas Kawasan' },
  ];

  const filteredFacts = facts.filter(f => {
    const matchesCategory = selectedCategory === 'semua' || f.category === selectedCategory;
    const matchesSearch = f.key.toLowerCase().includes(searchFact.toLowerCase()) || 
                          f.value.toLowerCase().includes(searchFact.toLowerCase()) ||
                          f.source_citation.toLowerCase().includes(searchFact.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatFactKey = (rawKey: string) =>
    rawKey
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const categoryLabelMap: Record<string, string> = Object.fromEntries(
    categories.map((c) => [c.key, c.label])
  );

  const handlePrintProductCard = () => {
    const html = generateProductCardHtml();
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
    }
  };

  return (
    <div className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-xs mb-20 md:mb-0">
      {/* Top Header & Horizontal 2-Tab Controls (Mobile-First) */}
      <div className="p-4 sm:p-6 border-b border-warmborder bg-sandstone/30 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-terracotta text-[10px] sm:text-xs font-bold border border-amber-200 whitespace-nowrap">
                KB v1 · Fakta Terverifikasi
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-espresso mt-1 leading-snug">
              Knowledge Base Produk
            </h3>
            <p className="hidden sm:block text-xs text-warmmuted mt-0.5">
              Sumber Kebenaran Tunggal · Setiap klaim wajib membawa <code>fact_id</code> · Bebas rekayasa data
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrintProductCard}
            className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-warmborder text-espresso text-xs font-bold hover:bg-sandstone inline-flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
          >
            <Printer className="size-3.5 text-terracotta shrink-0" />
            <span className="sm:hidden">PDF</span>
            <span className="hidden sm:inline">Kartu Produk (PDF)</span>
          </button>
        </div>

        {/* Tab Horizontal Sejajar (Selalu Horizontal, Anti-Vertikal) */}
        <div className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 bg-sandstone rounded-xl border border-warmborder text-xs font-bold w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('facts')}
            className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-2 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'facts'
                ? 'bg-espresso text-white shadow-xs'
                : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <BookOpen className="size-3.5 shrink-0" />
            <span>Fakta Produk</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('unit_sim')}
            className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-2 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'unit_sim'
                ? 'bg-espresso text-white shadow-xs'
                : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <Calculator className="size-3.5 shrink-0" />
            <span>Siteplan &amp; KPR</span>
          </button>
        </div>
      </div>

      {/* TAB 2: SITEPLAN, DENAH & SIMULASI CICILAN KPR */}
      {activeTab === 'unit_sim' && (
        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Siteplan & Denah Klaster Proyek */}
          <div className="space-y-3">
            <h4 className="text-sm font-extrabold text-espresso flex items-center gap-2">
              <Home className="size-4 text-terracotta shrink-0" />
              <span>
                {isThePark
                  ? 'Siteplan & Denah Tipe Unit (35 Unit Boutique)'
                  : `Siteplan & Denah Tipe Unit (${dynamicUnitsCount} Unit ${projectName})`}
              </span>
            </h4>
            {!isThePark && dynamicSiteplanCards.length === 0 ? (
              <div className="p-4 rounded-2xl bg-sandstone/40 border border-warmborder text-xs text-warmmuted">
                Belum ada unit terdaftar untuk <strong className="text-espresso">{projectName}</strong>. Tambahkan unit di menu <strong>Stok Unit &amp; Harga</strong>.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {(isThePark
                  ? [
                      {
                        cluster: 'Cluster Nagoya (Jl. Tentara Pelajar)',
                        badge: 'Tipe 75/95/110 · Mulai Rp698 Jt',
                        specs: 'LT 63 m² / LB 75 m² · 2 Lantai Japandi Modern · 3 KT · 2 KM · Garasi Dalam · Lokasi Clubhouse (Kolam Renang, Gym, Mini Golf).',
                      },
                      {
                        cluster: 'Cluster Osaka (Koridor Jl. Jend. Sudirman)',
                        badge: 'Tipe 95/110 · Mulai Rp900 Jt',
                        specs: 'LT 90–110 m² / LB 95–110 m² · 2 Lantai Japandi Modern · Garasi Dalam · One-Gate RFID & Smart Door Lock.',
                      },
                      {
                        cluster: 'Cluster Tokyo (Koridor Jl. Jend. Sudirman)',
                        badge: 'Tipe 75/95 · Mulai Rp830 Jt',
                        specs: 'LT 90–125 m² / LB 75–95 m² · 2 Lantai Japandi Modern · Garasi Dalam · One-Gate RFID & Smart Door Lock.',
                      },
                    ]
                  : dynamicSiteplanCards
                ).map((c) => (
                  <div key={c.cluster} className="p-3.5 sm:p-4 rounded-2xl bg-sandstone/40 border border-warmborder space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-amber-100 text-terracotta text-[11px] font-extrabold">
                      {c.badge}
                    </span>
                    <p className="font-extrabold text-espresso">{c.cluster}</p>
                    <p className="text-warmmuted leading-relaxed">{c.specs}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Simulasi Cicilan KPR Interaktif */}
          <div className="p-4 sm:p-5 rounded-2xl bg-sandstone/50 border border-warmborder space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="size-4 text-terracotta shrink-0" />
              <h4 className="text-sm font-extrabold text-espresso">Simulator Angsuran KPR</h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-bold text-espresso mb-1">Pilih Tipe Unit</label>
                <button
                  type="button"
                  onClick={() => setActivePicker('unit')}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder bg-white font-semibold text-left flex items-center justify-between gap-2 cursor-pointer hover:border-terracotta"
                >
                  <span className="truncate text-espresso">
                    {isCustomUnit
                      ? `Lainnya (${formatIdr(simPrice)})`
                      : `${selectedSimUnit?.label} (${formatIdr(simPrice)})`}
                  </span>
                  <ChevronDown className="size-4 text-warmmuted shrink-0" />
                </button>
                {isCustomUnit && (
                  <div className="mt-2">
                    <label className="block text-[10px] font-bold text-terracotta mb-1">
                      Masukkan Harga Properti (Rp)
                    </label>
                    <input
                      type="number"
                      min={50_000_000}
                      step={5_000_000}
                      value={customUnitPriceIdr}
                      onChange={(e) => setCustomUnitPriceIdr(Number(e.target.value))}
                      placeholder="Contoh: 850000000"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-terracotta/60 bg-white font-semibold text-espresso focus:outline-none focus:border-terracotta"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:contents gap-2.5">
                <div>
                  <label className="block font-bold text-espresso mb-1">Uang Muka ({simDpPercent}%)</label>
                  <button
                    type="button"
                    onClick={() => setActivePicker('dp')}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder bg-white font-semibold text-left flex items-center justify-between gap-2 cursor-pointer hover:border-terracotta"
                  >
                    <span className="truncate text-espresso">
                      {simDpMode === 'CUSTOM' ? `Lainnya (${simDpPercent}%)` : `${simDpPercent}%`}
                    </span>
                    <ChevronDown className="size-4 text-warmmuted shrink-0" />
                  </button>
                  {simDpMode === 'CUSTOM' && (
                    <div className="mt-2">
                      <label className="block text-[10px] font-bold text-terracotta mb-1">
                        Persen DP (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        step={1}
                        value={customDpPercent}
                        onChange={(e) => setCustomDpPercent(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-terracotta/60 bg-white font-semibold text-espresso focus:outline-none focus:border-terracotta"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-espresso mb-1">Tenor Cicilan</label>
                  <button
                    type="button"
                    onClick={() => setActivePicker('tenor')}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder bg-white font-semibold text-left flex items-center justify-between gap-2 cursor-pointer hover:border-terracotta"
                  >
                    <span className="truncate text-espresso">
                      {simTenorMode === 'CUSTOM'
                        ? `Lainnya (${simTenorYears} Thn)`
                        : `${simTenorYears} Thn (${simTenorYears * 12} Bln)`}
                    </span>
                    <ChevronDown className="size-4 text-warmmuted shrink-0" />
                  </button>
                  {simTenorMode === 'CUSTOM' && (
                    <div className="mt-2">
                      <label className="block text-[10px] font-bold text-terracotta mb-1">
                        Tenor (Tahun)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={35}
                        step={1}
                        value={customTenorYears}
                        onChange={(e) => setCustomTenorYears(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-terracotta/60 bg-white font-semibold text-espresso focus:outline-none focus:border-terracotta"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-espresso mb-1">Estimasi Bunga (% / th)</label>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={15}
                  value={simInterestRate}
                  onChange={(e) => setSimInterestRate(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder bg-white font-semibold text-espresso focus:outline-none focus:border-terracotta"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-espresso text-white">
              <div className="col-span-2 sm:col-span-1 sm:order-3 pb-2.5 sm:pb-0 border-b sm:border-b-0 border-white/15">
                <span className="text-[11px] text-amber-300 block font-semibold">Estimasi Angsuran / Bulan</span>
                <strong className="text-xl sm:text-2xl font-extrabold text-amber-300 tabular-nums">
                  {formatIdr(simMonthlyInstallment)}
                </strong>
              </div>
              <div className="sm:order-1">
                <span className="text-[11px] text-white/70 block">Plafon Pinjaman KPR</span>
                <strong className="text-sm sm:text-base font-extrabold tabular-nums">{formatIdr(simPlafon)}</strong>
              </div>
              <div className="sm:order-2">
                <span className="text-[11px] text-white/70 block">Estimasi DP ({simDpPercent}%)</span>
                <strong className="text-sm sm:text-base font-extrabold tabular-nums">{formatIdr(simDpAmount)}</strong>
              </div>
            </div>

            <p className="text-[11px] text-warmmuted leading-relaxed">
              <strong>Disclaimer:</strong> Hasil simulasi merupakan estimasi indikatif dan bukan komitmen kredit final. Keputusan suku bunga dan persetujuan plafon pembiayaan sepenuhnya merupakan wewenang bank rekanan penyedia KPR.
            </p>
          </div>
        </div>
      )}

      {/* TAB 1: DAFTAR FAKTA PRODUK (LIST IDENTITAS -> KLIK UNTUK DETAIL, NOL SCROLL HORIZONTAL) */}
      {activeTab === 'facts' && (
        <div className="p-4 sm:p-6 space-y-4">
          {facts.length === 0 ? (
            <div className="p-8 sm:p-12 text-center rounded-3xl bg-sandstone/30 border border-dashed border-warmborder space-y-4 my-2">
              <div className="size-14 rounded-2xl bg-white border border-warmborder text-warmmuted grid place-items-center mx-auto shadow-2xs">
                <BookOpen className="size-7 text-warmmuted" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-espresso">Belum ada knowledge base</h3>
                <p className="text-xs text-warmmuted mt-1 max-w-md mx-auto leading-relaxed">
                  Fakta spesifikasi, cluster, harga, fasilitas kawasan, dan legalitas belum dikurasi untuk <strong>{projectName}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleInitKb}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-bold hover:bg-terracotta/90 cursor-pointer shadow-xs inline-flex items-center gap-2"
              >
                <Sparkles className="size-4" />
                <span>Buat Knowledge Base Proyek Ini</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchFact}
                    onChange={e => setSearchFact(e.target.value)}
                    placeholder="Cari fakta spesifikasi, harga, cluster, atau legalitas..."
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActivePicker('category')}
                  className="min-h-[44px] px-3.5 rounded-xl border border-warmborder text-xs bg-sandstone font-semibold text-espresso cursor-pointer w-full sm:w-56 flex items-center justify-between gap-2 hover:border-terracotta"
                >
                  <span className="truncate">{categoryLabelMap[selectedCategory] || 'Semua Kategori'}</span>
                  <ChevronDown className="size-4 text-warmmuted shrink-0" />
                </button>
              </div>

              <div className="border border-warmborder rounded-2xl overflow-hidden divide-y divide-warmborder bg-white">
                <div className="px-3.5 sm:px-4 py-2.5 bg-sandstone/60 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-warmmuted">
                  <span>Identitas Fakta ({filteredFacts.length})</span>
                  <span>Ketuk untuk Detail</span>
                </div>
                {filteredFacts.map(fact => {
                  const isOpen = expandedFactId === fact.fact_id;
                  return (
                    <div key={fact.fact_id} className="transition-colors">
                      <button
                        type="button"
                        onClick={() => setExpandedFactId(isOpen ? null : fact.fact_id)}
                        aria-expanded={isOpen}
                        className={`w-full min-h-[52px] px-3.5 sm:px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isOpen ? 'bg-amber-50/60' : 'hover:bg-sandstone/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 font-mono font-extrabold text-terracotta text-[10px] sm:text-[11px] shrink-0">
                            {fact.fact_id}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-extrabold text-espresso truncate">
                              {formatFactKey(fact.key)}
                            </p>
                            <span className="text-[10px] sm:text-[11px] font-semibold text-warmmuted block truncate">
                              {categoryLabelMap[fact.category] || fact.category}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-olive">
                            <CheckCircle2 className="size-3" />
                            {fact.status}
                          </span>
                          <ChevronDown
                            className={`size-4 text-warmmuted transition-transform duration-150 ${
                              isOpen ? 'rotate-180 text-terracotta' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-3.5 sm:px-4 pb-4 pt-1 bg-amber-50/40 border-t border-warmborder/60 space-y-2.5 text-xs">
                          <div className="p-3 rounded-xl bg-white border border-warmborder">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-warmmuted mb-1">
                              Nilai Faktual Resmi
                            </p>
                            <p className="text-espresso leading-relaxed font-medium">
                              {fact.value}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-warmmuted font-medium">
                              Sumber: <strong className="text-espresso">{fact.source_citation}</strong>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-olive">
                              <CheckCircle2 className="size-3" />
                              {fact.status}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Custom Bottom-Sheet / Pop-up Picker (Pengganti Select Bawaan Chrome) */}
      {activePicker && (
        <div
          className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActivePicker(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-warmborder shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-warmborder flex items-center justify-between gap-3">
              <h4 className="text-sm font-extrabold text-espresso">
                {activePicker === 'category'
                  ? 'Pilih Kategori Fakta'
                  : activePicker === 'unit'
                  ? 'Pilih Tipe Unit KPR'
                  : activePicker === 'dp'
                  ? 'Pilih Uang Muka (DP)'
                  : 'Pilih Tenor Cicilan'}
              </h4>
              <button
                type="button"
                onClick={() => setActivePicker(null)}
                className="size-9 rounded-xl bg-sandstone hover:bg-warmborder text-espresso grid place-items-center cursor-pointer"
                aria-label="Tutup pilihan"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-3 sm:p-4 max-h-[65dvh] overflow-y-auto space-y-1.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {activePicker === 'category' &&
                categories.map((c) => {
                  const active = selectedCategory === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(c.key);
                        setActivePicker(null);
                      }}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-espresso text-white border-espresso'
                          : 'bg-sandstone/50 hover:bg-sandstone text-espresso border-warmborder'
                      }`}
                    >
                      <span>{c.label}</span>
                      {active && <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}

              {activePicker === 'unit' && (
                <>
                  {effectiveUnitCatalog.map((u, idx) => {
                    const active = simUnitMode === String(idx);
                    return (
                      <button
                        key={u.label}
                        type="button"
                        onClick={() => {
                          setSimUnitMode(String(idx));
                          setActivePicker(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-espresso text-white border-espresso'
                            : 'bg-sandstone/50 hover:bg-sandstone text-espresso border-warmborder'
                        }`}
                      >
                        <span className="truncate">{u.label} · {formatIdr(u.priceKprIdr)}</span>
                        {active && <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setSimUnitMode('CUSTOM');
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                      simUnitMode === 'CUSTOM'
                        ? 'bg-terracotta text-white border-terracotta'
                        : 'bg-amber-50 hover:bg-amber-100 text-terracotta border-amber-200'
                    }`}
                  >
                    <span>Lainnya (Isi Harga Properti Sendiri...)</span>
                    {simUnitMode === 'CUSTOM' && <CheckCircle2 className="size-4 text-white shrink-0" />}
                  </button>
                </>
              )}

              {activePicker === 'dp' && (
                <>
                  {[10, 15, 20, 30].map((d) => {
                    const active = simDpMode === String(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSimDpMode(String(d));
                          setActivePicker(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-espresso text-white border-espresso'
                            : 'bg-sandstone/50 hover:bg-sandstone text-espresso border-warmborder'
                        }`}
                      >
                        <span>{d}% ({formatIdr(Math.round((simPrice * d) / 100))})</span>
                        {active && <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setSimDpMode('CUSTOM');
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                      simDpMode === 'CUSTOM'
                        ? 'bg-terracotta text-white border-terracotta'
                        : 'bg-amber-50 hover:bg-amber-100 text-terracotta border-amber-200'
                    }`}
                  >
                    <span>Lainnya (Isi Persentase DP Sendiri...)</span>
                    {simDpMode === 'CUSTOM' && <CheckCircle2 className="size-4 text-white shrink-0" />}
                  </button>
                </>
              )}

              {activePicker === 'tenor' && (
                <>
                  {[5, 10, 15, 20].map((t) => {
                    const active = simTenorMode === String(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSimTenorMode(String(t));
                          setActivePicker(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-espresso text-white border-espresso'
                            : 'bg-sandstone/50 hover:bg-sandstone text-espresso border-warmborder'
                        }`}
                      >
                        <span>{t} Tahun ({t * 12} Bulan)</span>
                        {active && <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setSimTenorMode('CUSTOM');
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                      simTenorMode === 'CUSTOM'
                        ? 'bg-terracotta text-white border-terracotta'
                        : 'bg-amber-50 hover:bg-amber-100 text-terracotta border-amber-200'
                    }`}
                  >
                    <span>Lainnya (Isi Tenor Tahun Sendiri...)</span>
                    {simTenorMode === 'CUSTOM' && <CheckCircle2 className="size-4 text-white shrink-0" />}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
