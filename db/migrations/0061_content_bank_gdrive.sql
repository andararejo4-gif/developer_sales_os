-- 0061_content_bank_gdrive.sql
-- Bank Konten berbasis Google Drive BYOS (Pola 1: per Tenant dengan cakupan fleksibel Semua Proyek / Proyek Tertentu)
-- Termasuk dukungan folder khusus "Hasil Kalender Konten" untuk integrasi otomatis saat Kalender Konten aktif.

CREATE TABLE IF NOT EXISTS sales_os.drive_connections (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Google Drive Utama',
  google_email TEXT NOT NULL,
  google_account_id TEXT NOT NULL DEFAULT '',
  scope_mode TEXT NOT NULL DEFAULT 'ALL_PROJECTS' CHECK (scope_mode IN ('ALL_PROJECTS', 'SELECTED_PROJECTS')),
  root_folder_id TEXT NOT NULL DEFAULT '',
  root_folder_name TEXT NOT NULL DEFAULT 'Bank Konten - Developer Sales OS',
  encrypted_refresh_token TEXT NOT NULL,
  encrypted_access_token TEXT NOT NULL DEFAULT '',
  token_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RECONNECT_REQUIRED', 'DISCONNECTED')),
  last_health_check_at TIMESTAMPTZ,
  last_error TEXT NOT NULL DEFAULT '',
  connected_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_drive_connections_tenant_status
  ON sales_os.drive_connections (tenant_id, status);

CREATE TABLE IF NOT EXISTS sales_os.drive_connection_projects (
  connection_id TEXT NOT NULL REFERENCES sales_os.drive_connections(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  project_folder_id TEXT NOT NULL DEFAULT '',
  calendar_folder_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_drive_conn_projects_conn
  ON sales_os.drive_connection_projects (connection_id);

CREATE TABLE IF NOT EXISTS sales_os.content_bank_items (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  connection_id TEXT NOT NULL REFERENCES sales_os.drive_connections(id) ON DELETE CASCADE,
  drive_file_id TEXT NOT NULL,
  parent_folder_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  media_type TEXT NOT NULL DEFAULT 'OTHER' CHECK (media_type IN ('IMAGE', 'VIDEO', 'PDF', 'DOCUMENT', 'OTHER')),
  category TEXT NOT NULL DEFAULT 'Lainnya',
  funnel_stage TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  caption_notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'MANUAL_UPLOAD' CHECK (source IN ('MANUAL_UPLOAD', 'DRIVE_PICKER', 'DRIVE_SYNC', 'CONTENT_CALENDAR')),
  calendar_slot_id TEXT NOT NULL DEFAULT '',
  drive_web_view_link TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  is_trashed BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by_email TEXT NOT NULL DEFAULT '',
  uploaded_by_name TEXT NOT NULL DEFAULT '',
  uploaded_by_role TEXT NOT NULL DEFAULT '',
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (connection_id, drive_file_id)
);

CREATE INDEX IF NOT EXISTS idx_content_bank_items_lookup
  ON sales_os.content_bank_items (tenant_id, project_id, is_trashed, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_bank_items_category
  ON sales_os.content_bank_items (tenant_id, project_id, category, media_type)
  WHERE is_trashed = FALSE;
