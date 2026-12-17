-- Migration 0062: Fase 1 - Kejadian Generik booking_document_issued, Pemetaan Milestone Tenant,
-- Aturan Jadwal Pembayaran, Bookings Snapshot, Payment Schedules, & Platform Feature Flags.
-- Aman dijalankan ulang (idempotent).

CREATE SCHEMA IF NOT EXISTS sales_os;

-- 1. Pemetaan tahap pipeline tenant -> 5 milestone kanonik
CREATE TABLE IF NOT EXISTS sales_os.tenant_milestone_map (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  tenant_stage TEXT NOT NULL,
  stage_label TEXT NOT NULL DEFAULT '',
  canonical_milestone TEXT NOT NULL CHECK (
    canonical_milestone IN ('pra_booking', 'booking', 'proses_dp_kpr', 'akad_lunas', 'batal')
  ),
  display_order INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, tenant_stage)
);

-- 2. Konfigurasi templat dokumen pemesanan per tenant (generik, bukan hardcode SPKB)
CREATE TABLE IF NOT EXISTS sales_os.tenant_document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  template_code TEXT NOT NULL,
  template_name TEXT NOT NULL,
  trigger_event TEXT NOT NULL DEFAULT 'booking_document_issued',
  header_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  fields_config JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, template_code)
);

-- 3. Aturan jadwal pembayaran per tenant & metode pembayaran
CREATE TABLE IF NOT EXISTS sales_os.tenant_payment_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  rule_name TEXT NOT NULL DEFAULT '',
  schedule_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  reminder_days_before INTEGER[] NOT NULL DEFAULT ARRAY[7, 3, 1],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, payment_method)
);

-- 4. Snapshot Booking saat dokumen pemesanan terbit (booking_document_issued)
CREATE TABLE IF NOT EXISTS sales_os.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  lead_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  document_number TEXT NOT NULL,
  template_code TEXT NOT NULL DEFAULT 'BOOKING_DOC',
  unit_id TEXT,
  unit_code TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'KPR',
  tenor_months INTEGER,
  price_snapshot_idr BIGINT NOT NULL DEFAULT 0,
  buyer_name TEXT NOT NULL DEFAULT '',
  buyer_phone_e164 TEXT NOT NULL DEFAULT '',
  units_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  issued_by TEXT,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, document_id)
);

CREATE INDEX IF NOT EXISTS idx_bookings_tenant_project
  ON sales_os.bookings (tenant_id, project_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_lead
  ON sales_os.bookings (tenant_id, lead_id);
CREATE INDEX IF NOT EXISTS idx_bookings_phone
  ON sales_os.bookings (buyer_phone_e164)
  WHERE buyer_phone_e164 <> '';

-- 5. Jadwal pembayaran per booking
CREATE TABLE IF NOT EXISTS sales_os.payment_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  booking_id UUID NOT NULL REFERENCES sales_os.bookings(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL,
  item_code TEXT NOT NULL,
  item_label TEXT NOT NULL,
  sequence_no INTEGER NOT NULL DEFAULT 1,
  due_date DATE NOT NULL,
  amount_idr BIGINT NOT NULL DEFAULT 0 CHECK (amount_idr >= 0),
  paid_amount_idr BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount_idr >= 0),
  status TEXT NOT NULL DEFAULT 'MENUNGGU_PEMBAYARAN' CHECK (
    status IN (
      'MENUNGGU_PEMBAYARAN',
      'BUKTI_DIKIRIM',
      'TERVERIFIKASI',
      'TERLAMBAT',
      'PERLU_DICEK_ULANG'
    )
  ),
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  reject_reason TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, item_code)
);

CREATE INDEX IF NOT EXISTS idx_payment_schedules_booking
  ON sales_os.payment_schedules (booking_id, sequence_no);
CREATE INDEX IF NOT EXISTS idx_payment_schedules_tenant_status
  ON sales_os.payment_schedules (tenant_id, status, due_date);

