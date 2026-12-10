-- Migration 0051: SPKB issue workflow, nomor otomatis & snapshot harga unit
-- Aman diulang (idempotent). Tidak mengubah/menomori ulang dokumen lama.

ALTER TABLE sales_os.spkb_documents
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS issued_seq BIGINT,
  ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS issued_by TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancel_reason TEXT,
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS tenor_months INTEGER,
  ADD COLUMN IF NOT EXISTS units_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS price_snapshot_idr BIGINT;

-- Nomor yang sudah terbit wajib unik per tenant (draft memakai penanda DRAFT).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM sales_os.spkb_documents
    WHERE status = 'ISSUED'
    GROUP BY tenant_id, spkb_number HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS ux_spkb_documents_number
      ON sales_os.spkb_documents (tenant_id, spkb_number) WHERE status = 'ISSUED';
  END IF;
END $$;

-- Urutan global per tenant. Tidak di-reset per bulan/tahun/proyek.
CREATE TABLE IF NOT EXISTS sales_os.spkb_number_counters (
  tenant_id TEXT PRIMARY KEY,
  last_seq BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
