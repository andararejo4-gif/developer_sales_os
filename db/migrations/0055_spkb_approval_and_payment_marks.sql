-- Migration 0055: Alur persetujuan SPKB oleh Sales In-House (SE pemilik lead)
-- dan penandaan pembayaran lampiran (manual + otomatis dari invoice PAID).
-- Aman diulang (idempotent).

ALTER TABLE sales_os.spkb_documents
  ADD COLUMN IF NOT EXISTS sales_in_house_email TEXT,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS submitted_by TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by TEXT,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reject_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_spkb_documents_pending
  ON sales_os.spkb_documents (tenant_id, sales_in_house_email)
  WHERE status = 'MENUNGGU_PERSETUJUAN';

CREATE TABLE IF NOT EXISTS sales_os.spkb_payment_marks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  lead_id TEXT NOT NULL,
  stage_key TEXT NOT NULL,
  paid BOOLEAN NOT NULL DEFAULT FALSE,
  paid_at DATE,
  amount_idr BIGINT,
  note TEXT NOT NULL DEFAULT '',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, lead_id, stage_key)
);

CREATE INDEX IF NOT EXISTS idx_spkb_payment_marks_lead
  ON sales_os.spkb_payment_marks (tenant_id, lead_id);
