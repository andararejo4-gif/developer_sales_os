import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  RefreshCw,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageEmptyState, PageErrorState, PageLoadingState } from '../ui/PageStateView';

interface SimpleDmSocialAnalyticsProps {
  projectId: string;
  projectName: string;
  onGoToBank: () => void;
}

export const SimpleDmSocialAnalyticsPage: React.FC<SimpleDmSocialAnalyticsProps> = ({
  projectId,
  projectName,
  onGoToBank,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const headers: Record<string, string> = session?.token ? { Authorization: `Bearer ${session.token}` } : {};
      const [accRes, taskRes] = await Promise.all([
        fetch('/api/se/social/accounts', { credentials: 'include', headers }),
        fetch(`/api/today-tasks?projectId=${encodeURIComponent(projectId)}`, { credentials: 'include', headers }),
      ]);
      const accJson = await accRes.json().catch(() => ({}));
      const taskJson = await taskRes.json().catch(() => ({}));
      setAccounts(Array.isArray(accJson.accounts) ? accJson.accounts : []);
      setTasks(Array.isArray(taskJson.tasks) ? taskJson.tasks : []);
    } catch {
      setError('Data analitik sosmed belum bisa dimuat. Coba muat ulang.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoadingState message="Memuat analitik sosial media..." />;
  if (error) return <PageErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5 pb-8">
      <header className="se-clay-card rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-terracotta">Digital Marketing</p>
          <h1 className="text-2xl font-extrabold text-espresso mt-0.5">Analitik Sosmed</h1>
          <p className="text-sm text-warmmuted mt-0.5">{projectName}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onGoToBank}
            className="min-h-[48px] px-4 rounded-xl se-clay-cta text-white text-sm font-extrabold inline-flex items-center gap-2"
          >
            <FolderOpen className="size-4" aria-hidden="true" />
            <span>Buka Bank Konten</span>
          </button>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Muat ulang analitik"
            className="min-h-[48px] min-w-[48px] rounded-xl border-2 border-warmborder bg-white text-espresso grid place-items-center hover:bg-sandstone"
          >
            <RefreshCw className="size-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <section aria-label="Ringkasan Metrik Sosmed" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {tasks.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-4">
            <PageEmptyState
              title="Belum ada data analitik sosmed"
              description="Data akan muncul otomatis setelah kampanye atau akun sosial media mencatat aktivitas."
            />
          </div>
        ) : (
          tasks.map((t) => (
            <div key={t.id} className="se-clay-card rounded-[24px] p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-terracotta">
                <TrendingUp className="size-4 shrink-0" aria-hidden="true" />
                <p className="text-sm font-extrabold">{t.title}</p>
              </div>
              <p className="text-3xl font-extrabold text-espresso tabular-nums">{t.count}</p>
              <p className="text-sm text-warmmuted">{t.hint}</p>
            </div>
          ))
        )}
      </section>

      <section className="se-clay-card rounded-[24px] p-5 space-y-3">
        <h2 className="text-base font-extrabold text-espresso">Akun Sosmed Terhubung ({accounts.length})</h2>
        {accounts.length === 0 ? (
          <p className="text-base text-warmmuted">
            Belum ada akun sosial media terhubung untuk tenant ini. Unggah aset konten di Bank Konten agar siap dipublikasikan tim.
          </p>
        ) : (
          <ul className="divide-y divide-warmborder">
            {accounts.map((acc: any, idx: number) => (
              <li key={acc.id || idx} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-espresso">{acc.account_name || acc.platform || 'Akun Sosmed'}</p>
                  <p className="text-sm text-warmmuted">{acc.platform || '-'}</p>
                </div>
                <span className="px-3 py-1 rounded-lg bg-lime-100 text-olive text-xs font-extrabold">Terhubung</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

// ============================================================================
// BANK KONTEN MULTI-FILE UPLOAD DENGAN INDIKATOR PROGRES
// ============================================================================
interface BankFileRecord {
  id: string;
  category: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  public_url: string;
  uploaded_by_name: string;
  created_at: string;
}

interface UploadQueueItem {
  id: string;
  file: File;
  progress: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  errorMsg?: string;
}

const CATEGORIES = ['Brosur & Katalog', 'Foto Unit', 'Video Reels / TikTok', 'Poster Promo', 'Umum'];

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const SimpleDmContentBankPage: React.FC<{ projectId: string; projectName: string }> = ({
  projectId,
  projectName,
}) => {
  const [files, setFiles] = useState<BankFileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [editingFile, setEditingFile] = useState<BankFileRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editCat, setEditCat] = useState(CATEGORIES[0]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch(`/api/content-bank?projectId=${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat Bank Konten.');
      setFiles(Array.isArray(json.files) ? json.files : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const uploadSingleItem = async (item: UploadQueueItem) => {
    setQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 20, errorMsg: undefined } : q))
    );
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.min(60, Math.round((ev.loaded / ev.total) * 50) + 10);
            setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q)));
          }
        };
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
        reader.readAsDataURL(item.file);
      });

      setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, progress: 75 } : q)));

      const session = loadAuthSession();
      const res = await fetch('/api/content-bank/upload', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId,
          category,
          fileName: item.file.name,
          mimeType: item.file.type || 'application/octet-stream',
          dataBase64,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Unggah gagal.');

      setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, status: 'done', progress: 100 } : q)));
      if (json.file) {
        setFiles((prev) => [json.file, ...prev]);
      }
    } catch (err) {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'error', progress: 0, errorMsg: err instanceof Error ? err.message : 'Gagal unggah' }
            : q
        )
      );
    }
  };

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    const newItems: UploadQueueItem[] = selected.map((file, idx) => ({
      id: `${Date.now()}_${idx}`,
      file,
      progress: 0,
      status: 'queued',
    }));
    setQueue((prev) => [...newItems, ...prev]);
    e.target.value = '';
    for (const item of newItems) {
      await uploadSingleItem(item);
    }
  };

  const handleDeleteFile = async (id: string) => {
    const session = loadAuthSession();
    const res = await fetch(`/api/content-bank?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
    });
    if (res.ok) {
      setFiles((prev) => prev.filter((f) => f.id !== id));
    }
  };

  const handleSaveEditFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFile || !editName.trim()) return;
    const session = loadAuthSession();
    const res = await fetch('/api/content-bank', {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
      },
      body: JSON.stringify({ id: editingFile.id, fileName: editName.trim(), category: editCat }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.file) {
      setFiles((prev) => prev.map((f) => (f.id === editingFile.id ? { ...f, ...json.file } : f)));
      setEditingFile(null);
    }
  };

  const doneCount = queue.filter((q) => q.status === 'done').length;
  const totalQueue = queue.length;
  const overallPct = totalQueue > 0 ? Math.round((doneCount / totalQueue) * 100) : 0;

  return (
    <div className="space-y-5 pb-8">
      <header className="se-clay-card rounded-[24px] p-5 space-y-4">
        <div>
          <p className="text-sm font-bold text-terracotta">Digital Marketing</p>
          <h1 className="text-2xl font-extrabold text-espresso mt-0.5">Bank Konten ({files.length})</h1>
          <p className="text-sm text-warmmuted mt-0.5">{projectName} · Pilih banyak file sekaligus untuk diunggah</p>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-bold text-espresso">Kategori Berkas</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] px-3.5 rounded-xl border-2 text-sm font-bold ${
                  category === cat
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,video/*,application/pdf"
          onChange={(e) => void handleSelectFiles(e)}
          className="sr-only"
          id="dm-bank-multi-upload"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full min-h-[110px] rounded-2xl border-2 border-dashed border-terracotta bg-amber-50/50 text-terracotta flex flex-col items-center justify-center gap-2 p-4 hover:bg-amber-50"
        >
          <Upload className="size-8" aria-hidden="true" />
          <span className="text-lg font-extrabold">Pilih Banyak File Sekaligus</span>
          <span className="text-sm text-warmmuted">Foto, Video, atau PDF Brosur (maksimal 20 MB per berkas)</span>
        </button>
      </header>

      {/* Indikator Progres Multi-File Upload */}
      {queue.length > 0 && (
        <section aria-label="Progres Unggah Berkas" className="se-clay-card rounded-[24px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-espresso">
              Progres Unggah: {doneCount} dari {totalQueue} berkas selesai ({overallPct}%)
            </h2>
            {doneCount === totalQueue && (
              <button
                type="button"
                onClick={() => setQueue([])}
                className="min-h-[40px] px-3 rounded-lg text-sm font-bold text-warmmuted hover:bg-sandstone"
              >
                Bersihkan
              </button>
            )}
          </div>
          <div className="h-3 rounded-full bg-sandstone overflow-hidden" role="progressbar" aria-valuenow={overallPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-olive transition-all" style={{ width: `${overallPct}%` }} />
          </div>
          <ul className="space-y-2.5 pt-1">
            {queue.map((item) => (
              <li key={item.id} className="rounded-xl border border-warmborder p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-espresso truncate">{item.file.name}</span>
                  <span className="text-xs font-extrabold shrink-0">
                    {item.status === 'done' ? (
                      <span className="text-olive inline-flex items-center gap-1">
                        <CheckCircle2 className="size-4" aria-hidden="true" /> Selesai
                      </span>
                    ) : item.status === 'error' ? (
                      <button
                        type="button"
                        onClick={() => void uploadSingleItem(item)}
                        className="text-rose-700 underline font-extrabold"
                      >
                        Gagal · Ulangi
                      </button>
                    ) : (
                      <span className="text-terracotta">{item.progress}%</span>
                    )}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                  <div
                    className={`h-full transition-all ${item.status === 'error' ? 'bg-rose-600' : 'bg-terracotta'}`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                {item.errorMsg && <p className="text-xs font-bold text-rose-700">{item.errorMsg}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && <PageErrorState message={error} onRetry={() => void loadFiles()} />}

      {loading && files.length === 0 ? (
        <PageLoadingState message="Memuat daftar berkas Bank Konten..." />
      ) : files.length === 0 ? (
        <PageEmptyState
          title="Bank Konten masih kosong"
          description="Pilih beberapa foto, video, atau PDF brosur sekaligus di atas untuk mulai mengisi Bank Konten."
          actionLabel="Pilih File Sekarang"
          onAction={() => inputRef.current?.click()}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {files.map((f) => {
            const isImage = String(f.mime_type || '').startsWith('image/');
            return (
              <article key={f.id} className="se-clay-card rounded-[24px] overflow-hidden flex flex-col">
                <div className="aspect-video bg-sandstone grid place-items-center overflow-hidden">
                  {isImage && f.public_url ? (
                    <img src={f.public_url} alt={f.file_name} className="size-full object-cover" />
                  ) : (
                    <div className="text-warmmuted flex flex-col items-center gap-1">
                      {isImage ? <ImageIcon className="size-8" aria-hidden="true" /> : <FileText className="size-8" aria-hidden="true" />}
                      <span className="text-xs font-bold">{f.category}</span>
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-lg bg-sandstone text-xs font-extrabold text-espresso">
                      {f.category}
                    </span>
                    <h3 className="text-base font-extrabold text-espresso mt-1.5 break-words">{f.file_name}</h3>
                    <p className="text-xs text-warmmuted mt-0.5">{formatBytes(f.file_size_bytes)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={f.public_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 min-h-[44px] px-3 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-sandstone"
                    >
                      <Download className="size-4" aria-hidden="true" />
                      <span>Unduh</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFile(f);
                        setEditName(f.file_name);
                        setEditCat(f.category || CATEGORIES[0]);
                      }}
                      aria-label={`Edit berkas ${f.file_name}`}
                      className="size-11 rounded-xl border-2 border-warmborder bg-white text-espresso grid place-items-center hover:bg-sandstone shrink-0"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFile(f.id)}
                      aria-label={`Hapus berkas ${f.file_name}`}
                      className="size-11 rounded-xl border-2 border-rose-300 bg-rose-50 text-rose-700 grid place-items-center hover:bg-rose-100 shrink-0"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editingFile && createPortal(
        <div className="forest-role-theme">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit berkas Bank Konten"
          className="fixed inset-0 z-50 bg-black/60 p-4 grid place-items-center"
          onClick={() => setEditingFile(null)}
        >
          <form
            onSubmit={handleSaveEditFile}
            className="w-full max-w-md se-clay-card rounded-[28px] max-h-[90dvh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-espresso">Edit Berkas</h3>
              <button
                type="button"
                onClick={() => setEditingFile(null)}
                aria-label="Tutup edit berkas"
                className="size-10 rounded-xl border-2 border-warmborder grid place-items-center text-espresso"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="edit-bank-name" className="block text-sm font-bold text-espresso mb-1">
                  Nama Berkas
                </label>
                <input
                  id="edit-bank-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                />
              </div>
              <div>
                <label htmlFor="edit-bank-cat" className="block text-sm font-bold text-espresso mb-1">
                  Kategori
                </label>
                <select
                  id="edit-bank-cat"
                  value={editCat}
                  onChange={(e) => setEditCat(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditingFile(null)}
                className="min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] px-4 rounded-xl se-clay-cta text-white text-sm font-extrabold"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
        </div>, document.body
      )}
    </div>
  );
};
