-- 0052: Dokumen Vault (bukan hanya KPR) — ID konsumen stabil, metode bayar, masa garansi, tautan ke Keluhan & Garansi
ALTER TABLE sales_os.vault_documents
  ADD COLUMN IF NOT EXISTS consumer_ref TEXT,
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS warranty_expires_at DATE;

UPDATE sales_os.vault_documents
SET consumer_ref = 'LEAD:' || lead_id::text
WHERE consumer_ref IS NULL AND lead_id IS NOT NULL;

UPDATE sales_os.vault_documents
SET consumer_ref = 'MANUAL:' || lower(regexp_replace(trim(lead_name), '\s+', ' ', 'g'))
WHERE consumer_ref IS NULL;

CREATE INDEX IF NOT EXISTS idx_vault_docs_consumer
  ON sales_os.vault_documents (tenant_id, consumer_ref);

DO $$
BEGIN
  IF to_regclass('sales_os.complaint_tickets') IS NOT NULL THEN
    ALTER TABLE sales_os.complaint_tickets
      ADD COLUMN IF NOT EXISTS lead_id UUID,
      ADD COLUMN IF NOT EXISTS vault_doc_types JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS warranty_status TEXT NOT NULL DEFAULT 'BELUM_DIKETAHUI',
      ADD COLUMN IF NOT EXISTS warranty_expires_at DATE;
    CREATE INDEX IF NOT EXISTS idx_complaint_tickets_lead
      ON sales_os.complaint_tickets (tenant_id, lead_id);
  END IF;
END $$;