-- 6. Bukti transfer opsional (dipakai di Fase 3/5, disiapkan skemanya di Fase 1)
CREATE TABLE IF NOT EXISTS sales_os.payment_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  schedule_id UUID NOT NULL REFERENCES sales_os.payment_schedules(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES sales_os.bookings(id) ON DELETE CASCADE,
  uploaded_by TEXT NOT NULL,
  file_data_url TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'ACCEPTED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Toggle fitur platform global untuk Superadmin TI (termasuk disable sementara Dashboard Bank)
CREATE TABLE IF NOT EXISTS sales_os.platform_feature_flags (
  feature_key TEXT PRIMARY KEY,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO sales_os.platform_feature_flags (feature_key, is_enabled, description, updated_by)
VALUES
  ('customer_portal', TRUE, 'Dashboard Pengguna (calon pembeli) & login OTP', 'system'),
  ('bank_dashboard', TRUE, 'Direktori Bank/BPR, pengajuan multi-bank, & Dashboard Bank', 'system')
ON CONFLICT (feature_key) DO NOTHING;

-- 8. RLS untuk tabel baru per tenant
DO $$
DECLARE
  tbl TEXT;
  target_tables TEXT[] := ARRAY[
    'tenant_milestone_map',
    'tenant_document_templates',
    'tenant_payment_rules',
    'bookings',
    'payment_schedules',
    'payment_proofs'
  ];
BEGIN
  FOREACH tbl IN ARRAY target_tables LOOP
    EXECUTE format('ALTER TABLE sales_os.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON sales_os.%I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON sales_os.%I USING (COALESCE(NULLIF(current_setting(''app.current_tenant_id'', true), ''''), tenant_id) = tenant_id) WITH CHECK (COALESCE(NULLIF(current_setting(''app.current_tenant_id'', true), ''''), tenant_id) = tenant_id)',
      tbl
    );
  END LOOP;
END $$;

-- 9. Backfill aman dokumen pemesanan yang sudah ISSUED di spkb_documents -> bookings
INSERT INTO sales_os.bookings (
  tenant_id, project_id, lead_id, document_id, document_number, template_code,
  unit_code, payment_method, tenor_months, price_snapshot_idr, buyer_name,
  buyer_phone_e164, units_snapshot, status, issued_at, issued_by
)
SELECT
  s.tenant_id,
  s.project_id,
  s.lead_id,
  s.id::text,
  s.spkb_number,
  'BOOKING_DOC',
  COALESCE(NULLIF(s.payload->>'blockUnit', ''), COALESCE(s.units_snapshot->0->>'unitCode', '')),
  UPPER(COALESCE(NULLIF(s.payment_method, ''), NULLIF(s.payload->>'paymentMethod', ''), 'KPR')),
  s.tenor_months,
  COALESCE(s.price_snapshot_idr, 0),
  COALESCE(s.payload->>'buyerName', ''),
  CASE
    WHEN regexp_replace(COALESCE(s.payload->>'buyerPhone', ''), '\D', '', 'g') ~ '^0'
      THEN '+62' || substring(regexp_replace(COALESCE(s.payload->>'buyerPhone', ''), '\D', '', 'g') from 2)
    WHEN regexp_replace(COALESCE(s.payload->>'buyerPhone', ''), '\D', '', 'g') ~ '^62'
      THEN '+' || regexp_replace(COALESCE(s.payload->>'buyerPhone', ''), '\D', '', 'g')
    WHEN regexp_replace(COALESCE(s.payload->>'buyerPhone', ''), '\D', '', 'g') <> ''
      THEN '+' || regexp_replace(COALESCE(s.payload->>'buyerPhone', ''), '\D', '', 'g')
    ELSE ''
  END,
  COALESCE(s.units_snapshot, '[]'::jsonb),
  'ACTIVE',
  COALESCE(s.issued_at, s.created_at, NOW()),
  s.issued_by
FROM sales_os.spkb_documents s
WHERE s.status = 'ISSUED'
ON CONFLICT (tenant_id, document_id) DO NOTHING;
