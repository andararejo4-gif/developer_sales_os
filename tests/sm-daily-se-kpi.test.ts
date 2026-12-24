import { describe, expect, test } from 'bun:test';
import type { SmTeamSeReportRow } from '../src/lib/exporters/daily-report-exporter';
import {
  buildSmDailySeKpiCards,
  kpiBarPercent,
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
});
