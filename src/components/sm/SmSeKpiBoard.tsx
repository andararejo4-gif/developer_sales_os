import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadAuthSession, loadImpersonatorBackup } from '../../lib/auth/dummy-accounts';

type ScorecardRow = {
  komponen: string;
  bobot: string;
  target: string;
  capaian: string;
  poin: string;
  note?: string;
};

type DailyReportItem = {
  id: number;
  item: string;
  target: string;
  realisasi: string;
  catatan: string;
};

type SeKpiSnapshot = {
  seId: string;
  seEmail: string;
  seName: string;
  staffCode: string;
  scorecardPoin: number;
  scorecardKategori: string;
  metrics: {
    totalValidLeadsCount: number;
    qualifiedProspectsCount: number;
    visitsCount: number;
    bookingsCount: number;
    netSalesCount: number;
    netSalesRevenueIdr: number;
    waSlaCompliancePercent: number;
    totalPostingToday: number;
    leadsTodayValidCount: number;
  };
  laporanHariIni: string;
  quickStatus?: { checkedIn?: boolean; reportSavedAt?: string | null };
};

type SeKpiDetail = {
  seEmail: string;
  seName: string;
  periods: Record<
    string,
    {
      title: string;
      leadsCount: number;
      qualifiedCount: number;
      bookingsCount: number;
      score: number;
      maxScore: number;
      tier: string;
      meta: string;
    }
  >;
  metrics: SeKpiSnapshot['metrics'] & {
    hotProspectsCount: number;
    warmProspectsCount: number;
    appointmentsCount: number;
    writtenOffersCount: number;
    activePipelineValueIdr: number;
    monthlyTargetRevenueIdr: number;
    referralsCount: number;
    waAvgResponseSeconds: number | null;
    waConnectionStatus: string;
  };
  scorecard: { totalPoints: number; category: string; rows: ScorecardRow[] };
  dailyReportItems: DailyReportItem[];
  dailyActivityCounters: {
    dialCount: number;
    connectedCallCount: number;
    canvassingContacts: number;
    canvassingBrochures: number;
    canvassingLeads: number;
    postedReels: number;
    postedWaStatus: number;
    postedStories: number;
    hambatanBantuan: string;
  };
};

function authHeaders(): HeadersInit {
  const session = loadAuthSession();
  const impersonator = loadImpersonatorBackup();
  return {
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...(impersonator && session?.tenantId ? { 'X-Impersonate-Tenant': session.tenantId } : {}),
    ...(impersonator && session?.email ? { 'X-Impersonate-Email': session.email } : {}),
  };
}

