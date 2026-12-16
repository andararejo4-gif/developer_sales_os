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
  Calendar,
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

const MANAGE_DRIVE_ROLES = new Set([
  'SUPERADMIN_IT',
  'SUPERADMIN',
  'DIREKSI',
  'ADMIN',
  'IT',
  'DIGITAL_MARKETING',
]);

const DELETE_ANY_ROLES = new Set([
  'SUPERADMIN_IT',
  'SUPERADMIN',
  'DIREKSI',
  'ADMIN',
  'IT',
  'DIGITAL_MARKETING',
  'SM',
  'SALES_MANAGER',
]);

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
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-sandstone text-warmmuted">
      {item.mediaType === 'VIDEO' ? (
        <Film className="h-8 w-8 text-terracotta" />
      ) : item.mediaType === 'PDF' ? (
        <FileText className="h-8 w-8 text-rose-600" />
      ) : item.mediaType === 'IMAGE' ? (
        <ImageIcon className="h-8 w-8 text-sky-600" />
      ) : (
        <FileIcon className="h-8 w-8 text-warmmuted" />
      )}
      <span className="text-[10px] font-bold uppercase tracking-wider">{item.mediaType}</span>
    </div>
  );
};

export const ContentBankPage: React.FC<ContentBankPageProps> = ({
  projectId,
  projectName,
  projects,
  userRole,
  userEmail,
}) => {
  const normalizedRole = String(userRole || '').toUpperCase();
  const [config, setConfig] = useState<{
    configured: boolean;
    redirectUri: string;
    canManageDrive: boolean;
    canUpload: boolean;
    canDeleteAny: boolean;
  }>(() => ({
    configured: false,
    redirectUri: 'https://developerproperti.giivepro.com/api/content-bank/oauth/callback',
    canManageDrive: MANAGE_DRIVE_ROLES.has(normalizedRole),
    canUpload: true,
    canDeleteAny: DELETE_ANY_ROLES.has(normalizedRole),
  }));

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
          canManageDrive: Boolean(cfg.capabilities?.canManageDrive) || MANAGE_DRIVE_ROLES.has(normalizedRole),
          canUpload: Boolean(cfg.capabilities?.canUpload),
          canDeleteAny: Boolean(cfg.capabilities?.canDeleteAny) || DELETE_ANY_ROLES.has(normalizedRole),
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
  }, [projectId, normalizedRole]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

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

        const putResp = await fetch(sessData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        });
        const uploadedMeta = await putResp.json().catch(() => ({}));
        if (!putResp.ok || !uploadedMeta.id) {
          throw new Error(`Upload ke Google Drive gagal untuk ${file.name} (HTTP ${putResp.status})`);
        }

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
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-20 sm:pb-8">
      {/* Header Bar — Semantic light/dark surface */}
      <header className="rounded-2xl border border-warmborder bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-terracotta">
                <FolderOpen className="h-5 w-5" />
              </div>
              <h1 className="text-lg font-extrabold tracking-tight text-espresso sm:text-xl">
                Bank Konten
              </h1>
              <span className="inline-flex items-center rounded-lg border border-warmborder bg-sandstone px-2.5 py-0.5 text-xs font-semibold text-espresso">
                {projectName}
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-warmmuted sm:text-sm">
              Penyimpanan media proyek terpusat di Google Drive perusahaan. Seluruh tim termasuk SE dapat mengunggah, melihat, dan mengunduh materi siap pakai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeConnection?.status === 'ACTIVE' && (
              <>
                <button
                  type="button"
                  onClick={handleSyncDrive}
                  disabled={syncing}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-warmborder bg-white px-3.5 text-xs font-semibold text-espresso transition hover:bg-sandstone disabled:opacity-50 sm:min-h-[38px] sm:flex-none"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>Sync Drive</span>
                </button>
                {config.canUpload && (
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(true)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-xs font-bold text-white transition hover:opacity-95 sm:min-h-[38px] sm:flex-none"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Upload Media</span>
                  </button>
                )}
              </>
            )}
            {config.canManageDrive && (
              <button
                type="button"
                onClick={() => setShowDriveModal(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-terracotta/40 bg-amber-50 px-3.5 text-xs font-bold text-terracotta transition hover:opacity-90 sm:min-h-[38px] sm:w-auto"
              >
                <Settings className="h-4 w-4" />
                <span>Pengaturan Google Drive</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Drive Connection Summary when connected */}
        {activeConnection && (
          <div className="mt-4 flex flex-col gap-2 border-t border-warmborder/70 pt-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <HardDrive className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="font-bold text-espresso">{activeConnection.label}</span>
              <span className="truncate text-warmmuted">({activeConnection.googleEmail})</span>
              <span className="rounded-md bg-sandstone px-2 py-0.5 text-[11px] font-semibold text-espresso">
                {activeConnection.scopeMode === 'ALL_PROJECTS' ? 'Semua Proyek' : 'Proyek Terpilih'}
              </span>
              {activeConnection.status === 'RECONNECT_REQUIRED' ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Perlu Hubungkan Ulang
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Token Aktif
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-warmmuted">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-terracotta" />
              <span>
                Folder <strong className="text-espresso">Hasil Kalender Konten</strong> siap ({calendarItemsCount} file)
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Tutup notifikasi"
            className="rounded-lg p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Unconnected State — Single clean focused card, no redundant empty toolbar below */}
      {!loading && !activeConnection ? (
        <section className="rounded-2xl border border-warmborder bg-white p-6 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-terracotta">
            <HardDrive className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-espresso sm:text-lg">
            Google Drive Belum Terhubung untuk {projectName}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-warmmuted sm:text-sm">
            Hubungkan akun Google Drive perusahaan sekali saja dan pilih apakah berlaku untuk{' '}
            <strong className="text-espresso">Semua Proyek</strong> atau{' '}
            <strong className="text-espresso">Proyek Tertentu</strong>. Setelah tersambung, seluruh tim termasuk SE dapat langsung mengunggah dan mengakses materi.
          </p>
          {config.canManageDrive ? (
            <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setShowDriveModal(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-5 text-xs font-bold text-white transition hover:opacity-95 sm:w-auto"
              >
                <Link2 className="h-4 w-4" />
                <span>Hubungkan Google Drive Sekarang</span>
              </button>
            </div>
          ) : (
            <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-xl border border-warmborder bg-sandstone px-4 py-2.5 text-xs font-semibold text-espresso">
              <AlertTriangle className="h-4 w-4 shrink-0 text-terracotta" />
              <span>Hubungi Admin, IT, atau Digital Marketing perusahaan untuk menghubungkan Google Drive proyek ini.</span>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Search & Filter Toolbar */}
          <section className="space-y-3 rounded-2xl border border-warmborder bg-white p-3.5 sm:p-4">
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
              <div className="relative md:col-span-6">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warmmuted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama file, caption, tag, atau pengunggah..."
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone py-2 pl-9 pr-3 text-xs text-espresso placeholder:text-warmmuted focus:border-terracotta focus:outline-none sm:min-h-[40px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 md:col-span-6">
                <select
                  aria-label="Filter tipe media"
                  value={mediaFilter}
                  onChange={(e) => setMediaFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-xs font-medium text-espresso focus:border-terracotta focus:outline-none sm:min-h-[40px]"
                >
                  <option value="ALL">Semua Tipe</option>
                  <option value="IMAGE">Foto / Poster</option>
                  <option value="VIDEO">Video / Reels</option>
                  <option value="PDF">Brosur PDF</option>
                  <option value="DOCUMENT">Dokumen</option>
                </select>
                <select
                  aria-label="Filter tahap funnel"
                  value={funnelFilter}
                  onChange={(e) => setFunnelFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-xs font-medium text-espresso focus:border-terracotta focus:outline-none sm:min-h-[40px]"
                >
                  <option value="ALL">Semua Funnel</option>
                  {FUNNEL_STAGES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Pills — Horizontal scroll on mobile so it never eats vertical space */}
            <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`min-h-[38px] shrink-0 rounded-xl px-3 text-xs font-semibold transition sm:min-h-[32px] ${
                  categoryFilter === 'ALL'
                    ? 'bg-terracotta text-white'
                    : 'border border-warmborder bg-sandstone text-espresso hover:opacity-85'
                }`}
              >
                Semua ({items.length})
              </button>
              {CONTENT_CATEGORIES.map((cat) => {
                const count = items.filter((i) => i.category === cat).length;
                const isCal = cat === 'Hasil Kalender Konten';
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition sm:min-h-[32px] ${
                      active
                        ? 'bg-terracotta text-white'
                        : isCal
                          ? 'border border-terracotta/40 bg-amber-50 text-terracotta hover:opacity-90'
                          : 'border border-warmborder bg-sandstone text-espresso hover:opacity-85'
                    }`}
                  >
                    {isCal && <Calendar className="h-3.5 w-3.5" />}
                    <span>
                      {cat} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Media Grid — 3-state responsive reflow (1 -> 2 -> 3 -> 4 cols) */}
          {loading ? (
            <div className="rounded-2xl border border-warmborder bg-white py-14 text-center text-xs font-medium text-warmmuted">
              Memuat Bank Konten...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-warmborder bg-white p-8 text-center sm:p-12">
              <FolderOpen className="mx-auto h-9 w-9 text-warmmuted" />
              <p className="mt-3 text-sm font-bold text-espresso">
                Belum ada media di kategori ini
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-warmmuted">
                {categoryFilter === 'Hasil Kalender Konten'
                  ? 'Folder khusus ini sudah siap — hasil generate Kalender Konten akan otomatis masuk ke sini saat modul Kalender Konten diaktifkan.'
                  : 'Klik "Upload Media" untuk mengunggah foto, video, atau brosur langsung ke Google Drive proyek.'}
              </p>
              {config.canUpload && activeConnection?.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => setShowUploadModal(true)}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-terracotta px-4 text-xs font-bold text-white transition hover:opacity-95"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload Media Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredItems.map((item) => {
                const canModify =
                  config.canDeleteAny || item.uploadedByEmail.toLowerCase() === userEmail.toLowerCase();
                return (
                  <article
                    key={item.id}
                    className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-warmborder bg-white transition hover:border-terracotta/60"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-sandstone text-left"
                    >
                      <AuthenticatedThumb item={item} />
                      <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                        <span className="rounded-md bg-espresso/85 px-2 py-0.5 text-[10px] font-bold text-white">
                          {item.category}
                        </span>
                        {item.funnelStage && (
                          <span className="rounded-md bg-terracotta px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {item.funnelStage}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div className="min-w-0">
                        <h3 className="truncate text-xs font-bold text-espresso" title={item.name}>
                          {item.name}
                        </h3>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-warmmuted">
                          <span className="shrink-0">{formatBytes(item.fileSizeBytes)}</span>
                          <span className="truncate" title={item.uploadedByEmail}>
                            {item.uploadedByName || item.uploadedByEmail}
                          </span>
                        </div>
                        {item.captionNotes && (
                          <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-warmmuted">
                            {item.captionNotes}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-1 border-t border-warmborder/70 pt-2.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            title="Pratinjau"
                            aria-label="Pratinjau"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-espresso hover:bg-sandstone"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(item)}
                            title="Unduh"
                            aria-label="Unduh"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-espresso hover:bg-sandstone"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyCaption(item)}
                            title="Salin Caption WA"
                            aria-label="Salin Caption WA"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-espresso hover:bg-sandstone"
                          >
                            {copiedId === item.id ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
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
                              aria-label="Edit"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-espresso hover:bg-sandstone"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              title="Pindahkan ke Sampah Google Drive"
                              aria-label="Hapus"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-warmborder bg-white p-5 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-warmborder pb-3">
              <h3 className="text-sm font-extrabold text-espresso">
                Upload Media ke Google Drive ({projectName})
              </h3>
              <button
                type="button"
                onClick={() => !uploading && setShowUploadModal(false)}
                aria-label="Tutup modal upload"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-warmmuted hover:bg-sandstone"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-warmborder bg-sandstone p-6 text-center transition hover:border-terracotta"
              >
                <Upload className="h-7 w-7 text-terracotta" />
                <span className="mt-2 font-bold text-espresso">
                  Pilih foto, video, atau brosur PDF (bisa lebih dari 1 file)
                </span>
                <span className="mt-1 text-[11px] text-warmmuted">
                  Diunggah langsung ke Google Drive proyek via Resumable Upload.
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => setUploadFiles(Array.from(e.target.files || []))}
              />

              {uploadFiles.length > 0 && (
                <div className="max-h-28 overflow-y-auto rounded-xl border border-warmborder bg-sandstone p-2.5">
                  {uploadFiles.map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 py-1 text-[11px] text-espresso">
                      <span className="truncate font-medium">{f.name}</span>
                      <span className="shrink-0 text-warmmuted">{formatBytes(f.size)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-espresso">Kategori</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso sm:min-h-[40px]"
                  >
                    {CONTENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-espresso">Funnel (Opsional)</label>
                  <select
                    value={uploadFunnel}
                    onChange={(e) => setUploadFunnel(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso sm:min-h-[40px]"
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
                <label className="mb-1 block font-semibold text-espresso">Tag (pisahkan koma)</label>
                <input
                  type="text"
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="misal: tipe-60, promo-desember, fasad"
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso placeholder:text-warmmuted sm:min-h-[40px]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-espresso">Caption / Catatan WA</label>
                <textarea
                  rows={3}
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Tulis caption atau konteks konten agar mudah disalin SE..."
                  className="w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso placeholder:text-warmmuted"
                />
              </div>

              {uploading && (
                <div className="rounded-xl border border-terracotta/30 bg-amber-50 p-3 text-terracotta">
                  Mengunggah {uploadProgress.current}/{uploadProgress.total}: <strong>{uploadProgress.fileName}</strong>...
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowUploadModal(false)}
                  className="min-h-[44px] rounded-xl border border-warmborder bg-white px-4 font-semibold text-espresso sm:min-h-[38px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={uploading || uploadFiles.length === 0}
                  onClick={handleUploadSubmit}
                  className="min-h-[44px] rounded-xl bg-terracotta px-5 font-bold text-white hover:opacity-95 disabled:opacity-50 sm:min-h-[38px]"
                >
                  {uploading ? 'Mengunggah...' : `Upload ${uploadFiles.length || ''} File`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRIVE CONNECTION SETTINGS MODAL */}
      {showDriveModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-warmborder bg-white p-5 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-warmborder pb-3">
              <div>
                <h3 className="text-base font-extrabold text-espresso">
                  Pengaturan Google Drive Bank Konten
                </h3>
                <p className="mt-0.5 text-xs text-warmmuted">
                  Atur akun Google Drive perusahaan: berlaku untuk Semua Proyek atau Proyek Tertentu (misal Project A saja atau Project A + B).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDriveModal(false)}
                aria-label="Tutup pengaturan"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-warmmuted hover:bg-sandstone"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!config.configured && (
              <div className="mt-4 rounded-xl border border-terracotta/40 bg-amber-50 p-3.5 text-xs text-terracotta">
                <div className="font-bold">Kredensial OAuth Google Drive belum terdeteksi di server</div>
                <p className="mt-1 leading-relaxed">
                  Pastikan <code>GOOGLE_DRIVE_CLIENT_ID</code>, <code>GOOGLE_DRIVE_CLIENT_SECRET</code>, dan{' '}
                  <code>DRIVE_TOKEN_ENCRYPTION_KEY</code> sudah terpasang di <code>.env</code> server lalu restart API.
                </p>
              </div>
            )}

            {/* Existing Connections */}
            <div className="mt-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                Koneksi Terdaftar ({connections.length})
              </div>
              {connections.length === 0 ? (
                <div className="rounded-xl border border-warmborder bg-sandstone p-4 text-center text-xs text-warmmuted">
                  Belum ada akun Google Drive yang dihubungkan.
                </div>
              ) : (
                connections.map((conn) => {
                  const isEditing = editingConnId === conn.id;
                  return (
                    <div
                      key={conn.id}
                      className="rounded-xl border border-warmborder bg-sandstone p-3.5 text-xs"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-espresso">{conn.label}</span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                conn.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {conn.status === 'ACTIVE' ? 'Aktif' : 'Perlu Hubungkan Ulang'}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-[11px] text-warmmuted">
                            {conn.googleEmail} &middot;{' '}
                            {conn.scopeMode === 'ALL_PROJECTS'
                              ? 'Berlaku untuk Semua Proyek'
                              : `Proyek Terpilih (${conn.projectIds.length})`}
                          </div>
                          {conn.lastError && (
                            <div className="mt-1 text-[11px] font-medium text-rose-600">{conn.lastError}</div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busyConnAction}
                            onClick={() => handleCheckHealth(conn.id)}
                            className="min-h-[36px] rounded-lg border border-warmborder bg-white px-2.5 text-[11px] font-semibold text-espresso hover:bg-sandstone"
                          >
                            Cek Token
                          </button>
                          {conn.status === 'RECONNECT_REQUIRED' && (
                            <button
                              type="button"
                              disabled={busyConnAction}
                              onClick={() => handleStartOAuth(conn.id)}
                              className="min-h-[36px] rounded-lg bg-terracotta px-2.5 text-[11px] font-bold text-white"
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
                            className="min-h-[36px] rounded-lg border border-terracotta/40 bg-amber-50 px-2.5 text-[11px] font-bold text-terracotta"
                          >
                            {isEditing ? 'Tutup' : 'Atur Proyek'}
                          </button>
                          <button
                            type="button"
                            disabled={busyConnAction}
                            onClick={() => handleDisconnect(conn.id)}
                            className="min-h-[36px] rounded-lg border border-rose-300 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700"
                          >
                            Putus
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 space-y-3 border-t border-warmborder pt-3">
                          <div>
                            <label className="mb-1 block font-semibold text-espresso">Nama Label Koneksi</label>
                            <input
                              type="text"
                              value={editConnLabel}
                              onChange={(e) => setEditConnLabel(e.target.value)}
                              className="min-h-[40px] w-full rounded-xl border border-warmborder bg-white px-3 py-1.5 text-espresso"
                            />
                          </div>
                          <div className="flex flex-wrap gap-4 text-espresso">
                            <label className="inline-flex cursor-pointer items-center gap-2">
                              <input
                                type="radio"
                                checked={editConnScope === 'ALL_PROJECTS'}
                                onChange={() => setEditConnScope('ALL_PROJECTS')}
                              />
                              <span className="font-medium">Semua Proyek</span>
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-2">
                              <input
                                type="radio"
                                checked={editConnScope === 'SELECTED_PROJECTS'}
                                onChange={() => setEditConnScope('SELECTED_PROJECTS')}
                              />
                              <span className="font-medium">Proyek Tertentu</span>
                            </label>
                          </div>
                          {editConnScope === 'SELECTED_PROJECTS' && (
                            <div className="grid grid-cols-1 gap-2 rounded-xl border border-warmborder bg-white p-3 sm:grid-cols-2">
                              {projects.map((p) => (
                                <label key={p.id} className="inline-flex cursor-pointer items-center gap-2 text-espresso">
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
                              className="min-h-[40px] rounded-xl bg-terracotta px-4 font-bold text-white"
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
            <div className="mt-5 space-y-3 rounded-xl border border-warmborder bg-sandstone p-4 text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-espresso">
                <Plus className="h-4 w-4 text-terracotta" />
                <span>Hubungkan Akun Google Drive Baru</span>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-espresso">Label Penyimpanan</label>
                <input
                  type="text"
                  value={newConnLabel}
                  onChange={(e) => setNewConnLabel(e.target.value)}
                  placeholder="Misal: GDrive Marketing Utama"
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-white px-3 py-2 text-espresso sm:min-h-[40px]"
                />
              </div>
              <div className="flex flex-wrap gap-4 text-espresso">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    checked={newConnScope === 'ALL_PROJECTS'}
                    onChange={() => setNewConnScope('ALL_PROJECTS')}
                  />
                  <span className="font-medium">Berlaku untuk Semua Proyek</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    checked={newConnScope === 'SELECTED_PROJECTS'}
                    onChange={() => setNewConnScope('SELECTED_PROJECTS')}
                  />
                  <span className="font-medium">Pilih Proyek Tertentu</span>
                </label>
              </div>
              {newConnScope === 'SELECTED_PROJECTS' && (
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-warmborder bg-white p-3 sm:grid-cols-2">
                  {projects.map((p) => (
                    <label key={p.id} className="inline-flex cursor-pointer items-center gap-2 text-espresso">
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
              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5 text-[11px]">
                  <a
                    href="/privacy-policy"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-terracotta underline"
                  >
                    Kebijakan Privasi
                  </a>
                  <span className="text-warmmuted">&middot;</span>
                  <a
                    href="/terms-of-service"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-terracotta underline"
                  >
                    Syarat &amp; Ketentuan
                  </a>
                </div>
                <button
                  type="button"
                  disabled={busyConnAction || !config.configured}
                  onClick={() => handleStartOAuth()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 font-bold text-white transition hover:opacity-95 disabled:opacity-50 sm:min-h-[40px] sm:w-auto"
                >
                  <Link2 className="h-4 w-4" />
                  <span>Login &amp; Hubungkan Google Drive</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4">
          <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-warmborder bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-warmborder px-4 py-3">
              <div className="truncate text-sm font-bold text-espresso">{previewItem.name}</div>
              <div className="flex shrink-0 items-center gap-1.5">
                {previewItem.driveWebViewLink && (
                  <a
                    href={previewItem.driveWebViewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-warmborder bg-sandstone px-2.5 text-xs font-semibold text-espresso"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Buka di Drive</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-terracotta px-3 text-xs font-bold text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Tutup pratinjau"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-warmmuted hover:bg-sandstone"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-black p-2 sm:p-3">
              {previewItem.mediaType === 'VIDEO' || previewItem.mediaType === 'PDF' ? (
                <iframe
                  src={`https://drive.google.com/file/d/${encodeURIComponent(previewItem.driveFileId)}/preview`}
                  title={previewItem.name}
                  className="h-[65dvh] w-full rounded-lg border-0"
                  allow="autoplay"
                />
              ) : (
                <div className="flex max-h-[65dvh] items-center justify-center">
                  <AuthenticatedThumb item={previewItem} />
                </div>
              )}
            </div>
            {previewItem.captionNotes && (
              <div className="border-t border-warmborder bg-sandstone px-4 py-3 text-xs text-espresso">
                <div className="mb-1 font-bold text-terracotta">Caption / Catatan:</div>
                <p className="whitespace-pre-wrap leading-relaxed">{previewItem.captionNotes}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT ITEM MODAL */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-warmborder bg-white p-5 text-xs sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-warmborder pb-3">
              <h3 className="text-sm font-extrabold text-espresso">Edit Konten</h3>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                aria-label="Tutup modal edit"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-warmmuted hover:bg-sandstone"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block font-semibold text-espresso">Nama File (sinkron ke Google Drive)</label>
                <input
                  type="text"
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso sm:min-h-[40px]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-espresso">Kategori</label>
                  <select
                    value={editItemCategory}
                    onChange={(e) => setEditItemCategory(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso sm:min-h-[40px]"
                  >
                    {CONTENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-espresso">Funnel</label>
                  <select
                    value={editItemFunnel}
                    onChange={(e) => setEditItemFunnel(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso sm:min-h-[40px]"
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
                <label className="mb-1 block font-semibold text-espresso">Tag (pisahkan koma)</label>
                <input
                  type="text"
                  value={editItemTags}
                  onChange={(e) => setEditItemTags(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso sm:min-h-[40px]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-espresso">Caption / Catatan WA</label>
                <textarea
                  rows={3}
                  value={editItemCaption}
                  onChange={(e) => setEditItemCaption(e.target.value)}
                  className="w-full rounded-xl border border-warmborder bg-sandstone px-3 py-2 text-espresso"
                />
              </div>
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditItem(null)}
                  className="min-h-[44px] rounded-xl border border-warmborder bg-white px-4 font-semibold text-espresso sm:min-h-[38px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditItem}
                  className="min-h-[44px] rounded-xl bg-terracotta px-4 font-bold text-white sm:min-h-[38px]"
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
