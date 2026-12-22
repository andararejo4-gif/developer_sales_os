import crypto from 'node:crypto';
import { sql } from './db';
import { encryptText } from './crypto-util';

export type CanonicalMilestone =
  | 'pra_booking'
  | 'booking'
  | 'proses_dp_kpr'
  | 'akad_lunas'
  | 'batal';

export type PaymentScheduleStatus =
  | 'MENUNGGU_PEMBAYARAN'
  | 'BUKTI_DIKIRIM'
  | 'TERVERIFIKASI'
  | 'TERLAMBAT'
  | 'PERLU_DICEK_ULANG';

export interface PaymentRuleItem {
  itemCode: string;
  itemLabel: string;
  percentOfPrice?: number;
  fixedAmountIdr?: number;
  dueDaysAfterIssue: number;
  installments?: number;
  intervalDays?: number;
}

export const DEFAULT_MILESTONE_MAPPINGS: Array<{
  tenantStage: string;
  stageLabel: string;
  canonicalMilestone: CanonicalMilestone;
  displayOrder: number;
}> = [
  { tenantStage: 'NEW', stageLabel: '1. Lead Baru', canonicalMilestone: 'pra_booking', displayOrder: 1 },
  { tenantStage: 'CONTACTED', stageLabel: '2. Dihubungi', canonicalMilestone: 'pra_booking', displayOrder: 2 },
  { tenantStage: 'QUALIFIED', stageLabel: '3. Prospek (BANT >= 7)', canonicalMilestone: 'pra_booking', displayOrder: 3 },
  { tenantStage: 'APPOINTMENT', stageLabel: '4. Janji Kunjungan', canonicalMilestone: 'pra_booking', displayOrder: 4 },
  { tenantStage: 'VISITED', stageLabel: '5. Sudah Berkunjung', canonicalMilestone: 'pra_booking', displayOrder: 5 },
  { tenantStage: 'HOT_NEGOTIATION', stageLabel: '6. Hot Prospek / Negosiasi', canonicalMilestone: 'pra_booking', displayOrder: 6 },
  { tenantStage: 'BOOKING', stageLabel: '7. Booking (Closing Awal)', canonicalMilestone: 'booking', displayOrder: 7 },
  { tenantStage: 'DP_KPR_PROCESS', stageLabel: '8. Proses DP / KPR Bank', canonicalMilestone: 'proses_dp_kpr', displayOrder: 8 },
  { tenantStage: 'PPJB_AKAD', stageLabel: '9. Net Sales (PPJB / Akad Lunas)', canonicalMilestone: 'akad_lunas', displayOrder: 9 },
  { tenantStage: 'CLOSED_LOST', stageLabel: '10. Batal / Hilang', canonicalMilestone: 'batal', displayOrder: 10 },
];

export const DEFAULT_PAYMENT_RULES: Record<string, { ruleName: string; items: PaymentRuleItem[]; reminderDays: number[] }> = {
  KPR: {
    ruleName: 'Skema Standar KPR',
    reminderDays: [7, 3, 1],
    items: [
      { itemCode: 'BOOKING_FEE', itemLabel: 'Booking Fee / Tanda Jadi', fixedAmountIdr: 5_000_000, dueDaysAfterIssue: 1 },
      { itemCode: 'DP', itemLabel: 'Uang Muka (DP 10%)', percentOfPrice: 10, dueDaysAfterIssue: 14 },
      { itemCode: 'PELUNASAN_AKAD', itemLabel: 'Pencairan KPR / Akad', percentOfPrice: 90, dueDaysAfterIssue: 45 },
    ],
  },
  CASH_KERAS: {
    ruleName: 'Skema Cash Keras',
    reminderDays: [7, 3, 1],
    items: [
      { itemCode: 'BOOKING_FEE', itemLabel: 'Booking Fee / Tanda Jadi', fixedAmountIdr: 5_000_000, dueDaysAfterIssue: 1 },
      { itemCode: 'PELUNASAN', itemLabel: 'Pelunasan Cash Keras', percentOfPrice: 100, dueDaysAfterIssue: 14 },
    ],
  },
  CASH_TEMPO: {
    ruleName: 'Skema Cash Tempo / Bertahap',
    reminderDays: [7, 3, 1],
    items: [
      { itemCode: 'BOOKING_FEE', itemLabel: 'Booking Fee / Tanda Jadi', fixedAmountIdr: 5_000_000, dueDaysAfterIssue: 1 },
      { itemCode: 'DP', itemLabel: 'Uang Muka (DP 20%)', percentOfPrice: 20, dueDaysAfterIssue: 14 },
      { itemCode: 'CICILAN_DP', itemLabel: 'Cicilan Bertahap', percentOfPrice: 80, dueDaysAfterIssue: 30, installments: 6, intervalDays: 30 },
    ],
  },
  LAINNYA: {
    ruleName: 'Skema Fleksibel',
    reminderDays: [7, 3, 1],
    items: [
      { itemCode: 'BOOKING_FEE', itemLabel: 'Booking Fee / Tanda Jadi', fixedAmountIdr: 5_000_000, dueDaysAfterIssue: 1 },
      { itemCode: 'PELUNASAN', itemLabel: 'Pelunasan Sesuai Kesepakatan', percentOfPrice: 100, dueDaysAfterIssue: 30 },
    ],
  },
};

