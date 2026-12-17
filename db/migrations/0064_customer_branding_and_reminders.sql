-- Migration 0064: Fase 3 - Branding Developer Dashboard Pembeli, Pengingat In-App, & RLS Bukti Transfer Pelanggan.
-- Aman dijalankan ulang (idempotent).

CREATE SCHEMA IF NOT EXISTS sales_os;

-- 1. Konfigurasi branding developer untuk Dashboard Pengguna
CREATE TABLE IF NOT EXISTS sales_os.tenant_branding (
  tenant_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#B45309',
  support_phone TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Pengingat & notifikasi in-app (H-7, H-3, H-1, status bayar, jadwal akad)
CREATE TABLE IF NOT EXISTS sales_os.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  booking_id UUID NOT NULL REFERENCES sales_os.bookings(id) ON DELETE CASCADE,
  schedule_id UUID REFERENCES sales_os.payment_schedules(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES sales_os.customer_accounts(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  due_date DATE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, schedule_id, reminder_type)
);

CREATE INDEX IF NOT EXISTS idx_reminders_customer
  ON sales_os.reminders (customer_id, is_read, created_at DESC);

-- 3. Izinkan pelanggan mengunggah & membaca bukti bayar miliknya sendiri via RLS
DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.payment_proofs;
CREATE POLICY tenant_isolation_policy ON sales_os.payment_proofs
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.payment_proofs.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  )
  WITH CHECK (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.payment_proofs.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  );
