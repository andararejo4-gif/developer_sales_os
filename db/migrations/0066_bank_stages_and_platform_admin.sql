-- Migration 0066: Fase 5 - Tahap KPR Per Bank, Pengaturan Bank, & Overwrite Sementara Admin Platform.
-- Aman dijalankan ulang (idempotent).

CREATE SCHEMA IF NOT EXISTS sales_os;

ALTER TABLE sales_os.banks
  ADD COLUMN IF NOT EXISTS bank_stages JSONB NOT NULL DEFAULT '["Verifikasi Dokumen", "Analisis Kredit", "Survei", "Keputusan / SP3K", "Akad", "Pencairan"]'::jsonb;

ALTER TABLE sales_os.kpr_applications
  ADD COLUMN IF NOT EXISTS overwritten_by TEXT,
  ADD COLUMN IF NOT EXISTS overwritten_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS overwrite_note TEXT;
