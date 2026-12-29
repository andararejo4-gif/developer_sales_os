import { sql } from './db';

export interface TenantSalesTargetConfig {
  tenantId: string;
  dailyLeadTarget: number;
  weeklyWorkingDays: number;
  monthlyWorkingDays: number;
  weeklyLeadTarget: number;
  monthlyLeadTarget: number;
  updatedBy: string;
  updatedAt: string | null;
}

export interface TargetAchievementSummary {
  target: number;
  actual: number;
  diff: number;
  deficit: number;
  percentage: number;
}

export interface MonthlyCarryOverResult {
  monthStartDate: string;
  asOfDate: string;
  workingDaysElapsed: number;
  baseMonthTargetToDate: number;
  actualMonthToDate: number;
  deficitBeforeToday: number;
  accumulatedDeficit: number;
  effectiveDailyTargetToday: number;
}

export type PipelineRecapGroupKey = 'NEW' | 'PROSPEK' | 'HOT_PROSPEK' | 'CLOSING' | 'DROP';

export interface PipelineRecapLeadRef {
  id: string;
  fullName: string;
  phone: string;
  source: string;
  stage: string;
  createdAt: string;
  notes: string;
  ownerEmail: string;
  ownerName: string;
}

export interface PipelineStatusRecapGroup {
  key: PipelineRecapGroupKey;
  label: string;
  count: number;
  leads: PipelineRecapLeadRef[];
}

export interface OverdueFollowupItem {
  leadId: string;
  fullName: string;
  phone: string;
  stage: string;
  source: string;
  nextAction: string;
  scheduledDate: string;
  daysOverdue: number;
  statusBadge: 'Perlu Ditangani';
  ownerEmail: string;
  ownerName: string;
}

export interface FollowupComplianceKpi {
  onTimeCount: number;
  lateCount: number;
  missedOpenCount: number;
  totalDueCount: number;
  compliancePercent: number | null;
}

export interface LeadStageHistoryEntry {
  id: string;
  leadId: string;
  fromStage: string | null;
  toStage: string;
  changedByEmail: string;
  changedByName: string;
  note: string;
  changedAt: string;
}

let reportTablesEnsured = false;

