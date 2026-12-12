-- 0058: Relasi 3-tingkat SE -> TL -> SM, kode staf seragam, pagu komisi perusahaan 3,5%, dan Bank Konten multi-file
ALTER TABLE sales_os.app_users
  ADD COLUMN IF NOT EXISTS staff_code TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS team_leader_email TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sales_manager_email TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_app_users_tenant_tl
  ON sales_os.app_users (tenant_id, LOWER(COALESCE(team_leader_email, '')));

CREATE INDEX IF NOT EXISTS idx_app_users_tenant_sm
  ON sales_os.app_users (tenant_id, LOWER(COALESCE(sales_manager_email, '')));

-- Backfill sales_manager_email dari supervisor_email lama agar relasi existing tetap utuh
UPDATE sales_os.app_users
SET sales_manager_email = supervisor_email
WHERE COALESCE(sales_manager_email, '') = ''
  AND COALESCE(supervisor_email, '') <> '';

-- Pagu komisi perusahaan 3,5% pada tabel commission_rules
ALTER TABLE sales_os.commission_rules
  ADD COLUMN IF NOT EXISTS company_commission_cap_percent NUMERIC(5,2) NOT NULL DEFAULT 3.50;

-- Tabel Bank Konten (multi-file upload untuk Digital Marketing & tim)
CREATE TABLE IF NOT EXISTS sales_os.content_bank_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL DEFAULT '_default',
  category TEXT NOT NULL DEFAULT 'Umum',
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL DEFAULT '',
  public_url TEXT NOT NULL DEFAULT '',
  uploaded_by_email TEXT NOT NULL DEFAULT '',
  uploaded_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_bank_files_tenant_project
  ON sales_os.content_bank_files (tenant_id, project_id, created_at DESC);
