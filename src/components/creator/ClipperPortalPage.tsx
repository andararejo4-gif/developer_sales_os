import React, { useCallback, useEffect, useState } from 'react';
import {
  Video,
  Copy,
  Check,
  Link2,
  MousePointerClick,
  Share2,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { buildShortTrackLink } from '../../lib/creator/creator-desk-store';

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
  const [loading, setLoading] = useState(true);
  const [creatingLink, setCreatingLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://developerproperti.giivepro.com';

  const loadClipperData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const [cRes, lRes] = await Promise.all([
        fetch(`/api/creators?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include', headers }),
        fetch(`/api/smart-links?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include', headers }),
      ]);
      const cJson = cRes.ok ? await cRes.json() : null;
      const lJson = lRes.ok ? await lRes.json() : null;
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

  const primaryLink = links[0]?.short_code
    ? buildShortTrackLink(currentOrigin, String(links[0].short_code))
    : `${currentOrigin}/p/${encodeURIComponent(projectId)}?k=${encodeURIComponent(
        creatorProfile?.creator_code || 'AC-CLIPPER'
      )}`;

  const totalClicks = links.reduce((sum, l) => sum + Number(l.click_count || 0), 0);
  const monthlyCap = Number(creatorProfile?.monthly_cap_idr || 3000000);

  const handleCopy = () => {
    navigator.clipboard.writeText(primaryLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWa = () => {
    const text = `Cek info lengkap & simulasi KPR ${projectName} di sini: ${primaryLink}`;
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

        {/* Link Tracking Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-sandstone/40 rounded-xl border border-warmborder">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="size-4 text-terracotta shrink-0" />
            <span className="text-xs font-mono text-espresso truncate">{primaryLink}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="h-9 px-3 rounded-lg bg-espresso text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="size-3.5 text-lime-300" /> : <Copy className="size-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareWa}
              className="h-9 px-3 rounded-lg bg-white border border-warmborder text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-sandstone"
            >
              <Share2 className="size-3.5 text-olive" />
              <span>Bagikan WA</span>
            </button>
          </div>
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
              <Wallet className="size-3.5 text-terracotta" /> Plafon Insentif Bulanan
            </p>
            <p className="text-2xl font-extrabold text-espresso mt-1">
              Rp {monthlyCap.toLocaleString('id-ID')}
            </p>
            <p className="text-[11px] text-warmmuted mt-0.5">Skema Kantong A/B Creator Desk</p>
          </div>
        </div>
      </div>
    </div>
  );
};
