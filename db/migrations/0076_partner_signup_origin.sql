-- P-538: Catat asal pendaftaran mitra dari website proyek (whitelist di server).

ALTER TABLE sales_os.app_users
  ADD COLUMN IF NOT EXISTS signup_origin TEXT;
