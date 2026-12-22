import { sql } from './db';

export interface LedgerMutationResult {
  ok: boolean;
  idempotentReplay: boolean;
  entryId: string;
  tenantId: string;
  billableEventId: string;
  entryType: 'RESERVE' | 'SETTLE' | 'REFUND' | 'TOPUP' | 'GRANT' | 'EXPIRE';
  amountAic: number;
  balanceAfter: number;
  reservedAfter: number;
  lotIdsUsed?: string[];
  error?: string;
}

export async function appendAuditLog(params: {
  tenantId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  reason?: string;
  before?: unknown;
  after?: unknown;
}): Promise<void> {
  await sql`
    INSERT INTO sales_os.business_audit_log (
      tenant_id, actor_email, actor_role, action, resource_type, resource_id, reason, before_json, after_json
    ) VALUES (
      ${params.tenantId},
      ${params.actorEmail},
      ${params.actorRole},
      ${params.action},
      ${params.resourceType},
      ${params.resourceId},
      ${params.reason || null},
      ${params.before !== undefined ? JSON.stringify(params.before) : null}::jsonb,
      ${params.after !== undefined ? JSON.stringify(params.after) : null}::jsonb
    )
  `;
}

export async function getAuditLogsForTenant(tenantId: string, limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  return sql`
    SELECT id, tenant_id, actor_email, actor_role, action, resource_type, resource_id, reason, before_json, after_json, created_at
    FROM sales_os.business_audit_log
    WHERE tenant_id = ${tenantId}
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `;
}

function assertPositiveSafeInteger(amount: unknown, label: string): number {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error(`INVALID_AIC_AMOUNT: ${label} harus bilangan bulat positif valid.`);
  }
  return amount;
}

function assertNonNegativeSafeInteger(amount: unknown, label: string): number {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`INVALID_AIC_AMOUNT: ${label} harus bilangan bulat >= 0 valid.`);
  }
  return amount;
}

async function ensureWalletRow(tx: any, tenantId: string) {
  await tx`
    INSERT INTO sales_os.tenant_aic_wallets (tenant_id, plan_code, total_aic_granted, balance_aic, reserved_aic, valid_until)
    VALUES (${tenantId}, 'gold', 0, 0, 0, NOW() + INTERVAL '3 months')
    ON CONFLICT (tenant_id) DO NOTHING
  `;
  const rows = await tx`
    SELECT * FROM sales_os.tenant_aic_wallets
    WHERE tenant_id = ${tenantId}
    FOR UPDATE
  `;
  return rows[0];
}

