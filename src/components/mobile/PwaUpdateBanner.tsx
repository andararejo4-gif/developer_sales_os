import React, { useEffect, useState } from 'react';

type UpdateSW = (reloadPage?: boolean) => Promise<void>;

export const PwaUpdateBanner: React.FC = () => {
  const [updateSW, setUpdateSW] = useState<UpdateSW | null>(null);

  useEffect(() => {
    const onNeedRefresh = (event: Event) => {
      const detail = (event as CustomEvent<{ updateSW?: UpdateSW }>).detail;
      if (detail?.updateSW) setUpdateSW(() => detail.updateSW as UpdateSW);
    };
    window.addEventListener('dsos:sw-update-available', onNeedRefresh);
    return () => window.removeEventListener('dsos:sw-update-available', onNeedRefresh);
  }, []);

  if (!updateSW) return null;

  return (
    <div
      role="status"
      className="fixed top-3 inset-x-3 md:left-auto md:right-4 md:max-w-sm z-50 print:hidden"
    >
      <div className="bg-espresso text-white rounded-2xl shadow-lg border border-white/15 px-4 py-3 flex items-center gap-3">
        <p className="text-sm font-semibold leading-snug flex-1">Versi baru siap. Muat ulang agar data dan unduhan memakai berkas terbaru.</p>
        <button
          type="button"
          onClick={() => void updateSW(true)}
          className="min-h-11 px-3.5 rounded-xl bg-terracotta text-white text-sm font-bold shrink-0 cursor-pointer"
        >
          Muat ulang
        </button>
      </div>
    </div>
  );
};
