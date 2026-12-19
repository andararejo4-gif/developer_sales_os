// ============================================================================
// MARKET RESEARCH VIEWER COMPONENT - DEVELOPER SALES OS
// Warm Terracotta & Sandstone Design with Data-Driven SVG Infographics
// ============================================================================

import { useEffect, useState } from 'react';
import {
  Users,
  Compass,
  Building,
  PieChart,
  Download,
  RefreshCw,
  X,
  CheckCircle,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  getMarketResearchReport,
  regenerateMarketResearch,
} from '../lib/market-research/market-research-engine';
import { generateMarketResearchDocx } from '../lib/exporters/market-research-docx';
import {
  getQueryParam,
  setQueryParam,
  loadPersistedState,
  savePersistedState,
} from '../lib/navigation/router';
import type { MarketResearchReport, TargetPersona, RadiusDistanceMeters } from '../lib/market-research/types';
import type { CompanyProject } from '../lib/projects/projects-data';
import {
  canManageProjectStages,
  fetchProjectStageStates,
  generateProjectIntelligenceStages,
  saveProjectStageState,
} from '../lib/projects/project-stages';

type ResearchTab = 'personas' | 'facilities' | 'competitors' | 'market_share';
type FacilityCategoryFilter = 'all' | 'market' | 'education' | 'health' | 'transport' | 'lifestyle';
const VALID_RESEARCH_TABS: ResearchTab[] = ['personas', 'facilities', 'competitors', 'market_share'];

interface MarketResearchViewerProps {
  projectId?: string;
  projectName?: string;
  project?: CompanyProject;
  userRole?: string;
  isDemoMode?: boolean;
  variant?: 'modal' | 'page';
  onClose?: () => void;
}

const adaptReportToProject = (
  base: MarketResearchReport | null,
  projectName: string,
  project?: CompanyProject
): MarketResearchReport | null => {
  if (!base) return null;
  const tipe = project?.tipe || (/subsidi|flpp/i.test(projectName) ? 'Subsidi' : /menengah/i.test(projectName) ? 'Menengah' : 'Mewah');
  const isSubsidi = tipe === 'Subsidi';
  const isMenengah = tipe === 'Menengah';

  const adaptedPersonas: TargetPersona[] = isSubsidi
    ? base.personas.map((p, idx) => ({
        ...p,
        title: idx === 0 ? 'Pekerja Pabrik & Karyawan Swasta Lokal' : idx === 1 ? 'ASN Muda & Guru Honorer/PPPK' : 'Pasangan Muda Wirausaha Mikro',
        incomeRange: 'Rp 4 Juta – Rp 8 Juta / bln',
        currentResidence: `Kontrak / Kost di sekitar ${project?.lokasi || 'area proyek'}`,
        buyingMotivation: 'Cicilan KPR Subsidi FLPP tetap ±Rp 1 Jt/bln, lebih hemat daripada sewa rumah.',
        objections: ['Khawatir BI Checking / SLIK OJK & ketersediaan kuota FLPP'],
      }))
    : isMenengah
    ? base.personas.map((p, idx) => ({
        ...p,
        title: idx === 0 ? 'Keluarga Muda Profesional & Manajer Menengah' : idx === 1 ? 'ASN Golongan III & Pegawai BUMN' : 'Pengusaha UMKM Lokal',
        incomeRange: 'Rp 10 Juta – Rp 25 Juta / bln',
        currentResidence: `Rumah orang tua / sewa rumah di ${project?.lokasi || 'area sekitar'}`,
        buyingMotivation: 'Upgrade hunian keluarga dengan akses jalan utama & skema KPR / bertahap ringan.',
      }))
    : base.personas;

  return {
    ...base,
    personas: adaptedPersonas,
    marketShare: {
      ...base.marketShare,
      slices: base.marketShare.slices.map((s) =>
        s.isOurProject
          ? {
              ...s,
              name: projectName,
              unitsAvailable: project?.unitTersedia ?? project?.totalUnit ?? s.unitsAvailable,
            }
          : s
      ),
      priceBenchmarks: base.marketShare.priceBenchmarks.map((bm) =>
        bm.isOurProject
          ? {
              ...bm,
              propertyName: projectName,
              pricePerM2: isSubsidi ? 3_100_000 : isMenengah ? 6_200_000 : bm.pricePerM2,
            }
          : bm
      ),
    },
  };
};

