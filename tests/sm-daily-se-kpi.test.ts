import { describe, expect, test } from 'bun:test';
import { exportSmDailyReportPdf, type SmTeamSeReportRow } from '../src/lib/exporters/daily-report-exporter';
import {
  buildSmDailySeKpiCards,
  kpiBarPercent,
  formatOfficialKpiScore,
  renderSmDailySeKpiChartHtml,
  seDailyKpiValues,
  smDailySeKpiMaxima,
} from '../src/lib/sm-daily-se-kpi';

function row(partial: Partial<SmTeamSeReportRow> & Pick<SmTeamSeReportRow, 'seName' | 'seEmail'>): SmTeamSeReportRow {
  return {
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
    ...partial,
  };
}

describe('SM daily SE KPI charts', () => {
  test('maps each SE report into period KPI values including follow-ups', () => {
    const values = seDailyKpiValues(
      row({
        seName: 'Raka',
        seEmail: 'raka@example.com',
        checkInAt: '2026-12-24T01:00:00.000Z',
        callCount: 12,
        connectedCallCount: 7,
        canvassingContacts: 4,
        contentPosted: 3,
        gpsCount: 5,
        leadsToday: 2,
        qualifiedCount: 1,
        visitsCount: 1,
        bookingsCount: 1,
        details: {
          fieldLogs: [],
          leads: [],
          dailyNotes: [],
          followups: [
            {
              id: 'f1',
              leadId: 'l1',
              leadName: 'Budi',
              phoneWa: '0812',
              stage: 'CONTACTED',
              responseText: 'Minat',
              nextPlan: 'Survey',
              nextFollowupDate: '2026-12-25',
              createdAt: '2026-12-24T02:00:00.000Z',
            },
          ],
        },
      })
    );

    expect(values).toEqual({
      call: 12,
      connected: 7,
      canvassing: 4,
      content: 3,
      gps: 5,
      leads: 2,
      qualified: 1,
      visits: 1,
      bookings: 1,
      followups: 1,
    });
  });

  test('official KPI score keeps the exact dashboard value without integer rounding', () => {
    expect(formatOfficialKpiScore(19.5)).toBe('19.5');
    expect(formatOfficialKpiScore(20)).toBe('20');
  });

  test('team maxima compare SEs on the same scale', () => {
    const cards = buildSmDailySeKpiCards([
      row({ seName: 'Raka', seEmail: 'raka@example.com', callCount: 4, leadsToday: 1 }),
      row({ seName: 'Dian', seEmail: 'dian@example.com', callCount: 10, leadsToday: 0, bookingsCount: 2 }),
    ]);
    const maxima = smDailySeKpiMaxima(cards);
    expect(maxima.call).toBe(10);
    expect(maxima.leads).toBe(1);
    expect(maxima.bookings).toBe(2);
    expect(kpiBarPercent(4, 10)).toBe(40);
    expect(kpiBarPercent(0, 10)).toBe(0);
    expect(kpiBarPercent(1, 0)).toBe(0);
  });

  test('PDF SM places each SE KPI chart under the summary line and above point A', () => {
    let html = '';
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        open: () => ({
          document: {
            open: () => {},
            write: (value: string) => {
              html = value;
            },
            close: () => {},
          },
        }),
      },
    });

    const se = row({
      seName: 'Ahlul Karim',
      seEmail: 'ahlulkarim72@gmail.com',
      callCount: 4,
      leadsToday: 1,
      scorecardPoin: 30,
      scorecardKategori: 'Tahap Awal / Perlu Akselerasi (< 60 Poin)',
      scorecardRows: [
        {
          komponen: 'Booking (Closing Awal Rp5 Juta)',
          bobot: '35%',
          target: '2 unit',
          capaian: '0 unit (0%)',
          poin: '0.0',
        },
      ],
    });

    try {
      exportSmDailyReportPdf({
        projectName: 'Proyek',
        smName: 'Manager',
        smEmail: 'manager@example.com',
        dateLabel: '24 Desember 2026',
        smActivities: [],
        teamTotals: {
          totalSe: 1,
          checkedInCount: 0,
          totalGpsLogs: 0,
          totalCalls: 4,
          totalCanvassing: 0,
          totalContentPosted: 0,
          totalLeadsToday: 1,
          totalBookingsToday: 0,
        },
        seReports: [se],
      });
    } finally {
      if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
      else Reflect.deleteProperty(globalThis, 'window');
    }

    const summaryAt = html.indexOf('Ahlul Karim');
    const chartAt = html.indexOf('Grafik KPI');
    const pointA = html.indexOf('A. Catatan Harian Playbook');
    expect(summaryAt).toBeGreaterThan(-1);
    expect(chartAt).toBeGreaterThan(summaryAt);
    expect(pointA).toBeGreaterThan(chartAt);
    expect(html).toContain(renderSmDailySeKpiChartHtml(se));
    expect(html).toContain('>4</span>');
    expect(html).toContain('KPI resmi 30/100');
    expect(html).toContain('Booking (Closing Awal Rp5 Juta)');
    expect(html.indexOf('KPI resmi 30/100')).toBeLessThan(pointA);
  });
});
