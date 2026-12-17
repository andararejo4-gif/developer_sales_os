import { describe, expect, test } from 'bun:test';
import {
  computePaymentScheduleRows,
  DEFAULT_MILESTONE_MAPPINGS,
  DEFAULT_PAYMENT_RULES,
  normalizePaymentMethodKey,
  normalizePhoneE164,
} from '../server/booking-lifecycle';

describe('Fase 1: Booking Lifecycle & Payment Schedule', () => {
  test('normalizePhoneE164 menormalisasi berbagai format nomor HP Indonesia', () => {
    expect(normalizePhoneE164('6285712006320')).toBe('+6285712006320');
    expect(normalizePhoneE164('085712006320')).toBe('+6285712006320');
    expect(normalizePhoneE164('+62 857-1200-6320')).toBe('+6285712006320');
    expect(normalizePhoneE164('')).toBe('');
  });

  test('normalizePaymentMethodKey memetakan nama metode ke kunci aturan standar', () => {
    expect(normalizePaymentMethodKey('Cash Keras')).toBe('CASH_KERAS');
    expect(normalizePaymentMethodKey('Cash Tempo')).toBe('CASH_TEMPO');
    expect(normalizePaymentMethodKey('KPR')).toBe('KPR');
  });

  test('computePaymentScheduleRows menghasilkan jadwal KPR dari harga snapshot', () => {
    const rows = computePaymentScheduleRows({
      priceSnapshotIdr: 500_000_000,
      issuedAt: new Date('2026-12-17T00:00:00Z'),
      items: DEFAULT_PAYMENT_RULES.KPR.items,
    });
    expect(rows).toHaveLength(3);
    expect(rows[0].itemCode).toBe('BOOKING_FEE');
    expect(rows[0].amountIdr).toBe(5_000_000);
    expect(rows[0].dueDate).toBe('2026-12-18');
    expect(rows[1].itemCode).toBe('DP');
    expect(rows[1].amountIdr).toBe(50_000_000);
    expect(rows[2].itemCode).toBe('PELUNASAN_AKAD');
    expect(rows[2].amountIdr).toBe(450_000_000);
  });

  test('computePaymentScheduleRows CASH_KERAS tidak double-count booking fee', () => {
    const rows = computePaymentScheduleRows({
      priceSnapshotIdr: 300_000_000,
      issuedAt: new Date('2026-12-17T00:00:00Z'),
      items: DEFAULT_PAYMENT_RULES.CASH_KERAS.items,
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].amountIdr).toBe(5_000_000);
    expect(rows[1].amountIdr).toBe(295_000_000);
    expect(rows[0].amountIdr + rows[1].amountIdr).toBe(300_000_000);
  });

  test('computePaymentScheduleRows CASH_TEMPO memecah cicilan sesuai tenor', () => {
    const rows = computePaymentScheduleRows({
      priceSnapshotIdr: 400_000_000,
      issuedAt: new Date('2026-12-17T00:00:00Z'),
      items: DEFAULT_PAYMENT_RULES.CASH_TEMPO.items,
      tenorMonths: 4,
    });
    // Booking Fee + DP + 4 cicilan
    expect(rows).toHaveLength(6);
    expect(rows[2].itemCode).toBe('CICILAN_DP_1');
    expect(rows[5].itemCode).toBe('CICILAN_DP_4');
  });

  test('DEFAULT_MILESTONE_MAPPINGS memetakan 10 tahap ke 5 milestone kanonik', () => {
    expect(DEFAULT_MILESTONE_MAPPINGS).toHaveLength(10);
    const byStage = Object.fromEntries(DEFAULT_MILESTONE_MAPPINGS.map((m) => [m.tenantStage, m.canonicalMilestone]));
    expect(byStage.NEW).toBe('pra_booking');
    expect(byStage.HOT_NEGOTIATION).toBe('pra_booking');
    expect(byStage.BOOKING).toBe('booking');
    expect(byStage.DP_KPR_PROCESS).toBe('proses_dp_kpr');
    expect(byStage.PPJB_AKAD).toBe('akad_lunas');
    expect(byStage.CLOSED_LOST).toBe('batal');
  });
});