export function MarketResearchViewer({
  projectId = 'proj-the-park-01',
  projectName = 'The Park Townhouse Sukoharjo',
  project,
  userRole = 'DIREKSI',
  isDemoMode = false,
  variant = 'modal',
  onClose,
}: MarketResearchViewerProps) {
  const [report, setReport] = useState<MarketResearchReport | null>(() => {
    const raw = getMarketResearchReport({ projectId, isDemoMode });
    return adaptReportToProject(raw, projectName, project);
  });

  useEffect(() => {
    const raw = getMarketResearchReport({ projectId, isDemoMode });
    setReport(adaptReportToProject(raw, projectName, project));
  }, [projectId, projectName, project, isDemoMode]);

  useEffect(() => {
    let cancelled = false;
    const isPark = projectId === 'the-park-sukoharjo' || projectId === 'proj-the-park-01';
    fetchProjectStageStates(projectId).then(async (states) => {
      if (cancelled) return;
      const state = states?.find((s) => s.stageKey === 'riset_pasar');
      const stored = (state?.payload as { report?: MarketResearchReport } | undefined)?.report;
      const isStalePark =
        !isPark &&
        stored &&
        /Solo Baru Emerald|Baki Harmoni|Puri Grogol/i.test(JSON.stringify(stored.competitors || []));
      if (stored && !isStalePark) {
        setReport(adaptReportToProject(stored, projectName, project));
        return;
      }
      if (!isPark && canManageProjectStages(userRole)) {
        setIsRegenerating(true);
        try {
          const gen = await generateProjectIntelligenceStages(projectId, ['riset_pasar']);
          if (!cancelled && gen.ok && gen.risetPasar?.report) {
            const adapted = adaptReportToProject(gen.risetPasar.report as MarketResearchReport, projectName, project);
            if (adapted) setReport(adapted);
          }
        } finally {
          if (!cancelled) setIsRegenerating(false);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [projectId, projectName, project, userRole]);

  const [activeTab, setActiveTab] = useState<ResearchTab>(() => {
    const urlTab = variant === 'page' ? getQueryParam('tab') : null;
    if (urlTab && VALID_RESEARCH_TABS.includes(urlTab as ResearchTab)) {
      return urlTab as ResearchTab;
    }
    return loadPersistedState<ResearchTab>(`devos_research_tab_${projectId}`, 'personas');
  });
  const [selectedPersona, setSelectedPersona] = useState<TargetPersona | null>(() => {
    if (report && report.personas && report.personas.length > 0) return report.personas[0];
    return null;
  });

  useEffect(() => {
    if (report && report.personas && report.personas.length > 0) {
      setSelectedPersona(report.personas[0]);
    } else {
      setSelectedPersona(null);
    }
  }, [report]);

  const [selectedRadiusRing, setSelectedRadiusRing] = useState<number | 'all'>(() =>
    loadPersistedState<number | 'all'>(`devos_research_radius_${projectId}`, 'all')
  );
  const [selectedFacilityFunc, setSelectedFacilityFunc] = useState<FacilityCategoryFilter>('all');
  const [isExporting, setIsExporting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    savePersistedState(`devos_research_tab_${projectId}`, activeTab);
    if (variant === 'page') {
      setQueryParam('tab', activeTab);
    }
  }, [activeTab, projectId, variant]);

  useEffect(() => {
    savePersistedState(`devos_research_radius_${projectId}`, selectedRadiusRing);
  }, [selectedRadiusRing, projectId]);

  const canRegenerate = canManageProjectStages(userRole);

  const handleRegenerate = async () => {
    if (!canRegenerate) {
      setToastMessage('Akses ditolak: Hanya SM, ADMIN, dan DIREKSI yang dapat memperbarui riset.');
      return;
    }
    setIsRegenerating(true);
    try {
      const gen = await generateProjectIntelligenceStages(projectId, ['riset_pasar']);
      if (gen.ok && gen.risetPasar?.report) {
        const updated = adaptReportToProject(gen.risetPasar.report as MarketResearchReport, projectName, project);
        if (updated) {
          setReport(updated);
          if (updated.personas.length > 0) {
            setSelectedPersona(updated.personas[0]);
          }
          setToastMessage(
            `Riset Pasar diperbarui ke v${updated.version} (${gen.poisCount || 0} fasilitas sekitar GPS proyek)!`,
          );
        }
      } else {
        const updated = regenerateMarketResearch(projectId, projectName, userRole);
        const adapted = adaptReportToProject(updated, projectName, project) || updated;
        setReport(adapted);
        void saveProjectStageState(projectId, 'riset_pasar', {
          status: 'COMPLETED',
          payload: { report: adapted },
        });
        if (adapted.personas.length > 0) {
          setSelectedPersona(adapted.personas[0]);
        }
        setToastMessage(`Riset Pasar diperbarui ke Versi ${adapted.version}!`);
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setToastMessage(err.message);
      } else {
        setToastMessage('Gagal memperbarui riset.');
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleExportDocx = async () => {
    if (!report) return;
    setIsExporting(true);
    try {
      const blob = await generateMarketResearchDocx(report);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Riset_Pasar_${projectName.replace(/\s+/g, '_')}_v${report.version}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setToastMessage('Dokumen DOCX Riset Pasar berhasil diunduh (Bersih dari token)');
    } catch {
      setToastMessage('Gagal mengunduh DOCX');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const matchesFacilityFunc = (cat: string, name: string, fn: FacilityCategoryFilter): boolean => {
    if (fn === 'all') return true;
    const text = `${cat} ${name}`.toLowerCase();
    if (fn === 'market') return /pasar|mall|minimarket|indomaret|alfamart|supermarket|pusat belanja|plaza/.test(text);
    if (fn === 'education') return /sekolah|sd|smp|sma|smk|universitas|kampus|pendidikan|pondok/.test(text);
    if (fn === 'health') return /rs|rumah sakit|klinik|puskesmas|dokter|kesehatan|apotek/.test(text);
    if (fn === 'transport') return /stasiun|terminal|bandara|tol|gerbang|transportasi|halte/.test(text);
    if (fn === 'lifestyle') return /gym|karaoke|bar|club|kafe|cafe|resto|kuliner|skincare|taman|rekreasi|olahraga|lifestyle/.test(text);
    return true;
  };

  const filteredFacilities = report
    ? report.facilities.filter((f) => {
        const okRadius =
          selectedRadiusRing === 'all' || f.radiusRing <= (selectedRadiusRing as RadiusDistanceMeters);
        return okRadius && matchesFacilityFunc(f.category, f.name, selectedFacilityFunc);
      })
    : [];

  const filteredCompetitors = report
    ? selectedRadiusRing === 'all'
      ? report.competitors
      : report.competitors.filter((c) => c.radiusRing <= (selectedRadiusRing as RadiusDistanceMeters))
    : [];

  const outerClass =
    variant === 'page'
      ? 'w-full'
      : 'fixed inset-0 z-50 overflow-y-auto bg-espresso/70 backdrop-blur-sm flex justify-center p-3 md:p-6 animate-in fade-in duration-200';
  const cardClass =
    variant === 'page'
      ? 'bg-white rounded-2xl border border-warmborder w-full flex flex-col overflow-hidden shadow-xs'
      : 'bg-white rounded-3xl shadow-2xl border border-warmborder w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden';

  return (
    <div className={outerClass}>
      <div className={cardClass}>
        {/* Header (Mobile-first stacking agar judul & tombol tidak berjejalan) */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 bg-sandstone/60 border-b border-warmborder flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="size-10 sm:size-11 rounded-2xl bg-terracotta text-white flex items-center justify-center shadow-sm shrink-0">
              <Compass className="size-5 sm:size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-xl font-extrabold text-espresso tracking-tight leading-snug">
                  Riset Pasar &amp; Analisis Kompetisi
                </h2>
                {report && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-terracotta/10 text-terracotta border border-terracotta/20 shrink-0">
                    v{report.version}
                  </span>
                )}
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                    Mode Cuplikan 25% (Demo)
                  </span>
                )}
              </div>
              <p className="text-xs text-warmmuted mt-0.5 leading-relaxed">
                {report?.projectName || projectName} · Radius 500m s.d 25km · {project?.lokasi || 'Area Proyek'}
              </p>
            </div>
            {variant === 'modal' && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Riset Pasar"
                className="sm:hidden size-10 rounded-xl hover:bg-sandstone text-warmmuted hover:text-espresso flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="size-5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canRegenerate && (
              <button
                onClick={handleRegenerate}
                disabled={isRegenerating}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-warmborder text-espresso hover:bg-sandstone flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`size-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                <span>{isRegenerating ? 'Meriset Ulang...' : 'Regenerate'}</span>
              </button>
            )}

            <button
              onClick={handleExportDocx}
              disabled={isExporting}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-terracotta text-white hover:bg-terracotta/90 flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="size-3.5 shrink-0" />
              <span>{isExporting ? 'Mengekspor...' : 'Ekspor DOCX'}</span>
            </button>

            <button
              onClick={handlePrintPdf}
              className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold bg-sandstone hover:bg-warmborder text-espresso items-center gap-1 transition-colors cursor-pointer hidden md:flex whitespace-nowrap"
            >
              <ExternalLink className="size-3.5" />
              <span>Cetak PDF</span>
            </button>

            {variant === 'modal' && onClose && (
              <button
                onClick={onClose}
                aria-label="Tutup Riset Pasar"
                className="hidden sm:flex size-9 rounded-xl hover:bg-sandstone text-warmmuted hover:text-espresso items-center justify-center transition-colors cursor-pointer ml-1"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-warmborder px-4 sm:px-6 bg-white gap-1 sm:gap-2 overflow-x-auto no-scrollbar snap-x shrink-0">
          <button
            onClick={() => setActiveTab('personas')}
            className={`min-h-[44px] py-3 px-3.5 sm:px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 snap-start ${
              activeTab === 'personas'
                ? 'border-terracotta text-terracotta'
                : 'border-transparent text-warmmuted hover:text-espresso'
            }`}
          >
            <Users className="size-4 shrink-0" />
            <span>5 Persona Target ({report?.personas?.length || 0})</span>
          </button>
          <button
            onClick={() => setActiveTab('facilities')}
            className={`min-h-[44px] py-3 px-3.5 sm:px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 snap-start ${
              activeTab === 'facilities'
                ? 'border-terracotta text-terracotta'
                : 'border-transparent text-warmmuted hover:text-espresso'
            }`}
          >
            <Compass className="size-4 shrink-0" />
            <span>Fasilitas Publik ({report?.facilities?.length || 0})</span>
          </button>
          <button
            onClick={() => setActiveTab('competitors')}
            className={`min-h-[44px] py-3 px-3.5 sm:px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 snap-start ${
              activeTab === 'competitors'
                ? 'border-terracotta text-terracotta'
                : 'border-transparent text-warmmuted hover:text-espresso'
            }`}
          >
            <Building className="size-4 shrink-0" />
            <span>Kompetitor ({report?.competitors?.length || 0})</span>
          </button>
          <button
            onClick={() => setActiveTab('market_share')}
            className={`min-h-[44px] py-3 px-3.5 sm:px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 snap-start ${
              activeTab === 'market_share'
                ? 'border-terracotta text-terracotta'
                : 'border-transparent text-warmmuted hover:text-espresso'
            }`}
          >
            <PieChart className="size-4 shrink-0" />
            <span>Pangsa Pasar (SVG)</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-sandstone">
          {!report ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-dashed border-warmborder space-y-4 my-4">
              <div className="size-16 rounded-2xl bg-sandstone text-warmmuted grid place-items-center mx-auto">
                <Compass className="size-8 text-warmmuted" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-espresso">Belum ada riset pasar</h3>
                <p className="text-xs text-warmmuted mt-1 max-w-md mx-auto leading-relaxed">
                  Riset pasar dalam radius 25km (5 persona target, fasilitas publik, dan peta kompetitor) belum dibuat untuk <strong>{projectName}</strong>.
                </p>
              </div>
              {canRegenerate && (
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={isRegenerating}
                  className="px-4 py-2.5 rounded-xl bg-terracotta text-white text-xs font-bold hover:bg-terracotta/90 cursor-pointer shadow-xs inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="size-4" />
                  <span>{isRegenerating ? 'Membuat Riset...' : 'Buat Riset Pasar Proyek Ini'}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* TAB 1: PERSONAS */}
              {activeTab === 'personas' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Persona List Selector */}
                  <div className="lg:col-span-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-warmmuted mb-3">
                      Pilih Profil Persona ({report.personas.length} Terdefinisi)
                    </p>
                    {report.personas.map((persona, index) => {
                      const isSelected = selectedPersona?.id === persona.id;
                      return (
                        <button
                          key={persona.id}
                          onClick={() => setSelectedPersona(persona)}
                          className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                            isSelected
                              ? 'bg-white border-terracotta shadow-md shadow-terracotta/5'
                              : 'bg-white/70 border-warmborder hover:bg-white hover:border-warmmuted/50'
                          }`}
                        >
                          <div
                            className={`size-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSelected ? 'bg-terracotta text-white' : 'bg-sandstone text-espresso'
                            }`}
                          >
                            P{index + 1}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-espresso leading-snug truncate">
                              {persona.name}
                            </p>
                            <p className="text-[11px] text-warmmuted truncate mt-0.5">
                              {persona.demographics.ageRange} · {persona.demographics.monthlyIncome}
                            </p>
                          </div>
                        </button>
                      );
                    })}

                    {isDemoMode && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 mt-4">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertCircle className="size-4 text-amber-700" />
                      Cuplikan Demo 25%
                    </p>
                    <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                      Akun demo menampilkan 1 dari 5 persona target lengkap. Tingkatkan ke paket berbayar untuk membuka seluruh profil persona dan ekspor tak terbatas.
                    </p>
                  </div>
                )}
              </div>

              {/* Persona Details Drawer */}
              <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-warmborder shadow-sm space-y-6">
                {selectedPersona ? (
                  <>
                    <div className="border-b border-warmborder pb-4 space-y-2">
                      <div className="flex flex-col items-start gap-1.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECFDF3] dark:bg-[#163423] text-[#15803D] dark:text-[#86EFAC] border border-[#16A34A]/25 dark:border-[#86EFAC]/30 text-[10px] font-extrabold uppercase tracking-wider">
                          {selectedPersona.code}
                        </span>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#4F6B59] dark:text-[#9BB6A4] leading-snug">
                          {selectedPersona.subtitle}
                        </p>
                      </div>
                      <h3 className="se-display text-xl font-extrabold text-[#0E291A] dark:text-[#EEF7F0] leading-tight">
                        {selectedPersona.name}
                      </h3>
                    </div>

                    {/* Demographics Card */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-4 rounded-2xl bg-sandstone/50 border border-warmborder">
                      <div>
                        <span className="text-[11px] text-warmmuted block">Usia & Status</span>
                        <span className="text-xs font-bold text-espresso">{selectedPersona.demographics.ageRange}</span>
                        <span className="text-[11px] text-warmmuted block mt-0.5">{selectedPersona.demographics.householdType}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-warmmuted block">Estimasi Penghasilan</span>
                        <span className="text-xs font-bold text-olive">{selectedPersona.demographics.monthlyIncome}</span>
                      </div>
                      <div className="col-span-2 md:col-span-1">
                        <span className="text-[11px] text-warmmuted block">Domisili Saat Ini</span>
                        <span className="text-xs font-medium text-espresso">{selectedPersona.demographics.currentResidence}</span>
                      </div>
                      <div className="col-span-2 md:col-span-3 pt-2 border-t border-warmborder/60">
                        <span className="text-[11px] text-warmmuted block mb-1">Profesi Khas:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedPersona.demographics.profession.map((prof, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded-lg bg-white border border-warmborder text-[11px] text-espresso font-medium">
                              {prof}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Needs & Pain Points */}
                    <div>
                      <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-terracotta" />
                        Kebutuhan Utama & Masalah yang Dihadapi (Needs & Pains)
                      </h4>
                      <ul className="space-y-1.5">
                        {selectedPersona.needsAndPains.map((item, idx) => (
                          <li key={idx} className="text-xs text-espresso flex items-start gap-2 bg-amber-50/50 p-2.5 rounded-xl border border-amber-100">
                            <CheckCircle className="size-3.5 text-terracotta shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Objections & Solutions */}
                    <div>
                      <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-rose-500" />
                        Keberatan Umum & Keraguan Konsumen (Common Objections)
                      </h4>
                      <ul className="space-y-1.5">
                        {selectedPersona.commonObjections.map((item, idx) => (
                          <li key={idx} className="text-xs text-espresso italic bg-rose-50/50 p-2.5 rounded-xl border border-rose-100">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Preferred Channels & Buying Triggers */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl bg-white border border-warmborder">
                        <h5 className="text-xs font-bold text-espresso mb-2">Kanal Penjualan Paling Efektif</h5>
                        <ul className="space-y-1 text-xs text-warmmuted">
                          {selectedPersona.preferredChannels.map((c, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <span className="size-1.5 rounded-full bg-terracotta" />
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-2xl bg-white border border-warmborder">
                        <h5 className="text-xs font-bold text-espresso mb-2">Pemicu Keputusan Beli (Triggers)</h5>
                        <ul className="space-y-1 text-xs text-warmmuted">
                          {selectedPersona.buyingTriggers.map((t, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <span className="size-1.5 rounded-full bg-olive" />
                              <span className="text-espresso font-medium">{t}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Citation of KB Facts */}
                    <div className="pt-2 border-t border-warmborder flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-warmmuted flex items-center gap-1">
                        <ShieldCheck className="size-3.5 text-olive" />
                        Terverifikasi Fakta Knowledge Base:
                      </span>
                      {selectedPersona.relevantFactIds.map((fid) => (
                        <span key={fid} className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-sandstone text-espresso border border-warmborder">
                          {fid}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 text-warmmuted text-sm">
                    Pilih profil persona di samping untuk melihat rincian.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: FACILITIES */}
          {activeTab === 'facilities' && (
            <div className="space-y-4">
              <div className="space-y-2.5 bg-white p-4 rounded-2xl border border-warmborder">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-espresso">Filter Cincin Radius dari Lokasi Proyek:</span>
                  <div className="flex flex-wrap gap-1">
                    {(['all', 500, 1000, 2000, 3000, 5000, 10000, 15000, 20000, 25000] as (number | 'all')[]).map((r) => (
                      <button
                        key={String(r)}
                        onClick={() => setSelectedRadiusRing(r)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          selectedRadiusRing === r
                            ? 'bg-terracotta text-white shadow-sm'
                            : 'bg-sandstone text-warmmuted hover:text-espresso'
                        }`}
                      >
                        {r === 'all' ? 'Semua Ring' : r >= 1000 ? `${r / 1000} km` : `${r} m`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-warmborder/60">
                  <span className="text-xs font-bold text-espresso">Filter Fungsi Fasilitas Publik:</span>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', label: 'Semua Fungsi' },
                        { id: 'market', label: 'Pasar / Minimarket' },
                        { id: 'education', label: 'Pendidikan' },
                        { id: 'health', label: 'Kesehatan (RS/Klinik)' },
                        { id: 'transport', label: 'Transportasi Massal' },
                        { id: 'lifestyle', label: 'Lifestyle / Kuliner' },
                      ] as const
                    ).map((fn) => (
                      <button
                        key={fn.id}
                        type="button"
                        onClick={() => setSelectedFacilityFunc(fn.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          selectedFacilityFunc === fn.id
                            ? 'bg-espresso text-white shadow-sm'
                            : 'bg-sandstone text-warmmuted hover:text-espresso'
                        }`}
                      >
                        {fn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFacilities.map((fac) => (
                  <div key={fac.id} className="bg-white rounded-2xl p-4 border border-warmborder shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-terracotta border border-amber-200">
                          Ring {fac.radiusRing >= 1000 ? `${fac.radiusRing / 1000} km` : `${fac.radiusRing} m`}
                        </span>
                        <span className="text-xs font-bold text-olive">± {fac.driveTimeMinutes} mnt</span>
                      </div>
                      <h4 className="text-xs font-bold text-espresso leading-snug">{fac.name}</h4>
                      <p className="text-[11px] text-warmmuted mt-1">{fac.category}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-warmborder/60 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-espresso">Jarak: {fac.distanceKmFormatted}</span>
                      <span className="text-warmmuted text-[10px] italic truncate max-w-[150px]">{fac.citation}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: COMPETITORS */}
          {activeTab === 'competitors' && (
            <div className="space-y-4">
              {/* Review Singkat Proyek Aktif */}
              <div className="bg-white rounded-2xl p-4 border border-warmborder shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-terracotta">
                    Profil Proyek Kita (Benchmark Utama)
                  </span>
                  <h4 className="text-sm font-extrabold text-espresso">{projectName}</h4>
                  <p className="text-xs text-warmmuted">
                    Tipe: <strong>{project?.tipe || 'Mewah'}</strong> · Lokasi: <strong>{project?.lokasi || '-'}</strong> · Total: <strong>{project?.totalUnit ?? 30} Unit</strong>
                  </p>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-terracotta">
                  {project?.kisaranHarga || 'Sesuai Pricelist'}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(filteredCompetitors.length > 0 ? filteredCompetitors : report.competitors).map((comp) => {
                  const strengthsList =
                    comp.strengths.length > 1
                      ? comp.strengths
                      : [...comp.strengths, `Akses radius ${comp.distanceKm} km dari pusat aktivitas`];
                  const weaknessesList =
                    comp.weaknesses.length > 1
                      ? comp.weaknesses
                      : [...comp.weaknesses, `Fleksibilitas skema bayar & layanan purna jual terbatas`];
                  return (
                  <div key={comp.id} className="bg-white rounded-3xl p-5 border border-warmborder shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-terracotta uppercase tracking-wider">
                          Radius {comp.distanceKm} km · {comp.developer}
                        </span>
                        {comp.isDemoVerified ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-olive">
                            Terverifikasi
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            DEMO
                          </span>
                        )}
                      </div>
                      <h4 className="text-base font-extrabold text-espresso mt-1">{comp.name}</h4>
                      <p className="text-xs font-bold text-olive mt-0.5">{comp.priceRange}</p>

                      <div className="mt-4 space-y-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-sandstone/50 border border-warmborder">
                          <span className="font-bold text-espresso block mb-1">Kelebihan Kompetitor ({strengthsList.length}):</span>
                          <ul className="list-disc pl-4 space-y-0.5 text-warmmuted">
                            {strengthsList.map((st, idx) => (
                              <li key={idx}>{st}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-2.5 rounded-xl bg-rose-50/50 border border-rose-100">
                          <span className="font-bold text-rose-800 block mb-1">Kelemahan Kompetitor ({weaknessesList.length}):</span>
                          <ul className="list-disc pl-4 space-y-0.5 text-rose-700">
                            {weaknessesList.map((wk, idx) => (
                              <li key={idx}>{wk}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-terracotta/30">
                      <span className="text-[11px] font-extrabold text-terracotta uppercase tracking-wider block">
                        Keunggulan Menang {projectName}:
                      </span>
                      <p className="text-xs font-bold text-espresso mt-1 leading-snug">
                        {comp.theParkAdvantage.replace(/The Park Townhouse|The Park/g, projectName)}
                      </p>
                      <span className="text-[10px] font-mono font-bold text-warmmuted mt-1 block">
                        Sitasi: {comp.advantageFactId}
                      </span>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: MARKET SHARE & DATA-DRIVEN SVG */}
          {activeTab === 'market_share' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* SVG Donut Chart */}
              <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-warmborder shadow-sm flex flex-col items-center justify-center">
                <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider mb-4">
                  Estimasi Pangsa Pasar Unit Baru · {project?.lokasi || projectName}
                </h4>

                {/* SVG Visual */}
                <div className="relative my-2">
                  <svg viewBox="0 0 220 220" className="w-56 h-56 -rotate-90">
                    {(() => {
                      const radius = 80;
                      const strokeWidth = 32;
                      const circ = 2 * Math.PI * radius;
                      let acc = 0;
                      return report.marketShare.slices.map((slice, i) => {
                        const dash = `${(slice.sharePercent / 100) * circ} ${circ}`;
                        const offset = -((acc / 100) * circ);
                        acc += slice.sharePercent;
                        return (
                          <circle
                            key={i}
                            cx="110"
                            cy="110"
                            r={radius}
                            fill="transparent"
                            stroke={slice.colorHex}
                            strokeWidth={strokeWidth}
                            strokeDasharray={dash}
                            strokeDashoffset={offset}
                            className="transition-all hover:opacity-80"
                          />
                        );
                      });
                    })()}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                    <span className="text-2xl font-black text-espresso">{report.marketShare.slices[0]?.sharePercent}%</span>
                    <span className="text-[10px] font-bold text-warmmuted uppercase truncate max-w-[110px]">
                      {projectName}
                    </span>
                  </div>
                </div>

                {/* Legend */}
                <div className="w-full space-y-2 mt-4">
                  {report.marketShare.slices.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs p-2 rounded-xl bg-sandstone/40 border border-warmborder/50">
                      <div className="flex items-center gap-2">
                        <span className="size-3 rounded-full shrink-0" style={{ backgroundColor: s.colorHex }} />
                        <span className={`font-semibold ${s.isOurProject ? 'text-terracotta font-bold' : 'text-espresso'}`}>
                          {s.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-warmmuted text-[11px]">{s.unitsAvailable} Unit</span>
                        <span className="font-extrabold text-espresso w-12 text-right">{s.sharePercent}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Price Benchmark Bar Chart */}
              <div className="lg:col-span-6 bg-white rounded-3xl p-6 border border-warmborder shadow-sm flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider mb-2">
                    Perbandingan Harga per m² (Benchmark)
                  </h4>
                  <p className="text-xs text-warmmuted mb-4">
                    {project?.tipe === 'Subsidi'
                      ? `${projectName} menyasar segmen Subsidi FLPP (${project?.kisaranHarga || '≤Rp 166 Jt'}) dengan fokus volume serapan tinggi & cicilan terjangkau.`
                      : project?.tipe === 'Menengah'
                      ? `${projectName} menempati segmen komersil menengah (${project?.kisaranHarga || 'Rp 450–700 Jt'}) dengan keseimbangan harga dan aksesibilitas kawasan.`
                      : `${projectName} bersaing di segmen ${project?.tipe || 'hunian berkualitas'} (${project?.kisaranHarga || 'kompetitif'}) berdasarkan perbandingan harga per m² area sekitar.`}
                  </p>

                  <div className="space-y-3">
                    {report.marketShare.priceBenchmarks.map((bm, i) => {
                      const maxPrice = 13000000;
                      const pct = Math.round((bm.pricePerM2 / maxPrice) * 100);
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className={`font-bold ${bm.isOurProject ? 'text-terracotta' : 'text-espresso'}`}>
                              {bm.propertyName} {bm.isOurProject && '★'}
                            </span>
                            <span className="font-mono font-bold text-espresso">
                              Rp {(bm.pricePerM2 / 1000000).toFixed(1)} Jt/m²
                            </span>
                          </div>
                          <div className="w-full h-3 rounded-full bg-sandstone overflow-hidden border border-warmborder/50">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                bm.isOurProject ? 'bg-terracotta' : 'bg-espresso/60'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 p-4 rounded-2xl bg-amber-50/70 border border-terracotta/20 text-xs text-espresso leading-relaxed">
                  <span className="font-bold text-terracotta block mb-1">Kesimpulan Posisi Pasar ({projectName}):</span>
                  {project?.tipe === 'Subsidi'
                    ? `${projectName} berada di segmen Rumah Subsidi FLPP (${project?.kisaranHarga || '±Rp 166 Jt'}) dengan fokus volume serapan MBR, akad cepat, dan efisiensi biaya pematangan.`
                    : project?.tipe === 'Menengah'
                    ? `${projectName} menempati segmen Komersil Menengah (${project?.kisaranHarga || 'Rp 450–700 Jt'}) yang bersaing di value-for-money akses & skema bertahap.`
                    : report.marketShare.competitiveEdgeSummary.replace(/The Park Townhouse|The Park/g, projectName)}
                </div>
              </div>

              {/* Analisa Kondisi Lahan & Appraisal (Multi-Tenant, Terisolasi per Tenant) */}
              <div className="lg:col-span-12 bg-white rounded-3xl p-5 sm:p-6 border border-warmborder shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider">
                      Analisa Kondisi Fisik Lokasi &amp; Appraisal Lahan ({projectName})
                    </h4>
                    <p className="text-[11px] text-warmmuted">
                      Estimasi pematangan lahan, appraisal harga tanah/m², dan kesiapan legalitas untuk negosiasi akuisisi.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-sandstone text-[11px] font-bold text-espresso">
                    Tipe: {project?.tipe || 'Mewah'}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-sandstone/40 border border-warmborder space-y-1">
                    <span className="font-bold text-terracotta block">1. Kebutuhan Pematangan Lahan</span>
                    <p className="font-semibold text-espresso">{project?.elevasiLahan || 'Rata / Sejajar jalan utama'}</p>
                    <p className="text-[11px] text-warmmuted">
                      {/urugan|rendah|sawah|rawa/i.test(project?.elevasiLahan || '')
                        ? 'Perlu RAB urugan/pemadatan tanah & drainase keliling sebelum cut-and-fill kavling.'
                        : /bukit|cut/i.test(project?.elevasiLahan || '')
                        ? 'Perlu pekerjaan cut & fill terasering serta dinding penahan tanah (talud).'
                        : 'Topografi relatif siap bangun; biaya pematangan lahan & pembersihan minimal.'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-sandstone/40 border border-warmborder space-y-1">
                    <span className="font-bold text-olive block">2. Appraisal Harga Lahan &amp; Akses</span>
                    <p className="font-semibold text-espresso">{project?.aksesJalan || 'Aspal 2 lajur (lebar >= 6m)'}</p>
                    <p className="text-[11px] text-warmmuted">
                      Estimasi pagu negosiasi lahan mentah:{' '}
                      <strong>
                        {project?.tipe === 'Subsidi'
                          ? 'Rp 350 rb – Rp 700 rb/m²'
                          : project?.tipe === 'Menengah'
                          ? 'Rp 900 rb – Rp 1,8 Jt/m²'
                          : 'Rp 2,0 Jt – Rp 4,0 Jt/m²'}
                      </strong>{' '}
                      (menyesuaikan kelas jalan &amp; NJOP setempat).
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-sandstone/40 border border-warmborder space-y-1">
                    <span className="font-bold text-espresso block">3. Kondisi Legal Tanah</span>
                    <p className="font-semibold text-espresso">{project?.kondisiLegal || 'SHM Induk / Clear & Clean'}</p>
                    <p className="text-[11px] text-warmmuted">
                      {/letter c|girik/i.test(project?.kondisiLegal || '')
                        ? 'Perlu waktu & anggaran konversi sertifikat induk + pengukuran BPN sebelum akad KPR.'
                        : 'Siap proses pemecahan kavling, PBG/IMB, dan kerjasama PKS perbankan.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
          </>
          )}
        </div>

        {/* Toast */}
        {toastMessage && (
          <div className="px-6 py-2.5 bg-espresso text-white text-xs font-medium flex items-center justify-between animate-in slide-in-from-bottom-2 shrink-0">
            <span>{toastMessage}</span>
            <button onClick={() => setToastMessage(null)} className="text-amber-400 font-bold hover:underline">
              Tutup
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
