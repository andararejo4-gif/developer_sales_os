import React, { useEffect, useMemo, useState } from 'react';
import {
  ReceiptText,
  Search,
  Copy,
  Check,
  Printer,
  Building2,
  MapPin,
  FileText,
  RefreshCw,
} from 'lucide-react';
import type { UnitProperty } from '../data';
import { loadAuthSession } from '../lib/auth/dummy-accounts';

interface DbPricelistUnit {
  id: string;
  unit_code: string;
  cluster?: string;
  type_name?: string;
  lt_m2?: number;
  lb_m2?: number;
  price_idr: number;
  status: string;
  notes?: string;
}

interface PricelistDoc {
  id: string;
  filename: string;
  version?: number;
  extracted_markdown?: string;
  created_at?: string;
}

interface NormalizedUnitRow {
  id: string;
  unitCode: string;
  cluster: string;
  typeName: string;
  ltM2: number;
  lbM2: number;
  priceCash: number;
  price6?: number;
  price12?: number;
  price24?: number;
  status: 'tersedia' | 'hold' | 'booking' | 'terjual';
  notes: string;
}

interface PartnerPricelistPageProps {
  projectId: string;
  projectName: string;
  projectLocation?: string;
  projectType?: string;
  kisaranHarga?: string;
  pricelistFile?: string;
  tenantId?: string;
  fallbackUnits?: UnitProperty[];
}

const formatIdr = (value: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(value || 0)));

function normalizeDbStatus(raw: string): 'tersedia' | 'hold' | 'booking' | 'terjual' {
  const s = String(raw || '').toLowerCase();
  if (s === 'available' || s === 'tersedia') return 'tersedia';
  if (s === 'hold') return 'hold';
  if (s === 'booked' || s === 'booking' || s === 'contract') return 'booking';
  if (s === 'sold' || s === 'terjual') return 'terjual';
  return 'tersedia';
}

