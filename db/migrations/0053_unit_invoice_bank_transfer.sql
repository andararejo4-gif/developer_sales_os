-- Migration 0053: Invoice unit via transfer bank resmi + konfirmasi bukti (tanpa Midtrans)
-- Invoice SaaS (PLAN_SUBSCRIPTION/AIC_TOPUP) tetap memakai payment gateway.
ALTER TABLE sales_os.payment_invoices
  ALTER COLUMN checkout_url DROP NOT NULL;

ALTER TABLE sales_os.payment_invoices
  ADD COLUMN IF NOT EXISTS lead_id UUID,
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_id UUID,
  ADD COLUMN IF NOT EXISTS bank_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_proof_data_url TEXT,
  ADD COLUMN IF NOT EXISTS payment_proof_mime TEXT,
  ADD COLUMN IF NOT EXISTS payment_proof_uploaded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_proof_uploaded_by TEXT,
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirmed_by TEXT,
  ADD COLUMN IF NOT EXISTS reject_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_payment_invoices_lead
  ON sales_os.payment_invoices (tenant_id, lead_id);

-- Invoice lama hasil Midtrans ditandai sebagai legacy agar UI tidak menawarkan transfer bank
UPDATE sales_os.payment_invoices
SET payment_method = 'MIDTRANS'
WHERE payment_method IS NULL
  AND UPPER(COALESCE(provider, '')) LIKE 'MIDTRANS%';

UPDATE sales_os.payment_invoices
SET payment_method = 'BANK_TRANSFER'
WHERE payment_method IS NULL
  AND invoice_type = 'BOOKING_FEE'
  AND checkout_url IS NULL
  AND UPPER(COALESCE(provider, '')) NOT LIKE 'MIDTRANS%';