export async function grantTopupLotAtomic(params: {
  tenantId: string;
  billableEventId: string;
  lotCode: string;
  amountAic: number;
  expiresAt: string;
  actorEmail: string;
  actorRole?: string;
}): Promise<LedgerMutationResult> {
  if (!params.billableEventId || !String(params.billableEventId).trim()) {
    throw new Error('INVALID_TOPUP_INPUT: billableEventId dan amountAic > 0 wajib diisi.');
  }
  const amountAic = assertPositiveSafeInteger(params.amountAic, 'amountAic');

  return sql.begin(async (tx: any) => {
    const wallet = await ensureWalletRow(tx, params.tenantId);
    const existing = await tx`
      SELECT id, amount_aic, balance_after, reserved_after
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'TOPUP'
      LIMIT 1
    `;
    if (existing.length > 0) {
      const row = existing[0];
      return {
        ok: true,
        idempotentReplay: true,
        entryId: String(row.id),
        tenantId: params.tenantId,
        billableEventId: params.billableEventId,
        entryType: 'TOPUP' as const,
        amountAic: Number(row.amount_aic),
        balanceAfter: Number(row.balance_after),
        reservedAfter: Number(row.reserved_after),
      };
    }

    if (wallet.valid_until && new Date(wallet.valid_until).getTime() < Date.now()) {
      throw new Error('LICENSE_EXPIRED: Lisensi tenant sudah kedaluwarsa, top-up ditolak (BIL-07).');
    }

    const lotRows = await tx`
      INSERT INTO sales_os.aic_topup_lots (
        tenant_id, lot_code, initial_aic, remaining_aic, expires_at, created_by
      ) VALUES (
        ${params.tenantId}, ${params.lotCode}, ${amountAic}, ${amountAic}, ${params.expiresAt}::timestamptz, ${params.actorEmail}
      )
      RETURNING id
    `;
    const lotId = String(lotRows[0].id);

    const newBalance = Number(wallet.balance_aic) + amountAic;
    const newTotal = Number(wallet.total_aic_granted) + amountAic;
    const reservedAfter = Number(wallet.reserved_aic || 0);

    await tx`
      UPDATE sales_os.tenant_aic_wallets
      SET balance_aic = ${newBalance},
          total_aic_granted = ${newTotal},
          is_throttled = false,
          updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
    `;

    const entryRows = await tx`
      INSERT INTO sales_os.aic_ledger_entries (
        tenant_id, billable_event_id, entry_type, feature_id, amount_aic, lot_id, balance_after, reserved_after, actor_email, reason
      ) VALUES (
        ${params.tenantId}, ${params.billableEventId}, 'TOPUP', 'TOPUP_LOT', ${amountAic}, ${lotId}::uuid, ${newBalance}, ${reservedAfter}, ${params.actorEmail}, ${params.lotCode}
      )
      RETURNING id
    `;

    await tx`
      INSERT INTO sales_os.business_audit_log (
        tenant_id, actor_email, actor_role, action, resource_type, resource_id, reason, before_json, after_json
      ) VALUES (
        ${params.tenantId}, ${params.actorEmail}, ${params.actorRole || 'SUPERADMIN_IT'}, 'AIC_TOPUP', 'aic_wallet', ${params.tenantId}, ${params.lotCode},
        ${JSON.stringify({ balanceAic: Number(wallet.balance_aic) })}::jsonb,
        ${JSON.stringify({ balanceAic: newBalance, lotId })}::jsonb
      )
    `;

    return {
      ok: true,
      idempotentReplay: false,
      entryId: String(entryRows[0].id),
      tenantId: params.tenantId,
      billableEventId: params.billableEventId,
      entryType: 'TOPUP' as const,
      amountAic,
      balanceAfter: newBalance,
      reservedAfter,
      lotIdsUsed: [lotId],
    };
  });
}

