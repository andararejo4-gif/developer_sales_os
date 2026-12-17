// ============================================================================
// ZERNIO SOCIAL MEDIA CLIENT — DEVELOPER SALES OS
// Multi-key pool (2 keys = up to 4 connected accounts per SE)
// Supports Instagram, TikTok, Facebook, YouTube via Zernio REST API v1
// ============================================================================

export type ZernioPlatform =
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'youtube'
  | 'twitter'
  | 'threads'
  | 'linkedin'
  | 'pinterest';

export const ZERNIO_PLATFORMS: Array<{
  id: ZernioPlatform;
  label: string;
  calendarPlatform: 'Instagram' | 'TikTok' | 'Facebook' | 'YouTube Shorts' | 'X';
  note: string;
}> = [
  {
    id: 'instagram',
    label: 'Instagram',
    calendarPlatform: 'Instagram',
    note: 'Carousel, Single Poster & Reels (Akun Business/Creator)',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    calendarPlatform: 'TikTok',
    note: 'Video pendek vertikal 9:16 & TikTok Post',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    calendarPlatform: 'Facebook',
    note: 'Facebook Page (Poster, Carousel & Video)',
  },
  {
    id: 'youtube',
    label: 'YouTube Shorts',
    calendarPlatform: 'YouTube Shorts',
    note: 'Video vertikal Shorts & YouTube Channel',
  },
  {
    id: 'twitter',
    label: 'X (Twitter)',
    calendarPlatform: 'X',
    note: 'Postingan gambar, video & thread properti',
  },
  {
    id: 'threads',
    label: 'Threads',
    calendarPlatform: 'Instagram',
    note: 'Update singkat, foto & carousel Threads',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    calendarPlatform: 'Facebook',
    note: 'Jaringan profesional, investor & eksekutif',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    calendarPlatform: 'Instagram',
    note: 'Pin inspirasi desain rumah Japandi & properti',
  },
];

export const ACCOUNTS_PER_KEY_LIMIT = 2;

export function mapCalendarPlatformToZernio(platform?: string): ZernioPlatform {
  const p = (platform || '').toLowerCase();
  if (p.includes('tiktok')) return 'tiktok';
  if (p.includes('facebook') || p === 'fb') return 'facebook';
  if (p.includes('youtube') || p === 'yt') return 'youtube';
  if (p.includes('threads')) return 'threads';
  if (p.includes('linkedin')) return 'linkedin';
  if (p.includes('pinterest')) return 'pinterest';
  if (p === 'x' || p.includes('twitter')) return 'twitter';
  return 'instagram';
}

export function getZernioBaseUrl(): string {
  return (process.env.ZERNIO_BASE_URL || 'https://zernio.com/api/v1').replace(/\/+$/, '');
}

export function getZernioKeys(): string[] {
  const keys: string[] = [];
  const addKey = (raw?: string) => {
    const clean = String(raw || '').trim();
    if (clean && !keys.includes(clean)) keys.push(clean);
  };
  addKey(process.env.ZERNIO_API_KEY);
  for (let i = 2; i <= 20; i++) {
    addKey(process.env[`ZERNIO_API_KEY_${i}`]);
  }
  if (process.env.ZERNIO_API_KEYS?.trim()) {
    for (const k of process.env.ZERNIO_API_KEYS.split(',')) {
      addKey(k);
    }
  }
  return keys;
}

