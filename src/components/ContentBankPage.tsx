import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  Upload,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Download,
  Eye,
  Edit3,
  Copy,
  Check,
  Image as ImageIcon,
  Film,
  FileText,
  File as FileIcon,
  HardDrive,
  AlertTriangle,
  CheckCircle2,
  X,
  Sparkles,
  ExternalLink,
  Plus,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import type { CompanyProject } from '../lib/projects/projects-data';

const CONTENT_CATEGORIES = [
  'Hasil Kalender Konten',
  'Fasad & Produk',
  'Brosur & Pricelist',
  'Video Reels',
  'Dokumentasi Lapangan',
  'Testimoni',
  'Lainnya',
] as const;

const FUNNEL_STAGES = ['TOFU', 'MOFU', 'BOFU'] as const;

interface DriveConnectionSummary {
  id: string;
  label: string;
  googleEmail: string;
  scopeMode: 'ALL_PROJECTS' | 'SELECTED_PROJECTS';
  projectIds: string[];
  rootFolderId: string;
  rootFolderName: string;
  status: 'ACTIVE' | 'RECONNECT_REQUIRED' | 'DISCONNECTED';
  lastHealthCheckAt: string | null;
  lastError: string;
  connectedByEmail: string;
}

interface ContentBankItem {
  id: string;
  projectId: string;
  connectionId: string;
  driveFileId: string;
  name: string;
  mimeType: string;
  fileSizeBytes: number;
  mediaType: 'IMAGE' | 'VIDEO' | 'PDF' | 'DOCUMENT' | 'OTHER';
  category: string;
  funnelStage: string;
  tags: string[];
  captionNotes: string;
  source: string;
  calendarSlotId: string;
  driveWebViewLink: string;
  thumbnailUrl: string;
  uploadedByEmail: string;
  uploadedByName: string;
  uploadedByRole: string;
  createdAt: string;
}

interface ContentBankPageProps {
  projectId: string;
  projectName: string;
  projects: CompanyProject[];
  userRole: string;
  userEmail: string;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

const AuthenticatedThumb: React.FC<{ item: ContentBankItem }> = ({ item }) => {
  const [blobUrl, setBlobUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (item.mediaType !== 'IMAGE' && !item.thumbnailUrl) return;
    let active = true;
    let createdUrl = '';
    fetch(`/api/content-bank/media/${encodeURIComponent(item.id)}/thumb`)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('thumb'))))
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item.id, item.mediaType, item.thumbnailUrl]);

  if (blobUrl && !failed) {
    return <img src={blobUrl} alt={item.name} className="h-full w-full object-cover" loading="lazy" />;
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-900/40 text-slate-400">
      {item.mediaType === 'VIDEO' ? (
        <Film className="h-8 w-8 text-amber-400" />
      ) : item.mediaType === 'PDF' ? (
        <FileText className="h-8 w-8 text-rose-400" />
      ) : item.mediaType === 'IMAGE' ? (
        <ImageIcon className="h-8 w-8 text-sky-400" />
      ) : (
        <FileIcon className="h-8 w-8 text-slate-400" />
      )}
      <span className="text-[10px] font-semibold uppercase tracking-wider">{item.mediaType}</span>
    </div>
  );
};

