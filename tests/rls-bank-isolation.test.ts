import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import crypto from 'node:crypto';
import { sql } from '../server/db';

const TEST_ROLE = 'dsos_rls_bank_test_role';
const TENANT_A = 'rls_bank_tenant_a';

describe('Fase 4: RLS Isolasi Bank/BPR & Multi-Bank KPR (PostgreSQL)', () => {
  const bankXId = crypto.randomUUID();
  const bankYId = crypto.randomUUID();
  const bookingId = crypto.randomUUID();
  const appXId = crypto.randomUUID();
  const appYId = crypto.randomUUID();
  const appUnconsentedId = crypto.randomUUID();

  beforeAll(async () => {
    await sql.unsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${TEST_ROLE}') THEN
          CREATE ROLE ${TEST_ROLE} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        END IF;
      END $$;
      GRANT USAGE ON SCHEMA sales_os TO ${TEST_ROLE};
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA sales_os TO ${TEST_ROLE};
    `);

    await sql`
      INSERT INTO sales_os.banks (id, bank_code, name, bank_type, verification_status, is_accepting_submissions)
      VALUES
        (${bankXId}::uuid, 'RLS_TEST_BANK_X', 'Bank Test X', 'BANK_UMUM', 'VERIFIED', TRUE),
        (${bankYId}::uuid, 'RLS_TEST_BANK_Y', 'Bank Test Y', 'BPR', 'VERIFIED', TRUE)
      ON CONFLICT (bank_code) DO NOTHING
    `;

    await sql`
      INSERT INTO sales_os.bookings (
        id, tenant_id, project_id, lead_id, document_id, document_number,
        unit_code, payment_method, price_snapshot_idr, buyer_name, buyer_phone_e164, status
      ) VALUES (
        ${bookingId}::uuid, ${TENANT_A}, 'proj-bank-test', 'lead-bank-1', 'doc-bank-1', 'DOC-BK-001',
        'A-01', 'KPR', 500000000, 'Pemohon Multi Bank', '+6281234567890', 'ACTIVE'
      )
      ON CONFLICT (tenant_id, document_id) DO NOTHING
    `;

    // Pemohon yang sama diajukan paralel ke Bank X (sudah disetujui pembeli) & Bank Y (sudah disetujui)
    // + satu pengajuan ke Bank X yang BELUM disetujui pembeli
    const booking2Id = crypto.randomUUID();
    await sql`
      INSERT INTO sales_os.bookings (
        id, tenant_id, project_id, lead_id, document_id, document_number,
        unit_code, payment_method, price_snapshot_idr, buyer_name, buyer_phone_e164, status
      ) VALUES (
        ${booking2Id}::uuid, ${TENANT_A}, 'proj-bank-test', 'lead-bank-2', 'doc-bank-2', 'DOC-BK-002',
        'A-02', 'KPR', 500000000, 'Pemohon Belum Setuju', '+6281234567891', 'ACTIVE'
      )
      ON CONFLICT (tenant_id, document_id) DO NOTHING
    `;

    await sql`
      INSERT INTO sales_os.kpr_applications (
        id, tenant_id, project_id, booking_id, lead_id, bank_id, applicant_name, unit_code, plafond_idr, status, customer_consent_at, submitted_by
      ) VALUES
        (${appXId}::uuid, ${TENANT_A}, 'proj-bank-test', ${bookingId}::uuid, 'lead-bank-1', ${bankXId}::uuid, 'Pemohon Multi Bank', 'A-01', 450000000, 'DIAJUKAN', NOW(), 'admin@test'),
        (${appYId}::uuid, ${TENANT_A}, 'proj-bank-test', ${bookingId}::uuid, 'lead-bank-1', ${bankYId}::uuid, 'Pemohon Multi Bank', 'A-01', 450000000, 'DIAJUKAN', NOW(), 'admin@test'),
        (${appUnconsentedId}::uuid, ${TENANT_A}, 'proj-bank-test', ${booking2Id}::uuid, 'lead-bank-2', ${bankXId}::uuid, 'Pemohon Belum Setuju', 'A-02', 450000000, 'MENUNGGU_PERSETUJUAN_PEMBELI', NULL, 'admin@test')
      ON CONFLICT (booking_id, bank_id) DO NOTHING
    `;
  });

  afterAll(async () => {
    await sql`DELETE FROM sales_os.kpr_applications WHERE tenant_id = ${TENANT_A}`;
    await sql`DELETE FROM sales_os.bookings WHERE tenant_id = ${TENANT_A}`;
    await sql`DELETE FROM sales_os.banks WHERE id IN (${bankXId}::uuid, ${bankYId}::uuid)`;
    await sql.unsafe(`
      REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA sales_os FROM ${TEST_ROLE};
      REVOKE USAGE ON SCHEMA sales_os FROM ${TEST_ROLE};
      DROP ROLE IF EXISTS ${TEST_ROLE};
    `);
  });

  test('Bank X hanya melihat pengajuan ke Bank X yang sudah disetujui pembeli, tidak melihat Bank Y', async () => {
    const rows = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      await tx.unsafe(`SELECT set_config('app.current_bank_id', $1, true)`, [bankXId]);
      return await tx`SELECT id, bank_id FROM sales_os.kpr_applications WHERE tenant_id = ${TENANT_A}`;
    });

    expect(rows.map((r) => String(r.id))).toEqual([appXId]);
  });

  test('Bank Y tidak dapat melihat pengajuan Bank X untuk pemohon yang sama', async () => {
    const rows = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      await tx.unsafe(`SELECT set_config('app.current_bank_id', $1, true)`, [bankYId]);
      return await tx`SELECT id, bank_id FROM sales_os.kpr_applications WHERE tenant_id = ${TENANT_A}`;
    });

    expect(rows.map((r) => String(r.id))).toEqual([appYId]);
  });

  test('RLS fail-closed: tanpa setting role non-superuser tidak melihat baris apa pun', async () => {
    const rows = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      return await tx`SELECT id FROM sales_os.kpr_applications WHERE tenant_id = ${TENANT_A}`;
    });
    expect(rows).toHaveLength(0);
  });

  test('Mode tenant eksplisit hanya melihat tenant yang diset dan tidak bocor lintas tenant', async () => {
    const rows = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      await tx.unsafe(`SELECT set_config('app.current_tenant_id', $1, true)`, [TENANT_A]);
      return await tx`SELECT id FROM sales_os.kpr_applications WHERE tenant_id = ${TENANT_A}`;
    });
    expect(new Set(rows.map((r) => String(r.id)))).toEqual(new Set([appXId, appYId, appUnconsentedId]));

    const other = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      await tx.unsafe(`SELECT set_config('app.current_tenant_id', $1, true)`, ['rls_bank_tenant_other']);
      return await tx`SELECT id FROM sales_os.kpr_applications WHERE tenant_id = ${TENANT_A}`;
    });
    expect(other).toHaveLength(0);
  });

  test('Seed bank demo dari 0065 sudah dibersihkan oleh 0068', async () => {
    const rows = await sql`
      SELECT bank_code FROM sales_os.banks
      WHERE bank_code IN ('BANK_DEMO_SYARIAH', 'BPR_MITRA_JATENG')
    `;
    expect(rows).toHaveLength(0);
  });
});
