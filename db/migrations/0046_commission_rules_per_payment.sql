-- 0046: Multi-tenant Commission Rules (decimal percentages + per-payment-method rates)
CREATE TABLE IF NOT EXISTS sales_os.commission_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL DEFAULT '_default',
  company_share_percent NUMERIC(6,2) NOT NULL DEFAULT 60.00,
  sm_share_percent NUMERIC(6,2) NOT NULL DEFAULT 10.00,
  tl_share_percent NUMERIC(6,2) NOT NULL DEFAULT 10.00,
  se_share_percent NUMERIC(6,2) NOT NULL DEFAULT 15.00,
  affiliator_share_percent NUMERIC(6,2) NOT NULL DEFAULT 5.00,
  payment_rules_json JSONB NOT NULL DEFAULT '[
    {"id":"cash_keras","label":"Cash Keras","sePercent":2.5,"smPercent":0,"tlPercent":0,"affiliatorPercent":0},
    {"id":"cicilan_12","label":"Cicilan 12 Tahap","sePercent":2,"smPercent":0,"tlPercent":0,"affiliatorPercent":0},
    {"id":"cicilan_24","label":"Cicilan 24 Tahap","sePercent":2,"smPercent":0,"tlPercent":0,"affiliatorPercent":0},
    {"id":"kpr","label":"KPR","sePercent":2,"smPercent":0,"tlPercent":0,"affiliatorPercent":0}
  ]'::jsonb,
  updated_by TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, project_id)
);

-- Seed default PT Andara Rejo Makmur
INSERT INTO sales_os.commission_rules (
  tenant_id, project_id,
  company_share_percent, sm_share_percent, tl_share_percent, se_share_percent, affiliator_share_percent,
  payment_rules_json, updated_by
)
VALUES (
  'andara_rejo_makmur', '_default',
  60.00, 10.00, 10.00, 15.00, 5.00,
  '[
    {"id":"cash_keras","label":"Cash Keras","sePercent":2.5,"smPercent":0,"tlPercent":0,"affiliatorPercent":0},
    {"id":"cicilan_12","label":"Cicilan 12 Tahap","sePercent":2,"smPercent":0,"tlPercent":0,"affiliatorPercent":0},
    {"id":"cicilan_24","label":"Cicilan 24 Tahap","sePercent":2,"smPercent":0,"tlPercent":0,"affiliatorPercent":0},
    {"id":"kpr","label":"KPR","sePercent":2,"smPercent":0,"tlPercent":0,"affiliatorPercent":0}
  ]'::jsonb,
  'system-migration-0046'
)
ON CONFLICT (tenant_id, project_id) DO NOTHING;
