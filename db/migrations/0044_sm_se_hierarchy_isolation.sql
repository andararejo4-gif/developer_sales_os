-- 0044: Isolasi hierarki Sales Manager (SM) -> Sales Executive (SE)
ALTER TABLE sales_os.app_users
  ADD COLUMN IF NOT EXISTS supervisor_email TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_app_users_tenant_supervisor
  ON sales_os.app_users (tenant_id, LOWER(COALESCE(supervisor_email, '')));

-- Backfill SE bawaan (Raka Pratama) ke SM default Andara agar SM baru tidak mewarisi SE SM lain
UPDATE sales_os.app_users
SET supervisor_email = 'sm@andararejomakmur.co.id'
WHERE LOWER(email) = 'raka@andararejomakmur.co.id'
  AND COALESCE(supervisor_email, '') = '';
