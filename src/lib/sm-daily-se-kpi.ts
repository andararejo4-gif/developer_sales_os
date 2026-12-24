import { escapeHtml } from './security/html-escape';
import type { SmTeamSeReportRow } from './exporters/daily-report-exporter';

export const SM_DAILY_SE_KPI_METRICS = [
  { key: 'call', label: 'Call' },
  { key: 'connected', label: 'Tersambung' },
  { key: 'canvassing', label: 'Canvassing' },
  { key: 'content', label: 'Konten' },
  { key: 'gps', label: 'GPS' },
  { key: 'leads', label: 'Lead' },
  { key: 'qualified', label: 'Prospek' },
  { key: 'visits', label: 'Kunjungan' },
  { key: 'bookings', label: 'Booking' },
  { key: 'followups', label: 'Follow-up' },
] as const;

export type SmDailySeKpiKey = (typeof SM_DAILY_SE_KPI_METRICS)[number]['key'];

export type SmDailySeKpiValues = Record<SmDailySeKpiKey, number>;

export type SmDailySeKpiCard = {
  seName: string;
  seEmail: string;
  checkedIn: boolean;
  values: SmDailySeKpiValues;
};

function n(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export function seReportKpiScore(se: SmTeamSeReportRow): number | undefined {
  if (se.kpiPoin != null) return Number(se.kpiPoin);
  if (se.scorecardPoin != null) return Number(se.scorecardPoin);
  return undefined;
}

export function seReportKpiTier(se: SmTeamSeReportRow): string {
  return String(se.kpiKategori ?? se.scorecardKategori ?? '');
}

export function seReportKpiLabel(se: SmTeamSeReportRow): string {
  return String(se.kpiLabel ?? 'Harian');
}

export function seReportKpiRows(se: SmTeamSeReportRow) {
  return se.kpiRows ?? se.scorecardRows ?? [];
}

export function seDailyKpiValues(se: SmTeamSeReportRow): SmDailySeKpiValues {
  return {
    call: n(se.callCount),
    connected: n(se.connectedCallCount),
    canvassing: n(se.canvassingContacts),
    content: n(se.contentPosted),
    gps: n(se.gpsCount),
    leads: n(se.leadsToday),
    qualified: n(se.qualifiedCount),
    visits: n(se.visitsCount),
    bookings: n(se.bookingsCount),
    followups: n(se.details?.followups?.length),
  };
}

export function buildSmDailySeKpiCards(seReports: SmTeamSeReportRow[]): SmDailySeKpiCard[] {
  return seReports.map((se) => ({
    seName: se.seName,
    seEmail: se.seEmail,
    checkedIn: Boolean(se.checkInAt),
    values: seDailyKpiValues(se),
  }));
}

export function smDailySeKpiMaxima(cards: SmDailySeKpiCard[]): SmDailySeKpiValues {
  const maxima = seDailyKpiValues({
    seName: '',
    seEmail: '',
    checkInAt: null,
    checkOutAt: null,
    gpsCount: 0,
    latestLocation: '',
    callCount: 0,
    canvassingContacts: 0,
    contentPosted: 0,
    leadsToday: 0,
    bookingsCount: 0,
    hambatanBantuan: '',
  });
  for (const card of cards) {
    for (const metric of SM_DAILY_SE_KPI_METRICS) {
      maxima[metric.key] = Math.max(maxima[metric.key], card.values[metric.key]);
    }
  }
  return maxima;
}

export function kpiBarPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(6, Math.round((value / max) * 100));
}

export function seDailyKpiOwnMax(values: SmDailySeKpiValues): number {
  return SM_DAILY_SE_KPI_METRICS.reduce((max, metric) => Math.max(max, values[metric.key]), 0);
}

export function formatOfficialKpiScore(score: number | undefined): string {
  const value = Number(score);
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : String(value);
}

