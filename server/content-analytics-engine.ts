// ============================================================================
// CONTENT ANALYTICS & MULTI-PLATFORM AUDIT ENGINE — DEVELOPER SALES OS
// - Menarik metrik live lintas platform (IG, TikTok, FB, YouTube, X, Threads, LinkedIn, Pinterest) via Zernio
// - Mengadopsi metodologi audit konten berbasis Outlier Multiple, Share/Reach, Save/Reach,
//   Hold@3s, serta pemisahan diagnosis Hook vs Profil vs Format
// - Arsitektur Feedback ke Brief Kalender Konten & Bank Konten disiapkan dalam mode DORMANT
//   (CONTENT_ANALYTICS_BRIEF_ENABLED = false secara default; tidak mengubah prompt/generator aktif)
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import {
  fetchZernioAnalytics,
  fetchZernioFollowerStats,
  fetchZernioPublishedPosts,
  type ZernioAnalyticsPost,
  type ZernioFollowerAccountStat,
  type ZernioRawMetrics,
} from './zernio-client';

/**
 * FEATURE FLAG — DORMANT BY DEFAULT.
 * Jangan diaktifkan sebelum data analitik matang & disetujui untuk menyuntik brief Kalender Konten / Bank Konten.
 */
export const CONTENT_ANALYTICS_BRIEF_ENABLED =
  process.env.CONTENT_ANALYTICS_BRIEF_ENABLED === 'true';

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit
const CACHE_DIR = path.resolve(process.cwd(), 'server', '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'content-analytics-cache.json');

export interface SocialAccountBinding {
  se_email: string;
  platform: string;
  zernio_key_index: number;
  zernio_profile_id: string;
  zernio_account_id: string;
  account_username?: string | null;
}

export interface SlotMetadataBinding {
  se_email: string;
  slot_id: string;
  title?: string | null;
  funnel_stage?: string | null;
  format?: string | null;
  platform?: string | null;
  posted_url?: string | null;
  status?: string | null;
}

export interface FieldLogPostLink {
  se_email: string;
  se_name?: string | null;
  slotId?: string;
  postId?: string;
  postUrl?: string;
  platform?: string;
  keyIndex?: number;
}

export interface NormalizedPostAnalytics {
  id: string;
  latePostId: string;
  ownerKey: string;
  ownerLabel: string;
  platform: string;
  accountUsername: string;
  publishedAt: string;
  platformPostUrl: string;
  thumbnailUrl: string;
  title: string;
  captionPreview: string;
  mediaType: string;
  // Metadata dari Kalender Konten (jika terhubung)
  slotId: string | null;
  funnelStage: 'TOFU' | 'MOFU' | 'BOFU' | 'EXTERNAL';
  themeLabel: string;
  contentFormat: 'CAROUSEL' | 'SINGLE_POSTER' | 'VIDEO' | 'OTHER';
  isFromCalendar: boolean;
  // Raw metrics lintas platform
  views: number;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  follows: number;
  profileViews: number;
  websiteClicks: number;
  engagementRate: number;
  avgWatchTimeSec: number | null;
  skipRatePct: number | null;
  holdAt3sPct: number | null;
  completionRatePct: number | null;
  nonFollowerReachPct: number | null;
  lastUpdated: string | null;
  // Derived audit metrics (dihitung per akun + platform)
  platformMedianViews: number;
  outlierMultiple: number;
  sharesPerReachPct: number;
  savesPerReachPct: number;
  followsPerReachPct: number;
  compositeScore: number;
  tier: 'WINNER' | 'STRONG' | 'AVERAGE' | 'UNDERPERFORM';
}

export interface AuditBreakdownItem {
  key: string;
  label: string;
  postCount: number;
  avgViews: number;
  medianViews: number;
  avgOutlier: number;
  avgSharesPerReachPct: number;
  avgSavesPerReachPct: number;
  avgEngagementRate: number;
  totalShares: number;
  totalSaves: number;
}

export interface AuditDiagnosis {
  id: string;
  severity: 'positive' | 'warning' | 'action';
  category: 'HOOK' | 'PROFILE' | 'SHAREABILITY' | 'FORMAT' | 'THEME' | 'SAMPLE_SIZE';
  headline: string;
  evidence: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ContentAuditReport {
  sampleSize: number;
  sufficientSample: boolean;
  minRecommendedPosts: number;
  medianViewsOverall: number;
  topPosts: NormalizedPostAnalytics[];
  bottomPosts: NormalizedPostAnalytics[];
  byPlatform: AuditBreakdownItem[];
  byTheme: AuditBreakdownItem[];
  byFormat: AuditBreakdownItem[];
  diagnoses: AuditDiagnosis[];
  doMore: string[];
  stopDoing: string[];
}

export interface TeamSePerformanceRow {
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

/**
 * Kontrak arsitektur siap-pakai untuk integrasi masa depan ke:
 * 1) Kalender Konten v2 AI Brief (`content-media-worker.ts` / `poster-archetype-ai.ts`)
 * 2) Bank Konten (`content-bank-routes.ts` — penandaan aset pemenang & rekomendasi remix)
 *
 * Saat `enabled === false`, generator TIDAK mengonsumsi blok ini.
 */
export interface ContentAnalyticsBriefContract {
  version: '1.0-dormant';
  enabled: boolean;
  statusNote: string;
  generatedAt: string;
  sampleSize: number;
  readyForInjection: boolean;
  themeWeights: Record<string, number>;
  formatWeights: Record<string, number>;
  topWinningHooks: Array<{
    slotId: string | null;
    platform: string;
    themeLabel: string;
    title: string;
    outlierMultiple: number;
    sharesPerReachPct: number;
    savesPerReachPct: number;
  }>;
  bottomFlopHooks: Array<{
    slotId: string | null;
    platform: string;
    themeLabel: string;
    title: string;
    outlierMultiple: number;
  }>;
  bankKontenSyncHooks: {
    winnerSlotIds: string[];
    remixCandidateSlotIds: string[];
  };
  /** Preview prompt block (tidak disuntikkan selama enabled = false) */
  promptPreviewText: string;
}

export interface ContentAnalyticsPayload {
  ok: true;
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
    totalImpressions: number;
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
  followerAccounts: ZernioFollowerAccountStat[];
  posts: NormalizedPostAnalytics[];
  slotMetricsMap: Record<
    string,
    {
      views: number;
      reach: number;
      likes: number;
      comments: number;
      shares: number;
      saves: number;
      outlierMultiple: number;
      tier: NormalizedPostAnalytics['tier'];
      platform: string;
    }
  >;
  audit: ContentAuditReport;
  teamLeaderboard?: TeamSePerformanceRow[];
  briefArchitecture: ContentAnalyticsBriefContract;
}

// ----------------------------------------------------------------------------
// IN-MEMORY + DISK JSON CACHE (tanpa ubah skema database)
// ----------------------------------------------------------------------------

interface CachedProfileBundle {
  fetchedAt: number;
  hasAnalyticsAccess: boolean;
  posts: ZernioAnalyticsPost[];
  followerAccounts: ZernioFollowerAccountStat[];
}

const memoryCache = new Map<string, CachedProfileBundle>();
let diskLoaded = false;

function loadDiskCacheOnce(): void {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    if (!fs.existsSync(CACHE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) {
        if (v && typeof v === 'object' && typeof (v as any).fetchedAt === 'number') {
          memoryCache.set(k, v as CachedProfileBundle);
        }
      }
    }
  } catch {
    /* ignore corrupt cache */
  }
}

function persistDiskCache(): void {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    const obj: Record<string, CachedProfileBundle> = {};
    const now = Date.now();
    for (const [k, v] of memoryCache.entries()) {
      if (now - v.fetchedAt < CACHE_TTL_MS * 4) {
        obj[k] = v;
      }
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(obj), 'utf8');
  } catch {
    /* non-fatal */
  }
}

async function fetchProfileBundleWithCache(params: {
  keyIndex: number;
  profileId: string;
  days: number;
  forceRefresh?: boolean;
}): Promise<{ bundle: CachedProfileBundle; fromCache: boolean }> {
  loadDiskCacheOnce();
  const cacheKey = `${params.keyIndex}:${params.profileId}:${params.days}`;
  const cached = memoryCache.get(cacheKey);
  if (!params.forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { bundle: cached, fromCache: true };
  }

  const toDate = new Date();
  const fromDate = new Date(toDate.getTime() - params.days * 24 * 60 * 60 * 1000);
  const fromDateYmd = fromDate.toISOString().slice(0, 10);
  const toDateYmd = toDate.toISOString().slice(0, 10);

  const [analyticsRes, followerRes, publishedPosts] = await Promise.all([
    fetchZernioAnalytics({
      keyIndex: params.keyIndex,
      profileId: params.profileId,
      fromDate: fromDateYmd,
      toDate: toDateYmd,
      limit: 100,
    }).catch(() => ({ posts: [] as ZernioAnalyticsPost[], hasAnalyticsAccess: false })),
    fetchZernioFollowerStats({
      keyIndex: params.keyIndex,
      profileId: params.profileId,
    }).catch(() => ({ accounts: [] as ZernioFollowerAccountStat[], stats: {} })),
    fetchZernioPublishedPosts({
      keyIndex: params.keyIndex,
      profileId: params.profileId,
      limit: 50,
    }).catch(() => [] as ZernioAnalyticsPost[]),
  ]);

  // Gabungkan post yang baru published di Zernio tapi belum masuk snapshot /analytics pertama
  const mergedPosts: ZernioAnalyticsPost[] = [...(analyticsRes.posts || [])];
  const existingPostIds = new Set<string>();
  for (const p of mergedPosts) {
    if (p._id) existingPostIds.add(String(p._id));
    if (p.latePostId) existingPostIds.add(String(p.latePostId));
  }
  const fromTs = fromDate.getTime();
  for (const pub of publishedPosts) {
    const pid = String(pub.latePostId || pub._id || '');
    if (!pid || existingPostIds.has(pid)) continue;
    const pubTs = pub.publishedAt ? Date.parse(pub.publishedAt) : NaN;
    if (Number.isFinite(pubTs) && pubTs < fromTs) continue;
    existingPostIds.add(pid);
    mergedPosts.push(pub);
  }

  const bundle: CachedProfileBundle = {
    fetchedAt: Date.now(),
    hasAnalyticsAccess: analyticsRes.hasAnalyticsAccess !== false,
    posts: mergedPosts,
    followerAccounts: followerRes.accounts || [],
  };
  memoryCache.set(cacheKey, bundle);
  persistDiskCache();
  return { bundle, fromCache: false };
}

// ----------------------------------------------------------------------------
// HELPERS PERHITUNGAN STATISTIK & NORMALISASI
// ----------------------------------------------------------------------------

function safeNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function safeNullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeMedian(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
  if (clean.length === 0) return 0;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 1 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

function normalizeUrlForMatch(url?: string | null): string {
  return String(url || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/\/+$/, '')
    .split('?')[0];
}

function inferContentFormat(slotFormat?: string | null, mediaType?: string | null, mediaProductType?: string | null): NormalizedPostAnalytics['contentFormat'] {
  const f = `${slotFormat || ''} ${mediaType || ''} ${mediaProductType || ''}`.toLowerCase();
  if (f.includes('reel') || f.includes('video') || f.includes('short')) return 'VIDEO';
  if (f.includes('carousel') || f.includes('album') || f.includes('slide')) return 'CAROUSEL';
  if (f.includes('poster') || f.includes('image') || f.includes('photo') || f.includes('feed')) return 'SINGLE_POSTER';
  return 'OTHER';
}

function mapFunnelToThemeLabel(funnelStage?: string | null): { funnel: NormalizedPostAnalytics['funnelStage']; themeLabel: string } {
  const s = String(funnelStage || '').toUpperCase();
  if (s === 'TOFU') return { funnel: 'TOFU', themeLabel: 'Tema Edukasi (TOFU)' };
  if (s === 'MOFU') return { funnel: 'MOFU', themeLabel: 'Tema Bukti & Solusi (MOFU)' };
  if (s === 'BOFU') return { funnel: 'BOFU', themeLabel: 'Tema Marketing (BOFU)' };
  return { funnel: 'EXTERNAL', themeLabel: 'Post Organik / Non-Kalender' };
}

function extractNonFollowerPct(audienceTypes?: Record<string, any> | null): number | null {
  if (!audienceTypes || typeof audienceTypes !== 'object') return null;
  const nonFollowers = safeNullableNum(
    audienceTypes.nonFollowers ?? audienceTypes.non_followers ?? audienceTypes.nonFollower
  );
  const followers = safeNullableNum(audienceTypes.followers ?? audienceTypes.follower);
  if (nonFollowers === null) return null;
  if (followers !== null && followers + nonFollowers > 0) {
    return round2((nonFollowers / (followers + nonFollowers)) * 100);
  }
  if (nonFollowers <= 1) return round2(nonFollowers * 100);
  if (nonFollowers <= 100) return round2(nonFollowers);
  return null;
}

function extractMetricsForPlatform(post: ZernioAnalyticsPost): {
  platform: string;
  accountUsername: string;
  platformPostUrl: string;
  metrics: ZernioRawMetrics;
} {
  const firstPlat = Array.isArray(post.platforms) && post.platforms.length > 0 ? post.platforms[0] : null;
  const platform = String(firstPlat?.platform || post.platform || 'instagram').toLowerCase();
  const accountUsername = String(firstPlat?.accountUsername || '').trim();
  const platformPostUrl = String(firstPlat?.platformPostUrl || post.platformPostUrl || '').trim();
  const metrics: ZernioRawMetrics = {
    ...(post.analytics || {}),
    ...(firstPlat?.analytics || {}),
  };
  return { platform, accountUsername, platformPostUrl, metrics };
}

function buildBreakdown(
  posts: NormalizedPostAnalytics[],
  keyFn: (p: NormalizedPostAnalytics) => { key: string; label: string }
): AuditBreakdownItem[] {
  const groups = new Map<string, { label: string; items: NormalizedPostAnalytics[] }>();
  for (const p of posts) {
    const { key, label } = keyFn(p);
    const cur = groups.get(key) || { label, items: [] };
    cur.items.push(p);
    groups.set(key, cur);
  }
  return Array.from(groups.entries())
    .map(([key, g]) => {
      const n = g.items.length;
      const viewsArr = g.items.map((i) => i.views);
      const totalViews = viewsArr.reduce((a, b) => a + b, 0);
      const totalShares = g.items.reduce((a, b) => a + b.shares, 0);
      const totalSaves = g.items.reduce((a, b) => a + b.saves, 0);
      return {
        key,
        label: g.label,
        postCount: n,
        avgViews: Math.round(totalViews / Math.max(n, 1)),
        medianViews: Math.round(computeMedian(viewsArr)),
        avgOutlier: round2(g.items.reduce((a, b) => a + b.outlierMultiple, 0) / Math.max(n, 1)),
        avgSharesPerReachPct: round2(
          g.items.reduce((a, b) => a + b.sharesPerReachPct, 0) / Math.max(n, 1)
        ),
        avgSavesPerReachPct: round2(
          g.items.reduce((a, b) => a + b.savesPerReachPct, 0) / Math.max(n, 1)
        ),
        avgEngagementRate: round2(
          g.items.reduce((a, b) => a + b.engagementRate, 0) / Math.max(n, 1)
        ),
        totalShares,
        totalSaves,
      };
    })
    .sort((a, b) => b.avgOutlier - a.avgOutlier || b.postCount - a.postCount);
}

// ----------------------------------------------------------------------------
// AUDIT ENGINE (ADAPTASI LINTAS PLATFORM DARI /ig-audit)
// ----------------------------------------------------------------------------

export function buildContentAuditReport(posts: NormalizedPostAnalytics[]): ContentAuditReport {
  const minRecommendedPosts = 6;
  const sampleSize = posts.length;
  const sufficientSample = sampleSize >= minRecommendedPosts;
  const medianViewsOverall = Math.round(computeMedian(posts.map((p) => p.views)));

  const ranked = [...posts].sort(
    (a, b) => b.compositeScore - a.compositeScore || b.outlierMultiple - a.outlierMultiple || b.sharesPerReachPct - a.sharesPerReachPct
  );

  const topPosts = ranked.slice(0, 5);
  const bottomPosts =
    ranked.length > 5
      ? [...ranked].reverse().slice(0, 5)
      : ranked.length > 2
      ? [...ranked].reverse().slice(0, Math.min(3, ranked.length - 1))
      : [];

  const byPlatform = buildBreakdown(posts, (p) => ({
    key: p.platform,
    label: p.platform.toUpperCase(),
  }));

  const byTheme = buildBreakdown(posts, (p) => ({
    key: p.funnelStage,
    label: p.themeLabel,
  }));

  const byFormat = buildBreakdown(posts, (p) => ({
    key: p.contentFormat,
    label:
      p.contentFormat === 'CAROUSEL'
        ? 'Carousel'
        : p.contentFormat === 'SINGLE_POSTER'
        ? 'Single Poster'
        : p.contentFormat === 'VIDEO'
        ? 'Video / Reels / Shorts'
        : 'Lainnya',
  }));

  const diagnoses: AuditDiagnosis[] = [];
  const doMore: string[] = [];
  const stopDoing: string[] = [];

  if (sampleSize === 0) {
    diagnoses.push({
      id: 'no-data',
      severity: 'warning',
      category: 'SAMPLE_SIZE',
      headline: 'Belum ada postingan ter-sync dari Zernio pada rentang waktu ini.',
      evidence: 'Pastikan akun sosmed sudah terhubung dan minimal 1 konten sudah dipublikasikan via Zernio.',
      confidence: 'LOW',
    });
  } else if (!sufficientSample) {
    diagnoses.push({
      id: 'low-sample',
      severity: 'warning',
      category: 'SAMPLE_SIZE',
      headline: `Baru ada ${sampleSize} postingan — pola statistik belum cukup kuat untuk kesimpulan final.`,
      evidence: `Minimal ${minRecommendedPosts} postingan (idealnya 15–30) dibutuhkan agar perbandingan Outlier Multiple & pola tema akurat.`,
      confidence: 'LOW',
    });
  }

  // 1. Cek Hold @ 3s (Video/Reels)
  const topWithHold = topPosts.filter((p) => p.holdAt3sPct !== null);
  const botWithHold = bottomPosts.filter((p) => p.holdAt3sPct !== null);
  if (topWithHold.length > 0 && botWithHold.length > 0) {
    const topHoldAvg = round2(
      topWithHold.reduce((s, p) => s + (p.holdAt3sPct || 0), 0) / topWithHold.length
    );
    const botHoldAvg = round2(
      botWithHold.reduce((s, p) => s + (p.holdAt3sPct || 0), 0) / botWithHold.length
    );
    if (topHoldAvg - botHoldAvg >= 12) {
      diagnoses.push({
        id: 'hook-hold-gap',
        severity: 'action',
        category: 'HOOK',
        headline: 'Pembeda utama ada di 3 detik pertama (Hook).',
        evidence: `Rata-rata Hold@3s Top konten ${topHoldAvg}% vs Bottom ${botHoldAvg}%. Perbaikan terbesar ada di visual & kalimat pembuka, bukan isi tengah.`,
        confidence: sufficientSample ? 'HIGH' : 'LOW',
      });
      doMore.push('Gunakan pola visual & kalimat pembuka dari Top konten video yang Hold@3s-nya tinggi.');
    }
  }

  // 2. Pemisahan Masalah Konten vs Masalah Profil (prinsip kunci /ig-audit)
  const highReachLowFollow = posts.filter(
    (p) => p.reach >= Math.max(medianViewsOverall, 100) && p.followsPerReachPct < 0.2
  );
  if (sampleSize >= 4 && highReachLowFollow.length >= Math.ceil(sampleSize * 0.6)) {
    diagnoses.push({
      id: 'profile-conversion-gap',
      severity: 'warning',
      category: 'PROFILE',
      headline: 'Jangkauan cukup, tapi konversi ke Follower masih rendah — indikasi masalah Profil/Bio.',
      evidence: `${highReachLowFollow.length} dari ${sampleSize} konten memiliki Follows/Reach < 0.2%. Audit bio, foto profil, highlight proyek, dan CTA penutup sebelum mengubah gaya hook.`,
      confidence: sufficientSample ? 'MEDIUM' : 'LOW',
    });
    doMore.push('Rapikan Bio, Pinned Post proyek, dan CTA ajakan follow/konsultasi WA di slide terakhir.');
  }

  // 3. Evaluasi Tema Pemenang vs Flop
  const calendarThemes = byTheme.filter((t) => t.key !== 'EXTERNAL' && t.postCount >= 2);
  if (calendarThemes.length >= 2) {
    const bestTheme = calendarThemes[0];
    const worstTheme = calendarThemes[calendarThemes.length - 1];
    if (bestTheme.avgOutlier >= worstTheme.avgOutlier * 1.35) {
      diagnoses.push({
        id: 'theme-winner',
        severity: 'positive',
        category: 'THEME',
        headline: `${bestTheme.label} paling kuat di audiens ini (${bestTheme.avgOutlier}x median).`,
        evidence: `Rata-rata ${bestTheme.avgViews} views, Shares/Reach ${bestTheme.avgSharesPerReachPct}%, Saves/Reach ${bestTheme.avgSavesPerReachPct}% (n=${bestTheme.postCount}) dibanding ${worstTheme.label} (${worstTheme.avgOutlier}x, n=${worstTheme.postCount}).`,
        confidence: sufficientSample ? 'HIGH' : 'MEDIUM',
      });
      doMore.push(`Perbanyak porsi ${bestTheme.label} dan adaptasi topiknya ke format lain.`);
      if (worstTheme.avgOutlier < 0.85) {
        stopDoing.push(`Evaluasi ulang sudut pandang ${worstTheme.label} (rata-rata hanya ${worstTheme.avgOutlier}x median).`);
      }
    }
  }

  // 4. Evaluasi Format Pemenang vs Flop
  const validFormats = byFormat.filter((f) => f.key !== 'OTHER' && f.postCount >= 2);
  if (validFormats.length >= 2) {
    const bestFmt = validFormats[0];
    const worstFmt = validFormats[validFormats.length - 1];
    if (bestFmt.avgOutlier >= worstFmt.avgOutlier * 1.3) {
      diagnoses.push({
        id: 'format-winner',
        severity: 'positive',
        category: 'FORMAT',
        headline: `Format ${bestFmt.label} mengungguli format lain (${bestFmt.avgOutlier}x median).`,
        evidence: `${bestFmt.label} mencetak rata-rata ${bestFmt.avgViews} views (Saves/Reach ${bestFmt.avgSavesPerReachPct}%) vs ${worstFmt.label} (${worstFmt.avgOutlier}x).`,
        confidence: sufficientSample ? 'HIGH' : 'MEDIUM',
      });
      doMore.push(`Prioritaskan format ${bestFmt.label} untuk topik-topik edukasi & penawaran utama.`);
    }
  }

  // 5. Evaluasi Shareability (Sends/Shares per Reach)
  const highSharePosts = posts.filter((p) => p.shares > 0 && p.sharesPerReachPct >= 1.5);
  if (highSharePosts.length > 0) {
    const topShared = [...highSharePosts].sort((a, b) => b.sharesPerReachPct - a.sharesPerReachPct)[0];
    diagnoses.push({
      id: 'high-shareability',
      severity: 'positive',
      category: 'SHAREABILITY',
      headline: `Ditemukan ${highSharePosts.length} konten dengan daya sebar (Share/Reach) tinggi.`,
      evidence: `Terbaik: "${topShared.title.slice(0, 65)}" (${topShared.shares} share, ${topShared.sharesPerReachPct}% dari reach di ${topShared.platform.toUpperCase()}).`,
      confidence: 'HIGH',
    });
    doMore.push(`Buat Part 2 / versi Video dari topik "${topShared.title.slice(0, 50)}" yang paling banyak dibagikan.`);
  } else if (sampleSize >= 5) {
    diagnoses.push({
      id: 'low-shareability',
      severity: 'action',
      category: 'SHAREABILITY',
      headline: 'Rasio Share/Send per Reach masih sangat rendah (< 1.5%).',
      evidence: 'Konten belum memicu audiens untuk meneruskannya ke pasangan/keluarga. Tambahkan checklist konkret, perbandingan biaya nyata, atau fakta lokasi yang relevan untuk diskusi keluarga.',
      confidence: sufficientSample ? 'MEDIUM' : 'LOW',
    });
    stopDoing.push('Kurangi konten generik yang tidak memberi alasan kuat untuk di-save atau di-share ke pasangan.');
  }

  return {
    sampleSize,
    sufficientSample,
    minRecommendedPosts,
    medianViewsOverall,
    topPosts,
    bottomPosts,
    byPlatform,
    byTheme,
    byFormat,
    diagnoses,
    doMore: Array.from(new Set(doMore)),
    stopDoing: Array.from(new Set(stopDoing)),
  };
}

// ----------------------------------------------------------------------------
// DORMANT ARCHITECTURE CONTRACT (SIAP PAKAI UNTUK BRIEF & BANK KONTEN — OFF BY DEFAULT)
// ----------------------------------------------------------------------------

export function buildDormantAnalyticsBriefContract(
  audit: ContentAuditReport
): ContentAnalyticsBriefContract {
  const themeWeights: Record<string, number> = {};
  for (const t of audit.byTheme) {
    if (t.key !== 'EXTERNAL') {
      themeWeights[t.key] = round2(Math.max(0.4, Math.min(2.0, t.avgOutlier || 1)));
    }
  }
  const formatWeights: Record<string, number> = {};
  for (const f of audit.byFormat) {
    if (f.key !== 'OTHER') {
      formatWeights[f.key] = round2(Math.max(0.4, Math.min(2.0, f.avgOutlier || 1)));
    }
  }

  const topWinningHooks = audit.topPosts
    .filter((p) => p.outlierMultiple >= 1.2 || p.shares > 0 || p.saves > 0)
    .slice(0, 3)
    .map((p) => ({
      slotId: p.slotId,
      platform: p.platform,
      themeLabel: p.themeLabel,
      title: p.title,
      outlierMultiple: p.outlierMultiple,
      sharesPerReachPct: p.sharesPerReachPct,
      savesPerReachPct: p.savesPerReachPct,
    }));

  const bottomFlopHooks = audit.bottomPosts
    .filter((p) => p.outlierMultiple < 0.8)
    .slice(0, 3)
    .map((p) => ({
      slotId: p.slotId,
      platform: p.platform,
      themeLabel: p.themeLabel,
      title: p.title,
      outlierMultiple: p.outlierMultiple,
    }));

  const winnerSlotIds = audit.topPosts
    .filter((p) => p.slotId && (p.tier === 'WINNER' || p.outlierMultiple >= 2.0))
    .map((p) => p.slotId as string);

  const remixCandidateSlotIds = audit.topPosts
    .filter((p) => p.slotId && (p.outlierMultiple >= 1.5 || p.sharesPerReachPct >= 1.5))
    .map((p) => p.slotId as string);

  const promptPreviewText = [
    `[STANDBY — BELUM DISUNTIKKAN KE GENERATOR BRIEF]`,
    `Sample: ${audit.sampleSize} konten | Median Views: ${audit.medianViewsOverall}`,
    topWinningHooks.length > 0
      ? `TOP WINNERS: ${topWinningHooks.map((w) => `"${w.title}" (${w.outlierMultiple}x, share ${w.sharesPerReachPct}%)`).join(' | ')}`
      : `TOP WINNERS: (menunggu data cukup)`,
    bottomFlopHooks.length > 0
      ? `AVOID PATTERNS: ${bottomFlopHooks.map((b) => `"${b.title}" (${b.outlierMultiple}x)`).join(' | ')}`
      : `AVOID PATTERNS: (belum ada pola flop terkonfirmasi)`,
  ].join('\n');

  return {
    version: '1.0-dormant',
    enabled: CONTENT_ANALYTICS_BRIEF_ENABLED,
    statusNote: CONTENT_ANALYTICS_BRIEF_ENABLED
      ? 'Aktif — kontrak analitik terhubung ke brief Kalender Konten.'
      : 'Standby (Non-Aktif) — arsitektur siap dipakai untuk Brief Kalender Konten & Bank Konten, belum diaktifkan ke prompt produksi.',
    generatedAt: new Date().toISOString(),
    sampleSize: audit.sampleSize,
    readyForInjection: audit.sufficientSample,
    themeWeights,
    formatWeights,
    topWinningHooks,
    bottomFlopHooks,
    bankKontenSyncHooks: {
      winnerSlotIds,
      remixCandidateSlotIds,
    },
    promptPreviewText,
  };
}

// ----------------------------------------------------------------------------
// ORCHESTRATOR UTAMA: BUILD ANALYTICS PAYLOAD UNTUK SE & SM
// ----------------------------------------------------------------------------

export async function buildContentAnalyticsPayload(params: {
  scope: 'PERSONAL' | 'OFFICIAL' | 'TEAM';
  platformFilter?: string;
  days?: number;
  forceRefresh?: boolean;
  accounts: SocialAccountBinding[];
  slots: SlotMetadataBinding[];
  fieldLogs: FieldLogPostLink[];
  ownerLabels?: Record<string, string>;
}): Promise<ContentAnalyticsPayload> {
  const days = Math.max(7, Math.min(365, Number(params.days || 30)));
  const platformFilter = String(params.platformFilter || 'all').toLowerCase();

  // Deduplikasi fetch Zernio per (keyIndex, profileId)
  const uniqueProfiles = new Map<string, { keyIndex: number; profileId: string }>();
  const accountById = new Map<string, SocialAccountBinding>();
  const accountByProfilePlatform = new Map<string, SocialAccountBinding>();

  for (const acc of params.accounts) {
    const keyIdx = Number(acc.zernio_key_index || 0);
    const profId = String(acc.zernio_profile_id || '').trim();
    if (profId) {
      uniqueProfiles.set(`${keyIdx}:${profId}`, { keyIndex: keyIdx, profileId: profId });
      accountByProfilePlatform.set(`${profId}:${String(acc.platform || '').toLowerCase()}`, acc);
    }
    if (acc.zernio_account_id) {
      accountById.set(String(acc.zernio_account_id), acc);
    }
  }

  // Index slot & field logs untuk linking Zernio post -> Kalender Konten slot
  const slotByKey = new Map<string, SlotMetadataBinding>();
  const slotByUrl = new Map<string, SlotMetadataBinding>();
  for (const s of params.slots) {
    slotByKey.set(`${String(s.se_email).toLowerCase()}:${s.slot_id}`, s);
    slotByKey.set(s.slot_id, s);
    const normUrl = normalizeUrlForMatch(s.posted_url);
    if (normUrl) slotByUrl.set(normUrl, s);
  }

  const logByPostId = new Map<string, FieldLogPostLink>();
  const logByUrl = new Map<string, FieldLogPostLink>();
  for (const lg of params.fieldLogs) {
    if (lg.postId) logByPostId.set(String(lg.postId), lg);
    const normUrl = normalizeUrlForMatch(lg.postUrl);
    if (normUrl) logByUrl.set(normUrl, lg);
  }

  const profileFetches = await Promise.all(
    Array.from(uniqueProfiles.values()).map((pf) =>
      fetchProfileBundleWithCache({
        keyIndex: pf.keyIndex,
        profileId: pf.profileId,
        days,
        forceRefresh: params.forceRefresh,
      }).then((res) => ({ ...pf, ...res }))
    )
  );

  let anyFromCache = profileFetches.length > 0;
  let hasAnalyticsAccess = true;
  const followerAccountsMap = new Map<string, ZernioFollowerAccountStat>();
  const rawEntries: Array<{
    post: ZernioAnalyticsPost;
    ownerKey: string;
    ownerLabel: string;
    platform: string;
    accountUsername: string;
    platformPostUrl: string;
    metrics: ZernioRawMetrics;
  }> = [];
  const seenPostIds = new Set<string>();

  for (const pf of profileFetches) {
    if (!pf.fromCache) anyFromCache = false;
    if (!pf.bundle.hasAnalyticsAccess) hasAnalyticsAccess = false;

    for (const fa of pf.bundle.followerAccounts) {
      if (fa?._id) {
        if (platformFilter === 'all' || String(fa.platform || '').toLowerCase() === platformFilter) {
          followerAccountsMap.set(fa._id, fa);
        }
      }
    }

    for (const post of pf.bundle.posts) {
      const uniquePostId = String(post._id || post.latePostId || '');
      if (!uniquePostId || seenPostIds.has(uniquePostId)) continue;

      const { platform, accountUsername, platformPostUrl, metrics } = extractMetricsForPlatform(post);
      if (platformFilter !== 'all' && platform !== platformFilter) continue;

      const firstPlat = Array.isArray(post.platforms) ? post.platforms[0] : null;
      const matchedAcc =
        (firstPlat?.accountId ? accountById.get(String(firstPlat.accountId)) : undefined) ||
        accountByProfilePlatform.get(`${pf.profileId}:${platform}`) ||
        params.accounts.find((a) => a.zernio_profile_id === pf.profileId);

      // Pastikan hanya mengambil post milik akun yang relevan dengan scope ini
      if (!matchedAcc) continue;
      seenPostIds.add(uniquePostId);

      const ownerKey = String(matchedAcc.se_email || '').toLowerCase();
      const ownerLabel =
        params.ownerLabels?.[ownerKey] ||
        (ownerKey.startsWith('official:') ? `Official Proyek (${ownerKey.replace('official:', '')})` : ownerKey);

      rawEntries.push({
        post,
        ownerKey,
        ownerLabel,
        platform,
        accountUsername: accountUsername || String(matchedAcc.account_username || ''),
        platformPostUrl,
        metrics,
      });
    }
  }

  // Hitung median views PER (ownerKey + platform) agar Outlier Multiple adil lintas platform & akun
  const viewsByOwnerPlatform = new Map<string, number[]>();
  for (const entry of rawEntries) {
    const v = Math.max(
      safeNum(entry.metrics.views),
      safeNum(entry.metrics.impressions),
      safeNum(entry.metrics.reach)
    );
    const bucketKey = `${entry.ownerKey}:${entry.platform}`;
    const arr = viewsByOwnerPlatform.get(bucketKey) || [];
    arr.push(v);
    viewsByOwnerPlatform.set(bucketKey, arr);
  }
  const medianByOwnerPlatform = new Map<string, number>();
  for (const [k, arr] of viewsByOwnerPlatform.entries()) {
    medianByOwnerPlatform.set(k, computeMedian(arr));
  }

  const normalizedPosts: NormalizedPostAnalytics[] = rawEntries.map((entry) => {
    const m = entry.metrics;
    const latePostId = String(entry.post.latePostId || entry.post._id || '');
    const normUrl = normalizeUrlForMatch(entry.platformPostUrl);

    const linkedLog = (latePostId ? logByPostId.get(latePostId) : undefined) || (normUrl ? logByUrl.get(normUrl) : undefined);
    const linkedSlot =
      (linkedLog?.slotId
        ? slotByKey.get(`${entry.ownerKey}:${linkedLog.slotId}`) || slotByKey.get(linkedLog.slotId)
        : undefined) || (normUrl ? slotByUrl.get(normUrl) : undefined);

    const views = safeNum(m.views) || safeNum(m.impressions) || safeNum(m.reach);
    const impressions = safeNum(m.impressions);
    const reach = safeNum(m.reach);
    const likes = safeNum(m.likes);
    const comments = safeNum(m.comments);
    const shares = safeNum(m.shares) + safeNum(m.reposts);
    const saves = safeNum(m.saves);
    const clicks = safeNum(m.clicks);
    const follows = safeNum(m.follows);
    const profileViews = safeNum(m.profileViews);
    const websiteClicks = safeNum(m.websiteClicks);
    const denominator = Math.max(reach, views, impressions, 1);

    const rawEr = safeNullableNum(m.engagementRate);
    const engagementRate =
      rawEr !== null && rawEr > 0
        ? round2(rawEr <= 1 ? rawEr * 100 : rawEr)
        : round2(((likes + comments + shares + saves) / denominator) * 100);

    const bucketKey = `${entry.ownerKey}:${entry.platform}`;
    const platformMedianViews = Math.round(medianByOwnerPlatform.get(bucketKey) || 0);
    const outlierMultiple =
      platformMedianViews > 0 ? round2(views / platformMedianViews) : views > 0 ? 1 : 0;

    const sharesPerReachPct = round2((shares / denominator) * 100);
    const savesPerReachPct = round2((saves / denominator) * 100);
    const followsPerReachPct = round2((follows / denominator) * 100);

    const skipRateRaw = safeNullableNum(m.reelsSkipRate);
    const skipRatePct =
      skipRateRaw !== null && skipRateRaw > 0
        ? round2(skipRateRaw <= 1 ? skipRateRaw * 100 : skipRateRaw)
        : null;
    const holdAt3sPct = skipRatePct !== null ? round2(Math.max(0, 100 - skipRatePct)) : null;

    const compRaw = safeNullableNum(m.completionRate);
    const completionRatePct =
      compRaw !== null && compRaw > 0
        ? round2(compRaw <= 1 ? compRaw * 100 : compRaw)
        : null;
    const avgWatchTimeSec =
      safeNullableNum(m.igReelsAvgWatchTime) && Number(m.igReelsAvgWatchTime) > 0
        ? round2(Number(m.igReelsAvgWatchTime))
        : null;

    // Composite score: mengutamakan Outlier + Shares/Reach + Saves/Reach (prinsip /ig-audit)
    const compositeScore = round2(
      outlierMultiple * 40 + sharesPerReachPct * 18 + savesPerReachPct * 12 + engagementRate * 2
    );

    const tier: NormalizedPostAnalytics['tier'] =
      outlierMultiple >= 2.0 || sharesPerReachPct >= 2.0
        ? 'WINNER'
        : outlierMultiple >= 1.2 || savesPerReachPct >= 2.0
        ? 'STRONG'
        : outlierMultiple >= 0.65
        ? 'AVERAGE'
        : 'UNDERPERFORM';

    const { funnel, themeLabel } = mapFunnelToThemeLabel(linkedSlot?.funnel_stage);
    const rawCaption = String(entry.post.content || '').trim();
    const fallbackTitle = rawCaption.split(/\r?\n/)[0]?.slice(0, 90) || `Post ${entry.platform.toUpperCase()}`;

    return {
      id: String(entry.post._id || latePostId),
      latePostId,
      ownerKey: entry.ownerKey,
      ownerLabel: entry.ownerLabel,
      platform: entry.platform,
      accountUsername: entry.accountUsername,
      publishedAt: String(entry.post.publishedAt || entry.post.scheduledFor || ''),
      platformPostUrl: entry.platformPostUrl,
      thumbnailUrl: String(entry.post.thumbnailUrl || ''),
      title: String(linkedSlot?.title || fallbackTitle),
      captionPreview: rawCaption.slice(0, 160),
      mediaType: String(entry.post.mediaProductType || entry.post.mediaType || ''),
      slotId: linkedSlot?.slot_id || linkedLog?.slotId || null,
      funnelStage: funnel,
      themeLabel,
      contentFormat: inferContentFormat(
        linkedSlot?.format,
        entry.post.mediaType,
        entry.post.mediaProductType
      ),
      isFromCalendar: Boolean(linkedSlot || linkedLog?.slotId),
      views,
      impressions,
      reach,
      likes,
      comments,
      shares,
      saves,
      clicks,
      follows,
      profileViews,
      websiteClicks,
      engagementRate,
      avgWatchTimeSec,
      skipRatePct,
      holdAt3sPct,
      completionRatePct,
      nonFollowerReachPct: extractNonFollowerPct(m.audienceTypes),
      lastUpdated: m.lastUpdated || null,
      platformMedianViews,
      outlierMultiple,
      sharesPerReachPct,
      savesPerReachPct,
      followsPerReachPct,
      compositeScore,
      tier,
    };
  });

  // Sort default: terbaru dulu
  normalizedPosts.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

  const audit = buildContentAuditReport(normalizedPosts);
  const briefArchitecture = buildDormantAnalyticsBriefContract(audit);

  // Slot metrics map untuk badge langsung di kartu Kalender Konten
  const slotMetricsMap: ContentAnalyticsPayload['slotMetricsMap'] = {};
  for (const p of normalizedPosts) {
    if (p.slotId) {
      slotMetricsMap[p.slotId] = {
        views: p.views,
        reach: p.reach,
        likes: p.likes,
        comments: p.comments,
        shares: p.shares,
        saves: p.saves,
        outlierMultiple: p.outlierMultiple,
        tier: p.tier,
        platform: p.platform,
      };
    }
  }

  const followerAccounts = Array.from(followerAccountsMap.values());
  const nPosts = normalizedPosts.length;
  const overview = {
    totalPosts: nPosts,
    calendarLinkedPosts: normalizedPosts.filter((p) => p.isFromCalendar).length,
    totalViews: normalizedPosts.reduce((s, p) => s + p.views, 0),
    totalReach: normalizedPosts.reduce((s, p) => s + p.reach, 0),
    totalImpressions: normalizedPosts.reduce((s, p) => s + p.impressions, 0),
    totalLikes: normalizedPosts.reduce((s, p) => s + p.likes, 0),
    totalComments: normalizedPosts.reduce((s, p) => s + p.comments, 0),
    totalShares: normalizedPosts.reduce((s, p) => s + p.shares, 0),
    totalSaves: normalizedPosts.reduce((s, p) => s + p.saves, 0),
    totalFollows: normalizedPosts.reduce((s, p) => s + p.follows, 0),
    avgOutlierMultiple:
      nPosts > 0
        ? round2(normalizedPosts.reduce((s, p) => s + p.outlierMultiple, 0) / nPosts)
        : 0,
    avgSharesPerReachPct:
      nPosts > 0
        ? round2(normalizedPosts.reduce((s, p) => s + p.sharesPerReachPct, 0) / nPosts)
        : 0,
    avgSavesPerReachPct:
      nPosts > 0
        ? round2(normalizedPosts.reduce((s, p) => s + p.savesPerReachPct, 0) / nPosts)
        : 0,
    winnerPostsCount: normalizedPosts.filter((p) => p.tier === 'WINNER').length,
    totalFollowers: followerAccounts.reduce((s, a) => s + safeNum(a.currentFollowers), 0),
    followerGrowth: followerAccounts.reduce((s, a) => s + Number(a.growth || 0), 0),
  };

  let teamLeaderboard: TeamSePerformanceRow[] | undefined;
  if (params.scope === 'TEAM') {
    const byOwner = new Map<string, NormalizedPostAnalytics[]>();
    for (const p of normalizedPosts) {
      const arr = byOwner.get(p.ownerKey) || [];
      arr.push(p);
      byOwner.set(p.ownerKey, arr);
    }
    teamLeaderboard = Array.from(byOwner.entries())
      .map(([ownerKey, items]) => {
        const plats = Array.from(new Set(items.map((i) => i.platform)));
        const platAvg = plats
          .map((pl) => {
            const sub = items.filter((i) => i.platform === pl);
            return {
              pl,
              avg: sub.reduce((s, x) => s + x.outlierMultiple, 0) / Math.max(sub.length, 1),
            };
          })
          .sort((a, b) => b.avg - a.avg);
        return {
          ownerKey,
          ownerLabel: items[0]?.ownerLabel || ownerKey,
          platforms: plats,
          postCount: items.length,
          calendarLinkedCount: items.filter((i) => i.isFromCalendar).length,
          totalViews: items.reduce((s, i) => s + i.views, 0),
          totalReach: items.reduce((s, i) => s + i.reach, 0),
          totalShares: items.reduce((s, i) => s + i.shares, 0),
          totalSaves: items.reduce((s, i) => s + i.saves, 0),
          avgOutlier: round2(items.reduce((s, i) => s + i.outlierMultiple, 0) / Math.max(items.length, 1)),
          winnerCount: items.filter((i) => i.tier === 'WINNER').length,
          bestPlatform: platAvg[0]?.pl?.toUpperCase() || '-',
        };
      })
      .sort((a, b) => b.avgOutlier - a.avgOutlier || b.totalShares - a.totalShares || b.totalViews - a.totalViews);
  }

  return {
    ok: true,
    scope: params.scope,
    platformFilter,
    days,
    syncedAt: new Date().toISOString(),
    fromCache: anyFromCache,
    hasAnalyticsAccess,
    connectedAccounts: params.accounts.map((a) => ({
      ownerKey: String(a.se_email),
      platform: String(a.platform),
      username: String(a.account_username || ''),
      accountId: String(a.zernio_account_id || ''),
    })),
    overview,
    followerAccounts,
    posts: normalizedPosts,
    slotMetricsMap,
    audit,
    teamLeaderboard,
    briefArchitecture,
  };
}
