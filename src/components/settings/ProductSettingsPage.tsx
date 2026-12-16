import { lazy, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Plus, RefreshCw, Search } from 'lucide-react';
import type { UnitProperty } from '../../data';
import type { DashboardView } from '../../lib/navigation/router';

const CommissionSettingsModal = lazy(() =>
  import('../CommissionSettingsModal').then((m) => ({ default: m.CommissionSettingsModal }))
);

interface ProductSettingsPageProps {
  role: string;
  projectId: string;
  projectName: string;
  units: UnitProperty[];
  initialTab?: string;
  onAddUnit: () => void;
  onSyncUnits: () => void;
  onOpenView: (view: DashboardView, tab?: string) => void;
}

type TabId = 'unit' | 'harga' | 'komisi';

const TABS: { id: TabId; label: string }[] = [
  { id: 'unit', label: 'Daftar Unit' },
  { id: 'harga', label: 'Harga & Skema' },
  { id: 'komisi', label: 'Komisi & Mitra' },
];

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0);

const STATUS_STYLES: Record<string, string> = {
  tersedia: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  hold: 'bg-amber-50 text-amber-700 border-amber-200',
  booking: 'bg-sky-50 text-sky-700 border-sky-200',
  terjual: 'bg-stone-100 text-stone-600 border-stone-200',
};

