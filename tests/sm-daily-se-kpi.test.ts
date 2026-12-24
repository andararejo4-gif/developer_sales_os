import { describe, expect, test } from 'bun:test';
import { pickSeKpiForPeriod, resolveSeKpiPeriod } from '../server/se-kpi';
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
      scorecardPoin: 16.7,
      scorecardKategori: 'Perlu Akselerasi Hari Ini',
      kpiPeriod: 'harian',
      kpiLabel: 'Harian',
      kpiPoin: 16.7,
      kpiKategori: 'Perlu Akselerasi Hari Ini',
      kpiRows: [
        {
          komponen: 'Lead baru valid (sumber + kode konten)',
          bobot: '8.3%',
          target: '8 lead',
          capaian: '6 lead',
          poin: '6.3',
        },
      ],
      scorecardRows: [
        {
          komponen: 'Lead baru valid (sumber + kode konten)',
          bobot: '8.3%',
          target: '8 lead',
          capaian: '6 lead',
          poin: '6.3',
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
    expect(html).toContain('KPI Harian 16.7/100');
    expect(html).toContain('Lead baru valid (sumber + kode konten)');
    expect(html.indexOf('KPI Harian 16.7/100')).toBeLessThan(pointA);
  });
});

describe('SE KPI period for report export', () => {
  test('one day is daily, up to 7 days weekly, longer monthly', () => {
    expect(resolveSeKpiPeriod('2026-12-24', '2026-12-24')).toBe('harian');
    expect(resolveSeKpiPeriod('2026-12-18', '2026-12-24')).toBe('minggu');
    expect(resolveSeKpiPeriod('2026-12-01', '2026-12-24')).toBe('bulan');
  });

  test('daily pick uses harian score and 13-item rows, not monthly scorecard', () => {
    const picked = pickSeKpiForPeriod(
      {
        periods: {
          harian: { score: 16.7, tier: 'Perlu Akselerasi Hari Ini' },
          minggu: { score: 40, tier: 'Tahap Awal Minggu Ini', leadsCount: 10, qualifiedCount: 2, bookingsCount: 0 },
        },
        metrics: { visitsCount: 1, bookingsCount: 0 },
        scorecard: { totalPoints: 19.5, category: 'Tahap Awal', rows: [{ komponen: 'Booking', bobot: '35%', target: '2', capaian: '0', poin: '0' }] },
        dailyReportItems: [
          { item: '1. Lead baru valid (sumber + kode konten)', target: '8 lead', targetNum: 8, realisasi: '6 lead', realisasiNum: 6 },
          { item: '13. Hambatan', target: 'Catatan', targetNum: null, realisasi: '-' },
        ],
      } as any,
      'harian'
    );
    expect(picked.kpiPoin).toBe(16.7);
    expect(picked.kpiLabel).toBe('Harian');
    expect(picked.kpiRows).toHaveLength(1);
    expect(picked.kpiRows[0]?.capaian).toBe('6 lead');
    expect(picked.kpiPoin).not.toBe(19.5);
  });
});
