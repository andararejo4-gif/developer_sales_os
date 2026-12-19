// ============================================================================
// CONTENT ANALYTICS & AUDIT PANEL — DEVELOPER SALES OS (SE & SM)
// Multi-Platform Analytics via Zernio + Audit Engine (Outlier, Shares/Reach, Saves/Reach)
// ============================================================================

import { useCallback, useEffect, useState } from 'react';
import { usePageLoading } from '../ui/WorkspaceLoading';
import {
  BarChart3,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Share2,
  Bookmark,
  Eye,
  Users,
  Award,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Layers,
  ShieldAlert,
  Sparkles,
  Lock,
} from 'lucide-react';
import type { ContentTrack } from '../../lib/content-calendar/types';

export interface SlotAnalyticsMiniBadge {
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  outlierMultiple: number;
  tier: 'WINNER' | 'STRONG' | 'AVERAGE' | 'UNDERPERFORM';
  platform: string;
}

interface NormalizedPost {
  id: string;
  latePostId: string;
  ownerKey: string;
  ownerLabel: string;
  platform: string;
  accountUsername: string;
  publishedAt: string;
  lastUpdated: string | null;
  platformPostUrl: string;
  thumbnailUrl: string;
  title: string;
  captionPreview: string;
  slotId: string | null;
  funnelStage: 'TOFU' | 'MOFU' | 'BOFU' | 'EXTERNAL';
  themeLabel: string;
  contentFormat: 'CAROUSEL' | 'SINGLE_POSTER' | 'VIDEO' | 'OTHER';
  isFromCalendar: boolean;
  views: number;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  follows: number;
  engagementRate: number;
  holdAt3sPct: number | null;
  avgWatchTimeSec: number | null;
  outlierMultiple: number;
  sharesPerReachPct: number;
  savesPerReachPct: number;
  followsPerReachPct: number;
  tier: 'WINNER' | 'STRONG' | 'AVERAGE' | 'UNDERPERFORM';
}

interface BreakdownItem {
  key: string;
  label: string;
  postCount: number;
  avgViews: number;
  medianViews: number;
  avgOutlier: number;
  avgSharesPerReachPct: number;
  avgSavesPerReachPct: number;
  avgEngagementRate?: number;
  totalShares: number;
  totalSaves: number;
}

interface DiagnosisItem {
  id: string;
  severity: 'positive' | 'warning' | 'action';
  category: string;
  headline: string;
  evidence: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

interface TeamRow {
  ownerKey: string;
  ownerLabel: string;
  platforms: string[];
  postCount: number;
  calendarLinkedCount: number;
  totalViews: number;
  totalReach: number;
  totalShares: number;
  totalSaves: number;
  avgOutlier: number;
  winnerCount: number;
  bestPlatform: string;
}

interface AnalyticsApiResponse {
  ok: boolean;
  error?: string;
  scope: 'PERSONAL' | 'OFFICIAL' | 'TEAM';
  platformFilter: string;
  days: number;
  syncedAt: string;
  fromCache: boolean;
  hasAnalyticsAccess: boolean;
  connectedAccounts: Array<{
    ownerKey: string;
    platform: string;
    username: string;
    accountId: string;
  }>;
  overview: {
    totalPosts: number;
    calendarLinkedPosts: number;
    totalViews: number;
    totalReach: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    totalSaves: number;
    totalFollows: number;
    avgOutlierMultiple: number;
    avgSharesPerReachPct: number;
    avgSavesPerReachPct: number;
    winnerPostsCount: number;
    totalFollowers: number;
    followerGrowth: number;
  };
  posts: NormalizedPost[];
  slotMetricsMap: Record<string, SlotAnalyticsMiniBadge>;
  audit: {
    sampleSize: number;
    sufficientSample: boolean;
    minRecommendedPosts: number;
    medianViewsOverall: number;
    topPosts: NormalizedPost[];
    bottomPosts: NormalizedPost[];
    byPlatform: BreakdownItem[];
    byTheme: BreakdownItem[];
    byFormat: BreakdownItem[];
    diagnoses: DiagnosisItem[];
    doMore: string[];
    stopDoing: string[];
  };
  teamLeaderboard?: TeamRow[];
  briefArchitecture: {
    version: string;
    enabled: boolean;
    statusNote: string;
    sampleSize: number;
    readyForInjection: boolean;
    bankKontenSyncHooks: {
      winnerSlotIds: string[];
      remixCandidateSlotIds: string[];
    };
  };
}

interface ContentAnalyticsPanelProps {
  projectId: string;
  projectName: string;
  track: ContentTrack;
  userEmail: string;
  userRole: string;
  isDemoMode?: boolean;
  onOpenConnectModal?: () => void;
  onSlotMetricsLoaded?: (map: Record<string, SlotAnalyticsMiniBadge>) => void;
}

const PLATFORM_CHIPS = [
  { id: 'all', label: 'Semua Platform' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'twitter', label: 'X' },
  { id: 'threads', label: 'Threads' },
  { id: 'linkedin', label: 'LinkedIn' },
];

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function latestMetricUpdate(posts: NormalizedPost[]): string | null {
  const timestamps = posts
    .map((post) => post.lastUpdated)
    .filter((value): value is string => Boolean(value))
    .map((value) => Date.parse(value))
    .filter(Number.isFinite);
  if (!timestamps.length) return null;
  return new Date(Math.max(...timestamps)).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  });
}

