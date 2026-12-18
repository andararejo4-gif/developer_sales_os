import React, { useCallback, useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface FeatureFlagRow {
  feature_key: string;
  is_enabled: boolean;
  description: string;
  updated_by?: string | null;
}

export const PlatformFeatureFlagsCard: React.FC = () => {
  const [flags, setFlags] = useState<FeatureFlagRow[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadFlags = useCallback(async () => {
    const token = loadAuthSession()?.token || '';
    try {
      const res = await fetch('/api/platform/feature-flags', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const json = await res.json();
      if (res.ok && json.ok && Array.isArray(json.flags)) {
        setFlags(json.flags);
      }
    } catch {
      /* abaikan error jaringan sementara */
    }
  }, []);

  useEffect(() => {
    void loadFlags();
  }, [loadFlags]);

  const toggleFlag = async (flag: FeatureFlagRow) => {
    const token = loadAuthSession()?.token || '';
    setBusyKey(flag.feature_key);
    try {
      const res = await fetch('/api/platform/feature-flags', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          featureKey: flag.feature_key,
          isEnabled: !flag.is_enabled,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.flag) {
        setFlags((prev) => prev.map((f) => (f.feature_key === flag.feature_key ? json.flag : f)));
      }
    } finally {
      setBusyKey(null);
    }
  };

  if (flags.length === 0) return null;

  return (
    <div className="rounded-2xl border border-warmborder bg-white p-4 shadow-xs space-y-3">
      <div className="flex items-center gap-2">
        <SlidersHorizontal className="size-4 text-terracotta" />
        <div>
          <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider">
            Kontrol Fitur Platform Global (Superadmin TI)
          </h4>
          <p className="text-[11px] text-warmmuted">
            Aktifkan atau nonaktifkan modul Dashboard Pengguna &amp; Dashboard Bank/BPR secara global (misal saat belum ada bank yang memakai sistem).
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {flags.map((f) => (
          <div
            key={f.feature_key}
            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-warmborder bg-sandstone/20"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-espresso font-mono">{f.feature_key.replace(/_/g, ' ')}</div>
              <div className="text-[11px] text-warmmuted">{f.description}</div>
            </div>
            <button
              type="button"
              disabled={busyKey === f.feature_key}
              onClick={() => void toggleFlag(f)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors shrink-0 ${
                f.is_enabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {busyKey === f.feature_key ? '...' : f.is_enabled ? 'AKTIF' : 'NONAKTIF'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
