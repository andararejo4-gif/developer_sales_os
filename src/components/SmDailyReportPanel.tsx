import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileSpreadsheet,
  MapPin,
  PhoneCall,
  RefreshCw,
  Users,
} from 'lucide-react';
import { loadAuthSession } from '../lib/auth/dummy-accounts';
import {
  exportSmDailyReportExcel,
  exportSmDailyReportPdf,
  scopeSmDailyReportExport,
  type SmFollowupComplianceKpi,
  type SmPipelineStatusRecapGroup,
  type SmSeDetailLead,
  type SmSeDetailPosting,
  type SmSeOverdueFollowup,
  type SmTargetAchievementSummary,
  type SmTeamSeReportRow,
} from '../lib/exporters/daily-report-exporter';
import {
  ManualDailyActivityBox,
  type ManualDailyActivityItem,
} from './ManualDailyActivityBox';
import { SmDailySeKpiCard } from './sm/SmDailySeKpiCharts';

interface SmDailyReportResponse {
  ok: boolean;
  startDate: string;
  endDate: string;
  periodKey?: 'harian' | 'minggu' | 'bulan';
  date: string;
  targetsConfig?: {
    dailyLeadTarget: number;
    weeklyWorkingDays: number;
    monthlyWorkingDays: number;
    weeklyLeadTarget: number;
    monthlyLeadTarget: number;
  };
  teamTargetAchievement?: SmTargetAchievementSummary;
  teamFollowupKpi?: SmFollowupComplianceKpi;
  statusRecap?: SmPipelineStatusRecapGroup[];
  overdueFollowupsBySe?: Array<{
    seName: string;
    seEmail: string;
    staffCode?: string;
    overdueCount: number;
    items: SmSeOverdueFollowup[];
  }>;
  smSummary: {
    name: string;
    email: string;
    role: string;
    ownActivities: Array<{ action: string; entity: string; entity_id?: string; created_at: string }>;
    manualActivities?: ManualDailyActivityItem[];
    ownLeads?: SmSeDetailLead[];
    ownPostings?: SmSeDetailPosting[];
  };
  teamTotals: {
    totalSe: number;
    checkedInCount: number;
    totalGpsLogs: number;
    totalCalls: number;
    totalCanvassing: number;
    totalContentPosted: number;
    totalLeadsToday: number;
    totalDatabaseLeads?: number;
    totalImportedOrPriorLeads?: number;
    totalBookingsToday: number;
    totalClosing?: number;
    totalOverdueFollowups?: number;
    totalAccumulatedDeficit?: number;
  };
  seReports: SmTeamSeReportRow[];
}

