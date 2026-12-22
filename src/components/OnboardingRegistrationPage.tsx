import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { LoveLetterPoint } from '../lib/love-letter/points-data';

type PlanCode = 'gold' | 'platinum' | 'diamond';

interface ExtractedUnitRow {
  unit: string;
  tipe: string;
  lt: number;
  lb: number;
  keras: number | null;
  tempo24: number | null;
  kpr: number | null;
  status: 'terverifikasi' | 'perlu dicek';
}

interface OnboardingRegistrationPageProps {
  initialPlan?: PlanCode;
}

const ONBOARDING_DRAFT_KEY = 'dsos_onboarding_draft_v1';

const PLAN_PRICE_IDR: Record<PlanCode, number> = {
  gold: 4_900_000,
  platinum: 9_900_000,
  diamond: 19_900_000,
};

const PLAN_BASE_SEATS: Record<PlanCode, number> = {
  gold: 5,
  platinum: 20,
  diamond: 9999,
};

const PLAN_MAX_EXTRA_SEATS: Record<PlanCode, number> = {
  gold: 15,
  platinum: 20,
  diamond: 0,
};

const SEAT_ADDON_PRICE_PER_3M = 234_000;

function formatRp(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

const PLAN_CATALOG: Record<
  PlanCode,
  { name: string; price: string; period: string; aic: string; summary: string }
> = {
  gold: {
    name: 'Gold',
    price: 'Rp 4.900.000',
    period: '/ 3 bulan',
    aic: '2.500 AIC',
    summary: '1 Proyek · Tim sales inti · OCR & Surat Cinta',
  },
  platinum: {
    name: 'Platinum',
    price: 'Rp 9.900.000',
    period: '/ 3 bulan',
    aic: '5.000 AIC',
    summary: 'Multi-cluster · Automasi WA & AI Copilot penuh',
  },
  diamond: {
    name: 'Diamond',
    price: 'Rp 19.900.000',
    period: '/ 3 bulan',
    aic: '12.000 AIC',
    summary: 'Enterprise multi-proyek · Prioritas AI & Voice',
  },
};

const STEPS = [
  { num: 1, title: 'Info Tim, Proyek & Lokasi', sub: 'Identitas developer, akun Admin IT, & titik GPS cluster' },
  { num: 2, title: 'Berkas OCR & Data Unit', sub: 'Unggah brosur/pricelist & koreksi unit sebelum dikunci' },
  { num: 3, title: 'Pembayaran & Aktivasi', sub: 'Kunci Surat Cinta & aktivasi paket workspace' },
];

function loadDraft() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const fd = parsed?.formData;
    const isStaleSample =
      fd?.developerName === 'PT Andara Rejo Makmur' &&
      fd?.projectName === 'The Park Townhouse Sukoharjo' &&
      !parsed?.onboardingSessionId &&
      !String(fd?.ownerEmail || '').trim();
    if (isStaleSample) {
      localStorage.removeItem(ONBOARDING_DRAFT_KEY);
      return null;
    }
    if (parsed?.formData && typeof parsed.formData === 'object' && 'ownerPassword' in parsed.formData) {
      const { ownerPassword: _removed, ...restFormData } = parsed.formData;
      return { ...parsed, formData: restFormData };
    }
    return parsed;
  } catch {
    return null;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

export const OnboardingRegistrationPage: React.FC<OnboardingRegistrationPageProps> = ({
  initialPlan,
}) => {
  const initialDraft = loadDraft();
  const resolvedPlan: PlanCode =
    initialPlan && initialPlan in PLAN_CATALOG
      ? initialPlan
      : initialDraft?.selectedPlan && initialDraft.selectedPlan in PLAN_CATALOG
      ? initialDraft.selectedPlan
      : 'platinum';

  const [selectedPlan, setSelectedPlan] = useState<PlanCode>(resolvedPlan);
  const [extraSeats, setExtraSeats] = useState<number>(() => {
    const raw = Number(initialDraft?.extraSeats || 0);
    const max = PLAN_MAX_EXTRA_SEATS[resolvedPlan] ?? 0;
    return Number.isFinite(raw) ? Math.max(0, Math.min(max, Math.round(raw))) : 0;
  });
  const [currentStep, setCurrentStep] = useState<number>(
    Math.min(3, Math.max(1, Number(initialDraft?.currentStep || 1)))
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [brosurFile, setBrosurFile] = useState<File | null>(null);
  const [pricelistFile, setPricelistFile] = useState<File | null>(null);
  const [onboardingSessionId, setOnboardingSessionId] = useState<string | null>(
    initialDraft?.onboardingSessionId || null
  );
  const [ocrPreview, setOcrPreview] = useState<string>(initialDraft?.ocrPreview || '');
  const [pendingInvoiceNo, setPendingInvoiceNo] = useState<string | null>(
    initialDraft?.pendingInvoiceNo || null
  );

  const [formData, setFormData] = useState(
    initialDraft?.formData
      ? {
          developerName: '',
          projectName: '',
          city: '',
          province: '',
          ownerName: 'Admin IT Tim',
          ownerEmail: '',
          facilities: 'One gate system, security 24 jam, CCTV kawasan, akses jalan utama',
          ...initialDraft.formData,
          ownerPassword: '',
        }
      : {
          developerName: '',
          projectName: '',
          city: '',
          province: '',
          ownerName: 'Admin IT Tim',
          ownerEmail: '',
          ownerPassword: '',
          facilities: 'One gate system, security 24 jam, CCTV kawasan, akses jalan utama',
        }
  );

  const [clusters, setClusters] = useState<Array<{ name: string; lat: string; lng: string }>>(
    Array.isArray(initialDraft?.clusters) && initialDraft.clusters.length > 0
      ? initialDraft.clusters
      : [{ name: 'Cluster Utama', lat: '', lng: '' }]
  );

  const [extractedUnits, setExtractedUnits] = useState<ExtractedUnitRow[]>(
    Array.isArray(initialDraft?.extractedUnits) && initialDraft.extractedUnits.length > 0
      ? initialDraft.extractedUnits
      : [
          {
            unit: 'A.01',
            tipe: 'Tipe Standar',
            lt: 72,
            lb: 60,
            keras: 650000000,
            tempo24: 720000000,
            kpr: 685000000,
            status: 'terverifikasi',
          },
        ]
  );

  const [generatedPoints, setGeneratedPoints] = useState<Array<LoveLetterPoint & { sourceTag?: string }>>(
    Array.isArray(initialDraft?.generatedPoints) ? initialDraft.generatedPoints : []
  );
  const [gapRecommendations, setGapRecommendations] = useState<string[]>(
    Array.isArray(initialDraft?.gapRecommendations) ? initialDraft.gapRecommendations : []
  );
  const [poisCount, setPoisCount] = useState<number>(Number(initialDraft?.poisCount || 0));
  const [aiEnriched, setAiEnriched] = useState<boolean>(Boolean(initialDraft?.aiEnriched));

  const planMeta = PLAN_CATALOG[selectedPlan];
  const maxExtraSeats = PLAN_MAX_EXTRA_SEATS[selectedPlan] ?? 0;
  const clampedExtraSeats = Math.max(0, Math.min(maxExtraSeats, extraSeats));
  const baseSeats = PLAN_BASE_SEATS[selectedPlan];
  const totalSeats = baseSeats >= 9999 ? 9999 : baseSeats + clampedExtraSeats;
  const totalSubtotalIdr = PLAN_PRICE_IDR[selectedPlan] + clampedExtraSeats * SEAT_ADDON_PRICE_PER_3M;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const { ownerPassword: _omittedPassword, ...safeFormData } = formData;
      localStorage.setItem(
        ONBOARDING_DRAFT_KEY,
        JSON.stringify({
          currentStep,
          selectedPlan,
          extraSeats: clampedExtraSeats,
          onboardingSessionId,
          pendingInvoiceNo,
          ocrPreview,
          formData: safeFormData,
          clusters,
          extractedUnits,
          generatedPoints,
          gapRecommendations,
          poisCount,
          aiEnriched,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      /* ignore quota */
    }
  }, [
    currentStep,
    selectedPlan,
    clampedExtraSeats,
    onboardingSessionId,
    pendingInvoiceNo,
    ocrPreview,
    formData,
    clusters,
    extractedUnits,
    generatedPoints,
    gapRecommendations,
    poisCount,
    aiEnriched,
  ]);

  const handlePlanChange = (nextPlan: PlanCode) => {
    setSelectedPlan(nextPlan);
    setExtraSeats((prev) => Math.max(0, Math.min(PLAN_MAX_EXTRA_SEATS[nextPlan] ?? 0, prev)));
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', `/daftar/${nextPlan}`);
    }
  };

  const handleNextFromStep1 = () => {
    if (!formData.developerName.trim() || !formData.projectName.trim()) {
      setErrorMsg('Nama Developer/PT dan Nama Proyek wajib diisi.');
      return;
    }
    if (!formData.ownerEmail.trim() || !formData.ownerEmail.includes('@')) {
      setErrorMsg('Masukkan email Admin/IT tim yang valid.');
      return;
    }
    if (!formData.ownerPassword.trim() || formData.ownerPassword.trim().length < 6) {
      setErrorMsg('Kata sandi akun tim minimal 6 karakter.');
      return;
    }
    setErrorMsg(null);
    setCurrentStep(2);
  };

  const handleStartExtraction = async () => {
    setErrorMsg(null);
    setIsProcessing(true);
    setUploadProgress(25);
    try {
      const files: Array<{ filename: string; contentBase64: string }> = [];
      if (brosurFile) files.push({ filename: brosurFile.name, contentBase64: await fileToBase64(brosurFile) });
      if (pricelistFile) files.push({ filename: pricelistFile.name, contentBase64: await fileToBase64(pricelistFile) });
      setUploadProgress(60);

      const res = await fetch('/api/onboarding/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedPlan,
          companyName: formData.developerName.trim() || 'Developer Properti',
          projectName: formData.projectName.trim() || 'Proyek Hunian',
          city: formData.city.trim(),
          province: formData.province.trim(),
          facilities: formData.facilities.trim(),
          files,
        }),
      });
      const json = await res.json();
      setUploadProgress(100);
      if (res.ok && json.ok) {
        if (json.session?.id) setOnboardingSessionId(String(json.session.id));
        if (json.extractedTextPreview) setOcrPreview(String(json.extractedTextPreview));
        if (Array.isArray(json.extractedUnits) && json.extractedUnits.length > 0 && files.length > 0) {
          setExtractedUnits(json.extractedUnits);
        }
      } else {
        setErrorMsg(json.error || 'Gagal menjalankan ekstraksi OCR + AI.');
      }
    } catch {
      setErrorMsg('Koneksi ke server OCR gagal. Pastikan koneksi internet aktif.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateLoveLetter = async () => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const res = await fetch('/api/onboarding/generate-love-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          developerName: formData.developerName.trim() || 'Developer Properti',
          projectName: formData.projectName.trim() || 'Proyek Hunian',
          city: formData.city.trim() || 'Indonesia',
          province: formData.province.trim(),
          facilities: formData.facilities.trim(),
          clusters,
          verifiedUnits: extractedUnits,
          extractedText: ocrPreview,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && Array.isArray(json.points)) {
        setGeneratedPoints(json.points);
        setGapRecommendations(Array.isArray(json.gapRecommendations) ? json.gapRecommendations : []);
        setPoisCount(Array.isArray(json.poisUsed) ? json.poisUsed.length : 0);
        setAiEnriched(Boolean(json.aiEnriched));
        setCurrentStep(3);
      } else {
        setErrorMsg(json.error || 'Gagal menyusun Surat Cinta 99 Keunggulan.');
      }
    } catch {
      setErrorMsg('Gagal menghubungi server untuk menyusun Surat Cinta.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProceedToCheckout = async () => {
    if (!formData.ownerEmail.trim() || !formData.ownerEmail.includes('@')) {
      setErrorMsg('Email Admin/IT tim pada Langkah 1 wajib valid.');
      return;
    }
    if (!formData.ownerPassword.trim() || formData.ownerPassword.trim().length < 6) {
      setErrorMsg('Kata sandi akun tim pada Langkah 1 minimal 6 karakter.');
      return;
    }
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      let sessId = onboardingSessionId;
      if (!sessId) {
        const exRes = await fetch('/api/onboarding/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selectedPlan,
            companyName: formData.developerName.trim() || 'Developer Properti',
            projectName: formData.projectName.trim() || 'Proyek Hunian',
            city: formData.city.trim(),
            province: formData.province.trim(),
            facilities: formData.facilities.trim(),
            files: [],
          }),
        });
        const exJson = await exRes.json();
        if (exRes.ok && exJson.session?.id) {
          sessId = String(exJson.session.id);
          setOnboardingSessionId(sessId);
        }
      }
      if (!sessId) {
        setErrorMsg('Sesi pendaftaran belum terbentuk. Coba ulangi.');
        return;
      }

      const res = await fetch('/api/onboarding/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessId,
          ownerEmail: formData.ownerEmail.trim(),
          ownerName: formData.ownerName.trim() || 'Admin IT Tim',
          ownerPassword: formData.ownerPassword.trim(),
          extraSeats: clampedExtraSeats,
          clusterCoords: clusters.map((c, idx) => ({
            namaCluster: c.name.trim() || `Cluster ${idx + 1}`,
            koordinat: `${c.lat.trim()}, ${c.lng.trim()}`,
          })),
          verifiedUnits: extractedUnits,
          loveLetterPoints: generatedPoints,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.checkoutPath) {
        setPendingInvoiceNo(String(json.invoiceNo || ''));
        window.location.href = String(json.checkoutPath);
      } else {
        setErrorMsg(json.error || 'Gagal membuat transaksi pembayaran Midtrans.');
      }
    } catch {
      setErrorMsg('Gagal menghubungi server pembayaran.');
    } finally {
      setIsProcessing(false);
    }
  };

  const updateUnitField = (index: number, patch: Partial<ExtractedUnitRow>) => {
    setExtractedUnits((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  return (
    <div className="auth-clay-root min-h-dvh text-[#0b2a1f] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-[1140px] mx-auto px-4 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-3">
        <a href="/" className="flex items-center gap-3 min-w-0">
          <span className="auth-clay-green size-10 rounded-[13px] grid place-items-center text-[13px] font-semibold tracking-wide shrink-0">
            DS
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#092a1e] truncate">
            Developer Sales OS
          </span>
        </a>
        <a
          href="/"
          className="auth-clay-ghost inline-flex items-center gap-2 min-h-[44px] px-4 text-[13px] font-medium text-[#183b2c] shrink-0"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Beranda</span>
        </a>
      </header>

      {/* Container 2 Kartu Mengambang di atas Kanvas Gradasi 40:60 */}
      <div className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-8 py-5 sm:py-8 pb-28 lg:pb-12 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] items-start gap-6 lg:gap-8">
        {/* KARTU KIRI: Paket & Stepper (Sticky Desktop) */}
        <aside className="lg:sticky lg:top-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] md:items-start md:gap-4 lg:grid-cols-1 lg:gap-4">
            <section className="auth-clay-surface rounded-[26px] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-[15px] font-semibold text-[#08281d]">Pilih paket workspace</h2>
                <p className="text-[12px] text-[#476357] mt-0.5">Paket bisa diubah sebelum pembayaran.</p>
              </div>

              <div className="auth-clay-soft grid grid-cols-3 gap-1.5 p-1.5 rounded-[14px]">
                {(['gold', 'platinum', 'diamond'] as PlanCode[]).map((code) => {
                  const active = selectedPlan === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handlePlanChange(code)}
                      className={`min-h-[44px] px-2.5 rounded-[10px] text-[13px] font-medium transition-colors ${
                        active
                          ? 'auth-clay-tab-active'
                          : 'text-[#476357] hover:text-[#0b4a36]'
                      }`}
                    >
                      {PLAN_CATALOG[code].name}
                    </button>
                  );
                })}
              </div>

              {/* Kartu Aksen Gradasi Hijau */}
              <div className="auth-clay-green rounded-[20px] p-4 sm:p-5 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <span className="text-[22px] font-semibold tracking-[-0.015em] text-white tabular-nums">
                    {formatRp(totalSubtotalIdr)}
                  </span>
                  <span className="text-[12px] text-[#d6efe3]">
                    {planMeta.period} &middot; {planMeta.aic}
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[#e6f7ee]">
                  {planMeta.summary}
                </p>
                <p className="text-[11px] text-[#d6efe3] pt-0.5">
                  Kuota User:{' '}
                  <strong className="text-white">
                    {totalSeats >= 9999 ? 'Unlimited' : `${totalSeats} kursi`}
                  </strong>
                  {clampedExtraSeats > 0 && totalSeats < 9999
                    ? ` (${baseSeats} bawaan + ${clampedExtraSeats} tambahan)`
                    : ''}
                </p>
              </div>

              {/* Stepper Kursi User Tambahan (Umum) */}
              {maxExtraSeats > 0 ? (
                <div className="rounded-[16px] auth-clay-soft p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-semibold text-[#08281d]">Kursi User Tambahan</p>
                      <p className="text-[11px] text-[#476357]">
                        {formatRp(SEAT_ADDON_PRICE_PER_3M)} / kursi / 3 bln
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Kurangi kursi tambahan"
                        disabled={clampedExtraSeats <= 0}
                        onClick={() => setExtraSeats((prev) => Math.max(0, prev - 1))}
                        className="size-8 rounded-[10px] border border-[#c8dcd2] bg-white text-[#08281d] grid place-items-center disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-8 text-center text-[13px] font-bold text-[#08281d] tabular-nums">
                        +{clampedExtraSeats}
                      </span>
                      <button
                        type="button"
                        aria-label="Tambah kursi tambahan"
                        disabled={clampedExtraSeats >= maxExtraSeats}
                        onClick={() => setExtraSeats((prev) => Math.min(maxExtraSeats, prev + 1))}
                        className="size-8 rounded-[10px] border border-[#c8dcd2] bg-white text-[#08281d] grid place-items-center disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  {selectedPlan === 'gold' && clampedExtraSeats >= 12 && (
                    <p className="text-[11px] text-[#8a5a12] bg-[#fdf4e3] rounded-[10px] px-2.5 py-1.5">
                      Tip: Butuh &gt;1 proyek atau banyak kursi? Paket Platinum (20 kursi, 3 proyek) lebih hemat.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-[14px] auth-clay-soft px-3.5 py-2.5 text-[11px] text-[#476357]">
                  Paket Diamond sudah mencakup kuota user <strong>Unlimited</strong> tanpa add-on kursi.
                </div>
              )}

              {/* Desktop Vertical Stepper */}
              <ol className="hidden lg:block space-y-1.5 pt-1 border-t border-[#e1ece6]">
                {STEPS.map((st) => {
                  const done = currentStep > st.num;
                  const active = currentStep === st.num;
                  return (
                    <li key={st.num}>
                      <button
                        type="button"
                        onClick={() => {
                          if (st.num < currentStep) setCurrentStep(st.num);
                        }}
                        disabled={st.num > currentStep}
                        className={`w-full min-h-[48px] text-left flex items-start gap-3 p-2.5 rounded-[14px] transition-colors ${
                          active
                            ? 'auth-clay-soft text-[#08281d]'
                            : done
                            ? 'text-[#17392b] hover:bg-[#eef6f2]'
                            : 'text-[#7f968b] cursor-default'
                        }`}
                      >
                        <span
                          className={`size-7 rounded-[9px] text-[12px] font-semibold grid place-items-center shrink-0 ${
                            done
                              ? 'bg-[#dcf1e6] text-[#0b543c]'
                              : active
                              ? 'auth-clay-btn text-white'
                              : 'bg-[#eef5f1] text-[#6d8579]'
                          }`}
                        >
                          {done ? <Check className="size-3.5" strokeWidth={2.25} aria-hidden="true" /> : st.num}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium leading-snug">{st.title}</div>
                          <div className="text-[11px] leading-snug text-[#537063]">{st.sub}</div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>

              {/* Draft Info */}
              <div className="hidden lg:flex flex-col gap-1 text-[12px] text-[#476357] border-t border-[#e1ece6] pt-4">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="size-4 text-[#0d5e43] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="leading-relaxed">
                    Draft otomatis tersimpan di perangkat, aman bila halaman di-refresh.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.removeItem(ONBOARDING_DRAFT_KEY);
                    } catch {
                      /* ignore */
                    }
                    window.location.reload();
                  }}
                  className="self-start min-h-[44px] inline-flex items-center text-[12px] font-medium text-[#8a2626] hover:underline"
                >
                  Reset draft pendaftaran
                </button>
              </div>
            </section>

            {/* Mobile/Tablet Compact Progress */}
            <div className="lg:hidden mt-4 md:mt-0 auth-clay-editorial rounded-[22px] p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-[#08281d] truncate">
                  Langkah {currentStep}/3 &middot; {STEPS[currentStep - 1].title}
                </span>
                <span className="text-[#476357] tabular-nums shrink-0">
                  {Math.round((currentStep / 3) * 100)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#dcebe3] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${(currentStep / 3) * 100}%`,
                    background: 'linear-gradient(90deg, #0b4f3a 0%, #1c8c67 100%)',
                  }}
                />
              </div>
              <p className="text-[11px] leading-relaxed text-[#476357]">
                {STEPS[currentStep - 1].sub}
              </p>
            </div>
          </div>
        </aside>

        {/* KARTU KANAN: Workspace Form 3 Langkah */}
        <main className="min-w-0">
          <div className="auth-clay-surface rounded-[26px] p-5 sm:p-7 lg:p-8 space-y-6">
            <header className="space-y-1 border-b border-[#e3ede8] pb-4">
              <div className="text-[12px] font-semibold text-[#0d5a41]">
                Langkah {currentStep} dari 3
              </div>
              <h1 className="text-[clamp(1.3rem,2vw,1.65rem)] font-semibold leading-tight tracking-[-0.02em] text-[#0b271c]">
                {STEPS[currentStep - 1].title}
              </h1>
              <p className="text-[13px] sm:text-[14px] text-[#4b6358]">{STEPS[currentStep - 1].sub}</p>
            </header>

            {errorMsg && (
              <div
                role="alert"
                className="p-4 rounded-[14px] bg-[#fdf3f3] border border-[#f0c7c7] text-[13px] font-medium text-[#8a2626]"
              >
                {errorMsg}
              </div>
            )}

            {/* STEP 1 */}
            {currentStep === 1 && (
              <div className="space-y-5">
                <div className="p-4 rounded-[16px] auth-clay-soft text-[13px] leading-relaxed text-[#1b3a2c] flex items-start gap-2.5">
                  <ShieldCheck className="size-4 text-[#0d5a41] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    Setiap developer mendapat <strong>partisi tenant_id terisolasi</strong>. Akun login aktif otomatis setelah pembayaran paket lunas.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="reg-developer-name" className="block text-[13px] font-medium text-[#1b3a2c]">Nama Developer / PT *</label>
                    <input
                      id="reg-developer-name"
                      type="text"
                      value={formData.developerName}
                      onChange={(e) => setFormData({ ...formData, developerName: e.target.value })}
                      placeholder="PT Contoh Properti Nusantara"
                      className="auth-clay-input w-full min-h-[48px] px-4 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-project-name" className="block text-[13px] font-medium text-[#1b3a2c]">Nama Proyek Perumahan *</label>
                    <input
                      id="reg-project-name"
                      type="text"
                      value={formData.projectName}
                      onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                      placeholder="Griya Harmoni Residence"
                      className="auth-clay-input w-full min-h-[48px] px-4 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-city" className="block text-[13px] font-medium text-[#1b3a2c]">Kota / Kabupaten</label>
                    <input
                      id="reg-city"
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="Semarang / Sukoharjo"
                      className="auth-clay-input w-full min-h-[48px] px-4 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-province" className="block text-[13px] font-medium text-[#1b3a2c]">Provinsi</label>
                    <input
                      id="reg-province"
                      type="text"
                      value={formData.province}
                      onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                      placeholder="Jawa Tengah"
                      className="auth-clay-input w-full min-h-[48px] px-4 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-owner-email" className="block text-[13px] font-medium text-[#1b3a2c]">Email Admin / IT Pertama *</label>
                    <input
                      id="reg-owner-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      value={formData.ownerEmail}
                      onChange={(e) => setFormData({ ...formData, ownerEmail: e.target.value })}
                      placeholder="admin@perusahaananda.co.id"
                      className="auth-clay-input w-full min-h-[48px] px-4 text-[14px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reg-owner-password" className="block text-[13px] font-medium text-[#1b3a2c]">Kata Sandi Akun Tim *</label>
                    <input
                      id="reg-owner-password"
                      type="password"
                      autoComplete="new-password"
                      value={formData.ownerPassword}
                      onChange={(e) => setFormData({ ...formData, ownerPassword: e.target.value })}
                      placeholder="Minimal 6 karakter"
                      className="auth-clay-input w-full min-h-[48px] px-4 text-[14px]"
                    />
                  </div>
                </div>

                {/* Lokasi Cluster GPS (digabungkan ke Langkah 1 agar alur <= 3 step) */}
                <div className="pt-4 border-t border-[#e3ede8] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2 text-[12px] text-[#1b3a2c]">
                      <MapPin className="size-4 text-[#0d5a41] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Titik koordinat GPS cluster (opsional, untuk deteksi otomatis POI sekitar).</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setClusters((prev) => [...prev, { name: `Cluster ${prev.length + 1}`, lat: '', lng: '' }])}
                      className="auth-clay-ghost min-h-[36px] px-3 text-[12px] font-medium text-[#1b3a2c] inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Tambah Cluster</span>
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {clusters.map((c, idx) => (
                      <div key={idx} className="p-3.5 auth-clay-soft rounded-[14px] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                        <input
                          type="text"
                          value={c.name}
                          onChange={(e) => {
                            const next = [...clusters];
                            next[idx] = { ...c, name: e.target.value };
                            setClusters(next);
                          }}
                          placeholder="Nama Cluster"
                          className="auth-clay-input min-h-[40px] px-3 text-[13px] font-medium"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          value={c.lat}
                          onChange={(e) => {
                            const next = [...clusters];
                            next[idx] = { ...c, lat: e.target.value };
                            setClusters(next);
                          }}
                          placeholder="Latitude (-7.673872)"
                          className="auth-clay-input min-h-[40px] px-3 text-[12px] font-mono"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={c.lng}
                            onChange={(e) => {
                              const next = [...clusters];
                              next[idx] = { ...c, lng: e.target.value };
                              setClusters(next);
                            }}
                            placeholder="Longitude (110.843978)"
                            className="auth-clay-input flex-1 min-w-0 min-h-[40px] px-3 text-[12px] font-mono"
                          />
                          {clusters.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setClusters((prev) => prev.filter((_, i) => i !== idx))}
                              aria-label="Hapus cluster"
                              className="min-h-[40px] min-w-[40px] rounded-[10px] text-[#5e786c] hover:text-[#8a2626] hover:bg-[#fdf3f3] grid place-items-center"
                            >
                              <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Unggah Berkas OCR + Verifikasi Data Unit (digabung agar maksimal 3 step) */}
            {currentStep === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#4b6358]">
                    Unggah brosur &amp; pricelist agar dibaca otomatis oleh <strong className="text-[#1b3a2c]">PyMuPDF + RapidOCR</strong>, lalu periksa tabel unit di bawah.
                  </p>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleStartExtraction}
                    className="auth-clay-ghost min-h-[40px] px-4 text-[12px] font-semibold text-[#0d5a41] shrink-0"
                  >
                    {isProcessing ? 'Mengekstraksi OCR...' : 'Ekstrak Berkas via OCR'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="auth-clay-soft border border-dashed border-[#a6c4b5] rounded-[18px] p-5 text-center hover:border-[#0e6348] transition-colors cursor-pointer block">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.txt,.csv"
                      className="hidden"
                      onChange={(e) => setBrosurFile(e.target.files?.[0] || null)}
                    />
                    <div className="bg-white border border-[#d9e6df] size-11 rounded-[12px] text-[#0d5a41] grid place-items-center mx-auto mb-3 shadow-[0_2px_6px_rgba(8,51,38,0.06)]">
                      <FileText className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <p className="text-[13px] font-semibold text-[#0b271c]">Brosur / Katalog Proyek</p>
                    <p className="text-[11px] text-[#5e786c] mt-0.5">PDF atau Foto (Maks 25 MB)</p>
                    <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white border border-[#d5e4dc] text-[11px] font-medium text-[#0d5a41] max-w-full truncate">
                      <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">{brosurFile ? brosurFile.name : 'Pilih berkas'}</span>
                    </div>
                  </label>

                  <label className="auth-clay-soft border border-dashed border-[#a6c4b5] rounded-[18px] p-5 text-center hover:border-[#0e6348] transition-colors cursor-pointer block">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.xlsx"
                      className="hidden"
                      onChange={(e) => setPricelistFile(e.target.files?.[0] || null)}
                    />
                    <div className="bg-white border border-[#d9e6df] size-11 rounded-[12px] text-[#0d5a41] grid place-items-center mx-auto mb-3 shadow-[0_2px_6px_rgba(8,51,38,0.06)]">
                      <FileSpreadsheet className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <p className="text-[13px] font-semibold text-[#0b271c]">Pricelist &amp; Skema Bayar</p>
                    <p className="text-[11px] text-[#5e786c] mt-0.5">PDF, CSV, atau Foto Pricelist</p>
                    <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white border border-[#d5e4dc] text-[11px] font-medium text-[#0d5a41] max-w-full truncate">
                      <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">{pricelistFile ? pricelistFile.name : 'Pilih berkas'}</span>
                    </div>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-facilities" className="block text-[13px] font-medium text-[#1b3a2c]">Fasilitas &amp; Layanan Kawasan</label>
                  <textarea
                    id="reg-facilities"
                    rows={3}
                    value={formData.facilities}
                    onChange={(e) => setFormData({ ...formData, facilities: e.target.value })}
                    className="auth-clay-input w-full p-4 text-[14px] leading-relaxed resize-y"
                  />
                </div>

                {isProcessing && (
                  <div className="p-4 auth-clay-soft rounded-[16px] space-y-2.5">
                    <div className="flex items-center justify-between text-[13px] font-medium text-[#0b271c]">
                      <span>Menjalankan PyMuPDF + RapidOCR...</span>
                      <span className="tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#dce8e1] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${uploadProgress}%`,
                          background: 'linear-gradient(90deg, #094532 0%, #157355 100%)',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tabel Verifikasi Unit tampil langsung di Step 2 */}
            {currentStep === 2 && (
              <div className="space-y-4 pt-4 border-t border-[#e3ede8]">
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 auth-clay-soft rounded-[16px]">
                  <div>
                    <span className="text-[13px] font-semibold text-[#0b271c]">Verifikasi &amp; Koreksi Unit</span>
                    <p className="text-[12px] text-[#4b6358] mt-0.5">Edit langsung unit &amp; harga sebelum dikunci ke workspace Anda.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExtractedUnits((prev) => [
                        ...prev,
                        { unit: `U.${prev.length + 1}`, tipe: 'Standar', lt: 72, lb: 60, keras: 650000000, tempo24: null, kpr: null, status: 'terverifikasi' },
                      ])
                    }
                    className="auth-clay-ghost min-h-[44px] px-3.5 text-[13px] font-medium text-[#1b3a2c] inline-flex items-center gap-1.5"
                  >
                    <Plus className="size-3.5" strokeWidth={1.75} aria-hidden="true" /> Tambah Unit
                  </button>
                </div>

                {ocrPreview && (
                  <pre className="p-3.5 rounded-[14px] auth-clay-soft text-[11px] leading-relaxed max-h-28 overflow-auto whitespace-pre-wrap text-[#1b3a2c]">
                    {ocrPreview}
                  </pre>
                )}

                {/* Mobile Card List (Zero Horizontal Scroll) */}
                <div className="space-y-3 md:hidden">
                  {extractedUnits.map((u, i) => (
                    <div key={i} className="p-4 rounded-[16px] auth-clay-soft space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[#4b6358] mb-1">Kode Unit</label>
                          <input
                            type="text"
                            value={u.unit}
                            onChange={(e) => updateUnitField(i, { unit: e.target.value })}
                            className="auth-clay-input w-full min-h-[44px] px-3 text-[12px] font-medium"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#4b6358] mb-1">Tipe / Cluster</label>
                          <input
                            type="text"
                            value={u.tipe}
                            onChange={(e) => updateUnitField(i, { tipe: e.target.value })}
                            className="auth-clay-input w-full min-h-[44px] px-3 text-[12px]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-medium text-[#4b6358] mb-1">LT (m²)</label>
                          <input
                            type="number"
                            value={u.lt}
                            onChange={(e) => updateUnitField(i, { lt: Number(e.target.value) || 0 })}
                            className="auth-clay-input w-full min-h-[44px] px-2.5 text-[12px] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#4b6358] mb-1">LB (m²)</label>
                          <input
                            type="number"
                            value={u.lb}
                            onChange={(e) => updateUnitField(i, { lb: Number(e.target.value) || 0 })}
                            className="auth-clay-input w-full min-h-[44px] px-2.5 text-[12px] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#4b6358] mb-1">Cash (Rp)</label>
                          <input
                            type="number"
                            value={u.keras ?? ''}
                            onChange={(e) => updateUnitField(i, { keras: Number(e.target.value) || null, status: 'terverifikasi' })}
                            className="auth-clay-input w-full min-h-[44px] px-2.5 text-[12px] font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop & Tablet Table */}
                <div className="hidden md:block auth-clay-soft rounded-[16px] overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-[12px] border-collapse">
                    <thead>
                      <tr className="border-b border-[#d9e6df] text-[#4b6358]">
                        <th className="py-3 px-3 font-medium">Unit</th>
                        <th className="py-3 px-2 font-medium">Tipe</th>
                        <th className="py-3 px-2 font-medium">LT / LB</th>
                        <th className="py-3 px-2 font-medium">Cash Keras (Rp)</th>
                        <th className="py-3 px-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e3ede8]">
                      {extractedUnits.map((u, i) => (
                        <tr key={i}>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={u.unit}
                              onChange={(e) => updateUnitField(i, { unit: e.target.value })}
                              className="auth-clay-input w-24 h-10 px-2.5 font-medium"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="text"
                              value={u.tipe}
                              onChange={(e) => updateUnitField(i, { tipe: e.target.value })}
                              className="auth-clay-input w-32 h-10 px-2.5"
                            />
                          </td>
                          <td className="py-2.5 px-2 font-mono whitespace-nowrap text-[#1b3a2c]">
                            {u.lt}/{u.lb} m²
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              value={u.keras ?? ''}
                              onChange={(e) => updateUnitField(i, { keras: Number(e.target.value) || null, status: 'terverifikasi' })}
                              className="auth-clay-input w-36 h-10 px-2.5 font-mono"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <span
                              className={`px-2.5 py-1 rounded-[8px] text-[10px] font-semibold ${
                                u.status === 'terverifikasi' ? 'bg-[#e3f3ea] text-[#0b543c]' : 'bg-[#fdf4e3] text-[#8a5a12]'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* STEP 3: Pembayaran & Aktivasi */}
            {currentStep === 3 && (
              <div className="space-y-5">
                <div className="p-4 rounded-[16px] bg-[#eaf5ef] border border-[#c7e4d5] flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div className="font-medium text-[#0b543c] flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{generatedPoints.length} Poin Faktual Surat Cinta Siap ({poisCount} POI GPS{aiEnriched ? ' · AI Verified' : ''})</span>
                  </div>
                </div>

                {gapRecommendations.length > 0 && (
                  <div className="p-4 rounded-[16px] auth-clay-soft space-y-2 text-[13px]">
                    <div className="font-semibold text-[#0b271c]">Saran Kelengkapan Data:</div>
                    <ul className="list-disc pl-4 space-y-1 text-[#4b6358]">
                      {gapRecommendations.slice(0, 4).map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="p-5 rounded-[16px] border border-[#eadfbf] bg-[#fdf9ee] space-y-2.5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0b271c]">
                    <Lock className="size-4 text-[#8a5a12] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Surat Cinta &amp; Akses Login Terkunci Sebelum Pembayaran</span>
                  </div>
                  <p className="text-[13px] text-[#3d3320] leading-relaxed">
                    Selesaikan pembayaran Paket <strong>{planMeta.name}</strong>
                    {clampedExtraSeats > 0 ? ` + ${clampedExtraSeats} Kursi Tambahan` : ''} ({formatRp(totalSubtotalIdr)} {planMeta.period} + PPN 11%) melalui halaman checkout <strong>Midtrans</strong> untuk langsung membuka dokumen Surat Cinta (.docx &amp; PDF) serta mengaktifkan akun login <strong>{formData.ownerEmail}</strong>.
                  </p>
                </div>

                <div className="p-5 rounded-[18px] auth-clay-soft space-y-3.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0b271c]">
                      <CreditCard className="size-4 text-[#0d5a41]" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Ringkasan Paket {planMeta.name}
                        {clampedExtraSeats > 0 ? ` (+${clampedExtraSeats} Kursi)` : ''}
                      </span>
                    </div>
                    <span className="text-[15px] font-semibold text-[#0b271c] tabular-nums">
                      {formatRp(totalSubtotalIdr)} {planMeta.period}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#476357] flex flex-wrap items-center justify-between gap-2 border-t border-[#dce8e1] pt-2.5">
                    <span>
                      Kuota Total: <strong className="text-[#0b271c]">{totalSeats >= 9999 ? 'Unlimited' : `${totalSeats} user`}</strong>
                    </span>
                    <span>Belum termasuk PPN 11% ({formatRp(Math.round(totalSubtotalIdr * 0.11))})</span>
                  </div>

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleProceedToCheckout}
                    className="auth-clay-btn w-full min-h-[50px] px-5 text-[14px] font-medium flex items-center justify-center gap-2"
                  >
                    <span>{isProcessing ? 'Menyiapkan Halaman Pembayaran...' : 'Lanjut ke Halaman Pembayaran Midtrans'}</span>
                    <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>

                  {pendingInvoiceNo && (
                    <a
                      href={`/checkout/${encodeURIComponent(pendingInvoiceNo)}`}
                      className="block text-center text-[13px] font-semibold text-[#0d5a41] underline underline-offset-2 py-1.5"
                    >
                      Lanjutkan Invoice Tertunda ({pendingInvoiceNo})
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Desktop Action Footer */}
            <div className="hidden lg:flex items-center justify-between pt-5 border-t border-[#e3ede8]">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
                  className="auth-clay-ghost min-h-[44px] px-4 text-[13px] font-medium text-[#1b3a2c] flex items-center gap-1.5"
                >
                  <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>
              ) : (
                <div />
              )}

              {currentStep === 1 && (
                <button
                  type="button"
                  onClick={handleNextFromStep1}
                  className="auth-clay-btn min-h-[46px] px-5 text-[13px] font-medium flex items-center gap-2"
                >
                  <span>Lanjut: Berkas OCR &amp; Unit</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              {currentStep === 2 && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleGenerateLoveLetter}
                  className="auth-clay-btn min-h-[46px] px-5 text-[13px] font-medium flex items-center gap-2"
                >
                  <Lock className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{isProcessing ? 'Menyusun Surat Cinta...' : 'Lanjut: Kunci & Bayar'}</span>
                </button>
              )}
            </div>
          </div>

        {/* Sticky Mobile/Tablet Bottom Action Bar */}
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-[#ffffff] border-t border-[#d9e6df] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(8,51,38,0.08)] flex items-center justify-between gap-3">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
              className="auth-clay-ghost min-h-[46px] px-4 text-[13px] font-medium text-[#1b3a2c] flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Kembali</span>
            </button>
          ) : (
            <div className="text-[13px] font-semibold text-[#0b271c] tabular-nums">{planMeta.price}</div>
          )}

          {currentStep === 1 && (
            <button
              type="button"
              onClick={handleNextFromStep1}
              className="auth-clay-btn flex-1 min-h-[46px] px-5 text-[13px] font-medium flex items-center justify-center gap-2"
            >
              <span>Lanjut OCR &amp; Unit</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {currentStep === 2 && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleGenerateLoveLetter}
              className="auth-clay-btn flex-1 min-h-[46px] px-5 text-[13px] font-medium flex items-center justify-center gap-2"
            >
              <span>{isProcessing ? 'Menyusun...' : 'Lanjut Bayar'}</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {currentStep === 3 && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleProceedToCheckout}
              className="auth-clay-btn flex-1 min-h-[46px] px-5 text-[13px] font-medium flex items-center justify-center gap-2"
            >
              <span>{isProcessing ? 'Menyiapkan...' : 'Bayar via Midtrans'}</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
        </main>
      </div>
    </div>
  );
};
