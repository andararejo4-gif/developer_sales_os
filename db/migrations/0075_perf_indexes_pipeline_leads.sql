-- P-531: Index komposit untuk query pipeline_leads & laporan berbasis LOWER(owner_se_email) serta project_id + created_at.

CREATE INDEX IF NOT EXISTS idx_pipeline_leads_tenant_owner_lower_created
  ON sales_os.pipeline_leads (tenant_id, LOWER(owner_se_email), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pipeline_leads_tenant_project_created
  ON sales_os.pipeline_leads (tenant_id, project_id, created_at DESC);
