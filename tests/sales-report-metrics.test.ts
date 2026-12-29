import { describe, expect, test } from 'bun:test';
import {
  buildPipelineStatusRecap,
  buildTargetConfig,
  computeFollowupComplianceKpi,
  computeMonthlyCarryOverDeficit,
  computePeriodTarget,
  computeTargetAchievement,
  diffDaysIso,
  isLeadFollowupOverdue,
} from '../server/sales-report-metrics';
import { toWibDateStr } from '../server/se-kpi';

describe('Kalkulasi Target, Akumulasi Kekurangan, & KPI Laporan Sales', () => {
  test('target default 8 harian, 48 mingguan (6 hari kerja), 208 bulanan (26 hari kerja) dan mendukung kustom', () => {
    const def = buildTargetConfig('t1');
    expect(def.dailyLeadTarget).toBe(8);
    expect(def.weeklyWorkingDays).toBe(6);
    expect(def.monthlyWorkingDays).toBe(26);
    expect(def.weeklyLeadTarget).toBe(48);
    expect(def.monthlyLeadTarget).toBe(208);

    expect(computePeriodTarget('harian', '2026-12-29', '2026-12-29', def)).toBe(8);
    expect(computePeriodTarget('minggu', '2026-12-21', '2026-12-27', def)).toBe(48);
    expect(computePeriodTarget('bulan', '2026-12-01', '2026-12-31', def)).toBe(208);

    const custom = buildTargetConfig('t1', {
      daily_lead_target: 10,
      weekly_working_days: 5,
      monthly_working_days: 22,
    });
    expect(custom.weeklyLeadTarget).toBe(50);
    expect(custom.monthlyLeadTarget).toBe(220);

    const ach = computeTargetAchievement(48, 36);
    expect(ach.diff).toBe(-12);
    expect(ach.deficit).toBe(12);
    expect(ach.percentage).toBe(75);
  });

  test('akumulasi kekurangan dalam bulan berjalan dan reset antar bulan', () => {
    const cfg = buildTargetConfig('t1');
    // 2026-12-01 (Sel) = 5 (kurang 3), 2026-12-02 (Rab) = 10 (surplus 2 -> sisa kurang 1), 2026-12-03 (Kam) = 8 -> sisa 1
    // Data November 2026 tidak ikut terakumulasi di Desember
    const res = computeMonthlyCarryOverDeficit({
      monthDailyCounts: {
        '2026-11-30': 0,
        '2026-12-01': 5,
        '2026-12-02': 10,
        '2026-12-03': 8,
      },
      asOfDate: '2026-12-03',
      config: cfg,
    });
    expect(res.monthStartDate).toBe('2026-12-01');
    expect(res.workingDaysElapsed).toBe(3);
    expect(res.baseMonthTargetToDate).toBe(24);
    expect(res.actualMonthToDate).toBe(23);
    expect(res.deficitBeforeToday).toBe(1);
    expect(res.accumulatedDeficit).toBe(1);
    expect(res.effectiveDailyTargetToday).toBe(9);
  });

  test('batas tanggal Asia/Jakarta dan deteksi follow-up terlewat (Perlu Ditangani)', () => {
    // 2026-12-28 17:30 UTC == 2026-12-29 00:30 WIB
    const wibDate = toWibDateStr(new Date('2026-12-28T17:30:00Z'));
    expect(wibDate).toBe('2026-12-29');

    expect(isLeadFollowupOverdue({ nextActionDate: '2026-12-28', stage: 'CONTACTED' }, wibDate)).toBe(true);
    expect(isLeadFollowupOverdue({ nextActionDate: '2026-12-29', stage: 'CONTACTED' }, wibDate)).toBe(false);
    expect(isLeadFollowupOverdue({ nextActionDate: '2026-12-20', stage: 'PPJB_AKAD' }, wibDate)).toBe(false);
    expect(isLeadFollowupOverdue({ nextActionDate: '2026-12-20', stage: 'CLOSED_LOST' }, wibDate)).toBe(false);
    expect(diffDaysIso('2026-12-25', '2026-12-29')).toBe(4);
  });

  test('pengelompokan status pipeline & kepatuhan follow-up', () => {
    const recap = buildPipelineStatusRecap([
      { id: '1', fullName: 'A', phone: '1', source: 'Meta', stage: 'NEW', createdAt: '', notes: '', ownerEmail: 'a', ownerName: 'A' },
      { id: '2', fullName: 'B', phone: '2', source: 'WA', stage: 'QUALIFIED', createdAt: '', notes: '', ownerEmail: 'a', ownerName: 'A' },
      { id: '3', fullName: 'C', phone: '3', source: 'WA', stage: 'HOT_NEGOTIATION', createdAt: '', notes: '', ownerEmail: 'a', ownerName: 'A' },
      { id: '4', fullName: 'D', phone: '4', source: 'WA', stage: 'PPJB_AKAD', createdAt: '', notes: '', ownerEmail: 'a', ownerName: 'A' },
      { id: '5', fullName: 'E', phone: '5', source: 'WA', stage: 'CLOSED_LOST', createdAt: '', notes: '', ownerEmail: 'a', ownerName: 'A' },
    ]);
    expect(recap.map((g) => `${g.label}:${g.count}`)).toEqual([
      'New:1',
      'Prospek:1',
      'Hot Prospek:1',
      'Closing:1',
      'Drop:1',
    ]);

    const kpi = computeFollowupComplianceKpi({
      completedLogs: [
        { scheduledDate: '2026-12-28', completedDateWib: '2026-12-28' },
        { scheduledDate: '2026-12-27', completedDateWib: '2026-12-28' },
        { scheduledDate: '2026-12-29', completedDateWib: '2026-12-28' },
      ],
      openOverdueCount: 1,
      openDueTodayCount: 0,
    });
    expect(kpi.onTimeCount).toBe(2);
    expect(kpi.lateCount).toBe(1);
    expect(kpi.missedOpenCount).toBe(1);
    expect(kpi.totalDueCount).toBe(4);
    expect(kpi.compliancePercent).toBe(50);
  });
});
