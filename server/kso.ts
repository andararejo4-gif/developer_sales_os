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
    land_installment_pct?: number;
    land_installment_months?: number;
    cash_keras_trigger?: string;
    kpr_trigger?: string;
    cash_tempo_release_pct?: number;
    landowner_allotment_note?: string;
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

export interface KsoShareCalculation {
  amount: number;
  netBase: number;
  deductionTotalPct: number;
  sharePct: number;
  formulaLabel: string;
}

export interface KsoPayoutRules {
  cashKerasTrigger: string;
  kprTrigger: string;
  cashTempoReleasePct: number;
  landInstallmentPct: number;
  landInstallmentMonths: number;
  landownerAllotmentNote: string;
}

export function parsePayoutRules(agreement: any): KsoPayoutRules {
  let rules: Record<string, any> = {};
  if (typeof agreement?.deduction_rules === 'string') {
    try {
      rules = JSON.parse(agreement.deduction_rules);
    } catch {
      rules = {};
    }
  } else if (agreement?.deduction_rules && typeof agreement.deduction_rules === 'object') {
    rules = agreement.deduction_rules;
  }
  const rawPct = Number(rules.cash_tempo_release_pct);
  const cashTempoReleasePct =
    Number.isFinite(rawPct) && rawPct > 0 && rawPct <= 100 ? Math.round(rawPct) : 80;
  const rawLandPct = Number(rules.land_installment_pct);
  const landInstallmentPct =
    Number.isFinite(rawLandPct) && rawLandPct >= 0 && rawLandPct <= 100
      ? Math.round(rawLandPct * 100) / 100
      : 0;
  const rawLandMonths = Number(rules.land_installment_months);
  const landInstallmentMonths =
    Number.isFinite(rawLandMonths) && rawLandMonths >= 0 && rawLandMonths <= 120
      ? Math.round(rawLandMonths)
      : 0;
  return {
    cashKerasTrigger: String(rules.cash_keras_trigger || 'Langsung dibayarkan saat pelunasan'),
    kprTrigger: String(rules.kpr_trigger || 'Cair setelah akad KPR'),
    cashTempoReleasePct,
    landInstallmentPct,
    landInstallmentMonths,
    landownerAllotmentNote: String(
      rules.landowner_allotment_note ||
        'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.'
    ),
  };
}

export function parseDeductionTotalPct(agreement: any): number {
  if (!agreement || String(agreement.scheme_type || '') !== 'REV_SHARE_NET') return 0;
  let rules: Record<string, any> = {};
  if (typeof agreement.deduction_rules === 'string') {
    try {
      rules = JSON.parse(agreement.deduction_rules);
    } catch {
      rules = {};
    }
  } else if (agreement.deduction_rules && typeof agreement.deduction_rules === 'object') {
    rules = agreement.deduction_rules;
  }
  const sum =
    Number(rules.ppn_pct || 0) +
    Number(rules.pph_final_pct || 0) +
    Number(rules.agent_commission_pct || 0) +
    Number(rules.marketing_fee_pct || 0);
  if (!Number.isFinite(sum) || sum <= 0) return 0;
  return Math.min(100, Math.round(sum * 100) / 100);
}

