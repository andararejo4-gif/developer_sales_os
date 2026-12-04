-- 0048: Profile avatar_url for app_users
ALTER TABLE sales_os.app_users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';
