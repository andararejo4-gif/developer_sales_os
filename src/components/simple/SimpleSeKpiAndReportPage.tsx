import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Home,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageEmptyState, PageErrorState, PageLoadingState } from '../ui/PageStateView';
import { CustomDropdown } from '../ui/CustomDropdown';
import { SeDailyReportDetailPanel } from '../SeDailyReportDetailPanel';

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

function getTodayStorageKey() {
  return `devos_simple_kpi_postings_${new Date().toISOString().slice(0, 10)}`;
}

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
      const raw = localStorage.getItem(getTodayStorageKey());
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editChannel, setEditChannel] = useState(CHANNELS[0]);
  const [editUrl, setEditUrl] = useState('');
  const [showWaPreview, setShowWaPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportData, setReportData] = useState<{
    attendanceTime: string | null;
    leadsToday: number;
    targetLeadsDaily: number;
    dueFollowupCount: number;
    bookingsCount: number;
  } | null>(null);

  const persistPostings = (nextList: PostingItem[]) => {
    setPostings(nextList);
    try {
      localStorage.setItem(getTodayStorageKey(), JSON.stringify(nextList));
    } catch {
      /* abaikan */
    }
  };

  const loadSummary = useCallback(async () => {
    setReportLoading(true);
    try {
      const [res, dashRes] = await Promise.all([
        fetch(`/api/today-tasks?projectId=${encodeURIComponent(projectId)}`),
        fetch('/api/se/dashboard'),
      ]);
      const json = await res.json().catch(() => ({}));
      const dash = await dashRes.json().catch(() => ({}));
      if (res.ok && json?.simpleSummary) {
        const dashData = dash?.data || dash;
        setReportData({
          attendanceTime: json.simpleSummary.myAttendance?.checkInAt || null,
          leadsToday: Number(dashData?.metrics?.leadsTodayValidCount ?? json.simpleSummary.leadsAddedToday ?? 0),
          targetLeadsDaily: Number(dashData?.periods?.harian?.leadsTarget ?? json.simpleSummary.targetLeadsDaily ?? 8),
          dueFollowupCount: Number(json.simpleSummary.dueFollowupCount || 0),
          bookingsCount: Number(dashData?.metrics?.bookingsCount ?? json.simpleSummary.myBookingsCount ?? 0),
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
      persistPostings([nextItem, ...postings]);
      setPostUrl('');
    } catch {
      setError('Gagal menyimpan posting. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const startEditPosting = (item: PostingItem) => {
    setEditingId(item.id);
    setEditChannel(item.channel);
    setEditUrl(item.url);
    setError(null);
  };

  const handleSaveEditPosting = (id: string) => {
    const trimmed = editUrl.trim();
    if (!trimmed) {
      setError('Link postingan tidak boleh kosong.');
      return;
    }
    persistPostings(
      postings.map((p) => (p.id === id ? { ...p, channel: editChannel, url: trimmed } : p))
    );
    setEditingId(null);
    setError(null);
  };

  const handleDeletePosting = (id: string) => {
    persistPostings(postings.filter((p) => p.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const attendanceJamText = reportData?.attendanceTime
    ? new Date(reportData.attendanceTime).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' WIB'
    : 'Belum absen';

  const leadsPct = Math.min(
    100,
    ((reportData?.leadsToday ?? 0) / Math.max(1, reportData?.targetLeadsDaily ?? 8)) * 100
  );
  const postingTarget = 3;
  const postingPct = Math.min(100, Math.round((postings.length / postingTarget) * 100));

  const autoReportText = [
    `Laporan Harian SE - ${userName}`,
    `Proyek: ${projectName}`,
    `Tanggal: ${todayLabel}`,
    `1. Absen Masuk: ${attendanceJamText}`,
    `2. Lead Baru Hari Ini: ${reportData?.leadsToday ?? 0} / ${reportData?.targetLeadsDaily ?? 3} lead`,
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
      setError('Browser memblokir salin otomatis. Buka "Lihat Format Teks WA" lalu salin manual.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <header className="se-clay-card rounded-[24px] p-5 space-y-3">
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
            className={`min-h-[48px] px-2 rounded-xl border-2 text-sm font-extrabold ${
              tab === 'kpi'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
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
            className={`min-h-[48px] px-2 rounded-xl border-2 text-sm font-extrabold ${
              tab === 'laporan'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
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
          <form onSubmit={handleAddPosting} className="se-clay-card rounded-[24px] p-5 space-y-4">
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
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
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
              className="w-full min-h-[54px] px-6 rounded-2xl se-clay-cta text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
            >
              <Plus className="size-5" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Posting'}</span>
            </button>
          </form>

          <section className="se-clay-card rounded-[24px] p-5 space-y-3">
            <h2 className="text-base font-extrabold text-espresso">Daftar Posting Hari Ini ({postings.length})</h2>
            {postings.length === 0 ? (
              <PageEmptyState
                title="Belum ada posting hari ini"
                description="Pilih kanal lalu tempel link postingan Anda di atas. Setiap link langsung masuk ke Laporan Harian Otomatis."
              />
            ) : (
              <ul className="divide-y divide-warmborder">
                {postings.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <li key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                      {isEditing ? (
                        <div className="space-y-3 bg-sandstone/50 p-3.5 rounded-xl border border-warmborder">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <CustomDropdown
                              ariaLabel="Ubah kanal posting"
                              value={editChannel}
                              onChange={(val) => setEditChannel(val)}
                              triggerClassName="min-h-[46px] text-sm"
                              options={CHANNELS.map((c) => ({ value: c, label: c }))}
                            />
                            <input
                              aria-label="Ubah link posting"
                              type="url"
                              value={editUrl}
                              onChange={(e) => setEditUrl(e.target.value)}
                              className="sm:col-span-2 min-h-[46px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-sm text-espresso"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveEditPosting(item.id)}
                              className="min-h-[44px] px-4 rounded-xl se-clay-cta text-white text-sm font-extrabold"
                            >
                              Simpan Perubahan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="min-h-[44px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold inline-flex items-center gap-1"
                            >
                              <X className="size-4" aria-hidden="true" /> Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-terracotta">
                              <Link2 className="size-4" aria-hidden="true" />
                              {item.channel}
                            </span>
                            <p className="text-base text-espresso truncate mt-0.5">{item.url}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-warmborder grid place-items-center text-espresso hover:bg-sandstone"
                              aria-label={`Buka link ${item.channel}`}
                            >
                              <ExternalLink className="size-4" aria-hidden="true" />
                            </a>
                            <button
                              type="button"
                              onClick={() => startEditPosting(item)}
                              aria-label={`Edit posting ${item.channel}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-warmborder grid place-items-center text-espresso hover:bg-sandstone"
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePosting(item.id)}
                              aria-label={`Hapus posting ${item.channel}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-rose-300 bg-rose-50 grid place-items-center text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'laporan' && (
        <div className="space-y-4">
          {reportLoading ? (
            <PageLoadingState message="Menyusun ringkasan laporan harian otomatis..." />
          ) : (
            <div className="space-y-4">
              {/* Kartu Identitas Laporan & Status Absen */}
              <section className="se-clay-card rounded-[24px] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-terracotta">{todayLabel}</p>
                    <h2 className="text-xl font-extrabold text-espresso mt-0.5">{userName}</h2>
                    <p className="text-sm text-warmmuted">{projectName}</p>
                  </div>
                  <div
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 self-start sm:self-center ${
                      reportData?.attendanceTime
                        ? 'border-lime-700/30 bg-lime-50 text-olive'
                        : 'border-amber-400 bg-amber-50 text-terracotta'
                    }`}
                  >
                    <Clock className="size-5 shrink-0" aria-hidden="true" />
                    <div className="text-left">
                      <p className="text-xs font-bold uppercase tracking-wide">Absen Masuk</p>
                      <p className="text-base font-extrabold tabular-nums">{attendanceJamText}</p>
                    </div>
                  </div>
                </div>

                {/* 4 Kartu Ringkasan Visual */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-2xl bg-sandstone/70 border border-warmborder p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-espresso">
                        <Users className="size-4 text-terracotta" aria-hidden="true" /> Lead Baru Hari Ini
                      </span>
                      <span className="text-2xl font-extrabold text-espresso tabular-nums">
                        {reportData?.leadsToday ?? 0}
                        <span className="text-sm font-semibold text-warmmuted"> / {reportData?.targetLeadsDaily ?? 8}</span>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-white overflow-hidden">
                      <div
                        className={`h-full rounded-full ${leadsPct >= 100 ? 'bg-olive' : 'bg-terracotta'}`}
                        style={{ width: `${Math.max(8, leadsPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-sandstone/70 border border-warmborder p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-espresso">
                        <Link2 className="size-4 text-terracotta" aria-hidden="true" /> KPI Posting Hari Ini
                      </span>
                      <span className="text-2xl font-extrabold text-espresso tabular-nums">
                        {postings.length}
                        <span className="text-sm font-semibold text-warmmuted"> / {postingTarget}</span>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-white overflow-hidden">
                      <div
                        className={`h-full rounded-full ${postingPct >= 100 ? 'bg-olive' : 'bg-terracotta'}`}
                        style={{ width: `${Math.max(8, postingPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="se-clay-tile rounded-2xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <CalendarClock className="size-5 text-rose-700 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-bold text-espresso">Jatuh Tempo Tersisa</span>
                    </div>
                    <span className="text-2xl font-extrabold text-espresso tabular-nums">
                      {reportData?.dueFollowupCount ?? 0}
                    </span>
                  </div>

                  <div className="se-clay-tile rounded-2xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Home className="size-5 text-olive shrink-0" aria-hidden="true" />
                      <span className="text-sm font-bold text-espresso">Booking Aktif</span>
                    </div>
                    <span className="text-2xl font-extrabold text-espresso tabular-nums">
                      {reportData?.bookingsCount ?? 0}
                    </span>
                  </div>
                </div>
              </section>

              {/* Rincian Link Posting dalam Laporan */}
              <section className="se-clay-card rounded-[24px] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-espresso">Bukti Posting Hari Ini ({postings.length})</h3>
                  <button
                    type="button"
                    onClick={() => setTab('kpi')}
                    className="min-h-[40px] px-3 rounded-lg text-sm font-bold text-terracotta hover:bg-sandstone"
                  >
                    Kelola Posting
                  </button>
                </div>
                {postings.length === 0 ? (
                  <p className="text-sm text-warmmuted">Belum ada link posting yang dicatat hari ini.</p>
                ) : (
                  <ul className="space-y-2">
                    {postings.map((p, idx) => (
                      <li key={p.id} className="rounded-xl bg-sandstone/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-xs font-extrabold text-terracotta uppercase">
                            #{idx + 1} · {p.channel}
                          </span>
                          <p className="text-sm font-semibold text-espresso truncate">{p.url}</p>
                        </div>
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[40px] min-w-[40px] rounded-lg border border-warmborder bg-white grid place-items-center text-espresso shrink-0"
                          aria-label={`Buka posting ${p.channel}`}
                        >
                          <ExternalLink className="size-4" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <SeDailyReportDetailPanel projectName={projectName} />

              {/* Aksi Utama: Salin Laporan WA + Preview Collapsible */}
              <section className="se-clay-card rounded-[24px] p-5 space-y-3">
                <button
                  type="button"
                  onClick={() => void handleCopyReport()}
                  className="w-full min-h-[54px] px-6 rounded-2xl bg-espresso text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95"
                >
                  {copied ? (
                    <>
                      <CheckCircle2 className="size-5" aria-hidden="true" />
                      <span>Laporan Disalin! Siap Kirim ke WhatsApp</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-5" aria-hidden="true" />
                      <span>Salin Laporan untuk WhatsApp</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  aria-expanded={showWaPreview}
                  onClick={() => setShowWaPreview((prev) => !prev)}
                  className="w-full min-h-[46px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold inline-flex items-center justify-between hover:bg-sandstone"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileText className="size-4 text-terracotta" aria-hidden="true" />
                    Lihat Format Teks WhatsApp
                  </span>
                  <ChevronDown className={`size-4 transition-transform ${showWaPreview ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>

                {showWaPreview && (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-espresso bg-sandstone rounded-xl p-4 border border-warmborder">
                    {autoReportText}
                  </pre>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