export function renderSmDailySeKpiChartHtml(se: SmTeamSeReportRow): string {
  const values = seDailyKpiValues(se);
  const max = seDailyKpiOwnMax(values);
  const bars = SM_DAILY_SE_KPI_METRICS.map((metric) => {
    const value = values[metric.key];
    const pct = kpiBarPercent(value, max);
    return `<div style="display:flex;align-items:center;gap:6px;margin:0 0 3px 0;">
      <span style="width:72px;color:#475569;">${metric.label}</span>
      <span style="flex:1;height:7px;background:#E2E8F0;border-radius:99px;overflow:hidden;">
        <span style="display:block;height:7px;width:${pct}%;background:#0F8B5D;border-radius:99px;"></span>
      </span>
      <span style="width:28px;text-align:right;font-weight:700;color:#112236;">${value}</span>
    </div>`;
  }).join('');
  const rows = seReportKpiRows(se);
  const kpiLabel = seReportKpiLabel(se);
  const kpiScore = seReportKpiScore(se);
  const scoreHtml =
    kpiScore == null
      ? ''
      : `<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;">
          <span style="font-size:8pt;font-weight:800;color:#112236;">KPI ${escapeHtml(kpiLabel)} ${escapeHtml(formatOfficialKpiScore(kpiScore))}/100</span>
          <span style="font-size:7pt;color:#475569;">${escapeHtml(seReportKpiTier(se))}</span>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:6.8pt;margin-bottom:6px;">
          <thead><tr>
            <th style="text-align:left;border:1px solid #CBD5E1;padding:3px;background:#112236;color:#fff;">Komponen</th>
            <th style="border:1px solid #CBD5E1;padding:3px;background:#112236;color:#fff;">Bobot</th>
            <th style="text-align:left;border:1px solid #CBD5E1;padding:3px;background:#112236;color:#fff;">Target</th>
            <th style="text-align:left;border:1px solid #CBD5E1;padding:3px;background:#112236;color:#fff;">Capaian</th>
            <th style="border:1px solid #CBD5E1;padding:3px;background:#112236;color:#fff;">Poin</th>
          </tr></thead>
          <tbody>${
            rows.length === 0
              ? '<tr><td colspan="5" style="border:1px solid #CBD5E1;padding:3px;text-align:center;color:#64748B;">Rincian KPI belum tersedia.</td></tr>'
              : rows
                  .map(
                    (row) => `<tr>
              <td style="border:1px solid #CBD5E1;padding:3px;">${escapeHtml(row.komponen)}</td>
              <td style="border:1px solid #CBD5E1;padding:3px;text-align:center;">${escapeHtml(row.bobot)}</td>
              <td style="border:1px solid #CBD5E1;padding:3px;">${escapeHtml(row.target)}</td>
              <td style="border:1px solid #CBD5E1;padding:3px;">${escapeHtml(row.capaian)}</td>
              <td style="border:1px solid #CBD5E1;padding:3px;text-align:right;font-weight:700;">${escapeHtml(row.poin)}</td>
            </tr>`
                  )
                  .join('')
          }</tbody>
        </table>
        <div style="font-size:6.8pt;color:#112236;margin:0 0 6px 0;">
          Indikator dashboard: BANT ≥ 7 ${escapeHtml(se.kpiQualifiedCount ?? '—')} · Kunjungan ${escapeHtml(se.kpiVisitsCount ?? '—')} · Booking ${escapeHtml(se.kpiBookingsCount ?? '—')} · Net Sales ${escapeHtml(se.kpiNetSalesCount ?? '—')} · Lead hari ini ${escapeHtml(se.kpiLeadsToday ?? '—')} · WA SLA ${escapeHtml(se.kpiWaSla == null ? '—' : `${se.kpiWaSla}%`)}
        </div>`;
  return `<div style="margin:6px 0 8px 0;padding:6px 8px;border:1px solid #E2E8F0;border-radius:3px;background:#F8FAFC;">
    <div style="font-size:7.4pt;font-weight:700;color:#112236;margin-bottom:4px;">Grafik KPI</div>
    ${scoreHtml}
    <div style="font-size:6.8pt;color:#64748B;margin-bottom:3px;">Capaian periode laporan</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;">${bars}</div>
  </div>`;
}