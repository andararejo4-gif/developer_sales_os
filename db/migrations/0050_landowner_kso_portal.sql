-- 0050: Modul M20 - Landowner KSO Portal & Transparency Dashboard (F125 - F132)

CREATE TABLE IF NOT EXISTS sales_os.kso_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  landowner_user_id TEXT NULL,
  landowner_email TEXT NOT NULL,
  landowner_name TEXT NOT NULL DEFAULT 'Pemilik Lahan KSO',
  scheme_type TEXT NOT NULL CHECK (scheme_type IN ('REV_SHARE_GROSS', 'REV_SHARE_NET', 'UNIT_SPLIT', 'PER_UNIT_RELEASE')),
  share_percentage NUMERIC(6,2) NOT NULL DEFAULT 35.00,
  agreed_land_price_per_sqm BIGINT NOT NULL DEFAULT 0,
  deduction_rules JSONB NOT NULL DEFAULT '{"ppn_pct":0,"pph_final_pct":2.5,"agent_commission_pct":2.5,"marketing_fee_pct":2.0}'::jsonb,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DRAFT', 'CLOSED')),
  notes TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, project_id, landowner_email)
);

CREATE INDEX IF NOT EXISTS idx_kso_agreements_landowner
  ON sales_os.kso_agreements (tenant_id, LOWER(landowner_email), status);

CREATE TABLE IF NOT EXISTS sales_os.kso_unit_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  agreement_id UUID NOT NULL REFERENCES sales_os.kso_agreements(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  allocation_owner TEXT NOT NULL DEFAULT 'DEVELOPER' CHECK (allocation_owner IN ('DEVELOPER', 'LANDOWNER')),
  land_area_sqm NUMERIC(10,2) NOT NULL DEFAULT 0,
  agreed_land_price BIGINT NOT NULL DEFAULT 0,
  calculated_share_amount BIGINT NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agreement_id, unit_code)
);

CREATE TABLE IF NOT EXISTS sales_os.kso_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  agreement_id UUID NOT NULL REFERENCES sales_os.kso_agreements(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL,
  unit_code TEXT NOT NULL DEFAULT '-',
  payment_milestone TEXT NOT NULL CHECK (payment_milestone IN ('BOOKING', 'DP', 'KPR_DISBURSEMENT', 'CASH_TERMIN')),
  gross_inflow BIGINT NOT NULL DEFAULT 0,
  deductions_total BIGINT NOT NULL DEFAULT 0,
  landowner_net_entitlement BIGINT NOT NULL DEFAULT 0,
  disbursement_status TEXT NOT NULL DEFAULT 'ESCROW' CHECK (disbursement_status IN ('ESCROW', 'PAID')),
  transfer_receipt_url TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  paid_at TIMESTAMPTZ NULL,
  recorded_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kso_settlements_agreement
  ON sales_os.kso_settlements (agreement_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sales_os.kso_legal_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  milestone_code TEXT NOT NULL CHECK (milestone_code IN ('KKPR', 'PBG', 'SPLIT_SHGB', 'AJB', 'KSO_AKTA', 'BAST_LAHAN', 'PETA_BIDANG')),
  title TEXT NOT NULL,
  target_date DATE NULL,
  completed_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'VERIFIED')),
  document_url TEXT DEFAULT '',
  document_name TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, project_id, milestone_code)
);
