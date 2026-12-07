import React, { useEffect, useState } from 'react';
import { X, Printer, Save, Settings2, CheckCircle2, FileText, Eye } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import {
  buildDefaultSpkbSettings,
  buildSpkbPrintHtml,
  type SpkbCompanySettings,
  type SpkbDocumentPayload,
  type SpkbPaymentMethod,
} from '../../lib/spkb/spkb-types';
import { SpkbTemplateSettingsModal } from './SpkbTemplateSettingsModal';

export interface SpkbLeadInput {
  id: string;
  nama: string;
  noWa: string;
  unitMinat?: string;
  hargaUnit?: number;
  skemaBayar?: string;
  ownerSeName?: string;
}

interface SpkbDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: SpkbLeadInput | null;
  projectId: string;
  projectName: string;
  userRole?: string;
  userName?: string;
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

function inferPaymentMethod(raw?: string): SpkbPaymentMethod {
  const up = String(raw || '').toUpperCase();
  if (up.includes('KERAS')) return 'CASH_KERAS';
  if (up.includes('12')) return 'CASH_TEMPO_12';
  if (up.includes('24') || up.includes('TEMPO')) return 'CASH_TEMPO_24';
  return 'KPR';
}

export const SpkbDocumentModal: React.FC<SpkbDocumentModalProps> = ({
  isOpen,
  onClose,
  lead,
  projectId,
  projectName,
  userRole,
  userName,
}) => {
  const session = loadAuthSession();
  const canEditTemplate = ['ADMIN', 'DIREKSI', 'IT', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(
    String(userRole || session?.role || '')
  );

  const [tab, setTab] = useState<'form' | 'preview'>('form');
  const [showTemplateSettings, setShowTemplateSettings] = useState(false);
  const [settings, setSettings] = useState<SpkbCompanySettings>(() =>
    buildDefaultSpkbSettings(session?.tenantId || '', undefined, projectName)
  );
  const [doc, setDoc] = useState<SpkbDocumentPayload>({
    spkbNumber: '',
    signingDateLabel: new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    buyerName: '',
    buyerNik: '',
    buyerKtpAddress: '',
    buyerPhone: '',
    buyerJob: '',
    clusterName: '',
    houseType: '',
    blockUnit: '',
    landAreaM2: '',
    paymentMethod: 'KPR',
    priceIdr: 0,
    adendum: '',
    bookingFeeIdr: 5000000,
    bookingFeeWords: 'Lima Juta Rupiah',
    dpPercent: 30,
    dpAmountIdr: 0,
    remainingAmountIdr: 0,
    monthlyInstallmentIdr: 0,
    salesInHouseName: '',
    financeName: '',
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !lead) return;
    let active = true;
    setLoading(true);
    setError(null);
    setNotice(null);
    setTab('form');

    Promise.all([
      fetch('/api/spkb/settings', { credentials: 'include', headers: getAuthHeaders() }).then((r) => r.json()),
      fetch(`/api/spkb/documents?leadId=${encodeURIComponent(lead.id)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      }).then((r) => r.json()),
    ])
      .then(([setJson, docJson]) => {
        if (!active) return;
        const baseSettings = buildDefaultSpkbSettings(
          String(setJson?.tenantId || session?.tenantId || ''),
          setJson?.companyName || undefined,
          projectName
        );
        const mergedSettings: SpkbCompanySettings = {
          ...baseSettings,
          ...(setJson?.settings || {}),
        };
        if (!mergedSettings.escrowAccountNumber && setJson?.primaryBank?.account_number) {
          mergedSettings.escrowBankName = String(setJson.primaryBank.bank_name || '');
          mergedSettings.escrowAccountHolder = String(setJson.primaryBank.account_holder || '');
          mergedSettings.escrowAccountNumber = String(setJson.primaryBank.account_number || '');
        }
        setSettings(mergedSettings);

        const existingPayload = docJson?.document?.payload;
        if (existingPayload) {
          setDoc(existingPayload as SpkbDocumentPayload);
        } else {
          const now = new Date();
          const monthRom = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][
            now.getMonth()
          ];
          const suffix = String(lead.id || '').slice(-4).toUpperCase().padStart(4, '0');
          const prefix = mergedSettings.docPrefix || 'SPKB';
          const price = Number(lead.hargaUnit || 0);
          const booking = mergedSettings.defaultBookingFeeIdr || 5000000;
          const dpPct = inferPaymentMethod(lead.skemaBayar) === 'KPR' ? 30 : 40;
          const dpAmt = price > 0 ? Math.round((price * dpPct) / 100) : 0;
          const remAmt = price > 0 ? Math.max(0, price - dpAmt) : 0;
          setDoc({
            spkbNumber: `${prefix}-${suffix}/${monthRom}/${now.getFullYear()}/${now.getDate()}`,
            signingDateLabel: now.toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
            buyerName: lead.nama || '',
            buyerNik: '',
            buyerKtpAddress: '',
            buyerPhone: lead.noWa || '',
            buyerJob: '',
            clusterName: String(lead.unitMinat || '').split(' ')[0] || '',
            houseType: '',
            blockUnit: lead.unitMinat || '',
            landAreaM2: '',
            paymentMethod: inferPaymentMethod(lead.skemaBayar),
            priceIdr: price,
            adendum: '',
            bookingFeeIdr: booking,
            bookingFeeWords: booking === 5000000 ? 'Lima Juta Rupiah' : '',
            dpPercent: dpPct,
            dpAmountIdr: dpAmt,
            remainingAmountIdr: remAmt,
            monthlyInstallmentIdr: 0,
            salesInHouseName: lead.ownerSeName || userName || '',
            financeName: '',
          });
        }
      })
      .catch(() => {
        if (active) setError('Gagal memuat data SPKB.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, lead?.id, projectName]);

  if (!isOpen || !lead) return null;

  const handleSaveDoc = async (): Promise<boolean> => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/spkb/documents', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId: lead.id,
          projectId,
          spkbNumber: doc.spkbNumber,
          payload: doc,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menyimpan SPKB.');
        return false;
      }
      setNotice('SPKB tersimpan ke database & siap dicetak.');
      return true;
    } catch {
      setError('Gagal terhubung ke server.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePrintPdf = async () => {
    const ok = await handleSaveDoc();
    if (!ok) return;
    const html = buildSpkbPrintHtml(settings, doc);
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      setError('Popup diblokir browser. Izinkan popup untuk mencetak SPKB.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 350);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-espresso/70 backdrop-blur-xs">
        <div className="w-full max-w-4xl bg-white border border-warmborder rounded-3xl shadow-2xl overflow-hidden max-h-[93vh] flex flex-col">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-warmborder bg-sandstone/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-terracotta/10 text-terracotta flex items-center justify-center">
                <FileText className="size-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-espresso">
                  Surat Pemesanan Kavling &amp; Bangunan (SPKB)
                </h2>
                <p className="text-[11px] text-warmmuted">
                  Pemesan: <strong>{lead.nama}</strong> &middot; {projectName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canEditTemplate && (
                <button
                  type="button"
                  onClick={() => setShowTemplateSettings(true)}
                  className="h-8 px-3 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings2 className="size-3.5 text-terracotta" />
                  <span>Atur Kop &amp; Logo</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-warmmuted hover:text-espresso hover:bg-white cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Tab Bar */}
          <div className="px-5 pt-3 border-b border-warmborder flex items-center gap-2 bg-white text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('form')}
              className={`px-3 py-2 border-b-2 cursor-pointer flex items-center gap-1.5 ${
                tab === 'form'
                  ? 'border-terracotta text-terracotta'
                  : 'border-transparent text-warmmuted hover:text-espresso'
              }`}
            >
              <FileText className="size-3.5" /> 1. Lengkapi Data SPKB
            </button>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`px-3 py-2 border-b-2 cursor-pointer flex items-center gap-1.5 ${
                tab === 'preview'
                  ? 'border-terracotta text-terracotta'
                  : 'border-transparent text-warmmuted hover:text-espresso'
              }`}
            >
              <Eye className="size-3.5" /> 2. Pratinjau 3 Halaman
            </button>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto flex-1 text-xs space-y-4">
            {loading && <div className="text-warmmuted font-semibold">Memuat dokumen SPKB...</div>}
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {error}
              </div>
            )}
            {notice && (
              <div className="p-3 rounded-xl bg-olive/10 border border-olive/30 text-olive font-semibold flex items-center gap-2">
                <CheckCircle2 className="size-4" /> {notice}
              </div>
            )}

            {tab === 'form' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-sandstone/30 border border-warmborder">
                  <div>
                    <label className="font-bold text-espresso block mb-1">Nomor SPKB *</label>
                    <input
                      type="text"
                      value={doc.spkbNumber}
                      onChange={(e) => setDoc((d) => ({ ...d, spkbNumber: e.target.value }))}
                      className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-espresso block mb-1">Tanggal Tanda Tangan</label>
                    <input
                      type="text"
                      value={doc.signingDateLabel}
                      onChange={(e) => setDoc((d) => ({ ...d, signingDateLabel: e.target.value }))}
                      className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white"
                    />
                  </div>
                </div>

                {/* A. Data Identitas Pemesan */}
                <div className="p-4 rounded-2xl border border-warmborder space-y-3">
                  <h3 className="font-extrabold text-espresso uppercase tracking-wider">
                    A. Data Identitas Pemesan
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nama Lengkap *</label>
                      <input
                        type="text"
                        value={doc.buyerName}
                        onChange={(e) => setDoc((d) => ({ ...d, buyerName: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nomor KTP (NIK)</label>
                      <input
                        type="text"
                        value={doc.buyerNik}
                        onChange={(e) => setDoc((d) => ({ ...d, buyerNik: e.target.value }))}
                        placeholder="16 digit NIK"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-bold text-espresso block mb-1">Alamat KTP</label>
                      <input
                        type="text"
                        value={doc.buyerKtpAddress}
                        onChange={(e) => setDoc((d) => ({ ...d, buyerKtpAddress: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">No. Telepon / WA</label>
                      <input
                        type="text"
                        value={doc.buyerPhone}
                        onChange={(e) => setDoc((d) => ({ ...d, buyerPhone: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Pekerjaan / Instansi</label>
                      <input
                        type="text"
                        value={doc.buyerJob}
                        onChange={(e) => setDoc((d) => ({ ...d, buyerJob: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                  </div>
                </div>

                {/* B. Spesifikasi Kavling & Harga */}
                <div className="p-4 rounded-2xl border border-warmborder space-y-3">
                  <h3 className="font-extrabold text-espresso uppercase tracking-wider">
                    B. Spesifikasi Kavling, Bangunan &amp; Harga
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-bold text-espresso block mb-1">Pilihan Cluster</label>
                      <input
                        type="text"
                        value={doc.clusterName}
                        onChange={(e) => setDoc((d) => ({ ...d, clusterName: e.target.value }))}
                        placeholder="Nagoya / Osaka / Tokyo"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Tipe Rumah</label>
                      <input
                        type="text"
                        value={doc.houseType}
                        onChange={(e) => setDoc((d) => ({ ...d, houseType: e.target.value }))}
                        placeholder="Contoh: 75 / 95 / 110"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Blok / No. Kavling</label>
                      <input
                        type="text"
                        value={doc.blockUnit}
                        onChange={(e) => setDoc((d) => ({ ...d, blockUnit: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Luas Tanah (m²)</label>
                      <input
                        type="text"
                        value={doc.landAreaM2}
                        onChange={(e) => setDoc((d) => ({ ...d, landAreaM2: e.target.value }))}
                        placeholder="Contoh: 90"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Metode Pembayaran</label>
                      <select
                        value={doc.paymentMethod}
                        onChange={(e) =>
                          setDoc((d) => ({ ...d, paymentMethod: e.target.value as SpkbPaymentMethod }))
                        }
                        className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white font-semibold"
                      >
                        <option value="CASH_KERAS">Cash Keras</option>
                        <option value="CASH_TEMPO_12">Cash Tempo 12</option>
                        <option value="CASH_TEMPO_24">Cash Tempo 24</option>
                        <option value="KPR">KPR</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Harga Unit (Rp)</label>
                      <input
                        type="number"
                        value={doc.priceIdr || ''}
                        onChange={(e) => {
                          const p = Number(e.target.value || 0);
                          const dpAmt = Math.round((p * (doc.dpPercent || 0)) / 100);
                          setDoc((d) => ({
                            ...d,
                            priceIdr: p,
                            dpAmountIdr: dpAmt,
                            remainingAmountIdr: Math.max(0, p - dpAmt),
                          }));
                        }}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-bold text-espresso block mb-1">Adendum</label>
                      <input
                        type="text"
                        value={doc.adendum}
                        onChange={(e) => setDoc((d) => ({ ...d, adendum: e.target.value }))}
                        placeholder="Opsional (mis. bonus AC / catatan khusus)"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                  </div>
                </div>

                {/* C. Rincian Pembayaran & Penandatangan */}
                <div className="p-4 rounded-2xl border border-warmborder space-y-3">
                  <h3 className="font-extrabold text-espresso uppercase tracking-wider">
                    C. Rincian Pembayaran &amp; Penandatangan
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="font-bold text-espresso block mb-1">Booking Fee (Rp)</label>
                      <input
                        type="number"
                        value={doc.bookingFeeIdr || ''}
                        onChange={(e) => setDoc((d) => ({ ...d, bookingFeeIdr: Number(e.target.value || 0) }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Terbilang Booking Fee</label>
                      <input
                        type="text"
                        value={doc.bookingFeeWords}
                        onChange={(e) => setDoc((d) => ({ ...d, bookingFeeWords: e.target.value }))}
                        placeholder="Lima Juta Rupiah"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Down Payment (%)</label>
                      <input
                        type="number"
                        value={doc.dpPercent || ''}
                        onChange={(e) => {
                          const pct = Number(e.target.value || 0);
                          const dpAmt = Math.round(((doc.priceIdr || 0) * pct) / 100);
                          setDoc((d) => ({
                            ...d,
                            dpPercent: pct,
                            dpAmountIdr: dpAmt,
                            remainingAmountIdr: Math.max(0, (d.priceIdr || 0) - dpAmt),
                          }));
                        }}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nominal DP (Rp)</label>
                      <input
                        type="number"
                        value={doc.dpAmountIdr || ''}
                        onChange={(e) => setDoc((d) => ({ ...d, dpAmountIdr: Number(e.target.value || 0) }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Sisa Pelunasan (Rp)</label>
                      <input
                        type="number"
                        value={doc.remainingAmountIdr || ''}
                        onChange={(e) => setDoc((d) => ({ ...d, remainingAmountIdr: Number(e.target.value || 0) }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Angsuran / Bulan (Rp)</label>
                      <input
                        type="number"
                        value={doc.monthlyInstallmentIdr || ''}
                        onChange={(e) =>
                          setDoc((d) => ({ ...d, monthlyInstallmentIdr: Number(e.target.value || 0) }))
                        }
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nama Sales In-House</label>
                      <input
                        type="text"
                        value={doc.salesInHouseName}
                        onChange={(e) => setDoc((d) => ({ ...d, salesInHouseName: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nama Finance</label>
                      <input
                        type="text"
                        value={doc.financeName}
                        onChange={(e) => setDoc((d) => ({ ...d, financeName: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border border-warmborder rounded-2xl overflow-hidden bg-stone-100 h-[56vh]">
                <iframe
                  title="Pratinjau SPKB 3 Halaman"
                  srcDoc={buildSpkbPrintHtml(settings, doc)}
                  className="w-full h-full bg-white"
                />
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-warmborder bg-sandstone/40 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-warmmuted">
              Kop Surat: <strong>{settings.companyName}</strong>
              {settings.escrowAccountNumber ? ` · Escrow ${settings.escrowBankName} ${settings.escrowAccountNumber}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-xs font-bold text-espresso cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveDoc()}
                className="h-9 px-4 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="size-3.5" />
                <span>{saving ? 'Menyimpan...' : 'Simpan SPKB'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handlePrintPdf()}
                className="h-9 px-4 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Printer className="size-3.5" />
                <span>Cetak / Simpan PDF (3 Hal)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <SpkbTemplateSettingsModal
        isOpen={showTemplateSettings}
        onClose={() => setShowTemplateSettings(false)}
        projectName={projectName}
        onSaved={(updated) => {
          setSettings(updated);
          setNotice('Kop surat & logo SPKB diperbarui.');
        }}
      />
    </>
  );
};