function toIsoDate(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function formatShortId(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const SmDailyReportPanel: React.FC<{ projectName: string; projectId?: string }> = ({ projectName, projectId }) => {
  const todayWib = useMemo(
    () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }),
    []
  );
  const [startDate, setStartDate] = useState(todayWib);
  const [endDate, setEndDate] = useState(todayWib);
  const [pickPhase, setPickPhase] = useState<'IDLE' | 'PICKING_END'>('IDLE');
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [calYear, setCalYear] = useState(() => Number(todayWib.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(todayWib.slice(5, 7)) - 1);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const [data, setData] = useState<SmDailyReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSe, setExpandedSe] = useState<Record<string, boolean>>({});
  const [showAllLeadsBySe, setShowAllLeadsBySe] = useState<Record<string, boolean>>({});
  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel' | null>(null);
  const [seScope, setSeScope] = useState<'all' | 'pick'>('all');
  const [selectedSe, setSelectedSe] = useState<string[]>([]);
  const [exportError, setExportError] = useState<string | null>(null);

  const toggleSeDetail = (email: string) => {
    setExpandedSe((prev) => ({ ...prev, [email]: !prev[email] }));
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
        setPickPhase('IDLE');
        setHoverDate(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = loadAuthSession();
      const res = await fetch(
        `/api/sm/daily-report?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}${projectId ? `&projectId=${encodeURIComponent(projectId)}` : ''}`,
        {
          credentials: 'include',
          headers: {
            ...(s?.token ? { Authorization: `Bearer ${s.token}` } : {}),
          },
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memuat laporan harian SM & tim SE.');
        return;
      }
      setData(json);
    } catch {
      setError('Tidak dapat terhubung ke server untuk memuat laporan SM.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, projectId]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleDayClick = (iso: string) => {
    if (pickPhase === 'IDLE') {
      setStartDate(iso);
      setEndDate(iso);
      setPickPhase('PICKING_END');
    } else {
      if (iso < startDate) {
        setEndDate(startDate);
        setStartDate(iso);
      } else {
        setEndDate(iso);
      }
      setPickPhase('IDLE');
      setHoverDate(null);
      setPickerOpen(false);
    }
  };

  const applyPreset = (daysBack: number | 'MONTH') => {
    const [y, m, d] = todayWib.split('-').map(Number);
    if (daysBack === 'MONTH') {
      setStartDate(toIsoDate(y, m - 1, 1));
      setEndDate(todayWib);
    } else {
      const dt = new Date(y, m - 1, d - daysBack);
      setStartDate(toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate()));
      setEndDate(todayWib);
    }
    setPickPhase('IDLE');
    setHoverDate(null);
    setPickerOpen(false);
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIsoDate(calYear, calMonth, d), day: d });
    }
    return cells;
  }, [calYear, calMonth]);

  const previewEnd = pickPhase === 'PICKING_END' && hoverDate ? hoverDate : endDate;
  const [rangeMin, rangeMax] = startDate <= previewEnd ? [startDate, previewEnd] : [previewEnd, startDate];

  const periodLabel =
    startDate === endDate
      ? formatShortId(startDate)
      : `${formatShortId(startDate)} – ${formatShortId(endDate)}`;

  const openExport = (format: 'pdf' | 'excel') => {
    if (!data) return;
    setExportFormat(format);
    setSeScope('all');
    setSelectedSe([]);
    setExportError(null);
  };

  const toggleExportSe = (email: string) => {
    setSelectedSe((prev) =>
      prev.some((item) => item.toLowerCase() === email.toLowerCase())
        ? prev.filter((item) => item.toLowerCase() !== email.toLowerCase())
        : [...prev, email]
    );
    setExportError(null);
  };

  const handleExport = () => {
    if (!data || !exportFormat) return;
    if (seScope === 'pick' && selectedSe.length === 0) {
      setExportError('Pilih minimal satu SE untuk diekspor.');
      return;
    }
    const scoped = seScope === 'pick' ? scopeSmDailyReportExport(data.seReports, selectedSe) : null;
    const selectedNames = data.seReports
      .filter((row) => selectedSe.some((email) => email.toLowerCase() === row.seEmail.toLowerCase()))
      .map((row) => row.seName || row.seEmail);
    const params = {
      projectName,
      smName: data.smSummary.name,
      smEmail: data.smSummary.email,
      dateLabel: data.date,
      smActivities: data.smSummary.ownActivities,
      smManualActivities: data.smSummary.manualActivities || [],
      teamTotals: scoped ? scoped.teamTotals : data.teamTotals,
      periodKey: data.periodKey,
      targetsConfig: data.targetsConfig,
      teamTargetAchievement: scoped ? scoped.teamTargetAchievement : data.teamTargetAchievement,
      teamFollowupKpi: scoped ? scoped.teamFollowupKpi : data.teamFollowupKpi,
      statusRecap: scoped ? scoped.statusRecap : data.statusRecap,
      overdueFollowupsBySe: scoped ? scoped.overdueFollowupsBySe : data.overdueFollowupsBySe,
      seReports: scoped ? scoped.seReports : data.seReports,
      ownLeads: data.smSummary.ownLeads || [],
      ownPostings: data.smSummary.ownPostings || [],
      smRole: data.smSummary.role,
      seScopeLabel: seScope === 'pick' ? selectedNames.join(', ') : 'Semua SE',
    };
    if (exportFormat === 'pdf') exportSmDailyReportPdf(params);
    else exportSmDailyReportExcel(params);
    setExportFormat(null);
  };

  return (
    <section className="bg-white border border-warmborder rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-espresso text-white">
              Laporan Terpadu SM + Tim SE
            </span>
            <h3 className="text-base font-extrabold text-espresso">
              Laporan Harian SM &amp; Seluruh SE Tenant
            </h3>
          </div>
          <p className="text-xs text-warmmuted mt-1">
            Menyatukan aktivitas SM serta seluruh absen, GPS, call, canvassing, konten, dan lead dari setiap SE pada periode terpilih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-warmborder bg-sandstone/40 p-0.5">
            {[
              { label: 'Harian', preset: 0 as const, active: startDate === endDate },
              { label: 'Mingguan', preset: 6 as const, active: data?.periodKey === 'minggu' },
              { label: 'Bulanan', preset: 'MONTH' as const, active: data?.periodKey === 'bulan' },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.preset)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                  p.active ? 'bg-espresso text-white' : 'text-espresso hover:bg-sandstone'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="relative" ref={pickerRef}>
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="h-9 px-3 rounded-lg border border-warmborder bg-sandstone/60 hover:bg-sandstone text-xs font-bold text-espresso flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Calendar className="size-3.5 text-terracotta shrink-0" />
              <span>{periodLabel}</span>
            </button>

            {pickerOpen && (
              <div className="absolute right-0 mt-2 z-50 w-72 bg-white border border-warmborder rounded-2xl shadow-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      if (calMonth === 0) {
                        setCalYear((y) => y - 1);
                        setCalMonth(11);
                      } else {
                        setCalMonth((m) => m - 1);
                      }
                    }}
                    className="size-7 rounded-lg hover:bg-sandstone grid place-items-center text-espresso cursor-pointer"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <span className="text-xs font-extrabold text-espresso">
                    {new Date(calYear, calMonth, 1).toLocaleDateString('id-ID', {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (calMonth === 11) {
                        setCalYear((y) => y + 1);
                        setCalMonth(0);
                      } else {
                        setCalMonth((m) => m + 1);
                      }
                    }}
                    className="size-7 rounded-lg hover:bg-sandstone grid place-items-center text-espresso cursor-pointer"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 text-center text-[10px] font-bold text-warmmuted">
                  {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
                  {calendarCells.map((cell, idx) => {
                    if (!cell.iso || !cell.day) return <div key={`empty-${idx}`} />;
                    const isEdge = cell.iso === rangeMin || cell.iso === rangeMax;
                    const inBetween = cell.iso > rangeMin && cell.iso < rangeMax;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => handleDayClick(cell.iso!)}
                        onMouseEnter={() => {
                          if (pickPhase === 'PICKING_END') setHoverDate(cell.iso);
                        }}
                        className={`h-8 text-xs font-semibold transition-colors cursor-pointer ${
                          isEdge
                            ? 'bg-terracotta text-white rounded-lg font-bold'
                            : inBetween
                            ? 'bg-terracotta/15 text-espresso'
                            : 'hover:bg-sandstone text-espresso rounded-lg'
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>

                <p className="text-[10px] text-warmmuted text-center">
                  {pickPhase === 'PICKING_END'
                    ? 'Pilih tanggal akhir periode (atau klik tanggal sama untuk 1 hari).'
                    : 'Klik tanggal mulai, lalu tanggal selesai (seperti pesan tiket/hotel).'}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-warmborder/60">
                  <button
                    type="button"
                    onClick={() => applyPreset(0)}
                    className="px-2.5 py-1 rounded-md bg-sandstone hover:bg-warmborder text-[10px] font-bold text-espresso cursor-pointer"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset(6)}
                    className="px-2.5 py-1 rounded-md bg-sandstone hover:bg-warmborder text-[10px] font-bold text-espresso cursor-pointer"
                  >
                    7 Hari
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('MONTH')}
                    className="px-2.5 py-1 rounded-md bg-sandstone hover:bg-warmborder text-[10px] font-bold text-espresso cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadReport()}
            className="h-9 px-3 rounded-lg border border-warmborder bg-white hover:bg-sandstone text-espresso text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={() => openExport('pdf')}
            className="h-9 px-3 rounded-lg bg-espresso hover:bg-espresso/90 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="size-3.5" /> Export PDF
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={() => openExport('excel')}
            className="h-9 px-3 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="size-3.5" /> Export Excel
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-sandstone/50 border border-warmborder">
              <span className="text-[11px] text-warmmuted block">Capaian Target Lead</span>
              <span className="text-lg font-extrabold text-espresso mt-0.5 block tabular-nums">
                {data.teamTargetAchievement
                  ? `${data.teamTargetAchievement.actual} / ${data.teamTargetAchievement.target} (${data.teamTargetAchievement.percentage}%)`
                  : `${data.teamTotals.totalLeadsToday} Lead`}
              </span>
              {data.teamTargetAchievement && (
                <span className="text-[10px] text-warmmuted block">
                  Selisih: {data.teamTargetAchievement.diff >= 0 ? `+${data.teamTargetAchievement.diff}` : data.teamTargetAchievement.diff} · Akum. kurang bulan ini: {data.teamTotals.totalAccumulatedDeficit ?? 0}
                </span>
              )}
            </div>
            <div className="p-3 rounded-xl bg-sandstone/50 border border-warmborder">
              <span className="text-[11px] text-warmmuted flex items-center gap-1">
                <MapPin className="size-3 text-terracotta" /> Kepatuhan Follow-up
              </span>
              <span className="text-lg font-extrabold text-espresso mt-0.5 block tabular-nums">
                {data.teamFollowupKpi?.compliancePercent !== null && data.teamFollowupKpi?.compliancePercent !== undefined
                  ? `${data.teamFollowupKpi.compliancePercent}%`
                  : '—'}
              </span>
              <span className="text-[10px] text-warmmuted block">
                {data.teamFollowupKpi
                  ? `${data.teamFollowupKpi.onTimeCount}/${data.teamFollowupKpi.totalDueCount} tepat waktu · ${data.teamTotals.totalOverdueFollowups ?? 0} Perlu Ditangani`
                  : 'Belum ada jadwal jatuh tempo'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-sandstone/50 border border-warmborder">
              <span className="text-[11px] text-warmmuted flex items-center gap-1">
                <Users className="size-3 text-olive" /> Booking &amp; Closing
              </span>
              <span className="text-lg font-extrabold text-olive mt-0.5 block tabular-nums">
                {data.teamTotals.totalBookingsToday} Book · {data.teamTotals.totalClosing ?? 0} Closing
              </span>
              <span className="text-[10px] text-warmmuted block">
                {data.teamTotals.totalGpsLogs} GPS · {data.teamTotals.totalCalls} Call · {data.teamTotals.totalCanvassing} Canv.
              </span>
            </div>
            <div className="p-3 rounded-xl bg-sandstone/50 border border-warmborder">
              <span className="text-[11px] text-warmmuted flex items-center gap-1">
                <PhoneCall className="size-3 text-espresso" /> Absensi SE &amp; Aksi SM
              </span>
              <span className="text-lg font-extrabold text-espresso mt-0.5 block tabular-nums">
                {data.teamTotals.checkedInCount} / {data.teamTotals.totalSe} Hadir
              </span>
              <span className="text-[10px] text-warmmuted block">
                {data.smSummary.ownActivities.length} aksi SM tercatat
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border border-warmborder rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-sandstone/70 text-espresso border-b border-warmborder">
                  <th className="py-2.5 px-3 font-bold">Sales Executive</th>
                  <th className="py-2.5 px-3 font-bold text-center">Absen</th>
                  <th className="py-2.5 px-3 font-bold">GPS &amp; Lokasi</th>
                  <th className="py-2.5 px-3 font-bold text-center">Call</th>
                  <th className="py-2.5 px-3 font-bold text-center">Canvassing</th>
                  <th className="py-2.5 px-3 font-bold text-center">Konten</th>
                  <th className="py-2.5 px-3 font-bold text-center">Lead</th>
                  <th className="py-2.5 px-3 font-bold text-center">Booking</th>
                  <th className="py-2.5 px-3 font-bold text-center">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warmborder/60">
                {data.seReports.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-4 text-center text-warmmuted">
                      Belum ada SE terdaftar di tenant ini.
                    </td>
                  </tr>
                ) : (
                  data.seReports.map((se) => {
                    const isOpen = expandedSe[se.seEmail] ?? data.seReports.length === 1;
                    const logs = se.details?.fieldLogs || [];
                    const leads = se.details?.leads || [];
                    const followups = se.details?.followups || [];
                    const notes = se.details?.dailyNotes || [];
                    return (
                      <React.Fragment key={se.seEmail}>
                        <tr className="hover:bg-sandstone/30">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-espresso">{se.seName}</div>
                            <div className="text-[10px] text-warmmuted">{se.seEmail}</div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {se.checkInAt ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                {new Date(se.checkInAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            ) : (
                              <span className="text-[10px] text-rose-600 font-semibold">Belum</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-espresso">{se.gpsCount} titik</span>
                            {se.latestLocation && (
                              <div className="text-[10px] text-warmmuted truncate max-w-[180px]">
                                {se.latestLocation}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">{se.callCount}</td>
                          <td className="py-2.5 px-3 text-center">{se.canvassingContacts}</td>
                          <td className="py-2.5 px-3 text-center">{se.contentPosted}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-olive">
                            <div>{se.targetAchievement ? `${se.targetAchievement.actual}/${se.targetAchievement.target}` : se.leadsToday}</div>
                            {se.targetAchievement && (
                              <div className="text-[10px] font-medium text-warmmuted">
                                {se.targetAchievement.percentage}% · Kurang bln: {se.monthlyCarryOver?.accumulatedDeficit ?? 0}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-espresso">
                            <div>{se.bookingsCount} / {se.closingCount ?? 0}</div>
                            {(se.overdueFollowups?.length ?? 0) > 0 && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[9px] font-bold">
                                {se.overdueFollowups?.length} Perlu Ditangani
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => toggleSeDetail(se.seEmail)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-warmborder bg-white hover:bg-sandstone text-[11px] font-semibold text-espresso cursor-pointer"
                            >
                              {isOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                              <span>{isOpen ? 'Tutup' : 'Rincian'}</span>
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-sandstone/25">
                            <td colSpan={9} className="p-3">
                              <div className="mb-2.5 space-y-2">
                                <div className="text-[11px] font-bold text-espresso">
                                  {se.seName}{' '}
                                  <span className="font-medium text-warmmuted">
                                    ({se.seEmail}) — {logs.length} log lapangan · {leads.length} lead ({se.leadsToday} baru) · {notes.length} catatan harian · {se.details?.manualActivities?.length || 0} aktivitas kantor · {se.details?.postings?.length || 0} posting
                                  </span>
                                </div>
                                <SmDailySeKpiCard se={se} />
                              </div>
                              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-[11px]">
                                <div className="bg-white rounded-xl border border-warmborder p-2.5">
                                  <div className="font-bold text-espresso mb-1.5">
                                    A. Catatan Harian Playbook ({notes.length})
                                  </div>
                                  {notes.length === 0 ? (
                                    <p className="text-warmmuted">Belum ada catatan harian.</p>
                                  ) : (
                                    <ul className="space-y-1.5">
                                      {notes.map((n, idx) => (
                                        <li key={idx} className="border-b border-warmborder/50 pb-1 last:border-0">
                                          <div className="font-semibold text-espresso">{n.reportDate}</div>
                                          <div className="text-warmmuted">
                                            Call: {n.dialCount} ({n.connectedCallCount} sambung) · Canv: {n.canvassingContacts} kontak / {n.canvassingBrochures} brosur / {n.canvassingLeads} lead
                                          </div>
                                          <div className="text-warmmuted">
                                            Konten: {n.postedReels} reels · {n.postedWaStatus} WA · {n.postedStories} story
                                          </div>
                                          {n.hambatan && <div className="text-rose-700">Hambatan: {n.hambatan}</div>}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  {leads.length > 30 && !showAllLeadsBySe[se.seEmail] && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowAllLeadsBySe((prev) => ({ ...prev, [se.seEmail]: true }))
                                      }
                                      className="mt-1.5 text-[10px] font-bold text-terracotta hover:underline cursor-pointer"
                                    >
                                      Tampilkan semua {leads.length} lead
                                    </button>
                                  )}
                                </div>
                                <div className="bg-white rounded-xl border border-warmborder p-2.5">
                                  <div className="font-bold text-espresso mb-1.5">
                                    Log Lapangan Absen, GPS &amp; Call ({logs.length})
                                  </div>
                                  {logs.length === 0 ? (
                                    <p className="text-warmmuted">Belum ada log lapangan.</p>
                                  ) : (
                                    <ul className="space-y-1 max-h-44 overflow-y-auto pr-1">
                                      {logs.slice(0, 20).map((l, idx) => (
                                        <li key={idx} className="border-b border-warmborder/50 pb-1.5 last:border-0 flex items-start gap-2">
                                          {l.photoDataUrl && (
                                            <a href={l.photoDataUrl} target="_blank" rel="noreferrer" className="shrink-0" title="Klik untuk lihat foto ukuran penuh">
                                              <img
                                                src={l.photoDataUrl}
                                                alt="Bukti Lapangan"
                                                className="size-10 rounded-lg object-cover border border-warmborder"
                                              />
                                            </a>
                                          )}
                                          <div className="min-w-0 flex-1">
                                            <div>
                                              <span className="font-bold text-terracotta">[{l.logType}]</span>{' '}
                                              <span className="text-warmmuted">
                                                {new Date(l.createdAt).toLocaleString('id-ID', {
                                                  timeZone: 'Asia/Jakarta',
                                                  day: '2-digit',
                                                  month: 'short',
                                                  hour: '2-digit',
                                                  minute: '2-digit',
                                                })}
                                              </span>{' '}
                                              — <span className="text-espresso font-medium">{l.title || '-'}</span>
                                            </div>
                                            {l.locationLabel && (
                                              <div className="text-[10px] text-warmmuted truncate">{l.locationLabel}</div>
                                            )}
                                            {l.lat != null && l.lng != null && (
                                              <div className="text-[10px] font-mono text-olive">
                                                Koordinat: {Number(l.lat).toFixed(5)}, {Number(l.lng).toFixed(5)}
                                              </div>
                                            )}
                                          </div>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  {leads.length > 30 && !showAllLeadsBySe[se.seEmail] && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowAllLeadsBySe((prev) => ({ ...prev, [se.seEmail]: true }))
                                      }
                                      className="mt-1.5 text-[10px] font-bold text-terracotta hover:underline cursor-pointer"
                                    >
                                      Tampilkan semua {leads.length} lead
                                    </button>
                                  )}
                                </div>
                                <div className="bg-white rounded-xl border border-warmborder p-2.5">
                                  <div className="font-bold text-espresso mb-1.5">
                                    Prospek / Lead Ditangani ({leads.length})
                                  </div>
                                  {leads.length === 0 ? (
                                    <p className="text-warmmuted">Belum ada lead pada periode ini.</p>
                                  ) : (
                                    <ul className="space-y-1 max-h-44 overflow-y-auto pr-1">
                                      {(showAllLeadsBySe[se.seEmail] ? leads : leads.slice(0, 30)).map((ld, idx) => (
                                        <li key={ld.id || idx} className="border-b border-warmborder/50 pb-1 last:border-0">
                                          <div className="font-semibold text-espresso">
                                            {ld.fullName} · <span className="text-olive">Pipeline: {ld.stage}</span>
                                          </div>
                                          <div className="text-[10px] text-warmmuted">
                                            Tgl Masuk: {ld.createdAt ? new Date(ld.createdAt).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'} · Sumber: {ld.source} · BANT {ld.bantTotal}
                                          </div>
                                          <div className="text-[10px] text-warmmuted">
                                            Riwayat status: {(ld.stageHistory?.length || 0) === 0 ? 'Tidak tercatat' : ld.stageHistory!.map((h) => `${h.fromStage || 'MASUK'}→${h.toStage}`).join(', ')}
                                          </div>
                                          <div className="text-[10px] text-warmmuted">
                                            {ld.ownerName || ld.ownerEmail || '-'} · {ld.projectName || ld.projectId || '-'}
                                          </div>
                                          {ld.notes && (
                                            <div className="text-[10px] text-warmmuted whitespace-pre-line">Catatan: {ld.notes}</div>
                                          )}
                                          {(ld.nextAction || ld.nextActionDate) && (
                                            <div className="text-[10px] text-warmmuted">
                                              RTL: {ld.nextAction || '-'} {ld.nextActionDate ? `(${ld.nextActionDate})` : ''}
                                            </div>
                                          )}
                                          {(ld.followups || []).map((fu) => (
                                            <div key={fu.id || fu.createdAt} className="text-[10px] text-olive mt-0.5">
                                              Follow-up: {fu.responseText} · Rencana: {fu.nextPlan} · Berikutnya: {fu.nextFollowupDate || '-'}
                                            </div>
                                          ))}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  {leads.length > 30 && !showAllLeadsBySe[se.seEmail] && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowAllLeadsBySe((prev) => ({ ...prev, [se.seEmail]: true }))
                                      }
                                      className="mt-1.5 text-[10px] font-bold text-terracotta hover:underline cursor-pointer"
                                    >
                                      Tampilkan semua {leads.length} lead
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="mt-2.5 bg-white rounded-xl border border-warmborder p-2.5 text-[11px]">
                                <div className="font-bold text-espresso mb-1">
                                  Hasil Follow-up {se.seName} ({followups.length})
                                </div>
                                {followups.length === 0 ? (
                                  <p className="text-warmmuted">Belum ada follow-up pada periode ini.</p>
                                ) : (
                                  <ul className="space-y-1 max-h-44 overflow-y-auto pr-1">
                                    {followups.map((fu, idx) => (
                                      <li key={fu.id || idx} className="border-b border-warmborder/50 pb-1 last:border-0">
                                        <div className="font-semibold text-espresso">
                                          {fu.leadName || '-'} <span className="text-olive">({fu.stage || '-'})</span>
                                        </div>
                                        <div className="text-[10px] text-warmmuted">
                                          {fu.createdAt ? new Date(fu.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'}
                                          {fu.recordedBy ? ` · ${fu.recordedBy}` : ''}
                                        </div>
                                        <div className="text-[10px] text-warmmuted">Hasil: {fu.responseText}</div>
                                        <div className="text-[10px] text-warmmuted">
                                          Rencana: {fu.nextPlan} · Berikutnya: {fu.nextFollowupDate || '-'}
                                        </div>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                              {(se.details?.manualActivities?.length || 0) > 0 && (
                                <div className="mt-2.5 bg-white rounded-xl border border-warmborder p-2.5 text-[11px]">
                                  <div className="font-bold text-espresso mb-1">
                                    Catatan Aktivitas Kantor / Non-Lead ({se.details?.manualActivities?.length})
                                  </div>
                                  <ul className="space-y-1">
                                    {se.details?.manualActivities?.map((m) => (
                                      <li key={m.id} className="text-warmmuted">
                                        <span className="font-semibold text-espresso">{m.activityDate}</span> ·{' '}
                                        <span className="text-terracotta font-semibold">[{m.category}]</span> {m.note}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {(data.overdueFollowupsBySe?.length || 0) > 0 && (
            <div className="bg-rose-50/50 border border-rose-200 rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-extrabold text-rose-800">
                Follow-Up Terlewat per SE (Perlu Ditangani)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {data.overdueFollowupsBySe!.map((grp) => (
                  <div key={grp.seEmail} className="bg-white rounded-lg border border-rose-200 p-2.5 text-[11px]">
                    <div className="font-bold text-espresso flex items-center justify-between">
                      <span>{grp.seName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                        {grp.overdueCount} Perlu Ditangani
                      </span>
                    </div>
                    <ul className="mt-1.5 space-y-1 max-h-36 overflow-y-auto">
                      {grp.items.slice(0, 10).map((it) => (
                        <li key={it.leadId} className="text-warmmuted border-b border-warmborder/40 pb-1 last:border-0">
                          <strong className="text-espresso">{it.fullName}</strong> · Jadwal {it.scheduledDate} (lewat {it.daysOverdue} hr) · {it.nextAction || '-'}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(data.statusRecap?.length || 0) > 0 && (
            <div className="bg-white border border-warmborder rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-extrabold text-espresso">
                Rekap Pengelompokan Status Pipeline ({data.periodKey === 'bulan' ? 'Bulanan' : data.periodKey === 'minggu' ? 'Mingguan' : 'Harian'})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-sandstone/70 text-espresso border-b border-warmborder">
                      <th className="py-2 px-3 font-bold w-32">Status</th>
                      <th className="py-2 px-3 font-bold text-center w-20">Jumlah</th>
                      <th className="py-2 px-3 font-bold">Daftar Lead &amp; Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder/60">
                    {data.statusRecap!.map((grp) => (
                      <tr key={grp.key}>
                        <td className="py-2 px-3 font-bold text-espresso">{grp.label}</td>
                        <td className="py-2 px-3 text-center font-extrabold text-olive">{grp.count}</td>
                        <td className="py-2 px-3 text-[11px] text-warmmuted">
                          {grp.leads.length === 0
                            ? 'Tidak ada lead'
                            : grp.leads
                                .slice(0, 12)
                                .map((l) => `${l.fullName} (${l.source} · ${l.ownerName || l.ownerEmail})`)
                                .join('; ')}
                          {grp.leads.length > 12 ? ` (+${grp.leads.length - 12} lainnya)` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <ManualDailyActivityBox
            title="Catatan Aktivitas Harian SM (Kantor / Non-Lead)"
            defaultDate={todayWib}
            items={data.smSummary.manualActivities || []}
            onSaved={() => void loadReport()}
          />
        </>
      )}

      {exportFormat && data && createPortal(
        <div
          className="fixed inset-0 z-[70] bg-black/60 px-3 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:p-6 flex items-start sm:items-center justify-center overflow-y-auto"
          onClick={() => setExportFormat(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sm-export-scope-title"
            className="w-full max-w-md max-h-[min(78dvh,640px)] overflow-y-auto bg-white border border-warmborder rounded-[24px] p-5 space-y-4 mt-1 sm:mt-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 id="sm-export-scope-title" className="text-lg font-extrabold text-espresso">
                Export {exportFormat === 'pdf' ? 'PDF' : 'Excel'}
              </h3>
              <p className="text-xs text-warmmuted mt-1">
                Pilih semua SE atau hanya SE tertentu untuk dimasukkan ke hasil export.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSeScope('all')}
                className={`min-h-[40px] rounded-xl text-xs font-bold ${
                  seScope === 'all' ? 'bg-espresso text-white' : 'bg-sandstone text-espresso'
                }`}
              >
                Semua SE
              </button>
              <button
                type="button"
                onClick={() => setSeScope('pick')}
                className={`min-h-[40px] rounded-xl text-xs font-bold ${
                  seScope === 'pick' ? 'bg-espresso text-white' : 'bg-sandstone text-espresso'
                }`}
              >
                Pilih SE
              </button>
            </div>
            {seScope === 'pick' && (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-warmborder p-2 space-y-1">
                {data.seReports.length === 0 && (
                  <p className="text-xs text-warmmuted px-1 py-2">Tidak ada SE pada laporan ini.</p>
                )}
                {data.seReports.map((row) => {
                  const checked = selectedSe.some((email) => email.toLowerCase() === row.seEmail.toLowerCase());
                  return (
                    <label
                      key={row.seEmail}
                      className="flex items-center gap-2 min-h-[36px] px-1 rounded-lg hover:bg-sandstone cursor-pointer"
                    >
                      <input type="checkbox" checked={checked} onChange={() => toggleExportSe(row.seEmail)} />
                      <span className="text-xs font-semibold text-espresso truncate">{row.seName || row.seEmail}</span>
                    </label>
                  );
                })}
              </div>
            )}
            {exportError && <p className="text-sm font-semibold text-rose-700">{exportError}</p>}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportFormat(null)}
                className="min-h-[46px] rounded-xl border border-warmborder text-sm font-extrabold text-espresso"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="min-h-[46px] rounded-xl bg-espresso text-white text-sm font-extrabold"
              >
                Export {exportFormat === 'pdf' ? 'PDF' : 'Excel'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
};