export async function reserveAicAtomic(params: {
  tenantId: string;
  billableEventId: string;
  featureId: string;
  amountAic: number;
  actorEmail: string;
  actorRole?: string;
  reason?: string;
}): Promise<LedgerMutationResult> {
  if (!params.billableEventId || !String(params.billableEventId).trim()) {
    throw new Error('INVALID_RESERVE_INPUT: billableEventId wajib diisi dan amountAic > 0.');
  }
  const amountAic = assertPositiveSafeInteger(params.amountAic, 'amountAic');

  return sql.begin(async (tx: any) => {
    const wallet = await ensureWalletRow(tx, params.tenantId);
    const existing = await tx`
      SELECT id, amount_aic, balance_after, reserved_after, metadata_json
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'RESERVE'
      LIMIT 1
    `;
    if (existing.length > 0) {
      const row = existing[0];
      return {
        ok: true,
        idempotentReplay: true,
        entryId: String(row.id),
        tenantId: params.tenantId,
        billableEventId: params.billableEventId,
        entryType: 'RESERVE' as const,
        amountAic: Number(row.amount_aic),
        balanceAfter: Number(row.balance_after),
        reservedAfter: Number(row.reserved_after),
        lotIdsUsed: Array.isArray(row.metadata_json?.lotIdsUsed) ? row.metadata_json.lotIdsUsed : [],
      };
    }

    let currentBalance = Number(wallet.balance_aic);
    const currentReserved = Number(wallet.reserved_aic || 0);

    // Hanguskan lot kedaluwarsa secara atomik sebelum cek saldo agar lot expired tidak pernah bisa dipakai
    const expiredLots = await tx`
      SELECT id, lot_code, remaining_aic
      FROM sales_os.aic_topup_lots
      WHERE tenant_id = ${params.tenantId}
        AND remaining_aic > 0
        AND expires_at <= NOW()
      ORDER BY expires_at ASC, created_at ASC
      FOR UPDATE
    `;
    if (expiredLots.length > 0) {
      let runningBalance = currentBalance;
      for (const lot of expiredLots) {
        const expiredAmount = Number(lot.remaining_aic || 0);
        if (expiredAmount <= 0) continue;
        await tx`
          UPDATE sales_os.aic_topup_lots
          SET remaining_aic = 0
          WHERE id = ${lot.id}::uuid
        `;
        const prevBal = runningBalance;
        runningBalance = Math.max(0, runningBalance - expiredAmount);
        try {
          await tx.savepoint(async (sp: any) => {
            await sp`
              INSERT INTO sales_os.aic_ledger_entries (
                tenant_id, billable_event_id, entry_type, feature_id, amount_aic, lot_id, balance_after, reserved_after, actor_email, reason, metadata_json
              ) VALUES (
                ${params.tenantId}, ${`expire_lot_${lot.id}`}, 'EXPIRE', 'LOT_EXPIRY', ${expiredAmount},
                ${lot.id}::uuid, ${runningBalance}, ${currentReserved}, 'system@expiry', ${`Lot ${lot.lot_code || lot.id} kedaluwarsa`},
                ${JSON.stringify({ lotId: String(lot.id), lotCode: String(lot.lot_code || '') })}::jsonb
              )
              ON CONFLICT (tenant_id, billable_event_id, entry_type) DO NOTHING
            `;
          });
        } catch (err: any) {
          if (err?.code !== '23514') throw err;
          await tx`
            INSERT INTO sales_os.business_audit_log (
              tenant_id, actor_email, actor_role, action, resource_type, resource_id, reason, before_json, after_json
            ) VALUES (
              ${params.tenantId}, 'system@expiry', 'SYSTEM', 'AIC_LOT_EXPIRED', 'aic_topup_lot', ${String(lot.id)},
              ${`Lot ${lot.lot_code || lot.id} kedaluwarsa (${expiredAmount} AIC)`},
              ${JSON.stringify({ remainingAic: expiredAmount, balanceAic: prevBal })}::jsonb,
              ${JSON.stringify({ remainingAic: 0, balanceAic: runningBalance })}::jsonb
            )
          `;
        }
      }
      currentBalance = runningBalance;
      await tx`
        UPDATE sales_os.tenant_aic_wallets
        SET balance_aic = ${currentBalance},
            is_throttled = ${currentBalance <= 0},
            updated_at = NOW()
        WHERE tenant_id = ${params.tenantId}
      `;
    }

    if (currentBalance < amountAic) {
      throw new Error(
        `INSUFFICIENT_AIC: Saldo (${currentBalance} AIC) tidak cukup untuk reserve ${amountAic} AIC.`
      );
    }

    // Potong lot top-up aktif sesuai urutan FEFO (expires_at terdekat lebih dulu)
    let remainingToDeduct = amountAic;
    const lotIdsUsed: string[] = [];
    const lotBreakdown: Array<{ lotId: string; deducted: number }> = [];

    if (remainingToDeduct > 0) {
      const lots = await tx`
        SELECT id, remaining_aic, expires_at
        FROM sales_os.aic_topup_lots
        WHERE tenant_id = ${params.tenantId}
          AND remaining_aic > 0
          AND expires_at > NOW()
        ORDER BY expires_at ASC, created_at ASC
        FOR UPDATE
      `;
      for (const lot of lots) {
        if (remainingToDeduct <= 0) break;
        const avail = Number(lot.remaining_aic);
        const take = Math.min(avail, remainingToDeduct);
        if (take > 0) {
          await tx`
            UPDATE sales_os.aic_topup_lots
            SET remaining_aic = remaining_aic - ${take}
            WHERE id = ${lot.id}::uuid
          `;
          lotIdsUsed.push(String(lot.id));
          lotBreakdown.push({ lotId: String(lot.id), deducted: take });
          remainingToDeduct -= take;
        }
      }
    }

    const balanceAfter = currentBalance - amountAic;
    const reservedAfter = currentReserved + amountAic;

    await tx`
      UPDATE sales_os.tenant_aic_wallets
      SET balance_aic = ${balanceAfter},
          reserved_aic = ${reservedAfter},
          is_throttled = ${balanceAfter <= 0},
          updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
    `;

    const entryRows = await tx`
      INSERT INTO sales_os.aic_ledger_entries (
        tenant_id, billable_event_id, entry_type, feature_id, amount_aic, lot_id, balance_after, reserved_after, actor_email, reason, metadata_json
      ) VALUES (
        ${params.tenantId}, ${params.billableEventId}, 'RESERVE', ${params.featureId}, ${amountAic},
        ${lotIdsUsed[0] ? lotIdsUsed[0] : null}::uuid,
        ${balanceAfter}, ${reservedAfter}, ${params.actorEmail}, ${params.reason || null},
        ${JSON.stringify({ lotIdsUsed, lotBreakdown })}::jsonb
      )
      RETURNING id
    `;

    return {
      ok: true,
      idempotentReplay: false,
      entryId: String(entryRows[0].id),
      tenantId: params.tenantId,
      billableEventId: params.billableEventId,
      entryType: 'RESERVE' as const,
      amountAic,
      balanceAfter,
      reservedAfter,
      lotIdsUsed,
    };
  });
}

