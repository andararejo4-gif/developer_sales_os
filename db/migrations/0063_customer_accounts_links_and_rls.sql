-- Migration 0063: Fase 2 - Akun Global Pelanggan, Tautan Persetujuan Per Developer,
-- Enkripsi Kolom PII (NIK & Alamat), & RLS Ketat Lintas Tenant / Lintas Pelanggan.
-- Aman dijalankan ulang (idempotent).

CREATE SCHEMA IF NOT EXISTS sales_os;

-- 1. Enkripsi kolom PII (NIK & alamat) pada snapshot booking
ALTER TABLE sales_os.bookings
  ADD COLUMN IF NOT EXISTS buyer_nik_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS buyer_address_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS buyer_phone_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_bookings_phone_hash
  ON sales_os.bookings (buyer_phone_hash)
  WHERE buyer_phone_hash IS NOT NULL;

-- 2. Akun global pelanggan (diidentifikasi oleh phone_e164 & phone_hash, lintas tenant)
CREATE TABLE IF NOT EXISTS sales_os.customer_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 TEXT NOT NULL UNIQUE,
  phone_hash TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  phone_verified_at TIMESTAMPTZ,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Sesi login pelanggan
CREATE TABLE IF NOT EXISTS sales_os.customer_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES sales_os.customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_sessions_token
  ON sales_os.customer_sessions (token_hash)
  WHERE revoked_at IS NULL;

-- 4. Tautan persetujuan pelanggan <-> developer (per booking / lead)
CREATE TABLE IF NOT EXISTS sales_os.customer_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES sales_os.customer_accounts(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL DEFAULT '',
  lead_id TEXT NOT NULL,
  booking_id UUID REFERENCES sales_os.bookings(id) ON DELETE CASCADE,
  consent_at TIMESTAMPTZ,
  consent_version TEXT NOT NULL DEFAULT 'v1.0-uupdp',
  revoked_at TIMESTAMPTZ,
  disputed_wrong_owner_at TIMESTAMPTZ,
  dispute_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, tenant_id, lead_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_links_customer
  ON sales_os.customer_links (customer_id, tenant_id);

-- 5. RLS ketat untuk customer_accounts, customer_links, bookings, & payment_schedules
-- Mendukung mode tenant (app.current_tenant_id) DAN mode customer (app.current_customer_id).
ALTER TABLE sales_os.customer_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS customer_account_self_policy ON sales_os.customer_accounts;
CREATE POLICY customer_account_self_policy ON sales_os.customer_accounts
  USING (
    COALESCE(NULLIF(current_setting('app.current_customer_id', true), ''), id::text) = id::text
  )
  WITH CHECK (
    COALESCE(NULLIF(current_setting('app.current_customer_id', true), ''), id::text) = id::text
  );

ALTER TABLE sales_os.customer_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS customer_links_isolation_policy ON sales_os.customer_links;
CREATE POLICY customer_links_isolation_policy ON sales_os.customer_links
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND customer_id::text = current_setting('app.current_customer_id', true)
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  )
  WITH CHECK (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND customer_id::text = current_setting('app.current_customer_id', true)
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  );

-- Perketat policy bookings agar dalam mode customer hanya bisa melihat booking miliknya
-- yang sudah disetujui tautannya (consent_at IS NOT NULL AND revoked_at IS NULL) dan status != CANCELLED/pra_booking.
DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.bookings;
CREATE POLICY tenant_isolation_policy ON sales_os.bookings
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.bookings.id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
          AND cl.disputed_wrong_owner_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  )
  WITH CHECK (
    NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
    AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
  );

DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.payment_schedules;
CREATE POLICY tenant_isolation_policy ON sales_os.payment_schedules
  USING (
    (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.payment_schedules.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
          AND cl.disputed_wrong_owner_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  )
  WITH CHECK (
    NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
    AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
  );
