import { afterAll, describe, expect, test } from 'bun:test';
import { sql } from '../server/db';
import { hashPassword } from '../server/auth';
import {
  FollowupHttpError,
  buildSeLeadFollowupReport,
  createLeadFollowup,
  ensureLeadFollowupsTable,
  listFollowupsInRange,
  listLeadFollowups,
  updateLeadFollowup,
} from '../server/lead-followups';
import { exportSmDailyReportPdf } from '../src/lib/exporters/daily-report-exporter';

const stamp = Date.now();
const tenantA = `fu-tenant-a-${stamp}`;
const tenantB = `fu-tenant-b-${stamp}`;
const smA = `sm.a.${stamp}@fu-a.test`;
const seA1 = `se.a1.${stamp}@fu-a.test`;
const seA2 = `se.a2.${stamp}@fu-a.test`;
const seB1 = `se.b1.${stamp}@fu-b.test`;
const createdEmails = [smA, seA1, seA2, seB1];

const actor = (email: string, name: string, role: string, tenantId: string) => ({
  email,
  name,
  role,
  tenantId,
});

async function insertUser(params: {
  email: string;
  name: string;
  role: string;
  tenantId: string;
}) {
  await sql`
    INSERT INTO sales_os.app_users (
      email, name, role, tenant_id, project_id, password_hash, is_active, supervisor_email
    ) VALUES (
      ${params.email},
      ${params.name},
      ${params.role},
      ${params.tenantId},
      ${'proj-fu'},
      ${hashPassword('PasswordFu123!')},
      TRUE,
      ${''}
    )
  `;
}

async function insertLead(params: {
  tenantId: string;
  seEmail: string;
  seName: string;
  phone: string;
  name: string;
}): Promise<string> {
  const rows = await sql`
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
    RETURNING id
  `;
  return String(rows[0].id);
}

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

afterAll(async () => {
  await sql`DELETE FROM sales_os.lead_followups WHERE tenant_id IN (${tenantA}, ${tenantB})`;
  await sql`DELETE FROM sales_os.pipeline_leads WHERE tenant_id IN (${tenantA}, ${tenantB})`;
  await sql`DELETE FROM sales_os.app_users WHERE email IN ${sql(createdEmails)}`;
});

