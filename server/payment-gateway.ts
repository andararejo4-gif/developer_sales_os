import crypto from 'node:crypto';
import { sql } from './db';
import { appendAuditLog, grantTopupLotAtomic } from './aic-ledger';

export type PaymentInvoiceType = 'AIC_TOPUP' | 'BOOKING_FEE' | 'PLAN_SUBSCRIPTION' | 'SEAT_ADDON' | 'SOCIAL_SLOT_ADDON';
export type PaymentInvoiceStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'REFUNDED';

export interface CreateInvoiceInput {
  tenantId: string;
  projectId: string;
  invoiceType: PaymentInvoiceType;
  referenceCode: string;
  description: string;
  amountIdr: number;
  includePpn?: boolean;
  buyerNpwp?: string;
  aicAmount?: number;
  extraSeats?: number;
  unitCode?: string;
  customerName?: string;
  customerPhone?: string;
  finishUrl?: string;
  createdBy: string;
}

export interface PaymentGatewayAdapter {
  readonly providerName: string;
  createInvoice(input: CreateInvoiceInput): Promise<Record<string, any>>;
  signWebhookPayload(invoiceNo: string, status: PaymentInvoiceStatus, secret: string): string;
  verifyWebhookSignature(invoiceNo: string, status: PaymentInvoiceStatus, signature: string, secret: string): boolean;
  settleInvoice(params: {
    tenantId: string;
    invoiceNo: string;
    targetStatus: 'PAID' | 'EXPIRED' | 'REFUNDED';
    actorEmail: string;
  }): Promise<{ ok: boolean; invoice?: Record<string, any>; alreadySettled?: boolean; error?: string }>;
}

const DEFAULT_SANDBOX_SECRET = process.env.DUMMY_PG_WEBHOOK_SECRET || 'devos-sandbox-pg-hmac-2026';

function getSandboxWebhookSecret(overrideSecret?: string): string {
  if (overrideSecret) return overrideSecret;
  if (process.env.NODE_ENV === 'production' && !process.env.DUMMY_PG_WEBHOOK_SECRET) {
    throw new Error('DUMMY_PG_WEBHOOK_SECRET wajib dikonfigurasi jika adapter sandbox digunakan di mode produksi.');
  }
  return DEFAULT_SANDBOX_SECRET;
}

export class SandboxDummyPaymentAdapter implements PaymentGatewayAdapter {
  readonly providerName = 'SANDBOX_DUMMY_PG';

