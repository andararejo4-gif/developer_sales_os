import { describe, expect, test } from 'bun:test';
import {
  calculateKsoUnitShare,
  isLandownerRequestAllowed,
  parseDeductionTotalPct,
  parsePayoutRules,
} from '../server/kso';
import { normalizeUnitStatus } from '../src/components/kso/LandownerKsoPortalPage';

describe('KSO Landowner calculation & RBAC (B5/B6/B7)', () => {
  const netAgreement = {
    scheme_type: 'REV_SHARE_NET',
    share_percentage: 35,
    deduction_rules: {
      ppn_pct: 0,
      pph_final_pct: 2.5,
      agent_commission_pct: 2.5,
      marketing_fee_pct: 2.0,
    },
  };

  test('REV_SHARE_NET applies deduction_rules (7%) before 35% share without exposing internal breakdown', () => {
    expect(parseDeductionTotalPct(netAgreement)).toBe(7);
    const calc = calculateKsoUnitShare({
      priceCash: 990_000_000,
      ltSqm: 84,
      agreement: netAgreement,
    });
    expect(calc.netBase).toBe(920_700_000);
    expect(calc.amount).toBe(322_245_000);
    expect(calc.formulaLabel).toBe('35% × harga bersih (setelah potongan kontrak 7%)');
    expect(calc.formulaLabel.toLowerCase()).not.toContain('komisi');
    expect(calc.formulaLabel.toLowerCase()).not.toContain('marketing');
  });

  test('REV_SHARE_GROSS computes 35% directly from sale price', () => {
    const calc = calculateKsoUnitShare({
      priceCash: 990_000_000,
      agreement: { scheme_type: 'REV_SHARE_GROSS', share_percentage: 35 },
    });
    expect(calc.deductionTotalPct).toBe(0);
    expect(calc.amount).toBe(346_500_000);
    expect(calc.formulaLabel).toBe('35% × harga jual');
  });

  test('UNIT_SPLIT with LANDOWNER allocation returns 100% unit value', () => {
    const calc = calculateKsoUnitShare({
      priceCash: 830_000_000,
      agreement: { scheme_type: 'UNIT_SPLIT', share_percentage: 35 },
      allocation: { allocation_owner: 'LANDOWNER' },
    });
    expect(calc.amount).toBe(830_000_000);
    expect(calc.formulaLabel).toBe('100% jatah kavling pemilik lahan');
  });

  test('Explicit calculated_share_amount overrides formula', () => {
    const calc = calculateKsoUnitShare({
      priceCash: 990_000_000,
      agreement: netAgreement,
      allocation: { allocation_owner: 'LANDOWNER', calculated_share_amount: 310_000_000 },
    });
    expect(calc.amount).toBe(310_000_000);
    expect(calc.formulaLabel).toBe('Nominal tetap sesuai alokasi kontrak KSO');
  });

  test('LANDOWNER RBAC rejects all mutating HTTP methods and non-KSO endpoints', () => {
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/projects', 'GET')).toBe(true);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/projects/the-park-sukoharjo/summary', 'GET')).toBe(true);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/auth/logout', 'POST')).toBe(true);

    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/agreements', 'POST')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/settlements', 'POST')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/projects/the-park-sukoharjo', 'PUT')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/projects/the-park-sukoharjo', 'PATCH')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/projects/the-park-sukoharjo', 'DELETE')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/pipeline/leads', 'GET')).toBe(false);
  });

  test('parsePayoutRules defaults cashTempoReleasePct to 80 and supports per-project override', () => {
    expect(parsePayoutRules(netAgreement).cashTempoReleasePct).toBe(80);
    const custom = parsePayoutRules({
      deduction_rules: {
        cash_tempo_release_pct: 75,
        land_installment_pct: 30,
        land_installment_months: 12,
      },
    });
    expect(custom.cashTempoReleasePct).toBe(75);
    expect(custom.landInstallmentPct).toBe(30);
    expect(custom.landInstallmentMonths).toBe(12);

    const net15 = calculateKsoUnitShare({
      priceCash: 1_000_000_000,
      agreement: { scheme_type: 'REV_SHARE_NET', share_percentage: 15, deduction_rules: {} },
    });
    expect(net15.amount).toBe(150_000_000);
    expect(net15.formulaLabel).toBe('15% bersih (di luar PPN, PPh, komisi, dan biaya lain)');
  });

  test('normalizeUnitStatus maps English/legacy statuses to plain Indonesian labels', () => {
    expect(normalizeUnitStatus('AVAILABLE')).toBe('tersedia');
    expect(normalizeUnitStatus('tersedia')).toBe('tersedia');
    expect(normalizeUnitStatus('booking')).toBe('dipesan');
    expect(normalizeUnitStatus('booked')).toBe('dipesan');
    expect(normalizeUnitStatus('hold')).toBe('dipesan');
    expect(normalizeUnitStatus('sold')).toBe('terjual');
    expect(normalizeUnitStatus('terjual')).toBe('terjual');
    expect(normalizeUnitStatus('contract')).toBe('terjual');
  });
});