const STATUS_BADGE: Record<NormalizedUnitRow['status'], { label: string; cls: string }> = {
  tersedia: { label: 'Tersedia', cls: 'bg-lime-100 text-olive border-lime-200' },
  hold: { label: 'Hold', cls: 'bg-amber-50 text-terracotta border-amber-200' },
  booking: { label: 'Booking', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  terjual: { label: 'Terjual', cls: 'bg-stone-100 text-warmmuted border-warmborder' },
};

export const PartnerPricelistPage: React.FC<PartnerPricelistPageProps> = ({
  projectId,
  projectName,
  projectLocation = '',
  projectType = '',
  kisaranHarga = '',
  pricelistFile = '',
  tenantId = '',
  fallbackUnits = [],
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dbUnits, setDbUnits] = useState<DbPricelistUnit[]>([]);
  const [pricelistDocs, setPricelistDocs] = useState<PricelistDoc[]>([]);
  const [metaProject, setMetaProject] = useState<{
    lokasi?: string;
    tipe?: string;
    kisaran_harga?: string;
    pricelist_file?: string;
  } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | NormalizedUnitRow['status']>('semua');
  const [copiedWa, setCopiedWa] = useState(false);

  const loadPricelist = async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const session = loadAuthSession();
      const params = new URLSearchParams({ projectId });
      if (tenantId) params.set('tenantId', tenantId);
      const res = await fetch(`/api/projects/pricelist?${params.toString()}`, {
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setDbUnits(Array.isArray(json.units) ? json.units : []);
        setPricelistDocs(Array.isArray(json.pricelistDocs) ? json.pricelistDocs : []);
        setMetaProject(json.project || null);
      } else {
        setDbUnits([]);
        setPricelistDocs([]);
      }
    } catch {
      setError('Gagal memuat pricelist proyek dari server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPricelist();
  }, [projectId, tenantId]);

  const rows: NormalizedUnitRow[] = useMemo(() => {
    if (dbUnits.length > 0) {
      return dbUnits.map((u) => ({
        id: String(u.id),
        unitCode: String(u.unit_code || '-'),
        cluster: String(u.cluster || 'Utama'),
        typeName: String(u.type_name || '-'),
        ltM2: Number(u.lt_m2 || 0),
        lbM2: Number(u.lb_m2 || 0),
        priceCash: Number(u.price_idr || 0),
        status: normalizeDbStatus(u.status),
        notes: String(u.notes || ''),
      }));
    }
    if (tenantId === 'andara_rejo_makmur' && fallbackUnits.length > 0) {
      return fallbackUnits.map((u) => ({
        id: String(u.id),
        unitCode: u.namaUnit,
        cluster: u.cluster,
        typeName: u.tipeUnit,
        ltM2: u.luasTanah,
        lbM2: u.luasBangunan,
        priceCash: u.hargaCashKeras,
        price6: u.hargaCash6,
        price12: u.hargaCash12,
        price24: u.hargaCash24,
        status: u.status,
        notes: u.keterangan,
      }));
    }
    return [];
  }, [dbUnits, fallbackUnits, tenantId]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchStatus = statusFilter === 'semua' || r.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        r.unitCode.toLowerCase().includes(q) ||
        r.cluster.toLowerCase().includes(q) ||
        r.typeName.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter]);

  const stats = useMemo(() => {
    const total = rows.length;
    const tersedia = rows.filter((r) => r.status === 'tersedia').length;
    const bookingHold = rows.filter((r) => r.status === 'booking' || r.status === 'hold').length;
    const prices = rows.map((r) => r.priceCash).filter((p) => p > 0);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    return { total, tersedia, bookingHold, minPrice };
  }, [rows]);

  const displayLocation = metaProject?.lokasi || projectLocation || '-';
  const displayType = metaProject?.tipe || projectType || '';
  const displayRange =
    metaProject?.kisaran_harga ||
    kisaranHarga ||
    (stats.minPrice > 0 ? `Mulai ${formatIdr(stats.minPrice)}` : 'Sesuai Pricelist Resmi');
  const displayFile = metaProject?.pricelist_file || pricelistFile || '';

  const handleCopyWaSummary = async () => {
    const avail = rows.filter((r) => r.status === 'tersedia').slice(0, 12);
    const lines = [
      `*PRICELIST RESMI — ${projectName}*`,
      `Lokasi: ${displayLocation}`,
      `Kisaran Harga: ${displayRange}`,
      '',
      avail.length > 0
        ? '*Unit Tersedia:*'
        : pricelistDocs[0]?.extracted_markdown
          ? pricelistDocs[0].extracted_markdown.slice(0, 1000)
          : 'Silakan hubungi tim kami untuk detail unit tersedia.',
      ...avail.map(
        (u) =>
          `• ${u.unitCode} (${u.cluster} · ${u.typeName} LT ${u.ltM2}/LB ${u.lbM2}) — ${formatIdr(u.priceCash)}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="space-y-4 mb-20 md:mb-0">
      {/* Header Proyek Aktif */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-terracotta text-[11px] font-bold border border-amber-200 inline-flex items-center gap-1">
                <ReceiptText className="size-3.5" />
                <span>Pricelist Resmi Proyek</span>
              </span>
              {displayType && (
                <span className="px-2 py-0.5 rounded-md bg-sandstone text-espresso text-[11px] font-semibold border border-warmborder">
                  {displayType}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-espresso truncate">
              {projectName}
            </h2>
            <div className="flex items-center gap-3 flex-wrap text-xs text-warmmuted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 text-terracotta shrink-0" />
                <span>{displayLocation}</span>
              </span>
              <span>&middot;</span>
              <span className="font-semibold text-espresso">{displayRange}</span>
              {displayFile && (
                <>
                  <span>&middot;</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <FileText className="size-3 text-olive" />
                    {displayFile}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => void loadPricelist()}
              disabled={loading}
              className="h-9 px-3 rounded-xl bg-sandstone hover:bg-warmborder text-espresso text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyWaSummary()}
              className="h-9 px-3.5 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedWa ? <Check className="size-3.5 text-lime-300" /> : <Copy className="size-3.5" />}
              <span>{copiedWa ? 'Tersalin untuk WA' : 'Salin Ringkasan WA'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3.5 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="size-3.5 text-terracotta" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Angka */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-sandstone/40 border border-warmborder">
            <p className="text-[11px] text-warmmuted font-medium">Total Unit</p>
            <p className="text-lg font-extrabold text-espresso">{stats.total}</p>
          </div>
          <div className="p-3 rounded-xl bg-lime-50/70 border border-lime-200">
            <p className="text-[11px] text-olive font-medium">Tersedia</p>
            <p className="text-lg font-extrabold text-olive">{stats.tersedia}</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
            <p className="text-[11px] text-terracotta font-medium">Hold / Booking</p>
            <p className="text-lg font-extrabold text-terracotta">{stats.bookingHold}</p>
          </div>
          <div className="p-3 rounded-xl bg-sandstone/40 border border-warmborder">
            <p className="text-[11px] text-warmmuted font-medium">Harga Mulai</p>
            <p className="text-sm sm:text-base font-extrabold text-espresso truncate">
              {stats.minPrice > 0 ? formatIdr(stats.minPrice) : displayRange}
            </p>
          </div>
        </div>

        {/* Filter & Search */}
        <div className="flex flex-col sm:flex-row gap-2.5 print:hidden">
          <div className="relative flex-1">
            <Search className="size-4 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari blok/unit, cluster, atau tipe..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-warmborder bg-white text-xs sm:text-sm text-espresso focus:outline-none focus:border-terracotta"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'tersedia', label: 'Tersedia' },
                { id: 'hold', label: 'Hold' },
                { id: 'booking', label: 'Booking' },
                { id: 'terjual', label: 'Terjual' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-espresso text-white border-espresso'
                    : 'bg-sandstone/50 text-espresso border-warmborder hover:bg-sandstone'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* Daftar Unit Pricelist */}
      {filteredRows.length > 0 ? (
        <div className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-xs">
          {/* Tabel Desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-sandstone/50 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Cluster</th>
                  <th className="py-3 px-4">Tipe &amp; Luas</th>
                  <th className="py-3 px-4 text-right">Harga Resmi</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warmborder/60 text-xs">
                {filteredRows.map((u) => {
                  const badge = STATUS_BADGE[u.status];
                  return (
                    <tr key={u.id} className="hover:bg-sandstone/20 transition-colors">
                      <td className="py-3 px-4 font-extrabold text-espresso">{u.unitCode}</td>
                      <td className="py-3 px-4 text-espresso">{u.cluster}</td>
                      <td className="py-3 px-4 text-espresso">
                        <span className="font-semibold">{u.typeName}</span>
                        {(u.ltM2 > 0 || u.lbM2 > 0) && (
                          <span className="text-warmmuted ml-1.5">
                            (LT {u.ltM2} / LB {u.lbM2} m²)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-espresso tabular-nums">
                        {u.priceCash > 0 ? formatIdr(u.priceCash) : '-'}
                        {u.price12 && u.price12 > 0 && (
                          <div className="text-[10px] font-normal text-warmmuted">
                            12x: {formatIdr(u.price12)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-warmmuted max-w-xs truncate">{u.notes || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Kartu Mobile */}
          <div className="md:hidden divide-y divide-warmborder">
            {filteredRows.map((u) => {
              const badge = STATUS_BADGE[u.status];
              return (
                <div key={u.id} className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-extrabold text-sm text-espresso">
                      {u.unitCode} · <span className="font-semibold text-warmmuted">{u.cluster}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-warmmuted">
                      {u.typeName}
                      {(u.ltM2 > 0 || u.lbM2 > 0) && ` · LT ${u.ltM2}/LB ${u.lbM2} m²`}
                    </span>
                    <span className="font-extrabold text-espresso tabular-nums">
                      {u.priceCash > 0 ? formatIdr(u.priceCash) : '-'}
                    </span>
                  </div>
                  {u.notes && <p className="text-[11px] text-warmmuted">{u.notes}</p>}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        !loading &&
        pricelistDocs.length === 0 && (
          <div className="bg-white border border-warmborder rounded-2xl p-8 text-center space-y-2">
            <Building2 className="size-8 text-warmmuted mx-auto" />
            <p className="text-sm font-bold text-espresso">
              Pricelist unit untuk {projectName} belum tersedia
            </p>
            <p className="text-xs text-warmmuted max-w-md mx-auto">
              Admin atau tim IT developer dapat mengunggah file pricelist atau menambahkan daftar unit pada proyek ini agar langsung tampil di portal mitra.
            </p>
          </div>
        )
      )}

      {/* Dokumen Pricelist Resmi (Hasil Ekstraksi PDF/Excel bila ada) */}
      {pricelistDocs.length > 0 && (
        <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-terracotta shrink-0" />
            <h3 className="text-sm font-extrabold text-espresso">
              Dokumen Pricelist Resmi ({pricelistDocs.length})
            </h3>
          </div>
          <div className="space-y-3">
            {pricelistDocs.map((doc) => (
              <div key={doc.id} className="p-3.5 rounded-xl bg-sandstone/30 border border-warmborder space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-espresso">{doc.filename}</span>
                  {doc.version && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-white border border-warmborder text-warmmuted font-mono">
                      v{doc.version}
                    </span>
                  )}
                </div>
                {doc.extracted_markdown && (
                  <pre className="text-[11px] text-espresso whitespace-pre-wrap font-sans bg-white p-3 rounded-lg border border-warmborder max-h-80 overflow-y-auto leading-relaxed">
                    {doc.extracted_markdown}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
