// ============================================================================
// DAILY REPORT EXPORTER (PDF & EXCEL) — DEVELOPER SALES OS
// ============================================================================

import { escapeHtml } from '../security/html-escape';
import { formatOfficialKpiScore, renderSmDailySeKpiChartHtml, seDailyKpiValues, SM_DAILY_SE_KPI_METRICS } from '../sm-daily-se-kpi';

const SAFE_PHOTO_DATA_URL_RE = /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_FIELD_LOG_PATH_RE = /^\/api\/se\/field-logs\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9._-]+)*$/;

function sanitizePhotoDataUrl(raw?: string | null): string | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (SAFE_PHOTO_DATA_URL_RE.test(value) || SAFE_FIELD_LOG_PATH_RE.test(value)) {
    return escapeHtml(value);
  }
  return null;
}

export interface ExportableReportItem {
  id: number;
  cat: string;
  item: string;
  target: string;
  realisasi: string;
  catatan: string;
  statusLabel: string;
}

export interface ScorecardRowExport {
  komponen: string;
  bobot: string;
  target?: string;
  capaian?: string;
  poin: string | number;
  note?: string;
}

export interface SeScorecardSummary {
  periodLabel: string;
  total: number;
  category: string;
  rows: ScorecardRowExport[];
}

export interface DailyReportExportParams {
  projectName: string;
  seName: string;
  seEmail: string;
  dateLabel: string;
  kpiPeriodLabel?: string;
  kpiScore?: number;
  kpiCategory?: string;
  scorecardTotal: number;
  scorecardCategory: string;
  scorecardPeriodLabel?: string;
  scorecardRows?: ScorecardRowExport[];
  items: ExportableReportItem[];
}

function renderScorecardRowsHtml(rows: ScorecardRowExport[], heading: string): string {
  if (!rows || rows.length === 0) return '';
  const body = rows
    .map(
      (r) => `
      <tr>
        <td style="border:1px solid #d1d5db;padding:5px 7px;">${escapeHtml(r.komponen)}</td>
        <td style="border:1px solid #d1d5db;padding:5px 7px;text-align:center;">${escapeHtml(r.bobot)}</td>
        <td style="border:1px solid #d1d5db;padding:5px 7px;text-align:center;">${escapeHtml(r.capaian || r.target || '-')}</td>
        <td style="border:1px solid #d1d5db;padding:5px 7px;text-align:center;font-weight:700;">${escapeHtml(formatOfficialKpiScore(Number(r.poin)))}</td>
      </tr>`
    )
    .join('');
  return `
    ${heading ? `<div style="font-family:Arial,sans-serif;font-size:9pt;font-weight:800;color:#112236;margin:10px 0 4px 0;">${escapeHtml(heading)}</div>` : ''}
    <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:8pt;margin-bottom:10px;">
      <thead><tr style="background:#112236;color:#FFFFFF;">
        <th style="border:1px solid #112236;padding:6px;text-align:left;">Komponen Scorecard</th>
        <th style="border:1px solid #112236;padding:6px;">Bobot</th>
        <th style="border:1px solid #112236;padding:6px;">Capaian / Target</th>
        <th style="border:1px solid #112236;padding:6px;">Poin</th>
      </tr></thead>
      <tbody>${body}</tbody>
    </table>`;
}

function seExportKpiScore(params: DailyReportExportParams): number {
  const kpi = Number(params.kpiScore);
  if (Number.isFinite(kpi)) return kpi;
  return Number(params.scorecardTotal) || 0;
}

function seExportKpiCategory(params: DailyReportExportParams): string {
  return String(params.kpiCategory ?? params.scorecardCategory ?? '');
}

function seExportKpiLabel(params: DailyReportExportParams): string {
  return String(params.kpiPeriodLabel || 'Harian');
}