export async function settleAicAtomic(params: {
  tenantId: string;
  billableEventId: string;
  actorEmail: string;
  actualAmountAic?: number;
}): Promise<LedgerMutationResult> {
  if (!params.billableEventId || !String(params.billableEventId).trim()) {
    throw new Error('INVALID_SETTLE_INPUT: billableEventId wajib diisi.');
  }
  const validatedActual =
    params.actualAmountAic !== undefined
      ? assertNonNegativeSafeInteger(params.actualAmountAic, 'actualAmountAic')
      : undefined;

  return sql.begin(async (tx: any) => {
    const wallet = await ensureWalletRow(tx, params.tenantId);
    const existing = await tx`
      SELECT id, amount_aic, balance_after, reserved_after
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'SETTLE'
      LIMIT 1
    `;
    if (existing.length > 0) {
      const row = existing[0];
      return {
        ok: true,
        idempotentReplay: true,
        entryId: String(row.id),
        tenantId: params.tenantId,
        billableEventId: params.billableEventId,
        entryType: 'SETTLE' as const,
        amountAic: Number(row.amount_aic),
        balanceAfter: Number(row.balance_after),
        reservedAfter: Number(row.reserved_after),
      };
    }

    const refunded = await tx`
      SELECT id
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'REFUND'
      LIMIT 1
    `;
    if (refunded.length > 0) {
      return {
        ok: false,
        idempotentReplay: true,
        entryId: String(refunded[0].id),
        tenantId: params.tenantId,
        billableEventId: params.billableEventId,
        entryType: 'SETTLE' as const,
        amountAic: 0,
        balanceAfter: Number(wallet.balance_aic),
        reservedAfter: Number(wallet.reserved_aic || 0),
        error: 'EVENT_ALREADY_REFUNDED',
      };
    }

    const reserveRows = await tx`
      SELECT feature_id, amount_aic
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'RESERVE'
      LIMIT 1
    `;
    if (reserveRows.length === 0) {
      throw new Error('RESERVE_NOT_FOUND: Event belum pernah di-reserve.');
    }

    const reservedAmount = assertPositiveSafeInteger(Number(reserveRows[0].amount_aic), 'reservedAmountAic');
    if (validatedActual !== undefined && validatedActual > reservedAmount) {
      throw new Error('INVALID_SETTLE_INPUT: actualAmountAic tidak boleh melebihi jumlah reserve.');
    }
    const amountAic = validatedActual !== undefined ? validatedActual : reservedAmount;
    const unusedRelease = reservedAmount - amountAic;
    const featureId = String(reserveRows[0].feature_id);
    const reservedAfter = Math.max(0, Number(wallet.reserved_aic || 0) - reservedAmount);
    const balanceAfter = Number(wallet.balance_aic) + unusedRelease;

    await tx`
      UPDATE sales_os.tenant_aic_wallets
      SET balance_aic = ${balanceAfter},
          reserved_aic = ${reservedAfter},
          is_throttled = ${balanceAfter <= 0},
          updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
    `;

    const entryRows = await tx`
      INSERT INTO sales_os.aic_ledger_entries (
        tenant_id, billable_event_id, entry_type, feature_id, amount_aic, balance_after, reserved_after, actor_email, reason
      ) VALUES (
        ${params.tenantId}, ${params.billableEventId}, 'SETTLE', ${featureId}, ${amountAic}, ${balanceAfter}, ${reservedAfter}, ${params.actorEmail}, 'Settled valid output'
      )
      RETURNING id
    `;

    return {
      ok: true,
      idempotentReplay: false,
      entryId: String(entryRows[0].id),
      tenantId: params.tenantId,
      billableEventId: params.billableEventId,
      entryType: 'SETTLE' as const,
      amountAic,
      balanceAfter,
      reservedAfter,
    };
  });
}

