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

const DISMISS_KEY = 'dsos_pwa_install_dismissed_v2';
const LEGACY_DISMISS_KEY = 'dsos_pwa_install_dismissed_until';
const UPDATE_DISMISS_KEY = 'dsos_apk_update_dismissed_code';
const ANDROID_APK_URL = '/download/DeveloperSalesOS.apk';

let activeLandingBannerCount = 0;
const landingBannerListeners = new Set<() => void>();

function notifyLandingBannerChange(): void {
  landingBannerListeners.forEach((listener) => listener());
}

interface PwaInstallBannerProps {
  alwaysShowOnLanding?: boolean;
}

function isInstallPromptDismissed(): boolean {
  try {
    if (localStorage.getItem(DISMISS_KEY) === '1') return true;
    const legacyUntil = Number(localStorage.getItem(LEGACY_DISMISS_KEY) || 0);
    if (legacyUntil > Date.now()) return true;
  } catch {
    /* ignore storage error */
  }
  return false;
}

export const PwaInstallBanner: React.FC<PwaInstallBannerProps> = ({ alwaysShowOnLanding = false }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platformMode, setPlatformMode] = useState<'android' | 'android-update' | 'ios' | 'desktop' | null>(() =>
    alwaysShowOnLanding && !isNativeCapacitor() ? 'android' : null
  );
  const [latestApkMeta, setLatestApkMeta] = useState<AndroidVersionMeta>({
    versionCode: 4,
    versionName: '1.3.0',
    apkUrl: ANDROID_APK_URL,
  });
  const [dismissed, setDismissed] = useState<boolean>(() => !(alwaysShowOnLanding && !isNativeCapacitor()));
  const [suppressedByLanding, setSuppressedByLanding] = useState<boolean>(
    () => !alwaysShowOnLanding && activeLandingBannerCount > 0
  );

  useEffect(() => {
    if (alwaysShowOnLanding) {
      activeLandingBannerCount += 1;
      notifyLandingBannerChange();
      return () => {
        activeLandingBannerCount = Math.max(0, activeLandingBannerCount - 1);
        notifyLandingBannerChange();
      };
    }

    const sync = () => setSuppressedByLanding(activeLandingBannerCount > 0);
    sync();
    landingBannerListeners.add(sync);
    return () => {
      landingBannerListeners.delete(sync);
    };
  }, [alwaysShowOnLanding]);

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

      if (isNativeCapacitor() || alwaysShowOnLanding) return;

      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as any).standalone);
      if (isStandalone) return;

      if (isInstallPromptDismissed()) return;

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

    if (alwaysShowOnLanding) {
      return () => {
        cancelled = true;
      };
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (isInstallPromptDismissed()) return;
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
  }, [alwaysShowOnLanding]);

  if (suppressedByLanding || dismissed || !platformMode) return null;

  const handleDismiss = () => {
    if (!alwaysShowOnLanding || platformMode === 'android-update') {
      try {
        if (platformMode === 'android-update') {
          localStorage.setItem(UPDATE_DISMISS_KEY, String(latestApkMeta.versionCode));
        } else {
          localStorage.setItem(DISMISS_KEY, '1');
        }
      } catch {
        /* ignore storage error */
      }
    }
    setDismissed(true);
  };

  const handleInstallDesktop = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      try {
        localStorage.setItem(DISMISS_KEY, '1');
      } catch {
        /* ignore */
      }
      setDismissed(true);
    }
    setDeferredPrompt(null);
  };

  const downloadHref = `${latestApkMeta.apkUrl}?v=${latestApkMeta.versionCode}`;

  return (
    <div
      role="region"
      aria-label="Pemberitahuan pasang aplikasi"
      className="fixed bottom-20 sm:bottom-4 inset-x-3 sm:left-4 sm:right-auto sm:max-w-sm z-[950] print:hidden"
    >
      <div className="bg-espresso text-white rounded-2xl shadow-lg border border-white/15 px-4 py-3 flex items-center gap-3">
        <div className="size-10 rounded-xl bg-terracotta flex items-center justify-center shrink-0">
          {platformMode === 'ios' ? (
            <Share className="size-4" aria-hidden="true" />
          ) : platformMode === 'android-update' ? (
            <RefreshCw className="size-4" aria-hidden="true" />
          ) : platformMode === 'android' ? (
            <Smartphone className="size-4" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold leading-snug">
            {platformMode === 'android-update'
              ? `Update APK v${latestApkMeta.versionName} Tersedia`
              : platformMode === 'android'
              ? `Unduh Aplikasi Android v${latestApkMeta.versionName}`
              : 'Pasang DevSalesOS'}
          </div>
          <p className="text-xs text-white/85 leading-snug mt-0.5">
            {platformMode === 'ios'
              ? 'Di Safari iPhone, ketuk Share lalu pilih "Add to Home Screen".'
              : platformMode === 'android-update'
              ? latestApkMeta.releaseNotes || 'Pembaruan aplikasi Android tersedia.'
              : platformMode === 'android'
              ? 'Pasang aplikasi resmi Developer Sales OS di HP Android.'
              : 'Akses lebih cepat langsung dari layar utama.'}
          </p>
        </div>
        {(platformMode === 'android' || platformMode === 'android-update') && (
          <a
            href={downloadHref}
            target={platformMode === 'android-update' ? '_blank' : undefined}
            rel={platformMode === 'android-update' ? 'noopener noreferrer' : undefined}
            download="DeveloperSalesOS.apk"
            className="min-h-11 px-3.5 rounded-xl bg-terracotta text-white text-sm font-bold inline-flex items-center shrink-0 cursor-pointer"
          >
            {platformMode === 'android-update' ? 'Update' : 'Unduh'}
          </a>
        )}
        {platformMode === 'desktop' && deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallDesktop}
            className="min-h-11 px-3.5 rounded-xl bg-terracotta text-white text-sm font-bold inline-flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Pasang
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup pemberitahuan pasang aplikasi"
          className="min-h-11 min-w-11 -mr-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
