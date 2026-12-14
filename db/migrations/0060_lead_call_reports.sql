-- 0060_lead_call_reports.sql
-- Kolom call_report JSONB per lead untuk evaluasi kualitas lead & kecepatan respons SE

ALTER TABLE sales_os.pipeline_leads
  ADD COLUMN IF NOT EXISTS call_report JSONB NOT NULL DEFAULT '{}'::jsonb;
