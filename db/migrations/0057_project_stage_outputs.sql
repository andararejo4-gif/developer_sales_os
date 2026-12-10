CREATE TABLE IF NOT EXISTS sales_os.project_stage_outputs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  stage_key TEXT NOT NULL CHECK (stage_key IN (
    'input',
    'surat_cinta_99',
    'riset_pasar',
    'target_penjualan',
    'kalender_konten',
    'playbook',
    'rute_harian',
    'website_landing'
  )),
  status TEXT NOT NULL DEFAULT 'READY' CHECK (status IN ('LOCKED', 'READY', 'IN_PROGRESS', 'COMPLETED')),
  version INTEGER NOT NULL DEFAULT 1,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, project_id, stage_key)
);

CREATE INDEX IF NOT EXISTS idx_project_stage_outputs_lookup
  ON sales_os.project_stage_outputs (tenant_id, project_id, stage_key);
