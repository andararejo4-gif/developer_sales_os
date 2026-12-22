import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, Plus, X } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { loadSavedProjectId } from '../../lib/projects/projects-data';
import type { UnitProperty } from '../../data';
import { CustomDropdown } from '../ui/CustomDropdown';

interface SimpleLeadWizardModalProps {
  isOpen: boolean;
  projectName: string;
  units?: UnitProperty[];
  onClose: () => void;
  onCreated: () => void;
}

const LEAD_SOURCES = ['Instagram', 'TikTok', 'Facebook', 'WhatsApp', 'Referral', 'Kunjungan Lokasi'];
const PAYMENT_SCHEMES = ['KPR', 'Cash Keras', 'Cicilan 12 Bulan', 'Cicilan 24 Bulan', 'Belum Menentukan'];

function resolveUnitPrice(unit: UnitProperty | undefined, scheme: string): number {
  if (!unit) return 0;
  const s = scheme.toLowerCase();
  if (s.includes('24')) return unit.hargaCash24 || unit.hargaCash12 || unit.hargaCashKeras || 0;
  if (s.includes('12') || s.includes('cicilan')) return unit.hargaCash12 || unit.hargaCashKeras || 0;
  if (s.includes('6')) return unit.hargaCash6 || unit.hargaCashKeras || 0;
  return unit.hargaCashKeras || 0;
}

