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
