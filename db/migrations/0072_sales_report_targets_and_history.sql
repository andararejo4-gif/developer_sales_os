-- Migration 0072: Pengaturan target sales per tenant, riwayat perubahan status lead,
-- dan kolom jadwal/realisasi follow-up untuk kepatuhan & daftar Perlu Ditangani.
-- Idempoten & hanya bersifat menambah (tidak mengubah data lama).

CREATE TABLE IF NOT EXISTS sales_os.tenant_sales_targets (
  tenant_id TEXT PRIMARY KEY,
  daily_lead_target INTEGER NOT NULL DEFAULT 8 CHECK (daily_lead_target >= 1 AND daily_lead_target <= 500),
  weekly_working_days INTEGER NOT NULL DEFAULT 6 CHECK (weekly_working_days BETWEEN 1 AND 7),
  monthly_working_days INTEGER NOT NULL DEFAULT 26 CHECK (monthly_working_days BETWEEN 1 AND 31),
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sales_os.lead_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  lead_id UUID NOT NULL REFERENCES sales_os.pipeline_leads(id) ON DELETE CASCADE,
  from_stage TEXT,
  to_stage TEXT NOT NULL,
  changed_by_email TEXT NOT NULL DEFAULT '',
  changed_by_name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lead_stage_history_tenant_lead_changed
  ON sales_os.lead_stage_history (tenant_id, lead_id, changed_at DESC);

CREATE INDEX IF NOT EXISTS idx_lead_stage_history_tenant_changed
  ON sales_os.lead_stage_history (tenant_id, changed_at DESC);

ALTER TABLE sales_os.lead_followups
  ADD COLUMN IF NOT EXISTS scheduled_date DATE,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
