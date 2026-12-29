import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Mic, MicOff, X } from 'lucide-react';
import type { UnitProperty } from '../../data';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { CustomDropdown } from '../ui/CustomDropdown';

export interface SimpleEditLeadInput {
  id: string;
  full_name: string;
  phone_wa: string;
  domicile?: string;
  source?: string;
  grade?: string;
  bant_total?: number;
  cluster_interest?: string;
  unit_interest?: string;
  unit_price_idr?: number;
  payment_scheme?: string;
  next_action_date?: string | null;
  sales_notes?: string;
  project_id?: string | null;
  project_name?: string | null;
}

interface SimpleEditLeadModalProps {
  lead: SimpleEditLeadInput | null;
  projectName: string;
  units: UnitProperty[];
  projects: Array<{ project_id: string; project_name: string }>;
  leadSources: string[];
  paymentSchemes: string[];
  resolveUnitPriceByScheme: (unit: UnitProperty | undefined, scheme: string) => number;
  findMatchingUnit: (units: UnitProperty[], unitInterest?: string, clusterInterest?: string) => UnitProperty | undefined;
  formatRupiah: (num?: number) => string;
  onClose: () => void;
  onSaved: (updated: {
    id: string;
    full_name: string;
    phone_wa: string;
    domicile: string;
    source: string;
    cluster_interest: string;
    unit_interest: string;
    unit_price_idr: number;
    payment_scheme: string;
    next_action_date: string | null;
    sales_notes: string;
    project_id?: string;
    project_name?: string;
  }) => void;
  onError: (msg: string | null) => void;
}

