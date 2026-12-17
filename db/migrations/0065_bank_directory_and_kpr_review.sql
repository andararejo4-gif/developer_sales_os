-- Migration 0065: Fase 4 - Direktori Bank/BPR Global, Akun Bank, Multi-Bank KPR,
-- Persetujuan Pembeli Per Bank, Berbagi Dokumen KPR Terbatas + Watermark, & Audit Log Akses.
-- Aman dijalankan ulang (idempotent).

CREATE SCHEMA IF NOT EXISTS sales_os;

-- 1. Direktori Bank/BPR Global (terbuka ke semua tenant hanya info publik)
CREATE TABLE IF NOT EXISTS sales_os.banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  bank_type TEXT NOT NULL DEFAULT 'BANK_UMUM' CHECK (bank_type IN ('BANK_UMUM', 'BANK_SYARIAH', 'BPR')),
  service_areas JSONB NOT NULL DEFAULT '["Nasional"]'::jsonb,
  kpr_products JSONB NOT NULL DEFAULT '["KPR Komersial", "KPR Subsidi FLPP"]'::jsonb,
  required_doc_types JSONB NOT NULL DEFAULT '["KTP", "KK", "NPWP", "SLIP_GAJI", "REKENING_KORAN", "SPKB"]'::jsonb,
  avg_response_hours INTEGER DEFAULT 24,
  verification_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'SUSPENDED')),
  is_accepting_submissions BOOLEAN NOT NULL DEFAULT TRUE,
  official_contact TEXT NOT NULL DEFAULT '',
  license_number TEXT NOT NULL DEFAULT '',
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Pemetaan user ke bank (bank_staff, bank_admin)
CREATE TABLE IF NOT EXISTS sales_os.bank_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('BANK_STAFF', 'BANK_ADMIN')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_users_bank ON sales_os.bank_users (bank_id, is_active);

-- 3. Syarat dokumen KPR spesifik per bank
CREATE TABLE IF NOT EXISTS sales_os.bank_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE (bank_id, doc_type)
);

-- 4. Daftar blokir tenant oleh bank (tercatat audit, dapat ditinjau Superadmin TI)
CREATE TABLE IF NOT EXISTS sales_os.bank_tenant_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  blocked_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bank_id, tenant_id)
);

-- 5. Preferensi favorit bank per tenant (hanya kenyamanan UI, bukan gerbang izin)
CREATE TABLE IF NOT EXISTS sales_os.tenant_bank_preferences (
  tenant_id TEXT NOT NULL,
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE CASCADE,
  is_favorite BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, bank_id)
);

-- 6. Konfigurasi tipe berkas vault yang dianggap Dokumen KPR per tenant
CREATE TABLE IF NOT EXISTS sales_os.tenant_kpr_document_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  is_kpr_doc BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, doc_type)
);

-- 7. Pengajuan KPR Multi-Bank (terpisah per bank agar bank X tidak melihat pengajuan bank Y)
CREATE TABLE IF NOT EXISTS sales_os.kpr_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  booking_id UUID NOT NULL REFERENCES sales_os.bookings(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL,
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE RESTRICT,
  applicant_name TEXT NOT NULL DEFAULT '',
  unit_code TEXT NOT NULL DEFAULT '',
  plafond_idr BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'MENUNGGU_PERSETUJUAN_PEMBELI' CHECK (
    status IN (
      'MENUNGGU_PERSETUJUAN_PEMBELI',
      'DIAJUKAN',
      'DALAM_REVIEW_BANK',
      'PERLU_REVISI',
      'DISETUJUI',
      'DITOLAK',
      'DITUTUP'
    )
  ),
  bank_stage TEXT NOT NULL DEFAULT 'Tahap KPR',
  bank_stage_updated_by TEXT,
  bank_stage_updated_at TIMESTAMPTZ,
  customer_consent_at TIMESTAMPTZ,
  submitted_by TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bank_rejection_reason TEXT,
  is_selected_by_customer BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, bank_id)
);

CREATE INDEX IF NOT EXISTS idx_kpr_apps_bank ON sales_os.kpr_applications (bank_id, status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_kpr_apps_tenant ON sales_os.kpr_applications (tenant_id, project_id, submitted_at DESC);

-- 8. Berbagi dokumen KPR terbatas ke bank (signed URL berlaku 30 hari / 1 bulan)
CREATE TABLE IF NOT EXISTS sales_os.kpr_document_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kpr_application_id UUID NOT NULL REFERENCES sales_os.kpr_applications(id) ON DELETE CASCADE,
  vault_document_id UUID NOT NULL REFERENCES sales_os.vault_documents(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  signed_token TEXT NOT NULL UNIQUE,
  consent_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (kpr_application_id, vault_document_id)
);

-- 9. Review Lapis 2 oleh Bank per dokumen
CREATE TABLE IF NOT EXISTS sales_os.kpr_document_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_id UUID NOT NULL REFERENCES sales_os.kpr_document_shares(id) ON DELETE CASCADE,
  kpr_application_id UUID NOT NULL REFERENCES sales_os.kpr_applications(id) ON DELETE CASCADE,
  bank_id UUID NOT NULL REFERENCES sales_os.banks(id) ON DELETE CASCADE,
  bank_user_email TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('DITERIMA', 'DITOLAK', 'MINTA_REVISI')),
  notes TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Audit log akses dokumen & aksi bank (append-only)
