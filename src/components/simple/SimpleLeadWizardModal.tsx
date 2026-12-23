import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronLeft, Plus, X } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { loadSavedProjectId } from '../../lib/projects/projects-data';
import type { UnitProperty } from '../../data';
import { PLAYBOOK_BUYER_PERSONAS, type PersonaCode } from '../../lib/kb/playbook-v1-2-knowledge';

interface SimpleLeadWizardModalProps {
  isOpen: boolean;
  projectName: string;
  units?: UnitProperty[];
  onClose: () => void;
  onCreated: () => void;
}

const LEAD_SOURCES = ['WhatsApp Inbound (Baileys)', 'Iklan Meta CTWA (FB/IG)', 'Iklan TikTok / Reels', 'Google Search / GBP', 'Canvassing Zona A–E', 'OTT (CFD / Gelora Merdeka / Mal)', 'Referral Pembeli / Warga', 'Walk-in Marketing Gallery', 'Lainnya'];
const PAYMENT_SCHEMES = ['KPR', 'CASH_KERAS', 'CASH_TEMPO_12', 'CASH_TEMPO_24', 'Lainnya'];
const PERSONA_FIELDS = [
  ['profil', 'Profil'], ['kondisiSaatIni', 'Kondisi saat ini'], ['motivasi', 'Motivasi'],
  ['kekhawatiran', 'Kekhawatiran'], ['unitDanSkema', 'Unit dan skema'], ['kanal', 'Kanal masuk'],
  ['keunggulanPemicu', 'Keunggulan pemicu'], ['pendekatanClosing', 'Pendekatan closing'],
] as const;
const BANT_FIELDS = [
  { key: 'b', label: 'Budget', options: ['Belum tahu / < Rp500 jt', 'Rp500–649 jt / gaji < Rp15 jt', 'Sesuai unit, DP belum siap penuh', 'Dana/DP siap, gaji memenuhi KPR'] },
  { key: 'a', label: 'Authority', options: ['Tidak diketahui', 'Pencari info (anak/kerabat)', 'Pengambil keputusan, pasangan belum ikut', 'Suami-istri/orang tua terlibat penuh'] },
  { key: 'n', label: 'Need', options: ['Belum jelas', 'Baru lihat-lihat', 'Kebutuhan kamar/lokasi jelas', 'Spesifik dan cocok nomor unit tertentu'] },
  { key: 't', label: 'Timeline', options: ['Lebih dari 12 bulan / tidak tahu', '6–12 bulan', '1–6 bulan', '30 hari atau ada pemicu mendesak'] },
] as const;
type BantKey = typeof BANT_FIELDS[number]['key'];
function personaDefaults(code: PersonaCode): Record<string, string> {
  const persona = PLAYBOOK_BUYER_PERSONAS[code];
  return { customLabel: code === 'LAINNYA' ? '' : persona.archetype, ...Object.fromEntries(PERSONA_FIELDS.map(([key]) => [key, persona[key]])) };
}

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
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const SimpleLeadWizardModal: React.FC<SimpleLeadWizardModalProps> = ({
  isOpen,
  projectName,
  units = [],
  onClose,
  onCreated,
}) => {
  const [step, setStep] = useState<number | 'done'>(1);
  const [fullName, setFullName] = useState('');
  const [phoneWa, setPhoneWa] = useState('');
  const [domicile, setDomicile] = useState('');
  const [source, setSource] = useState('');
  const [sourceCustom, setSourceCustom] = useState('');
  const [contentCode, setContentCode] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [unitCustom, setUnitCustom] = useState('');
  const [unitPriceCustom, setUnitPriceCustom] = useState('');
  const [nextActionDate, setNextActionDate] = useState(() => addDaysIso(1));
  const [paymentScheme, setPaymentScheme] = useState(PAYMENT_SCHEMES[0]);
  const [paymentCustom, setPaymentCustom] = useState('');
  const [salesNotes, setSalesNotes] = useState('');
  const [bant, setBant] = useState<Record<BantKey, string>>({ b: '', a: '', n: '', t: '' });
  const [bantCustom, setBantCustom] = useState<Record<BantKey, string>>({ b: '', a: '', n: '', t: '' });
  const [bantCustomScore, setBantCustomScore] = useState<Record<BantKey, string>>({ b: '', a: '', n: '', t: '' });
  const [personaCode, setPersonaCode] = useState<PersonaCode | ''>('');
  const [personaProfile, setPersonaProfile] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedLeadName, setSavedLeadName] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<() => void>(() => {});
  closeRef.current = () => {
    if (saving) return;
    if (step !== 'done' && (fullName || phoneWa || domicile || salesNotes) && !window.confirm('Tutup formulir? Data yang belum disimpan akan tetap tersedia selama halaman ini terbuka.')) return;
    if (step === 'done') resetForm();
    onClose();
  };

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId),
    [units, selectedUnitId]
  );
  const autoPrice = selectedUnit ? resolveUnitPrice(selectedUnit, paymentScheme) : Number(unitPriceCustom);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const scrollContainer = document.getElementById('dashboard-scroll-container');
    const previousOverflow = scrollContainer?.style.overflow;
    if (scrollContainer) scrollContainer.style.overflow = 'hidden';
    const focusTarget = dialogRef.current?.querySelector<HTMLElement>('input, select, textarea, button');
    focusTarget?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const controls = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'));
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (scrollContainer) scrollContainer.style.overflow = previousOverflow || '';
      previousFocus?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [isOpen, step]);

  if (!isOpen) return null;

  const resetForm = () => {
    setStep(1);
    setFullName('');
    setPhoneWa('');
    setDomicile('');
    setSource('');
    setSourceCustom('');
    setContentCode('');
    setSelectedUnitId('');
    setUnitCustom('');
    setUnitPriceCustom('');
    setNextActionDate(addDaysIso(1));
    setPaymentScheme(PAYMENT_SCHEMES[0]);
    setPaymentCustom('');
    setSalesNotes('');
    setBant({ b: '', a: '', n: '', t: '' });
    setBantCustom({ b: '', a: '', n: '', t: '' });
    setBantCustomScore({ b: '', a: '', n: '', t: '' });
    setPersonaCode('');
    setPersonaProfile({});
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
    if (!domicile.trim()) {
      setError('Domisili wajib diisi.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleSave = async () => {
    if (saving) return;
    if (!fullName.trim() || phoneWa.replace(/[^0-9+]/g, '').length < 9 || !domicile.trim()) {
      setError('Lengkapi nama, nomor WhatsApp, dan domisili terlebih dahulu.');
      setStep(1);
      return;
    }
    if (!salesNotes.trim()) { setError('Catatan kebutuhan prospek wajib diisi.'); setStep(11); return; }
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
          domicile: domicile.trim(),
          source: source === 'Lainnya' ? sourceCustom.trim() : source,
          contentCode: contentCode.trim(),
          clusterInterest: selectedUnit ? selectedUnit.cluster : projectName,
          unitInterest: selectedUnit ? `${selectedUnit.cluster} ${selectedUnit.namaUnit}` : unitCustom.trim(),
          unitPriceIdr: autoPrice,
          paymentScheme: paymentScheme === 'Lainnya' ? paymentCustom.trim() : paymentScheme,
          personaCode,
          personaProfile,
          bantB: Number(bant.b === 'custom' ? bantCustomScore.b : bant.b),
          bantA: Number(bant.a === 'custom' ? bantCustomScore.a : bant.a),
          bantN: Number(bant.n === 'custom' ? bantCustomScore.n : bant.n),
          bantT: Number(bant.t === 'custom' ? bantCustomScore.t : bant.t),
          salesNotes: (() => {
            const customNotes = BANT_FIELDS.filter(({ key }) => bant[key] === 'custom').map(({ key, label }) => `${label}: ${bantCustom[key].trim()}`);
            return customNotes.length ? `${salesNotes.trim()}\n[Keterangan BANT Tambahan: ${customNotes.join(' | ')}]` : salesNotes.trim();
          })(),
          reanalyze: true,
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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="simple-lead-wizard-title"
      className="forest-role-theme fixed inset-0 z-[80] bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center"
      onClick={() => closeRef.current()}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg se-clay-card se-sheet-up rounded-[28px] max-h-[92dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-terracotta" aria-live="polite">
              {step === 'done' ? 'Selesai' : `Langkah ${step} dari 12`}
            </p>
            <h2 id="simple-lead-wizard-title" className="text-xl font-extrabold text-espresso mt-0.5">
              {step === 'done' ? 'Lead Berhasil Disimpan' : 'Input Lead Baru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => closeRef.current()}
            aria-label="Tutup form lead baru"
            className="size-12 rounded-xl border-2 border-warmborder grid place-items-center text-espresso hover:bg-sandstone shrink-0"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {step !== 'done' && (
          <div role="progressbar" aria-label="Progres input lead" aria-valuemin={1} aria-valuemax={12} aria-valuenow={step} className="h-1.5 overflow-hidden rounded-full bg-sandstone">
            <div className="h-full rounded-full bg-emerald-600 transition-[width]" style={{ width: `${(step / 12) * 100}%` }} />
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">
            {error}
          </div>
        )}

        {step !== 'done' && (
          <>
            <div key={step} className="simple-wizard-step space-y-4">
              {step === 1 && <>
                <h3 className="text-lg font-extrabold text-espresso">Informasi dasar</h3>
                <label className="block font-bold text-espresso">Nama prospek *<input aria-label="Nama prospek" value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>
                <label className="block font-bold text-espresso">Nomor WhatsApp *<input aria-label="Nomor WhatsApp" type="tel" value={phoneWa} onChange={(e) => setPhoneWa(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>
                <label className="block font-bold text-espresso">Domisili *<input aria-label="Domisili" value={domicile} onChange={(e) => setDomicile(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>
              </>}
              {step === 2 && <>
                <h3 className="text-lg font-extrabold text-espresso">Sumber dan minat</h3>
                <label className="block font-bold text-espresso">Sumber lead<select aria-label="Sumber lead" value={source} onChange={(e) => setSource(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso"><option value="">Pilih sumber</option>{LEAD_SOURCES.map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
                {source === 'Lainnya' && <label className="block font-bold text-espresso">Sumber lainnya *<input value={sourceCustom} onChange={(e) => setSourceCustom(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>}
                <label className="block font-bold text-espresso">Kode konten / iklan<input value={contentCode} onChange={(e) => setContentCode(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>
                </>}
              {step === 3 && <>
                <h3 className="text-lg font-extrabold text-espresso">Unit dan pembayaran</h3>
                <label className="block font-bold text-espresso">Unit dan cluster minat *<select aria-label="Unit dan cluster minat" value={selectedUnitId} onChange={(e) => setSelectedUnitId(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso"><option value="">Pilih unit</option>{units.map((u) => <option key={u.id} value={u.id}>{u.cluster} {u.namaUnit}</option>)}<option value="custom">Lainnya</option></select></label>
                {selectedUnitId === 'custom' && <label className="block font-bold text-espresso">Unit / cluster lainnya *<input value={unitCustom} onChange={(e) => setUnitCustom(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>}
                {selectedUnit && <p className="text-sm text-warmmuted">Harga berdasarkan unit dan skema: {formatRupiahShort(autoPrice)}</p>}
                {selectedUnitId === 'custom' && <label className="block font-bold text-espresso">Harga unit (Rp) *<input type="number" min="1" value={unitPriceCustom} onChange={(e) => setUnitPriceCustom(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>}
                <label className="block font-bold text-espresso">Skema pembayaran<select value={paymentScheme} onChange={(e) => setPaymentScheme(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso">{PAYMENT_SCHEMES.map((v) => <option key={v} value={v}>{v.replaceAll('_', ' ')}</option>)}</select></label>
                {paymentScheme === 'Lainnya' && <label className="block font-bold text-espresso">Skema lainnya *<input value={paymentCustom} onChange={(e) => setPaymentCustom(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>}
              </>}
              {step >= 4 && step <= 7 && <>
                <h3 className="text-lg font-extrabold text-espresso">Kualifikasi BANT</h3>
                <p className="text-sm text-warmmuted">Pilih skor sesuai informasi prospek.</p>
                {BANT_FIELDS.slice(step - 4, step - 3).map(({key, label, options}) => <div key={key} className="space-y-2"><label className="block font-bold text-espresso">{label} *<select aria-label={label} value={bant[key]} onChange={(e) => setBant((old) => ({...old, [key]: e.target.value}))} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso"><option value="">Pilih nilai</option>{options.map((v, i) => <option key={v} value={i}>{i}: {v}</option>)}<option value="custom">Lainnya</option></select></label>{bant[key] === 'custom' && <><input aria-label={`Keterangan ${label}`} placeholder="Jelaskan kondisi" value={bantCustom[key]} onChange={(e) => setBantCustom((old) => ({...old, [key]: e.target.value}))} className="w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso"/><select aria-label={`Skor ${label}`} value={bantCustomScore[key]} onChange={(e) => setBantCustomScore((old) => ({...old, [key]: e.target.value}))} className="w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso"><option value="">Pilih skor</option>{[0,1,2,3].map((n) => <option key={n} value={n}>{n}</option>)}</select></>}</div>)}
              </>}
              {step >= 8 && step <= 10 && <>
                <h3 className="text-lg font-extrabold text-espresso">Persona pembeli</h3>
                {step === 8 && <label className="block font-bold text-espresso">Template persona<select value={personaCode} onChange={(e) => { const code=e.target.value as PersonaCode | ''; setPersonaCode(code); setPersonaProfile(code ? personaDefaults(code) : {}); }} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso"><option value="">Pilih persona</option>{(Object.keys(PLAYBOOK_BUYER_PERSONAS) as PersonaCode[]).map((code) => <option key={code} value={code}>{code} · {PLAYBOOK_BUYER_PERSONAS[code].archetype}</option>)}</select></label>}
                {step === 8 && personaCode === 'LAINNYA' && <label className="block font-bold text-espresso">Nama persona *<input value={personaProfile.customLabel || ''} onChange={(e) => setPersonaProfile((old) => ({...old, customLabel:e.target.value}))} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>}
                {PERSONA_FIELDS.slice(step === 8 ? 0 : step === 9 ? 2 : 5, step === 8 ? 2 : step === 9 ? 5 : 8).map(([key,label]) => <label key={key} className="block font-bold text-espresso">{label}<textarea rows={2} value={personaProfile[key] || ''} onChange={(e) => setPersonaProfile((old) => ({...old,[key]:e.target.value}))} className="mt-1 w-full p-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>)}
              </>}
              {step === 11 && <>
                <h3 className="text-lg font-extrabold text-espresso">Catatan dan tindak lanjut</h3>
                <label className="block font-bold text-espresso">Catatan kebutuhan dan anggaran *<textarea rows={4} value={salesNotes} onChange={(e) => setSalesNotes(e.target.value)} className="mt-1 w-full p-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>
                <label className="block font-bold text-espresso">Tanggal rencana tindak lanjut<input type="date" value={nextActionDate} onChange={(e) => setNextActionDate(e.target.value)} className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-warmborder bg-white text-espresso" /></label>
              </>}
              {step === 12 && <>
                <h3 className="text-lg font-extrabold text-espresso">Periksa sebelum menyimpan</h3>
                <div className="rounded-2xl bg-sandstone/70 p-3 text-sm text-espresso space-y-1">
                  <p><strong>Prospek:</strong> {fullName} · {phoneWa} · {domicile}</p>
                  <p><strong>Sumber:</strong> {source === 'Lainnya' ? sourceCustom : source}{contentCode ? ` · ${contentCode}` : ''}</p>
                  <p><strong>Minat:</strong> {selectedUnit ? `${selectedUnit.cluster} ${selectedUnit.namaUnit}` : unitCustom} · {paymentScheme === 'Lainnya' ? paymentCustom : paymentScheme}</p>
                  <p><strong>BANT:</strong> {BANT_FIELDS.map(({key, label}) => `${label} ${bant[key] === 'custom' ? bantCustomScore[key] : bant[key]}`).join(' · ')}</p>
                  <p><strong>Persona:</strong> {personaCode === 'LAINNYA' ? personaProfile.customLabel : personaCode}</p>
                </div>
<p className="text-sm text-warmmuted">Tindak lanjut: {nextActionDate || 'Belum dijadwalkan'}</p>
              </>}
            </div>
            <div className="sticky bottom-0 z-10 flex gap-3 pt-3 pb-1 bg-[#f2faf5] dark:bg-[#15251c]">
              {step !== 1 && <button type="button" onClick={() => { setError(null); setStep(step - 1); }} className="min-h-[50px] px-4 rounded-2xl border border-warmborder bg-white text-espresso font-bold inline-flex items-center gap-1"><ChevronLeft className="size-5" /> Kembali</button>}
              <button type="button" disabled={saving} onClick={() => { if (step === 1) { handleNextStep(); return; } if (step === 2 && (!source || (source === 'Lainnya' && !sourceCustom.trim()))) { setError('Lengkapi sumber lead.'); return; } if (step === 3 && (!selectedUnitId || (selectedUnitId === 'custom' && (!unitCustom.trim() || !Number.isFinite(autoPrice) || autoPrice <= 0)) || (selectedUnitId !== 'custom' && (!selectedUnit || !Number.isFinite(autoPrice) || autoPrice <= 0)) || (paymentScheme === 'Lainnya' && !paymentCustom.trim()))) { setError('Lengkapi unit, harga, dan skema pembayaran.'); return; } if (step >= 4 && step <= 7 && BANT_FIELDS.slice(step - 4, step - 3).some(({key}) => !bant[key] || (bant[key] === 'custom' && (!bantCustom[key].trim() || !bantCustomScore[key])))) { setError('Lengkapi semua nilai BANT dan keterangan lainnya.'); return; } if (step === 8 && (!personaCode || (personaCode === 'LAINNYA' && !personaProfile.customLabel?.trim()))) { setError('Pilih persona dan isi nama persona jika memilih lainnya.'); return; } if (step === 11 && !salesNotes.trim()) { setError('Catatan kebutuhan prospek wajib diisi.'); return; } setError(null); if (step === 12) void handleSave(); else setStep(step + 1); }} className="flex-1 min-h-[50px] px-4 rounded-2xl se-clay-cta text-white font-extrabold disabled:opacity-50">{saving ? 'Menyimpan...' : step === 12 ? 'Simpan Lead' : 'Selanjutnya'}</button>
            </div>
          </>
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
                onClick={() => { resetForm(); onClose(); }}
                className="w-full min-h-[54px] px-6 rounded-2xl se-clay-cta text-white text-base font-extrabold"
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
    </div>,
    document.body
  );
};