export function exportDailyReportExcel(params: DailyReportExportParams): void {
  const scoreLabel = params.scorecardPeriodLabel || seExportKpiLabel(params);
  const rowsHtml = params.items
    .map(
      (r, idx) => `
      <tr>
        <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #d1d5db;padding:6px 8px;">${escapeHtml(r.cat.toUpperCase())}</td>
        <td style="border:1px solid #d1d5db;padding:6px 8px;">${escapeHtml(r.item)}</td>
        <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${escapeHtml(r.target)}</td>
        <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;font-weight:bold;">${escapeHtml(r.realisasi)}</td>
        <td style="border:1px solid #d1d5db;padding:6px 8px;">${escapeHtml(r.catatan)}</td>
        <td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;">${escapeHtml(r.statusLabel)}</td>
      </tr>`
    )
    .join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" /></head>
<body>
  <h2 style="font-family:Arial,sans-serif;margin-bottom:4px;">LAPORAN HARIAN SALES EXECUTIVE (13 ITEM PLAYBOOK)</h2>
  <p style="font-family:Arial,sans-serif;font-size:12px;margin:2px 0;"><strong>Proyek:</strong> ${escapeHtml(params.projectName)}</p>
  <p style="font-family:Arial,sans-serif;font-size:12px;margin:2px 0;"><strong>Sales Executive:</strong> ${escapeHtml(params.seName)} (${escapeHtml(params.seEmail)})</p>
  <p style="font-family:Arial,sans-serif;font-size:12px;margin:2px 0 12px;"><strong>Tanggal:</strong> ${escapeHtml(params.dateLabel)} | <strong>KPI ${escapeHtml(seExportKpiLabel(params))}:</strong> ${escapeHtml(formatOfficialKpiScore(seExportKpiScore(params)))}/100 (${escapeHtml(seExportKpiCategory(params))})</p>
  <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;width:100%;">
    <thead>
      <tr style="background:#2C1E16;color:#FFFFFF;">
        <th style="border:1px solid #2C1E16;padding:8px;">No</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Kategori</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Item Laporan</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Target</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Realisasi</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Catatan / Progres</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  ${renderScorecardRowsHtml(params.scorecardRows || [], `RINCIAN ${scoreLabel.toUpperCase()}`)}
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeDate = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `laporan-harian-se-${safeDate}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportDailyReportPdf(params: DailyReportExportParams): void {
  const totalItems = params.items.length || 1;
  const hitCount = params.items.filter((r) => r.statusLabel === 'Tercapai').length;
  const nearCount = params.items.filter((r) => r.statusLabel === 'Mendekati').length;
  const activeCount = params.items.filter((r) => r.statusLabel === 'Berjalan').length;
  const hambatanItem = params.items.find((r) => r.id === 13);
  const hitPct = Math.round((hitCount / totalItems) * 100);
  const progressPct = Math.min(100, Math.round(((hitCount + nearCount + activeCount) / totalItems) * 100));
  const scorecardPct = Math.min(100, Math.max(0, seExportKpiScore(params)));
  const kpiLabel = seExportKpiLabel(params);
  const kpiScoreText = formatOfficialKpiScore(seExportKpiScore(params));
  const kpiCategoryText = seExportKpiCategory(params);
  const scoreLabel = params.scorecardPeriodLabel || kpiLabel;

  const statusBadge = (label: string) => {
    const l = label.toLowerCase();
    if (l === 'tercapai') return `<span class="badge badge-green">${escapeHtml(label)}</span>`;
    if (l === 'mendekati') return `<span class="badge badge-blue">${escapeHtml(label)}</span>`;
    if (l === 'berjalan') return `<span class="badge badge-amber">${escapeHtml(label)}</span>`;
    return `<span class="badge badge-slate">${escapeHtml(label)}</span>`;
  };

  const rowsHtml = params.items
    .map(
      (r, idx) => `
      <tr>
        <td style="text-align:center;font-weight:700;">${idx + 1}</td>
        <td>${escapeHtml(r.item)}</td>
        <td style="text-align:center;">${escapeHtml(r.target)}</td>
        <td style="text-align:center;font-weight:700;color:#112236;">${escapeHtml(r.realisasi)}</td>
        <td>${escapeHtml(r.catatan || '-')}</td>
        <td style="text-align:center;">${statusBadge(r.statusLabel)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Harian SE - ${escapeHtml(params.seName)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1E293B; background: #FFFFFF; margin: 0; padding: 0; font-size: 9pt; line-height: 1.42; }
    .hero-banner { background: #112236; color: #FFFFFF; border-top: 4px solid #C58B2B; padding: 14px 18px 11px 18px; border-radius: 3px 3px 0 0; }
    .hero-kicker { font-size: 7pt; letter-spacing: 1px; font-weight: 700; color: #E2B86B; text-transform: uppercase; margin-bottom: 3px; }
    .hero-title { font-size: 16pt; font-weight: 800; margin: 0 0 3px 0; color: #FFFFFF; }
    .hero-sub { font-size: 8.3pt; color: #CBD5E1; margin: 0; }
    .meta-strip { background: #1B2E45; color: #FFFFFF; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 9px 18px; border-bottom: 3px solid #C58B2B; margin-bottom: 12px; }
    .meta-label { font-size: 6.5pt; text-transform: uppercase; letter-spacing: 0.6px; color: #94A3B8; font-weight: 700; }
    .meta-val { font-size: 8.2pt; font-weight: 700; color: #FFFFFF; margin-top: 2px; word-break: break-word; }
    .sec-header { display: flex; align-items: center; gap: 7px; border-bottom: 2px solid #E2E8F0; padding-bottom: 4px; margin: 12px 0 8px 0; page-break-after: avoid; }
    .sec-num { color: #C58B2B; font-weight: 800; font-size: 10pt; }
    .sec-sep { color: #94A3B8; font-weight: 700; }
    .sec-title { color: #112236; font-weight: 800; font-size: 9.5pt; text-transform: uppercase; letter-spacing: 0.3px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
    .kpi-card { background: #FFFFFF; border: 1px solid #CBD5E1; border-top: 3px solid #112236; border-radius: 3px; padding: 7px 9px; }
    .kpi-card.gold { border-top-color: #C58B2B; }
    .kpi-card.blue { border-top-color: #1D6FE8; }
    .kpi-card.green { border-top-color: #0F8B5D; }
    .kpi-label { font-size: 6.4pt; font-weight: 700; color: #64748B; text-transform: uppercase; }
    .kpi-val { font-size: 13pt; font-weight: 800; color: #112236; margin: 2px 0; }
    .kpi-sub { font-size: 7pt; color: #475569; }
    .viz-panel { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 3px; padding: 9px 12px; margin-bottom: 10px; page-break-inside: avoid; }
    .viz-title { font-size: 8.2pt; font-weight: 700; color: #112236; margin: 0 0 7px 0; }
    .bar-row { display: grid; grid-template-columns: 145px 1fr 78px; align-items: center; gap: 8px; margin-bottom: 5px; font-size: 7.6pt; }
    .bar-row:last-child { margin-bottom: 0; }
    .bar-label { color: #334155; font-weight: 600; }
    .bar-track { height: 12px; background: #FDE8E8; border-radius: 2px; overflow: hidden; }
    .bar-track.neutral { background: #E2E8F0; }
    .bar-fill { height: 100%; background: #112236; }
    .bar-fill.gold { background: #C58B2B; }
    .bar-fill.green { background: #0F8B5D; }
    .bar-fill.blue { background: #1D6FE8; }
    .bar-val { font-weight: 700; color: #1E293B; text-align: right; }
    table { width: 100%; border-collapse: collapse; font-size: 7.9pt; margin-bottom: 10px; }
    thead th { background: #112236; color: #FFFFFF; padding: 6px 7px; text-align: left; border: 1px solid #112236; font-weight: 700; }
    tbody td { border: 1px solid #CBD5E1; padding: 5.5px 7px; vertical-align: top; color: #1E293B; }
    tbody tr:nth-child(even) td { background: #F8FAFC; }
    .badge { display: inline-block; padding: 1.5px 6px; border-radius: 3px; font-size: 6.8pt; font-weight: 700; text-transform: uppercase; }
    .badge-green { background: #DCFCE7; color: #166534; }
    .badge-blue { background: #DBEAFE; color: #1E40AF; }
    .badge-amber { background: #FEF3C7; color: #92400E; }
    .badge-slate { background: #F1F5F9; color: #475569; }
    .callout-amber { background: #FFFBEB; border: 1px solid #F59E0B; border-left: 4px solid #D97706; border-radius: 3px; padding: 8px 10px; margin-bottom: 10px; font-size: 8pt; page-break-inside: avoid; }
    .callout-amber strong { color: #92400E; }
    .signoff-box { border: 1px solid #94A3B8; border-radius: 3px; page-break-inside: avoid; }
    .signoff-head { background: #F1F5F9; border-bottom: 1px solid #CBD5E1; padding: 5px 10px; font-size: 7pt; font-weight: 700; color: #112236; text-transform: uppercase; }
    .signoff-grid { display: grid; grid-template-columns: 1fr 1fr; }
    .signoff-col { padding: 8px 12px; text-align: center; font-size: 7.6pt; color: #475569; }
    .signoff-col:first-child { border-right: 1px solid #CBD5E1; }
    .signoff-space { height: 32px; }
    .signoff-name { border-top: 1px solid #1E293B; display: inline-block; min-width: 150px; padding-top: 3px; font-weight: 700; color: #112236; }
    .footer-note { margin-top: 8px; border-top: 1px solid #CBD5E1; padding-top: 4px; display: flex; justify-content: space-between; font-size: 7pt; color: #64748B; }
  </style>
</head>
<body>
  <div class="hero-banner">
    <div class="hero-kicker">ANDARA GROUP • DIVISI SALES &amp; MARKETING &nbsp;|&nbsp; LAPORAN RESMI HARIAN SE</div>
    <h1 class="hero-title">LAPORAN HARIAN SALES EXECUTIVE</h1>
    <p class="hero-sub">${escapeHtml(params.projectName)} · Evaluasi Aktivitas Pemasaran, Prospek, Konten &amp; Target Closing</p>
  </div>
  <div class="meta-strip">
    <div><div class="meta-label">HARI / TANGGAL</div><div class="meta-val">${escapeHtml(params.dateLabel)}</div></div>
    <div><div class="meta-label">PROYEK AKTIF</div><div class="meta-val">${escapeHtml(params.projectName)}</div></div>
    <div><div class="meta-label">SALES EXECUTIVE</div><div class="meta-val">${escapeHtml(params.seName)}</div></div>
    <div><div class="meta-label">KPI ${escapeHtml(kpiLabel).toUpperCase()}</div><div class="meta-val">${escapeHtml(kpiScoreText)}/100</div></div>
  </div>

  <div class="sec-header">
    <span class="sec-num">01</span><span class="sec-sep">|</span>
    <span class="sec-title">RINGKASAN EKSEKUTIF &amp; VISUALISASI CAPAIAN HARIAN</span>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">TARGET TERCAPAI</div>
      <div class="kpi-val">${hitCount} / ${totalItems}</div>
      <div class="kpi-sub">Capaian penuh ${hitPct}% item</div>
    </div>
    <div class="kpi-card gold">
      <div class="kpi-label">AKTIF / BERJALAN</div>
      <div class="kpi-val">${nearCount + activeCount} Item</div>
      <div class="kpi-sub">${nearCount} mendekati • ${activeCount} berjalan</div>
    </div>
    <div class="kpi-card blue">
      <div class="kpi-label">KPI ${escapeHtml(kpiLabel).toUpperCase()}</div>
      <div class="kpi-val">${escapeHtml(kpiScoreText)}/100</div>
      <div class="kpi-sub">${escapeHtml(kpiCategoryText)}</div>
    </div>
    <div class="kpi-card green">
      <div class="kpi-label">EMAIL AKUN SE</div>
      <div class="kpi-val" style="font-size:9.5pt;margin:5px 0;">${escapeHtml(params.seEmail)}</div>
      <div class="kpi-sub">Tersinkron ke Developer Sales OS</div>
    </div>
  </div>

  <div class="viz-panel">
    <div class="viz-title">Visualisasi Progres Aktivitas &amp; KPI Harian</div>
    <div class="bar-row">
      <div class="bar-label">Item Tercapai Penuh</div>
      <div class="bar-track"><div class="bar-fill green" style="width:${hitPct}%;"></div></div>
      <div class="bar-val">${hitPct}% (${hitCount}/${totalItems})</div>
    </div>
    <div class="bar-row">
      <div class="bar-label">Aktivitas Berjalan</div>
      <div class="bar-track"><div class="bar-fill gold" style="width:${progressPct}%;"></div></div>
      <div class="bar-val">${progressPct}% aktif</div>
    </div>
    <div class="bar-row">
      <div class="bar-label">KPI ${escapeHtml(kpiLabel)}</div>
      <div class="bar-track neutral"><div class="bar-fill blue" style="width:${scorecardPct}%;"></div></div>
      <div class="bar-val">${escapeHtml(kpiScoreText)} / 100</div>
    </div>
  </div>

  ${renderScorecardRowsHtml(params.scorecardRows || [], `Rincian Komponen ${scoreLabel}`)}

  <div class="sec-header">
    <span class="sec-num">02</span><span class="sec-sep">|</span>
    <span class="sec-title">RINCIAN REALISASI 13 ITEM PLAYBOOK HARIAN</span>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:28px;text-align:center;">No</th>
        <th>Item Laporan (Playbook §13.1)</th>
        <th style="width:68px;text-align:center;">Target</th>
        <th style="width:82px;text-align:center;">Realisasi</th>
        <th>Catatan / Progres</th>
        <th style="width:74px;text-align:center;">Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="callout-amber">
    <strong>Catatan Hambatan &amp; Dukungan TL / SM:</strong> ${escapeHtml(hambatanItem?.catatan || 'Tidak ada hambatan khusus yang dicatat.')}
  </div>

  <div class="signoff-box">
    <div class="signoff-head">LEMBAR PENGESAHAN &amp; PERTANGGUNGJAWABAN LAPORAN • ${escapeHtml(params.dateLabel)}</div>
    <div class="signoff-grid">
      <div class="signoff-col">
        <div>Dilaporkan oleh,</div>
        <div><strong>Sales Executive</strong></div>
        <div class="signoff-space"></div>
        <div class="signoff-name">${escapeHtml(params.seName)}</div>
      </div>
      <div class="signoff-col">
        <div>Dievaluasi &amp; Diketahui oleh,</div>
        <div><strong>Team Leader / Sales Manager</strong></div>
        <div class="signoff-space"></div>
        <div class="signoff-name">Team Leader / Sales Manager</div>
      </div>
    </div>
  </div>

  <div class="footer-note">
    <span>Dokumen Resmi Operasional • ${escapeHtml(params.projectName)}</span>
    <span>Developer Sales OS · PT Andara Rejo Makmur</span>
  </div>

  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export interface SmSeLeadUpdate {
  summary: string;
  createdAt: string;
}

export interface SmSeLeadStageHistory {
  id: string;
  leadId: string;
  fromStage: string | null;
  toStage: string;
  changedByEmail: string;
  changedByName: string;
  note: string;
  changedAt: string;
}

export interface SmSeLeadFollowup {
  id?: string;
  leadId?: string;
  leadName?: string;
  phoneWa?: string;
  stage?: string;
  responseText: string;
  nextPlan: string;
  nextFollowupDate: string;
  scheduledDate?: string | null;
  completedAt?: string | null;
  createdAt: string;
  recordedBy?: string;
  ownerSeName?: string;
  ownerSeEmail?: string;
}

export interface SmSeOverdueFollowup {
  leadId: string;
  fullName: string;
  phone: string;
  stage: string;
  source: string;
  nextAction: string;
  scheduledDate: string;
  daysOverdue: number;
  statusBadge: 'Perlu Ditangani';
  ownerEmail: string;
  ownerName: string;
}

export interface SmPipelineStatusRecapGroup {
  key: 'NEW' | 'PROSPEK' | 'HOT_PROSPEK' | 'CLOSING' | 'DROP';
  label: string;
  count: number;
  leads: Array<{
    id: string;
    fullName: string;
    phone: string;
    source: string;
    stage: string;
    createdAt: string;
    notes: string;
    ownerEmail: string;
    ownerName: string;
  }>;
}

export interface SmTargetAchievementSummary {
  target: number;
  actual: number;
  diff: number;
  deficit: number;
  percentage: number;
}

export interface SmFollowupComplianceKpi {
  onTimeCount: number;
  lateCount: number;
  missedOpenCount: number;
  totalDueCount: number;
  compliancePercent: number | null;
}

export interface SmMonthlyCarryOver {
  monthStartDate: string;
  asOfDate: string;
  workingDaysElapsed: number;
  baseMonthTargetToDate: number;
  actualMonthToDate: number;
  deficitBeforeToday: number;
  accumulatedDeficit: number;
  effectiveDailyTargetToday: number;
}

export interface SmSeDetailLead {
  id?: string;
  fullName: string;
  phone?: string;
  address?: string;
  unitInterest: string;
  source: string;
  stage: string;
  bantTotal: number;
  createdAt: string;
  updatedAt?: string;
  lastActivityAt?: string;
  activityKind?: string;
  activityAt?: string;
  ownerName?: string;
  ownerEmail?: string;
  ownerRole?: string;
  staffCode?: string;
  teamLeader?: string;
  projectId?: string;
  projectName?: string;
  paymentScheme?: string;
  notes?: string;
  nextAction?: string;
  nextActionDate?: string;
  updates?: SmSeLeadUpdate[];
  stageHistory?: SmSeLeadStageHistory[];
  followups?: SmSeLeadFollowup[];
}

export interface SmSeDetailPosting {
  platform: string;
  postedUrl: string;
  title?: string;
  reportDate?: string;
  updatedAt?: string;
}

export interface SmSeDetailPayload {
  fieldLogs: Array<{
    logType: string;
    title: string;
    locationLabel: string;
    lat: number | null;
    lng: number | null;
    photoDataUrl?: string | null;
    createdAt: string;
  }>;
  leads: SmSeDetailLead[];
  followups?: SmSeLeadFollowup[];
  postings?: SmSeDetailPosting[];
  dailyNotes: Array<{
    reportDate: string;
    dialCount: number;
    connectedCallCount: number;
    canvassingContacts: number;
    canvassingBrochures: number;
    canvassingLeads: number;
    postedReels: number;
    postedWaStatus: number;
    postedStories: number;
    hambatan: string;
  }>;
  manualActivities?: Array<{
    id: string;
    activityDate: string;
    category: string;
    note: string;
    createdAt: string;
  }>;
  stageMovements?: Array<SmSeLeadStageHistory & { leadName?: string }>;
}

export interface SmTeamSeReportRow {
  seName: string;
  seEmail: string;
  role?: string;
  staffCode?: string;
  teamLeader?: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  gpsCount: number;
  latestLocation: string;
  callCount: number;
  connectedCallCount?: number;
  canvassingContacts: number;
  contentPosted: number;
  leadsToday: number;
  totalDatabaseLeads?: number;
  importedOrPriorLeadsCount?: number;
  qualifiedCount?: number;
  visitsCount?: number;
  bookingsCount: number;
  closingCount?: number;
  targetAchievement?: SmTargetAchievementSummary;
  monthlyCarryOver?: SmMonthlyCarryOver;
  followupKpi?: SmFollowupComplianceKpi;
  overdueFollowups?: SmSeOverdueFollowup[];
  dueTodayFollowups?: SmSeOverdueFollowup[];
  statusRecap?: SmPipelineStatusRecapGroup[];
  stageMovementsCount?: number;
  hambatanBantuan: string;
  scorecardPoin?: number;
  scorecardKategori?: string;
  kpiPeriod?: 'harian' | 'minggu' | 'bulan';
  kpiLabel?: string;
  kpiPoin?: number;
  kpiKategori?: string;
  kpiRows?: Array<{
    komponen: string;
    bobot: string;
    target: string;
    capaian: string;
    poin: string;
    note?: string;
  }>;
  kpiQualifiedCount?: number;
  kpiVisitsCount?: number;
  kpiBookingsCount?: number;
  kpiNetSalesCount?: number;
  kpiLeadsToday?: number;
  kpiWaSla?: number;
  scorecardRows?: Array<{
    komponen: string;
    bobot: string;
    target: string;
    capaian: string;
    poin: string;
    note?: string;
  }>;
  details?: SmSeDetailPayload;
}

export interface SmDailyReportExportParams {
  reportMode?: 'sm' | 'se';
  projectName: string;
  smName: string;
  smEmail: string;
  dateLabel: string;
  smActivities: Array<{ action: string; entity: string; created_at: string }>;
  smManualActivities?: Array<{
    id: string;
    activityDate: string;
    category: string;
    note: string;
    createdAt: string;
  }>;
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
  periodKey?: 'harian' | 'minggu' | 'bulan';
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
  seReports: SmTeamSeReportRow[];
  scorecardSummary?: SeScorecardSummary;
  ownLeads?: SmSeDetailLead[];
  ownPostings?: SmSeDetailPosting[];
  smRole?: string;
  smStaffCode?: string;
  seScopeLabel?: string;
}

export function scopeSmDailyReportExport(
  seReports: SmTeamSeReportRow[],
  selectedEmails: string[] | null
): {
  seReports: SmTeamSeReportRow[];
  teamTotals: SmDailyReportExportParams['teamTotals'];
  teamTargetAchievement?: SmTargetAchievementSummary;
  teamFollowupKpi?: SmFollowupComplianceKpi;
  statusRecap?: SmPipelineStatusRecapGroup[];
  overdueFollowupsBySe?: SmDailyReportExportParams['overdueFollowupsBySe'];
} {
  const selected = selectedEmails
    ? new Set(selectedEmails.map((email) => email.trim().toLowerCase()).filter(Boolean))
    : null;
  const rows = selected
    ? seReports.filter((row) => selected.has(String(row.seEmail || '').toLowerCase()))
    : seReports;

  const targetSum = rows.reduce((sum, row) => sum + (row.targetAchievement?.target ?? 0), 0);
  const actualSum = rows.reduce((sum, row) => sum + (row.targetAchievement?.actual ?? row.leadsToday), 0);
  const hasTarget = rows.some((row) => Boolean(row.targetAchievement));

  const onTimeCount = rows.reduce((sum, row) => sum + (row.followupKpi?.onTimeCount ?? 0), 0);
  const lateCount = rows.reduce((sum, row) => sum + (row.followupKpi?.lateCount ?? 0), 0);
  const missedOpenCount = rows.reduce((sum, row) => sum + (row.followupKpi?.missedOpenCount ?? 0), 0);
  const totalDueCount = rows.reduce((sum, row) => sum + (row.followupKpi?.totalDueCount ?? 0), 0);

  const recapOrder: Array<{ key: SmPipelineStatusRecapGroup['key']; label: string }> = [
    { key: 'NEW', label: 'New' },
    { key: 'PROSPEK', label: 'Prospek' },
    { key: 'HOT_PROSPEK', label: 'Hot Prospek' },
    { key: 'CLOSING', label: 'Closing' },
    { key: 'DROP', label: 'Drop' },
  ];
  const recapMap = new Map<SmPipelineStatusRecapGroup['key'], SmPipelineStatusRecapGroup>(
    recapOrder.map((g) => [g.key, { key: g.key, label: g.label, count: 0, leads: [] }])
  );
  for (const row of rows) {
    for (const grp of row.statusRecap || []) {
      const targetGrp = recapMap.get(grp.key);
      if (!targetGrp) continue;
      targetGrp.count += grp.count;
      targetGrp.leads.push(...grp.leads);
    }
  }

  return {
    seReports: rows,
    teamTotals: {
      totalSe: rows.length,
      checkedInCount: rows.filter((row) => Boolean(row.checkInAt)).length,
      totalGpsLogs: rows.reduce((sum, row) => sum + row.gpsCount, 0),
      totalCalls: rows.reduce((sum, row) => sum + row.callCount, 0),
      totalCanvassing: rows.reduce((sum, row) => sum + row.canvassingContacts, 0),
      totalContentPosted: rows.reduce((sum, row) => sum + row.contentPosted, 0),
      totalLeadsToday: rows.reduce((sum, row) => sum + row.leadsToday, 0),
      totalDatabaseLeads: rows.reduce(
        (sum, row) => sum + (row.totalDatabaseLeads ?? row.details?.leads?.length ?? row.leadsToday),
        0
      ),
      totalImportedOrPriorLeads: rows.reduce((sum, row) => sum + (row.importedOrPriorLeadsCount ?? 0), 0),
      totalBookingsToday: rows.reduce((sum, row) => sum + row.bookingsCount, 0),
      totalClosing: rows.reduce((sum, row) => sum + (row.closingCount ?? 0), 0),
      totalOverdueFollowups: rows.reduce((sum, row) => sum + (row.overdueFollowups?.length ?? 0), 0),
      totalAccumulatedDeficit: rows.reduce((sum, row) => sum + (row.monthlyCarryOver?.accumulatedDeficit ?? 0), 0),
    },
    teamTargetAchievement: hasTarget
      ? {
          target: targetSum,
          actual: actualSum,
          diff: actualSum - targetSum,
          deficit: Math.max(0, targetSum - actualSum),
          percentage: targetSum > 0 ? Math.round((actualSum / targetSum) * 1000) / 10 : 0,
        }
      : undefined,
    teamFollowupKpi: {
      onTimeCount,
      lateCount,
      missedOpenCount,
      totalDueCount,
      compliancePercent: totalDueCount > 0 ? Math.round((onTimeCount / totalDueCount) * 1000) / 10 : null,
    },
    statusRecap: recapOrder.map((g) => recapMap.get(g.key)!),
    overdueFollowupsBySe: rows
      .filter((row) => (row.overdueFollowups?.length ?? 0) > 0)
      .map((row) => ({
        seName: row.seName,
        seEmail: row.seEmail,
        staffCode: row.staffCode,
        overdueCount: row.overdueFollowups!.length,
        items: row.overdueFollowups!,
      })),
  };
}

const ANDARA_DETAIL_HEADERS = [
  'Waktu (WIB)',
  'Peran',
  'ID Staf',
  'Nama Staf',
  'TL',
  'Jenis',
  'Nama Prospek',
  'No. Telepon',
  'Alamat',
  'Sumber Lead',
  'Status Pipeline',
  'Pemilik',
  'Proyek',
  'Unit',
  'Cara Pembayaran',
  'Catatan',
  'Rencana Tindak Lanjut',
  'Tgl Tindak Lanjut',
  'Kanal Posting',
  'Link Posting',
  'Update 1',
  'Update 2',
] as const;

function dashText(value: unknown): string {
  const s = String(value ?? '').trim();
  return s || '-';
}

function escapeCellHtml(value: unknown): string {
  return escapeHtml(dashText(value)).replace(/\r?\n/g, '<br/>');
}

function formatWibDateTime(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
}

function formatShortWib(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const datePart = d.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit' });
  const timePart = d.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
  return `${datePart}, ${timePart}`;
}

type SmSeDetailRow = { ts: number; cells: string[] };

function formatLeadFollowups(lead: SmSeDetailLead): string {
  const items = lead.followups || [];
  if (items.length === 0) return '';
  return items
    .map((item, idx) => {
      const when = formatShortWib(item.createdAt);
      const by = item.recordedBy ? ` · ${item.recordedBy}` : '';
      return `${idx + 1}. [${when}${by}] ${item.responseText} | Rencana: ${item.nextPlan} | Berikutnya: ${item.nextFollowupDate || '-'}`;
    })
    .join('\n');
}

function collectSeFollowups(report: SmTeamSeReportRow): SmSeLeadFollowup[] {
  if (report.details?.followups && report.details.followups.length > 0) return report.details.followups;
  const fromLeads: SmSeLeadFollowup[] = [];
  for (const lead of report.details?.leads || []) {
    for (const item of lead.followups || []) {
      fromLeads.push({
        ...item,
        leadId: item.leadId || lead.id,
        leadName: item.leadName || lead.fullName,
        phoneWa: item.phoneWa || lead.phone,
        stage: item.stage || lead.stage,
        ownerSeName: item.ownerSeName || report.seName,
        ownerSeEmail: item.ownerSeEmail || report.seEmail,
      });
    }
  }
  return fromLeads;
}

function buildLeadDetailRow(lead: SmSeDetailLead): SmSeDetailRow {
  const role = dashText(lead.ownerRole || 'SE');
  const staffName = dashText(lead.ownerName || lead.ownerEmail);
  const tl = dashText(lead.teamLeader);
  const fullName = dashText(lead.fullName);
  const ownerLabel = `${fullName} (${role}${lead.staffCode ? ` ${lead.staffCode}` : ''} ${staffName} - TL ${
    tl === '-' ? 'belum ditetapkan' : tl
  })`;
  const updates = lead.updates || [];
  const followupText = formatLeadFollowups(lead);
  const update1 = updates[0] ? `[${formatShortWib(updates[0].createdAt)}] ${updates[0].summary}` : '-';
  const update2 = updates[1] ? `[${formatShortWib(updates[1].createdAt)}] ${updates[1].summary}` : '-';
  const activityAt = lead.activityAt || lead.createdAt;
  const ts = new Date(activityAt).getTime();
  const notes = [dashText(lead.notes) === '-' ? '' : dashText(lead.notes), followupText ? `Follow-up:\n${followupText}` : '']
    .filter(Boolean)
    .join('\n');
  return {
    ts: Number.isNaN(ts) ? 0 : ts,
    cells: [
      formatWibDateTime(activityAt),
      role,
      dashText(lead.staffCode),
      staffName,
      tl,
      dashText(lead.activityKind || 'Prospek masuk'),
      fullName,
      dashText(lead.phone),
      dashText(lead.address),
      dashText(lead.source),
      dashText(lead.stage),
      ownerLabel,
      dashText(lead.projectName || lead.projectId),
      dashText(lead.unitInterest),
      dashText(lead.paymentScheme),
      notes || '-',
      dashText(lead.nextAction),
      dashText(lead.nextActionDate),
      '-',
      '-',
      update1,
      update2,
    ],
  };
}

function buildPostingDetailRow(
  posting: SmSeDetailPosting,
  staff: { name: string; role?: string; staffCode?: string; teamLeader?: string }
): SmSeDetailRow {
  const waktu = posting.updatedAt || posting.reportDate;
  const ts = new Date(waktu || '').getTime();
  return {
    ts: Number.isNaN(ts) ? 0 : ts,
    cells: [
      formatWibDateTime(waktu),
      dashText(staff.role || 'SE'),
      dashText(staff.staffCode),
      dashText(staff.name),
      dashText(staff.teamLeader),
      'Posting',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      dashText(posting.platform),
      dashText(posting.postedUrl),
      '-',
      '-',
    ],
  };
}

export function exportSmDailyReportExcel(params: SmDailyReportExportParams): void {
  const seRowsHtml = params.seReports
    .map(
      (r, idx) => `
      <tr>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(r.seName)} (${escapeHtml(r.seEmail)})</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Belum'}</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.gpsCount} (${escapeHtml(r.latestLocation || '-')})</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.callCount}</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.canvassingContacts}</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.contentPosted}</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.leadsToday}</td>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${r.bookingsCount}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(r.hambatanBantuan || '-')}</td>
      </tr>`
    )
    .join('');

  const seDetailRowsHtml = params.seReports
    .flatMap((r) => {
      const logs = (r.details?.fieldLogs || []).map(
        (l) => {
          const coordText = l.lat != null && l.lng != null ? `${Number(l.lat).toFixed(5)}, ${Number(l.lng).toFixed(5)}` : '-';
          return `
      <tr>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(r.seName)}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${new Date(l.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(l.logType)}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(l.title || '-')}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(l.locationLabel || '-')} (Koordinat: ${escapeHtml(coordText)})${l.photoDataUrl ? ' [Ada Bukti Foto]' : ''}</td>
      </tr>`;
        }
      );
      const manuals = (r.details?.manualActivities || []).map(
        (m) => `
      <tr>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(r.seName)}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(m.activityDate)}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">KANTOR (${escapeHtml(m.category)})</td>
        <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(m.note)}</td>
        <td style="border:1px solid #d1d5db;padding:6px;">Aktivitas Manual Kantor</td>
      </tr>`
      );
      return [...logs, ...manuals];
    })
    .join('');

  const detailRows: SmSeDetailRow[] = [];
  for (const r of params.seReports) {
    for (const ld of r.details?.leads || []) detailRows.push(buildLeadDetailRow(ld));
    for (const p of r.details?.postings || []) {
      detailRows.push(
        buildPostingDetailRow(p, {
          name: r.seName,
          role: r.role || 'SE',
          staffCode: r.staffCode,
          teamLeader: r.teamLeader,
        })
      );
    }
  }
  for (const ld of params.ownLeads || []) detailRows.push(buildLeadDetailRow(ld));
  for (const p of params.ownPostings || []) {
    detailRows.push(
      buildPostingDetailRow(p, {
        name: params.smName,
        role: params.smRole || 'SM',
        staffCode: params.smStaffCode,
        teamLeader: '',
      })
    );
  }
  detailRows.sort((a, b) => a.ts - b.ts);
  const detailHeadHtml = ANDARA_DETAIL_HEADERS.map(
    (h) => `<th style="border:1px solid #2C1E16;padding:5px;">${escapeHtml(h)}</th>`
  ).join('');
  const detailRowsHtml = detailRows
    .map(
      (row) =>
        `<tr>${row.cells
          .map((cell) => `<td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeCellHtml(cell)}</td>`)
          .join('')}</tr>`
    )
    .join('');

  const followupRowsHtml = params.seReports
    .flatMap((r) => {
      const items = collectSeFollowups(r);
      if (items.length === 0) {
        return [
          `<tr>
            <td style="border:1px solid #d1d5db;padding:5px;">${escapeHtml(r.seName)}</td>
            <td colspan="6" style="border:1px solid #d1d5db;padding:5px;text-align:center;color:#64748b;">Tidak ada follow-up pada periode ini.</td>
          </tr>`,
        ];
      }
      return items.map(
        (item) => `<tr>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(r.seName)}</td>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(item.leadName || '-')}<br/>${escapeHtml(item.phoneWa || '-')}</td>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(formatWibDateTime(item.createdAt))}</td>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(item.responseText)}</td>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(item.nextPlan)}</td>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(item.nextFollowupDate || '-')}</td>
            <td style="border:1px solid #d1d5db;padding:5px;vertical-align:top;">${escapeHtml(item.recordedBy || '-')}</td>
          </tr>`
      );
    })
    .join('');

  const isSeOnly = params.reportMode === 'se';
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body>
    <h2>${isSeOnly ? 'LAPORAN HARIAN SALES EXECUTIVE (DETAIL AKTIVITAS)' : 'LAPORAN HARIAN SALES MANAGER & TIM SE'} — ${escapeHtml(params.projectName)}</h2>
    <p><strong>${isSeOnly ? 'Sales Executive' : 'Sales Manager'}:</strong> ${escapeHtml(params.smName)} (${escapeHtml(params.smEmail)}) | <strong>Tanggal:</strong> ${escapeHtml(params.dateLabel)}</p>
    ${!isSeOnly && params.seScopeLabel ? `<p><strong>Cakupan SE:</strong> ${escapeHtml(params.seScopeLabel)}</p>` : ''}
    <p>${isSeOnly ? '' : `<strong>Aktivitas SM Hari Ini:</strong> ${params.smActivities.length} aksi tercatat | <strong>Total SE:</strong> ${params.teamTotals.totalSe} | `}<strong>Absen Hadir:</strong> ${params.teamTotals.checkedInCount} | <strong>GPS:</strong> ${params.teamTotals.totalGpsLogs} | <strong>Call:</strong> ${params.teamTotals.totalCalls} | <strong>Leads:</strong> ${params.teamTotals.totalLeadsToday} | <strong>Booking:</strong> ${params.teamTotals.totalBookingsToday}</p>
    ${
      isSeOnly && params.scorecardSummary
        ? renderScorecardRowsHtml(
            params.scorecardSummary.rows,
            `SCORECARD ${params.scorecardSummary.periodLabel.toUpperCase()}: ${formatOfficialKpiScore(params.scorecardSummary.total)} Poin (${params.scorecardSummary.category})`
          )
        : ''
    }
    <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:12px;">
      <thead><tr style="background:#112236;color:#FFFFFF;">
        <th style="border:1px solid #112236;padding:6px;">No</th>
        <th style="border:1px solid #112236;padding:6px;">Nama SE</th>
        <th style="border:1px solid #112236;padding:6px;">Absen Masuk</th>
        <th style="border:1px solid #112236;padding:6px;">GPS & Lokasi</th>
        <th style="border:1px solid #112236;padding:6px;">Call</th>
        <th style="border:1px solid #112236;padding:6px;">Canvassing</th>
        <th style="border:1px solid #112236;padding:6px;">Konten</th>
        <th style="border:1px solid #112236;padding:6px;">Lead Baru</th>
        <th style="border:1px solid #112236;padding:6px;">Booking</th>
        <th style="border:1px solid #112236;padding:6px;">Hambatan</th>
      </tr></thead>
      <tbody>${seRowsHtml}</tbody>
    </table>
    ${
      isSeOnly
        ? ''
        : `<h3 style="margin-top:16px;">GRAFIK KPI PER SE</h3>
    <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:12px;">
      <thead><tr style="background:#112236;color:#FFFFFF;">
        <th style="border:1px solid #112236;padding:6px;">Sales Executive</th>
        <th style="border:1px solid #112236;padding:6px;">KPI ${escapeHtml(params.seReports[0]?.kpiLabel || 'Harian')} /100</th>
        ${SM_DAILY_SE_KPI_METRICS.map((metric) => `<th style="border:1px solid #112236;padding:6px;">${metric.label}</th>`).join('')}
      </tr></thead>
      <tbody>${params.seReports
        .map((r) => {
          const values = seDailyKpiValues(r);
          return `<tr>
            <td style="border:1px solid #d1d5db;padding:6px;">${escapeHtml(r.seName)} (${escapeHtml(r.seEmail)})</td>
            <td style="border:1px solid #d1d5db;padding:6px;text-align:center;font-weight:700;">${escapeHtml(formatOfficialKpiScore(r.kpiPoin ?? r.scorecardPoin))}</td>
            ${SM_DAILY_SE_KPI_METRICS.map((metric) => `<td style="border:1px solid #d1d5db;padding:6px;text-align:center;">${values[metric.key]}</td>`).join('')}
          </tr>`;
        })
        .join('')}</tbody>
    </table>`
    }
    <h3 style="margin-top:16px;">RINCIAN AKTIVITAS DETAIL PER SE (ABSEN, GPS, CALL &amp; KANTOR)</h3>
    <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:12px;">
      <thead><tr style="background:#1E293B;color:#FFFFFF;">
        <th style="border:1px solid #1E293B;padding:6px;">Nama SE</th>
        <th style="border:1px solid #1E293B;padding:6px;">Waktu (WIB)</th>
        <th style="border:1px solid #1E293B;padding:6px;">Jenis</th>
        <th style="border:1px solid #1E293B;padding:6px;">Aktivitas / Prospek</th>
        <th style="border:1px solid #1E293B;padding:6px;">Lokasi / Sumber</th>
      </tr></thead>
      <tbody>${seDetailRowsHtml || '<tr><td colspan="5" style="border:1px solid #d1d5db;padding:6px;text-align:center;">Belum ada rincian aktivitas SE pada periode ini.</td></tr>'}</tbody>
    </table>
    <h3 style="margin-top:16px;">RINCIAN DETAIL LEAD &amp; POSTING (FORMAT LENGKAP)</h3>
    <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:11px;">
      <thead><tr style="background:#2C1E16;color:#FFFFFF;">${detailHeadHtml}</tr></thead>
      <tbody>${detailRowsHtml || '<tr><td colspan="22" style="border:1px solid #d1d5db;padding:6px;text-align:center;">Belum ada detail lead/posting pada periode ini.</td></tr>'}</tbody>
    </table>
    <h3 style="margin-top:16px;">HASIL FOLLOW-UP LEAD PER SALES EXECUTIVE</h3>
    <table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:11px;">
      <thead><tr style="background:#0F3D2E;color:#FFFFFF;">
        <th style="border:1px solid #0F3D2E;padding:6px;">Nama SE</th>
        <th style="border:1px solid #0F3D2E;padding:6px;">Lead</th>
        <th style="border:1px solid #0F3D2E;padding:6px;">Waktu (WIB)</th>
        <th style="border:1px solid #0F3D2E;padding:6px;">Hasil Follow-up</th>
        <th style="border:1px solid #0F3D2E;padding:6px;">Rencana</th>
        <th style="border:1px solid #0F3D2E;padding:6px;">Tgl Berikutnya</th>
        <th style="border:1px solid #0F3D2E;padding:6px;">Dicatat oleh</th>
      </tr></thead>
      <tbody>${followupRowsHtml}</tbody>
    </table>
  </body></html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${isSeOnly ? 'laporan-harian-se-detail' : 'laporan-harian-sm'}-${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSmDailyReportPdf(params: SmDailyReportExportParams): void {
  const isSeOnly = params.reportMode === 'se';
  const periodKey = params.periodKey || params.seReports[0]?.kpiPeriod || 'harian';
  const periodTitle =
    periodKey === 'bulan' ? 'BULANAN' : periodKey === 'minggu' ? 'MINGGUAN' : 'HARIAN';
  const todayWibIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const seRowsHtml = params.seReports
    .map((r, idx) => {
      const ta = r.targetAchievement;
      const targetStr = ta ? `${ta.actual}/${ta.target} (${ta.percentage}%)` : `${r.leadsToday}`;
      const diffStr = ta ? (ta.diff >= 0 ? `+${ta.diff}` : `${ta.diff}`) : '-';
      const carryDef = r.monthlyCarryOver?.accumulatedDeficit ?? 0;
      const fuPct =
        r.followupKpi?.compliancePercent !== null && r.followupKpi?.compliancePercent !== undefined
          ? `${r.followupKpi.compliancePercent}% (${r.followupKpi.onTimeCount}/${r.followupKpi.totalDueCount})`
          : 'Belum ada jadwal';
      const overdueCount = r.overdueFollowups?.length ?? 0;
      return `
      <tr>
        <td style="text-align:center;font-weight:700;">${idx + 1}</td>
        <td><strong>${escapeHtml(r.seName)}</strong><br/><span style="font-size:7pt;color:#64748B;">${escapeHtml(r.seEmail)}</span></td>
        <td style="text-align:center;">${r.checkInAt ? escapeHtml(new Date(r.checkInAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })) + ' WIB' : '<span style="color:#B91C1C;">Belum</span>'}</td>
        <td><strong>${escapeHtml(r.gpsCount)} titik</strong><br/><span style="font-size:7pt;color:#475569;">${escapeHtml(r.latestLocation || '-')}</span></td>
        <td style="text-align:center;font-weight:700;">${escapeHtml(r.callCount)} / ${escapeHtml(r.canvassingContacts)}</td>
        <td style="text-align:center;font-weight:700;color:#0F8B5D;">${escapeHtml(targetStr)}<br/><span style="font-size:6.8pt;color:#475569;">Selisih: ${escapeHtml(diffStr)} · Akum. kurang: ${escapeHtml(carryDef)} · DB: ${escapeHtml(r.totalDatabaseLeads ?? r.details?.leads?.length ?? r.leadsToday)}</span></td>
        <td style="text-align:center;">${escapeHtml(fuPct)}${overdueCount > 0 ? `<br/><span style="color:#B91C1C;font-weight:700;">${overdueCount} Perlu Ditangani</span>` : ''}</td>
        <td style="text-align:center;font-weight:700;color:#112236;">${escapeHtml(r.bookingsCount)} / ${escapeHtml(r.closingCount ?? 0)}</td>
      </tr>`;
    })
    .join('');

  const smRowsHtml =
    params.smActivities.length === 0
      ? '<tr><td colspan="3" style="text-align:center;color:#64748B;">Belum ada aksi audit SM tercatat pada tanggal ini.</td></tr>'
      : params.smActivities
          .slice(0, 12)
          .map(
            (a) => `
        <tr>
          <td>${escapeHtml(new Date(a.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))} WIB</td>
          <td><strong>${escapeHtml(a.action)}</strong></td>
          <td>${escapeHtml(a.entity)}</td>
        </tr>`
          )
          .join('');

  const perSeDetailBlocksHtml = params.seReports
    .map((r) => {
      const notes = r.details?.dailyNotes || [];
      const logs = r.details?.fieldLogs || [];
      const leads = r.details?.leads || [];
      const followups = collectSeFollowups(r);

      const notesHtml =
        notes.length === 0
          ? '<tr><td colspan="5" style="text-align:center;color:#64748B;">Belum ada catatan harian tertulis.</td></tr>'
          : notes
              .map(
                (n) => `
          <tr>
            <td>${escapeHtml(n.reportDate || '-')}</td>
            <td style="text-align:center;">${escapeHtml(n.dialCount)} dial / ${escapeHtml(n.connectedCallCount)} tersambung</td>
            <td style="text-align:center;">${escapeHtml(n.canvassingContacts)} kontak / ${escapeHtml(n.canvassingBrochures)} brosur / ${escapeHtml(n.canvassingLeads)} lead</td>
            <td style="text-align:center;">${escapeHtml(n.postedReels)} reels / ${escapeHtml(n.postedWaStatus)} WA / ${escapeHtml(n.postedStories)} story</td>
            <td>${escapeHtml(n.hambatan || '-')}</td>
          </tr>`
              )
              .join('');

      const logsHtml =
        logs.length === 0
          ? '<tr><td colspan="5" style="text-align:center;color:#64748B;">Belum ada log lapangan (absen/GPS/call).</td></tr>'
          : logs
              .slice(0, 25)
              .map((l) => {
                const coordStr =
                  l.lat != null && l.lng != null
                    ? `${Number(l.lat).toFixed(5)}, ${Number(l.lng).toFixed(5)}`
                    : '-';
                const locDisplay = l.locationLabel
                  ? `${escapeHtml(l.locationLabel)}<br/><span style="font-size:6.8pt;color:#475569;font-family:Consolas,monospace;">Koordinat: ${escapeHtml(coordStr)}</span>`
                  : `<span style="font-family:Consolas,monospace;">${escapeHtml(coordStr)}</span>`;
                const safePhotoUrl = sanitizePhotoDataUrl(l.photoDataUrl);
                const photoCell = safePhotoUrl
                  ? `<img src="${safePhotoUrl}" alt="Bukti" style="width:52px;height:52px;object-fit:cover;border-radius:4px;border:1px solid #CBD5E1;display:block;" />`
                  : '<span style="color:#94A3B8;font-size:7pt;">-</span>';
                return `
          <tr>
            <td>${escapeHtml(new Date(l.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))} WIB</td>
            <td style="font-weight:700;">${escapeHtml(l.logType)}</td>
            <td>${escapeHtml(l.title || '-')}</td>
            <td>${locDisplay}</td>
            <td style="text-align:center;">${photoCell}</td>
          </tr>`;
              })
              .join('');

      const leadsHtml =
        leads.length === 0
          ? '<tr><td colspan="7" style="text-align:center;color:#64748B;">Belum ada prospek/lead pada periode ini.</td></tr>'
          : leads
              .map((ld) => {
                const ownerLabel = dashText(
                  `${ld.ownerRole || 'SE'}${ld.staffCode ? ` ${ld.staffCode}` : ''} ${ld.ownerName || ld.ownerEmail || r.seName}`
                );
                const stageHist = ld.stageHistory || [];
                const stageHistHtml =
                  stageHist.length === 0
                    ? '<span style="color:#64748B;">Riwayat status: Tidak tercatat</span>'
                    : stageHist
                        .map(
                          (h) =>
                            `[${escapeHtml(formatShortWib(h.changedAt))}] ${escapeHtml(h.fromStage || 'MASUK')} → ${escapeHtml(h.toStage)} (${escapeHtml(h.changedByName || h.changedByEmail || '-')})${h.note ? `: ${escapeHtml(h.note)}` : ''}`
                        )
                        .join('<br/>');
                const followupHtml = formatLeadFollowups(ld)
                  .split('\n')
                  .filter(Boolean)
                  .map((line) => escapeHtml(line))
                  .join('<br/>');
                const isOverdue =
                  Boolean(ld.nextActionDate) &&
                  String(ld.nextActionDate).slice(0, 10) < todayWibIso &&
                  !['PPJB_AKAD', 'CLOSED_LOST'].includes(String(ld.stage || '').toUpperCase());
                return `
          <tr>
            <td style="white-space:nowrap;">${escapeHtml(formatShortWib(ld.createdAt))}${ld.activityKind === 'Database / Import' ? '<br/><span style="display:inline-block;margin-top:2px;padding:1px 4px;border-radius:3px;background:#FEF3C7;color:#92400E;font-size:6.3pt;font-weight:700;">Database / Import</span>' : ''}</td>
            <td><strong>${escapeHtml(ld.fullName)}</strong><br/><span style="font-size:6.8pt;color:#475569;">${escapeHtml(dashText(ld.phone))} · ${escapeHtml(dashText(ld.address))}</span><br/><span style="font-size:6.8pt;color:#475569;">${escapeHtml(ownerLabel)} · ${escapeHtml(dashText(ld.projectName || ld.projectId))}</span></td>
            <td>${escapeHtml(dashText(ld.unitInterest))}<br/><span style="font-size:6.8pt;color:#475569;">${escapeHtml(dashText(ld.paymentScheme))}</span></td>
            <td>${escapeHtml(dashText(ld.source))}</td>
            <td><strong>${escapeHtml(dashText(ld.stage))}</strong><br/><span style="font-size:6.8pt;color:#475569;">BANT ${escapeHtml(ld.bantTotal)}</span></td>
            <td>${escapeHtml(dashText(ld.notes))}<br/><span style="font-size:6.8pt;color:#1E293B;">${stageHistHtml}</span>${followupHtml ? `<br/><span style="font-size:6.8pt;color:#0F3D2E;">${followupHtml}</span>` : ''}</td>
            <td>${escapeHtml(dashText(ld.nextAction))}<br/><span style="font-size:6.8pt;color:#475569;">${escapeHtml(dashText(ld.nextActionDate))}</span>${isOverdue ? '<br/><span style="color:#B91C1C;font-weight:700;">Perlu Ditangani</span>' : ''}</td>
          </tr>`;
              })
              .join('');

      const seRecap = r.statusRecap || [];
      const seRecapHtml =
        seRecap.length === 0
          ? ''
          : `<div style="font-size:7.4pt;font-weight:700;color:#475569;margin:6px 0 4px 0;">Rekap Pengelompokan Status Pipeline (${escapeHtml(r.seName)})</div>
        <table>
          <thead><tr><th style="width:105px;">Status</th><th style="width:55px;text-align:center;">Jumlah</th><th>Daftar Lead &amp; Keterangan</th></tr></thead>
          <tbody>${seRecap
            .map((grp) => {
              const listText =
                grp.leads.length === 0
                  ? '<span style="color:#64748B;">Tidak ada lead</span>'
                  : grp.leads
                      .map((item) => `<strong>${escapeHtml(item.fullName)}</strong> (${escapeHtml(item.source)})${item.notes ? ` — ${escapeHtml(item.notes.slice(0, 80))}` : ''}`)
                      .join('<br/>');
              return `<tr><td><strong>${escapeHtml(grp.label)}</strong></td><td style="text-align:center;font-weight:700;">${grp.count}</td><td>${listText}</td></tr>`;
            })
            .join('')}</tbody>
        </table>`;

      const manuals = r.details?.manualActivities || [];
      const manualsHtml =
        manuals.length === 0
          ? '<tr><td colspan="3" style="text-align:center;color:#64748B;">Belum ada catatan aktivitas kantor / non-lead.</td></tr>'
          : manuals
              .map(
                (m) => `
          <tr>
            <td style="width:90px;">${escapeHtml(m.activityDate)}</td>
            <td style="width:140px;font-weight:700;">${escapeHtml(m.category)}</td>
            <td>${escapeHtml(m.note)}</td>
          </tr>`
              )
              .join('');

      const postings = r.details?.postings || [];
      const postingsHtml =
        postings.length === 0
          ? '<tr><td colspan="4" style="text-align:center;color:#64748B;">Belum ada aktivitas konten / posting pada tanggal ini.</td></tr>'
          : postings
              .map(
                (p) => `
          <tr>
            <td style="width:90px;">${escapeHtml(p.updatedAt ? formatShortWib(p.updatedAt) : p.reportDate || '-')}</td>
            <td style="width:110px;font-weight:700;">${escapeHtml(p.platform || '-')}</td>
            <td>${escapeHtml(p.title || '-')}</td>
            <td style="width:140px;">${escapeHtml(p.postedUrl || '-')}</td>
          </tr>`
              )
              .join('');

      return `
      <div style="border:1px solid #CBD5E1;border-radius:3px;padding:8px 10px;margin-bottom:10px;page-break-inside:avoid;">
        <div style="font-weight:800;color:#112236;font-size:8.6pt;margin-bottom:6px;border-bottom:1px solid #E2E8F0;padding-bottom:4px;">
          ${escapeHtml(r.seName)} <span style="font-weight:400;color:#64748B;font-size:7.6pt;">(${escapeHtml(r.seEmail)}) — ${logs.length} log lapangan · ${leads.length} lead · ${notes.length} catatan harian · ${manuals.length} aktivitas kantor · ${postings.length} posting</span>
        </div>
        ${isSeOnly ? '' : renderSmDailySeKpiChartHtml(r)}
        <div style="font-size:7.4pt;font-weight:700;color:#475569;margin:4px 0;">A. Catatan Harian Playbook (Call, Canvassing, Konten &amp; Hambatan)</div>
        <table>
          <thead><tr><th>Tanggal</th><th>Telepon</th><th>Canvassing</th><th>Konten</th><th>Hambatan</th></tr></thead>
          <tbody>${notesHtml}</tbody>
        </table>
        <div style="font-size:7.4pt;font-weight:700;color:#475569;margin:4px 0;">B. Rincian Log Lapangan (Absen, GPS, Call, Koordinat &amp; Bukti Foto)${logs.length > 25 ? ` — menampilkan 25 dari ${logs.length} log` : ''}</div>
        <table>
          <thead><tr><th style="width:105px;">Waktu</th><th style="width:68px;">Tipe</th><th>Aktivitas</th><th>Lokasi &amp; Titik Koordinat</th><th style="width:64px;text-align:center;">Foto</th></tr></thead>
          <tbody>${logsHtml}</tbody>
        </table>
        <div style="font-size:7.4pt;font-weight:700;color:#475569;margin:4px 0;">C. Daftar Prospek / Lead Ditangani (${leads.length})</div>
        <table>
          <thead><tr><th>Tanggal Masuk</th><th>Prospek &amp; Pemilik</th><th>Unit &amp; Pembayaran</th><th>Sumber</th><th>Pipeline</th><th>Catatan &amp; Riwayat Status</th><th>Rencana Tindak Lanjut</th></tr></thead>
          <tbody>${leadsHtml}</tbody>
        </table>
        ${seRecapHtml}
        <div style="font-size:7.4pt;font-weight:700;color:#475569;margin:4px 0;">D. Catatan Aktivitas Harian Kantor / Non-Lead</div>
        <table>
          <thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian Kegiatan</th></tr></thead>
          <tbody>${manualsHtml}</tbody>
        </table>
        <div style="font-size:7.4pt;font-weight:700;color:#475569;margin:4px 0;">E. Aktivitas Konten &amp; Posting (${postings.length})</div>
        <table>
          <thead><tr><th>Waktu</th><th>Kanal</th><th>Judul / Keterangan</th><th>Tautan</th></tr></thead>
          <tbody>${postingsHtml}</tbody>
        </table>
        <div style="font-size:7.4pt;font-weight:700;color:#475569;margin:4px 0;">F. Hasil Follow-up Lead (${followups.length})</div>
        <table>
          <thead><tr><th>Waktu</th><th>Lead</th><th>Hasil Follow-up</th><th>Rencana</th><th>Tgl Berikutnya</th><th>Dicatat oleh</th></tr></thead>
          <tbody>${
            followups.length === 0
              ? '<tr><td colspan="6" style="text-align:center;color:#64748B;">Tidak ada follow-up pada periode ini.</td></tr>'
              : followups
                  .map(
                    (item) => `
          <tr>
            <td>${escapeHtml(formatWibDateTime(item.createdAt))}</td>
            <td>${escapeHtml(item.leadName || '-')}<br/><span style="font-size:6.8pt;color:#475569;">${escapeHtml(item.phoneWa || '-')}</span></td>
            <td>${escapeHtml(item.responseText)}</td>
            <td>${escapeHtml(item.nextPlan)}</td>
            <td>${escapeHtml(item.nextFollowupDate || '-')}</td>
            <td>${escapeHtml(item.recordedBy || '-')}</td>
          </tr>`
                  )
                  .join('')
          }</tbody>
        </table>
      </div>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Harian SM & Tim SE - ${escapeHtml(params.smName)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1E293B; background: #FFFFFF; margin: 0; padding: 0; font-size: 8.8pt; line-height: 1.4; }
    .hero-banner { background: #112236; color: #FFFFFF; border-top: 4px solid #C58B2B; padding: 14px 18px 11px 18px; }
    .hero-kicker { font-size: 7pt; letter-spacing: 1px; font-weight: 700; color: #E2B86B; text-transform: uppercase; margin-bottom: 3px; }
    .hero-title { font-size: 15.5pt; font-weight: 800; margin: 0 0 3px 0; color: #FFFFFF; }
    .hero-sub { font-size: 8.2pt; color: #CBD5E1; margin: 0; }
    .meta-strip { background: #1B2E45; color: #FFFFFF; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 9px 18px; border-bottom: 3px solid #C58B2B; margin-bottom: 12px; }
    .meta-label { font-size: 6.4pt; text-transform: uppercase; color: #94A3B8; font-weight: 700; }
    .meta-val { font-size: 8pt; font-weight: 700; color: #FFFFFF; margin-top: 2px; }
    .sec-header { display: flex; align-items: center; gap: 7px; border-bottom: 2px solid #E2E8F0; padding-bottom: 4px; margin: 12px 0 8px 0; }
    .sec-num { color: #C58B2B; font-weight: 800; font-size: 10pt; }
    .sec-title { color: #112236; font-weight: 800; font-size: 9.2pt; text-transform: uppercase; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
    .kpi-card { background: #FFFFFF; border: 1px solid #CBD5E1; border-top: 3px solid #112236; border-radius: 3px; padding: 7px 9px; }
    .kpi-card.gold { border-top-color: #C58B2B; }
    .kpi-card.blue { border-top-color: #1D6FE8; }
    .kpi-card.green { border-top-color: #0F8B5D; }
    .kpi-label { font-size: 6.4pt; font-weight: 700; color: #64748B; text-transform: uppercase; }
    .kpi-val { font-size: 13pt; font-weight: 800; color: #112236; margin: 2px 0; }
    .kpi-sub { font-size: 7pt; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 7.7pt; margin-bottom: 10px; }
    thead th { background: #112236; color: #FFFFFF; padding: 6px; text-align: left; border: 1px solid #112236; }
    tbody td { border: 1px solid #CBD5E1; padding: 5px 6px; vertical-align: top; }
    tbody tr:nth-child(even) td { background: #F8FAFC; }
    .signoff-box { border: 1px solid #94A3B8; border-radius: 3px; page-break-inside: avoid; margin-top: 10px; }
    .signoff-head { background: #F1F5F9; border-bottom: 1px solid #CBD5E1; padding: 5px 10px; font-size: 7pt; font-weight: 700; color: #112236; }
    .signoff-grid { display: grid; grid-template-columns: 1fr 1fr; }
    .signoff-col { padding: 8px 12px; text-align: center; font-size: 7.5pt; color: #475569; }
    .signoff-col:first-child { border-right: 1px solid #CBD5E1; }
    .signoff-space { height: 30px; }
    .signoff-name { border-top: 1px solid #1E293B; display: inline-block; min-width: 150px; padding-top: 3px; font-weight: 700; color: #112236; }
  </style>
</head>
<body>
  <div class="hero-banner">
    <div class="hero-kicker">ANDARA GROUP • DIVISI SALES &amp; MARKETING &nbsp;|&nbsp; ${isSeOnly ? 'LAPORAN HARIAN SALES EXECUTIVE' : 'LAPORAN RESMI DIREKSI'}</div>
    <h1 class="hero-title">${isSeOnly ? `LAPORAN ${periodTitle} SALES EXECUTIVE (DETAIL AKTIVITAS)` : `LAPORAN ${periodTitle} SALES MANAGER &amp; TIM SE`}</h1>
    <p class="hero-sub">${escapeHtml(params.projectName)} · ${isSeOnly ? 'Absensi, GPS, Titik Koordinat, Bukti Foto, Call, Canvassing, Konten &amp; Pipeline SE' : 'Agregasi Aktivitas SM, Absensi, GPS, Call, Canvassing, Konten &amp; Pipeline SE'}</p>
  </div>
  <div class="meta-strip">
    <div><div class="meta-label">TANGGAL LAPORAN</div><div class="meta-val">${escapeHtml(params.dateLabel)}</div></div>
    ${!isSeOnly && params.seScopeLabel ? `<div><div class="meta-label">CAKUPAN SE</div><div class="meta-val">${escapeHtml(params.seScopeLabel)}</div></div>` : ''}
    <div><div class="meta-label">${isSeOnly ? 'SALES EXECUTIVE' : 'SALES MANAGER'}</div><div class="meta-val">${escapeHtml(params.smName)}</div></div>
    <div><div class="meta-label">${isSeOnly ? 'ABSENSI &amp; GPS' : 'TIM SE AKTIF'}</div><div class="meta-val">${isSeOnly ? `${escapeHtml(params.teamTotals.totalGpsLogs)} GPS • ${escapeHtml(params.teamTotals.totalCalls)} Call` : `${escapeHtml(params.teamTotals.checkedInCount)} / ${escapeHtml(params.teamTotals.totalSe)} Hadir`}</div></div>
    <div><div class="meta-label">${isSeOnly ? 'LEAD &amp; BOOKING' : 'LEAD &amp; BOOKING TIM'}</div><div class="meta-val">${escapeHtml(params.teamTotals.totalLeadsToday)} Baru / ${escapeHtml(params.teamTotals.totalDatabaseLeads ?? params.teamTotals.totalLeadsToday)} Total DB • ${escapeHtml(params.teamTotals.totalBookingsToday)} Booking</div></div>
  </div>
  <div class="sec-header"><span class="sec-num">01</span><span class="sec-title">${isSeOnly ? `RINGKASAN KINERJA ${periodTitle} SE` : `RINGKASAN KINERJA ${periodTitle} TIM (SM + SELURUH SE)`}</span></div>
  <div class="kpi-grid">
    <div class="kpi-card"><div class="kpi-label">CAPAIAN TARGET LEAD</div><div class="kpi-val">${escapeHtml(params.teamTargetAchievement ? `${params.teamTargetAchievement.actual}/${params.teamTargetAchievement.target}` : `${params.teamTotals.totalLeadsToday}`)}</div><div class="kpi-sub">${escapeHtml(params.teamTargetAchievement ? `${params.teamTargetAchievement.percentage}% · Selisih ${params.teamTargetAchievement.diff >= 0 ? `+${params.teamTargetAchievement.diff}` : params.teamTargetAchievement.diff} · Akum. kurang ${params.teamTotals.totalAccumulatedDeficit ?? 0} · Total DB ${params.teamTotals.totalDatabaseLeads ?? params.teamTotals.totalLeadsToday}` : 'Target vs Realisasi')}</div></div>
    <div class="kpi-card gold"><div class="kpi-label">KEPATUHAN FOLLOW-UP</div><div class="kpi-val">${escapeHtml(params.teamFollowupKpi?.compliancePercent !== null && params.teamFollowupKpi?.compliancePercent !== undefined ? `${params.teamFollowupKpi.compliancePercent}%` : '—')}</div><div class="kpi-sub">${escapeHtml(params.teamFollowupKpi ? `${params.teamFollowupKpi.onTimeCount}/${params.teamFollowupKpi.totalDueCount} tepat waktu · ${params.teamTotals.totalOverdueFollowups ?? 0} Perlu Ditangani` : 'Belum ada jadwal jatuh tempo')}</div></div>
    <div class="kpi-card blue"><div class="kpi-label">CANVASSING &amp; KONTEN</div><div class="kpi-val">${escapeHtml(params.teamTotals.totalCanvassing)} / ${escapeHtml(params.teamTotals.totalContentPosted)}</div><div class="kpi-sub">Kontak lapangan &amp; posting</div></div>
    <div class="kpi-card green"><div class="kpi-label">BOOKING &amp; CLOSING</div><div class="kpi-val">${escapeHtml(params.teamTotals.totalBookingsToday)} / ${escapeHtml(params.teamTotals.totalClosing ?? 0)}</div><div class="kpi-sub">${escapeHtml(params.teamTotals.checkedInCount)}/${escapeHtml(params.teamTotals.totalSe)} SE hadir · ${escapeHtml(params.teamTotals.totalCalls)} Call</div></div>
  </div>
  ${
    !isSeOnly && (params.overdueFollowupsBySe?.length || 0) > 0
      ? `<div class="sec-header"><span class="sec-num">01B</span><span class="sec-title">FOLLOW-UP TERLEWAT PER SE (PERLU DITANGANI)</span></div>
  <table>
    <thead><tr><th>Sales Executive</th><th>Prospek</th><th>Jadwal</th><th>Terlewat</th><th>Status</th><th>Rencana</th></tr></thead>
    <tbody>${(params.overdueFollowupsBySe || [])
      .flatMap((grp) =>
        grp.items.map(
          (item) => `<tr><td><strong>${escapeHtml(grp.seName)}</strong></td><td>${escapeHtml(item.fullName)} (${escapeHtml(item.phone || '-')})</td><td>${escapeHtml(item.scheduledDate)}</td><td>${escapeHtml(item.daysOverdue)} hari</td><td style="color:#B91C1C;font-weight:700;">${escapeHtml(item.statusBadge)}</td><td>${escapeHtml(item.nextAction || '-')}</td></tr>`
        )
      )
      .join('')}</tbody>
  </table>`
      : ''
  }
  ${
    (params.statusRecap?.length || 0) > 0
      ? `<div class="sec-header"><span class="sec-num">01C</span><span class="sec-title">REKAP PENGELOMPOKAN STATUS PIPELINE</span></div>
  <table>
    <thead><tr><th style="width:120px;">Status Pipeline</th><th style="width:70px;text-align:center;">Jumlah</th><th>Daftar Lead &amp; Keterangan</th></tr></thead>
    <tbody>${(params.statusRecap || [])
      .map(
        (grp) =>
          `<tr><td><strong>${escapeHtml(grp.label)}</strong></td><td style="text-align:center;font-weight:700;">${grp.count}</td><td>${
            grp.leads.length === 0
              ? '<span style="color:#64748B;">Tidak ada lead</span>'
              : grp.leads
                  .map((l) => `<strong>${escapeHtml(l.fullName)}</strong> (${escapeHtml(l.ownerName || l.ownerEmail)} · ${escapeHtml(l.source)})`)
                  .join('<br/>')
          }</td></tr>`
      )
      .join('')}</tbody>
  </table>`
      : ''
  }
  ${
    isSeOnly && params.scorecardSummary
      ? renderScorecardRowsHtml(
          params.scorecardSummary.rows,
          `SCORECARD ${params.scorecardSummary.periodLabel.toUpperCase()}: ${formatOfficialKpiScore(params.scorecardSummary.total)} Poin (${params.scorecardSummary.category})`
        )
      : ''
  }
  <div class="sec-header"><span class="sec-num">02</span><span class="sec-title">${isSeOnly ? 'REKAPITULASI CAPAIAN SALES EXECUTIVE' : 'REKAPITULASI AKTIVITAS SELURUH SE DI BAWAH SM'}</span></div>
  <table>
    <thead><tr><th>No</th><th>Sales Executive</th><th>Absen</th><th>GPS &amp; Lokasi</th><th>Call / Canv.</th><th>Capaian Target</th><th>Kepatuhan FU</th><th>Book / Closing</th></tr></thead>
    <tbody>${seRowsHtml}</tbody>
  </table>
  <div class="sec-header"><span class="sec-num">03</span><span class="sec-title">${isSeOnly ? 'RINCIAN AKTIVITAS, FOTO &amp; TITIK KOORDINAT' : 'RINCIAN AKTIVITAS DETAIL PER SALES EXECUTIVE'}</span></div>
  ${perSeDetailBlocksHtml || '<p style="font-size:8pt;color:#64748B;">Belum ada data detail SE pada periode ini.</p>'}
  ${
    isSeOnly
      ? ''
      : `<div class="sec-header"><span class="sec-num">04</span><span class="sec-title">LOG AKTIVITAS &amp; CATATAN HARIAN SALES MANAGER (${escapeHtml(params.smName)})</span></div>
  <table>
    <thead><tr><th style="width:90px;">Waktu</th><th style="width:180px;">Aksi / Kategori</th><th>Modul / Uraian Kegiatan</th></tr></thead>
    <tbody>${
      (params.smManualActivities || [])
        .map(
          (m) => `
        <tr>
          <td>${escapeHtml(m.activityDate)}</td>
          <td><strong>${escapeHtml(m.category)}</strong></td>
          <td>${escapeHtml(m.note)}</td>
        </tr>`
        )
        .join('') + (params.smActivities.length > 0 ? smRowsHtml : params.smManualActivities?.length ? '' : smRowsHtml)
    }</tbody>
  </table>`
  }
  <div class="signoff-box">
    <div class="signoff-head">${isSeOnly ? 'LEMBAR PENGESAHAN LAPORAN HARIAN SALES EXECUTIVE' : 'LEMBAR PENGESAHAN LAPORAN HARIAN SM &amp; TIM SE'} • ${escapeHtml(params.dateLabel)}</div>
    <div class="signoff-grid">
      <div class="signoff-col"><div>Disusun oleh,</div><div><strong>${isSeOnly ? 'Sales Executive' : 'Sales Manager'}</strong></div><div class="signoff-space"></div><div class="signoff-name">${escapeHtml(params.smName)}</div></div>
      <div class="signoff-col"><div>${isSeOnly ? 'Diketahui oleh,' : 'Diterima &amp; Disahkan oleh,'}</div><div><strong>${isSeOnly ? 'Sales Manager' : 'Direksi Andara Group'}</strong></div><div class="signoff-space"></div><div class="signoff-name">${isSeOnly ? 'Sales Manager' : 'Direksi'}</div></div>
    </div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) { window.print(); return; }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
