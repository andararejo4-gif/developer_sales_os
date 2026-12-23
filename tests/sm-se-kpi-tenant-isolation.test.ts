import { afterAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sql } from '../server/db';
import { hashPassword, listTenantUsers } from '../server/auth';
import {
  buildRealSeDashboardData,
  buildSmSeKpiBoard,
  buildSmSeKpiDetail,
  canViewTenantSeKpis,
  listTenantActiveSe,
} from '../server/se-kpi';

const stamp = Date.now();
const tenantA = `kpi-tenant-a-${stamp}`;
const tenantB = `kpi-tenant-b-${stamp}`;
const smA = `sm.a.${stamp}@kpi-a.test`;
const smA2 = `sm.a2.${stamp}@kpi-a.test`;
const seA1 = `se.a1.${stamp}@kpi-a.test`;
const seA2 = `se.a2.${stamp}@kpi-a.test`;
const seB1 = `se.b1.${stamp}@kpi-b.test`;
const createdEmails = [smA, smA2, seA1, seA2, seB1];

async function ensureSchema() {
  const migration = readFileSync(join(import.meta.dir, '../db/migrations/0070_se_ops_tenant_id.sql'), 'utf8');
  await sql.unsafe(migration);
}

async function insertUser(params: {
  email: string;
  name: string;
  role: string;
  tenantId: string;
  supervisorEmail?: string;
}) {
  await sql`
    INSERT INTO sales_os.app_users (
      email, name, role, tenant_id, project_id, password_hash, is_active, supervisor_email
    ) VALUES (
      ${params.email},
      ${params.name},
      ${params.role},
      ${params.tenantId},
      ${'proj-kpi'},
      ${hashPassword('PasswordKpi123!')},
      TRUE,
      ${params.supervisorEmail || ''}
    )
  `;
}

async function insertLead(params: {
  tenantId: string;
  seEmail: string;
  seName: string;
  phone: string;
  name: string;
}) {
  await sql`
    INSERT INTO sales_os.pipeline_leads (
      tenant_id, owner_se_email, owner_se_name, full_name, phone_wa, stage, validity_status, grade, bant_total
    ) VALUES (
      ${params.tenantId},
      ${params.seEmail},
      ${params.seName},
      ${params.name},
      ${params.phone},
      'NEW',
      'VALID',
      'B',
      8
    )
  `;
}

afterAll(async () => {
  await sql`DELETE FROM sales_os.pipeline_leads WHERE tenant_id IN (${tenantA}, ${tenantB})`;
  await sql`DELETE FROM sales_os.se_daily_notes WHERE LOWER(se_email) IN ${sql(createdEmails)}`;
  await sql`DELETE FROM sales_os.se_field_logs WHERE LOWER(se_email) IN ${sql(createdEmails)}`;
  await sql`DELETE FROM sales_os.app_users WHERE email IN ${sql(createdEmails)}`;
});

describe('Isolasi KPI SM per tenant', () => {
  test('SM melihat semua SE tenant sendiri, termasuk SE binaan SM lain', async () => {
    await ensureSchema();
    await insertUser({ email: smA, name: 'SM A', role: 'SM', tenantId: tenantA });
    await insertUser({ email: smA2, name: 'SM A2', role: 'SM', tenantId: tenantA });
    await insertUser({
      email: seA1,
      name: 'SE A1',
      role: 'SE',
      tenantId: tenantA,
      supervisorEmail: smA,
    });
    await insertUser({
      email: seA2,
      name: 'SE A2',
      role: 'SE',
      tenantId: tenantA,
      supervisorEmail: smA2,
    });
    await insertUser({ email: seB1, name: 'SE B1', role: 'SE', tenantId: tenantB });

    await insertLead({
      tenantId: tenantA,
      seEmail: seA1,
      seName: 'SE A1',
      phone: `0811${stamp}`.slice(0, 15),
      name: 'Lead A1',
    });
    await insertLead({
      tenantId: tenantA,
      seEmail: seA2,
      seName: 'SE A2',
      phone: `0812${stamp}`.slice(0, 15),
      name: 'Lead A2',
    });
    await insertLead({
      tenantId: tenantB,
      seEmail: seB1,
      seName: 'SE B1',
      phone: `0813${stamp}`.slice(0, 15),
      name: 'Lead B1',
    });

    const boardA = await buildSmSeKpiBoard(tenantA);
    const emailsA = boardA.items.map((item) => item.seEmail.toLowerCase()).sort();
    expect(emailsA).toEqual([seA1, seA2].sort());
    expect(boardA.items.every((item) => item.metrics.totalValidLeadsCount >= 1)).toBe(true);
    expect(boardA.items.some((item) => item.seEmail.toLowerCase() === seB1)).toBe(false);

    const boardB = await buildSmSeKpiBoard(tenantB);
    expect(boardB.items.map((item) => item.seEmail.toLowerCase())).toEqual([seB1]);
  });

  test('detail SE tenant lain ditolak, SE tenant sendiri terbuka', async () => {
    const own = await buildSmSeKpiDetail(tenantA, seA2);
    expect(own?.se.email.toLowerCase()).toBe(seA2);
    expect(own?.data.metrics.totalValidLeadsCount).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(own?.data.scorecard.rows)).toBe(true);
    expect(own?.data.scorecard.rows.length).toBe(7);
    expect(own?.data.dailyReportItems.length).toBe(13);

    const leaked = await buildSmSeKpiDetail(tenantA, seB1);
    expect(leaked).toBeNull();
  });

  test('dashboard SE hanya menghitung lead tenant sendiri', async () => {
    const dataA = await buildRealSeDashboardData(seA1, 'SE A1', tenantA);
    expect(dataA.metrics.totalValidLeadsCount).toBeGreaterThanOrEqual(1);

    const cross = await buildRealSeDashboardData(seA1, 'SE A1', tenantB);
    expect(cross.metrics.totalValidLeadsCount).toBe(0);
  });

  test('role SE tidak boleh melihat papan KPI SM; kelola user SM tetap binaan', async () => {
    expect(canViewTenantSeKpis('SE')).toBe(false);
    expect(canViewTenantSeKpis('SM')).toBe(true);
    expect(canViewTenantSeKpis('SALES_MANAGER')).toBe(true);

    const listed = await listTenantActiveSe(tenantA);
    expect(listed.map((u) => u.email.toLowerCase()).sort()).toEqual([seA1, seA2].sort());

    const smUsers = await listTenantUsers(tenantA, { role: 'SM', email: smA });
    const smEmails = smUsers.map((u) => u.email.toLowerCase());
    expect(smEmails).toContain(smA);
    expect(smEmails).toContain(seA1);
    expect(smEmails).not.toContain(seA2);
    expect(smEmails).not.toContain(seB1);
  });
});