export function ProductSettingsPage({
  role,
  projectId,
  projectName,
  units,
  initialTab,
  onAddUnit,
  onSyncUnits,
  onOpenView,
}: ProductSettingsPageProps) {
  const [tab, setTab] = useState<TabId>(() => (TABS.some((t) => t.id === initialTab) ? (initialTab as TabId) : 'unit'));
  const [query, setQuery] = useState<string>('');

  useEffect(() => {
    if (initialTab && TABS.some((t) => t.id === initialTab)) setTab(initialTab as TabId);
  }, [initialTab]);

  const canManage = ['ADMIN', 'SM', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return units;
    return units.filter(
      (unit) =>
        unit.namaUnit.toLowerCase().includes(q) ||
        unit.cluster.toLowerCase().includes(q) ||
        unit.tipeUnit.toLowerCase().includes(q)
    );
  }, [units, query]);

  const clusterSummary = useMemo(() => {
    const map = new Map<string, { total: number; tersedia: number; min: number; max: number }>();
    for (const unit of units) {
      const current = map.get(unit.cluster) ?? { total: 0, tersedia: 0, min: Number.MAX_SAFE_INTEGER, max: 0 };
      current.total += 1;
      if (unit.status === 'tersedia') current.tersedia += 1;
      current.min = Math.min(current.min, unit.hargaCashKeras || Number.MAX_SAFE_INTEGER);
      current.max = Math.max(current.max, unit.hargaCashKeras || 0);
      map.set(unit.cluster, current);
    }
    return Array.from(map.entries()).map(([cluster, value]) => ({
      cluster,
      total: value.total,
      tersedia: value.tersedia,
      min: value.min === Number.MAX_SAFE_INTEGER ? 0 : value.min,
      max: value.max,
    }));
  }, [units]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
        <h2 className="text-lg font-extrabold text-espresso">Produk &amp; Harga</h2>
        <p className="text-xs text-warmmuted mt-1">
          Unit, harga, dan komisi untuk {projectName} dalam satu halaman.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {canManage && (
            <button
              type="button"
              onClick={onAddUnit}
              className="h-9 px-3.5 rounded-xl bg-espresso text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-espresso/90 cursor-pointer"
            >
              <Plus className="size-3.5" /> Tambah unit
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={onSyncUnits}
              className="h-9 px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold flex items-center gap-1.5 hover:bg-sandstone cursor-pointer"
            >
              <RefreshCw className="size-3.5" /> Sinkronkan ke website
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenView('website')}
            className="h-9 px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold flex items-center gap-1.5 hover:bg-sandstone cursor-pointer"
          >
            <ExternalLink className="size-3.5" /> Pratinjau website
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-espresso text-white border-espresso'
                : 'bg-white text-warmmuted border-warmborder hover:text-espresso'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'unit' && (
        <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-warmborder flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm font-bold text-espresso">
              {units.length} unit · {units.filter((u) => u.status === 'tersedia').length} tersedia
            </p>
            <div className="relative">
              <Search className="size-3.5 text-warmmuted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari unit atau cluster"
                className="h-9 pl-8 pr-3 w-full sm:w-64 rounded-xl border border-warmborder bg-sandstone text-xs text-espresso focus:outline-none focus:ring-1 focus:ring-terracotta"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-sandstone/60 text-warmmuted">
                <tr>
                  <th className="text-left font-semibold px-4 py-2.5">Unit</th>
                  <th className="text-left font-semibold px-4 py-2.5">Cluster</th>
                  <th className="text-left font-semibold px-4 py-2.5">LT / LB</th>
                  <th className="text-right font-semibold px-4 py-2.5 whitespace-nowrap">Cash Keras</th>
                  <th className="text-right font-semibold px-4 py-2.5 whitespace-nowrap">Cash 6 Bln</th>
                  <th className="text-right font-semibold px-4 py-2.5 whitespace-nowrap">Cash 12 Bln</th>
                  <th className="text-right font-semibold px-4 py-2.5 whitespace-nowrap">Cash 24 Bln</th>
                  <th className="text-left font-semibold px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warmborder">
                {filteredUnits.slice(0, 25).map((unit) => (
                  <tr key={unit.id} className="hover:bg-sandstone/40">
                    <td className="px-4 py-2.5 font-bold text-espresso whitespace-nowrap">{unit.namaUnit}</td>
                    <td className="px-4 py-2.5 text-warmmuted whitespace-nowrap">{unit.cluster}</td>
                    <td className="px-4 py-2.5 text-warmmuted whitespace-nowrap">{unit.luasTanah} / {unit.luasBangunan}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-espresso tabular-nums whitespace-nowrap">{rupiah(unit.hargaCashKeras)}</td>
                    <td className="px-4 py-2.5 text-right text-warmmuted tabular-nums whitespace-nowrap">{rupiah(unit.hargaCash6)}</td>
                    <td className="px-4 py-2.5 text-right text-warmmuted tabular-nums whitespace-nowrap">{rupiah(unit.hargaCash12)}</td>
                    <td className="px-4 py-2.5 text-right text-warmmuted tabular-nums whitespace-nowrap">{rupiah(unit.hargaCash24)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${STATUS_STYLES[unit.status] || 'bg-sandstone text-espresso border-warmborder'}`}>
                        {unit.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredUnits.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-warmmuted">
                      Belum ada unit yang cocok. {canManage ? 'Tambahkan unit baru untuk memulai.' : ''}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-warmborder flex items-center justify-between gap-3">
            <p className="text-[11px] text-warmmuted">
              {filteredUnits.length > 25 ? `Menampilkan 25 dari ${filteredUnits.length} unit.` : 'Semua unit ditampilkan.'}
            </p>
            <button
              type="button"
              onClick={() => onOpenView('unit_park')}
              className="h-9 px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold hover:bg-sandstone cursor-pointer"
            >
              Kelola unit lengkap
            </button>
          </div>
        </div>
      )}

      {tab === 'harga' && (
        <div className="space-y-3">
          <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-warmborder">
              <p className="text-sm font-bold text-espresso">Ringkasan harga per cluster</p>
              <p className="text-[11px] text-warmmuted mt-0.5">
                Harga tunai keras. Skema tempo 6/12/24 bulan dan KPR diatur di editor unit.
              </p>
            </div>
            <ul className="divide-y divide-warmborder">
              {clusterSummary.map((row) => (
                <li key={row.cluster} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-espresso">{row.cluster}</p>
                    <p className="text-[11px] text-warmmuted">{row.total} unit · {row.tersedia} tersedia</p>
                  </div>
                  <p className="text-xs font-semibold text-espresso shrink-0">
                    {rupiah(row.min)} – {rupiah(row.max)}
                  </p>
                </li>
              ))}
              {clusterSummary.length === 0 && (
                <li className="px-4 py-8 text-center text-xs text-warmmuted">
                  Belum ada unit. Tambahkan unit dulu agar ringkasan harga muncul.
                </li>
              )}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenView('unit_park')}
              className="h-9 px-3.5 rounded-xl bg-espresso text-white text-xs font-semibold hover:bg-espresso/90 cursor-pointer"
            >
              Ubah skema bayar per unit
            </button>
            <button
              type="button"
              onClick={() => onOpenView('pricelist')}
              className="h-9 px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold hover:bg-sandstone cursor-pointer"
            >
              Buka pricelist mitra
            </button>
          </div>
        </div>
      )}

      {tab === 'komisi' && (
        <CommissionSettingsModal
          variant="page"
          projectId={projectId}
          projectName={projectName}
          onSaved={() => undefined}
        />
      )}
    </div>
  );
}
