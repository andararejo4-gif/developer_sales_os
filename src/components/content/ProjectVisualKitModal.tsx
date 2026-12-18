import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Loader2, Palette, Save, Trash2, Upload, X } from 'lucide-react';

const SCENE_ZONES: Array<{ id: string; label: string }> = [
  { id: 'FASAD_UTAMA', label: 'Fasad Utama (Wajib)' },
  { id: 'JALAN_CLUSTER', label: 'Jalan Cluster' },
  { id: 'INTERIOR_LIVING', label: 'Interior Ruang Tamu' },
  { id: 'INTERIOR_KITCHEN_BEDROOM', label: 'Interior Dapur / Kamar' },
  { id: 'TAMAN_COURTYARD', label: 'Taman / Courtyard' },
  { id: 'GERBANG_FASILITAS', label: 'Gerbang & Fasilitas' },
];

interface ReferenceAsset {
  id: string;
  sceneZone: string;
  fileName: string;
  publicUrl: string;
  extractedVisualDna: string;
  orientation: 'portrait' | 'landscape';
}

interface BrandKitForm {
  brandName: string;
  tagline: string;
  primaryHex: string;
  accentHex: string;
  whatsappNumber: string;
  whatsappName: string;
  instagramHandle: string;
  galleryAddress: string;
  priceSegment: 'PREMIUM' | 'MENENGAH' | 'SUBSIDI';
}

interface ProjectVisualKitModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName?: string;
  userEmail: string;
  userRole: string;
}

const EMPTY_FORM: BrandKitForm = {
  brandName: '',
  tagline: '',
  primaryHex: '#0B3B2E',
  accentHex: '#D4AF37',
  whatsappNumber: '',
  whatsappName: '',
  instagramHandle: '',
  galleryAddress: '',
  priceSegment: 'PREMIUM',
};

const readFileAsBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });

export const ProjectVisualKitModal: React.FC<ProjectVisualKitModalProps> = ({
  isOpen,
  onClose,
  projectId,
  projectName,
  userEmail,
  userRole,
}) => {
  const [tab, setTab] = useState<'brand' | 'refs'>('brand');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<BrandKitForm>(EMPTY_FORM);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');
  const [logoBase64, setLogoBase64] = useState('');
  const [logoFileName, setLogoFileName] = useState('');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [assets, setAssets] = useState<ReferenceAsset[]>([]);
  const [refZone, setRefZone] = useState('FASAD_UTAMA');
  const [refOrientation, setRefOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [refBase64, setRefBase64] = useState('');
  const [refFileName, setRefFileName] = useState('');
  const [dnaDrafts, setDnaDrafts] = useState<Record<string, string>>({});
  const refInputRef = useRef<HTMLInputElement | null>(null);

  const headers = { 'Content-Type': 'application/json', 'X-User-Email': userEmail, 'X-User-Role': userRole };
  const encodedProjectId = encodeURIComponent(projectId);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);
    setNotice(null);
    Promise.all([
      fetch(`/api/projects/${encodedProjectId}/brand-kit`, { headers }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/projects/${encodedProjectId}/reference-assets`, { headers }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([brandData, refData]) => {
        if (!active) return;
        if (brandData?.brandKit) {
          const bk = brandData.brandKit;
          setForm({
            brandName: bk.brandName || '',
            tagline: bk.tagline || '',
            primaryHex: bk.primaryHex || '#0B3B2E',
            accentHex: bk.accentHex || '#D4AF37',
            whatsappNumber: bk.whatsappNumber || '',
            whatsappName: bk.whatsappName || '',
            instagramHandle: bk.instagramHandle || '',
            galleryAddress: bk.galleryAddress || '',
            priceSegment: bk.priceSegment || 'PREMIUM',
          });
          setLogoPreviewUrl(bk.logoUrl ? `${bk.logoUrl}${bk.logoUrl.includes('?') ? '&' : '?'}t=${Date.now()}` : '');
        }
        if (Array.isArray(refData?.assets)) {
          setAssets(refData.assets);
          const drafts: Record<string, string> = {};
          for (const a of refData.assets as ReferenceAsset[]) drafts[a.id] = a.extractedVisualDna || '';
          setDnaDrafts(drafts);
        }
      })
      .catch(() => {
        if (active) setError('Gagal memuat data proyek.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, encodedProjectId, userEmail, userRole]);

  if (!isOpen) return null;

  const handleLogoPick = async (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran logo maksimal 5 MB.');
      return;
    }
    setError(null);
    try {
      const dataUrl = await readFileAsBase64(file);
      setLogoBase64(dataUrl);
      setLogoFileName(file.name);
      setLogoPreviewUrl(dataUrl);
    } catch {
      setError('Gagal membaca berkas logo.');
    }
  };

  const handleSaveBrand = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${encodedProjectId}/brand-kit`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          ...form,
          ...(logoBase64 ? { logoBase64, logoFilename: logoFileName || 'logo.png' } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Gagal menyimpan brand kit.');
        return;
      }
      setLogoBase64('');
      setLogoFileName('');
      if (data.brandKit?.logoUrl) {
        setLogoPreviewUrl(`${data.brandKit.logoUrl}${data.brandKit.logoUrl.includes('?') ? '&' : '?'}t=${Date.now()}`);
      }
      setNotice('Brand kit & logo proyek berhasil disimpan.');
    } catch {
      setError('Koneksi gagal saat menyimpan brand kit.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefPick = async (file: File | null) => {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError('Ukuran foto referensi maksimal 12 MB.');
      return;
    }
    setError(null);
    try {
      setRefBase64(await readFileAsBase64(file));
      setRefFileName(file.name);
    } catch {
      setError('Gagal membaca berkas referensi.');
    }
  };

  const handleUploadRef = async () => {
    if (!refBase64) {
      setError('Pilih foto referensi terlebih dahulu.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${encodedProjectId}/reference-assets`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sceneZone: refZone,
          orientation: refOrientation,
          fileName: refFileName || 'ref.jpg',
          contentBase64: refBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Gagal mengunggah foto referensi.');
        return;
      }
      const saved = data.asset as ReferenceAsset;
      setAssets((prev) => [saved, ...prev]);
      setDnaDrafts((prev) => ({ ...prev, [saved.id]: saved.extractedVisualDna || '' }));
      setRefBase64('');
      setRefFileName('');
      if (refInputRef.current) refInputRef.current.value = '';
      setNotice('Foto referensi terunggah & DNA visual diekstrak.');
    } catch {
      setError('Koneksi gagal saat mengunggah foto referensi.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDna = async (assetId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${encodedProjectId}/reference-assets/${encodeURIComponent(assetId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ extractedVisualDna: dnaDrafts[assetId] || '' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Gagal menyimpan DNA visual.');
        return;
      }
      setAssets((prev) => prev.map((a) => (a.id === assetId ? data.asset : a)));
      setNotice('DNA visual diperbarui.');
    } catch {
      setError('Koneksi gagal saat menyimpan DNA visual.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRef = async (assetId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${encodedProjectId}/reference-assets/${encodeURIComponent(assetId)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Gagal menghapus foto referensi.');
        return;
      }
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      setNotice('Foto referensi dihapus.');
    } catch {
      setError('Koneksi gagal saat menghapus foto referensi.');
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, key: keyof BrandKitForm, placeholder = '', type = 'text') => (
    <label className="block">
      <span className="block text-[11px] font-bold text-warmmuted mb-1">{label}</span>
      <input
        type={type}
        value={String(form[key] || '')}
        onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
        placeholder={placeholder}
        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-warmborder bg-white text-sm text-espresso outline-none focus:border-terracotta"
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#FBF9F5] border border-warmborder shadow-2xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-sandstone/60 border-b border-warmborder flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-espresso truncate">Aset &amp; Brand Proyek</h3>
            <p className="text-xs text-warmmuted truncate">{projectName || projectId} · isolasi aset per proyek</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Aset & Brand Proyek"
            className="size-9 rounded-xl hover:bg-white text-warmmuted hover:text-espresso flex items-center justify-center cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 flex items-center gap-2 border-b border-warmborder bg-white">
          <button
            type="button"
            onClick={() => setTab('brand')}
            className={`px-3 py-2 rounded-t-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
              tab === 'brand' ? 'bg-terracotta text-white' : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <Palette className="size-3.5" />
            <span>Brand Kit &amp; Logo</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('refs')}
            className={`px-3 py-2 rounded-t-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
              tab === 'refs' ? 'bg-terracotta text-white' : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <ImageIcon className="size-3.5" />
            <span>Foto Referensi POV ({assets.length})</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-warmmuted py-8 justify-center">
              <Loader2 className="size-4 animate-spin" /> Memuat data proyek...
            </div>
          ) : (
            <>
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
              )}
              {notice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0" /> {notice}
                </div>
              )}

              {tab === 'brand' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-white border border-warmborder space-y-3">
                    <div className="text-xs font-extrabold text-espresso">Logo Khusus Proyek</div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="size-24 rounded-xl border border-warmborder bg-sandstone/40 flex items-center justify-center overflow-hidden">
                        {logoPreviewUrl ? (
                          <img src={logoPreviewUrl} alt="Logo proyek" className="max-h-full max-w-full object-contain" />
                        ) : (
                          <span className="text-[10px] text-warmmuted text-center px-2">Belum ada logo</span>
                        )}
                      </div>
                      <div className="space-y-2">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleLogoPick(e.target.files?.[0] || null)}
                          className="block text-xs text-warmmuted file:mr-2 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-espresso file:text-white file:text-xs file:font-bold file:cursor-pointer"
                        />
                        <p className="text-[11px] text-warmmuted">
                          PNG transparan disarankan, maks 5 MB. Logo ini ditempel otomatis di zona aman poster (AI tidak menggambar logo).
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {field('Nama Brand', 'brandName', 'Contoh: Graha Harmoni')}
                    {field('Tagline', 'tagline', 'Contoh: Hunian Nyaman Keluarga')}
                    {field('Warna Primer (Hex)', 'primaryHex', '#0B3B2E')}
                    {field('Warna Aksen (Hex)', 'accentHex', '#D4AF37')}
                    {field('Nomor WhatsApp', 'whatsappNumber', '08xx-xxxx-xxxx')}
                    {field('Nama Kontak WA', 'whatsappName', 'Nama PIC')}
                    {field('Akun Instagram', 'instagramHandle', '@brandproyek')}
                    {field('Alamat Galeri / Lokasi', 'galleryAddress', 'Alamat pemasaran proyek')}
                    <label className="block">
                      <span className="block text-[11px] font-bold text-warmmuted mb-1">Segmen Harga</span>
                      <select
                        value={form.priceSegment}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, priceSegment: e.target.value as BrandKitForm['priceSegment'] }))
                        }
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-warmborder bg-white text-sm text-espresso outline-none focus:border-terracotta"
                      >
                        <option value="PREMIUM">PREMIUM</option>
                        <option value="MENENGAH">MENENGAH</option>
                        <option value="SUBSIDI">SUBSIDI</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveBrand()}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                      <span>Simpan Brand Kit &amp; Logo</span>
                    </button>
                  </div>
                </div>
              )}

              {tab === 'refs' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-white border border-warmborder space-y-3">
                    <div className="text-xs font-extrabold text-espresso">Unggah Foto Referensi (1 foto = 1 zona POV)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block">
                        <span className="block text-[11px] font-bold text-warmmuted mb-1">Zona POV</span>
                        <select
                          value={refZone}
                          onChange={(e) => setRefZone(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-warmborder bg-white text-sm text-espresso outline-none focus:border-terracotta"
                        >
                          {SCENE_ZONES.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-[11px] font-bold text-warmmuted mb-1">Orientasi</span>
                        <select
                          value={refOrientation}
                          onChange={(e) => setRefOrientation(e.target.value as 'portrait' | 'landscape')}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-warmborder bg-white text-sm text-espresso outline-none focus:border-terracotta"
                        >
                          <option value="portrait">Portrait (3:4)</option>
                          <option value="landscape">Landscape</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="block text-[11px] font-bold text-warmmuted mb-1">Berkas Foto</span>
                        <input
                          ref={refInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleRefPick(e.target.files?.[0] || null)}
                          className="block w-full text-xs text-warmmuted file:mr-2 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-espresso file:text-white file:text-xs file:font-bold file:cursor-pointer"
                        />
                      </label>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] text-warmmuted">
                        AI Vision mengekstrak DNA arsitektur otomatis saat unggah (maks 12 MB). Foto ini jadi referensi render untuk zona tersebut.
                      </p>
                      <button
                        type="button"
                        disabled={busy || !refBase64}
                        onClick={() => void handleUploadRef()}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                        <span>Unggah &amp; Ekstrak DNA</span>
                      </button>
                    </div>
                  </div>

                  {assets.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white border border-dashed border-warmborder text-center text-xs text-warmmuted">
                      Belum ada foto referensi untuk proyek ini.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {assets.map((asset) => (
                        <div key={asset.id} className="p-3 rounded-2xl bg-white border border-warmborder flex flex-col sm:flex-row gap-3">
                          <img
                            src={asset.publicUrl}
                            alt={`${asset.sceneZone} ${asset.fileName}`}
                            className="w-full sm:w-28 h-36 object-cover rounded-xl border border-warmborder bg-sandstone/40"
                          />
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-extrabold text-espresso truncate">
                                {SCENE_ZONES.find((z) => z.id === asset.sceneZone)?.label || asset.sceneZone}
                                <span className="ml-2 text-[10px] font-bold text-warmmuted uppercase">{asset.orientation}</span>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteRef(asset.id)}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="size-3.5" /> Hapus
                              </button>
                            </div>
                            <textarea
                              value={dnaDrafts[asset.id] ?? asset.extractedVisualDna}
                              onChange={(e) => setDnaDrafts((prev) => ({ ...prev, [asset.id]: e.target.value }))}
                              rows={3}
                              placeholder="DNA visual arsitektur (diekspor otomatis dari foto)..."
                              className="w-full p-2 rounded-xl border border-warmborder bg-[#FBF9F5] text-[11px] text-espresso outline-none focus:border-terracotta"
                            />
                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveDna(asset.id)}
                                className="min-h-[32px] px-3 py-1 rounded-lg bg-espresso text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                Simpan DNA
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