function tierBadgeClass(tier: NormalizedPost['tier']): string {
  if (tier === 'WINNER') return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  if (tier === 'STRONG') return 'bg-sky-100 text-sky-900 border-sky-300';
  if (tier === 'AVERAGE') return 'bg-amber-100 text-amber-900 border-amber-300';
  return 'bg-rose-100 text-rose-900 border-rose-300';
}

export function ContentAnalyticsPanel({
  projectId,
  projectName,
  track,
  userEmail,
  userRole,
  isDemoMode = false,
  onOpenConnectModal,
  onSlotMetricsLoaded,
}: ContentAnalyticsPanelProps) {
  const roleUpper = String(userRole || 'SE').toUpperCase();
  const isManager = ['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(roleUpper);

  const [scope, setScope] = useState<'self' | 'official' | 'team'>(() =>
    isManager && track === 'OFFICIAL' ? 'official' : 'self'
  );
  const [platform, setPlatform] = useState<string>('all');
  const [days, setDays] = useState<30 | 90>(30);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageLoading(!isDemoMode && (loading || refreshing),
    refreshing ? 'Memperbarui analitik Zernio…' : 'Memuat analitik konten…', !!error);
  const [data, setData] = useState<AnalyticsApiResponse | null>(null);

  useEffect(() => {
    if (!isManager) {
      setScope('self');
    } else if (scope !== 'team') {
      setScope(track === 'OFFICIAL' ? 'official' : 'self');
    }
  }, [track, isManager]);

  const loadAnalytics = useCallback(
    async (forceRefresh = false) => {
      if (isDemoMode) return;
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({
          scope,
          track,
          projectId,
          platform,
          days: String(days),
        });
        if (forceRefresh) qs.set('refresh', '1');
        const res = await fetch(`/api/se/content-analytics?${qs.toString()}`, {
          credentials: 'include',
          headers: {
            'X-User-Email': userEmail,
            'X-User-Role': userRole,
          },
        });
        const json = (await res.json()) as AnalyticsApiResponse;
        if (!res.ok || !json.ok) {
          throw new Error(json.error || `Gagal memuat analitik (HTTP ${res.status})`);
        }
        setData(json);
        if (onSlotMetricsLoaded && json.slotMetricsMap) {
          onSlotMetricsLoaded(json.slotMetricsMap);
        }
      } catch (e: any) {
        setError(e?.message || 'Gagal mengambil data analitik dari Zernio.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [scope, track, projectId, platform, days, isDemoMode, onSlotMetricsLoaded]
  );

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  if (isDemoMode) {
    return (
      <div className="p-6 text-center text-sm text-warmmuted bg-sandstone/40 rounded-2xl border border-warmborder m-4">
        Mode Demo aktif — Analitik Zernio live hanya tersedia pada akun produksi yang terhubung ke social media.
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-sandstone/20 min-h-[520px]">
      {/* Header Controls: Scope (SM/SE), Days, Sync Button */}
      <div className="bg-white rounded-2xl border border-warmborder p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-espresso text-white flex items-center justify-center">
              <BarChart3 className="size-4.5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-espresso">
                Analitik &amp; Audit Konten Multi-Platform
              </h3>
              <p className="text-xs text-warmmuted">
                {projectName} · Data live Zernio (Outlier Multiple, Share/Reach, Save/Reach)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Switcher khusus SM / Admin */}
            {isManager && (
              <div className="flex p-1 bg-sandstone rounded-xl border border-warmborder text-xs">
                {(
                  [
                    { id: 'self', label: 'Akun Saya' },
                    { id: 'official', label: 'Official Proyek' },
                    { id: 'team', label: 'Rekap Tim SE' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScope(item.id)}
                    className={`px-2.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      scope === item.id
                        ? 'bg-espresso text-white shadow-xs'
                        : 'text-warmmuted hover:text-espresso'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {/* Rentang Hari */}
            <div className="flex p-1 bg-sandstone rounded-xl border border-warmborder text-xs">
              {([30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    days === d ? 'bg-white text-espresso shadow-xs' : 'text-warmmuted'
                  }`}
                >
                  {d} Hari
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadAnalytics(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Menyinkronkan...' : 'Sync Zernio'}
            </button>
          </div>
        </div>

        {/* Multi-Platform Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-warmborder/60">
          {PLATFORM_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setPlatform(chip.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                platform === chip.id
                  ? 'bg-espresso text-white border-espresso'
                  : 'bg-sandstone/50 text-warmmuted border-warmborder hover:text-espresso'
              }`}
            >
              {chip.label}
            </button>
          ))}
          {data?.syncedAt && (
            <span className="ml-auto text-[11px] text-warmmuted">
              Diambil {new Date(data.syncedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB · {data.fromCache ? 'cache' : 'sinkron'}
              {data.posts.length > 0 && latestMetricUpdate(data.posts) ? ` · metrik terakhir ${latestMetricUpdate(data.posts)} WIB` : ''}
            </span>
          )}
        </div>
      </div>

      {/* Loading / Error State */}
      {loading && !data && (
        <div className="page-placeholder" aria-hidden="true" />
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center gap-3 text-rose-900 text-xs">
          <AlertTriangle className="size-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" className="min-h-11 font-bold underline" onClick={() => void loadAnalytics(!!data)}>Coba lagi</button>
        </div>
      )}

      {data && !data.hasAnalyticsAccess && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-start gap-2 text-amber-950 text-xs">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <span>Insight metrik tidak berhasil diambil dari Zernio. Angka 0 atau kosong belum tentu berarti tidak ada interaksi. Coba Sync Zernio lagi.</span>
        </div>
      )}

      {/* Empty State: Belum Ada Akun Sosmed Terhubung */}
      {data && data.connectedAccounts.length === 0 && (
        <div className="bg-white rounded-2xl border border-warmborder p-8 text-center space-y-3">
          <div className="mx-auto size-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <Users className="size-5" />
          </div>
          <h4 className="text-sm font-extrabold text-espresso">Belum Ada Akun Sosial Media Terhubung</h4>
          <p className="text-xs text-warmmuted max-w-md mx-auto">
            Hubungkan akun Instagram, TikTok, Facebook, YouTube, atau platform lainnya melalui Zernio agar performa setiap konten Kalender Konten otomatis terekam di sini.
          </p>
          {onOpenConnectModal && (
            <button
              type="button"
              onClick={onOpenConnectModal}
              className="px-4 py-2 rounded-xl bg-espresso text-white text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              Hubungkan Akun Sosmed Sekarang
            </button>
          )}
        </div>
      )}

      {/* Main Analytics Dashboard */}
      {data && data.connectedAccounts.length > 0 && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="bg-white rounded-2xl border border-warmborder p-4">
              <div className="flex items-center justify-between text-xs text-warmmuted font-semibold">
                <span>Total Views &amp; Reach</span>
                <Eye className="size-4 text-espresso/60" />
              </div>
              <p className="text-xl font-extrabold text-espresso mt-1.5">
                {fmtNum(data.overview.totalViews)}
              </p>
              <p className="text-[11px] text-warmmuted mt-0.5">
                Reach: {fmtNum(data.overview.totalReach)} · {data.overview.totalPosts} post ({data.overview.calendarLinkedPosts} dari kalender)
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-warmborder p-4">
              <div className="flex items-center justify-between text-xs text-warmmuted font-semibold">
                <span>Total Like</span>
                <TrendingUp className="size-4 text-terracotta" />
              </div>
              <p className="text-xl font-extrabold text-espresso mt-1.5">{fmtNum(data.overview.totalLikes)}</p>
              <p className="text-[11px] text-warmmuted mt-0.5">Dari {data.overview.totalPosts} post</p>
            </div>

            <div className="bg-white rounded-2xl border border-warmborder p-4">
              <div className="flex items-center justify-between text-xs text-warmmuted font-semibold">
                <span>Total Komentar</span>
                <Layers className="size-4 text-sky-700" />
              </div>
              <p className="text-xl font-extrabold text-espresso mt-1.5">{fmtNum(data.overview.totalComments)}</p>
              <p className="text-[11px] text-warmmuted mt-0.5">Like + komentar: {fmtNum(data.overview.totalLikes + data.overview.totalComments)}</p>
            </div>

            <div className="bg-white rounded-2xl border border-warmborder p-4">
              <div className="flex items-center justify-between text-xs text-warmmuted font-semibold">
                <span>Rata-rata Outlier</span>
                <TrendingUp className="size-4 text-emerald-700" />
              </div>
              <p className="text-xl font-extrabold text-espresso mt-1.5">
                {data.overview.avgOutlierMultiple.toFixed(2)}x
              </p>
              <p className="text-[11px] text-warmmuted mt-0.5">
                Median: {fmtNum(data.audit.medianViewsOverall)} views · {data.overview.winnerPostsCount} Winner (≥2x)
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-warmborder p-4">
              <div className="flex items-center justify-between text-xs text-warmmuted font-semibold">
                <span>Shares &amp; Saves</span>
                <Share2 className="size-4 text-terracotta" />
              </div>
              <p className="text-xl font-extrabold text-espresso mt-1.5">
                {fmtNum(data.overview.totalShares)} <span className="text-xs font-bold text-warmmuted">/ {fmtNum(data.overview.totalSaves)} save</span>
              </p>
              <p className="text-[11px] text-warmmuted mt-0.5">
                Share/Reach: {data.overview.avgSharesPerReachPct}% · Save/Reach: {data.overview.avgSavesPerReachPct}%
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-warmborder p-4">
              <div className="flex items-center justify-between text-xs text-warmmuted font-semibold">
                <span>Follower Terpantau</span>
                <Users className="size-4 text-sky-700" />
              </div>
              <p className="text-xl font-extrabold text-espresso mt-1.5">
                {fmtNum(data.overview.totalFollowers)}
              </p>
              <p className="text-[11px] text-warmmuted mt-0.5">
                Pertumbuhan: {data.overview.followerGrowth >= 0 ? `+${data.overview.followerGrowth}` : data.overview.followerGrowth} · {data.connectedAccounts.length} akun aktif
              </p>
            </div>
          </div>

          {/* Audit Cerdas (Diagnosis + DO MORE / STOP) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-warmborder p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
                  <Sparkles className="size-4 text-terracotta" />
                  Audit Cerdas: Apa yang Dikatakan Data
                </h4>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sandstone text-warmmuted">
                  Sample: {data.audit.sampleSize} post
                </span>
              </div>

              <div className="space-y-2.5">
                {data.audit.diagnoses.map((d) => (
                  <div
                    key={d.id}
                    className={`rounded-xl p-3 border text-xs ${
                      d.severity === 'positive'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : d.severity === 'action'
                        ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                        : 'bg-sandstone/50 border-warmborder text-espresso'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span>{d.headline}</span>
                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/70 border border-black/10 shrink-0">
                        {d.category} · {d.confidence}
                      </span>
                    </div>
                    <p className="mt-1 opacity-85 leading-relaxed">{d.evidence}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Rekomendasi Aksi Konkret */}
            <div className="bg-white rounded-2xl border border-warmborder p-4 space-y-3">
              <h4 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
                <Award className="size-4 text-emerald-700" />
                Rekomendasi Aksi
              </h4>

              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                  Perbanyak (Do More)
                </p>
                {data.audit.doMore.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-espresso">
                    {data.audit.doMore.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-warmmuted">
                    Terus publikasikan minimal {data.audit.minRecommendedPosts} konten untuk mendeteksi pola pemenang.
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-warmborder/70">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-800">
                  Evaluasi / Kurangi (Stop)
                </p>
                {data.audit.stopDoing.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-espresso">
                    {data.audit.stopDoing.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <ShieldAlert className="size-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-warmmuted">Belum ada pola flop signifikan yang perlu dihentikan.</p>
                )}
              </div>
            </div>
          </div>

          {/* Breakdown Multi-Platform & Tema/Format */}
          {(data.audit.byPlatform.length > 0 || data.audit.byTheme.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-warmborder p-4 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-warmmuted flex items-center gap-1.5">
                  <Layers className="size-3.5 text-espresso" />
                  Performa per Platform
                </h4>
                <div className="space-y-2">
                  {data.audit.byPlatform.map((b) => (
                    <div key={b.key} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-sandstone/40 border border-warmborder/60">
                      <div>
                        <span className="font-extrabold text-espresso">{b.label}</span>
                        <span className="text-warmmuted ml-2">({b.postCount} post)</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-semibold">
                        <span>Avg {fmtNum(b.avgViews)} views</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-warmborder font-extrabold text-espresso">
                          {b.avgOutlier}x
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-warmborder p-4 space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-warmmuted flex items-center gap-1.5">
                  <Bookmark className="size-3.5 text-espresso" />
                  Performa per Tema Kalender
                </h4>
                <div className="space-y-2">
                  {data.audit.byTheme.map((b) => (
                    <div key={b.key} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-sandstone/40 border border-warmborder/60">
                      <div>
                        <span className="font-extrabold text-espresso">{b.label}</span>
                        <span className="text-warmmuted ml-2">({b.postCount} post)</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-semibold">
                        <span>Share {b.avgSharesPerReachPct}% · Save {b.avgSavesPerReachPct}%</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-warmborder font-extrabold text-espresso">
                          {b.avgOutlier}x
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Rekap Leaderboard Tim SE (Khusus SM) */}
          {data.teamLeaderboard && data.teamLeaderboard.length > 0 && (
            <div className="bg-white rounded-2xl border border-warmborder p-4 space-y-3">
              <h4 className="text-sm font-extrabold text-espresso flex items-center gap-1.5">
                <Users className="size-4 text-emerald-700" />
                Rekap Performa Konten Tim SE &amp; Official
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] uppercase text-warmmuted border-b border-warmborder">
                    <tr>
                      <th className="py-2 pr-3">Akun / SE</th>
                      <th className="py-2 px-2">Platform</th>
                      <th className="py-2 px-2 text-right">Post</th>
                      <th className="py-2 px-2 text-right">Views</th>
                      <th className="py-2 px-2 text-right">Shares / Saves</th>
                      <th className="py-2 px-2 text-right">Avg Outlier</th>
                      <th className="py-2 pl-2 text-right">Winner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warmborder/50">
                    {data.teamLeaderboard.map((row) => (
                      <tr key={row.ownerKey} className="hover:bg-sandstone/30">
                        <td className="py-2.5 pr-3 font-bold text-espresso">{row.ownerLabel}</td>
                        <td className="py-2.5 px-2 text-[11px] text-warmmuted">
                          {row.platforms.map((p) => p.toUpperCase()).join(', ')}
                        </td>
                        <td className="py-2.5 px-2 text-right font-semibold">{row.postCount}</td>
                        <td className="py-2.5 px-2 text-right font-semibold">{fmtNum(row.totalViews)}</td>
                        <td className="py-2.5 px-2 text-right">
                          {row.totalShares} / {row.totalSaves}
                        </td>
                        <td className="py-2.5 px-2 text-right font-extrabold text-emerald-800">
                          {row.avgOutlier}x
                        </td>
                        <td className="py-2.5 pl-2 text-right font-bold">{row.winnerCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Top 5 Pemenang vs Bottom 5 */}
          {data.posts.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top 5 */}
              <div className="bg-white rounded-2xl border border-warmborder p-4 space-y-2.5">
                <h4 className="text-sm font-extrabold text-emerald-900 flex items-center gap-1.5">
                  <TrendingUp className="size-4 text-emerald-600" />
                  Top 5 Konten (Outlier &amp; Share/Save Terbaik)
                </h4>
                <div className="space-y-2">
                  {data.audit.topPosts.map((p) => (
                    <div key={p.id} className="p-3 rounded-xl border border-warmborder bg-sandstone/25 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${tierBadgeClass(p.tier)}`}>
                              {p.outlierMultiple}x · {p.tier}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white border border-warmborder text-espresso">
                              {p.platform}
                            </span>
                            <span className="text-[10px] text-warmmuted">{p.themeLabel}</span>
                          </div>
                          <p className="text-xs font-bold text-espresso mt-1 line-clamp-1">{p.title}</p>
                        </div>
                        {p.platformPostUrl && (
                          <a
                            href={p.platformPostUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg hover:bg-white text-warmmuted hover:text-espresso shrink-0"
                            title="Buka postingan asli"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-warmmuted">
                        <span>Views: <strong className="text-espresso">{fmtNum(p.views)}</strong></span>
                        <span>Share: <strong className="text-espresso">{p.shares}</strong> ({p.sharesPerReachPct}%)</span>
                        <span>Save: <strong className="text-espresso">{p.saves}</strong> ({p.savesPerReachPct}%)</span>
                        {p.holdAt3sPct !== null && (
                          <span>Hold@3s: <strong className="text-espresso">{p.holdAt3sPct}%</strong></span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom 5 */}
              <div className="bg-white rounded-2xl border border-warmborder p-4 space-y-2.5">
                <h4 className="text-sm font-extrabold text-rose-900 flex items-center gap-1.5">
                  <TrendingDown className="size-4 text-rose-600" />
                  Konten Perlu Evaluasi (Bottom)
                </h4>
                {data.audit.bottomPosts.length === 0 ? (
                  <p className="text-xs text-warmmuted py-4">
                    Belum cukup jumlah konten untuk membandingkan kelompok terbawah.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.audit.bottomPosts.map((p) => (
                      <div key={p.id} className="p-3 rounded-xl border border-warmborder bg-rose-50/30 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${tierBadgeClass(p.tier)}`}>
                                {p.outlierMultiple}x
                              </span>
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white border border-warmborder text-espresso">
                                {p.platform}
                              </span>
                              <span className="text-[10px] text-warmmuted">{p.themeLabel}</span>
                            </div>
                            <p className="text-xs font-bold text-espresso mt-1 line-clamp-1">{p.title}</p>
                          </div>
                          {p.platformPostUrl && (
                            <a
                              href={p.platformPostUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg hover:bg-white text-warmmuted hover:text-espresso shrink-0"
                            >
                              <ExternalLink className="size-3.5" />
                            </a>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-warmmuted">
                          <span>Views: <strong className="text-espresso">{fmtNum(p.views)}</strong></span>
                          <span>Share: <strong className="text-espresso">{p.shares}</strong> ({p.sharesPerReachPct}%)</span>
                          <span>Save: <strong className="text-espresso">{p.saves}</strong> ({p.savesPerReachPct}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Status Arsitektur Brief & Bank Konten (Dormant / Standby) */}
          <div className="bg-sandstone/60 rounded-2xl border border-dashed border-warmborder p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Lock className="size-4 text-warmmuted shrink-0" />
              <div>
                <span className="font-extrabold text-espresso">
                  Integrasi Analitik → Brief Kalender &amp; Bank Konten:{' '}
                  <span className="text-amber-800">STANDBY (Non-Aktif)</span>
                </span>
                <p className="text-[11px] text-warmmuted mt-0.5">
                  {data.briefArchitecture.statusNote} (Kandidat Winner siap-sync: {data.briefArchitecture.bankKontenSyncHooks.winnerSlotIds.length} slot).
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