/**
 * Normalisasi nomor telepon ke format E.164 (contoh: 6285712006320 -> +6285712006320).
 */
export function normalizePhoneE164(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `+62${digits.slice(1)}`;
  if (digits.startsWith('62')) return `+${digits}`;
  return `+${digits}`;
}

/**
 * Normalisasi metode pembayaran tenant ke kunci aturan standar.
 */
export function normalizePaymentMethodKey(rawMethod: string): string {
  const upper = String(rawMethod || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (upper.includes('KERAS')) return 'CASH_KERAS';
  if (upper.includes('TEMPO') || upper.includes('BERTAHAP')) return 'CASH_TEMPO';
  if (upper.includes('KPR')) return 'KPR';
  if (!upper) return 'KPR';
  return upper;
}

function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Menghitung daftar tagihan jadwal pembayaran dari aturan tenant & harga snapshot.
 */
export function computePaymentScheduleRows(params: {
  priceSnapshotIdr: number;
  issuedAt: Date;
  items: PaymentRuleItem[];
  tenorMonths?: number | null;
}): Array<{
  itemCode: string;
  itemLabel: string;
  sequenceNo: number;
  dueDate: string;
  amountIdr: number;
}> {
  const totalPrice = Math.max(0, Math.round(Number(params.priceSnapshotIdr || 0)));
  const rows: Array<{
    itemCode: string;
    itemLabel: string;
    sequenceNo: number;
    dueDate: string;
    amountIdr: number;
  }> = [];

  let seq = 1;
  let bookingFeeAmount = 0;

  for (const item of params.items) {
    const count =
      item.installments && item.installments > 1
        ? item.itemCode === 'CICILAN_DP' && params.tenorMonths && params.tenorMonths > 1
          ? Math.min(36, params.tenorMonths)
          : item.installments
        : 1;
    const interval = item.intervalDays && item.intervalDays > 0 ? item.intervalDays : 30;

    let totalItemAmount = 0;
    if (typeof item.fixedAmountIdr === 'number' && item.fixedAmountIdr > 0) {
      totalItemAmount = Math.round(item.fixedAmountIdr);
      if (item.itemCode === 'BOOKING_FEE') {
        bookingFeeAmount = Math.min(totalItemAmount, totalPrice || totalItemAmount);
        totalItemAmount = bookingFeeAmount;
      }
    } else if (typeof item.percentOfPrice === 'number' && item.percentOfPrice > 0) {
      totalItemAmount = Math.round((totalPrice * item.percentOfPrice) / 100);
      // Jika item adalah pelunasan 100% setelah booking fee, kurangi booking fee agar tidak double count
      if (item.percentOfPrice === 100 && bookingFeeAmount > 0) {
        totalItemAmount = Math.max(0, totalItemAmount - bookingFeeAmount);
      }
    }

    if (count === 1) {
      rows.push({
        itemCode: item.itemCode,
        itemLabel: item.itemLabel,
        sequenceNo: seq++,
        dueDate: addDaysIso(params.issuedAt, item.dueDaysAfterIssue),
        amountIdr: totalItemAmount,
      });
    } else {
      const perInstallment = Math.floor(totalItemAmount / count);
      const remainder = totalItemAmount - perInstallment * count;
      for (let i = 0; i < count; i++) {
        rows.push({
          itemCode: `${item.itemCode}_${i + 1}`,
          itemLabel: `${item.itemLabel} (${i + 1}/${count})`,
          sequenceNo: seq++,
          dueDate: addDaysIso(params.issuedAt, item.dueDaysAfterIssue + i * interval),
          amountIdr: i === count - 1 ? perInstallment + remainder : perInstallment,
        });
      }
    }
  }
  return rows;
}

let lifecycleTablesReady = false;

export async function ensureBookingLifecycleTables(): Promise<void> {
  if (lifecycleTablesReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.tenant_milestone_map (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      tenant_stage TEXT NOT NULL,
      stage_label TEXT NOT NULL DEFAULT '',
      canonical_milestone TEXT NOT NULL CHECK (
        canonical_milestone IN ('pra_booking', 'booking', 'proses_dp_kpr', 'akad_lunas', 'batal')
      ),
      display_order INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, tenant_stage)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.tenant_document_templates (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      template_code TEXT NOT NULL,
      template_name TEXT NOT NULL,
      trigger_event TEXT NOT NULL DEFAULT 'booking_document_issued',
      header_config JSONB NOT NULL DEFAULT '{}'::jsonb,
      fields_config JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, template_code)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.tenant_payment_rules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      rule_name TEXT NOT NULL DEFAULT '',
      schedule_items JSONB NOT NULL DEFAULT '[]'::jsonb,
      reminder_days_before INTEGER[] NOT NULL DEFAULT ARRAY[7, 3, 1],
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, payment_method)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.bookings (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      document_id TEXT NOT NULL,
      document_number TEXT NOT NULL,
      template_code TEXT NOT NULL DEFAULT 'BOOKING_DOC',
      unit_id TEXT,
      unit_code TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'KPR',
      tenor_months INTEGER,
      price_snapshot_idr BIGINT NOT NULL DEFAULT 0,
      buyer_name TEXT NOT NULL DEFAULT '',
      buyer_phone_e164 TEXT NOT NULL DEFAULT '',
      units_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
      issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      issued_by TEXT,
      cancelled_at TIMESTAMPTZ,
      cancel_reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, document_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.payment_schedules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      booking_id UUID NOT NULL REFERENCES sales_os.bookings(id) ON DELETE CASCADE,
      lead_id TEXT NOT NULL,
      item_code TEXT NOT NULL,
      item_label TEXT NOT NULL,
      sequence_no INTEGER NOT NULL DEFAULT 1,
      due_date DATE NOT NULL,
      amount_idr BIGINT NOT NULL DEFAULT 0 CHECK (amount_idr >= 0),
      paid_amount_idr BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount_idr >= 0),
      status TEXT NOT NULL DEFAULT 'MENUNGGU_PEMBAYARAN' CHECK (
        status IN ('MENUNGGU_PEMBAYARAN', 'BUKTI_DIKIRIM', 'TERVERIFIKASI', 'TERLAMBAT', 'PERLU_DICEK_ULANG')
      ),
      verified_by TEXT,
      verified_at TIMESTAMPTZ,
      reject_reason TEXT,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (booking_id, item_code)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.platform_feature_flags (
      feature_key TEXT PRIMARY KEY,
      is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      description TEXT NOT NULL DEFAULT '',
      updated_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    INSERT INTO sales_os.platform_feature_flags (feature_key, is_enabled, description, updated_by)
    VALUES
      ('customer_portal', TRUE, 'Dashboard Pengguna (calon pembeli) & login OTP', 'system'),
      ('bank_dashboard', TRUE, 'Direktori Bank/BPR, pengajuan multi-bank, & Dashboard Bank', 'system')
    ON CONFLICT (feature_key) DO NOTHING
  `;
  lifecycleTablesReady = true;
}

export async function ensureDefaultTenantBookingConfig(tenantId: string): Promise<void> {
  await ensureBookingLifecycleTables();

  const existingMap = await sql`
    SELECT COUNT(*)::int AS cnt FROM sales_os.tenant_milestone_map WHERE tenant_id = ${tenantId}
  `;
  if (Number(existingMap[0]?.cnt || 0) === 0) {
    for (const m of DEFAULT_MILESTONE_MAPPINGS) {
      await sql`
        INSERT INTO sales_os.tenant_milestone_map (
          tenant_id, tenant_stage, stage_label, canonical_milestone, display_order, updated_by
        ) VALUES (
          ${tenantId}, ${m.tenantStage}, ${m.stageLabel}, ${m.canonicalMilestone}, ${m.displayOrder}, 'system'
        )
        ON CONFLICT (tenant_id, tenant_stage) DO NOTHING
      `;
    }
  }

  const existingTemplates = await sql`
    SELECT COUNT(*)::int AS cnt FROM sales_os.tenant_document_templates WHERE tenant_id = ${tenantId}
  `;
  if (Number(existingTemplates[0]?.cnt || 0) === 0) {
    await sql`
      INSERT INTO sales_os.tenant_document_templates (
        tenant_id, template_code, template_name, trigger_event, is_active, updated_by
      ) VALUES (
        ${tenantId}, 'BOOKING_DOC', 'Dokumen Pemesanan Unit', 'booking_document_issued', TRUE, 'system'
      )
      ON CONFLICT (tenant_id, template_code) DO NOTHING
    `;
  }

  const existingRules = await sql`
    SELECT COUNT(*)::int AS cnt FROM sales_os.tenant_payment_rules WHERE tenant_id = ${tenantId}
  `;
  if (Number(existingRules[0]?.cnt || 0) === 0) {
    for (const [method, rule] of Object.entries(DEFAULT_PAYMENT_RULES)) {
      await sql`
        INSERT INTO sales_os.tenant_payment_rules (
          tenant_id, payment_method, rule_name, schedule_items, reminder_days_before, is_active, updated_by
        ) VALUES (
          ${tenantId}, ${method}, ${rule.ruleName}, ${sql.json(rule.items as any)}, ${rule.reminderDays}, TRUE, 'system'
        )
        ON CONFLICT (tenant_id, payment_method) DO NOTHING
      `;
    }
  }
}

/**
 * Kejadian generik `booking_document_issued`:
 * 1. Membuat/memperbarui snapshot `sales_os.bookings`
 * 2. Men-generate `sales_os.payment_schedules` sesuai aturan jadwal milik tenant
 * 3. Mencatat audit log
 */
export async function triggerBookingDocumentIssued(params: {
  tenantId: string;
  projectId: string;
  leadId: string;
  documentId: string;
  documentNumber: string;
  templateCode?: string;
  unitId?: string | null;
  unitCode: string;
  paymentMethod: string;
  tenorMonths?: number | null;
  priceSnapshotIdr: number;
  buyerName: string;
  buyerPhoneRaw: string;
  buyerNik?: string;
  buyerAddress?: string;
  unitsSnapshot: unknown[];
  issuedAt: Date;
  issuedBy: string;
}): Promise<{ bookingId: string; schedulesCreated: number }> {
  await ensureDefaultTenantBookingConfig(params.tenantId);

  const methodKey = normalizePaymentMethodKey(params.paymentMethod);
  const buyerPhoneE164 = normalizePhoneE164(params.buyerPhoneRaw);
  const buyerPhoneHash = buyerPhoneE164
    ? crypto.createHash('sha256').update(buyerPhoneE164).digest('hex')
    : null;
  const buyerNikEncrypted = params.buyerNik ? encryptText(String(params.buyerNik).trim()) : null;
  const buyerAddressEncrypted = params.buyerAddress ? encryptText(String(params.buyerAddress).trim()) : null;
  const templateCode = params.templateCode || 'BOOKING_DOC';

  const bookingRows = await sql`
    INSERT INTO sales_os.bookings (
      tenant_id, project_id, lead_id, document_id, document_number, template_code,
      unit_id, unit_code, payment_method, tenor_months, price_snapshot_idr,
      buyer_name, buyer_phone_e164, buyer_phone_hash, buyer_nik_encrypted, buyer_address_encrypted,
      units_snapshot, status, issued_at, issued_by
    ) VALUES (
      ${params.tenantId}, ${params.projectId}, ${params.leadId}, ${params.documentId}, ${params.documentNumber},
      ${templateCode}, ${params.unitId || null}, ${params.unitCode}, ${methodKey},
      ${params.tenorMonths ?? null}, ${Math.round(params.priceSnapshotIdr || 0)},
      ${params.buyerName}, ${buyerPhoneE164}, ${buyerPhoneHash}, ${buyerNikEncrypted}, ${buyerAddressEncrypted},
      ${sql.json(params.unitsSnapshot as any)},
      'ACTIVE', ${params.issuedAt}, ${params.issuedBy}
    )
    ON CONFLICT (tenant_id, document_id) DO UPDATE SET
      project_id = EXCLUDED.project_id,
      document_number = EXCLUDED.document_number,
      unit_code = EXCLUDED.unit_code,
      payment_method = EXCLUDED.payment_method,
      tenor_months = EXCLUDED.tenor_months,
      price_snapshot_idr = EXCLUDED.price_snapshot_idr,
      buyer_name = EXCLUDED.buyer_name,
      buyer_phone_e164 = EXCLUDED.buyer_phone_e164,
      buyer_phone_hash = COALESCE(EXCLUDED.buyer_phone_hash, sales_os.bookings.buyer_phone_hash),
      buyer_nik_encrypted = COALESCE(EXCLUDED.buyer_nik_encrypted, sales_os.bookings.buyer_nik_encrypted),
      buyer_address_encrypted = COALESCE(EXCLUDED.buyer_address_encrypted, sales_os.bookings.buyer_address_encrypted),
      units_snapshot = EXCLUDED.units_snapshot,
      status = 'ACTIVE',
      cancelled_at = NULL,
      cancel_reason = NULL,
      updated_at = NOW()
    RETURNING id
  `;

  const bookingId = String(bookingRows[0].id);

  // Ambil aturan jadwal pembayaran milik tenant untuk metode pembayaran terkait
  const ruleRows = await sql`
    SELECT schedule_items
    FROM sales_os.tenant_payment_rules
    WHERE tenant_id = ${params.tenantId}
      AND payment_method = ${methodKey}
      AND is_active = TRUE
    LIMIT 1
  `;
  const ruleItems: PaymentRuleItem[] = Array.isArray(ruleRows[0]?.schedule_items)
    ? (ruleRows[0].schedule_items as PaymentRuleItem[])
    : (DEFAULT_PAYMENT_RULES[methodKey]?.items || DEFAULT_PAYMENT_RULES.LAINNYA.items);

  const scheduleRows = computePaymentScheduleRows({
    priceSnapshotIdr: params.priceSnapshotIdr,
    issuedAt: params.issuedAt,
    items: ruleItems,
    tenorMonths: params.tenorMonths,
  });

  let schedulesCreated = 0;
  for (const row of scheduleRows) {
    const inserted = await sql`
      INSERT INTO sales_os.payment_schedules (
        tenant_id, project_id, booking_id, lead_id, item_code, item_label,
        sequence_no, due_date, amount_idr, status
      ) VALUES (
        ${params.tenantId}, ${params.projectId}, ${bookingId}::uuid, ${params.leadId},
        ${row.itemCode}, ${row.itemLabel}, ${row.sequenceNo}, ${row.dueDate}::date,
        ${row.amountIdr}, 'MENUNGGU_PEMBAYARAN'
      )
      ON CONFLICT (booking_id, item_code) DO NOTHING
      RETURNING id
    `;
    if (inserted.length > 0) schedulesCreated++;
  }

  return { bookingId, schedulesCreated };
}

export async function cancelBookingByDocument(
  tenantId: string,
  leadId: string,
  reason: string
): Promise<void> {
  await ensureBookingLifecycleTables();
  await sql`
    UPDATE sales_os.bookings
    SET status = 'CANCELLED',
        cancelled_at = NOW(),
        cancel_reason = ${reason},
        updated_at = NOW()
    WHERE tenant_id = ${tenantId}
      AND lead_id = ${leadId}
      AND status = 'ACTIVE'
  `;
}

export async function verifyPaymentScheduleItem(params: {
  tenantId: string;
  scheduleId: string;
  decision: 'TERVERIFIKASI' | 'PERLU_DICEK_ULANG';
  paidAmountIdr?: number;
  rejectReason?: string;
  note?: string;
  actorEmail: string;
  actorRole: string;
}): Promise<{ ok: boolean; error?: string; schedule?: Record<string, unknown> }> {
  await ensureBookingLifecycleTables();

  // Sesuai keputusan arsitektur: hanya ADMIN dan KEUANGAN yang boleh memvalidasi pembayaran (tanpa IT per developer)
  if (!['ADMIN', 'KEUANGAN'].includes(String(params.actorRole || '').toUpperCase())) {
    return { ok: false, error: 'Hanya peran ADMIN atau KEUANGAN yang diizinkan memvalidasi pembayaran.' };
  }

  const rejectReason = params.decision === 'PERLU_DICEK_ULANG' ? String(params.rejectReason || '').trim() : null;
  if (params.decision === 'PERLU_DICEK_ULANG' && !rejectReason) {
    return { ok: false, error: 'Alasan wajib diisi saat menandai pembayaran perlu dicek ulang.' };
  }

  return sql.begin(async (tx: any) => {
    const existingRows = await tx`
      SELECT * FROM sales_os.payment_schedules
      WHERE tenant_id = ${params.tenantId} AND id = ${params.scheduleId}::uuid
      FOR UPDATE
    `;
    const existing = existingRows[0];
    if (!existing) {
      return { ok: false, error: 'Jadwal pembayaran tidak ditemukan untuk tenant ini.' };
    }

    const bookingRows = await tx`
      SELECT id, status FROM sales_os.bookings
      WHERE tenant_id = ${params.tenantId} AND id = ${existing.booking_id}::uuid
      FOR UPDATE
    `;
    const booking = bookingRows[0];
    if (!booking) {
      return { ok: false, error: 'Booking terkait jadwal pembayaran tidak ditemukan.' };
    }
    if (String(booking.status || '').toUpperCase() === 'CANCELLED') {
      return { ok: false, error: 'Booking sudah dibatalkan (CANCELLED); jadwal pembayaran tidak dapat diverifikasi.' };
    }
    if (String(existing.status || '').toUpperCase() === 'TERVERIFIKASI') {
      return { ok: false, error: 'Jadwal pembayaran sudah TERVERIFIKASI dan tidak dapat diubah kembali.' };
    }

    const rawPaid = params.paidAmountIdr ?? existing.amount_idr ?? 0;
    const nextPaid =
      params.decision === 'TERVERIFIKASI'
        ? Math.max(0, Math.round(Number.isFinite(Number(rawPaid)) ? Number(rawPaid) : 0))
        : 0;

    const updated = await tx`
      UPDATE sales_os.payment_schedules
      SET status = ${params.decision},
          paid_amount_idr = ${nextPaid},
          verified_by = ${params.actorEmail},
          verified_at = NOW(),
          reject_reason = ${rejectReason},
          note = COALESCE(NULLIF(${String(params.note || '').trim()}, ''), note),
          updated_at = NOW()
      WHERE tenant_id = ${params.tenantId} AND id = ${params.scheduleId}::uuid
      RETURNING *
    `;

    await tx`
      INSERT INTO sales_os.business_audit_log (
        tenant_id, actor_email, actor_role, action, resource_type, resource_id, reason, before_json, after_json
      ) VALUES (
        ${params.tenantId}, ${params.actorEmail}, ${params.actorRole},
        ${params.decision === 'TERVERIFIKASI' ? 'PAYMENT_VERIFIED' : 'PAYMENT_FLAGGED_RECHECK'},
        'payment_schedule', ${params.scheduleId},
        ${rejectReason || 'Validasi mutasi pembayaran manual'},
        ${JSON.stringify({ status: existing.status, paid_amount_idr: existing.paid_amount_idr })}::jsonb,
        ${JSON.stringify({ status: params.decision, paid_amount_idr: nextPaid })}::jsonb
      )
    `;

    return { ok: true, schedule: updated[0] as Record<string, unknown> };
  });
}
