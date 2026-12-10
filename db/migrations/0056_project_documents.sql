CREATE TABLE IF NOT EXISTS sales_os.project_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('brosur', 'pricelist')),
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, project_id, doc_type)
);

CREATE INDEX IF NOT EXISTS idx_project_documents_lookup
  ON sales_os.project_documents (tenant_id, project_id, doc_type);
