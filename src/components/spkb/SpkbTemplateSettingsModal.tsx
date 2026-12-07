import React, { useEffect, useState } from 'react';
import { X, Building2, Upload, Save, CheckCircle2, FileText } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import {
  buildDefaultSpkbSettings,
  type SpkbCompanySettings,
} from '../../lib/spkb/spkb-types';

interface SpkbTemplateSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName?: string;
  onSaved?: (settings: SpkbCompanySettings) => void;
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 1.5 * 1024 * 1024) {
      reject(new Error('Ukuran logo maksimal 1,5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export const SpkbTemplateSettingsModal: React.FC<SpkbTemplateSettingsModalProps> = ({
  isOpen,
  onClose,
  projectName,
  onSaved,
}) => {
  const session = loadAuthSession();
  const [form, setForm] = useState<SpkbCompanySettings>(() =>
    buildDefaultSpkbSettings(session?.tenantId || '', undefined, projectName)
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);
    setSavedNotice(false);
    fetch('/api/spkb/settings', {
      credentials: 'include',
      headers: getAuthHeaders(),
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        const base = buildDefaultSpkbSettings(
          String(json?.tenantId || session?.tenantId || ''),
          json?.companyName || undefined,
          projectName
        );
        const merged: SpkbCompanySettings = {
          ...base,
          ...(json?.settings || {}),
        };
        if (!merged.escrowAccountNumber && json?.primaryBank?.account_number) {
          merged.escrowBankName = String(json.primaryBank.bank_name || '');
          merged.escrowAccountHolder = String(json.primaryBank.account_holder || '');
          merged.escrowAccountNumber = String(json.primaryBank.account_number || '');
        }
        setForm(merged);
      })
      .catch(() => {
        if (active) setError('Gagal memuat pengaturan template SPKB.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, projectName]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/spkb/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ settings: form }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menyimpan pengaturan SPKB.');
        return;
      }
      setSavedNotice(true);
      if (onSaved) onSaved(form);
      setTimeout(() => onClose(), 700);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/70 backdrop-blur-xs">
      <div className="w-full max-w-3xl bg-white border border-warmborder rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="p-5 border-b border-warmborder bg-sandstone/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-terracotta/10 text-terracotta flex items-center justify-center">
              <FileText className="size-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-espresso">
                Pengaturan Kop Surat, Logo &amp; Template SPKB
              </h2>
              <p className="text-[11px] text-warmmuted">
                Berlaku otomatis untuk seluruh dokumen SPKB perusahaan Anda (multi-tenant).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-warmmuted hover:text-espresso hover:bg-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-5 text-xs">
          {loading && <div className="text-warmmuted font-semibold">Memuat pengaturan...</div>}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {error}
            </div>
          )}
          {savedNotice && (
            <div className="p-3 rounded-xl bg-olive/10 border border-olive/30 text-olive font-semibold flex items-center gap-2">
              <CheckCircle2 className="size-4" /> Kop surat &amp; logo SPKB berhasil disimpan.
            </div>
          )}

          {/* Kop Perusahaan */}
          <div className="p-4 rounded-2xl border border-warmborder bg-sandstone/20 space-y-3">
            <h3 className="font-extrabold text-espresso flex items-center gap-1.5 text-xs uppercase tracking-wider">
              <Building2 className="size-4 text-terracotta" /> 1. Kop Surat &amp; Logo Perusahaan (PT)
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              {form.companyLogoDataUrl ? (
                <img
                  src={form.companyLogoDataUrl}
                  alt="Logo PT"
                  className="h-14 w-auto object-contain rounded-lg border border-warmborder bg-white p-1"
                />
              ) : (
                <div className="h-14 w-20 rounded-lg border border-dashed border-warmborder bg-white flex items-center justify-center text-[10px] text-warmmuted">
                  Belum ada logo
                </div>
              )}
              <label className="px-3 py-2 rounded-xl bg-white border border-warmborder hover:bg-sandstone font-bold text-espresso cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="size-3.5 text-terracotta" />
                <span>Unggah Logo PT (PNG/JPG)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await readImageAsDataUrl(file);
                      setForm((prev) => ({ ...prev, companyLogoDataUrl: url }));
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Gagal membaca logo.');
                    }
                  }}
                />
              </label>
              {form.companyLogoDataUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, companyLogoDataUrl: '' }))}
                  className="text-rose-600 font-semibold hover:underline cursor-pointer"
                >
                  Hapus Logo
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-espresso block mb-1">Nama Perusahaan (PT) *</label>
                <input
                  type="text"
                  required
                  value={form.companyName}
                  onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Subjudul / Bidang Usaha</label>
                <input
                  type="text"
                  value={form.companyTagline}
                  onChange={(e) => setForm((p) => ({ ...p, companyTagline: e.target.value }))}
                  placeholder="Building Construction & Property"
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-espresso block mb-1">Alamat Kantor Pusat *</label>
                <input
                  type="text"
                  required
                  value={form.companyAddress}
                  onChange={(e) => setForm((p) => ({ ...p, companyAddress: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Telepon Kantor</label>
                <input
                  type="text"
                  value={form.companyPhone}
                  onChange={(e) => setForm((p) => ({ ...p, companyPhone: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Email Resmi</label>
                <input
                  type="email"
                  value={form.companyEmail}
                  onChange={(e) => setForm((p) => ({ ...p, companyEmail: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Website Perusahaan</label>
                <input
                  type="text"
                  value={form.companyWebsite}
                  onChange={(e) => setForm((p) => ({ ...p, companyWebsite: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Prefix Nomor SPKB</label>
                <input
                  type="text"
                  value={form.docPrefix}
                  onChange={(e) => setForm((p) => ({ ...p, docPrefix: e.target.value }))}
                  placeholder="SPKB/TPT"
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Kop Proyek (Halaman 2 & 3) */}
          <div className="p-4 rounded-2xl border border-warmborder bg-sandstone/20 space-y-3">
            <h3 className="font-extrabold text-espresso text-xs uppercase tracking-wider">
              2. Kop Marketing Galeri Proyek (Halaman 2 &amp; 3)
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              {form.projectLogoDataUrl ? (
                <img
                  src={form.projectLogoDataUrl}
                  alt="Logo Proyek"
                  className="h-12 w-auto object-contain rounded-lg border border-warmborder bg-white p-1"
                />
              ) : (
                <div className="h-12 w-20 rounded-lg border border-dashed border-warmborder bg-white flex items-center justify-center text-[10px] text-warmmuted">
                  Opsional
                </div>
              )}
              <label className="px-3 py-2 rounded-xl bg-white border border-warmborder hover:bg-sandstone font-bold text-espresso cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="size-3.5 text-terracotta" />
                <span>Unggah Logo Proyek</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await readImageAsDataUrl(file);
                      setForm((prev) => ({ ...prev, projectLogoDataUrl: url }));
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Gagal membaca logo.');
                    }
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-espresso block mb-1">Nama Proyek di Kop</label>
                <input
                  type="text"
                  value={form.projectHeaderName}
                  onChange={(e) => setForm((p) => ({ ...p, projectHeaderName: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Tagline Proyek</label>
                <input
                  type="text"
                  value={form.projectTagline}
                  onChange={(e) => setForm((p) => ({ ...p, projectTagline: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-espresso block mb-1">Alamat Marketing Galeri</label>
                <input
                  type="text"
                  value={form.galleryAddress}
                  onChange={(e) => setForm((p) => ({ ...p, galleryAddress: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Telp Marketing Galeri</label>
                <input
                  type="text"
                  value={form.galleryPhone}
                  onChange={(e) => setForm((p) => ({ ...p, galleryPhone: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Email Marketing Galeri</label>
                <input
                  type="text"
                  value={form.galleryEmail}
                  onChange={(e) => setForm((p) => ({ ...p, galleryEmail: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
            </div>
          </div>

          {/* Rekening Escrow & Notaris */}
          <div className="p-4 rounded-2xl border border-warmborder bg-sandstone/20 space-y-3">
            <h3 className="font-extrabold text-espresso text-xs uppercase tracking-wider">
              3. Rekening Escrow Resmi &amp; Ketentuan Notaris
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-espresso block mb-1">Bank Escrow</label>
                <input
                  type="text"
                  value={form.escrowBankName}
                  onChange={(e) => setForm((p) => ({ ...p, escrowBankName: e.target.value }))}
                  placeholder="BRI / Mandiri / BCA"
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Atas Nama Rekening</label>
                <input
                  type="text"
                  value={form.escrowAccountHolder}
                  onChange={(e) => setForm((p) => ({ ...p, escrowAccountHolder: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Nomor Rekening Escrow</label>
                <input
                  type="text"
                  value={form.escrowAccountNumber}
                  onChange={(e) => setForm((p) => ({ ...p, escrowAccountNumber: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold text-espresso block mb-1">Nama Notaris / PPAT (PPJB &amp; AJB)</label>
                <input
                  type="text"
                  value={form.notaryName}
                  onChange={(e) => setForm((p) => ({ ...p, notaryName: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-espresso block mb-1">Kota Tanda Tangan</label>
                <input
                  type="text"
                  value={form.signingCity}
                  onChange={(e) => setForm((p) => ({ ...p, signingCity: e.target.value }))}
                  placeholder="Sukoharjo"
                  className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-warmborder">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-sandstone hover:bg-warmborder font-bold text-espresso cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="size-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Kop & Logo SPKB'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
