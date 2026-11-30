import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import { getInstalledApkVersion, isNativeCapacitor } from '../../lib/field-ops/native-geolocation';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AndroidVersionMeta {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  releaseNotes?: string;
}

const DISMISS_KEY = 'dsos_pwa_install_dismissed_until';
const UPDATE_DISMISS_KEY = 'dsos_apk_update_dismissed_code';
const ANDROID_APK_URL = '/download/DeveloperSalesOS.apk';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platformMode, setPlatformMode] = useState<'android' | 'android-update' | 'ios' | 'desktop' | null>(null);
  const [latestApkMeta, setLatestApkMeta] = useState<AndroidVersionMeta>({
    versionCode: 2,
    versionName: '1.1.0',
    apkUrl: ANDROID_APK_URL,
  });
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    const init = async () => {
      try {
        const res = await fetch('/api/app/android-version');
        if (res.ok) {
          const json = await res.json();
          if (json.ok && !cancelled) {
            setLatestApkMeta({
              versionCode: Number(json.versionCode || 2),
              versionName: String(json.versionName || '1.1.0'),
              apkUrl: String(json.apkUrl || ANDROID_APK_URL),
              releaseNotes: json.releaseNotes ? String(json.releaseNotes) : undefined,
            });
            // Cek jika sedang berjalan di dalam APK native lama -> tawarkan update
            if (isNativeCapacitor()) {
              const installed = await getInstalledApkVersion();
              const dismissedCode = Number(localStorage.getItem(UPDATE_DISMISS_KEY) || 0);
              if (
                installed &&
                installed.versionCode < Number(json.versionCode || 2) &&
                dismissedCode < Number(json.versionCode || 2) &&
                !cancelled
              ) {
                setPlatformMode('android-update');
                setDismissed(false);
              }
              return;
            }
          }
        }
      } catch {
        /* fallback ke default meta */
      }

      if (isNativeCapacitor()) return;
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as any).standalone);
      if (isStandalone) return;

      const until = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (Date.now() < until) return;

      const ua = window.navigator.userAgent.toLowerCase();
      const isAndroid = /android/.test(ua);
      const isIos = /iphone|ipad|ipod/.test(ua);
      const isSafari = isIos && /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);

      if (isAndroid && !cancelled) {
        setPlatformMode('android');
        setDismissed(false);
      } else if (isSafari && !cancelled) {
        setPlatformMode('ios');
        setDismissed(false);
      }
    };

    init();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      const ua = window.navigator.userAgent.toLowerCase();
      if (!/android|iphone|ipad|ipod/.test(ua) && !isNativeCapacitor()) {
        setPlatformMode('desktop');
        setDismissed(false);
      }
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  if (dismissed || !platformMode) return null;

  const handleDismiss = () => {
    if (platformMode === 'android-update') {
      localStorage.setItem(UPDATE_DISMISS_KEY, String(latestApkMeta.versionCode));
    } else {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    }
    setDismissed(true);
  };

  const handleInstallDesktop = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') setDismissed(true);
    setDeferredPrompt(null);
  };

  const downloadHref = `${latestApkMeta.apkUrl}?v=${latestApkMeta.versionCode}`;

  return (
    <div className="fixed bottom-20 md:bottom-5 inset-x-3 md:left-auto md:right-5 md:max-w-sm z-40">
      <div className="bg-espresso text-white rounded-2xl shadow-xl border border-white/15 px-4 py-3 flex items-center gap-3">
        <div className="size-9 rounded-xl bg-terracotta flex items-center justify-center shrink-0">
          {platformMode === 'ios' ? (
            <Share className="size-4" />
          ) : platformMode === 'android-update' ? (
            <RefreshCw className="size-4" />
          ) : platformMode === 'android' ? (
            <Smartphone className="size-4" />
          ) : (
            <Download className="size-4" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold">
            {platformMode === 'android-update'
              ? `Update APK v${latestApkMeta.versionName} Tersedia`
              : platformMode === 'android'
              ? `Unduh Aplikasi Android v${latestApkMeta.versionName}`
              : 'Pasang DevSalesOS'}
          </div>
          <p className="text-[11px] text-white/75 leading-snug mt-0.5">
            {platformMode === 'ios'
              ? 'Di Safari iPhone, ketuk Share lalu pilih "Add to Home Screen" untuk mode aplikasi penuh.'
              : platformMode === 'android-update'
              ? latestApkMeta.releaseNotes || 'Pembaruan fitur Live GPS Background & Jejak Rute Strava.'
              : platformMode === 'android'
              ? 'Pasang aplikasi resmi Developer Sales OS (Live GPS Background) langsung di HP Android.'
              : 'Akses lebih cepat langsung dari desktop Anda.'}
          </p>
        </div>
        {(platformMode === 'android' || platformMode === 'android-update') && (
          <a
            href={downloadHref}
            target={platformMode === 'android-update' ? '_blank' : undefined}
            rel={platformMode === 'android-update' ? 'noopener noreferrer' : undefined}
            download="DeveloperSalesOS.apk"
            className="px-3 py-1.5 rounded-lg bg-terracotta text-white text-[11px] font-bold shrink-0"
          >
            {platformMode === 'android-update' ? 'Update APK' : 'Unduh APK'}
          </a>
        )}
        {platformMode === 'desktop' && deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallDesktop}
            className="px-3 py-1.5 rounded-lg bg-terracotta text-white text-[11px] font-bold shrink-0 cursor-pointer"
          >
            Pasang
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup banner instalasi"
          className="p-1 text-white/60 hover:text-white cursor-pointer shrink-0"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
};
