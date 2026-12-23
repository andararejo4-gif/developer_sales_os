import { sql } from './db';
import { isValidPipelineDate } from './pipeline-date';

export class FollowupHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type FollowupActor = {
  email: string;
  name: string;
  role: string;
  tenantId: string;
};

export type LeadFollowupRow = {
  id: string;
  tenantId: string;
  leadId: string;
  seEmail: string;
  seName: string;
  responseText: string;
  nextPlan: string;
  nextFollowupDate: string;
  createdAt: string;
};

export type FollowupPeriod = 'daily' | 'weekly' | 'monthly';

function toWibDateStr(d: Date | string = new Date()): string {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(dateObj.getTime())) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(dateObj);
}

function mapFollowup(row: any): LeadFollowupRow {
  return {
    id: String(row.id),
    tenantId: String(row.tenant_id),
    leadId: String(row.lead_id),
    seEmail: String(row.se_email),
    seName: String(row.se_name || ''),
    responseText: String(row.response_text || ''),
    nextPlan: String(row.next_plan || ''),
    nextFollowupDate: String(row.next_followup_date || '').slice(0, 10),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
  };
}

export async function ensureLeadFollowupsTable(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.lead_followups (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      lead_id UUID NOT NULL REFERENCES sales_os.pipeline_leads(id) ON DELETE CASCADE,
      se_email TEXT NOT NULL,
      se_name TEXT NOT NULL DEFAULT '',
      response_text TEXT NOT NULL,
      next_plan TEXT NOT NULL,
      next_followup_date DATE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_lead_followups_tenant_lead_created
      ON sales_os.lead_followups (tenant_id, lead_id, created_at DESC)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_lead_followups_tenant_se_created
      ON sales_os.lead_followups (tenant_id, LOWER(se_email), created_at DESC)
  `;
}

export function isFollowupManagerRole(role: string): boolean {
  const normalized = String(role || '').toUpperCase();
  return normalized === 'SM' || normalized === 'SALES_MANAGER';
}

export function canUseLeadFollowups(role: string): boolean {
  const normalized = String(role || '').toUpperCase();
  return normalized === 'SE' || isFollowupManagerRole(normalized);
}

function assertFollowupActor(actor: FollowupActor): void {
  if (!canUseLeadFollowups(actor.role)) {
    throw new FollowupHttpError(403, 'Hanya Sales Executive atau Sales Manager yang dapat mencatat atau mengekspor follow-up lead.');
  }
}

async function loadAccessibleLead(actor: FollowupActor, leadId: string) {
  const rows = await sql`
    SELECT id, tenant_id, owner_se_email, owner_se_name, stage, full_name, phone_wa
    FROM sales_os.pipeline_leads
    WHERE id = ${leadId}
    LIMIT 1
  `;
  const lead = rows[0];
  if (!lead) throw new FollowupHttpError(404, 'Data lead tidak ditemukan.');
  if (String(lead.tenant_id || '') !== actor.tenantId) {
    throw new FollowupHttpError(404, 'Data lead tidak ditemukan.');
  }
  if (isFollowupManagerRole(actor.role)) return lead;
  if (String(lead.owner_se_email || '').toLowerCase() !== actor.email.toLowerCase()) {
    throw new FollowupHttpError(403, 'Akses ditolak: Lead ini milik SE lain.');
  }
  return lead;
}

export async function listLeadFollowups(actor: FollowupActor, leadId: string): Promise<LeadFollowupRow[]> {
  assertFollowupActor(actor);
  await loadAccessibleLead(actor, leadId);
  const rows = await sql`
    SELECT *
    FROM sales_os.lead_followups
    WHERE tenant_id = ${actor.tenantId}
      AND lead_id = ${leadId}
    ORDER BY created_at DESC
  `;
  return rows.map(mapFollowup);
}

export async function createLeadFollowup(
  actor: FollowupActor,
  leadId: string,
  input: { responseText?: unknown; nextPlan?: unknown; nextFollowupDate?: unknown }
): Promise<{ followup: LeadFollowupRow; lead: { id: string; stage: string; nextAction: string; nextActionDate: string } }> {
  assertFollowupActor(actor);
  const responseText = String(input.responseText || '').trim();
  const nextPlan = String(input.nextPlan || '').trim();
  const nextFollowupDate = String(input.nextFollowupDate || '').trim();
  if (!responseText) throw new FollowupHttpError(400, 'Hasil atau respons follow-up wajib diisi.');
  if (!nextPlan) throw new FollowupHttpError(400, 'Rencana setelah follow-up wajib diisi.');
  if (!isValidPipelineDate(nextFollowupDate)) {
    throw new FollowupHttpError(400, 'Tanggal follow-up berikutnya tidak valid.');
  }

  const lead = await loadAccessibleLead(actor, leadId);
  const nextStage = String(lead.stage) === 'NEW' ? 'CONTACTED' : String(lead.stage);

  const inserted = await sql`
    INSERT INTO sales_os.lead_followups (
      tenant_id, lead_id, se_email, se_name, response_text, next_plan, next_followup_date
    ) VALUES (
      ${actor.tenantId},
      ${leadId},
      ${actor.email},
      ${actor.name || ''},
      ${responseText},
      ${nextPlan},
      ${nextFollowupDate}::date
    )
    RETURNING *
  `;

  await sql`
    UPDATE sales_os.pipeline_leads
    SET next_action = ${nextPlan},
        next_action_date = ${nextFollowupDate}::date,
        stage = ${nextStage},
        last_activity_at = NOW(),
        updated_at = NOW()
    WHERE id = ${leadId}
      AND tenant_id = ${actor.tenantId}
  `;

  return {
    followup: mapFollowup(inserted[0]),
    lead: {
      id: String(lead.id),
      stage: nextStage,
      nextAction: nextPlan,
      nextActionDate: nextFollowupDate,
    },
  };
}

export async function attachFollowupStats<T extends { id?: unknown }>(
  tenantId: string,
  leads: T[]
): Promise<Array<T & { followup_count: number; last_followup_at: string | null }>> {
  if (leads.length === 0) {
    return leads.map((lead) => ({ ...lead, followup_count: 0, last_followup_at: null }));
  }
  const ids = leads.map((lead) => String(lead.id || '')).filter(Boolean);
  const rows = await sql`
    SELECT lead_id::text AS lead_id,
           COUNT(*)::int AS followup_count,
           MAX(created_at) AS last_followup_at
    FROM sales_os.lead_followups
    WHERE tenant_id = ${tenantId}
      AND lead_id IN ${sql(ids)}
    GROUP BY lead_id
  `.catch(() => [] as any[]);
  const byId = new Map<string, { followup_count: number; last_followup_at: string | null }>();
  for (const row of rows as any[]) {
    byId.set(String(row.lead_id), {
      followup_count: Number(row.followup_count || 0),
      last_followup_at: row.last_followup_at ? new Date(row.last_followup_at).toISOString() : null,
    });
  }
  return leads.map((lead) => {
    const stats = byId.get(String(lead.id || ''));
    return {
      ...lead,
      followup_count: stats?.followup_count || 0,
      last_followup_at: stats?.last_followup_at || null,
    };
  });
}

function lastDayOfMonth(year: number, month: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

export function resolveFollowupPeriod(params: {
  period?: string | null;
  date?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  month?: string | null;
}): { period: FollowupPeriod; startDate: string; endDate: string; dateLabel: string } {
  const periodRaw = String(params.period || 'daily').toLowerCase();
  const period: FollowupPeriod =
    periodRaw === 'weekly' || periodRaw === 'monthly' ? periodRaw : 'daily';

  if (period === 'daily') {
    const date = String(params.date || toWibDateStr()).slice(0, 10);
    if (!isValidPipelineDate(date)) throw new FollowupHttpError(400, 'Tanggal laporan harian tidak valid.');
    return { period, startDate: date, endDate: date, dateLabel: date };
  }

  if (period === 'weekly') {
    const startDate = String(params.startDate || '').slice(0, 10);
    const endDate = String(params.endDate || '').slice(0, 10);
    if (!isValidPipelineDate(startDate) || !isValidPipelineDate(endDate)) {
      throw new FollowupHttpError(400, 'Rentang tanggal laporan mingguan wajib diisi.');
    }
    const [start, end] = startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
    return { period, startDate: start, endDate: end, dateLabel: `${start} s/d ${end}` };
  }

  const month = String(params.month || toWibDateStr().slice(0, 7)).slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new FollowupHttpError(400, 'Bulan laporan tidak valid.');
  const year = Number(month.slice(0, 4));
  const monthNum = Number(month.slice(5, 7));
  if (monthNum < 1 || monthNum > 12) throw new FollowupHttpError(400, 'Bulan laporan tidak valid.');
  const startDate = `${month}-01`;
  const endDate = lastDayOfMonth(year, monthNum);
  return { period, startDate, endDate, dateLabel: month };
}

export async function listFollowupsInRange(params: {
  tenantId: string;
  startDate: string;
  endDate: string;
  ownerSeEmail?: string;
}) {
  const owner = String(params.ownerSeEmail || '').trim().toLowerCase();
  const rows = owner
    ? await sql`
        SELECT f.*, l.owner_se_email, l.owner_se_name, l.full_name, l.phone_wa, l.stage
        FROM sales_os.lead_followups f
        JOIN sales_os.pipeline_leads l ON l.id = f.lead_id
        WHERE f.tenant_id = ${params.tenantId}
          AND LOWER(l.owner_se_email) = ${owner}
          AND (f.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${params.startDate}::date
          AND (f.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${params.endDate}::date
        ORDER BY f.created_at ASC
      `.catch(() => [] as any[])
    : await sql`
        SELECT f.*, l.owner_se_email, l.owner_se_name, l.full_name, l.phone_wa, l.stage
        FROM sales_os.lead_followups f
        JOIN sales_os.pipeline_leads l ON l.id = f.lead_id
        WHERE f.tenant_id = ${params.tenantId}
          AND (f.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${params.startDate}::date
          AND (f.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${params.endDate}::date
        ORDER BY f.created_at ASC
      `.catch(() => [] as any[]);
  return (rows as any[]).map((row) => ({
    ...mapFollowup(row),
    ownerSeEmail: String(row.owner_se_email || ''),
    ownerSeName: String(row.owner_se_name || ''),
    leadName: String(row.full_name || ''),
    phoneWa: String(row.phone_wa || ''),
    stage: String(row.stage || ''),
  }));
}

export async function buildSeLeadFollowupReport(
  actor: FollowupActor,
  query: {
    period?: string | null;
    date?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    month?: string | null;
  }
) {
  assertFollowupActor(actor);
  const range = resolveFollowupPeriod(query);
  const manager = isFollowupManagerRole(actor.role);
  const leads = manager
    ? await sql`
        SELECT id, full_name, phone_wa, domicile, source, content_code, stage, validity_status,
               grade, bant_total, cluster_interest, unit_interest, unit_price_idr, payment_scheme,
               sales_notes, next_action, next_action_date, created_at, updated_at,
               owner_se_email, owner_se_name
        FROM sales_os.pipeline_leads
        WHERE tenant_id = ${actor.tenantId}
        ORDER BY owner_se_name ASC, created_at DESC
      `
    : await sql`
        SELECT id, full_name, phone_wa, domicile, source, content_code, stage, validity_status,
               grade, bant_total, cluster_interest, unit_interest, unit_price_idr, payment_scheme,
               sales_notes, next_action, next_action_date, created_at, updated_at,
               owner_se_email, owner_se_name
        FROM sales_os.pipeline_leads
        WHERE tenant_id = ${actor.tenantId}
          AND LOWER(owner_se_email) = LOWER(${actor.email})
        ORDER BY created_at DESC
      `;
  const followups = await listFollowupsInRange({
    tenantId: actor.tenantId,
    startDate: range.startDate,
    endDate: range.endDate,
    ownerSeEmail: manager ? undefined : actor.email,
  });
  const byLead = new Map<string, LeadFollowupRow[]>();
  for (const mapped of followups) {
    const list = byLead.get(mapped.leadId) || [];
    list.push(mapped);
    byLead.set(mapped.leadId, list);
  }

  return {
    seEmail: actor.email,
    seName: actor.name,
    period: range.period,
    startDate: range.startDate,
    endDate: range.endDate,
    dateLabel: range.dateLabel,
    leads: leads.map((lead: any) => ({
      id: String(lead.id),
      fullName: String(lead.full_name || ''),
      phoneWa: String(lead.phone_wa || ''),
      domicile: String(lead.domicile || ''),
      source: String(lead.source || ''),
      contentCode: String(lead.content_code || ''),
      stage: String(lead.stage || ''),
      validityStatus: String(lead.validity_status || ''),
      grade: String(lead.grade || ''),
      bantTotal: Number(lead.bant_total || 0),
      clusterInterest: String(lead.cluster_interest || ''),
      unitInterest: String(lead.unit_interest || ''),
      unitPriceIdr: Number(lead.unit_price_idr || 0),
      paymentScheme: String(lead.payment_scheme || ''),
      salesNotes: String(lead.sales_notes || ''),
      nextAction: String(lead.next_action || ''),
      nextActionDate: lead.next_action_date ? String(lead.next_action_date).slice(0, 10) : '',
      createdAt: lead.created_at ? new Date(lead.created_at).toISOString() : '',
      ownerSeEmail: String(lead.owner_se_email || ''),
      ownerSeName: String(lead.owner_se_name || ''),
      followups: byLead.get(String(lead.id)) || [],
    })),
  };
}