  async createInvoice(input: CreateInvoiceInput): Promise<Record<string, any>> {
    const subtotalIdr = Math.max(1000, Math.round(input.amountIdr));
    const applyPpn =
      input.includePpn ??
      (input.invoiceType === 'PLAN_SUBSCRIPTION' ||
        input.invoiceType === 'AIC_TOPUP' ||
        input.invoiceType === 'SEAT_ADDON' ||
        input.invoiceType === 'SOCIAL_SLOT_ADDON');
    const taxPpnIdr = applyPpn ? Math.round(subtotalIdr * 0.11) : 0;
    const cleanAmount = subtotalIdr + taxPpnIdr;
    const invoiceNo = `INV-SIM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const checkoutUrl = `/api/payments/sandbox-checkout/${encodeURIComponent(invoiceNo)}`;
    const rows = await sql`
      INSERT INTO sales_os.payment_invoices (
        tenant_id, project_id, invoice_no, provider, invoice_type, reference_code,
        description, subtotal_idr, tax_ppn_idr, amount_idr, buyer_npwp, due_at,
        aic_amount, extra_seats, unit_code, customer_name, customer_phone,
        status, checkout_url, created_by
      ) VALUES (
        ${input.tenantId}, ${input.projectId}, ${invoiceNo}, ${this.providerName}, ${input.invoiceType},
        ${input.referenceCode}, ${input.description}, ${subtotalIdr}, ${taxPpnIdr}, ${cleanAmount},
        ${input.buyerNpwp || null}, NOW() + INTERVAL '24 hours',
        ${Math.max(0, Math.round(input.aicAmount || 0))},
        ${Math.max(0, Math.round(input.extraSeats || 0))},
        ${input.unitCode || null}, ${input.customerName || null}, ${input.customerPhone || null},
        'PENDING', ${checkoutUrl}, ${input.createdBy}
      )
      RETURNING *
    `;
    return rows[0];
  }

  signWebhookPayload(invoiceNo: string, status: PaymentInvoiceStatus, secret?: string): string {
    return crypto.createHmac('sha256', getSandboxWebhookSecret(secret)).update(`${invoiceNo}:${status}`).digest('hex');
  }

  verifyWebhookSignature(
    invoiceNo: string,
    status: PaymentInvoiceStatus,
    signature: string,
    secret?: string
  ): boolean {
    const expected = this.signWebhookPayload(invoiceNo, status, getSandboxWebhookSecret(secret));
    if (signature.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  }

  async settleInvoice(params: {
    tenantId: string;
    invoiceNo: string;
    targetStatus: 'PAID' | 'EXPIRED' | 'REFUNDED';
    actorEmail: string;
  }): Promise<{ ok: boolean; invoice?: Record<string, any>; alreadySettled?: boolean; error?: string }> {
    // Verifikasi HMAC internal hanya untuk jalur sandbox dummy (hindari crash Midtrans di prod)
    if (this.providerName === 'SANDBOX_DUMMY_PG') {
      const sig = this.signWebhookPayload(params.invoiceNo, params.targetStatus);
      if (!this.verifyWebhookSignature(params.invoiceNo, params.targetStatus, sig)) {
        return { ok: false, error: 'Signature webhook tidak valid.' };
      }
    }

    const txResult = await sql.begin(async (tx) => {
      const existing = await tx`
        SELECT * FROM sales_os.payment_invoices
        WHERE tenant_id = ${params.tenantId} AND invoice_no = ${params.invoiceNo}
        FOR UPDATE
      `;
      if (existing.length === 0) {
        return { ok: false as const, error: 'Invoice tidak ditemukan.' };
      }
      const inv = existing[0];
      if (inv.status === params.targetStatus) {
        return { ok: true as const, invoice: inv, alreadySettled: true };
      }
      if (params.targetStatus === 'REFUNDED' && inv.status !== 'PAID') {
        return {
          ok: false as const,
          error: `Hanya invoice berstatus PAID yang dapat di-refund (status saat ini: ${inv.status}).`,
        };
      }
      if (inv.status === 'PAID' && params.targetStatus === 'EXPIRED') {
        return { ok: false as const, error: 'Invoice yang sudah lunas tidak dapat di-expire.' };
      }
      if (inv.status !== 'PENDING' && params.targetStatus === 'PAID') {
        return { ok: false as const, error: `Invoice berstatus ${inv.status} tidak dapat dilunaskan.` };
      }

      const updated = await tx`
        UPDATE sales_os.payment_invoices
        SET status = ${params.targetStatus},
            paid_at = ${params.targetStatus === 'PAID' ? tx`NOW()` : tx`paid_at`},
            updated_at = NOW()
        WHERE id = ${inv.id}
        RETURNING *
      `;

      let unitReleased = false;

      if (params.targetStatus === 'PAID') {
        if (inv.invoice_type === 'PLAN_SUBSCRIPTION') {
          const ref = String(inv.reference_code || '').toUpperCase();
          const planCode = ref.includes('DIAMOND') ? 'diamond' : ref.includes('GOLD') ? 'gold' : 'platinum';
          const PLAN_PRICES: Record<string, number> = {
            gold: 4_900_000,
            platinum: 9_900_000,
            diamond: 19_900_000,
          };
          const currentTenantRows = await tx`
            SELECT plan_code, plan_expires_at FROM sales_os.tenants WHERE tenant_id = ${params.tenantId} LIMIT 1
          `;
          const oldPlan = String(currentTenantRows[0]?.plan_code || planCode).toLowerCase();
          const oldExpires = currentTenantRows[0]?.plan_expires_at ? new Date(currentTenantRows[0].plan_expires_at) : null;
          const remainingDays = oldExpires
            ? Math.max(0, Math.ceil((oldExpires.getTime() - Date.now()) / 86_400_000))
            : 0;
          const oldPrice = PLAN_PRICES[oldPlan] || PLAN_PRICES.platinum;
          const newPrice = PLAN_PRICES[planCode] || PLAN_PRICES.platinum;
          const convertedDays =
            oldPlan === planCode ? remainingDays : Math.round(remainingDays * (oldPrice / newPrice));
          const totalDays = 90 + Math.max(0, convertedDays);

          const extraSeatsToSet = Math.max(0, Number(inv.extra_seats || 0));
          await tx`
            UPDATE sales_os.tenants
            SET plan_code = ${planCode},
                status = 'ACTIVE',
                is_trial = FALSE,
                extra_user_seats = ${extraSeatsToSet},
                plan_expires_at = NOW() + (${totalDays} * INTERVAL '1 day'),
                updated_at = NOW()
            WHERE tenant_id = ${params.tenantId}
          `;
          await tx`
            DELETE FROM sales_os.developer_plan_overrides
            WHERE developer_id = ${params.tenantId}
          `.catch(() => {});

          if (Number(inv.aic_amount || 0) > 0) {
            const exp = new Date();
            exp.setMonth(exp.getMonth() + 3);
            await grantTopupLotAtomic({
              tenantId: params.tenantId,
              billableEventId: `pg_plan_${inv.invoice_no}`,
              lotCode: `PLAN-${planCode.toUpperCase()}-${inv.invoice_no}`,
              amountAic: Number(inv.aic_amount),
              expiresAt: exp.toISOString(),
              actorEmail: params.actorEmail,
              actorRole: 'SYSTEM',
            });
          }
        } else if (inv.invoice_type === 'SEAT_ADDON' && Number(inv.extra_seats || 0) > 0) {
          const addedSeats = Math.max(0, Number(inv.extra_seats || 0));
          await tx`
            UPDATE sales_os.tenants
            SET extra_user_seats = COALESCE(extra_user_seats, 0) + ${addedSeats},
                updated_at = NOW()
            WHERE tenant_id = ${params.tenantId}
          `;
        } else if (inv.invoice_type === 'SOCIAL_SLOT_ADDON' && Number(inv.extra_seats || 0) > 0 && inv.unit_code) {
          const addedSlots = Math.max(0, Number(inv.extra_seats || 0));
          const ownerKey = String(inv.unit_code).trim().toLowerCase();
          await tx`
            INSERT INTO sales_os.se_social_quotas (owner_key, extra_slots, updated_at)
            VALUES (${ownerKey}, ${addedSlots}, NOW())
            ON CONFLICT (owner_key) DO UPDATE SET
              extra_slots = sales_os.se_social_quotas.extra_slots + EXCLUDED.extra_slots,
              updated_at = NOW()
          `;
        } else if (inv.invoice_type === 'AIC_TOPUP' && Number(inv.aic_amount || 0) > 0) {
          const exp = new Date();
          exp.setMonth(exp.getMonth() + 3);
          await grantTopupLotAtomic({
            tenantId: params.tenantId,
            billableEventId: `pg_topup_${inv.invoice_no}`,
            lotCode: `PG-${inv.invoice_no}`,
            amountAic: Number(inv.aic_amount),
            expiresAt: exp.toISOString(),
            actorEmail: params.actorEmail,
            actorRole: 'SYSTEM',
          });
        } else if (inv.invoice_type === 'BOOKING_FEE' && inv.unit_code) {
          await tx`
            UPDATE sales_os.project_units
            SET status = 'booked', updated_at = NOW()
            WHERE tenant_id = ${params.tenantId}
              AND project_id = ${String(inv.project_id || 'the-park-sukoharjo')}
              AND unit_code = ${String(inv.unit_code)}
          `;
        }
      } else if (params.targetStatus === 'REFUNDED' && inv.invoice_type === 'BOOKING_FEE' && inv.unit_code) {
        const released = await tx`
          UPDATE sales_os.project_units
          SET status = 'available', updated_at = NOW()
          WHERE tenant_id = ${params.tenantId}
            AND project_id = ${String(inv.project_id || 'the-park-sukoharjo')}
            AND unit_code = ${String(inv.unit_code)}
            AND status = 'booked'
          RETURNING id
        `;
        unitReleased = released.length > 0;
      }

      return { ok: true as const, invoice: updated[0], prevInv: inv, unitReleased, alreadySettled: false };
    });

    if (!txResult.ok || txResult.alreadySettled) {
      return txResult;
    }

    const inv = txResult.prevInv;
    const nextInv = txResult.invoice;

    await appendAuditLog({
      tenantId: params.tenantId,
      actorEmail: params.actorEmail,
      actorRole: 'SYSTEM',
      action: `PAYMENT_${params.targetStatus}`,
      resourceType: 'payment_invoice',
      resourceId: String(inv.invoice_no),
      reason: params.targetStatus === 'REFUNDED' ? 'Refund invoice dari status PAID' : undefined,
      before: { status: inv.status },
      after: {
        status: params.targetStatus,
        provider: this.providerName,
        invoiceType: inv.invoice_type,
        amountIdr: Number(inv.amount_idr),
        unitCode: inv.unit_code || null,
        aicAmount: Number(inv.aic_amount || 0),
        unitReleased: txResult.unitReleased,
      },
    });

    return { ok: true, invoice: nextInv, alreadySettled: false };
  }
}

export const paymentGateway: PaymentGatewayAdapter = new SandboxDummyPaymentAdapter();

export interface MidtransConfig {
  isProduction: boolean;
  merchantId: string;
  serverKey: string;
  signatureSecretKey: string;
  clientKey: string;
  snapUrl: string;
  coreApiUrl: string;
}

export function getMidtransConfig(): MidtransConfig {
  const isProduction = String(process.env.MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() === 'true';
  return {
    isProduction,
    merchantId: String(process.env.MIDTRANS_MERCHANT_ID || '').trim(),
    serverKey: String(process.env.MIDTRANS_SERVER_KEY || '').trim(),
    signatureSecretKey: String(process.env.MIDTRANS_SIGNATURE_SECRET_KEY || '').trim(),
    clientKey: String(process.env.MIDTRANS_CLIENT_KEY || '').trim(),
    snapUrl: isProduction
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions',
    coreApiUrl: isProduction
      ? 'https://api.midtrans.com/v2'
      : 'https://api.sandbox.midtrans.com/v2',
  };
}

export function getMidtransPublicConfig() {
  const cfg = getMidtransConfig();
  const provider =
    String(process.env.PAYMENT_PROVIDER || '').toLowerCase() === 'midtrans' && cfg.serverKey
      ? cfg.isProduction
        ? 'MIDTRANS_PRODUCTION'
        : 'MIDTRANS_SANDBOX'
      : 'SANDBOX_DUMMY_PG';
  return {
    provider,
    isProduction: cfg.isProduction,
    merchantId: cfg.merchantId,
    clientKey: cfg.clientKey,
    configured: Boolean(cfg.serverKey && cfg.clientKey),
  };
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey?: string;
  signatureSecretKey?: string;
}): boolean {
  if (!params.signatureKey) return false;
  const hasExplicitKey =
    params.serverKey !== undefined || params.signatureSecretKey !== undefined;
  const cfg = hasExplicitKey ? null : getMidtransConfig();
  const candidateKeys = Array.from(
    new Set(
      (hasExplicitKey
        ? [params.signatureSecretKey, params.serverKey]
        : [cfg?.signatureSecretKey, cfg?.serverKey]
      )
        .map((k) => String(k || '').trim())
        .filter(Boolean)
    )
  );
  if (candidateKeys.length === 0) return false;
  const payload = `${params.orderId}${params.statusCode}${params.grossAmount}`;
  const sigBuf = Buffer.from(params.signatureKey.trim().toLowerCase());
  return candidateKeys.some((key) => {
    const expected = crypto.createHash('sha512').update(`${payload}${key}`).digest('hex');
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  });
}

export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string
): PaymentInvoiceStatus {
  const st = String(transactionStatus || '').toLowerCase();
  const fraud = String(fraudStatus || '').toLowerCase();
  if (st === 'settlement') return 'PAID';
  if (st === 'capture') return fraud === 'challenge' || fraud === 'deny' ? 'PENDING' : 'PAID';
  if (st === 'refund' || st === 'partial_refund') return 'REFUNDED';
  if (st === 'expire' || st === 'cancel' || st === 'deny') return 'EXPIRED';
  return 'PENDING';
}

/** Adapter pembayaran Midtrans Snap API (Sandbox / Production). */
export class MidtransPaymentAdapter extends SandboxDummyPaymentAdapter {
  readonly providerName: string;

  constructor() {
    super();
    this.providerName = getMidtransConfig().isProduction ? 'MIDTRANS_PRODUCTION' : 'MIDTRANS_SANDBOX';
  }

  override async createInvoice(input: CreateInvoiceInput): Promise<Record<string, any>> {
    const cfg = getMidtransConfig();
    if (!cfg.serverKey) {
      throw new Error('MIDTRANS_SERVER_KEY belum dikonfigurasi di .env');
    }

    const subtotalIdr = Math.max(1000, Math.round(input.amountIdr));
    const applyPpn = input.includePpn ?? (input.invoiceType === 'PLAN_SUBSCRIPTION' || input.invoiceType === 'AIC_TOPUP');
    const taxPpnIdr = applyPpn ? Math.round(subtotalIdr * 0.11) : 0;
    const cleanAmount = subtotalIdr + taxPpnIdr;
    const invoiceNo = `INV-MID-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const authHeader = `Basic ${Buffer.from(`${cfg.serverKey}:`).toString('base64')}`;
    const baseAppUrl = String(process.env.PUBLIC_APP_URL || process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const finishUrl = input.finishUrl || `${baseAppUrl}/checkout/${encodeURIComponent(invoiceNo)}`;

    const snapPayload = {
      transaction_details: {
        order_id: invoiceNo,
        gross_amount: cleanAmount,
      },
      item_details: [
        {
          id: input.referenceCode.slice(0, 50),
          price: cleanAmount,
          quantity: 1,
          name: input.description.slice(0, 50),
        },
      ],
      customer_details: {
        first_name: (input.customerName || 'Developer Partner').slice(0, 50),
        email: input.createdBy.includes('@') ? input.createdBy : 'billing@andararejomakmur.co.id',
        phone: input.customerPhone || '081100000000',
      },
      callbacks: {
        finish: finishUrl,
      },
      custom_field1: input.tenantId,
      custom_field2: input.invoiceType,
    };

    const snapRes = await fetch(cfg.snapUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(snapPayload),
    });

    const snapJson = (await snapRes.json().catch(() => ({}))) as {
      token?: string;
      redirect_url?: string;
      error_messages?: string[];
    };

    if (!snapRes.ok || !snapJson.redirect_url) {
      const msg = snapJson.error_messages?.join(', ') || `HTTP ${snapRes.status}`;
      throw new Error(`Midtrans Snap gagal membuat transaksi: ${msg}`);
    }

    const rows = await sql`
      INSERT INTO sales_os.payment_invoices (
        tenant_id, project_id, invoice_no, provider, invoice_type, reference_code,
        description, subtotal_idr, tax_ppn_idr, amount_idr, buyer_npwp, due_at,
        aic_amount, unit_code, customer_name, customer_phone,
        status, checkout_url, created_by
      ) VALUES (
        ${input.tenantId}, ${input.projectId}, ${invoiceNo}, ${this.providerName}, ${input.invoiceType},
        ${input.referenceCode}, ${input.description}, ${subtotalIdr}, ${taxPpnIdr}, ${cleanAmount},
        ${input.buyerNpwp || null}, NOW() + INTERVAL '24 hours',
        ${Math.max(0, Math.round(input.aicAmount || 0))},
        ${input.unitCode || null}, ${input.customerName || null}, ${input.customerPhone || null},
        'PENDING', ${snapJson.redirect_url}, ${input.createdBy}
      )
      RETURNING *
    `;
    return rows[0];
  }
}

