-- 0045: Kode unik tim SM & SE untuk fitur Join SM / Invite SE antar-akun dalam satu tenant
ALTER TABLE sales_os.app_users
  ADD COLUMN IF NOT EXISTS team_code TEXT DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_team_code_uidx
  ON sales_os.app_users (UPPER(team_code))
  WHERE COALESCE(team_code, '') <> '';

-- Backfill kode unik untuk semua SM & SE yang sudah terdaftar
UPDATE sales_os.app_users
SET team_code = UPPER(role || '-' || SUBSTRING(MD5(id::text || email) FROM 1 FOR 6))
WHERE role IN ('SM', 'SE')
  AND COALESCE(team_code, '') = '';
