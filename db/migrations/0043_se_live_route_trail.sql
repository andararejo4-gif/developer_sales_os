-- 0043_se_live_route_trail.sql
-- Menyimpan jejak rute harian SE (Strava-style polyline) untuk pemantauan SM & audit lapangan

CREATE TABLE IF NOT EXISTS sales_os.se_route_points (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL,
  se_email TEXT NOT NULL,
  se_name TEXT NOT NULL DEFAULT '',
  track_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::date,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION,
  speed_mps DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  location_label TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'WEB',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_se_route_points_tenant_email_date
  ON sales_os.se_route_points (tenant_id, LOWER(se_email), track_date, recorded_at);