export function calculateKsoUnitShare(params: {
  priceCash: number;
  ltSqm?: number;
  agreement: any;
  allocation?: { allocation_owner?: string; calculated_share_amount?: number | string | null } | null;
}): KsoShareCalculation {
  const priceCash = Math.max(0, Math.round(Number(params.priceCash || 0)));
  const ltSqm = Math.max(0, Number(params.ltSqm || 0));
  const agreement = params.agreement;
  const alloc = params.allocation;
  const sharePct = Math.max(0, Number(agreement?.share_percentage || 0));
  const schemeType = String(agreement?.scheme_type || 'REV_SHARE_NET');
  const deductionTotalPct = parseDeductionTotalPct(agreement);

  if (alloc?.calculated_share_amount && Number(alloc.calculated_share_amount) > 0) {
    return {
      amount: Math.round(Number(alloc.calculated_share_amount)),
      netBase: priceCash,
      deductionTotalPct,
      sharePct,
      formulaLabel: 'Nominal tetap sesuai alokasi kontrak KSO',
    };
  }

  if (String(alloc?.allocation_owner || '').toUpperCase() === 'LANDOWNER' && schemeType === 'UNIT_SPLIT') {
    return {
      amount: priceCash,
      netBase: priceCash,
      deductionTotalPct: 0,
      sharePct: 100,
      formulaLabel: '100% jatah kavling pemilik lahan',
    };
  }

  if (schemeType === 'PER_UNIT_RELEASE') {
    const landPrice = Math.max(0, Math.round(Number(agreement?.agreed_land_price_per_sqm || 0)));
    return {
      amount: Math.round(ltSqm * landPrice),
      netBase: Math.round(ltSqm * landPrice),
      deductionTotalPct: 0,
      sharePct: 0,
      formulaLabel: `Luas tanah (${ltSqm} m²) × harga lahan per m²`,
    };
  }

  if (schemeType === 'REV_SHARE_NET') {
    const netBase = Math.max(0, Math.round((priceCash * (100 - deductionTotalPct)) / 100));
    const amount = Math.round((netBase * sharePct) / 100);
    const formulaLabel =
      deductionTotalPct > 0
        ? `${sharePct}% × harga bersih (setelah potongan kontrak ${deductionTotalPct}%)`
        : `${sharePct}% bersih (di luar PPN, PPh, komisi, dan biaya lain)`;
    return { amount, netBase, deductionTotalPct, sharePct, formulaLabel };
  }

  const amount = Math.round((priceCash * sharePct) / 100);
  return {
    amount,
    netBase: priceCash,
    deductionTotalPct: 0,
    sharePct,
    formulaLabel: `${sharePct}% × harga jual`,
  };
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

  const [projRows, unitRows, allocRows, settlementRows] = await Promise.all([
    sql`
      SELECT project_id, project_name, developer_name, location_label, project_type, total_units
      FROM sales_os.projects_registry
      WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
      LIMIT 1
    `,
    sql`
      SELECT unit_code, cluster, lt_sqm, status, price_cash, updated_at
      FROM sales_os.project_units
      WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
      ORDER BY cluster ASC, unit_code ASC
    `,
    agreement
      ? sql`
          SELECT unit_code, allocation_owner, calculated_share_amount
          FROM sales_os.kso_unit_allocations
          WHERE tenant_id = ${params.tenantId} AND agreement_id = ${agreement.id}
        `
      : Promise.resolve([]),
    agreement
      ? sql`
          SELECT unit_code, gross_inflow, deductions_total, landowner_net_entitlement, disbursement_status, paid_at, created_at
          FROM sales_os.kso_settlements
          WHERE tenant_id = ${params.tenantId} AND agreement_id = ${agreement.id}
          ORDER BY created_at DESC
        `
      : Promise.resolve([]),
  ]);

  const allocByUnit = new Map<string, any>(allocRows.map((a: any) => [String(a.unit_code), a]));
  const totalUnits = Math.max(Number(projRows[0]?.total_units || 0), unitRows.length);
  const statusOf = (u: any) => String(u.status || '').toLowerCase();
  const soldUnits = unitRows.filter((u: any) => ['terjual', 'sold', 'contract'].includes(statusOf(u)));
  const bookingUnits = unitRows.filter((u: any) => ['booking', 'booked', 'hold'].includes(statusOf(u)));
  const holdUnits = unitRows.filter((u: any) => statusOf(u) === 'hold');
  const availableUnitsCount = Math.max(0, totalUnits - soldUnits.length - bookingUnits.length);

  const soldOrBooked = [...soldUnits, ...bookingUnits];
  const gmvTotal = soldOrBooked.reduce((acc: number, u: any) => acc + Number(u.price_cash || 0), 0);
  const soldGmvTotal = soldUnits.reduce((acc: number, u: any) => acc + Number(u.price_cash || 0), 0);
  const bookedGmvTotal = bookingUnits.reduce((acc: number, u: any) => acc + Number(u.price_cash || 0), 0);

  const settlementsByUnit = new Map<string, any[]>();
  for (const s of settlementRows as any[]) {
    const code = String(s.unit_code || '');
    const list = settlementsByUnit.get(code) || [];
    list.push(s);
    settlementsByUnit.set(code, list);
  }

  let confirmedEntitlement = 0;
  const disbursementRows = soldUnits.map((u: any) => {
    const code = String(u.unit_code);
    const alloc = allocByUnit.get(code);
    const calc = calculateKsoUnitShare({
      priceCash: Number(u.price_cash || 0),
      ltSqm: Number(u.lt_sqm || 0),
      agreement,
      allocation: alloc,
    });
    const unitSettlements = settlementsByUnit.get(code) || [];
    const recordedSum = unitSettlements.reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
    const paidSum = unitSettlements
      .filter((s: any) => s.disbursement_status === 'PAID')
      .reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
    const escrowSum = unitSettlements
      .filter((s: any) => s.disbursement_status !== 'PAID')
      .reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
    const landownerShare = recordedSum > 0 ? recordedSum : calc.amount;
    confirmedEntitlement += landownerShare;

    const paidDates = unitSettlements
      .filter((s: any) => s.disbursement_status === 'PAID' && s.paid_at)
      .map((s: any) => String(s.paid_at));
    let disbursementStatus: 'CAIR' | 'DITAHAN' | 'MENUNGGU' = 'MENUNGGU';
    if (paidSum > 0 && paidSum >= landownerShare) {
      disbursementStatus = 'CAIR';
    } else if (escrowSum > 0 || paidSum > 0) {
      disbursementStatus = 'DITAHAN';
    }

    return {
      unitCode: code,
      cluster: String(u.cluster || 'Utama'),
      soldDate: u.updated_at ? String(u.updated_at) : null,
      salePrice: Math.max(0, Math.round(Number(u.price_cash || 0))),
      landownerShare,
      status: disbursementStatus,
      paidAt: paidDates[0] || null,
    };
  });

  const estimatedEntitlement = bookingUnits.reduce((acc: number, u: any) => {
    const alloc = allocByUnit.get(String(u.unit_code));
    const calc = calculateKsoUnitShare({
      priceCash: Number(u.price_cash || 0),
      ltSqm: Number(u.lt_sqm || 0),
      agreement,
      allocation: alloc,
    });
    return acc + calc.amount;
  }, 0);

  const totalRecordedEntitlement = settlementRows.reduce(
    (acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0),
    0
  );
  const totalPaid = settlementRows
    .filter((s: any) => s.disbursement_status === 'PAID')
    .reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
  const totalEscrow = settlementRows
    .filter((s: any) => s.disbursement_status !== 'PAID')
    .reduce((acc: number, s: any) => acc + Number(s.landowner_net_entitlement || 0), 0);
  const totalEntitlement = Math.max(confirmedEntitlement, totalRecordedEntitlement);
  const totalPending = Math.max(0, totalEntitlement - totalPaid - totalEscrow);

  const absorptionPct = totalUnits > 0 ? Math.round((soldUnits.length / totalUnits) * 1000) / 10 : 0;
  const sampleCalc = calculateKsoUnitShare({ priceCash: 100_000_000, ltSqm: 100, agreement });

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
      soldGmvTotal,
      bookedGmvTotal,
      totalEntitlement,
      confirmedEntitlement,
      estimatedEntitlement,
      totalPaid,
      totalEscrow,
      totalPending,
      deductionTotalPct: sampleCalc.deductionTotalPct,
      formulaLabel: sampleCalc.formulaLabel,
      payoutRules: parsePayoutRules(agreement),
    },
    disbursementRows,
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

  const [units, allocations, kprApps, pipelineLeads] = await Promise.all([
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
      SELECT unit_code, applicant_name, target_bank, status, updated_at
      FROM sales_os.bank_applications
      WHERE tenant_id = ${params.tenantId}
    `,
    sql`
      SELECT id, full_name, unit_interest, stage, payment_scheme, owner_se_name
      FROM sales_os.pipeline_leads
      WHERE tenant_id = ${params.tenantId}
      ORDER BY updated_at DESC NULLS LAST, created_at DESC
    `.catch(() => []),
  ]);

  const allocByUnit = new Map<string, any>(allocations.map((a: any) => [String(a.unit_code), a]));
  const kprByUnit = new Map<string, any>(kprApps.map((k: any) => [String(k.unit_code || '').trim(), k]));
  const stageLabelMap: Record<string, string> = {
    NEW: 'Lead Baru',
    CONTACTED: 'Follow-up',
    APPOINTMENT: 'Jadwal Survei',
    VISITED: 'Sudah Survei',
    HOT_NEGOTIATION: 'Negosiasi',
    BOOKING: 'Booking Fee',
    DP_KPR_PROCESS: 'Proses DP & KPR',
    PPJB_AKAD: 'PPJB / Akad',
    CLOSED_WON: 'Akad / Terjual',
    CLOSED_LOST: 'Batal',
  };
  const stagePriority = [
    'CLOSED_WON',
    'PPJB_AKAD',
    'DP_KPR_PROCESS',
    'BOOKING',
    'HOT_NEGOTIATION',
    'VISITED',
    'APPOINTMENT',
    'CONTACTED',
    'NEW',
  ];
  const findLeadsForUnit = (unitCode: string) => {
    const code = unitCode.trim().toLowerCase();
    if (!code) return [] as any[];
    const matches = (pipelineLeads as any[]).filter((l) => {
      if (String(l.stage || '').toUpperCase() === 'CLOSED_LOST') return false;
      const ui = String(l.unit_interest || '').trim().toLowerCase();
      return ui === code || ui.startsWith(`${code} `) || ui.startsWith(`${code}(`) || ui.includes(code);
    });
    return matches.sort((a, b) => {
      const ia = stagePriority.indexOf(String(a.stage || '').toUpperCase());
      const ib = stagePriority.indexOf(String(b.stage || '').toUpperCase());
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  };

  const items = units.map((u: any) => {
    const alloc = allocByUnit.get(String(u.unit_code));
    const kpr = kprByUnit.get(String(u.unit_code));
    const matchedLeads = findLeadsForUnit(String(u.unit_code));
    const matchedLead = matchedLeads[0] || null;
    const priceCash = Number(u.price_cash || 0);
    const rawStatus = String(u.status || 'tersedia').toLowerCase();
    const isAvailable = rawStatus === 'tersedia' || rawStatus === 'available';

    const share = calculateKsoUnitShare({
      priceCash,
      ltSqm: Number(u.lt_sqm || 0),
      agreement,
      allocation: alloc,
    });

    const rawStage = String(kpr?.status || matchedLead?.stage || '').trim().toUpperCase();
    const buyerStageLabel = stageLabelMap[rawStage] || rawStage;

    const rawBuyerName = String(kpr?.applicant_name || matchedLead?.full_name || '').trim();
    const isLandowner = isLandownerRole(params.role);

    return {
      id: String(u.id),
      unitCode: String(u.unit_code),
      cluster: String(u.cluster || 'Utama'),
      unitType: String(u.unit_type || ''),
      ltSqm: Number(u.lt_sqm || 0),
      lbSqm: Number(u.lb_sqm || 0),
      priceCash,
      status: String(u.status || 'tersedia'),
      allocationOwner: String(alloc?.allocation_owner || 'DEVELOPER'),
      estimatedLandownerShare: share.amount,
      shareFormulaLabel: share.formulaLabel,
      deductionTotalPct: share.deductionTotalPct,
      buyerName: isLandowner && rawBuyerName ? maskBuyerName(rawBuyerName) : rawBuyerName,
      buyerStage: buyerStageLabel,
      salesName: String(matchedLead?.owner_se_name || '').trim(),
      activeLeadsCount: matchedLeads.length,
      activeLeadsPreview: matchedLeads.slice(0, 5).map((l: any) => ({
        name: isLandowner ? maskBuyerName(String(l.full_name || '').trim()) : String(l.full_name || '').trim(),
        stage: stageLabelMap[String(l.stage || '').toUpperCase()] || String(l.stage || ''),
        paymentScheme: String(l.payment_scheme || ''),
        salesName: String(l.owner_se_name || ''),
      })),
      paymentScheme: isAvailable
        ? String(matchedLead?.payment_scheme || '')
        : kpr
          ? 'KPR'
          : matchedLead?.payment_scheme
            ? String(matchedLead.payment_scheme)
            : 'Pembelian Unit',
      kprStatus: isAvailable ? '' : kpr?.status ? String(kpr.status) : '',
      kprBank: isAvailable ? '' : kpr?.target_bank ? String(kpr.target_bank) : '',
      updatedAt: u.updated_at,
    };
  });

  const activeAllLeads = (pipelineLeads as any[]).filter(
    (l) => String(l.stage || '').toUpperCase() !== 'CLOSED_LOST',
  );
  const pipelineSummary = {
    totalActiveLeads: activeAllLeads.length,
    surveyOrNegoCount: activeAllLeads.filter((l) =>
      ['APPOINTMENT', 'VISITED', 'HOT_NEGOTIATION'].includes(String(l.stage || '').toUpperCase()),
    ).length,
    bookingOrKprCount: activeAllLeads.filter((l) =>
      ['BOOKING', 'DP_KPR_PROCESS'].includes(String(l.stage || '').toUpperCase()),
    ).length,
    akadCount: activeAllLeads.filter((l) =>
      ['PPJB_AKAD', 'CLOSED_WON'].includes(String(l.stage || '').toUpperCase()),
    ).length,
  };

  const leadOptions = isLandownerRole(params.role)
    ? []
    : activeAllLeads.map((l) => ({
        id: String(l.id || ''),
        fullName: String(l.full_name || '').trim(),
        unitInterest: String(l.unit_interest || '').trim(),
        stage: String(l.stage || '').trim(),
        paymentScheme: String(l.payment_scheme || '').trim(),
        salesName: String(l.owner_se_name || '').trim(),
      })).filter((l) => l.fullName);

  return { agreement, units: items, leadOptions, pipelineSummary };
}

export async function syncPipelineLeadToUnitStatus(
  tenantId: string,
  unitInterest: string,
  stage: string,
) {
  const cleanInterest = String(unitInterest || '').trim().toLowerCase();
  const cleanStage = String(stage || '').trim().toUpperCase();
  if (!cleanInterest || !['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD', 'CLOSED_WON'].includes(cleanStage)) {
    return;
  }
  const nextStatus = ['PPJB_AKAD', 'CLOSED_WON'].includes(cleanStage) ? 'SOLD' : 'BOOKING';
  await sql`
    UPDATE sales_os.project_units
    SET status = ${nextStatus}, updated_at = NOW()
    WHERE tenant_id = ${tenantId}
      AND (
        LOWER(unit_code) = ${cleanInterest}
        OR ${cleanInterest} LIKE LOWER(unit_code) || ' %'
        OR ${cleanInterest} LIKE LOWER(unit_code) || '(%'
      )
      AND LOWER(COALESCE(status, 'AVAILABLE')) NOT IN ('sold', 'terjual', 'contract')
  `.catch(() => {});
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
  const rawRules = input.deductionRules || {};
  const rules = {
    ppn_pct: Math.max(0, Math.min(100, Number(rawRules.ppn_pct ?? 0) || 0)),
    pph_final_pct: Math.max(0, Math.min(100, Number(rawRules.pph_final_pct ?? 0) || 0)),
    agent_commission_pct: Math.max(0, Math.min(100, Number(rawRules.agent_commission_pct ?? 0) || 0)),
    marketing_fee_pct: Math.max(0, Math.min(100, Number(rawRules.marketing_fee_pct ?? 0) || 0)),
    land_installment_pct: Math.max(0, Math.min(100, Number(rawRules.land_installment_pct ?? 0) || 0)),
    land_installment_months: Math.max(0, Math.min(120, Math.round(Number(rawRules.land_installment_months ?? 0) || 0))),
    cash_keras_trigger: String(rawRules.cash_keras_trigger || 'Langsung dibayarkan saat pelunasan').trim(),
    kpr_trigger: String(rawRules.kpr_trigger || 'Cair setelah akad KPR').trim(),
    cash_tempo_release_pct: Math.max(1, Math.min(100, Math.round(Number(rawRules.cash_tempo_release_pct ?? 80) || 80))),
    landowner_allotment_note: String(
      rawRules.landowner_allotment_note ||
        'Unit ini dialokasikan sesuai PPJB untuk pembayaran atas lahan dengan skema tempo KSO.'
    ).trim(),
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
  leadId?: string;
  buyerName?: string;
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
  const noteText = params.notes || (params.buyerName ? `Pembeli: ${params.buyerName}` : '');
  const rows = await sql`
    INSERT INTO sales_os.kso_settlements (
      tenant_id, agreement_id, project_id, unit_code, payment_milestone,
      gross_inflow, deductions_total, landowner_net_entitlement,
      disbursement_status, transfer_receipt_url, notes, paid_at, recorded_by
    ) VALUES (
      ${params.tenantId}, ${params.agreementId}::uuid, ${params.projectId}, ${params.unitCode || '-'},
      ${params.paymentMilestone}, ${gross}, ${deductions}, ${entitlement},
      ${status}, ${params.transferReceiptUrl || ''}, ${noteText},
      ${status === 'PAID' ? new Date().toISOString() : null}, ${params.actorEmail}
    )
    RETURNING *
  `;
  const cleanUnitCode = String(params.unitCode || '').trim();
  const nextUnitStatus =
    params.paymentMilestone === 'KPR_DISBURSEMENT' || status === 'PAID'
      ? 'SOLD'
      : 'BOOKING';
  if (cleanUnitCode && cleanUnitCode !== '-') {
    await sql`
      UPDATE sales_os.project_units
      SET status = ${nextUnitStatus}, updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
        AND project_id = ${params.projectId}
        AND LOWER(unit_code) = LOWER(${cleanUnitCode})
        AND LOWER(COALESCE(status, 'AVAILABLE')) NOT IN ('sold', 'terjual', 'contract')
    `;
  }
  const cleanLeadId = String(params.leadId || '').trim();
  if (cleanLeadId && cleanUnitCode && cleanUnitCode !== '-') {
    const nextLeadStage = nextUnitStatus === 'SOLD' ? 'CLOSED_WON' : 'BOOKING';
    await sql`
      UPDATE sales_os.pipeline_leads
      SET unit_interest = ${cleanUnitCode},
          stage = CASE
            WHEN stage IN ('CLOSED_WON', 'AKAD') THEN stage
            ELSE ${nextLeadStage}
          END,
          booking_fee_paid = TRUE,
          updated_at = NOW()
      WHERE id = ${cleanLeadId}::uuid
        AND tenant_id = ${params.tenantId}
    `.catch(() => {});
  }
  return rows[0];
}

export async function revertKsoSettlement(params: {
  tenantId: string;
  settlementId: string;
}) {
  const deletedRows = await sql`
    DELETE FROM sales_os.kso_settlements
    WHERE id = ${params.settlementId}::uuid AND tenant_id = ${params.tenantId}
    RETURNING *
  `;
  const deleted = deletedRows[0];
  if (!deleted) {
    throw new Error('Mutasi bagi hasil KSO tidak ditemukan atau sudah dibatalkan.');
  }

  const projectId = String(deleted.project_id || '');
  const unitCode = String(deleted.unit_code || '').trim();
  let nextUnitStatus: 'AVAILABLE' | 'BOOKING' | 'SOLD' = 'AVAILABLE';

  if (projectId && unitCode && unitCode !== '-') {
    const remaining = await sql`
      SELECT payment_milestone, disbursement_status
      FROM sales_os.kso_settlements
      WHERE tenant_id = ${params.tenantId}
        AND project_id = ${projectId}
        AND LOWER(unit_code) = LOWER(${unitCode})
    `;
    if (remaining.length > 0) {
      const hasSold = remaining.some(
        (r: any) =>
          String(r.payment_milestone) === 'KPR_DISBURSEMENT' ||
          String(r.disbursement_status) === 'PAID',
      );
      nextUnitStatus = hasSold ? 'SOLD' : 'BOOKING';
    }
    await sql`
      UPDATE sales_os.project_units
      SET status = ${nextUnitStatus}, updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
        AND project_id = ${projectId}
        AND LOWER(unit_code) = LOWER(${unitCode})
    `;
  }

  return { deleted, nextUnitStatus };
}

export async function upsertKsoUnitAllocation(params: {
  tenantId: string;
  agreementId: string;
  projectId: string;
  unitCode: string;
  allocationOwner: 'DEVELOPER' | 'LANDOWNER';
}) {
  const owner = params.allocationOwner === 'LANDOWNER' ? 'LANDOWNER' : 'DEVELOPER';
  const rows = await sql`
    INSERT INTO sales_os.kso_unit_allocations (
      tenant_id, agreement_id, project_id, unit_code, allocation_owner
    ) VALUES (
      ${params.tenantId}, ${params.agreementId}::uuid, ${params.projectId}, ${params.unitCode}, ${owner}
    )
    ON CONFLICT (agreement_id, unit_code) DO UPDATE SET
      allocation_owner = EXCLUDED.allocation_owner,
      updated_at = NOW()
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

export async function revertKsoSettlement(params: {
  tenantId: string;
  settlementId: string;
}) {
  const deletedRows = await sql`
    DELETE FROM sales_os.kso_settlements
    WHERE id = ${params.settlementId}::uuid AND tenant_id = ${params.tenantId}
    RETURNING *
  `;
  const deleted = deletedRows[0];
  if (!deleted) {
    throw new Error('Mutasi bagi hasil KSO tidak ditemukan atau sudah dibatalkan.');
  }

  const projectId = String(deleted.project_id || '');
  const unitCode = String(deleted.unit_code || '').trim();
  let nextUnitStatus: 'AVAILABLE' | 'BOOKING' | 'SOLD' = 'AVAILABLE';

  if (projectId && unitCode && unitCode !== '-') {
    const remaining = await sql`
      SELECT payment_milestone, disbursement_status
      FROM sales_os.kso_settlements
      WHERE tenant_id = ${params.tenantId}
        AND project_id = ${projectId}
        AND LOWER(unit_code) = LOWER(${unitCode})
    `;
    if (remaining.length > 0) {
      const hasSold = remaining.some(
        (r: any) =>
          String(r.payment_milestone) === 'KPR_DISBURSEMENT' ||
          String(r.disbursement_status) === 'PAID',
      );
      nextUnitStatus = hasSold ? 'SOLD' : 'BOOKING';
    }
    await sql`
      UPDATE sales_os.project_units
      SET status = ${nextUnitStatus}, updated_at = NOW()
      WHERE tenant_id = ${params.tenantId}
        AND project_id = ${projectId}
        AND LOWER(unit_code) = LOWER(${unitCode})
    `;
  }

  return { deleted, nextUnitStatus };
}

export async function upsertKsoUnitAllocation(params: {
  tenantId: string;
  agreementId: string;
  projectId: string;
  unitCode: string;
  allocationOwner: 'DEVELOPER' | 'LANDOWNER';
}) {
  const owner = params.allocationOwner === 'LANDOWNER' ? 'LANDOWNER' : 'DEVELOPER';
  const rows = await sql`
    INSERT INTO sales_os.kso_unit_allocations (
      tenant_id, agreement_id, project_id, unit_code, allocation_owner
    ) VALUES (
      ${params.tenantId}, ${params.agreementId}::uuid, ${params.projectId}, ${params.unitCode}, ${owner}
    )
    ON CONFLICT (agreement_id, unit_code) DO UPDATE SET
      allocation_owner = EXCLUDED.allocation_owner,
      updated_at = NOW()
    RETURNING *
  `;
  return rows[0];
}