export async function ensureSalesReportTables(): Promise<void> {
  if (reportTablesEnsured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.tenant_sales_targets (
      tenant_id TEXT PRIMARY KEY,
      daily_lead_target INTEGER NOT NULL DEFAULT 8 CHECK (daily_lead_target >= 1 AND daily_lead_target <= 500),
      weekly_working_days INTEGER NOT NULL DEFAULT 6 CHECK (weekly_working_days BETWEEN 1 AND 7),
      monthly_working_days INTEGER NOT NULL DEFAULT 26 CHECK (monthly_working_days BETWEEN 1 AND 31),
      updated_by TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sales_os.lead_stage_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id TEXT NOT NULL,
      lead_id UUID NOT NULL REFERENCES sales_os.pipeline_leads(id) ON DELETE CASCADE,
      from_stage TEXT,
      to_stage TEXT NOT NULL,
      changed_by_email TEXT NOT NULL DEFAULT '',
      changed_by_name TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_lead_stage_history_tenant_lead_changed
      ON sales_os.lead_stage_history (tenant_id, lead_id, changed_at DESC)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_lead_stage_history_tenant_changed
      ON sales_os.lead_stage_history (tenant_id, changed_at DESC)
  `;
  await sql`
    ALTER TABLE sales_os.lead_followups
      ADD COLUMN IF NOT EXISTS scheduled_date DATE,
      ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ
  `;
  reportTablesEnsured = true;
}

export function buildTargetConfig(
  tenantId: string,
  row?: {
    daily_lead_target?: unknown;
    weekly_working_days?: unknown;
    monthly_working_days?: unknown;
    updated_by?: unknown;
    updated_at?: unknown;
  } | null
): TenantSalesTargetConfig {
  const dailyLeadTarget = Math.max(1, Math.min(500, Math.round(Number(row?.daily_lead_target ?? 8) || 8)));
  const weeklyWorkingDays = Math.max(1, Math.min(7, Math.round(Number(row?.weekly_working_days ?? 6) || 6)));
  const monthlyWorkingDays = Math.max(1, Math.min(31, Math.round(Number(row?.monthly_working_days ?? 26) || 26)));
  return {
    tenantId,
    dailyLeadTarget,
    weeklyWorkingDays,
    monthlyWorkingDays,
    weeklyLeadTarget: dailyLeadTarget * weeklyWorkingDays,
    monthlyLeadTarget: dailyLeadTarget * monthlyWorkingDays,
    updatedBy: String(row?.updated_by || ''),
    updatedAt: row?.updated_at ? new Date(String(row.updated_at)).toISOString() : null,
  };
}

export async function getTenantSalesTargets(tenantId: string): Promise<TenantSalesTargetConfig> {
  await ensureSalesReportTables();
  const rows = await sql`
    SELECT tenant_id, daily_lead_target, weekly_working_days, monthly_working_days, updated_by, updated_at
    FROM sales_os.tenant_sales_targets
    WHERE tenant_id = ${tenantId}
    LIMIT 1
  `;
  return buildTargetConfig(tenantId, rows[0] || null);
}

export async function upsertTenantSalesTargets(params: {
  tenantId: string;
  dailyLeadTarget: number;
  weeklyWorkingDays: number;
  monthlyWorkingDays: number;
  updatedBy: string;
}): Promise<TenantSalesTargetConfig> {
  await ensureSalesReportTables();
  const daily = Math.max(1, Math.min(500, Math.round(params.dailyLeadTarget)));
  const weeklyDays = Math.max(1, Math.min(7, Math.round(params.weeklyWorkingDays)));
  const monthlyDays = Math.max(1, Math.min(31, Math.round(params.monthlyWorkingDays)));
  const rows = await sql`
    INSERT INTO sales_os.tenant_sales_targets (
      tenant_id, daily_lead_target, weekly_working_days, monthly_working_days, updated_by, updated_at
    ) VALUES (
      ${params.tenantId}, ${daily}, ${weeklyDays}, ${monthlyDays}, ${params.updatedBy}, NOW()
    )
    ON CONFLICT (tenant_id) DO UPDATE SET
      daily_lead_target = EXCLUDED.daily_lead_target,
      weekly_working_days = EXCLUDED.weekly_working_days,
      monthly_working_days = EXCLUDED.monthly_working_days,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
    RETURNING tenant_id, daily_lead_target, weekly_working_days, monthly_working_days, updated_by, updated_at
  `;
  return buildTargetConfig(params.tenantId, rows[0]);
}

export function parseIsoYmd(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { year: y || 2026, month: m || 1, day: d || 1 };
}

export function formatIsoYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isWorkingDayIso(iso: string, weeklyWorkingDays: number): boolean {
  const { year, month, day } = parseIsoYmd(iso);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Sun..6=Sat
  const isoDow = dow === 0 ? 7 : dow; // 1=Mon..7=Sun
  return isoDow <= Math.max(1, Math.min(7, weeklyWorkingDays));
}

export function eachIsoDateInRange(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const start = parseIsoYmd(startDate);
  const end = parseIsoYmd(endDate);
  const cur = new Date(Date.UTC(start.year, start.month - 1, start.day));
  const last = new Date(Date.UTC(end.year, end.month - 1, end.day));
  const out: string[] = [];
  for (let i = 0; i < 400 && cur <= last; i++) {
    out.push(formatIsoYmd(cur.getUTCFullYear(), cur.getUTCMonth() + 1, cur.getUTCDate()));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function countWorkingDaysInRange(
  startDate: string,
  endDate: string,
  weeklyWorkingDays: number
): number {
  return eachIsoDateInRange(startDate, endDate).filter((d) => isWorkingDayIso(d, weeklyWorkingDays)).length;
}

export function computeTargetAchievement(target: number, actual: number): TargetAchievementSummary {
  const safeTarget = Math.max(0, Math.round(target));
  const safeActual = Math.max(0, Math.round(actual));
  const diff = safeActual - safeTarget;
  const deficit = Math.max(0, safeTarget - safeActual);
  const percentage = safeTarget > 0 ? Math.round((safeActual / safeTarget) * 1000) / 10 : 0;
  return {
    target: safeTarget,
    actual: safeActual,
    diff,
    deficit,
    percentage,
  };
}

export function computePeriodTarget(
  periodKey: 'harian' | 'minggu' | 'bulan',
  startDate: string,
  endDate: string,
  config: TenantSalesTargetConfig
): number {
  if (periodKey === 'harian') return config.dailyLeadTarget;
  if (periodKey === 'minggu') {
    const days = eachIsoDateInRange(startDate, endDate).length;
    if (days >= 7) return config.weeklyLeadTarget;
    const workingDays = countWorkingDaysInRange(startDate, endDate, config.weeklyWorkingDays);
    return Math.max(config.dailyLeadTarget, workingDays * config.dailyLeadTarget);
  }
  return config.monthlyLeadTarget;
}

/**
 * Menghitung akumulasi kekurangan target lead harian dalam bulan berjalan.
 * Kekurangan tidak dibawa lintas bulan; surplus di hari berikutnya dalam bulan
 * yang sama otomatis mengurangi saldo kekurangan berjalan.
 */
export function computeMonthlyCarryOverDeficit(params: {
  monthDailyCounts: Record<string, number>;
  asOfDate: string;
  config: TenantSalesTargetConfig;
}): MonthlyCarryOverResult {
  const { monthDailyCounts, asOfDate, config } = params;
  const { year, month } = parseIsoYmd(asOfDate);
  const monthStartDate = formatIsoYmd(year, month, 1);
  const days = eachIsoDateInRange(monthStartDate, asOfDate);

  let runningDeficit = 0;
  let deficitBeforeToday = 0;
  let workingDaysElapsed = 0;
  let actualMonthToDate = 0;

  for (const d of days) {
    if (d === asOfDate) deficitBeforeToday = runningDeficit;
    const count = Math.max(0, Math.round(Number(monthDailyCounts[d] || 0)));
    actualMonthToDate += count;
    const isWorkday = isWorkingDayIso(d, config.weeklyWorkingDays);
    if (isWorkday) {
      workingDaysElapsed++;
      runningDeficit = Math.max(0, runningDeficit + config.dailyLeadTarget - count);
    } else if (count > 0) {
      runningDeficit = Math.max(0, runningDeficit - count);
    }
  }

  return {
    monthStartDate,
    asOfDate,
    workingDaysElapsed,
    baseMonthTargetToDate: workingDaysElapsed * config.dailyLeadTarget,
    actualMonthToDate,
    deficitBeforeToday,
    accumulatedDeficit: runningDeficit,
    effectiveDailyTargetToday: config.dailyLeadTarget + deficitBeforeToday,
  };
}

export function mapStageToRecapGroup(stage: string): PipelineRecapGroupKey {
  const s = String(stage || '').trim().toUpperCase();
  if (s === 'NEW') return 'NEW';
  if (s === 'CLOSED_LOST') return 'DROP';
  if (s === 'PPJB_AKAD') return 'CLOSING';
  if (s === 'HOT_NEGOTIATION' || s === 'BOOKING' || s === 'DP_KPR_PROCESS') return 'HOT_PROSPEK';
  return 'PROSPEK';
}

const RECAP_GROUP_DEFS: Array<{ key: PipelineRecapGroupKey; label: string }> = [
  { key: 'NEW', label: 'New' },
  { key: 'PROSPEK', label: 'Prospek' },
  { key: 'HOT_PROSPEK', label: 'Hot Prospek' },
  { key: 'CLOSING', label: 'Closing' },
  { key: 'DROP', label: 'Drop' },
];

export function buildPipelineStatusRecap(leads: PipelineRecapLeadRef[]): PipelineStatusRecapGroup[] {
  const grouped = new Map<PipelineRecapGroupKey, PipelineRecapLeadRef[]>();
  for (const def of RECAP_GROUP_DEFS) grouped.set(def.key, []);
  for (const lead of leads) {
    const key = mapStageToRecapGroup(lead.stage);
    grouped.get(key)!.push(lead);
  }
  return RECAP_GROUP_DEFS.map((def) => {
    const items = grouped.get(def.key)!;
    return {
      key: def.key,
      label: def.label,
      count: items.length,
      leads: items,
    };
  });
}

export function diffDaysIso(olderIso: string, newerIso: string): number {
  const a = parseIsoYmd(olderIso);
  const b = parseIsoYmd(newerIso);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.max(0, Math.round((msB - msA) / 86_400_000));
}

export function isLeadFollowupOverdue(
  lead: { nextActionDate?: string | null; stage?: string | null },
  todayWib: string
): boolean {
  const sched = String(lead.nextActionDate || '').slice(0, 10);
  if (!sched || !/^\d{4}-\d{2}-\d{2}$/.test(sched)) return false;
  const stage = String(lead.stage || '').toUpperCase();
  if (stage === 'PPJB_AKAD' || stage === 'CLOSED_LOST') return false;
  return sched < todayWib;
}

export function computeFollowupComplianceKpi(params: {
  completedLogs: Array<{ scheduledDate?: string | null; completedDateWib?: string | null }>;
  openOverdueCount: number;
  openDueTodayCount?: number;
}): FollowupComplianceKpi {
  let onTimeCount = 0;
  let lateCount = 0;
  for (const log of params.completedLogs) {
    const sched = String(log.scheduledDate || '').slice(0, 10);
    const done = String(log.completedDateWib || '').slice(0, 10);
    if (!sched || !done) continue;
    if (done <= sched) onTimeCount++;
    else lateCount++;
  }
  const missedOpenCount = Math.max(0, Math.round(params.openOverdueCount)) + Math.max(0, Math.round(params.openDueTodayCount || 0));
  const totalDueCount = onTimeCount + lateCount + missedOpenCount;
  const compliancePercent =
    totalDueCount > 0 ? Math.round((onTimeCount / totalDueCount) * 1000) / 10 : null;
  return {
    onTimeCount,
    lateCount,
    missedOpenCount,
    totalDueCount,
    compliancePercent,
  };
}

export async function recordLeadStageHistory(params: {
  tenantId: string;
  leadId: string;
  fromStage: string | null;
  toStage: string;
  changedByEmail: string;
  changedByName: string;
  note?: string;
}): Promise<void> {
  await ensureSalesReportTables();
  await sql`
    INSERT INTO sales_os.lead_stage_history (
      tenant_id, lead_id, from_stage, to_stage, changed_by_email, changed_by_name, note
    ) VALUES (
      ${params.tenantId},
      ${params.leadId}::uuid,
      ${params.fromStage},
      ${params.toStage},
      ${params.changedByEmail},
      ${params.changedByName || ''},
      ${String(params.note || '').trim()}
    )
  `;
}

export async function listLeadStageHistoryInRange(params: {
  tenantId: string;
  startDate: string;
  endDate: string;
  leadIds?: string[];
}): Promise<LeadStageHistoryEntry[]> {
  await ensureSalesReportTables();
  const rows =
    params.leadIds && params.leadIds.length > 0
      ? await sql`
          SELECT id, lead_id, from_stage, to_stage, changed_by_email, changed_by_name, note, changed_at
          FROM sales_os.lead_stage_history
          WHERE tenant_id = ${params.tenantId}
            AND lead_id = ANY(${params.leadIds}::uuid[])
          ORDER BY changed_at ASC
        `
      : await sql`
          SELECT id, lead_id, from_stage, to_stage, changed_by_email, changed_by_name, note, changed_at
          FROM sales_os.lead_stage_history
          WHERE tenant_id = ${params.tenantId}
            AND (changed_at AT TIME ZONE 'Asia/Jakarta')::date >= ${params.startDate}::date
            AND (changed_at AT TIME ZONE 'Asia/Jakarta')::date <= ${params.endDate}::date
          ORDER BY changed_at ASC
        `;
  return rows.map((r: any) => ({
    id: String(r.id),
    leadId: String(r.lead_id),
    fromStage: r.from_stage ? String(r.from_stage) : null,
    toStage: String(r.to_stage),
    changedByEmail: String(r.changed_by_email || ''),
    changedByName: String(r.changed_by_name || ''),
    note: String(r.note || ''),
    changedAt: r.changed_at ? new Date(r.changed_at).toISOString() : '',
  }));
}
