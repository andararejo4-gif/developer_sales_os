import { sql } from './db';
import { hashPassword } from './auth';
import type { RoleKey } from '../src/data';

export function isLandownerRole(role: RoleKey): boolean {
  return role === 'LANDOWNER';
}

const LANDOWNER_ALLOWED_GET_PREFIXES = [
  '/api/v2/kso/',
  '/api/profile',
  '/api/tenant/projects',
];

/**
 * RBAC ketat untuk ROLE LANDOWNER (F91-F93):
 * Hanya mengizinkan GET pada portal KSO & profil, serta POST /api/auth/logout.
 * Seluruh endpoint mutasi (POST/PUT/PATCH/DELETE) ditolak dengan HTTP 403 Forbidden.
 */
export function isLandownerRequestAllowed(role: RoleKey, pathname: string, method = 'GET'): boolean {
  if (!isLandownerRole(role)) return true;
  if (method === 'POST' && pathname === '/api/auth/logout') return true;
  if (method !== 'GET') return false;
  return LANDOWNER_ALLOWED_GET_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function maskBuyerName(raw: string | null | undefined): string {
  const clean = String(raw || '').trim();
  if (!clean) return '-';
  return clean
    .split(/\s+/)
    .map((part) => {
      if (part.length <= 1) return `${part}***`;
      return `${part[0]}***`;
    })
    .join(' ');
}

export interface KsoAgreementInput {
  tenantId: string;
  projectId: string;
  landownerEmail: string;
  landownerName: string;
  schemeType: 'REV_SHARE_GROSS' | 'REV_SHARE_NET' | 'UNIT_SPLIT' | 'PER_UNIT_RELEASE';
  sharePercentage: number;
  agreedLandPricePerSqm?: number;
  deductionRules?: {
    ppn_pct?: number;
    pph_final_pct?: number;
    agent_commission_pct?: number;
    marketing_fee_pct?: number;
  };
  effectiveDate?: string;
  status?: 'ACTIVE' | 'DRAFT' | 'CLOSED';
  notes?: string;
  password?: string;
  actorEmail: string;
}

export async function listKsoAgreements(params: {
  tenantId: string;
  role: RoleKey;
  email: string;
  projectId?: string;
}) {
  const isLandowner = isLandownerRole(params.role);
  if (isLandowner && params.email.toLowerCase() === 'landowner@andararejomakmur.co.id') {
    await sql`
      INSERT INTO sales_os.kso_agreements (
        tenant_id, project_id, landowner_email, landowner_name,
        scheme_type, share_percentage, status, notes, created_by
      ) VALUES (
        ${params.tenantId}, 'the-park-sukoharjo', 'landowner@andararejomakmur.co.id',
        'Pemilik Lahan KSO', 'REV_SHARE_NET', 35.00, 'ACTIVE',
        'Perjanjian KSO bawaan untuk portal transparansi pemilik lahan', 'system-seed'
      )
      ON CONFLICT (tenant_id, project_id, landowner_email) DO NOTHING
    `.catch(() => {});
  }
  const rows = isLandowner
    ? await sql`
        SELECT a.*, p.project_name, p.location_label, p.project_type, p.total_units, p.developer_name
        FROM sales_os.kso_agreements a
        JOIN sales_os.projects_registry p
          ON p.tenant_id = a.tenant_id AND p.project_id = a.project_id
        WHERE a.tenant_id = ${params.tenantId}
          AND LOWER(a.landowner_email) = LOWER(${params.email})
          AND a.status = 'ACTIVE'
        ORDER BY a.created_at DESC
      `
    : await sql`
        SELECT a.*, p.project_name, p.location_label, p.project_type, p.total_units, p.developer_name
        FROM sales_os.kso_agreements a
        JOIN sales_os.projects_registry p
          ON p.tenant_id = a.tenant_id AND p.project_id = a.project_id
        WHERE a.tenant_id = ${params.tenantId}
          ${params.projectId ? sql`AND a.project_id = ${params.projectId}` : sql``}
        ORDER BY a.created_at DESC
      `;
  return rows;
}

async function resolveAgreementForProject(params: {
  tenantId: string;
  projectId: string;
  role: RoleKey;
  email: string;
}) {
  const isLandowner = isLandownerRole(params.role);
  if (isLandowner && params.email.toLowerCase() === 'landowner@andararejomakmur.co.id') {
    await sql`
      INSERT INTO sales_os.kso_agreements (
        tenant_id, project_id, landowner_email, landowner_name,
        scheme_type, share_percentage, status, notes, created_by
      ) VALUES (
        ${params.tenantId}, 'the-park-sukoharjo', 'landowner@andararejomakmur.co.id',
        'Pemilik Lahan KSO', 'REV_SHARE_NET', 35.00, 'ACTIVE',
        'Perjanjian KSO bawaan untuk portal transparansi pemilik lahan', 'system-seed'
      )
      ON CONFLICT (tenant_id, project_id, landowner_email) DO NOTHING
    `.catch(() => {});
  }
  const rows = isLandowner
    ? await sql`
        SELECT * FROM sales_os.kso_agreements
        WHERE tenant_id = ${params.tenantId}
          AND project_id = ${params.projectId}
          AND LOWER(landowner_email) = LOWER(${params.email})
          AND status = 'ACTIVE'
        LIMIT 1
      `
    : await sql`
        SELECT * FROM sales_os.kso_agreements
        WHERE tenant_id = ${params.tenantId}
          AND project_id = ${params.projectId}
        ORDER BY CASE WHEN status = 'ACTIVE' THEN 0 ELSE 1 END, created_at DESC
        LIMIT 1
      `;
  return rows[0] || null;
}

export async function getKsoProjectSummary(params: {
  tenantId: string;
  projectId: string;
  role: RoleKey;
  email: string;
}) {
  const agreement = await resolveAgreementForProject(params);
  if (isLandownerRole(params.role) && !agreement) {
    return null;
  }

  const [projRows, unitRows, settlementRows] = await Promise.all([
    sql`
      SELECT project_id, project_name, developer_name, location_label, project_type, total_units
      FROM sales_os.projects_registry
      WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
      LIMIT 1
    `,
    sql`
      SELECT unit_code, status, price_cash
      FROM sales_os.project_units
      WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
    `,
    agreement
      ? sql`
          SELECT gross_inflow, deductions_total, landowner_net_entitlement, disbursement_status
          FROM sales_os.kso_settlements
          WHERE tenant_id = ${params.tenantId} AND agreement_id = ${agreement.id}
        `
      : Promise.resolve([]),
  ]);

  const totalUnits = Math.max(Number(projRows[0]?.total_units || 0), unitRows.length);
  const statusOf = (u: any) => String(u.status || '').toLowerCase();
  const soldUnits = unitRows.filter((u: any) => ['terjual', 'sold', 'contract'].includes(statusOf(u)));
  const bookingUnits = unitRows.filter((u: any) => ['booking', 'booked'].includes(statusOf(u)));
  const holdUnits = unitRows.filter((u: any) => statusOf(u) === 'hold');
  const availableUnitsCount = Math.max(0, totalUnits - soldUnits.length - bookingUnits.length - holdUnits.length);

  const soldOrBooked = [...soldUnits, ...bookingUnits];
  const gmvTotal = soldOrBooked.reduce((acc: number, u: any) => acc + Number(u.price_cash || 0), 0);

  const totalEntitlement = settlementRows.reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
  const totalPaid = settlementRows
    .filter((s: any) => s.disbursement_status === 'PAID')
    .reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
  const totalEscrow = Math.max(0, totalEntitlement - totalPaid);

  const absorptionPct = totalUnits > 0 ? Math.round((soldOrBooked.length / totalUnits) * 1000) / 10 : 0;

  return {
    project: projRows[0] || { project_id: params.projectId, project_name: params.projectId },
    agreement,
    kpis: {
      totalUnits,
      soldOrBookedUnits: soldOrBooked.length,
      availableUnits: availableUnitsCount,
      holdUnits: holdUnits.length,
      bookingUnits: bookingUnits.length,
      soldUnits: soldUnits.length,
      absorptionPct,
      gmvTotal,
      totalEntitlement,
      totalPaid,
      totalEscrow,
    },
  };
}

export async function getKsoProjectSiteplan(params: {
  tenantId: string;
  projectId: string;
  role: RoleKey;
  email: string;
}) {
  const agreement = await resolveAgreementForProject(params);
  if (isLandownerRole(params.role) && !agreement) {
    return null;
  }

  const [units, allocations, kprApps] = await Promise.all([
    sql`
      SELECT id, unit_code, cluster, unit_type, lt_sqm, lb_sqm, price_cash, price_kpr, status, updated_at
      FROM sales_os.project_units
      WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
      ORDER BY cluster ASC, unit_code ASC
    `,
    agreement
      ? sql`
          SELECT unit_code, allocation_owner, land_area_sqm, agreed_land_price, calculated_share_amount, notes
          FROM sales_os.kso_unit_allocations
          WHERE tenant_id = ${params.tenantId} AND agreement_id = ${agreement.id}
        `
      : Promise.resolve([]),
    sql`
      SELECT unit_code, target_bank, status, updated_at
      FROM sales_os.bank_applications
      WHERE tenant_id = ${params.tenantId}
    `,
  ]);

  const allocByUnit = new Map<string, any>(allocations.map((a: any) => [String(a.unit_code), a]));
  const kprByUnit = new Map<string, any>(kprApps.map((k: any) => [String(k.unit_code || '').trim(), k]));

  const items = units.map((u: any) => {
    const alloc = allocByUnit.get(String(u.unit_code));
    const kpr = kprByUnit.get(String(u.unit_code));

    const sharePct = Number(agreement?.share_percentage || 0);
    const priceCash = Number(u.price_cash || 0);
    const estShare =
      alloc?.calculated_share_amount && Number(alloc.calculated_share_amount) > 0
        ? Number(alloc.calculated_share_amount)
        : agreement?.scheme_type === 'PER_UNIT_RELEASE'
        ? Number(u.lt_sqm || 0) * Number(agreement?.agreed_land_price_per_sqm || 0)
        : Math.round((priceCash * sharePct) / 100);

    return {
      id: String(u.id),
      unitCode: String(u.unit_code),
      cluster: String(u.cluster || 'Utama'),
      unitType: String(u.unit_type || '-'),
      ltSqm: Number(u.lt_sqm || 0),
      lbSqm: Number(u.lb_sqm || 0),
      priceCash,
      status: String(u.status || 'tersedia'),
      allocationOwner: String(alloc?.allocation_owner || 'DEVELOPER'),
      estimatedLandownerShare: estShare,
      paymentScheme: kpr ? 'KPR' : '-',
      kprStatus: kpr?.status ? String(kpr.status) : String(u.status || 'tersedia').toUpperCase(),
      kprBank: kpr?.target_bank ? String(kpr.target_bank) : '-',
      updatedAt: u.updated_at,
    };
  });

  return { agreement, units: items };
}

export async function getKsoProjectSettlements(params: {
  tenantId: string;
  projectId: string;
  role: RoleKey;
  email: string;
}) {
  const agreement = await resolveAgreementForProject(params);
  if (isLandownerRole(params.role) && !agreement) {
    return null;
  }
  if (!agreement) {
    return { agreement: null, settlements: [] };
  }
  const settlements = await sql`
    SELECT *
    FROM sales_os.kso_settlements
    WHERE tenant_id = ${params.tenantId} AND agreement_id = ${agreement.id}
    ORDER BY created_at DESC
  `;
  return { agreement, settlements };
}

export async function getKsoProjectLegalMilestones(params: {
  tenantId: string;
  projectId: string;
  role: RoleKey;
  email: string;
}) {
  const agreement = await resolveAgreementForProject(params);
  if (isLandownerRole(params.role) && !agreement) {
    return null;
  }
  const milestones = await sql`
    SELECT *
    FROM sales_os.kso_legal_milestones
    WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
    ORDER BY created_at ASC
  `;
  return { agreement, milestones };
}

export async function upsertKsoAgreement(input: KsoAgreementInput) {
  const userRows = await sql`
    SELECT id, role FROM sales_os.app_users
    WHERE LOWER(email) = LOWER(${input.landownerEmail})
    LIMIT 1
  `;
  let landownerUserId = userRows[0]?.id ? String(userRows[0].id) : null;
  let accountCreated = false;
  if (!landownerUserId) {
    const password = String(input.password || '');
    if (password.length < 8) {
      throw new Error('Akun Pemilik Lahan belum ada. Isi password minimal 8 karakter agar akun dibuat otomatis.');
    }
    const inserted = await sql`
      INSERT INTO sales_os.app_users (
        email, name, role, tenant_id, project_id, phone, password_hash, is_active, totp_enabled
      ) VALUES (
        ${input.landownerEmail.toLowerCase()}, ${input.landownerName}, 'LANDOWNER',
        ${input.tenantId}, ${input.projectId}, '', ${hashPassword(password)}, TRUE, FALSE
      )
      RETURNING id
    `;
    landownerUserId = String(inserted[0].id);
    accountCreated = true;
  } else if (String(userRows[0].role) !== 'LANDOWNER') {
    throw new Error('Email sudah terdaftar dengan role lain. Gunakan email lain untuk akun Pemilik Lahan.');
  }
  const rules = input.deductionRules || {
    ppn_pct: 0,
    pph_final_pct: 2.5,
    agent_commission_pct: 2.5,
    marketing_fee_pct: 2.0,
  };
  const rows = await sql`
    INSERT INTO sales_os.kso_agreements (
      tenant_id, project_id, landowner_user_id, landowner_email, landowner_name,
      scheme_type, share_percentage, agreed_land_price_per_sqm, deduction_rules,
      effective_date, status, notes, created_by
    ) VALUES (
      ${input.tenantId}, ${input.projectId}, ${landownerUserId}, ${input.landownerEmail.toLowerCase()},
      ${input.landownerName}, ${input.schemeType}, ${input.sharePercentage},
      ${Math.max(0, Math.round(input.agreedLandPricePerSqm || 0))},
      ${JSON.stringify(rules)}::jsonb,
      ${input.effectiveDate || new Date().toISOString().slice(0, 10)},
      ${input.status || 'ACTIVE'}, ${input.notes || ''}, ${input.actorEmail}
    )
    ON CONFLICT (tenant_id, project_id, landowner_email) DO UPDATE SET
      landowner_user_id = COALESCE(EXCLUDED.landowner_user_id, sales_os.kso_agreements.landowner_user_id),
      landowner_name = EXCLUDED.landowner_name,
      scheme_type = EXCLUDED.scheme_type,
      share_percentage = EXCLUDED.share_percentage,
      agreed_land_price_per_sqm = EXCLUDED.agreed_land_price_per_sqm,
      deduction_rules = EXCLUDED.deduction_rules,
      effective_date = EXCLUDED.effective_date,
      status = EXCLUDED.status,
      notes = EXCLUDED.notes,
      updated_at = NOW()
    RETURNING *
  `;
  return { agreement: rows[0], accountCreated };
}

export async function recordKsoSettlement(params: {
  tenantId: string;
  agreementId: string;
  projectId: string;
  unitCode: string;
  paymentMilestone: 'BOOKING' | 'DP' | 'KPR_DISBURSEMENT' | 'CASH_TERMIN';
  grossInflow: number;
  deductionsTotal?: number;
  disbursementStatus?: 'ESCROW' | 'PAID';
  transferReceiptUrl?: string;
  notes?: string;
  actorEmail: string;
}) {
  const agRows = await sql`
    SELECT * FROM sales_os.kso_agreements
    WHERE id = ${params.agreementId}::uuid AND tenant_id = ${params.tenantId}
    LIMIT 1
  `;
  const ag = agRows[0];
  if (!ag) throw new Error('Kontrak KSO tidak ditemukan.');

  const gross = Math.max(0, Math.round(params.grossInflow || 0));
  let deductions = Math.max(0, Math.round(params.deductionsTotal ?? 0));
  if (params.deductionsTotal === undefined && ag.scheme_type === 'REV_SHARE_NET') {
    const r = (ag.deduction_rules || {}) as Record<string, number>;
    const pctSum =
      Number(r.ppn_pct || 0) +
      Number(r.pph_final_pct || 0) +
      Number(r.agent_commission_pct || 0) +
      Number(r.marketing_fee_pct || 0);
    deductions = Math.round((gross * pctSum) / 100);
  }
  const netBase = Math.max(0, gross - deductions);
  const entitlement =
    ag.scheme_type === 'UNIT_SPLIT'
      ? Math.max(0, netBase)
      : Math.round((netBase * Number(ag.share_percentage || 0)) / 100);

  const status = params.disbursementStatus === 'PAID' ? 'PAID' : 'ESCROW';
  const rows = await sql`
    INSERT INTO sales_os.kso_settlements (
      tenant_id, agreement_id, project_id, unit_code, payment_milestone,
      gross_inflow, deductions_total, landowner_net_entitlement,
      disbursement_status, transfer_receipt_url, notes, paid_at, recorded_by
    ) VALUES (
      ${params.tenantId}, ${params.agreementId}::uuid, ${params.projectId}, ${params.unitCode || '-'},
      ${params.paymentMilestone}, ${gross}, ${deductions}, ${entitlement},
      ${status}, ${params.transferReceiptUrl || ''}, ${params.notes || ''},
      ${status === 'PAID' ? new Date().toISOString() : null}, ${params.actorEmail}
    )
    RETURNING *
  `;
  return rows[0];
}

export async function upsertKsoLegalMilestone(params: {
  tenantId: string;
  projectId: string;
  milestoneCode: 'KKPR' | 'PBG' | 'SPLIT_SHGB' | 'AJB' | 'KSO_AKTA' | 'BAST_LAHAN' | 'PETA_BIDANG';
  title: string;
  targetDate?: string;
  completedDate?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'VERIFIED';
  documentUrl?: string;
  documentName?: string;
  actorEmail: string;
}) {
  const rows = await sql`
    INSERT INTO sales_os.kso_legal_milestones (
      tenant_id, project_id, milestone_code, title, target_date, completed_date, status, document_url, document_name, updated_by
    ) VALUES (
      ${params.tenantId}, ${params.projectId}, ${params.milestoneCode}, ${params.title},
      ${params.targetDate || null}, ${params.completedDate || null}, ${params.status},
      ${params.documentUrl || ''}, ${params.documentName || ''}, ${params.actorEmail}
    )
    ON CONFLICT (tenant_id, project_id, milestone_code) DO UPDATE SET
      title = EXCLUDED.title,
      target_date = EXCLUDED.target_date,
      completed_date = EXCLUDED.completed_date,
      status = EXCLUDED.status,
      document_url = EXCLUDED.document_url,
      document_name = EXCLUDED.document_name,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING *
  `;
  return rows[0];
}