export function getActivePaymentGateway(): PaymentGatewayAdapter {
  const pub = getMidtransPublicConfig();
  if (pub.provider !== 'SANDBOX_DUMMY_PG') {
    return new MidtransPaymentAdapter();
  }
  return paymentGateway;
}

export async function handleMidtransWebhook(payload: Record<string, any>) {
  const orderId = String(payload.order_id || '').trim();
  const statusCode = String(payload.status_code || '').trim();
  const grossAmount = String(payload.gross_amount || '').trim();
  const signatureKey = String(payload.signature_key || '').trim();
  const transactionStatus = String(payload.transaction_status || '').trim();
  const fraudStatus = payload.fraud_status ? String(payload.fraud_status) : undefined;

  if (!orderId || !statusCode || !grossAmount || !signatureKey) {
    return { ok: false, status: 400, error: 'Payload webhook Midtrans tidak lengkap.' };
  }

  if (!verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey })) {
    return { ok: false, status: 403, error: 'Signature Midtrans tidak valid.' };
  }

  const rows = await sql`
    SELECT * FROM sales_os.payment_invoices
    WHERE invoice_no = ${orderId}
    LIMIT 1
  `;
  if (rows.length === 0) {
    return { ok: false, status: 404, error: 'Invoice tidak ditemukan.' };
  }
  const inv = rows[0];
  if (!String(inv.provider || '').toUpperCase().startsWith('MIDTRANS')) {
    return { ok: false, status: 400, error: 'Invoice bukan milik provider Midtrans.' };
  }
  if (Math.round(Number(inv.amount_idr)) !== Math.round(Number(grossAmount))) {
    return { ok: false, status: 400, error: 'Nominal gross_amount tidak sesuai dengan invoice.' };
  }

  const targetStatus = mapMidtransStatus(transactionStatus, fraudStatus);
  if (targetStatus === 'PENDING') {
    return { ok: true, status: 200, invoice: inv, pending: true };
  }

  const settled = await new MidtransPaymentAdapter().settleInvoice({
    tenantId: String(inv.tenant_id),
    invoiceNo: String(inv.invoice_no),
    targetStatus,
    actorEmail: 'midtrans-webhook@system',
  });
  return { ok: settled.ok, status: settled.ok ? 200 : 400, ...settled };
}