function formatRupiahShort(val: number): string {
  if (!val || val <= 0) return 'Harga belum diatur';
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const SimpleLeadWizardModal: React.FC<SimpleLeadWizardModalProps> = ({
  isOpen,
  projectName,
  units = [],
  onClose,
  onCreated,
}) => {
  const [step, setStep] = useState<1 | 2 | 'done'>(1);
  const [fullName, setFullName] = useState('');
  const [phoneWa, setPhoneWa] = useState('');
  const [source, setSource] = useState(LEAD_SOURCES[0]);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [nextActionDate, setNextActionDate] = useState(() => addDaysIso(1));
  const [paymentScheme, setPaymentScheme] = useState(PAYMENT_SCHEMES[0]);
  const [salesNotes, setSalesNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedLeadName, setSavedLeadName] = useState('');

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId),
    [units, selectedUnitId]
  );
  const autoPrice = resolveUnitPrice(selectedUnit, paymentScheme);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setStep(1);
    setFullName('');
    setPhoneWa('');
    setSource(LEAD_SOURCES[0]);
    setSelectedUnitId('');
    setNextActionDate(addDaysIso(1));
    setPaymentScheme(PAYMENT_SCHEMES[0]);
    setSalesNotes('');
    setError(null);
  };

  const handleNextStep = () => {
    if (!fullName.trim()) {
      setError('Nama prospek wajib diisi.');
      return;
    }
    const cleanPhone = phoneWa.replace(/[^0-9+]/g, '');
    if (cleanPhone.length < 9) {
      setError('Nomor WhatsApp minimal 9 angka.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleSave = async () => {
    if (!fullName.trim() || phoneWa.replace(/[^0-9+]/g, '').length < 9) {
      setError('Lengkapi nama prospek dan nomor WhatsApp terlebih dahulu.');
      setStep(1);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch('/api/pipeline/leads', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId: loadSavedProjectId() || undefined,
          fullName: fullName.trim(),
          phoneWa: phoneWa.trim(),
          source,
          clusterInterest: selectedUnit ? selectedUnit.cluster : projectName,
          unitInterest: selectedUnit ? `${selectedUnit.cluster} ${selectedUnit.namaUnit}` : '',
          unitPriceIdr: autoPrice,
          paymentScheme,
          salesNotes: salesNotes.trim(),
          nextAction: `Follow-up jadwal ${nextActionDate}`,
          nextActionDate,
          stage: 'NEW',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal menyimpan lead baru.');
      }
      setSavedLeadName(fullName.trim());
      setStep('done');
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="simple-lead-wizard-title"
      className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl border-2 border-warmborder max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-terracotta">
              {step === 1 ? 'Langkah 1 dari 2 (Data Wajib)' : step === 2 ? 'Langkah 2 dari 2 (Opsional)' : 'Selesai'}
            </p>
            <h2 id="simple-lead-wizard-title" className="text-xl font-extrabold text-espresso mt-0.5">
              {step === 'done' ? 'Lead Berhasil Disimpan' : 'Input Lead Baru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form lead baru"
            className="size-12 rounded-xl border-2 border-warmborder grid place-items-center text-espresso hover:bg-sandstone shrink-0"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="wizard-lead-name" className="block text-base font-bold text-espresso">
                Nama Prospek (Wajib)
              </label>
              <input
                id="wizard-lead-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Ibu Siti Rahayu"
                className="w-full min-h-[50px] px-4 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="wizard-lead-phone" className="block text-base font-bold text-espresso">
                Nomor WhatsApp (Wajib)
              </label>
              <input
                id="wizard-lead-phone"
                type="tel"
                inputMode="tel"
                value={phoneWa}
                onChange={(e) => setPhoneWa(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full min-h-[50px] px-4 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-base font-bold text-espresso">Sumber Lead (Pilih Cepat)</span>
              <div className="grid grid-cols-2 gap-2.5">
                {LEAD_SOURCES.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSource(src)}
                    className={`min-h-[48px] px-3 rounded-xl border-2 text-sm font-bold text-center transition-colors ${
                      source === src
                        ? 'border-terracotta bg-amber-50 text-terracotta'
                        : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
                    }`}
                  >
                    {src}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleNextStep}
                className="flex-1 min-h-[54px] px-5 rounded-2xl bg-terracotta text-white text-base font-extrabold hover:opacity-95"
              >
                Lanjut (Opsional)
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="min-h-[54px] px-5 rounded-2xl border-2 border-espresso bg-white text-espresso text-base font-extrabold hover:bg-sandstone"
              >
                {saving ? 'Menyimpan...' : 'Langsung Simpan'}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-base font-bold text-espresso">
                Pilih Unit Diminati (Harga Otomatis)
              </label>
              <CustomDropdown
                ariaLabel="Pilih Unit Diminati"
                value={selectedUnitId}
                onChange={(val) => setSelectedUnitId(val)}
                triggerClassName="min-h-[50px] text-sm"
                options={[
                  { value: '', label: 'Belum memilih unit spesifik' },
                  ...units.map((u) => ({
                    value: u.id,
                    label: `${u.cluster} ${u.namaUnit} (${u.tipeUnit})`,
                    sublabel: `LT ${u.luasTanah}/LB ${u.luasBangunan} · ${formatRupiahShort(resolveUnitPrice(u, paymentScheme))} · ${u.status}`,
                  })),
                ]}
              />
              {selectedUnit && (
                <div className="rounded-xl bg-amber-50 border border-terracotta/40 px-4 py-3 text-sm space-y-0.5">
                  <p className="font-extrabold text-espresso">
                    {selectedUnit.cluster} {selectedUnit.namaUnit} ({selectedUnit.tipeUnit}, LT {selectedUnit.luasTanah} / LB {selectedUnit.luasBangunan})
                  </p>
                  <p className="font-extrabold text-terracotta tabular-nums">
                    Harga Otomatis ({paymentScheme}): {formatRupiahShort(autoPrice)}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <span className="block text-base font-bold text-espresso">Tanggal Rencana Tindak Lanjut</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Hari Ini', offset: 0 },
                  { label: 'Besok', offset: 1 },
                  { label: '3 Hari Lagi', offset: 3 },
                ].map((opt) => {
                  const val = addDaysIso(opt.offset);
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setNextActionDate(val)}
                      className={`min-h-[48px] px-2 rounded-xl border-2 text-sm font-bold ${
                        nextActionDate === val
                          ? 'border-terracotta bg-amber-50 text-terracotta'
                          : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <input
                aria-label="Pilih tanggal tindak lanjut"
                type="date"
                value={nextActionDate}
                onChange={(e) => setNextActionDate(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-base font-bold text-espresso">Rencana Cara Bayar</span>
              <div className="grid grid-cols-2 gap-2.5">
                {PAYMENT_SCHEMES.map((sch) => (
                  <button
                    key={sch}
                    type="button"
                    onClick={() => setPaymentScheme(sch)}
                    className={`min-h-[48px] px-3 rounded-xl border-2 text-sm font-bold ${
                      paymentScheme === sch
                        ? 'border-terracotta bg-amber-50 text-terracotta'
                        : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
                    }`}
                  >
                    {sch}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="wizard-lead-notes" className="block text-base font-bold text-espresso">
                Catatan Singkat (Opsional)
              </label>
              <textarea
                id="wizard-lead-notes"
                rows={2}
                value={salesNotes}
                onChange={(e) => setSalesNotes(e.target.value)}
                placeholder="Contoh: Minta jadwal survei hari Sabtu pagi"
                className="w-full p-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[54px] px-4 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-bold inline-flex items-center gap-1.5"
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="flex-1 min-h-[54px] px-5 rounded-2xl bg-terracotta text-white text-base font-extrabold hover:opacity-95 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Lead'}
              </button>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="text-center space-y-4 py-2">
            <div className="mx-auto size-16 rounded-2xl bg-lime-100 text-olive grid place-items-center">
              <CheckCircle2 className="size-9" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-extrabold text-espresso">{savedLeadName} sudah masuk Pipeline</p>
              <p className="text-base text-warmmuted">
                Langkah berikutnya: pantau status di Pipeline atau tambahkan prospek baru lagi.
              </p>
            </div>
            <div className="flex flex-col gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[54px] px-6 rounded-2xl bg-terracotta text-white text-base font-extrabold"
              >
                Lanjut ke Pipeline
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="w-full min-h-[50px] px-6 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-bold inline-flex items-center justify-center gap-2"
              >
                <Plus className="size-5" aria-hidden="true" />
                <span>Tambah Lead Lagi</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
