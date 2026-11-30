import { describe, expect, it } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { resolveCurrentCoords } from '../src/lib/field-ops/native-geolocation';

const ROOT = path.resolve(import.meta.dir, '..');

describe('Live GPS Tracking (ShopeeFood & Strava) + APK Background Update', () => {
  it('memiliki migrasi DB 0043_se_live_route_trail.sql untuk tabel sales_os.se_route_points', () => {
    const sqlPath = path.join(ROOT, 'db/migrations/0043_se_live_route_trail.sql');
    expect(fs.existsSync(sqlPath)).toBe(true);
    const content = fs.readFileSync(sqlPath, 'utf8');
    expect(content).toContain('CREATE TABLE IF NOT EXISTS sales_os.se_route_points');
    expect(content).toContain('idx_se_route_points_tenant_email_date');
  });

  it('server/index.ts menyediakan endpoint SSE, route-history, dan android-version', () => {
    const serverSrc = fs.readFileSync(path.join(ROOT, 'server/index.ts'), 'utf8');
    expect(serverSrc).toContain('/api/se/live-location/stream');
    expect(serverSrc).toContain('/api/se/route-history');
    expect(serverSrc).toContain('/api/app/android-version');
    expect(serverSrc).toContain('broadcastLiveLocationSse');
    expect(serverSrc).toContain('sales_os.se_route_points');
    expect(serverSrc).toContain('STATIONARY_5M');
    expect(serverSrc).toContain('PERIODIC_30M');
    expect(serverSrc).toContain('STRAVA_SE_PALETTE');
  });

  it('FieldOpsModal.tsx wajib mengirim koordinat lat/lng pada CHECK_IN, CHECK_OUT, dan CALL', () => {
    const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/FieldOpsModal.tsx'), 'utf8');
    expect(modalSrc).toContain("logType: 'CALL'");
    const callIdx = modalSrc.indexOf("logType: 'CALL'");
    const callSlice = modalSrc.slice(callIdx, callIdx + 400);
    expect(callSlice).toContain('lat: coords.lat');
    expect(callSlice).toContain('lng: coords.lng');
    expect(modalSrc).toContain('EventSource');
    expect(modalSrc).toContain('startNativeBackgroundGps');
  });

  it('Android APK dikonfigurasi dengan izin background GPS dan bump versionCode 2 (1.1.0)', () => {
    const manifest = fs.readFileSync(
      path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    expect(manifest).toContain('ACCESS_BACKGROUND_LOCATION');
    expect(manifest).toContain('FOREGROUND_SERVICE_LOCATION');
    expect(manifest).toContain('POST_NOTIFICATIONS');

    const gradle = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
    expect(gradle).toContain('versionCode 4');
    expect(gradle).toContain('versionName "1.3.0"');

    const notifPlugin = path.join(
      ROOT,
      'android/app/src/main/java/com/andararejomakmur/devsalesos/LiveTrackingNotificationPlugin.java'
    );
    expect(fs.existsSync(notifPlugin)).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT, 'android/app/src/main/res/drawable/ic_stat_devos.xml'))
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(ROOT, 'android/app/src/main/res/layout/notif_live_tracking_expanded.xml')
      )
    ).toBe(true);
  });

  it('resolveCurrentCoords mengembalikan fallback koordinat proyek bila navigator.geolocation tidak tersedia', async () => {
    const fallback = { lat: -7.67512, lng: 110.84231 };
    const res = await resolveCurrentCoords(fallback);
    expect(res.lat).toBe(fallback.lat);
    expect(res.lng).toBe(fallback.lng);
    expect(res.isLiveGps).toBe(false);
  });
});