export const SimpleEditLeadModal: React.FC<SimpleEditLeadModalProps> = memo(({
  lead,
  projectName,
  units,
  projects,
  leadSources,
  paymentSchemes,
  resolveUnitPriceByScheme,
  findMatchingUnit,
  formatRupiah,
  onClose,
  onSaved,
  onError,
}) => {
  const [draft, setDraft] = useState({
    projectId: '',
    fullName: '',
    phoneWa: '',
    domicile: '',
    source: leadSources[0] || 'Instagram',
    selectedUnitId: '',
    clusterInterest: projectName,
    unitInterest: '',
    unitPriceIdr: 0,
    paymentScheme: paymentSchemes[0] || 'KPR',
    nextActionDate: '',
    salesNotes: '',
  });
  const [saving, setSaving] = useState(false);
  const [isRecordingNotes, setIsRecordingNotes] = useState(false);
  const [voiceNoteError, setVoiceNoteError] = useState<string | null>(null);
  const [waReportCopied, setWaReportCopied] = useState(false);
  const notesRecognitionRef = useRef<any>(null);

  const stopVoiceRecording = useCallback(() => {
    try {
      notesRecognitionRef.current?.stop?.();
    } catch {
      /* abaikan */
    }
    notesRecognitionRef.current = null;
    setIsRecordingNotes(false);
  }, []);

  useEffect(() => () => stopVoiceRecording(), [stopVoiceRecording]);

  useEffect(() => {
    if (!lead) {
      stopVoiceRecording();
      return;
    }
    const matched = findMatchingUnit(units, lead.unit_interest, lead.cluster_interest);
    const scheme = lead.payment_scheme || paymentSchemes[0] || 'KPR';
    setDraft({
      projectId: '',
      fullName: lead.full_name || '',
      phoneWa: lead.phone_wa || '',
      domicile: lead.domicile || '',
      source: lead.source || leadSources[0] || 'Instagram',
      selectedUnitId: matched?.id || '',
      clusterInterest: matched ? matched.cluster : lead.cluster_interest || projectName,
      unitInterest: matched ? `${matched.cluster} ${matched.namaUnit}` : lead.unit_interest || '',
      unitPriceIdr: matched ? resolveUnitPriceByScheme(matched, scheme) : Number(lead.unit_price_idr || 0),
      paymentScheme: scheme,
      nextActionDate: lead.next_action_date ? String(lead.next_action_date).slice(0, 10) : '',
      salesNotes: lead.sales_notes || '',
    });
    setVoiceNoteError(null);
  }, [lead, units, projectName, leadSources, paymentSchemes, findMatchingUnit, resolveUnitPriceByScheme, stopVoiceRecording]);

  if (!lead) return null;

  const toggleNotesVoiceRecording = () => {
    if (isRecordingNotes) {
      stopVoiceRecording();
      return;
    }
    setVoiceNoteError(null);
    const w = window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNoteError('Browser tidak mendukung rekam suara otomatis. Gunakan Chrome/Edge atau ketik langsung.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'id-ID';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (ev: any) => {
        const parts: string[] = [];
        for (let i = ev.resultIndex ?? 0; i < (ev.results?.length || 0); i++) {
          const t = String(ev.results[i]?.[0]?.transcript || '').trim();
          if (t) parts.push(t);
        }
        const chunk = parts.join(' ').trim();
        if (chunk) {
          setDraft((prev) => ({
            ...prev,
            salesNotes: prev.salesNotes.trim() ? `${prev.salesNotes.trim()}\n${chunk}` : chunk,
          }));
        }
      };
      rec.onerror = (ev: any) => {
        setVoiceNoteError(
          ev?.error === 'not-allowed'
            ? 'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser.'
            : 'Rekam suara terhenti. Silakan coba lagi.'
        );
        setIsRecordingNotes(false);
      };
      rec.onend = () => setIsRecordingNotes(false);
      notesRecognitionRef.current = rec;
      rec.start();
      setIsRecordingNotes(true);
    } catch {
      setVoiceNoteError('Gagal memulai mikrofon.');
      setIsRecordingNotes(false);
    }
  };

  const copyLeadWaReport = async () => {
    const todayLabel = new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    });
    const text = [
      `*CALL REPORT LEAD — ${projectName.toUpperCase()}*`,
      `Hari/Tgl: ${todayLabel}`,
      `Nama Lead: ${draft.fullName || '-'}`,
      `No. WA: ${draft.phoneWa || '-'}`,
      `Domisili: ${draft.domicile || '-'}`,
      `Asal / Sumber: ${draft.source || '-'}`,
      `Unit Minat: ${draft.unitInterest || '-'}`,
      `Skema Bayar: ${draft.paymentScheme || '-'}`,
      lead.bant_total !== undefined ? `Skor BANT: ${lead.bant_total}/12${lead.grade ? ` (Grade ${lead.grade})` : ''}` : null,
      draft.nextActionDate ? `Rencana Tindak Lanjut: ${draft.nextActionDate}` : null,
      `Catatan / Hasil Kontak:\n${draft.salesNotes.trim() || '-'}`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setWaReportCopied(true);
    window.setTimeout(() => setWaReportCopied(false), 2500);
  };

  const handleSelectEditUnit = (unitId: string) => {
    const chosen = units.find((u) => u.id === unitId);
    if (!chosen) {
      setDraft((p) => ({
        ...p,
        selectedUnitId: '',
        unitInterest: '',
        unitPriceIdr: 0,
      }));
      return;
    }
    setDraft((p) => ({
      ...p,
      selectedUnitId: chosen.id,
      clusterInterest: chosen.cluster,
      unitInterest: `${chosen.cluster} ${chosen.namaUnit}`,
      unitPriceIdr: resolveUnitPriceByScheme(chosen, p.paymentScheme),
    }));
  };

  const handleChangeEditScheme = (scheme: string) => {
    const chosen = units.find((u) => u.id === draft.selectedUnitId);
    setDraft((p) => ({
      ...p,
      paymentScheme: scheme,
      unitPriceIdr: chosen ? resolveUnitPriceByScheme(chosen, scheme) : p.unitPriceIdr,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.fullName.trim()) {
      onError('Nama prospek wajib diisi.');
      return;
    }
    setSaving(true);
    onError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch(`/api/pipeline/leads/${encodeURIComponent(lead.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId: lead.project_id === 'belum-ditentukan' ? draft.projectId || undefined : undefined,
          fullName: draft.fullName.trim(),
          phoneWa: draft.phoneWa.trim(),
          domicile: draft.domicile.trim(),
          source: draft.source,
          clusterInterest: draft.clusterInterest.trim(),
          unitInterest: draft.unitInterest.trim(),
          unitPriceIdr: Number(draft.unitPriceIdr || 0),
          paymentScheme: draft.paymentScheme,
          nextActionDate: draft.nextActionDate || null,
          salesNotes: draft.salesNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal menyimpan perubahan lead.');
      onSaved({
        id: lead.id,
        full_name: draft.fullName.trim(),
        phone_wa: draft.phoneWa.trim(),
        domicile: draft.domicile.trim(),
        source: draft.source,
        cluster_interest: draft.clusterInterest.trim(),
        unit_interest: draft.unitInterest.trim(),
        unit_price_idr: Number(draft.unitPriceIdr || 0),
        payment_scheme: draft.paymentScheme,
        next_action_date: draft.nextActionDate || null,
        sales_notes: draft.salesNotes.trim(),
        project_id: draft.projectId || undefined,
        project_name: projects.find((p) => p.project_id === draft.projectId)?.project_name,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memperbarui lead.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="forest-role-theme">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit data lead"
        className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center"
        onClick={() => {
          stopVoiceRecording();
          onClose();
        }}
      >
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-lg se-clay-card rounded-[28px] max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-terracotta">Ubah Data Prospek</p>
              <h3 className="text-xl font-extrabold text-espresso mt-0.5">Edit Lead</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                stopVoiceRecording();
                onClose();
              }}
              aria-label="Tutup form edit"
              className="size-11 rounded-xl border-2 border-warmborder grid place-items-center text-espresso shrink-0"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="edit-lead-name" className="block text-sm font-bold text-espresso mb-1">
                Nama Prospek (Wajib)
              </label>
              <input
                id="edit-lead-name"
                type="text"
                required
                value={draft.fullName}
                onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-lead-wa" className="block text-sm font-bold text-espresso mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  id="edit-lead-wa"
                  type="tel"
                  value={draft.phoneWa}
                  onChange={(e) => setDraft((p) => ({ ...p, phoneWa: e.target.value }))}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                />
              </div>
              <div>
                <label htmlFor="edit-lead-domicile" className="block text-sm font-bold text-espresso mb-1">
                  Domisili
                </label>
                <input
                  id="edit-lead-domicile"
                  type="text"
                  value={draft.domicile}
                  onChange={(e) => setDraft((p) => ({ ...p, domicile: e.target.value }))}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                />
              </div>
            </div>
            {lead.project_id === 'belum-ditentukan' && (
              <div>
                <label className="block text-sm font-bold text-espresso mb-1">
                  Proyek Lead (pilih bila sudah pasti)
                </label>
                <CustomDropdown
                  ariaLabel="Pilih Proyek Lead"
                  value={draft.projectId}
                  onChange={(val) => setDraft((p) => ({ ...p, projectId: val }))}
                  triggerClassName="min-h-[48px] text-sm"
                  options={[
                    { value: '', label: 'Belum ditentukan' },
                    ...projects.map((project) => ({
                      value: project.project_id,
                      label: project.project_name,
                    })),
                  ]}
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-espresso mb-1">Sumber Lead</label>
                <CustomDropdown
                  ariaLabel="Sumber Lead"
                  value={draft.source}
                  onChange={(val) => setDraft((p) => ({ ...p, source: val }))}
                  triggerClassName="min-h-[48px] text-sm"
                  options={leadSources.map((s) => ({ value: s, label: s }))}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-espresso mb-1">Cara Bayar</label>
                <CustomDropdown
                  ariaLabel="Cara Bayar"
                  value={draft.paymentScheme}
                  onChange={(val) => handleChangeEditScheme(val)}
                  triggerClassName="min-h-[48px] text-sm"
                  options={paymentSchemes.map((s) => ({ value: s, label: s }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-espresso mb-1">
                  Pilih Unit / Kavling (Dari Produk)
                </label>
                <CustomDropdown
                  ariaLabel="Pilih Unit atau Kavling"
                  value={draft.selectedUnitId}
                  onChange={(val) => handleSelectEditUnit(val)}
                  triggerClassName="min-h-[48px] text-sm"
                  options={[
                    {
                      value: '',
                      label:
                        draft.unitInterest && !draft.selectedUnitId
                          ? `Tersimpan: ${draft.unitInterest}`
                          : 'Pilih unit produk...',
                    },
                    ...units.map((u) => ({
                      value: u.id,
                      label: `${u.cluster} ${u.namaUnit} (${u.tipeUnit})`,
                      sublabel: `${formatRupiah(resolveUnitPriceByScheme(u, draft.paymentScheme))} · ${u.status}`,
                    })),
                  ]}
                />
              </div>
              <div>
                <label htmlFor="edit-lead-date" className="block text-sm font-bold text-espresso mb-1">
                  Jadwal Tindak Lanjut
                </label>
                <input
                  id="edit-lead-date"
                  type="date"
                  value={draft.nextActionDate}
                  onChange={(e) => setDraft((p) => ({ ...p, nextActionDate: e.target.value }))}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                />
              </div>
            </div>
            {draft.unitPriceIdr > 0 && (
              <div className="rounded-xl bg-amber-50 border border-terracotta/40 px-4 py-3 flex items-center justify-between gap-2 text-sm">
                <span className="font-bold text-espresso">
                  Harga Otomatis ({draft.unitInterest || 'Unit terpilih'} · {draft.paymentScheme})
                </span>
                <span className="text-base font-extrabold text-terracotta tabular-nums">
                  {formatRupiah(draft.unitPriceIdr)}
                </span>
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="edit-lead-notes" className="block text-sm font-bold text-espresso">
                  Catatan Sales (Hasil Kontak / Kunjungan)
                </label>
                <button
                  type="button"
                  onClick={toggleNotesVoiceRecording}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    isRecordingNotes
                      ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                      : 'bg-sandstone hover:bg-warmborder text-espresso border-warmborder'
                  }`}
                >
                  {isRecordingNotes ? <MicOff className="size-3.5" /> : <Mic className="size-3.5 text-terracotta" />}
                  <span>{isRecordingNotes ? 'Berhenti Rekam' : 'Rekam Suara ke Catatan'}</span>
                </button>
              </div>
              {voiceNoteError && (
                <p className="text-xs font-semibold text-rose-700 mb-1.5">{voiceNoteError}</p>
              )}
              <textarea
                id="edit-lead-notes"
                rows={4}
                value={draft.salesNotes}
                onChange={(e) => setDraft((p) => ({ ...p, salesNotes: e.target.value }))}
                placeholder="Ceritakan hasil telepon, survei, kebutuhan, budget, atau tekan Rekam Suara..."
                className="w-full min-h-[112px] resize-y p-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                stopVoiceRecording();
                onClose();
              }}
              className="min-h-[52px] px-5 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void copyLeadWaReport()}
              className="min-h-[52px] px-4 rounded-2xl border-2 border-warmborder bg-sandstone hover:bg-warmborder text-espresso text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {waReportCopied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4 text-terracotta" />}
              <span>{waReportCopied ? 'Tersalin!' : 'Salin Laporan WA'}</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[52px] px-5 rounded-2xl se-clay-cta text-white text-base font-extrabold hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
});
SimpleEditLeadModal.displayName = 'SimpleEditLeadModal';
