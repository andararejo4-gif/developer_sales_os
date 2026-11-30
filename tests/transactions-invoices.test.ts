import { describe, expect, it } from 'bun:test';
import { getViewFromPathname, VIEW_PATHS } from '../src/lib/navigation/router';
import {
  checkTenantBillingAccess,
  checkTenantProjectQuota,
  checkTenantUserQuota,
  PLAN_CATALOG_CONFIG,
  PLAN_QUOTA_LIMITS,
} from '../server/tenant-guard';
import {
  paymentGateway,
  verifyMidtransNotificationSignature,
  type PaymentInvoiceType,
} from '../server/payment-gateway';
import { checkCreatorOriginality, generateLiveCopilotCue } from '../server/creator-advanced-engine';
import {
  exportInvoicesCsv,
  InvoiceDetailModal,
  sanitizeCsvCell,
  TransactionsInvoicesPage,
} from '../src/components/billing/TransactionsInvoicesPage';

describe('Halaman Transaksi & Invoice Paket Developer', () => {
  it('mendaftarkan rute /transaksi pada router dashboard', () => {
    expect(VIEW_PATHS.transaksi).toBe('/transaksi');
    expect(getViewFromPathname('/transaksi')).toBe('transaksi');
  });

  it('mendukung tipe invoice PLAN_SUBSCRIPTION pada payment gateway & katalog paket', () => {
    const planType: PaymentInvoiceType = 'PLAN_SUBSCRIPTION';
    expect(planType).toBe('PLAN_SUBSCRIPTION');
    expect(PLAN_CATALOG_CONFIG.gold.priceIdr).toBe(4_900_000);
    expect(PLAN_CATALOG_CONFIG.platinum.priceIdr).toBe(9_900_000);
    expect(PLAN_CATALOG_CONFIG.diamond.priceIdr).toBe(19_900_000);

    const sig = paymentGateway.signWebhookPayload('INV-TEST-001', 'PAID');
    expect(paymentGateway.verifyWebhookSignature('INV-TEST-001', 'PAID', sig)).toBe(true);
  });

  it('mengekspor komponen TransactionsInvoicesPage, InvoiceDetailModal, & helper SaaS enforcement', () => {
    expect(typeof TransactionsInvoicesPage).toBe('function');
    expect(typeof InvoiceDetailModal).toBe('function');
    expect(typeof exportInvoicesCsv).toBe('function');
    expect(typeof checkTenantBillingAccess).toBe('function');
    expect(typeof checkTenantUserQuota).toBe('function');
    expect(PLAN_QUOTA_LIMITS.gold).toEqual({ maxProjects: 1, maxUsers: 5 });
    expect(PLAN_QUOTA_LIMITS.platinum).toEqual({ maxProjects: 3, maxUsers: 20 });
    expect(PLAN_QUOTA_LIMITS.diamond.maxUsers).toBeGreaterThanOrEqual(1000);
    expect(sanitizeCsvCell('=cmd|"/c calc"')).toBe('"\'=cmd|""/c calc"""');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell('Paket Platinum')).toBe('"Paket Platinum"');
    expect(typeof checkTenantProjectQuota).toBe('function');
    expect(typeof generateLiveCopilotCue).toBe('function');
    expect(typeof checkCreatorOriginality).toBe('function');

    // Verifikasi signature SHA-512 Midtrans
    const crypto = require('node:crypto');
    const sig = crypto
      .createHash('sha512')
      .update('INV-MT-00120010989000.00test-server-key')
      .digest('hex');
    expect(
      verifyMidtransNotificationSignature({
        orderId: 'INV-MT-001',
        statusCode: '200',
        grossAmount: '10989000.00',
        serverKey: 'test-server-key',
        signatureKey: sig,
      })
    ).toBe(true);
    expect(
      verifyMidtransNotificationSignature({
        orderId: 'INV-MT-001',
        statusCode: '200',
        grossAmount: '10989000.00',
        serverKey: 'test-server-key',
        signatureKey: 'tampered',
      })
    ).toBe(false);
  });
});
