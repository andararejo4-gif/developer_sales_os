import { describe, expect, test } from 'bun:test';
import { pickSeKpiForPeriod, resolveSeKpiPeriod } from '../server/se-kpi';

describe('SE KPI periode laporan/export', () => {
  test('resolveSeKpiPeriod mengikuti rentang tanggal', () => {
    expect(resolveSeKpiPeriod('2026-12-24', '2026-12-24')).toBe('harian');
    expect(resolveSeKpiPeriod('2026-12-18', '2026-12-24')).toBe('minggu');
    expect(resolveSeKpiPeriod('2026-12-01', '2026-12-24')).toBe('bulan');
  });

  test('pickSeKpiForPeriod harian pakai 13 item dan abaikan string realisasi', () => {
    const mock = {
      periods: {
        harian: { score: 25, tier: 'Perlu Akselerasi Hari Ini' },
        minggu: { score: 40, tier: 'Progres Mingguan Baik', leadsCount: 10, qualifiedCount: 3, bookingsCount: 0 },
        bulan: { score: 19.5, tier: 'Tahap Awal' },
      },
      metrics: { visitsCount: 2 },
      scorecard: {
        totalPoints: 19.5,
        category: 'Tahap Awal',
        rows: [{ komponen: 'Booking', bobot: '35%', target: '2', capaian: '0', poin: '0' }],
      },
      dailyReportItems: [
        {
          id: 1,
          item: '1. Lead baru valid',
          target: '8 lead',
          targetNum: 8,
          realisasiNum: 6,
          realisasi: '6 lead',
        },
        {
          id: 2,
          item: '2. Dial',
          target: '30 / 12',
          targetNum: 30,
          realisasiNum: 12,
          realisasi: '12 / 7',
        },
      ],
    } as Parameters<typeof pickSeKpiForPeriod>[0];

    const picked = pickSeKpiForPeriod(mock, 'harian');
    expect(picked.kpiLabel).toBe('Harian');
    expect(picked.kpiPoin).toBe(25);
    expect(picked.kpiRows).toHaveLength(2);
    expect(picked.kpiRows[0]?.capaian).toBe('6 lead');
    expect(Number(picked.kpiRows[0]?.poin)).toBeGreaterThan(0);
  });

  test('pickSeKpiForPeriod minggu pakai 4 komponen berbobot', () => {
    const mock = {
      periods: {
        harian: { score: 10, tier: 'x' },
        minggu: { score: 55, tier: 'Progres Mingguan Baik', leadsCount: 24, qualifiedCount: 6, bookingsCount: 0 },
        bulan: { score: 20, tier: 'y' },
      },
      metrics: { visitsCount: 2 },
      scorecard: { totalPoints: 20, category: 'y', rows: [] },
      dailyReportItems: [],
    } as Parameters<typeof pickSeKpiForPeriod>[0];

    const picked = pickSeKpiForPeriod(mock, 'minggu');
    expect(picked.kpiLabel).toBe('Mingguan');
    expect(picked.kpiRows).toHaveLength(4);
    expect(picked.kpiRows[0]?.bobot).toBe('35%');
  });
});