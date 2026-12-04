import React, { useCallback, useEffect, useState } from 'react';
import {
  Video,
  Copy,
  Check,
  Link2,
  MousePointerClick,
  Share2,
  Sparkles,
  Eye,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { buildShortTrackLink } from '../../lib/creator/creator-desk-store';
import { PartnerWalletSection } from './PartnerWalletSection';

interface ClipperPortalPageProps {
  projectId: string;
  projectName: string;
  userName?: string;
  userPhone?: string;
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

export const ClipperPortalPage: React.FC<ClipperPortalPageProps> = ({
  projectId,
  projectName,
  userName,
  userPhone,
}) => {
  const session = loadAuthSession();
  const displayName = (userName || session?.name || 'Clipper').trim();
  const displayPhone = (userPhone || (session as any)?.phone || '').trim();

  const [creatorProfile, setCreatorProfile] = useState<any | null>(null);
  const [links, setLinks] = useState<any[]>([]);
  const [viewLogs, setViewLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [submittingViews, setSubmittingViews] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://developerproperti.giivepro.com';

  const loadClipperData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const [cRes, lRes, vRes] = await Promise.all([
        fetch(`/api/creators?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include', headers }),
        fetch(`/api/smart-links?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include', headers }),
        fetch(`/api/clipper-views?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include', headers }),
      ]);
      const cJson = cRes.ok ? await cRes.json() : null;
      const lJson = lRes.ok ? await lRes.json() : null;
      const vJson = vRes.ok ? await vRes.json() : null;
      const creatorsList: any[] = Array.isArray(cJson?.creators) ? cJson.creators : [];
      const mine =
        creatorsList.find(
          (c) => String(c.full_name || '').toLowerCase() === displayName.toLowerCase()
        ) || null;
      setCreatorProfile(mine);

      const allLinks: any[] = Array.isArray(lJson?.links) ? lJson.links : [];
      const myCode = mine?.creator_code;
      const myLinks = myCode
        ? allLinks.filter((l) => String(l.creator_code || '').toUpperCase() === String(myCode).toUpperCase())
        : allLinks.filter((l) => String(l.partner_role || '').toUpperCase() === 'CLIPPER');
      setLinks(myLinks);

      setViewLogs(Array.isArray(vJson?.viewLogs) ? vJson.viewLogs : []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [projectId, displayName]);

  useEffect(() => {
    void loadClipperData();
  }, [loadClipperData]);

  const handleGenerateSmartLink = async () => {
    setCreatingLink(true);
    try {
      const headers = getAuthHeaders();
      let code = creatorProfile?.creator_code;
      if (!code) {
        const cRes = await fetch('/api/creators', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            projectId,
            fullName: displayName,
            roleType: 'AFILIATOR_CLIPPER',
            platform: 'TikTok / Reels / Shorts',
            phoneWa: displayPhone,
          }),
        });
        const cJson = cRes.ok ? await cRes.json() : null;
        if (cJson?.ok && cJson.creator?.creator_code) {
          code = cJson.creator.creator_code;
          setCreatorProfile(cJson.creator);
        }
      }
      const creatorCode = String(code || `AC-${displayName.slice(0, 4).toUpperCase()}`);
      const targetUrl = `${currentOrigin}/p/${encodeURIComponent(projectId)}?k=${encodeURIComponent(creatorCode)}&p=keluarga`;
      const lRes = await fetch('/api/smart-links', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          projectId,
          partnerRole: 'CLIPPER',
          creatorCode,
          personaCode: 'keluarga',
          targetUrl,
        }),
      });
      if (lRes.ok) {
        await loadClipperData();
        setToast('Smart tracking link Clipper berhasil dibuat!');
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      setCreatingLink(false);
    }
  };

  const handleSubmitViews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim() || !/^https?:\/\//i.test(videoUrl.trim())) {
      setToast('Masukkan URL video valid (https://...).');
      return;
    }
    setSubmittingViews(true);
    try {
      const res = await fetch('/api/clipper-views', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          videoUrl: videoUrl.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setVideoUrl('');
        await loadClipperData();
        const detectedViews = Number(json.viewLog?.views_count || 0);
        const reward = Number(json.viewLog?.reward_idr || 0);
        setToast(
          detectedViews > 0
            ? `Views terdeteksi otomatis: ${detectedViews.toLocaleString('id-ID')} views (+Rp ${reward.toLocaleString('id-ID')}).`
            : 'Konten tersimpan. Platform membatasi baca views otomatis — klik Cek Ulang atau tunggu verifikasi Admin.'
        );
        setTimeout(() => setToast(null), 4000);
      } else {
        setToast(json.error || 'Gagal membaca views konten.');
      }
    } finally {
      setSubmittingViews(false);
    }
  };

  const handleRefreshViews = async (id: string) => {
    setRefreshingId(id);
    try {
      const res = await fetch('/api/clipper-views', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        await loadClipperData();
        setToast(`Views diperbarui: ${Number(json.viewLog?.views_count || 0).toLocaleString('id-ID')} views.`);
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      setRefreshingId(null);
    }
  };

  const totalClicks = links.reduce((sum, l) => sum + Number(l.click_count || 0), 0);
  const totalViews = viewLogs.reduce((sum, v) => sum + Number(v.views_count || 0), 0);
  const totalViewsReward = viewLogs.reduce((sum, v) => sum + Number(v.reward_idr || 0), 0);

  const handleCopyUrl = (id: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareWaUrl = (url: string) => {
    const text = `Cek info lengkap & simulasi KPR ${projectName} di sini: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-espresso text-white text-xs font-semibold">
          {toast}
        </div>
      )}

      <div className="bg-white border border-warmborder rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-terracotta shrink-0">
              <Video className="size-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-espresso">Portal Afiliator Clipper</h1>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-sandstone text-espresso border border-warmborder">
                  Kode: {creatorProfile?.creator_code || 'Belum Digenerate'}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-terracotta border border-amber-200">
                  Rp 3.000 / 1.000 Views
                </span>
              </div>
              <p className="text-xs sm:text-sm text-warmmuted mt-0.5">
                {projectName} · Bagikan link pelacakan di bio &amp; deskripsi video TikTok / Reels / Shorts Anda.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateSmartLink}
            disabled={creatingLink}
            className="h-10 px-4 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="size-4" />
            <span>{creatingLink ? 'Membuat Link...' : links.length > 0 ? 'Buat Link Baru' : 'Aktifkan Link Clipper'}</span>
          </button>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-sandstone/50 border border-warmborder">
            <p className="text-xs text-warmmuted flex items-center gap-1.5">
              <MousePointerClick className="size-3.5 text-terracotta" /> Total Klik Link
            </p>
            <p className="text-2xl font-extrabold text-espresso mt-1">
              {loading ? '...' : totalClicks} Klik
            </p>
            <p className="text-[11px] text-warmmuted mt-0.5">Tercatat otomatis dari tautan bio video</p>
          </div>
          <div className="p-4 rounded-xl bg-sandstone/50 border border-warmborder">
            <p className="text-xs text-warmmuted flex items-center gap-1.5">
              <Link2 className="size-3.5 text-olive" /> Link Pelacakan Aktif
            </p>
            <p className="text-2xl font-extrabold text-espresso mt-1">
              {loading ? '...' : links.length} Link
            </p>
            <p className="text-[11px] text-warmmuted mt-0.5">Atribusi unik per kode afiliator</p>
          </div>
          <div className="p-4 rounded-xl bg-sandstone/50 border border-warmborder">
            <p className="text-xs text-warmmuted flex items-center gap-1.5">
              <Eye className="size-3.5 text-terracotta" /> Total Views Tercatat
            </p>
            <p className="text-2xl font-extrabold text-espresso mt-1">
              {loading ? '...' : totalViews.toLocaleString('id-ID')} Views
            </p>
            <p className="text-[11px] text-warmmuted mt-0.5">Tarif: Rp 3.000 per 1.000 views</p>
          </div>
        </div>

        {/* Daftar Link Pelacakan */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-warmmuted">
            Daftar Link Pelacakan Anda ({links.length})
          </h3>
          {links.length === 0 ? (
            <div className="p-4 rounded-xl bg-sandstone/40 border border-warmborder text-xs text-warmmuted">
              Belum ada link pelacakan. Klik <strong>Aktifkan Link Clipper</strong> di atas.
            </div>
          ) : (
            <div className="divide-y divide-warmborder border border-warmborder rounded-xl overflow-hidden">
              {links.map((lk) => {
                const fullUrl = buildShortTrackLink(currentOrigin, String(lk.short_code));
                return (
                  <div
                    key={lk.id || lk.short_code}
                    className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-espresso truncate">{fullUrl}</p>
                      <p className="text-[11px] text-warmmuted mt-0.5">
                        Kode: <strong>{lk.creator_code}</strong> · {Number(lk.click_count || 0)} Klik
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(String(lk.id || lk.short_code), fullUrl)}
                        className="h-8 px-3 rounded-lg bg-espresso text-white font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedId === String(lk.id || lk.short_code) ? (
                          <Check className="size-3.5 text-lime-300" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        <span>{copiedId === String(lk.id || lk.short_code) ? 'Tersalin' : 'Salin'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareWaUrl(fullUrl)}
                        className="h-8 px-3 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="size-3.5 text-olive" />
                        <span>WA</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Konten Video & Deteksi Views Otomatis (Rp 3.000 / 1.000 views) */}
      <section className="bg-white border border-warmborder rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-warmborder">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-espresso flex items-center gap-2">
              <Eye className="size-4 text-terracotta" /> Daftarkan Konten Video (Rp 3.000 / 1.000 Views)
            </h2>
            <p className="text-xs text-warmmuted mt-0.5">
              Masukkan URL video TikTok / Reels / YouTube Shorts Anda — sistem akan membaca jumlah views langsung dari kontennya.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitViews} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
          <div className="sm:col-span-9">
            <label className="font-semibold text-espresso block mb-1">URL Video Konten</label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@username/video/... atau https://youtube.com/shorts/..."
              required
              className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/40 text-espresso"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={submittingViews}
              className="w-full h-9 px-4 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Plus className="size-3.5" />
              <span>{submittingViews ? 'Membaca Views...' : 'Cek & Simpan Konten'}</span>
            </button>
          </div>
        </form>

        {viewLogs.length > 0 && (
          <div className="divide-y divide-warmborder border border-warmborder rounded-xl overflow-hidden text-xs">
            {viewLogs.map((v) => (
              <div key={v.id} className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white">
                <div className="min-w-0">
                  <a
                    href={v.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-terracotta hover:underline truncate block max-w-md"
                  >
                    {v.video_url}
                  </a>
                  <span className="text-[10px] text-warmmuted">
                    Status: {v.verification_status === 'TERVERIFIKASI' ? 'Terverifikasi Otomatis' : 'Menunggu Verifikasi / Cek Ulang'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-semibold text-espresso">
                    {Number(v.views_count || 0).toLocaleString('id-ID')} views
                  </span>
                  <span className="font-bold text-olive">
                    +Rp {Number(v.reward_idr || 0).toLocaleString('id-ID')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRefreshViews(v.id)}
                    disabled={refreshingId === v.id}
                    className="h-7 px-2.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`size-3 ${refreshingId === v.id ? 'animate-spin' : ''}`} />
                    <span>Cek Ulang</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saldo & Penarikan Dana */}
      <PartnerWalletSection
        projectId={projectId}
        userName={displayName}
        earnedLabel="Insentif Clipper: Rp 3.000 per 1.000 views"
        totalEarnedIdr={totalViewsReward}
      />
    </div>
  );
};