export async function refundAicAtomic(params: {
  tenantId: string;
  billableEventId: string;
  actorEmail: string;
  reason?: string;
}): Promise<LedgerMutationResult> {
  if (!params.billableEventId || !String(params.billableEventId).trim()) {
    throw new Error('INVALID_REFUND_INPUT: billableEventId wajib diisi.');
  }
  return sql.begin(async (tx: any) => {
    const wallet = await ensureWalletRow(tx, params.tenantId);
    const existing = await tx`
      SELECT id, amount_aic, balance_after, reserved_after
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'REFUND'
      LIMIT 1
    `;
    if (existing.length > 0) {
      const row = existing[0];
      return {
        ok: true,
        idempotentReplay: true,
        entryId: String(row.id),
        tenantId: params.tenantId,
        billableEventId: params.billableEventId,
        entryType: 'REFUND' as const,
        amountAic: Number(row.amount_aic),
        balanceAfter: Number(row.balance_after),
        reservedAfter: Number(row.reserved_after),
      };
    }

    const reserveRows = await tx`
      SELECT feature_id, amount_aic, metadata_json
      FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'RESERVE'
      LIMIT 1
    `;
    if (reserveRows.length === 0) {
      throw new Error('RESERVE_NOT_FOUND: Tidak dapat refund event yang belum di-reserve.');
    }

    const settled = await tx`
      SELECT id FROM sales_os.aic_ledger_entries
      WHERE tenant_id = ${params.tenantId}
        AND billable_event_id = ${params.billableEventId}
        AND entry_type = 'SETTLE'
      LIMIT 1
    `;
    if (settled.length > 0) {
      throw new Error('ALREADY_SETTLED: Event yang sudah settle output valid tidak dapat di-refund.');
    }

    const amountAic = assertPositiveSafeInteger(Number(reserveRows[0].amount_aic), 'refundAmountAic');
    const featureId = String(reserveRows[0].feature_id);
    const breakdown = Array.isArray(reserveRows[0].metadata_json?.lotBreakdown)
      ? (reserveRows[0].metadata_json.lotBreakdown as Array<{ lotId: string; deducted: number }>)
      : [];

    for (const item of breakdown) {
      if (item.lotId && item.deducted > 0) {
        await tx`
          UPDATE sales_os.aic_topup_lots
          SET remaining_aic = remaining_aic + ${item.deducted}
          WHERE id = ${item.lotId}::uuid AND tenant_id = ${params.tenantId}
        `;
      }
    }

    const balanceAfter = Number(wallet.balance_aic) + amountAic;
    const reservedAfter = Math.max(0, Number(wallet.reserved_aic || 0) - amountAic);

    await tx`
      UPDATE sales_os.tenant_aic_wallets
      SET balance_aic = ${balanceAfter},
          reserved_aic = ${reservedAfter},
          is_throttled = ${balanceAfter <= 0},
          updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
    `;

    const entryRows = await tx`
      INSERT INTO sales_os.aic_ledger_entries (
        tenant_id, billable_event_id, entry_type, feature_id, amount_aic, balance_after, reserved_after, actor_email, reason
      ) VALUES (
        ${params.tenantId}, ${params.billableEventId}, 'REFUND', ${featureId}, ${amountAic}, ${balanceAfter}, ${reservedAfter}, ${params.actorEmail}, ${params.reason || 'Job failed without valid output'}
      )
      RETURNING id
    `;

    return {
      ok: true,
      idempotentReplay: false,
      entryId: String(entryRows[0].id),
      tenantId: params.tenantId,
      billableEventId: params.billableEventId,
      entryType: 'REFUND' as const,
      amountAic,
      balanceAfter,
      reservedAfter,
    };
  });
}

export async function getAicLedgerForTenant(tenantId: string, limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const entries = await sql`
    SELECT id, billable_event_id, entry_type, feature_id, amount_aic, lot_id, balance_after, reserved_after, actor_email, reason, created_at
    FROM sales_os.aic_ledger_entries
    WHERE tenant_id = ${tenantId}
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `;
  const lots = await sql`
    SELECT id, lot_code, initial_aic, remaining_aic, expires_at, created_at
    FROM sales_os.aic_topup_lots
    WHERE tenant_id = ${tenantId} AND remaining_aic > 0 AND expires_at > NOW()
    ORDER BY expires_at ASC, created_at ASC
  `;
  return { entries, activeLots: lots };
}
