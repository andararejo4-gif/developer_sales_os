-- Migration 0070: tenant_id pada catatan harian SE dan log lapangan.
-- Idempoten. Jangan ubah migrasi lama.

ALTER TABLE sales_os.se_daily_notes
  ADD COLUMN IF NOT EXISTS tenant_id TEXT;

ALTER TABLE sales_os.se_field_logs
  ADD COLUMN IF NOT EXISTS tenant_id TEXT;

UPDATE sales_os.se_daily_notes n
SET tenant_id = u.tenant_id
FROM sales_os.app_users u
WHERE n.tenant_id IS NULL
  AND LOWER(u.email) = LOWER(n.se_email);

UPDATE sales_os.se_field_logs l
SET tenant_id = u.tenant_id
FROM sales_os.app_users u
WHERE l.tenant_id IS NULL
  AND LOWER(u.email) = LOWER(l.se_email);

CREATE INDEX IF NOT EXISTS idx_se_daily_notes_tenant_email_date
  ON sales_os.se_daily_notes (tenant_id, LOWER(se_email), report_date DESC);

CREATE INDEX IF NOT EXISTS idx_se_field_logs_tenant_email_created
  ON sales_os.se_field_logs (tenant_id, LOWER(se_email), created_at DESC);
