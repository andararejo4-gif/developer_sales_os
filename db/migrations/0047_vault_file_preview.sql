ALTER TABLE sales_os.vault_documents
  ADD COLUMN IF NOT EXISTS file_data_url TEXT,
  ADD COLUMN IF NOT EXISTS mime_type TEXT;
