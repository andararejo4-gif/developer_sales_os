ALTER TABLE sales_os.complaint_tickets
  ADD COLUMN IF NOT EXISTS unit_id UUID,
  ADD COLUMN IF NOT EXISTS eligibility_id UUID,
  ADD COLUMN IF NOT EXISTS claim_type TEXT NOT NULL DEFAULT 'GARANSI',
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS closed_by TEXT,
  ADD COLUMN IF NOT EXISTS resolution_note TEXT;

CREATE TABLE IF NOT EXISTS sales_os.after_sales_eligibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  lead_id UUID NOT NULL,
  unit_id UUID NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'LAINNYA',
  akad_verified BOOLEAN NOT NULL DEFAULT FALSE,
  payment_to_developer_verified BOOLEAN NOT NULL DEFAULT FALSE,
  handover_verified BOOLEAN NOT NULL DEFAULT FALSE,
  eligible BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NOT NULL DEFAULT '',
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, lead_id, unit_id)
);

CREATE INDEX IF NOT EXISTS idx_after_sales_eligibility_project
  ON sales_os.after_sales_eligibility (tenant_id, project_id);

CREATE INDEX IF NOT EXISTS idx_complaint_tickets_unit
  ON sales_os.complaint_tickets (tenant_id, unit_id);

UPDATE sales_os.complaint_tickets t
SET unit_id = u.id
FROM sales_os.project_units u
WHERE t.unit_id IS NULL
  AND u.tenant_id = t.tenant_id
  AND u.project_id = t.project_id
  AND lower(trim(u.unit_code)) = lower(trim(t.unit_block));

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_complaint_tickets_unit') THEN
    ALTER TABLE sales_os.complaint_tickets
      ADD CONSTRAINT fk_complaint_tickets_unit
      FOREIGN KEY (unit_id) REFERENCES sales_os.project_units(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_complaint_tickets_eligibility') THEN
    ALTER TABLE sales_os.complaint_tickets
      ADD CONSTRAINT fk_complaint_tickets_eligibility
      FOREIGN KEY (eligibility_id) REFERENCES sales_os.after_sales_eligibility(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_after_sales_eligibility_lead') THEN
    ALTER TABLE sales_os.after_sales_eligibility
      ADD CONSTRAINT fk_after_sales_eligibility_lead
      FOREIGN KEY (lead_id) REFERENCES sales_os.pipeline_leads(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_after_sales_eligibility_unit') THEN
    ALTER TABLE sales_os.after_sales_eligibility
      ADD CONSTRAINT fk_after_sales_eligibility_unit
      FOREIGN KEY (unit_id) REFERENCES sales_os.project_units(id) ON DELETE CASCADE;
  END IF;
END $$;
