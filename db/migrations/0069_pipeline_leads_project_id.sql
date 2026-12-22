-- Migration 0069: Isolasi project_id pada sales_os.pipeline_leads untuk pemisahan Knowledge AI per proyek
-- Aman & idempoten: tidak mengubah migrasi lama dan dapat di-rollback dengan DROP COLUMN project_id.

ALTER TABLE sales_os.pipeline_leads
  ADD COLUMN IF NOT EXISTS project_id TEXT;

-- Backfill aman: cocokkan ke proyek utama milik masing-masing tenant di projects_registry
UPDATE sales_os.pipeline_leads l
SET project_id = COALESCE(
  (
    SELECT p.project_id
    FROM sales_os.projects_registry p
    WHERE p.tenant_id = l.tenant_id
    ORDER BY
      CASE WHEN p.project_id = 'the-park-sukoharjo' THEN 0 ELSE 1 END,
      p.created_at ASC
    LIMIT 1
  ),
  CASE WHEN l.tenant_id = 'andara_rejo_makmur' THEN 'the-park-sukoharjo' ELSE NULL END
)
WHERE l.project_id IS NULL OR BTRIM(l.project_id) = '';

CREATE INDEX IF NOT EXISTS idx_pipeline_leads_tenant_project
  ON sales_os.pipeline_leads (tenant_id, project_id);
