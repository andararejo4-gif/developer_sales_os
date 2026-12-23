import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sql } from '../server/db';
import { exportSmDailyReportPdf, scopeSmDailyReportExport } from '../src/lib/exporters/daily-report-exporter';

describe('Daily Report SE/SM, Manual Activity, Photo & Coordinate Suite', () => {
  test('PDF displays lead updates as text rather than executable markup', () => {
    let html = '';
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        open: () => ({
          document: {
            open: () => {},
            write: (value: string) => { html = value; },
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
        dateLabel: '1 Desember 2026',
        smActivities: [],
        teamTotals: {
          totalSe: 1,
          checkedInCount: 0,
          totalGpsLogs: 0,
          totalCalls: 0,
          totalCanvassing: 0,
          totalContentPosted: 0,
          totalLeadsToday: 1,
          totalBookingsToday: 0,
        },
        seReports: [{
          seName: 'Sales',
          seEmail: 'sales@example.com',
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
            manualActivities: [],
            leads: [{
              fullName: 'Prospek',
              unitInterest: '-',
              source: '-',
              stage: '-',
              bantTotal: 0,
              createdAt: '2026-12-01T00:00:00Z',
              updates: [
                { createdAt: '2026-12-01T00:00:00Z', summary: '<img src=x onerror=alert(1)> & "catatan"' },
                { createdAt: '2026-12-01T01:00:00Z', summary: 'Update berikutnya' },
              ],
            }],
          },
        }],
      });

      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;catatan&quot;');
      expect(html).not.toContain('<img src=x onerror=alert(1)>');
      expect(html).toMatch(/&quot;catatan&quot;<br\/>\[[^\]]+\] Update berikutnya/);
    } finally {
      if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
      else Reflect.deleteProperty(globalThis, 'window');
    }
  });

  test('Database supports daily_manual_activities table with Lainnya custom category', async () => {
    const id = crypto.randomUUID();
    const tenantId = `uat-manual-${Date.now()}`;
    const email = `se-manual-${Date.now()}@test.local`;

    await sql`
      INSERT INTO sales_os.daily_manual_activities (
        id, tenant_id, user_email, user_name, user_role, activity_date, category, activity_note
      ) VALUES (
        ${id}::uuid, ${tenantId}, ${email}, 'SE Manual Test', 'SE', '2026-11-27'::date,
        'Lainnya: Antar Berkas Notaris', 'Mengantar berkas akad PPJB ke kantor notaris'
      )
    `;

    const rows = await sql`
      SELECT id, category, activity_note
      FROM sales_os.daily_manual_activities
      WHERE id = ${id}::uuid AND tenant_id = ${tenantId} AND LOWER(user_email) = LOWER(${email})
    `;
    expect(rows.length).toBe(1);
    expect(String(rows[0].category)).toBe('Lainnya: Antar Berkas Notaris');
    expect(String(rows[0].activity_note)).toContain('akad PPJB');

    await sql`DELETE FROM sales_os.daily_manual_activities WHERE id = ${id}::uuid`;
  });

  test('Backend /api/se/daily-report isolates SQL queries to user.email and omits smSummary', () => {
    const serverSrc = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');
    expect(serverSrc).toContain("pathname === '/api/se/daily-report'");
    expect(serverSrc).toContain('const restrictToSelfSe = isSeEndpoint && user.role === \'SE\';');
    expect(serverSrc).toContain('...(isSeEndpoint');
    expect(serverSrc).toContain('photo_data_url');
  });

  test('Exporter separates reportMode "se" from SM and renders photo + coordinates', () => {
    const expSrc = readFileSync(join(process.cwd(), 'src', 'lib', 'exporters', 'daily-report-exporter.ts'), 'utf8');
    expect(expSrc).toContain("const isSeOnly = params.reportMode === 'se';");
    expect(expSrc).toContain('LAPORAN HARIAN SALES EXECUTIVE (DETAIL AKTIVITAS)');
    expect(expSrc).toContain('l.photoDataUrl');
    expect(expSrc).toContain('Koordinat:');
    expect(expSrc).toContain('Catatan Aktivitas Harian Kantor / Non-Lead');
  });

  test('Daily report lead detail includes complete Andara-style columns', () => {
    const expSrc = readFileSync(join(process.cwd(), 'src', 'lib', 'exporters', 'daily-report-exporter.ts'), 'utf8');
    for (const header of [
      'Waktu (WIB)',
      'Peran',
      'ID Staf',
      'Nama Staf',
      'Nama Prospek',
      'No. Telepon',
      'Alamat',
      'Sumber Lead',
      'Status Pipeline',
      'Pemilik',
      'Proyek',
      'Unit',
      'Cara Pembayaran',
      'Catatan',
      'Rencana Tindak Lanjut',
      'Tgl Tindak Lanjut',
      'Kanal Posting',
      'Link Posting',
      'Update 1',
      'Update 2',
    ]) {
      expect(expSrc).toContain(header);
    }
    const serverSrc = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');
    expect(serverSrc).toContain('l.phone_wa');
    expect(serverSrc).toContain('l.domicile');
    expect(serverSrc).toContain('l.payment_scheme');
    expect(serverSrc).toContain('l.sales_notes');
    expect(serverSrc).toContain('l.next_action');
    expect(serverSrc).toContain('l.next_action_date');
    expect(serverSrc).toContain('ownLeads');
    expect(serverSrc).toContain('se_content_slots');
  });

  test('Export SM pilih SE hanya memuat SE terpilih dan totalnya', () => {
    const rows = [
      {
        seName: 'SE Satu',
        seEmail: 'se1@example.com',
        checkInAt: '2026-12-23T01:00:00.000Z',
        checkOutAt: null,
        gpsCount: 2,
        latestLocation: 'A',
        callCount: 3,
        canvassingContacts: 1,
        contentPosted: 1,
        leadsToday: 4,
        bookingsCount: 1,
        hambatanBantuan: '',
      },
      {
        seName: 'SE Dua',
        seEmail: 'se2@example.com',
        checkInAt: null,
        checkOutAt: null,
        gpsCount: 5,
        latestLocation: 'B',
        callCount: 7,
        canvassingContacts: 2,
        contentPosted: 0,
        leadsToday: 1,
        bookingsCount: 0,
        hambatanBantuan: '',
      },
    ];
    const all = scopeSmDailyReportExport(rows, null);
    expect(all.seReports).toHaveLength(2);
    expect(all.teamTotals.totalSe).toBe(2);
    expect(all.teamTotals.totalCalls).toBe(10);

    const picked = scopeSmDailyReportExport(rows, ['se1@example.com']);
    expect(picked.seReports.map((row) => row.seEmail)).toEqual(['se1@example.com']);
    expect(picked.teamTotals.totalSe).toBe(1);
    expect(picked.teamTotals.checkedInCount).toBe(1);
    expect(picked.teamTotals.totalGpsLogs).toBe(2);
    expect(picked.teamTotals.totalCalls).toBe(3);
    expect(picked.teamTotals.totalLeadsToday).toBe(4);
  });
});
