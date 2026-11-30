-- 0041_saas_whitelabel_trial_and_creators.sql
-- White-label branding proyek, mode Free Trial 14 hari, dan tabel Sponsorship Slot Kreator (F123)

ALTER TABLE sales_os.tenants
  ADD COLUMN IF NOT EXISTS is_trial BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE sales_os.projects_registry
  ADD COLUMN IF NOT EXISTS custom_domain TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS brand_logo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS brand_primary_color TEXT NOT NULL DEFAULT '#B45309';

CREATE TABLE IF NOT EXISTS sales_os.creator_sponsorship_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  slot_title TEXT NOT NULL,
  sponsor_name TEXT NOT NULL,
  creator_code TEXT NOT NULL DEFAULT '',
  fee_idr BIGINT NOT NULL DEFAULT 0,
  start_date DATE,
  end_date DATE,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'BOOKED', 'COMPLETED', 'CANCELLED')),
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
