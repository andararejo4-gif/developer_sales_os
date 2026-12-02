-- 0049: Soft-delete archive columns for app_users
ALTER TABLE sales_os.app_users
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by TEXT DEFAULT '';
