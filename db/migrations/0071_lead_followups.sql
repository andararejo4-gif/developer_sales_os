-- Migration 0071: riwayat follow-up SE per lead.
-- Idempoten. Jangan ubah migrasi lama.

CREATE TABLE IF NOT EXISTS sales_os.lead_followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  lead_id UUID NOT NULL REFERENCES sales_os.pipeline_leads(id) ON DELETE CASCADE,
  se_email TEXT NOT NULL,
  se_name TEXT NOT NULL DEFAULT '',
  response_text TEXT NOT NULL,
  next_plan TEXT NOT NULL,
  next_followup_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lead_followups_tenant_lead_created
  ON sales_os.lead_followups (tenant_id, lead_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_lead_followups_tenant_se_created
  ON sales_os.lead_followups (tenant_id, LOWER(se_email), created_at DESC);