export async function checkMidtransTransactionStatus(tenantId: string, invoiceNo: string) {
  const cfg = getMidtransConfig();
  if (!cfg.serverKey) {
    return { ok: false, error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi.' };
  }
  const rows = await sql`
    SELECT * FROM sales_os.payment_invoices
    WHERE tenant_id = ${tenantId} AND invoice_no = ${invoiceNo}
    LIMIT 1
  `;
  if (rows.length === 0) {
    return { ok: false, error: 'Invoice tidak ditemukan.' };
  }
  const inv = rows[0];

  const authHeader = `Basic ${Buffer.from(`${cfg.serverKey}:`).toString('base64')}`;
  const res = await fetch(`${cfg.coreApiUrl}/${encodeURIComponent(invoiceNo)}/status`, {
    headers: { Accept: 'application/json', Authorization: authHeader },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    return { ok: false, error: data.status_message || `Midtrans status HTTP ${res.status}` };
  }

  const targetStatus = mapMidtransStatus(String(data.transaction_status || ''), data.fraud_status);
  if (targetStatus === 'PENDING') {
    return { ok: true, invoice: inv, midtransStatus: data.transaction_status, pending: true };
  }

  const grossAmountNum = Number(data.gross_amount);
  if (!Number.isFinite(grossAmountNum) || Math.round(grossAmountNum) !== Math.round(Number(inv.amount_idr))) {
    return { ok: false, error: 'Nominal gross_amount dari Midtrans tidak sesuai dengan invoice.' };
  }

  const settled = await new MidtransPaymentAdapter().settleInvoice({
    tenantId,
    invoiceNo,
    targetStatus,
    actorEmail: 'midtrans-status-sync@system',
  });
  return { ...settled, midtransStatus: data.transaction_status };
}