CREATE TABLE IF NOT EXISTS sales_os.bank_access_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id UUID,
  tenant_id TEXT,
  kpr_application_id UUID,
  vault_document_id UUID,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. RLS ketat untuk Bank (app.current_bank_id) & Tenant (app.current_tenant_id) & Customer (app.current_customer_id)
ALTER TABLE sales_os.kpr_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS kpr_apps_isolation_policy ON sales_os.kpr_applications;
CREATE POLICY kpr_apps_isolation_policy ON sales_os.kpr_applications
  USING (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
      AND customer_consent_at IS NOT NULL
    )
    OR (
      NULLIF(current_setting('app.current_customer_id', true), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM sales_os.customer_links cl
        WHERE cl.booking_id = sales_os.kpr_applications.booking_id
          AND cl.customer_id::text = current_setting('app.current_customer_id', true)
          AND cl.consent_at IS NOT NULL
          AND cl.revoked_at IS NULL
      )
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND NULLIF(current_setting('app.current_customer_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  );

ALTER TABLE sales_os.kpr_document_shares ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS kpr_shares_isolation_policy ON sales_os.kpr_document_shares;
CREATE POLICY kpr_shares_isolation_policy ON sales_os.kpr_document_shares
  USING (
    (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NOT NULL
      AND bank_id::text = current_setting('app.current_bank_id', true)
      AND consent_at IS NOT NULL
      AND revoked_at IS NULL
      AND expires_at > NOW()
    )
    OR (
      NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
      AND COALESCE(NULLIF(current_setting('app.current_tenant_id', true), ''), tenant_id) = tenant_id
    )
  );

ALTER TABLE sales_os.kpr_document_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS kpr_reviews_isolation_policy ON sales_os.kpr_document_reviews;
CREATE POLICY kpr_reviews_isolation_policy ON sales_os.kpr_document_reviews
  USING (
    NULLIF(current_setting('app.current_bank_id', true), '') IS NULL
    OR bank_id::text = current_setting('app.current_bank_id', true)
  );

-- 12. Seed 2 contoh bank terverifikasi agar direktori & pengajuan multi-bank langsung bisa diuji
INSERT INTO sales_os.banks (
  bank_code, name, bank_type, service_areas, kpr_products, required_doc_types,
  avg_response_hours, verification_status, is_accepting_submissions, official_contact, license_number, verified_by, verified_at
) VALUES
  (
    'BANK_DEMO_SYARIAH',
    'Bank Syariah Nusantara (Demo)',
    'BANK_SYARIAH',
    '["Jawa Tengah", "DIY", "Jawa Timur", "Nasional"]'::jsonb,
    '["KPR Syariah Griya", "KPR Subsidi FLPP"]'::jsonb,
    '["KTP", "KK", "NPWP", "SLIP_GAJI", "REKENING_KORAN", "SPKB"]'::jsonb,
    24,
    'VERIFIED',
    TRUE,
    'kpr-syariah@bankdemo.example',
    'OJK-DEMO-001',
    'system',
    NOW()
  ),
  (
    'BPR_MITRA_JATENG',
    'BPR Mitra Sejahtera (Demo)',
    'BPR',
    '["Solo Raya", "Sukoharjo", "Klaten", "Jawa Tengah"]'::jsonb,
    '["KPR Mikro Griya", "Kredit Konstruksi Konsumen"]'::jsonb,
    '["KTP", "KK", "SLIP_GAJI", "REKENING_KORAN", "SPKB"]'::jsonb,
    18,
    'VERIFIED',
    TRUE,
    'kredit@bprdemo.example',
    'OJK-DEMO-002',
    'system',
    NOW()
  )
ON CONFLICT (bank_code) DO NOTHING;

-- Seed bank_requirements untuk kedua bank demo
INSERT INTO sales_os.bank_requirements (bank_id, doc_type, is_required, notes)
SELECT b.id, req.doc_type, TRUE, 'Syarat standar KPR'
FROM sales_os.banks b
CROSS JOIN (VALUES ('KTP'), ('KK'), ('NPWP'), ('SLIP_GAJI'), ('REKENING_KORAN'), ('SPKB')) AS req(doc_type)
WHERE b.bank_code = 'BANK_DEMO_SYARIAH'
ON CONFLICT (bank_id, doc_type) DO NOTHING;

INSERT INTO sales_os.bank_requirements (bank_id, doc_type, is_required, notes)
SELECT b.id, req.doc_type, TRUE, 'Syarat standar BPR'
FROM sales_os.banks b
CROSS JOIN (VALUES ('KTP'), ('KK'), ('SLIP_GAJI'), ('REKENING_KORAN'), ('SPKB')) AS req(doc_type)
WHERE b.bank_code = 'BPR_MITRA_JATENG'
ON CONFLICT (bank_id, doc_type) DO NOTHING;

-- Seed pemetaan akun bank_admin demo ke Bank Syariah Nusantara (Demo)
INSERT INTO sales_os.bank_users (bank_id, user_email, role, is_active)
SELECT id, 'bank.admin@bankdemo.example', 'BANK_ADMIN', TRUE
FROM sales_os.banks WHERE bank_code = 'BANK_DEMO_SYARIAH'
ON CONFLICT (user_email) DO NOTHING;

INSERT INTO sales_os.bank_users (bank_id, user_email, role, is_active)
SELECT id, 'bank.staff@bankdemo.example', 'BANK_STAFF', TRUE
FROM sales_os.banks WHERE bank_code = 'BANK_DEMO_SYARIAH'
ON CONFLICT (user_email) DO NOTHING;
