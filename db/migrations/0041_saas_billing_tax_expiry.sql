-- 0040_saas_billing_tax_expiry.sql
-- Menambahkan kolom masa aktif paket, NPWP vendor, PPN 11%, subtotal, dan jatuh tempo invoice

ALTER TABLE sales_os.tenants
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '90 days'),
  ADD COLUMN IF NOT EXISTS tax_npwp TEXT NOT NULL DEFAULT '';

ALTER TABLE sales_os.payment_invoices
  ADD COLUMN IF NOT EXISTS subtotal_idr BIGINT,
  ADD COLUMN IF NOT EXISTS tax_ppn_idr BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours'),
  ADD COLUMN IF NOT EXISTS buyer_npwp TEXT;

UPDATE sales_os.payment_invoices
SET subtotal_idr = amount_idr
WHERE subtotal_idr IS NULL;