async function zernioFetch<T = any>(
  keyIndex: number,
  endpoint: string,
  init: RequestInit = {},
  timeoutMs = 25000
): Promise<T> {
  const keys = getZernioKeys();
  const apiKey = keys[keyIndex] || keys[0];
  if (!apiKey) {
    throw new Error('ZERNIO_API_KEY belum dikonfigurasi di .env');
  }
  const url = `${getZernioBaseUrl()}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(json?.error || json?.message || `Zernio HTTP ${res.status}`);
  }
  return json as T;
}

export async function getOrCreateZernioProfile(
  keyIndex: number,
  seEmail: string,
  seName: string
): Promise<string> {
  const listRes = await zernioFetch<{ profiles?: any[] }>(keyIndex, '/profiles', {
    method: 'GET',
  });
  const profiles = Array.isArray(listRes?.profiles) ? listRes.profiles : [];
  const matched = profiles.find(
    (p) => p.externalId === seEmail || p.name === seEmail
  );
  if (matched?._id) return String(matched._id);

  try {
    const created = await zernioFetch<{ profile?: any; _id?: string }>(keyIndex, '/profiles', {
      method: 'POST',
      body: JSON.stringify({
        name: seName ? `${seName} (${seEmail})` : seEmail,
        externalId: seEmail,
      }),
    });
    const newId = created?.profile?._id || created?._id;
    if (newId) return String(newId);
  } catch {
    /* fallback to default profile if profile creation is restricted on plan */
  }

  const def = profiles.find((p) => p.isDefault) || profiles[0];
  if (!def?._id) {
    throw new Error('Tidak ada Zernio profile yang tersedia untuk API key ini.');
  }
  return String(def._id);
}

export async function getZernioConnectUrl(params: {
  keyIndex: number;
  profileId: string;
  platform: ZernioPlatform;
  redirectUrl: string;
}): Promise<string> {
  const qs = new URLSearchParams({
    profileId: params.profileId,
    redirect_url: params.redirectUrl,
  });
  const data = await zernioFetch<{ authUrl?: string; url?: string }>(
    params.keyIndex,
    `/connect/${params.platform}?${qs.toString()}`,
    { method: 'GET' }
  );
  const authUrl = data.authUrl || data.url;
  if (!authUrl) {
    throw new Error(`Zernio tidak mengembalikan authUrl untuk ${params.platform}`);
  }
  return authUrl;
}

export async function fetchZernioAccountsForProfile(
  keyIndex: number,
  profileId: string
): Promise<Array<{ _id: string; platform: string; username?: string; displayName?: string }>> {
  try {
    const data = await zernioFetch<{ accounts?: any[] }>(
      keyIndex,
      `/accounts?profileId=${encodeURIComponent(profileId)}`,
      { method: 'GET' }
    );
    return Array.isArray(data?.accounts) ? data.accounts : [];
  } catch {
    return [];
  }
}

export function resolvePublicMediaUrl(localOrRemoteUrl: string, requestOrigin?: string): string {
  if (/^https?:\/\//i.test(localOrRemoteUrl)) {
    return localOrRemoteUrl;
  }
  const publicBase = (
    process.env.PUBLIC_APP_URL ||
    requestOrigin ||
    'https://developerproperti.giivepro.com'
  ).replace(/\/+$/, '');
  return `${publicBase}${localOrRemoteUrl.startsWith('/') ? '' : '/'}${localOrRemoteUrl}`;
}

export async function publishSlotViaZernio(params: {
  keyIndex: number;
  accountId: string;
  platform: ZernioPlatform;
  content: string;
  mediaUrls: string[];
  isVideo: boolean;
  requestOrigin?: string;
}): Promise<{ postId: string; postUrl: string; status: string }> {
  const mediaItems = params.mediaUrls
    .filter(Boolean)
    .slice(0, params.isVideo ? 1 : 10)
    .map((u) => ({
      type: params.isVideo ? 'video' : 'image',
      url: resolvePublicMediaUrl(u, params.requestOrigin),
    }));

  const startedAtMs = Date.now();
  let created: any = null;
  try {
    // Upload multi-slide carousel / video ke Instagram/Facebook sering butuh 30-75 detik di Zernio.
    created = await zernioFetch<any>(
      params.keyIndex,
      '/posts',
      {
        method: 'POST',
        body: JSON.stringify({
          content: params.content,
          mediaItems,
          platforms: [
            {
              platform: params.platform,
              accountId: params.accountId,
            },
          ],
          publishNow: true,
        }),
      },
      90000
    );
  } catch (err) {
    // Recovery bila HTTP sempat timeout namun Zernio sudah memproses publish di background
    const msg = err instanceof Error ? err.message : String(err);
    if (/timeout|aborted/i.test(msg)) {
      try {
        const recent = await zernioFetch<any>(params.keyIndex, '/posts?limit=5', { method: 'GET' }, 20000);
        const list: any[] = Array.isArray(recent?.posts)
          ? recent.posts
          : Array.isArray(recent?.data)
            ? recent.data
            : [];
        const matched = list.find((p) => {
          const ts = new Date(p?.createdAt || p?.updatedAt || 0).getTime();
          if (ts < startedAtMs - 15_000) return false;
          const plats = Array.isArray(p?.platforms) ? p.platforms : [];
          return plats.some(
            (pl: any) =>
              String(pl?.platform || '').toLowerCase() === params.platform &&
              (!pl?.accountId || String(pl.accountId?._id || pl.accountId) === params.accountId)
          );
        });
        if (matched) {
          created = { post: matched };
        }
      } catch {
        /* ignore recovery error */
      }
    }
    if (!created) throw err;
  }

  const postObj = created?.post || created?.data || created;
  const postId = String(postObj?._id || postObj?.id || '');
  let postUrl = extractPlatformPostUrl(postObj, params.platform);
  let status = String(postObj?.status || 'published');

  // Poll up to 8x (~16s) if Zernio is still finalizing the published post URL
  if (postId && !postUrl && status !== 'failed') {
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      try {
        const fetched = await zernioFetch<any>(params.keyIndex, `/posts/${postId}`, {
          method: 'GET',
        });
        const p = fetched?.post || fetched?.data || fetched;
        status = String(p?.status || status);
        postUrl = extractPlatformPostUrl(p, params.platform);
        if (postUrl || status === 'failed') break;
      } catch {
        break;
      }
    }
  }

  return { postId, postUrl, status };
}

export async function fetchZernioPostUrl(
  keyIndex: number,
  postId: string,
  platform: ZernioPlatform
): Promise<string> {
  if (!postId) return '';
  try {
    const fetched = await zernioFetch<any>(keyIndex, `/posts/${postId}`, {
      method: 'GET',
    });
    const p = fetched?.post || fetched?.data || fetched;
    return extractPlatformPostUrl(p, platform);
  } catch {
    return '';
  }
}

function isSpecificPostUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  // Reject bare profile URLs like https://instagram.com/username or https://tiktok.com/@username
  try {
    const u = new URL(trimmed);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length <= 1 && !u.search) return false;
    return true;
  } catch {
    return false;
  }
}

function pickUrlFromObj(obj: any): string {
  if (!obj || typeof obj !== 'object') return '';
  const candidates = [
    obj.platformPostUrl,
    obj.permalink,
    obj.postUrl,
    obj.shareUrl,
    obj.publishedUrl,
    obj.url,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && isSpecificPostUrl(c)) return c.trim();
  }
  return '';
}

function extractPlatformPostUrl(postObj: any, platform: ZernioPlatform): string {
  if (!postObj) return '';
  const rootUrl = pickUrlFromObj(postObj);
  if (rootUrl) return rootUrl;

  const lists = [
    Array.isArray(postObj.platforms) ? postObj.platforms : [],
    Array.isArray(postObj.platformPosts) ? postObj.platformPosts : [],
    Array.isArray(postObj.results) ? postObj.results : [],
  ];
  for (const list of lists) {
    const hit =
      list.find((p: any) => String(p?.platform || '').toLowerCase() === platform) || list[0];
    const found = pickUrlFromObj(hit);
    if (found) return found;
  }
  return '';
}

// ============================================================================
// ZERNIO ANALYTICS & FOLLOWER STATS (READ-ONLY, MULTI-PLATFORM)
// ============================================================================

export interface ZernioRawMetrics {
  impressions?: number | null;
  reach?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
  clicks?: number | null;
  views?: number | null;
  follows?: number | null;
  igReelsAvgWatchTime?: number | null;
  igReelsVideoViewTotalTime?: number | null;
  reelsSkipRate?: number | null;
  completionRate?: number | null;
  profileViews?: number | null;
  websiteClicks?: number | null;
  replays?: number | null;
  reposts?: number | null;
  videoDurationSeconds?: number | null;
  engagementRate?: number | null;
  audienceTypes?: Record<string, any> | null;
  impressionSources?: Record<string, any> | null;
  lastUpdated?: string | null;
}

export interface ZernioAnalyticsPlatformEntry {
  platform: string;
  status?: string;
  platformPostId?: string;
  accountId?: string;
  accountUsername?: string;
  analytics?: ZernioRawMetrics;
  syncStatus?: string;
  platformPostUrl?: string;
}

export interface ZernioAnalyticsPost {
  _id: string;
  latePostId?: string;
  content?: string;
  publishedAt?: string;
  scheduledFor?: string;
  status?: string;
  analytics?: ZernioRawMetrics;
  platforms?: ZernioAnalyticsPlatformEntry[];
  platform?: string;
  platformPostUrl?: string;
  isExternal?: boolean;
  profileId?: string;
  thumbnailUrl?: string;
  mediaType?: string;
  mediaProductType?: string;
}

export interface ZernioAnalyticsResponse {
  overview?: {
    totalPosts?: number;
    publishedPosts?: number;
    scheduledPosts?: number;
    lastSync?: string | null;
  };
  posts: ZernioAnalyticsPost[];
  hasAnalyticsAccess?: boolean;
}

export interface ZernioFollowerAccountStat {
  _id: string;
  profileId?: string;
  isActive?: boolean;
  platform: string;
  username?: string;
  displayName?: string;
  profilePicture?: string | null;
  currentFollowers?: number;
  lastUpdated?: string | null;
  growth?: number;
  growthPercentage?: number;
  dataPoints?: number;
  accountStats?: {
    followsCount?: number;
    mediaCount?: number;
  };
}

export interface ZernioFollowerStatsResponse {
  accounts: ZernioFollowerAccountStat[];
  stats: Record<string, Array<{ date: string; followers: number }>>;
}

export async function fetchZernioAnalytics(params: {
  keyIndex: number;
  profileId?: string;
  platform?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}): Promise<ZernioAnalyticsResponse> {
  const qs = new URLSearchParams();
  if (params.profileId) qs.set('profileId', params.profileId);
  if (params.platform && params.platform !== 'all') qs.set('platform', params.platform);
  if (params.fromDate) qs.set('fromDate', params.fromDate);
  if (params.toDate) qs.set('toDate', params.toDate);
  if (params.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await zernioFetch<any>(params.keyIndex, `/analytics${suffix}`, {
    method: 'GET',
  });
  return {
    overview: data?.overview || {},
    posts: Array.isArray(data?.posts) ? data.posts : [],
    hasAnalyticsAccess: data?.hasAnalyticsAccess !== false,
  };
}

export async function fetchZernioFollowerStats(params: {
  keyIndex: number;
  profileId?: string;
}): Promise<ZernioFollowerStatsResponse> {
  const qs = new URLSearchParams();
  if (params.profileId) qs.set('profileId', params.profileId);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await zernioFetch<any>(params.keyIndex, `/accounts/follower-stats${suffix}`, {
    method: 'GET',
  });
  return {
    accounts: Array.isArray(data?.accounts) ? data.accounts : [],
    stats: data?.stats && typeof data.stats === 'object' ? data.stats : {},
  };
}

export async function fetchZernioPublishedPosts(params: {
  keyIndex: number;
  profileId?: string;
  limit?: number;
}): Promise<ZernioAnalyticsPost[]> {
  const qs = new URLSearchParams();
  if (params.profileId) qs.set('profileId', params.profileId);
  qs.set('status', 'published');
  qs.set('limit', String(params.limit || 50));
  const data = await zernioFetch<any>(params.keyIndex, `/posts?${qs.toString()}`, {
    method: 'GET',
  });
  const posts = Array.isArray(data?.posts) ? data.posts : [];
  return posts.map((p: any) => {
    const firstPlat = Array.isArray(p.platforms) ? p.platforms[0] : null;
    const accObj = firstPlat?.accountId && typeof firstPlat.accountId === 'object' ? firstPlat.accountId : null;
    const accIdStr = accObj ? String(accObj._id || '') : String(firstPlat?.accountId || '');
    const username = accObj?.username ? String(accObj.username) : String(firstPlat?.accountUsername || '');
    return {
      _id: String(p._id || ''),
      latePostId: String(p._id || ''),
      content: String(p.content || ''),
      publishedAt: String(p.publishedAt || p.createdAt || ''),
      scheduledFor: p.scheduledFor ? String(p.scheduledFor) : undefined,
      status: String(p.status || 'published'),
      platform: String(firstPlat?.platform || p.platform || 'instagram').toLowerCase(),
      platformPostUrl: String(firstPlat?.platformPostUrl || p.platformPostUrl || ''),
      profileId: String(p.profileId || params.profileId || ''),
      thumbnailUrl: String(p.mediaItems?.[0]?.url || p.thumbnailUrl || ''),
      mediaType: Array.isArray(p.mediaItems) && p.mediaItems.length > 1 ? 'CAROUSEL_ALBUM' : String(p.mediaItems?.[0]?.type || ''),
      analytics: {},
      platforms: firstPlat
        ? [
            {
              platform: String(firstPlat.platform || 'instagram').toLowerCase(),
              status: String(firstPlat.status || 'published'),
              platformPostId: firstPlat.platformPostId ? String(firstPlat.platformPostId) : undefined,
              accountId: accIdStr,
              accountUsername: username,
              platformPostUrl: String(firstPlat.platformPostUrl || ''),
              syncStatus: 'pending',
              analytics: {},
            },
          ]
        : [],
    } as ZernioAnalyticsPost;
  });
}
