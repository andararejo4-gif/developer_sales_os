-- Migration 0067: Multi-Project Content Calendar, Reference Assets per Zona POV, & Brand Kit (Logo/Warna/WA) per Proyek.
-- Aman dijalankan ulang (idempotent). Default project_id = 'the-park-sukoharjo' menjaga 100% data lama.

CREATE SCHEMA IF NOT EXISTS sales_os;

ALTER TABLE sales_os.se_content_slots
  ADD COLUMN IF NOT EXISTS project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo';

DO $$
DECLARE
  pk_name TEXT;
  pk_def TEXT;
BEGIN
  SELECT conname, pg_get_constraintdef(oid)
    INTO pk_name, pk_def
    FROM pg_constraint
   WHERE conrelid = 'sales_os.se_content_slots'::regclass
     AND contype = 'p'
   LIMIT 1;

  IF pk_name IS NOT NULL AND pk_def NOT LIKE '%project_id%' THEN
    EXECUTE format('ALTER TABLE sales_os.se_content_slots DROP CONSTRAINT %I', pk_name);
    ALTER TABLE sales_os.se_content_slots
      ADD CONSTRAINT se_content_slots_pkey PRIMARY KEY (se_email, project_id, slot_id);
  ELSIF pk_name IS NULL THEN
    ALTER TABLE sales_os.se_content_slots
      ADD CONSTRAINT se_content_slots_pkey PRIMARY KEY (se_email, project_id, slot_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_se_content_slots_project_day
  ON sales_os.se_content_slots (se_email, project_id, day_number, slot_order);

ALTER TABLE sales_os.media_render_queue
  ADD COLUMN IF NOT EXISTS project_id TEXT NOT NULL DEFAULT 'the-park-sukoharjo';

CREATE INDEX IF NOT EXISTS idx_media_render_queue_project
  ON sales_os.media_render_queue (se_email, project_id, slot_id, status);

CREATE TABLE IF NOT EXISTS sales_os.project_reference_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id TEXT NOT NULL,
  scene_zone TEXT NOT NULL CHECK (scene_zone IN (
    'FASAD_UTAMA',
    'JALAN_CLUSTER',
    'INTERIOR_LIVING',
    'INTERIOR_KITCHEN_BEDROOM',
    'TAMAN_COURTYARD',
    'GERBANG_FASILITAS'
  )),
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  extracted_visual_dna TEXT NOT NULL DEFAULT '',
  orientation TEXT NOT NULL DEFAULT 'portrait' CHECK (orientation IN ('portrait', 'landscape')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_reference_assets_project_zone
  ON sales_os.project_reference_assets (project_id, scene_zone, is_active, created_at DESC);

CREATE TABLE IF NOT EXISTS sales_os.project_brand_kits (
  project_id TEXT PRIMARY KEY,
  brand_name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  logo_file_path TEXT NOT NULL DEFAULT '',
  primary_hex TEXT NOT NULL DEFAULT '#0B3B2E',
  accent_hex TEXT NOT NULL DEFAULT '#D4AF37',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  whatsapp_name TEXT NOT NULL DEFAULT '',
  instagram_handle TEXT NOT NULL DEFAULT '',
  gallery_address TEXT NOT NULL DEFAULT '',
  price_segment TEXT NOT NULL DEFAULT 'PREMIUM' CHECK (price_segment IN ('PREMIUM', 'MENENGAH', 'SUBSIDI')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
