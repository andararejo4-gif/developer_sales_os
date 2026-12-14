-- 0058_subscription_cancellations.sql
-- Pencatatan pembatalan langganan SaaS oleh pelanggan/developer

ALTER TABLE sales_os.tenants
  ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancel_reason_code TEXT,
  ADD COLUMN IF NOT EXISTS cancel_reason_note TEXT;

CREATE TABLE IF NOT EXISTS sales_os.subscription_cancellations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL REFERENCES sales_os.tenants(tenant_id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  reason_label TEXT NOT NULL,
  reason_note TEXT NOT NULL DEFAULT '',
  requested_by_email TEXT NOT NULL,
  requested_by_name TEXT NOT NULL DEFAULT '',
  requested_by_role TEXT NOT NULL DEFAULT '',
  effective_until TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'CANCELLED' CHECK (status IN ('CANCELLED', 'REACTIVATED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_cancellations_tenant
  ON sales_os.subscription_cancellations (tenant_id, created_at DESC);
