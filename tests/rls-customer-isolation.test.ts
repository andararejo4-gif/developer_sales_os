import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import crypto from 'node:crypto';
import { sql } from '../server/db';

const TEST_ROLE = 'dsos_rls_test_role';
const TENANT_A = 'rls_test_tenant_a';
const TENANT_B = 'rls_test_tenant_b';

describe('Fase 2: RLS Isolasi Lintas Tenant & Lintas Pelanggan (PostgreSQL)', () => {
  const customerAId = crypto.randomUUID();
  const customerBId = crypto.randomUUID();
  const bookingAId = crypto.randomUUID();
  const bookingBId = crypto.randomUUID();
  const bookingPendingConsentId = crypto.randomUUID();
  const scheduleAId = crypto.randomUUID();
  const scheduleBId = crypto.randomUUID();

  beforeAll(async () => {
    // 1. Buat role non-superuser sementara dengan NOBYPASSRLS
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

    // 2. Seed data uji terisolasi (2 tenant, 2 customer, 3 booking)
    await sql`
      INSERT INTO sales_os.customer_accounts (id, phone_e164, phone_hash, display_name)
      VALUES
        (${customerAId}::uuid, '+6281111100001', ${crypto.createHash('sha256').update('+6281111100001').digest('hex')}, 'Pembeli A'),
        (${customerBId}::uuid, '+6281111100002', ${crypto.createHash('sha256').update('+6281111100002').digest('hex')}, 'Pembeli B')
      ON CONFLICT (phone_e164) DO NOTHING
    `;

    await sql`
      INSERT INTO sales_os.bookings (
        id, tenant_id, project_id, lead_id, document_id, document_number,
        unit_code, payment_method, price_snapshot_idr, buyer_name, buyer_phone_e164, status
      ) VALUES
        (${bookingAId}::uuid, ${TENANT_A}, 'proj-a', 'lead-a1', 'doc-a1', 'DOC-A-001', 'A-01', 'KPR', 500000000, 'Pembeli A', '+6281111100001', 'ACTIVE'),
        (${bookingPendingConsentId}::uuid, ${TENANT_B}, 'proj-b', 'lead-a2', 'doc-a2', 'DOC-B-002', 'B-02', 'CASH_KERAS', 400000000, 'Pembeli A', '+6281111100001', 'ACTIVE'),
        (${bookingBId}::uuid, ${TENANT_B}, 'proj-b', 'lead-b1', 'doc-b1', 'DOC-B-001', 'B-01', 'KPR', 600000000, 'Pembeli B', '+6281111100002', 'ACTIVE')
      ON CONFLICT (tenant_id, document_id) DO NOTHING
    `;

    await sql`
      INSERT INTO sales_os.payment_schedules (
        id, tenant_id, project_id, booking_id, lead_id, item_code, item_label, sequence_no, due_date, amount_idr
      ) VALUES
        (${scheduleAId}::uuid, ${TENANT_A}, 'proj-a', ${bookingAId}::uuid, 'lead-a1', 'BOOKING_FEE', 'Booking Fee A', 1, '2026-12-20', 5000000),
        (${scheduleBId}::uuid, ${TENANT_B}, 'proj-b', ${bookingBId}::uuid, 'lead-b1', 'BOOKING_FEE', 'Booking Fee B', 1, '2026-12-20', 5000000)
      ON CONFLICT (booking_id, item_code) DO NOTHING
    `;

    // Customer A menyetujui Tenant A, namun BELUM menyetujui Tenant B
    await sql`
      INSERT INTO sales_os.customer_links (customer_id, tenant_id, project_id, lead_id, booking_id, consent_at)
      VALUES
        (${customerAId}::uuid, ${TENANT_A}, 'proj-a', 'lead-a1', ${bookingAId}::uuid, NOW()),
        (${customerAId}::uuid, ${TENANT_B}, 'proj-b', 'lead-a2', ${bookingPendingConsentId}::uuid, NULL),
        (${customerBId}::uuid, ${TENANT_B}, 'proj-b', 'lead-b1', ${bookingBId}::uuid, NOW())
      ON CONFLICT (customer_id, tenant_id, lead_id) DO NOTHING
    `;
  });

  afterAll(async () => {
    // Hapus data uji & hapus role sementara sesuai persetujuan user
    await sql`DELETE FROM sales_os.customer_links WHERE tenant_id IN (${TENANT_A}, ${TENANT_B})`;
    await sql`DELETE FROM sales_os.payment_schedules WHERE tenant_id IN (${TENANT_A}, ${TENANT_B})`;
    await sql`DELETE FROM sales_os.bookings WHERE tenant_id IN (${TENANT_A}, ${TENANT_B})`;
    await sql`DELETE FROM sales_os.customer_accounts WHERE id IN (${customerAId}::uuid, ${customerBId}::uuid)`;
    await sql.unsafe(`
      REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA sales_os FROM ${TEST_ROLE};
      REVOKE USAGE ON SCHEMA sales_os FROM ${TEST_ROLE};
      DROP ROLE IF EXISTS ${TEST_ROLE};
    `);
  });

  test('Pelanggan A hanya melihat data miliknya yang sudah disetujui, tidak melihat Pelanggan B atau tautan belum disetujui', async () => {
    const result = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      await tx.unsafe(`SELECT set_config('app.current_customer_id', $1, true)`, [customerAId]);

      const accounts = await tx`SELECT id FROM sales_os.customer_accounts`;
      const bookings = await tx`SELECT id, document_number FROM sales_os.bookings`;
      const schedules = await tx`SELECT id FROM sales_os.payment_schedules`;
      return { accounts, bookings, schedules };
    });

    expect(result.accounts.map((r) => String(r.id))).toEqual([customerAId]);
    // Hanya bookingAId (disetujui), bukan bookingPendingConsentId (belum disetujui) atau bookingBId (milik B)
    expect(result.bookings.map((r) => String(r.id))).toEqual([bookingAId]);
    expect(result.schedules.map((r) => String(r.id))).toEqual([scheduleAId]);
  });

  test('Tenant A tidak dapat membaca bookings dan payment_schedules milik Tenant B', async () => {
    const result = await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${TEST_ROLE}`);
      await tx.unsafe(`SELECT set_config('app.current_tenant_id', $1, true)`, [TENANT_A]);

      const bookings = await tx`SELECT id, tenant_id FROM sales_os.bookings WHERE tenant_id IN (${TENANT_A}, ${TENANT_B})`;
      const schedules = await tx`SELECT id, tenant_id FROM sales_os.payment_schedules WHERE tenant_id IN (${TENANT_A}, ${TENANT_B})`;
      return { bookings, schedules };
    });

    expect(result.bookings.map((r) => String(r.tenant_id))).toEqual([TENANT_A]);
    expect(result.schedules.map((r) => String(r.tenant_id))).toEqual([TENANT_A]);
  });
});