export const ContentBankPage: React.FC<ContentBankPageProps> = ({
  projectId,
  projectName,
  projects,
  userEmail,
}) => {
  const [config, setConfig] = useState<{
    configured: boolean;
    redirectUri: string;
    canManageDrive: boolean;
    canUpload: boolean;
    canDeleteAny: boolean;
  }>({
    configured: false,
    redirectUri: 'https://developerproperti.giivepro.com/api/content-bank/oauth/callback',
    canManageDrive: false,
    canUpload: true,
    canDeleteAny: false,
  });

  const [activeConnection, setActiveConnection] = useState<{
    id: string;
    label: string;
    googleEmail: string;
    scopeMode: string;
    status: string;
    lastError: string;
  } | null>(null);
  const [connections, setConnections] = useState<DriveConnectionSummary[]>([]);
  const [items, setItems] = useState<ContentBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [mediaFilter, setMediaFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [funnelFilter, setFunnelFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Upload modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadCategory, setUploadCategory] = useState<string>('Dokumentasi Lapangan');
  const [uploadFunnel, setUploadFunnel] = useState<string>('');
  const [uploadTags, setUploadTags] = useState<string>('');
  const [uploadCaption, setUploadCaption] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number; fileName: string }>({
    current: 0,
    total: 0,
    fileName: '',
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Drive Settings modal
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [newConnLabel, setNewConnLabel] = useState('Google Drive Marketing Utama');
  const [newConnScope, setNewConnScope] = useState<'ALL_PROJECTS' | 'SELECTED_PROJECTS'>('ALL_PROJECTS');
  const [newConnProjectIds, setNewConnProjectIds] = useState<string[]>([projectId]);
  const [editingConnId, setEditingConnId] = useState<string | null>(null);
  const [editConnScope, setEditConnScope] = useState<'ALL_PROJECTS' | 'SELECTED_PROJECTS'>('ALL_PROJECTS');
  const [editConnProjectIds, setEditConnProjectIds] = useState<string[]>([]);
  const [editConnLabel, setEditConnLabel] = useState('');
  const [busyConnAction, setBusyConnAction] = useState(false);

  // Preview & Edit Item modals
  const [previewItem, setPreviewItem] = useState<ContentBankItem | null>(null);
  const [editItem, setEditItem] = useState<ContentBankItem | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemCategory, setEditItemCategory] = useState('Lainnya');
  const [editItemFunnel, setEditItemFunnel] = useState('');
  const [editItemTags, setEditItemTags] = useState('');
  const [editItemCaption, setEditItemCaption] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, itemsRes, connRes] = await Promise.all([
        fetch('/api/content-bank/config'),
        fetch(`/api/content-bank/items?projectId=${encodeURIComponent(projectId)}`),
        fetch('/api/content-bank/connections'),
      ]);
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        setConfig({
          configured: Boolean(cfg.configured),
          redirectUri: String(cfg.redirectUri || ''),
          canManageDrive: Boolean(cfg.capabilities?.canManageDrive),
          canUpload: Boolean(cfg.capabilities?.canUpload),
          canDeleteAny: Boolean(cfg.capabilities?.canDeleteAny),
        });
      }
      if (itemsRes.ok) {
        const data = await itemsRes.json();
        setActiveConnection(data.activeConnection || null);
        setItems(Array.isArray(data.items) ? data.items : []);
      }
      if (connRes.ok) {
        const cdata = await connRes.json();
        setConnections(Array.isArray(cdata.connections) ? cdata.connections : []);
      }
    } catch {
      setBanner({ type: 'error', text: 'Gagal memuat Bank Konten. Periksa koneksi jaringan.' });
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Handle OAuth callback query params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('driveConnected') === '1') {
      setBanner({ type: 'success', text: 'Google Drive berhasil dihubungkan dan siap digunakan untuk Bank Konten.' });
      params.delete('driveConnected');
      params.delete('connId');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    } else if (params.get('driveError')) {
      setBanner({ type: 'error', text: `Koneksi Google Drive gagal: ${params.get('driveError')}` });
      params.delete('driveError');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (mediaFilter !== 'ALL' && item.mediaType !== mediaFilter) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (funnelFilter !== 'ALL' && item.funnelStage !== funnelFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.captionNotes} ${item.tags.join(' ')} ${item.uploadedByName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, mediaFilter, categoryFilter, funnelFilter, searchQuery]);

  const calendarItemsCount = useMemo(
    () => items.filter((i) => i.category === 'Hasil Kalender Konten' || i.source === 'CONTENT_CALENDAR').length,
    [items]
  );

  const handleStartOAuth = async (reconnectConnectionId?: string) => {
    setBusyConnAction(true);
    try {
      const resp = await fetch('/api/content-bank/oauth/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newConnLabel,
          scopeMode: newConnScope,
          projectIds: newConnScope === 'SELECTED_PROJECTS' ? newConnProjectIds : [],
          reconnectConnectionId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.authUrl) {
        setBanner({ type: 'error', text: data.error || 'Gagal memulai autentikasi Google Drive.' });
        return;
      }
      window.location.href = data.authUrl;
    } catch {
      setBanner({ type: 'error', text: 'Gagal menghubungi server untuk OAuth Google Drive.' });
    } finally {
      setBusyConnAction(false);
    }
  };

  const handleSaveConnectionScope = async (connId: string) => {
    setBusyConnAction(true);
    try {
      const resp = await fetch(`/api/content-bank/connections/${encodeURIComponent(connId)}/scope`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: editConnLabel,
          scopeMode: editConnScope,
          projectIds: editConnScope === 'SELECTED_PROJECTS' ? editConnProjectIds : [],
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setBanner({ type: 'error', text: data.error || 'Gagal memperbarui cakupan proyek.' });
        return;
      }
      setEditingConnId(null);
      setBanner({ type: 'success', text: 'Cakupan proyek Google Drive berhasil diperbarui.' });
      await loadAll();
    } finally {
      setBusyConnAction(false);
    }
  };

  const handleCheckHealth = async (connId: string) => {
    setBusyConnAction(true);
    try {
      const resp = await fetch(`/api/content-bank/connections/${encodeURIComponent(connId)}/health`, {
        method: 'POST',
      });
      const data = await resp.json();
      if (data.ok) {
        setBanner({ type: 'success', text: `Token sehat & aktif (${data.health?.email || 'Google Drive'}).` });
      } else {
        setBanner({ type: 'error', text: `Token bermasalah: ${data.health?.error || 'Perlu hubungkan ulang'}` });
      }
      await loadAll();
    } finally {
      setBusyConnAction(false);
    }
  };

  const handleDisconnect = async (connId: string) => {
    if (!window.confirm('Putus koneksi Google Drive ini? File di Google Drive Anda tetap aman dan tidak dihapus.')) {
      return;
    }
    setBusyConnAction(true);
    try {
      const resp = await fetch(`/api/content-bank/connections/${encodeURIComponent(connId)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        setBanner({ type: 'success', text: 'Koneksi Google Drive diputus.' });
        await loadAll();
      }
    } finally {
      setBusyConnAction(false);
    }
  };

  const handleSyncDrive = async () => {
    setSyncing(true);
    try {
      const resp = await fetch('/api/content-bank/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setBanner({ type: 'error', text: data.error || 'Gagal sinkronisasi Google Drive.' });
      } else {
        setBanner({
          type: 'success',
          text: `Sinkronisasi selesai (${data.syncedCount || 0} file terindeks, termasuk ${data.calendarFolderCount || 0} di Hasil Kalender Konten).`,
        });
        await loadAll();
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleUploadSubmit = async () => {
    if (uploadFiles.length === 0) return;
    setUploading(true);
    const parsedTags = uploadTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    let successCount = 0;
    try {
      for (let i = 0; i < uploadFiles.length; i += 1) {
        const file = uploadFiles[i];
        setUploadProgress({ current: i + 1, total: uploadFiles.length, fileName: file.name });

        // 1. Minta resumable upload URL dari backend
        const sessResp = await fetch('/api/content-bank/upload-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            category: uploadCategory,
          }),
        });
        const sessData = await sessResp.json();
        if (!sessResp.ok || !sessData.uploadUrl) {
          throw new Error(sessData.error || `Gagal memulai upload untuk ${file.name}`);
        }

        // 2. Upload langsung dari browser ke Google Drive (zero beban VPS)
        const putResp = await fetch(sessData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
        const uploadedMeta = await putResp.json().catch(() => ({}));
        if (!putResp.ok || !uploadedMeta.id) {
          throw new Error(`Upload ke Google Drive gagal untuk ${file.name} (HTTP ${putResp.status})`);
        }

        // 3. Konfirmasi & catat metadata ke PostgreSQL
        const confirmResp = await fetch('/api/content-bank/items/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            driveFileId: uploadedMeta.id,
            category: uploadCategory,
            funnelStage: uploadFunnel,
            tags: parsedTags,
            captionNotes: uploadCaption,
          }),
        });
        if (!confirmResp.ok) {
          throw new Error(`Gagal menyimpan metadata ${file.name}`);
        }
        successCount += 1;
      }

      setShowUploadModal(false);
      setUploadFiles([]);
      setUploadCaption('');
      setUploadTags('');
      setBanner({ type: 'success', text: `${successCount} file berhasil diunggah langsung ke Google Drive proyek.` });
      await loadAll();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah file.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveEditItem = async () => {
    if (!editItem) return;
    const resp = await fetch(`/api/content-bank/items/${encodeURIComponent(editItem.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editItemName,
        category: editItemCategory,
        funnelStage: editItemFunnel,
        captionNotes: editItemCaption,
        tags: editItemTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    });
    if (resp.ok) {
      setEditItem(null);
      setBanner({ type: 'success', text: 'Metadata & nama file berhasil diperbarui.' });
      await loadAll();
    } else {
      const d = await resp.json().catch(() => ({}));
      setBanner({ type: 'error', text: d.error || 'Gagal memperbarui item.' });
    }
  };

  const handleDeleteItem = async (item: ContentBankItem) => {
    if (!window.confirm(`Pindahkan "${item.name}" ke Sampah (Trash) Google Drive? File masih bisa dipulihkan dalam 30 hari dari Google Drive.`)) {
      return;
    }
    const resp = await fetch(`/api/content-bank/items/${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    });
    if (resp.ok) {
      setBanner({ type: 'success', text: `"${item.name}" dipindahkan ke Sampah Google Drive.` });
      await loadAll();
    } else {
      const d = await resp.json().catch(() => ({}));
      setBanner({ type: 'error', text: d.error || 'Gagal menghapus konten.' });
    }
  };

  const handleDownload = async (item: ContentBankItem) => {
    try {
      const resp = await fetch(`/api/content-bank/media/${encodeURIComponent(item.id)}/download`);
      if (!resp.ok) throw new Error('Download gagal');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      if (item.driveWebViewLink) {
        window.open(item.driveWebViewLink, '_blank', 'noreferrer');
      }
    }
  };

  const handleCopyCaption = (item: ContentBankItem) => {
    const text = item.captionNotes || `${item.name} — ${projectName}`;
    void navigator.clipboard?.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleProjectInList = (list: string[], pid: string) =>
    list.includes(pid) ? list.filter((x) => x !== pid) : [...list, pid];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200/80 bg-sandstone p-5 dark:border-slate-800 dark:bg-slate-900/70 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-amber-500" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Bank Konten</h1>
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              {projectName}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Penyimpanan media terpusat proyek berbasis Google Drive perusahaan — semua tim (termasuk SE) dapat mengunggah, melihat, dan mengunduh materi siap pakai.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeConnection?.status === 'ACTIVE' && (
            <>
              <button
                type="button"
                onClick={handleSyncDrive}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync Drive
              </button>
              {config.canUpload && (
                <button
                  type="button"
                  onClick={() => setShowUploadModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Media
                </button>
              )}
            </>
          )}
          {config.canManageDrive && (
            <button
              type="button"
              onClick={() => setShowDriveModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Settings className="h-3.5 w-3.5" />
              Pengaturan Google Drive
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Connection Status Bar */}
      {activeConnection ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex flex-wrap items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-emerald-500" />
            <span className="font-semibold text-slate-800 dark:text-slate-100">{activeConnection.label}</span>
            <span className="text-slate-500 dark:text-slate-400">({activeConnection.googleEmail})</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {activeConnection.scopeMode === 'ALL_PROJECTS' ? 'Semua Proyek' : 'Proyek Terpilih'}
            </span>
            {activeConnection.status === 'RECONNECT_REQUIRED' ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                <AlertTriangle className="h-3 w-3" />
                Perlu Hubungkan Ulang
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Token Aktif &amp; Terenkripsi
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>
              Folder khusus <strong>Hasil Kalender Konten</strong> siap ({calendarItemsCount} file)
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-amber-500/50 bg-amber-500/5 p-6 text-center">
          <HardDrive className="mx-auto h-9 w-9 text-amber-500" />
          <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
            Google Drive Belum Terhubung untuk {projectName}
          </h2>
          <p className="mx-auto mt-1 max-w-xl text-xs text-slate-600 dark:text-slate-400">
            Hubungkan akun Google Drive perusahaan sekali saja — Anda dapat memilih apakah penyimpanan ini berlaku untuk{' '}
            <strong>Semua Proyek</strong> atau hanya <strong>Proyek Tertentu</strong>. Setelah terhubung, seluruh tim termasuk SE dapat langsung mengunggah dan memakai media.
          </p>
          {config.canManageDrive ? (
            <button
              type="button"
              onClick={() => setShowDriveModal(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <Link2 className="h-4 w-4" />
              Hubungkan Google Drive Sekarang
            </button>
          ) : (
            <p className="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300">
              Hubungi Admin / Digital Marketing / IT perusahaan Anda untuk menghubungkan Google Drive proyek ini.
            </p>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama file, caption, tag, atau pengunggah..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={mediaFilter}
            onChange={(e) => setMediaFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="ALL">Semua Tipe</option>
            <option value="IMAGE">Foto / Poster</option>
            <option value="VIDEO">Video / Reels</option>
            <option value="PDF">Brosur PDF</option>
            <option value="DOCUMENT">Dokumen</option>
          </select>
          <select
            value={funnelFilter}
            onChange={(e) => setFunnelFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="ALL">Semua Funnel</option>
            {FUNNEL_STAGES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              categoryFilter === 'ALL'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Semua ({items.length})
          </button>
          {CONTENT_CATEGORIES.map((cat) => {
            const count = items.filter((i) => i.category === cat).length;
            const isCal = cat === 'Hasil Kalender Konten';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  categoryFilter === cat
                    ? 'bg-amber-500 text-slate-950'
                    : isCal
                      ? 'border border-amber-500/30 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {isCal && <Sparkles className="h-3 w-3" />}
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Media Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500">Memuat Bank Konten...</div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <FolderOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada media di kategori ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {categoryFilter === 'Hasil Kalender Konten'
              ? 'Folder khusus ini sudah siap — hasil generate Kalender Konten akan otomatis masuk ke sini saat modul Kalender Konten diaktifkan.'
              : 'Klik "Upload Media" untuk mengunggah foto, video, atau brosur langsung ke Google Drive proyek.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map((item) => {
            const canModify =
              config.canDeleteAny || item.uploadedByEmail.toLowerCase() === userEmail.toLowerCase();
            return (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-amber-500/50 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div
                  className="relative aspect-[4/3] cursor-pointer overflow-hidden bg-slate-100 dark:bg-slate-950"
                  onClick={() => setPreviewItem(item)}
                >
                  <AuthenticatedThumb item={item} />
                  <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                    <span className="rounded-md bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                      {item.category}
                    </span>
                    {item.funnelStage && (
                      <span className="rounded-md bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                        {item.funnelStage}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-white" title={item.name}>
                      {item.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{formatBytes(item.fileSizeBytes)}</span>
                      <span className="truncate max-w-[140px]" title={item.uploadedByEmail}>
                        {item.uploadedByName || item.uploadedByEmail}
                      </span>
                    </div>
                    {item.captionNotes && (
                      <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                        {item.captionNotes}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        title="Pratinjau"
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        title="Unduh"
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyCaption(item)}
                        title="Salin Caption WA"
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    {canModify && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditItem(item);
                            setEditItemName(item.name);
                            setEditItemCategory(item.category);
                            setEditItemFunnel(item.funnelStage);
                            setEditItemTags(item.tags.join(', '));
                            setEditItemCaption(item.captionNotes);
                          }}
                          title="Edit Metadata / Rename"
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          title="Pindahkan ke Sampah Google Drive"
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Upload Media ke Google Drive ({projectName})
              </h3>
              <button type="button" onClick={() => !uploading && setShowUploadModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 p-6 text-center transition hover:border-amber-500 dark:border-slate-700"
              >
                <Upload className="mx-auto h-7 w-7 text-amber-500" />
                <p className="mt-2 font-semibold text-slate-700 dark:text-slate-200">
                  Pilih foto, video, atau brosur PDF (bisa lebih dari 1 file)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Diunggah langsung ke Google Drive proyek via Resumable Upload.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => setUploadFiles(Array.from(e.target.files || []))}
                />
              </div>

              {uploadFiles.length > 0 && (
                <div className="max-h-28 overflow-y-auto rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  {uploadFiles.map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between py-1 text-[11px]">
                      <span className="truncate">{f.name}</span>
                      <span className="text-slate-500">{formatBytes(f.size)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Kategori</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {CONTENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Funnel (Opsional)</label>
                  <select
                    value={uploadFunnel}
                    onChange={(e) => setUploadFunnel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Tidak Ditentukan</option>
                    {FUNNEL_STAGES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Tag (pisahkan koma)</label>
                <input
                  type="text"
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="misal: tipe-60, promo-desember, fasad"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Caption / Catatan WA</label>
                <textarea
                  rows={3}
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Tulis caption atau konteks konten agar mudah disalin SE..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {uploading && (
                <div className="rounded-lg bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-200">
                  Mengunggah {uploadProgress.current}/{uploadProgress.total}: <strong>{uploadProgress.fileName}</strong>...
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowUploadModal(false)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 font-medium dark:border-slate-700"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={uploading || uploadFiles.length === 0}
                  onClick={handleUploadSubmit}
                  className="rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {uploading ? 'Mengunggah...' : `Upload ${uploadFiles.length || ''} File`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRIVE CONNECTION SETTINGS MODAL (MULTI-PROJECT FLEXIBLE SCOPE) */}
      {showDriveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Pengaturan Google Drive Bank Konten
                </h3>
                <p className="text-[11px] text-slate-500">
                  Atur koneksi Google Drive perusahaan: bisa berlaku untuk Semua Proyek atau Proyek Tertentu (misal Project A saja atau Project A + B).
                </p>
              </div>
              <button type="button" onClick={() => setShowDriveModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {!config.configured && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                <div className="font-bold">Kredensial OAuth Google Drive belum dipasang di server</div>
                <p className="mt-1">
                  Tambahkan <code className="font-mono">GOOGLE_DRIVE_CLIENT_ID</code>,{' '}
                  <code className="font-mono">GOOGLE_DRIVE_CLIENT_SECRET</code>, dan{' '}
                  <code className="font-mono">DRIVE_TOKEN_ENCRYPTION_KEY</code> di <code className="font-mono">.env</code> server, dengan Redirect URI:{' '}
                  <code className="font-mono">{config.redirectUri}</code>.
                </p>
              </div>
            )}

            {/* Existing Connections */}
            <div className="mt-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Koneksi Terdaftar ({connections.length})
              </div>
              {connections.length === 0 ? (
                <div className="rounded-xl border border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
                  Belum ada akun Google Drive yang dihubungkan.
                </div>
              ) : (
                connections.map((conn) => {
                  const isEditing = editingConnId === conn.id;
                  return (
                    <div
                      key={conn.id}
                      className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">{conn.label}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                conn.status === 'ACTIVE'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              {conn.status === 'ACTIVE' ? 'Aktif' : 'Perlu Hubungkan Ulang'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {conn.googleEmail} &middot;{' '}
                            {conn.scopeMode === 'ALL_PROJECTS'
                              ? 'Berlaku untuk Semua Proyek'
                              : `Proyek Terpilih (${conn.projectIds.length})`}
                          </div>
                          {conn.lastError && (
                            <div className="mt-1 text-[11px] text-rose-500">{conn.lastError}</div>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busyConnAction}
                            onClick={() => handleCheckHealth(conn.id)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700"
                          >
                            Cek Token
                          </button>
                          {conn.status === 'RECONNECT_REQUIRED' && (
                            <button
                              type="button"
                              disabled={busyConnAction}
                              onClick={() => handleStartOAuth(conn.id)}
                              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950"
                            >
                              Hubungkan Ulang
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingConnId(null);
                              } else {
                                setEditingConnId(conn.id);
                                setEditConnLabel(conn.label);
                                setEditConnScope(conn.scopeMode);
                                setEditConnProjectIds(conn.projectIds);
                              }
                            }}
                            className="rounded-lg border border-amber-500/40 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                          >
                            {isEditing ? 'Tutup' : 'Atur Proyek'}
                          </button>
                          <button
                            type="button"
                            disabled={busyConnAction}
                            onClick={() => handleDisconnect(conn.id)}
                            className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-500/10"
                          >
                            Putus
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-700">
                          <div>
                            <label className="mb-1 block font-medium">Nama Label Koneksi</label>
                            <input
                              type="text"
                              value={editConnLabel}
                              onChange={(e) => setEditConnLabel(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-600 dark:bg-slate-900"
                            />
                          </div>
                          <div className="flex gap-4">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                checked={editConnScope === 'ALL_PROJECTS'}
                                onChange={() => setEditConnScope('ALL_PROJECTS')}
                              />
                              <span>Semua Proyek</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                checked={editConnScope === 'SELECTED_PROJECTS'}
                                onChange={() => setEditConnScope('SELECTED_PROJECTS')}
                              />
                              <span>Proyek Tertentu</span>
                            </label>
                          </div>
                          {editConnScope === 'SELECTED_PROJECTS' && (
                            <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-2 dark:border-slate-700">
                              {projects.map((p) => (
                                <label key={p.id} className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editConnProjectIds.includes(p.id)}
                                    onChange={() => setEditConnProjectIds((prev) => toggleProjectInList(prev, p.id))}
                                  />
                                  <span className="truncate">{p.nama}</span>
                                </label>
                              ))}
                            </div>
                          )}
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={busyConnAction}
                              onClick={() => handleSaveConnectionScope(conn.id)}
                              className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950"
                            >
                              Simpan Cakupan
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Connect New Google Drive */}
            <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Plus className="h-4 w-4 text-amber-500" />
                Hubungkan Akun Google Drive Baru
              </div>
              <div>
                <label className="mb-1 block font-medium">Label Penyimpanan</label>
                <input
                  type="text"
                  value={newConnLabel}
                  onChange={(e) => setNewConnLabel(e.target.value)}
                  placeholder="Misal: GDrive Marketing Utama"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={newConnScope === 'ALL_PROJECTS'}
                    onChange={() => setNewConnScope('ALL_PROJECTS')}
                  />
                  <span>Berlaku untuk Semua Proyek</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={newConnScope === 'SELECTED_PROJECTS'}
                    onChange={() => setNewConnScope('SELECTED_PROJECTS')}
                  />
                  <span>Pilih Proyek Tertentu</span>
                </label>
              </div>
              {newConnScope === 'SELECTED_PROJECTS' && (
                <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
                  {projects.map((p) => (
                    <label key={p.id} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newConnProjectIds.includes(p.id)}
                        onChange={() => setNewConnProjectIds((prev) => toggleProjectInList(prev, p.id))}
                      />
                      <span className="truncate">{p.nama}</span>
                    </label>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-3 text-[11px]">
                  <a
                    href="/privacy-policy"
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-600 underline dark:text-amber-400"
                  >
                    Kebijakan Privasi
                  </a>
                  <span className="text-slate-400">&middot;</span>
                  <a
                    href="/terms-of-service"
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-600 underline dark:text-amber-400"
                  >
                    Syarat &amp; Ketentuan
                  </a>
                </div>
                <button
                  type="button"
                  disabled={busyConnAction || !config.configured}
                  onClick={() => handleStartOAuth()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Login &amp; Hubungkan Google Drive
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 text-white">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="truncate pr-4 text-sm font-semibold">{previewItem.name}</div>
              <div className="flex items-center gap-2">
                {previewItem.driveWebViewLink && (
                  <a
                    href={previewItem.driveWebViewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka di Drive
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh
                </button>
                <button type="button" onClick={() => setPreviewItem(null)} className="p-1 text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-black p-3">
              {previewItem.mediaType === 'VIDEO' || previewItem.mediaType === 'PDF' ? (
                <iframe
                  src={`https://drive.google.com/file/d/${encodeURIComponent(previewItem.driveFileId)}/preview`}
                  title={previewItem.name}
                  className="h-[65vh] w-full rounded-lg border-0"
                  allow="autoplay"
                />
              ) : (
                <div className="flex max-h-[65vh] items-center justify-center">
                  <AuthenticatedThumb item={previewItem} />
                </div>
              )}
            </div>
            {previewItem.captionNotes && (
              <div className="border-t border-slate-800 bg-slate-900 px-4 py-3 text-xs text-slate-300">
                <div className="mb-1 font-semibold text-amber-400">Caption / Catatan:</div>
                <p className="whitespace-pre-wrap">{previewItem.captionNotes}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT ITEM MODAL */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Edit Konten</h3>
              <button type="button" onClick={() => setEditItem(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block font-medium">Nama File (sinkron ke Google Drive)</label>
                <input
                  type="text"
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium">Kategori</label>
                  <select
                    value={editItemCategory}
                    onChange={(e) => setEditItemCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {CONTENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium">Funnel</label>
                  <select
                    value={editItemFunnel}
                    onChange={(e) => setEditItemFunnel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Tidak Ditentukan</option>
                    {FUNNEL_STAGES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium">Tag (pisahkan koma)</label>
                <input
                  type="text"
                  value={editItemTags}
                  onChange={(e) => setEditItemTags(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Caption / Catatan WA</label>
                <textarea
                  rows={3}
                  value={editItemCaption}
                  onChange={(e) => setEditItemCaption(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditItem(null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditItem}
                  className="rounded-lg bg-amber-500 px-4 py-1.5 font-semibold text-slate-950"
                >
                  Simpan Perubahan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