function formatIdr(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export function SmSeKpiBoard({ projectName }: { projectName: string }) {
  const [items, setItems] = useState<SeKpiSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [detail, setDetail] = useState<SeKpiDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [period, setPeriod] = useState<'harian' | 'minggu' | 'bulan'>('bulan');

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/sm/se-kpis', {
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setItems([]);
        setError(json.error || 'Gagal memuat KPI SE tenant.');
        return;
      }
      setItems(Array.isArray(json.items) ? json.items : []);
    } catch {
      setItems([]);
      setError('Gagal memuat KPI SE tenant.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const openDetail = async (seEmail: string) => {
    setSelectedEmail(seEmail);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/sm/se-kpis/detail?seEmail=${encodeURIComponent(seEmail)}`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memuat detail KPI SE.');
        return;
      }
      setDetail(json.data as SeKpiDetail);
    } catch {
      setError('Gagal memuat detail KPI SE.');
    } finally {
      setDetailLoading(false);
    }
  };

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        acc.leads += Number(item.metrics?.totalValidLeadsCount || 0);
        acc.visits += Number(item.metrics?.visitsCount || 0);
        acc.bookings += Number(item.metrics?.bookingsCount || 0);
        acc.score += Number(item.scorecardPoin || 0);
        return acc;
      },
      { leads: 0, visits: 0, bookings: 0, score: 0 }
    );
  }, [items]);

  const avgScore = items.length > 0 ? Math.round(totals.score / items.length) : 0;
  const periodData = detail?.periods?.[period];

  return (
    <section className="space-y-4" aria-label="KPI seluruh SE tenant">
      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-olive uppercase tracking-wide">Tim SE Tenant</p>
          <h2 className="text-lg font-extrabold text-espresso mt-1">KPI Lengkap Sales Executive</h2>
          <p className="text-xs text-warmmuted mt-1">
            {projectName}: seluruh SE aktif di tenant ini. Data tenant lain tidak ditampilkan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadBoard()}
          className="min-h-[42px] px-4 rounded-xl border border-warmborder bg-white text-espresso text-xs font-bold hover:bg-sandstone"
        >
          Muat Ulang
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] font-bold text-warmmuted uppercase">SE Aktif Tenant</p>
          <p className="text-2xl font-extrabold text-espresso mt-1 tabular-nums">{items.length} Orang</p>
        </div>
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] font-bold text-warmmuted uppercase">Total Lead Valid</p>
          <p className="text-2xl font-extrabold text-terracotta mt-1 tabular-nums">{totals.leads}</p>
        </div>
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] font-bold text-warmmuted uppercase">Kunjungan / Booking</p>
          <p className="text-2xl font-extrabold text-olive mt-1 tabular-nums">
            {totals.visits} / {totals.bookings}
          </p>
        </div>
        <div className="bg-white border border-warmborder rounded-2xl p-4">
          <p className="text-[11px] font-bold text-warmmuted uppercase">Rata-rata Scorecard</p>
          <p className="text-2xl font-extrabold text-espresso mt-1 tabular-nums">{avgScore} Poin</p>
        </div>
      </div>

      {error && (
        <p className="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3" role="alert">
          {error}
        </p>
      )}

      <div className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                <th className="py-3 px-4">Nama SE</th>
                <th className="py-3 px-4">Lead / BANT</th>
                <th className="py-3 px-4">Kunjungan</th>
                <th className="py-3 px-4">Booking / Net</th>
                <th className="py-3 px-4">SLA WA</th>
                <th className="py-3 px-4">Omzet</th>
                <th className="py-3 px-4">Laporan</th>
                <th className="py-3 px-4 text-right">Scorecard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warmborder text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-xs text-warmmuted">
                    Memuat KPI SE tenant...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-xs text-warmmuted">
                    Belum ada SE aktif di tenant ini.
                  </td>
                </tr>
              ) : (
                items.map((se) => (
                  <tr key={se.seId} className="hover:bg-sandstone/40">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void openDetail(se.seEmail)}
                        className="text-left font-bold text-espresso hover:text-terracotta"
                      >
                        {se.seName}
                        <span className="block text-xs font-medium text-warmmuted">{se.seEmail}</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold tabular-nums">
                      {se.metrics.totalValidLeadsCount} lead / {se.metrics.qualifiedProspectsCount} prospek
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">{se.metrics.visitsCount} kunjungan</td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      <span className="font-bold text-terracotta">{se.metrics.bookingsCount}</span> booking /{' '}
                      <strong className="text-olive">{se.metrics.netSalesCount} net</strong>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">{se.metrics.waSlaCompliancePercent}%</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{formatIdr(se.metrics.netSalesRevenueIdr)}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          se.laporanHariIni === 'tepat_waktu' ? 'bg-lime-100 text-olive' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {se.laporanHariIni === 'tepat_waktu' ? 'Terkirim' : 'Belum kirim'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-espresso tabular-nums">
                      {se.scorecardPoin}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedEmail && (
        <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-olive uppercase">Detail KPI SE</p>
              <h3 className="text-base font-extrabold text-espresso">{detail?.seName || selectedEmail}</h3>
            </div>
            <div className="flex items-center gap-2">
              {(['harian', 'minggu', 'bulan'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold ${
                    period === key ? 'bg-espresso text-white' : 'bg-sandstone text-espresso'
                  }`}
                >
                  {key === 'harian' ? 'Harian' : key === 'minggu' ? 'Mingguan' : 'Bulanan'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSelectedEmail(null);
                  setDetail(null);
                }}
                className="min-h-[36px] px-3 rounded-lg border border-warmborder text-xs font-bold"
              >
                Tutup
              </button>
            </div>
          </div>

          {detailLoading || !detail ? (
            <p className="text-xs text-warmmuted">Memuat detail KPI...</p>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl bg-sandstone/60 p-3">
                  <p className="text-[11px] font-bold text-warmmuted uppercase">{periodData?.title || 'Skor'}</p>
                  <p className="text-xl font-extrabold text-espresso tabular-nums">
                    {periodData?.score ?? detail.scorecard.totalPoints}
                  </p>
                  <p className="text-[11px] text-warmmuted mt-1">{periodData?.tier || detail.scorecard.category}</p>
                </div>
                <div className="rounded-xl bg-sandstone/60 p-3">
                  <p className="text-[11px] font-bold text-warmmuted uppercase">Lead / Prospek</p>
                  <p className="text-xl font-extrabold text-espresso tabular-nums">
                    {periodData?.leadsCount ?? detail.metrics.totalValidLeadsCount} /{' '}
                    {periodData?.qualifiedCount ?? detail.metrics.qualifiedProspectsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-sandstone/60 p-3">
                  <p className="text-[11px] font-bold text-warmmuted uppercase">Booking / Omzet</p>
                  <p className="text-xl font-extrabold text-espresso tabular-nums">{detail.metrics.bookingsCount}</p>
                  <p className="text-[11px] text-warmmuted mt-1">{formatIdr(detail.metrics.netSalesRevenueIdr)}</p>
                </div>
                <div className="rounded-xl bg-sandstone/60 p-3">
                  <p className="text-[11px] font-bold text-warmmuted uppercase">WA SLA / Posting</p>
                  <p className="text-xl font-extrabold text-espresso tabular-nums">
                    {detail.metrics.waSlaCompliancePercent}% / {detail.metrics.totalPostingToday}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-espresso mb-2">Scorecard 7 Komponen</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-warmmuted uppercase">
                        <th className="py-2 pr-3">Komponen</th>
                        <th className="py-2 pr-3">Bobot</th>
                        <th className="py-2 pr-3">Target</th>
                        <th className="py-2 pr-3">Capaian</th>
                        <th className="py-2 text-right">Poin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.scorecard.rows.map((row) => (
                        <tr key={row.komponen} className="border-t border-warmborder">
                          <td className="py-2 pr-3 font-semibold text-espresso">{row.komponen}</td>
                          <td className="py-2 pr-3">{row.bobot}</td>
                          <td className="py-2 pr-3">{row.target}</td>
                          <td className="py-2 pr-3">{row.capaian}</td>
                          <td className="py-2 text-right font-bold">{row.poin}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-espresso mb-2">13 Item Laporan Harian</h4>
                <ul className="space-y-2">
                  {detail.dailyReportItems.map((item) => (
                    <li key={item.id} className="rounded-xl border border-warmborder p-3">
                      <p className="text-xs font-bold text-espresso">{item.item}</p>
                      <p className="text-xs text-warmmuted mt-1">
                        Target {item.target} · Realisasi {item.realisasi}
                      </p>
                      {item.catatan ? <p className="text-xs text-espresso mt-1">{item.catatan}</p> : null}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-sandstone/60 p-3">
                  Dial / tersambung: {detail.dailyActivityCounters.dialCount} / {detail.dailyActivityCounters.connectedCallCount}
                </div>
                <div className="rounded-xl bg-sandstone/60 p-3">
                  Canvassing: {detail.dailyActivityCounters.canvassingContacts} kontak
                </div>
                <div className="rounded-xl bg-sandstone/60 p-3">
                  Posting: {detail.dailyActivityCounters.postedReels} reel / {detail.dailyActivityCounters.postedWaStatus} WA /{' '}
                  {detail.dailyActivityCounters.postedStories} story
                </div>
                <div className="rounded-xl bg-sandstone/60 p-3">
                  Hambatan: {detail.dailyActivityCounters.hambatanBantuan || '-'}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