describe('Follow-up lead SE/SM dan laporan', () => {
  test('multi follow-up, isolasi SE, akses SM, tenant lain 404, filter periode, laporan SM per SE', async () => {
    await ensureLeadFollowupsTable();
    await insertUser({ email: smA, name: 'SM A', role: 'SM', tenantId: tenantA });
    await insertUser({ email: seA1, name: 'SE A1', role: 'SE', tenantId: tenantA });
    await insertUser({ email: seA2, name: 'SE A2', role: 'SE', tenantId: tenantA });
    await insertUser({ email: seB1, name: 'SE B1', role: 'SE', tenantId: tenantB });

    const leadA1 = await insertLead({
      tenantId: tenantA,
      seEmail: seA1,
      seName: 'SE A1',
      phone: `0811${stamp}`.slice(0, 15),
      name: 'Lead A1',
    });
    const leadA2 = await insertLead({
      tenantId: tenantA,
      seEmail: seA2,
      seName: 'SE A2',
      phone: `0812${stamp}`.slice(0, 15),
      name: 'Lead A2',
    });
    const leadB1 = await insertLead({
      tenantId: tenantB,
      seEmail: seB1,
      seName: 'SE B1',
      phone: `0813${stamp}`.slice(0, 15),
      name: 'Lead B1',
    });

    const se1 = actor(seA1, 'SE A1', 'SE', tenantA);
    const se2 = actor(seA2, 'SE A2', 'SE', tenantA);
    const sm = actor(smA, 'SM A', 'SM', tenantA);
    const seB = actor(seB1, 'SE B1', 'SE', tenantB);
    const nextDate = todayWib();

    const first = await createLeadFollowup(se1, leadA1, {
      responseText: 'Customer minta brosur',
      nextPlan: 'Kirim brosur',
      nextFollowupDate: nextDate,
    });
    expect(first.lead.stage).toBe('CONTACTED');
    expect(first.lead.nextActionDate).toBe(nextDate);

    await createLeadFollowup(se1, leadA1, {
      responseText: 'Customer sudah terima brosur',
      nextPlan: 'Jadwalkan survei',
      nextFollowupDate: nextDate,
    });
    await createLeadFollowup(sm, leadA2, {
      responseText: 'SM follow-up lead SE A2',
      nextPlan: 'Telepon ulang',
      nextFollowupDate: nextDate,
    });

    const historyA1 = await listLeadFollowups(se1, leadA1);
    expect(historyA1.length).toBe(2);

    await expect(listLeadFollowups(se2, leadA1)).rejects.toBeInstanceOf(FollowupHttpError);
    try {
      await listLeadFollowups(se2, leadA1);
    } catch (err) {
      expect((err as FollowupHttpError).status).toBe(403);
    }

    const smHistory = await listLeadFollowups(sm, leadA1);
    expect(smHistory.length).toBe(2);

    try {
      await listLeadFollowups(seB, leadA1);
      throw new Error('tenant lain seharusnya 404');
    } catch (err) {
      expect(err).toBeInstanceOf(FollowupHttpError);
      expect((err as FollowupHttpError).status).toBe(404);
    }

    const leadRow = await sql`
      SELECT next_action, next_action_date::text AS next_action_date, stage
      FROM sales_os.pipeline_leads
      WHERE id = ${leadA1}::uuid
    `;
    expect(String(leadRow[0].next_action)).toBe('Jadwalkan survei');
    expect(String(leadRow[0].next_action_date).slice(0, 10)).toBe(nextDate);
    expect(String(leadRow[0].stage)).toBe('CONTACTED');

    await sql`
      INSERT INTO sales_os.lead_followups (
        tenant_id, lead_id, se_email, se_name, response_text, next_plan, next_followup_date, created_at
      ) VALUES (
        ${tenantA},
        ${leadA1}::uuid,
        ${seA1},
        ${'SE A1'},
        ${'Follow-up lama'},
        ${'Arsip'},
        ${nextDate}::date,
        NOW() - INTERVAL '10 days'
      )
    `;

    const today = todayWib();
    const inRange = await listFollowupsInRange({
      tenantId: tenantA,
      startDate: today,
      endDate: today,
    });
    expect(inRange.some((item) => item.responseText === 'Follow-up lama')).toBe(false);
    expect(inRange.filter((item) => item.ownerSeEmail.toLowerCase() === seA1.toLowerCase()).length).toBe(2);
    expect(inRange.filter((item) => item.ownerSeEmail.toLowerCase() === seA2.toLowerCase()).length).toBe(1);

    const seReport = await buildSeLeadFollowupReport(se1, { period: 'daily', date: today });
    expect(seReport.leads.every((lead) => lead.ownerSeEmail.toLowerCase() === seA1.toLowerCase())).toBe(true);
    expect(seReport.leads.find((lead) => lead.id === leadA1)?.followups.length).toBe(2);

    const smReport = await buildSeLeadFollowupReport(sm, { period: 'daily', date: today });
    const owners = new Set(smReport.leads.map((lead) => lead.ownerSeEmail.toLowerCase()));
    expect(owners.has(seA1.toLowerCase())).toBe(true);
    expect(owners.has(seA2.toLowerCase())).toBe(true);
    expect(smReport.leads.find((lead) => lead.id === leadA1)?.followups.some((f) => f.responseText === 'Customer minta brosur')).toBe(true);
    expect(smReport.leads.find((lead) => lead.id === leadA2)?.followups.some((f) => f.responseText === 'SM follow-up lead SE A2')).toBe(true);
    expect(smReport.leads.some((lead) => lead.id === leadB1)).toBe(false);
    expect(smReport.availableSe.map((item) => item.email.toLowerCase()).sort()).toEqual(
      [seA1, seA2].map((email) => email.toLowerCase()).sort()
    );

    const picked = await buildSeLeadFollowupReport(sm, { period: 'daily', date: today, seEmails: seA1 });
    expect(picked.leads.every((lead) => lead.ownerSeEmail.toLowerCase() === seA1.toLowerCase())).toBe(true);
    expect(picked.leads.some((lead) => lead.id === leadA1)).toBe(true);
    expect(picked.leads.some((lead) => lead.id === leadA2)).toBe(false);
    expect(picked.leads.find((lead) => lead.id === leadA1)?.followups.some((f) => f.responseText === 'Customer minta brosur')).toBe(true);

    try {
      await buildSeLeadFollowupReport(sm, { period: 'daily', date: today, seEmails: '' });
      throw new Error('Pilih SE kosong seharusnya 400');
    } catch (err) {
      expect(err).toBeInstanceOf(FollowupHttpError);
      expect((err as FollowupHttpError).status).toBe(400);
    }

    try {
      await buildSeLeadFollowupReport(sm, { period: 'daily', date: today, seEmails: seB1 });
      throw new Error('SE tenant lain seharusnya 400');
    } catch (err) {
      expect(err).toBeInstanceOf(FollowupHttpError);
      expect((err as FollowupHttpError).status).toBe(400);
    }

    const seIgnoresFilter = await buildSeLeadFollowupReport(se1, {
      period: 'daily',
      date: today,
      seEmails: seA2,
    });
    expect(seIgnoresFilter.leads.every((lead) => lead.ownerSeEmail.toLowerCase() === seA1.toLowerCase())).toBe(true);
  });

  test('PDF laporan SM memuat hasil follow-up tiap SE', () => {
    let html = '';
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        open: () => ({
          document: {
            open: () => {},
            write: (value: string) => {
              html = value;
            },
            close: () => {},
          },
        }),
      },
    });

    try {
      exportSmDailyReportPdf({
        projectName: 'Proyek',
        smName: 'Manager',
        smEmail: 'manager@example.com',
        dateLabel: '23 Desember 2026',
        smActivities: [],
        teamTotals: {
          totalSe: 2,
          checkedInCount: 0,
          totalGpsLogs: 0,
          totalCalls: 0,
          totalCanvassing: 0,
          totalContentPosted: 0,
          totalLeadsToday: 2,
          totalBookingsToday: 0,
        },
        seReports: [
          {
            seName: 'SE Satu',
            seEmail: 'se1@example.com',
            checkInAt: null,
            checkOutAt: null,
            gpsCount: 0,
            latestLocation: '',
            callCount: 0,
            canvassingContacts: 0,
            contentPosted: 0,
            leadsToday: 1,
            bookingsCount: 0,
            hambatanBantuan: '',
            details: {
              fieldLogs: [],
              dailyNotes: [],
              leads: [{
                fullName: 'Lead Satu',
                unitInterest: '-',
                source: '-',
                stage: 'CONTACTED',
                bantTotal: 8,
                createdAt: '2026-12-23T00:00:00Z',
              }],
              followups: [{
                leadName: 'Lead Satu',
                responseText: 'Hasil SE Satu',
                nextPlan: 'Rencana SE Satu',
                nextFollowupDate: '2026-12-24',
                createdAt: '2026-12-23T03:00:00Z',
                recordedBy: 'SE Satu',
              }],
            },
          },
          {
            seName: 'SE Dua',
            seEmail: 'se2@example.com',
            checkInAt: null,
            checkOutAt: null,
            gpsCount: 0,
            latestLocation: '',
            callCount: 0,
            canvassingContacts: 0,
            contentPosted: 0,
            leadsToday: 1,
            bookingsCount: 0,
            hambatanBantuan: '',
            details: {
              fieldLogs: [],
              dailyNotes: [],
              leads: [{
                fullName: 'Lead Dua',
                unitInterest: '-',
                source: '-',
                stage: 'CONTACTED',
                bantTotal: 7,
                createdAt: '2026-12-23T00:00:00Z',
              }],
              followups: [{
                leadName: 'Lead Dua',
                responseText: 'Hasil SE Dua',
                nextPlan: 'Rencana SE Dua',
                nextFollowupDate: '2026-12-25',
                createdAt: '2026-12-23T04:00:00Z',
                recordedBy: 'SM Manager',
              }],
            },
          },
        ],
      });

      expect(html).toContain('SE Satu');
      expect(html).toContain('SE Dua');
      expect(html).toContain('Hasil SE Satu');
      expect(html).toContain('Hasil SE Dua');
      expect(html).toContain('F. Hasil Follow-up Lead');
    } finally {
      if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
      else Reflect.deleteProperty(globalThis, 'window');
    }
  });

  test('edit hasil follow-up tercatat, isolasi SE, dan sinkron rencana terbaru', async () => {
    await ensureLeadFollowupsTable();
    const tenant = `fu-edit-${stamp}`;
    const seEmail = `se.edit.${stamp}@fu-edit.test`;
    const otherEmail = `se.other.${stamp}@fu-edit.test`;
    createdEmails.push(seEmail, otherEmail);
    await insertUser({ email: seEmail, name: 'SE Edit', role: 'SE', tenantId: tenant });
    await insertUser({ email: otherEmail, name: 'SE Other', role: 'SE', tenantId: tenant });
    const leadId = await insertLead({
      tenantId: tenant,
      seEmail,
      seName: 'SE Edit',
      phone: `0814${stamp}`.slice(0, 15),
      name: 'Lead Edit',
    });
    const se = actor(seEmail, 'SE Edit', 'SE', tenant);
    const other = actor(otherEmail, 'SE Other', 'SE', tenant);
    const firstDate = todayWib();
    const first = await createLeadFollowup(se, leadId, {
      responseText: 'Hasil awal',
      nextPlan: 'Rencana awal',
      nextFollowupDate: firstDate,
    });
    const second = await createLeadFollowup(se, leadId, {
      responseText: 'Hasil kedua',
      nextPlan: 'Rencana kedua',
      nextFollowupDate: firstDate,
    });

    const editedOld = await updateLeadFollowup(se, leadId, first.followup.id, {
      responseText: 'Hasil awal dikoreksi',
      nextPlan: 'Rencana lama dikoreksi',
      nextFollowupDate: firstDate,
    });
    expect(editedOld.followup.responseText).toBe('Hasil awal dikoreksi');
    expect(editedOld.lead.nextAction).toBe('Rencana kedua');

    const nextDate = firstDate;
    const editedLatest = await updateLeadFollowup(se, leadId, second.followup.id, {
      responseText: 'Hasil kedua dikoreksi',
      nextPlan: 'Rencana kedua dikoreksi',
      nextFollowupDate: nextDate,
    });
    expect(editedLatest.followup.responseText).toBe('Hasil kedua dikoreksi');
    expect(editedLatest.lead.nextAction).toBe('Rencana kedua dikoreksi');

    try {
      await updateLeadFollowup(other, leadId, second.followup.id, {
        responseText: 'Tidak boleh',
        nextPlan: 'Tidak boleh',
        nextFollowupDate: nextDate,
      });
      throw new Error('SE lain seharusnya 403');
    } catch (err) {
      expect(err).toBeInstanceOf(FollowupHttpError);
      expect((err as FollowupHttpError).status).toBe(403);
    }

    await sql`DELETE FROM sales_os.lead_followups WHERE tenant_id = ${tenant}`;
    await sql`DELETE FROM sales_os.pipeline_leads WHERE tenant_id = ${tenant}`;
  });
});
