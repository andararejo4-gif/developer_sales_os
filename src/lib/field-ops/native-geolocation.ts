import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

export interface GeoFixPayload {
  lat: number;
  lng: number;
  accuracy?: number;
  heading?: number;
  speedMps?: number;
  source: 'APK_BG' | 'APK_FG' | 'WEB';
}

export function isNativeCapacitor(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function getInstalledApkVersion(): Promise<{
  versionCode: number;
  versionName: string;
} | null> {
  if (!isNativeCapacitor()) return null;
  try {
    const info = await App.getInfo();
    return {
      versionCode: Number(info.build || 1),
      versionName: String(info.version || '1.0'),
    };
  } catch {
    return null;
  }
}

export async function resolveCurrentCoords(fallback: {
  lat: number;
  lng: number;
}): Promise<{ lat: number; lng: number; accuracy?: number; isLiveGps: boolean }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { lat: fallback.lat, lng: fallback.lng, isLiveGps: false };
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          isLiveGps: true,
        });
      },
      () => {
        resolve({ lat: fallback.lat, lng: fallback.lng, isLiveGps: false });
      },
      { enableHighAccuracy: true, timeout: 4500, maximumAge: 10000 }
    );
  });
}

export async function startNativeBackgroundGps(
  onLocation: (fix: GeoFixPayload) => void,
  onError?: (err: unknown) => void
): Promise<() => Promise<void>> {
  if (!isNativeCapacitor()) {
    return async () => {};
  }

  let watcherId: string | null = null;
  try {
    watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: 'Developer Sales OS • Tugas Lapangan',
        backgroundMessage: 'Pelacakan rute GPS SE aktif selama jam tugas.',
        requestPermissions: true,
        stale: false,
        distanceFilter: 10,
      },
      (location, error) => {
        if (error) {
          onError?.(error);
          return;
        }
        if (!location) return;
        onLocation({
          lat: location.latitude,
          lng: location.longitude,
          accuracy: typeof location.accuracy === 'number' ? Math.round(location.accuracy) : undefined,
          heading: typeof location.bearing === 'number' ? location.bearing : undefined,
          speedMps: typeof location.speed === 'number' ? location.speed : undefined,
          source: 'APK_BG',
        });
      }
    );
  } catch (err) {
    onError?.(err);
  }

  return async () => {
    if (!watcherId) return;
    try {
      await BackgroundGeolocation.removeWatcher({ id: watcherId });
    } catch {
      /* ignore cleanup error */
    }
    watcherId = null;
  };
}
