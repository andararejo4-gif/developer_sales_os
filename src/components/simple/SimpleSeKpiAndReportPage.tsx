import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, FileText, Link2, Plus } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageEmptyState, PageErrorState, PageLoadingState } from '../ui/PageStateView';

interface SimpleSeKpiAndReportPageProps {
  projectId: string;
  projectName: string;
  userName: string;
  userEmail: string;
  initialTab?: string;
}

interface PostingItem {
  id: string;
  channel: string;
  url: string;
  createdAt: string;
}

const CHANNELS = ['Instagram', 'TikTok', 'Facebook', 'WhatsApp Status', 'YouTube'];

export const SimpleSeKpiAndReportPage: React.FC<SimpleSeKpiAndReportPageProps> = ({
  projectId,
  projectName,
  userName,
  initialTab,
}) => {
  const [tab, setTab] = useState<'kpi' | 'laporan'>(initialTab === 'laporan' ? 'laporan' : 'kpi');
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [postUrl, setPostUrl] = useState('');
  const [postings, setPostings] = useState<PostingItem[]>(() => {
    try {
      const todayKey = `devos_simple_kpi_postings_${new Date().toISOString().slice(0, 10)}`;
      const raw = localStorage.getItem(todayKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportData, setReportData] = useState<{
    attendanceTime: string | null;
    leadsToday: number;
    dueFollowupCount: number;
    bookingsCount: number;
  } | null>(null);

  const loadSummary = useCallback(async () => {
    setReportLoading(true);
    try {
      const res = await fetch(`/api/today-tasks?projectId=${encodeURIComponent(projectId)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.simpleSummary) {
        setReportData({
          attendanceTime: json.simpleSummary.myAttendance?.checkInAt || null,
          leadsToday: Number(json.simpleSummary.leadsAddedToday || 0),
          dueFollowupCount: Number(json.simpleSummary.dueFollowupCount || 0),
          bookingsCount: Number(json.simpleSummary.myBookingsCount || 0),
        });
      }
    } finally {
      setReportLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleAddPosting = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = postUrl.trim();
    if (!trimmed) {
      setError('Tempel link postingan terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const session = loadAuthSession();
      await fetch('/api/se/content-posting', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId,
          platform: channel,
          postUrl: trimmed,
          postedAt: new Date().toISOString(),
        }),
      }).catch(() => null);

      const nextItem: PostingItem = {
        id: `${Date.now()}`,
        channel,
        url: trimmed,
        createdAt: new Date().toISOString(),
      };
      const nextList = [nextItem, ...postings];
      setPostings(nextList);
      try {
        const todayKey = `devos_simple_kpi_postings_${new Date().toISOString().slice(0, 10)}`;
        localStorage.setItem(todayKey, JSON.stringify(nextList));
      } catch {
        /* abaikan */
      }
      setPostUrl('');
    } catch {
      setError('Gagal menyimpan posting. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const autoReportText = [
    `Laporan Harian SE - ${userName}`,
    `Proyek: ${projectName}`,
    `Tanggal: ${todayLabel}`,
    `1. Absen Masuk: ${
      reportData?.attendanceTime
        ? new Date(reportData.attendanceTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' WIB'
        : 'Belum tercatat'
    }`,
    `2. Lead Baru Hari Ini: ${reportData?.leadsToday ?? 0} lead`,
    `3. Tindak Lanjut Jatuh Tempo Tersisa: ${reportData?.dueFollowupCount ?? 0} lead`,
    `4. Booking Aktif: ${reportData?.bookingsCount ?? 0} unit`,
    `5. KPI Posting Konten (${postings.length} link):`,
    ...(postings.length > 0
      ? postings.map((p, idx) => `   ${idx + 1}. ${p.channel}: ${p.url}`)
      : ['   Belum ada posting tercatat hari ini']),
  ].join('\n');

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(autoReportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Browser memblokir salin otomatis. Silakan salin teks laporan secara manual.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <header className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-3">
        <div>
          <p className="text-sm font-bold text-terracotta">KPI & Laporan Otomatis</p>
          <h1 className="text-2xl font-extrabold text-espresso mt-0.5">Aktivitas Harian SE</h1>
        </div>
        <div role="tablist" aria-label="Pilih tab KPI atau Laporan" className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'kpi'}
            onClick={() => setTab('kpi')}
            className={`min-h-[48px] px-4 rounded-xl border-2 text-base font-extrabold ${
              tab === 'kpi'
                ? 'border-terracotta bg-amber-50 text-terracotta'
                : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
            }`}
          >
            1. Isi KPI Posting ({postings.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'laporan'}
            onClick={() => setTab('laporan')}
            className={`min-h-[48px] px-4 rounded-xl border-2 text-base font-extrabold ${
              tab === 'laporan'
                ? 'border-terracotta bg-amber-50 text-terracotta'
                : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
            }`}
          >
            2. Laporan Otomatis
          </button>
        </div>
      </header>

      {error && <PageErrorState message={error} />}

      {tab === 'kpi' && (
        <div className="space-y-5">
          <form onSubmit={handleAddPosting} className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
            <h2 className="text-lg font-extrabold text-espresso">Tambah Link Posting (Satu per Satu)</h2>
            <div className="space-y-2">
              <span className="block text-base font-bold text-espresso">Pilih Kanal</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={`min-h-[48px] px-3 rounded-xl border-2 text-sm font-bold ${
                      channel === ch
                        ? 'border-terracotta bg-amber-50 text-terracotta'
                        : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="kpi-post-url" className="block text-base font-bold text-espresso">
                Link Postingan ({channel})
              </label>
              <input
                id="kpi-post-url"
                type="url"
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                placeholder="Tempel link di sini (https://...)"
                className="w-full min-h-[50px] px-4 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[54px] px-6 rounded-2xl bg-terracotta text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
            >
              <Plus className="size-5" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Posting'}</span>
            </button>
          </form>

          <section className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-extrabold text-espresso">Daftar Posting Hari Ini ({postings.length})</h2>
            {postings.length === 0 ? (
              <PageEmptyState
                title="Belum ada posting hari ini"
                description="Pilih kanal lalu tempel link postingan Anda di atas. Setiap link langsung masuk ke Laporan Harian Otomatis."
              />
            ) : (
              <ul className="divide-y divide-warmborder">
                {postings.map((item) => (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-terracotta">
                        <Link2 className="size-4" aria-hidden="true" />
                        {item.channel}
                      </span>
                      <p className="text-sm text-espresso truncate mt-0.5">{item.url}</p>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-warmborder grid place-items-center text-espresso hover:bg-sandstone shrink-0"
                      aria-label={`Buka link ${item.channel}`}
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'laporan' && (
        <div className="space-y-4">
          {reportLoading ? (
            <PageLoadingState message="Menyusun laporan harian otomatis..." />
          ) : (
            <div className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <FileText className="size-6 text-terracotta shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-extrabold text-espresso">Laporan Harian Terbentuk Otomatis</h2>
                  <p className="text-sm text-warmmuted">Data diambil otomatis dari Absen, Pipeline, dan KPI Posting Anda.</p>
                </div>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-base leading-relaxed text-espresso bg-sandstone rounded-xl p-4 border border-warmborder">
                {autoReportText}
              </pre>

              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="w-full min-h-[54px] px-6 rounded-2xl bg-espresso text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="size-5" aria-hidden="true" />
                    <span>Laporan Disalin! Siap Kirim ke WA</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-5" aria-hidden="true" />
                    <span>Salin Laporan untuk WhatsApp</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
