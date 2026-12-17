import { describe, expect, test } from 'bun:test';
import {
  computeReminderTypeForSchedule,
  generateBookingPdfBuffer,
} from '../server/customer-portal';

describe('Fase 3: Dashboard Pengguna (Server PDF & Pengingat H-7/H-3/H-1)', () => {
  test('generateBookingPdfBuffer menghasilkan buffer PDF 1.4 valid dari server', () => {
    const buf = generateBookingPdfBuffer({
      developerName: 'PT Developer Contoh',
      projectName: 'Cluster Contoh',
      documentNumber: 'SP/CL/2026/0001',
      issuedAt: '2026-12-17',
      buyerName: 'Budi Santoso',
      unitCode: 'A-01',
      paymentMethod: 'KPR',
      priceSnapshotIdr: 500_000_000,
      status: 'ACTIVE',
      schedules: [
        { itemLabel: 'Booking Fee', dueDate: '2026-12-18', amountIdr: 5_000_000, status: 'TERVERIFIKASI' },
        { itemLabel: 'Uang Muka (DP 10%)', dueDate: '2026-12-31', amountIdr: 50_000_000, status: 'MENUNGGU_PEMBAYARAN' },
      ],
    });
    const text = buf.toString('utf8');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.includes('%%EOF')).toBe(true);
    expect(text.includes('SP/CL/2026/0001')).toBe(true);
    expect(text.includes('PT DEVELOPER CONTOH')).toBe(true);
  });

  test('computeReminderTypeForSchedule menghitung H-7, H-3, H-1, terlambat, & cek ulang dengan akurat', () => {
    const today = '2026-12-17';
    expect(computeReminderTypeForSchedule('2026-12-24', 'MENUNGGU_PEMBAYARAN', today)?.type).toBe('DUE_H7');
    expect(computeReminderTypeForSchedule('2026-12-20', 'MENUNGGU_PEMBAYARAN', today)?.type).toBe('DUE_H3');
    expect(computeReminderTypeForSchedule('2026-12-18', 'MENUNGGU_PEMBAYARAN', today)?.type).toBe('DUE_H1');
    expect(computeReminderTypeForSchedule('2026-12-15', 'MENUNGGU_PEMBAYARAN', today)?.type).toBe('OVERDUE');
    expect(computeReminderTypeForSchedule('2026-12-30', 'PERLU_DICEK_ULANG', today)?.type).toBe('RECHECK_NEEDED');
    expect(computeReminderTypeForSchedule('2026-12-18', 'TERVERIFIKASI', today)).toBeNull();
  });
});
