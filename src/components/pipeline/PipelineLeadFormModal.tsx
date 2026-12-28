import React, { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Mic, MicOff, Sparkles, UserCheck, X } from 'lucide-react';
import {
  PLAYBOOK_BUYER_PERSONAS,
  PLAYBOOK_UNIT_CATALOG,
  evaluatePlaybookBant,
  type PersonaCode,
  type PipelineStageCode,
} from '../../lib/kb/playbook-v1-2-knowledge';
import { loadPersistedState, savePersistedState } from '../../lib/navigation/router';
import { loadSavedProjectId } from '../../lib/projects/projects-data';
import { CustomDropdown } from '../ui/CustomDropdown';
import type { PipelineLeadRecord } from '../PipelinePage';

export const LEAD_SOURCES = [
  'WhatsApp Inbound (Baileys)',
  'Iklan Meta CTWA (FB/IG)',
  'Iklan TikTok / Reels',
  'Google Search / GBP',
  'Canvassing Zona A–E',
  'OTT (CFD / Gelora Merdeka / Mal)',
  'Referral Pembeli / Warga',
  'Walk-in Marketing Gallery',
];

export const PAYMENT_SCHEMES = [
  { code: 'KPR', label: 'KPR Bank Partner (DP 30%)' },
  { code: 'CASH_KERAS', label: 'Cash Keras (Harga Spesial Nov 2026)' },
  { code: 'CASH_TEMPO_12', label: 'Cash Tempo 12 Bulan (CT12)' },
  { code: 'CASH_TEMPO_24', label: 'Cash Tempo 24 Bulan (CT24)' },
];

export function createDefaultPersonaForm(code: PersonaCode): Record<string, string> {
  const p = PLAYBOOK_BUYER_PERSONAS[code] || PLAYBOOK_BUYER_PERSONAS.P1;
  return {
    customLabel: code === 'LAINNYA' ? '' : p.archetype,
    profil: p.profil,
    kondisiSaatIni: p.kondisiSaatIni,
    motivasi: p.motivasi,
    kekhawatiran: p.kekhawatiran,
    unitDanSkema: p.unitDanSkema,
    kanal: p.kanal,
    keunggulanPemicu: p.keunggulanPemicu,
    pendekatanClosing: p.pendekatanClosing,
  };
}

interface PipelineLeadFormModalProps {
  isOpen: boolean;
  userEmail: string;
  editingLead: PipelineLeadRecord | null;
  formResetNonce: number;
  projects: Array<{ project_id: string; project_name: string }>;
  apiHeaders: Record<string, string>;
  onClose: () => void;
  onSaved: (savedLead: PipelineLeadRecord) => Promise<void> | void;
  onToast: (msg: string) => void;
}

export const PipelineLeadFormModal: React.FC<PipelineLeadFormModalProps> = memo(({
  isOpen,
  userEmail,
  editingLead,
  formResetNonce,
  projects,
  apiHeaders,
  onClose,
  onSaved,
  onToast,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [showPersonaDrawer, setShowPersonaDrawer] = useState<boolean>(() =>
    loadPersistedState<boolean>(`devos_pipeline_persona_open_${userEmail}`, false)
  );
  const [formName, setFormName] = useState(() => loadPersistedState(`devos_pl_name_${userEmail}`, ''));
  const [formPhone, setFormPhone] = useState(() => loadPersistedState(`devos_pl_phone_${userEmail}`, ''));
  const [formDomicile, setFormDomicile] = useState(() => loadPersistedState(`devos_pl_dom_${userEmail}`, ''));
  const [formSourceSelect, setFormSourceSelect] = useState(() =>
    loadPersistedState(`devos_pl_src_sel_${userEmail}`, LEAD_SOURCES[1])
  );
  const [formSourceCustom, setFormSourceCustom] = useState(() =>
    loadPersistedState(`devos_pl_src_cus_${userEmail}`, '')
  );
  const [formCode, setFormCode] = useState(() => loadPersistedState(`devos_pl_code_${userEmail}`, ''));
  const [formStage, setFormStage] = useState<PipelineStageCode>(() =>
    loadPersistedState<PipelineStageCode>(`devos_pl_stage_${userEmail}`, 'NEW')
  );
  const [formUnitSelect, setFormUnitSelect] = useState(() =>
    loadPersistedState(`devos_pl_unit_sel_${userEmail}`, PLAYBOOK_UNIT_CATALOG[0].label)
  );
  const [formUnitCustom, setFormUnitCustom] = useState(() =>
    loadPersistedState(`devos_pl_unit_cus_${userEmail}`, '')
  );
  const [formPaymentSelect, setFormPaymentSelect] = useState(() =>
    loadPersistedState(`devos_pl_pay_sel_${userEmail}`, 'KPR')
  );
  const [formPaymentCustom, setFormPaymentCustom] = useState(() =>
    loadPersistedState(`devos_pl_pay_cus_${userEmail}`, '')
  );
  const [formPersonaCode, setFormPersonaCode] = useState<PersonaCode>(() =>
    loadPersistedState<PersonaCode>(`devos_pl_pcode_${userEmail}`, 'P1')
  );
  const [formPersonaProfile, setFormPersonaProfile] = useState<Record<string, string>>(() =>
    loadPersistedState<Record<string, string>>(`devos_pl_pprof_${userEmail}`, createDefaultPersonaForm('P1'))
  );
  const [formBantBSelect, setFormBantBSelect] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_bb_sel_${userEmail}`, '2')
  );
  const [formBantBCustomText, setFormBantBCustomText] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_bb_cus_${userEmail}`, '')
  );
  const [formBantBCustomScore, setFormBantBCustomScore] = useState<number>(() =>
    loadPersistedState<number>(`devos_pl_bb_sc_${userEmail}`, 2)
  );
  const [formBantASelect, setFormBantASelect] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_ba_sel_${userEmail}`, '2')
  );
  const [formBantACustomText, setFormBantACustomText] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_ba_cus_${userEmail}`, '')
  );
  const [formBantACustomScore, setFormBantACustomScore] = useState<number>(() =>
    loadPersistedState<number>(`devos_pl_ba_sc_${userEmail}`, 2)
  );
  const [formBantNSelect, setFormBantNSelect] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_bn_sel_${userEmail}`, '2')
  );
  const [formBantNCustomText, setFormBantNCustomText] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_bn_cus_${userEmail}`, '')
  );
  const [formBantNCustomScore, setFormBantNCustomScore] = useState<number>(() =>
    loadPersistedState<number>(`devos_pl_bn_sc_${userEmail}`, 2)
  );
  const [formBantTSelect, setFormBantTSelect] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_bt_sel_${userEmail}`, '1')
  );
  const [formBantTCustomText, setFormBantTCustomText] = useState<string>(() =>
    loadPersistedState<string>(`devos_pl_bt_cus_${userEmail}`, '')
  );
  const [formBantTCustomScore, setFormBantTCustomScore] = useState<number>(() =>
    loadPersistedState<number>(`devos_pl_bt_sc_${userEmail}`, 1)
  );
  const [formNotes, setFormNotes] = useState(() => loadPersistedState(`devos_pl_notes_${userEmail}`, ''));
  const [formFollowUpDate, setFormFollowUpDate] = useState(() =>
    loadPersistedState(`devos_pl_fu_date_${userEmail}`, '')
  );
  const [formProjectId, setFormProjectId] = useState('');
  const [isRecordingNotes, setIsRecordingNotes] = useState(false);
  const [voiceNoteError, setVoiceNoteError] = useState<string | null>(null);
  const [leadReportCopied, setLeadReportCopied] = useState(false);
  const notesRecognitionRef = useRef<any>(null);

  const resetFormFields = () => {
    setFormProjectId('');
    setFormName('');
    setFormPhone('');
    setFormDomicile('');
    setFormSourceSelect(LEAD_SOURCES[1]);
    setFormSourceCustom('');
    setFormCode('');
    setFormStage('NEW');
    setFormUnitSelect(PLAYBOOK_UNIT_CATALOG[0].label);
    setFormUnitCustom('');
    setFormPaymentSelect('KPR');
    setFormPaymentCustom('');
    setFormPersonaCode('P1');
    setFormPersonaProfile(createDefaultPersonaForm('P1'));
    setFormBantBSelect('2');
    setFormBantBCustomText('');
    setFormBantBCustomScore(2);
    setFormBantASelect('2');
    setFormBantACustomText('');
    setFormBantACustomScore(2);
    setFormBantNSelect('2');
    setFormBantNCustomText('');
    setFormBantNCustomScore(2);
    setFormBantTSelect('1');
    setFormBantTCustomText('');
    setFormBantTCustomScore(1);
    setFormNotes('');
    setFormFollowUpDate('');
    setShowPersonaDrawer(false);
  };

  useEffect(() => {
    if (!editingLead) return;
    setFormProjectId('');
    setFormName(editingLead.full_name);
    setFormPhone(editingLead.phone_wa);
    setFormDomicile(editingLead.domicile);

    if (LEAD_SOURCES.includes(editingLead.source)) {
      setFormSourceSelect(editingLead.source);
      setFormSourceCustom('');
    } else {
      setFormSourceSelect('LAINNYA');
      setFormSourceCustom(editingLead.source);
    }

    setFormCode(editingLead.content_code);
    setFormStage(editingLead.stage);

    if (PLAYBOOK_UNIT_CATALOG.some((u) => u.label === editingLead.unit_interest)) {
      setFormUnitSelect(editingLead.unit_interest);
      setFormUnitCustom('');
    } else {
      setFormUnitSelect('LAINNYA');
      setFormUnitCustom(editingLead.unit_interest);
    }

    if (PAYMENT_SCHEMES.some((p) => p.code === editingLead.payment_scheme)) {
      setFormPaymentSelect(editingLead.payment_scheme);
      setFormPaymentCustom('');
    } else {
      setFormPaymentSelect('LAINNYA');
      setFormPaymentCustom(editingLead.payment_scheme);
    }

    const pCode = (
      editingLead.persona_code in PLAYBOOK_BUYER_PERSONAS ? editingLead.persona_code : 'LAINNYA'
    ) as PersonaCode;
    setFormPersonaCode(pCode);
    setFormPersonaProfile(
      Object.keys(editingLead.persona_profile || {}).length > 0
        ? editingLead.persona_profile
        : createDefaultPersonaForm(pCode)
    );

    setFormBantBSelect(String(editingLead.bant_b));
    setFormBantASelect(String(editingLead.bant_a));
    setFormBantNSelect(String(editingLead.bant_n));
    setFormBantTSelect(String(editingLead.bant_t));
    setFormNotes(editingLead.sales_notes);
    setFormFollowUpDate(editingLead.next_action_date ? String(editingLead.next_action_date).slice(0, 10) : '');
  }, [editingLead]);

  const prevResetNonceRef = useRef(formResetNonce);
  useEffect(() => {
    if (formResetNonce !== prevResetNonceRef.current) {
      prevResetNonceRef.current = formResetNonce;
      if (!editingLead) resetFormFields();
    }
  }, [formResetNonce, editingLead]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      savePersistedState(`devos_pipeline_persona_open_${userEmail}`, showPersonaDrawer);
      savePersistedState(`devos_pl_name_${userEmail}`, formName);
      savePersistedState(`devos_pl_phone_${userEmail}`, formPhone);
      savePersistedState(`devos_pl_dom_${userEmail}`, formDomicile);
      savePersistedState(`devos_pl_src_sel_${userEmail}`, formSourceSelect);
      savePersistedState(`devos_pl_src_cus_${userEmail}`, formSourceCustom);
      savePersistedState(`devos_pl_code_${userEmail}`, formCode);
      savePersistedState(`devos_pl_stage_${userEmail}`, formStage);
      savePersistedState(`devos_pl_unit_sel_${userEmail}`, formUnitSelect);
      savePersistedState(`devos_pl_unit_cus_${userEmail}`, formUnitCustom);
      savePersistedState(`devos_pl_pay_sel_${userEmail}`, formPaymentSelect);
      savePersistedState(`devos_pl_pay_cus_${userEmail}`, formPaymentCustom);
      savePersistedState(`devos_pl_pcode_${userEmail}`, formPersonaCode);
      savePersistedState(`devos_pl_pprof_${userEmail}`, formPersonaProfile);
      savePersistedState(`devos_pl_bb_sel_${userEmail}`, formBantBSelect);
      savePersistedState(`devos_pl_bb_cus_${userEmail}`, formBantBCustomText);
      savePersistedState(`devos_pl_bb_sc_${userEmail}`, formBantBCustomScore);
      savePersistedState(`devos_pl_ba_sel_${userEmail}`, formBantASelect);
      savePersistedState(`devos_pl_ba_cus_${userEmail}`, formBantACustomText);
      savePersistedState(`devos_pl_ba_sc_${userEmail}`, formBantACustomScore);
      savePersistedState(`devos_pl_bn_sel_${userEmail}`, formBantNSelect);
      savePersistedState(`devos_pl_bn_cus_${userEmail}`, formBantNCustomText);
      savePersistedState(`devos_pl_bn_sc_${userEmail}`, formBantNCustomScore);
      savePersistedState(`devos_pl_bt_sel_${userEmail}`, formBantTSelect);
      savePersistedState(`devos_pl_bt_cus_${userEmail}`, formBantTCustomText);
      savePersistedState(`devos_pl_bt_sc_${userEmail}`, formBantTCustomScore);
      savePersistedState(`devos_pl_notes_${userEmail}`, formNotes);
      savePersistedState(`devos_pl_fu_date_${userEmail}`, formFollowUpDate);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    isOpen,
    userEmail,
    showPersonaDrawer,
    formName,
    formPhone,
    formDomicile,
    formSourceSelect,
    formSourceCustom,
    formCode,
    formStage,
    formUnitSelect,
    formUnitCustom,
    formPaymentSelect,
    formPaymentCustom,
    formPersonaCode,
    formPersonaProfile,
    formBantBSelect,
    formBantBCustomText,
    formBantBCustomScore,
    formBantASelect,
    formBantACustomText,
    formBantACustomScore,
    formBantNSelect,
    formBantNCustomText,
    formBantNCustomScore,
    formBantTSelect,
    formBantTCustomText,
    formBantTCustomScore,
    formNotes,
    formFollowUpDate,
  ]);

  useEffect(() => {
    return () => {
      if (notesRecognitionRef.current) {
        try {
          notesRecognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  if (!isOpen) return null;

  const effectiveBantB = formBantBSelect === 'LAINNYA' ? formBantBCustomScore : Number(formBantBSelect);
  const effectiveBantA = formBantASelect === 'LAINNYA' ? formBantACustomScore : Number(formBantASelect);
  const effectiveBantN = formBantNSelect === 'LAINNYA' ? formBantNCustomScore : Number(formBantNSelect);
  const effectiveBantT = formBantTSelect === 'LAINNYA' ? formBantTCustomScore : Number(formBantTSelect);
  const previewBant = evaluatePlaybookBant(effectiveBantB, effectiveBantA, effectiveBantN, effectiveBantT);
  const needsProjectChoice = editingLead?.project_id === 'belum-ditentukan';

  const handleSelectPersonaPreset = (code: PersonaCode) => {
    setFormPersonaCode(code);
    setFormPersonaProfile(createDefaultPersonaForm(code));
  };

  const toggleNotesVoiceRecording = () => {
    setVoiceNoteError(null);
    if (isRecordingNotes) {
      if (notesRecognitionRef.current) {
        try {
          notesRecognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setIsRecordingNotes(false);
      return;
    }

    const SpeechCtor =
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    if (!SpeechCtor) {
      setVoiceNoteError('Browser ini belum mendukung rekam suara otomatis. Silakan ketik langsung di kolom catatan.');
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = 'id-ID';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      let appended = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          appended += `${event.results[i][0].transcript} `;
        }
      }
      if (appended.trim()) {
        setFormNotes((prev) => `${prev ? `${prev.trim()} ` : ''}${appended.trim()}`);
      }
    };

    recognition.onerror = () => {
      setIsRecordingNotes(false);
      setVoiceNoteError('Mikrofon tidak dapat diakses. Pastikan izin mikrofon aktif atau ketik langsung.');
    };

    recognition.onend = () => {
      setIsRecordingNotes(false);
    };

    notesRecognitionRef.current = recognition;
    try {
      recognition.start();
      setIsRecordingNotes(true);
    } catch {
      setIsRecordingNotes(false);
      setVoiceNoteError('Gagal memulai rekaman suara.');
    }
  };

  const handleCopyLeadReportWa = async () => {
    const todayLabel = new Date().toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const sourceVal = formSourceSelect === 'LAINNYA' ? formSourceCustom : formSourceSelect;
    const unitVal = formUnitSelect === 'LAINNYA' ? formUnitCustom : formUnitSelect;
    const paymentVal = formPaymentSelect === 'LAINNYA' ? formPaymentCustom : formPaymentSelect;
    const bantTotal =
      (formBantBSelect === 'LAINNYA' ? formBantBCustomScore : Number(formBantBSelect || 0)) +
      (formBantASelect === 'LAINNYA' ? formBantACustomScore : Number(formBantASelect || 0)) +
      (formBantNSelect === 'LAINNYA' ? formBantNCustomScore : Number(formBantNSelect || 0)) +
      (formBantTSelect === 'LAINNYA' ? formBantTCustomScore : Number(formBantTSelect || 0));

    const lines = [
      `*CALL REPORT / UPDATE LEAD*`,
      `• Hari/Tgl: ${todayLabel}`,
      `• Nama Lead: ${formName.trim() || '-'}`,
      `• No. WA: ${formPhone.trim() || '-'}`,
      `• Domisili: ${formDomicile.trim() || '-'}`,
      `• Asal / Sumber: ${sourceVal || '-'}${formCode.trim() ? ` (${formCode.trim()})` : ''}`,
      unitVal ? `• Unit Minat: ${unitVal}` : '',
      paymentVal ? `• Skema Bayar: ${paymentVal}` : '',
      `• Skor BANT: ${bantTotal}/12`,
      `• Catatan / Hasil Kontak: ${formNotes.trim() || '-'}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setLeadReportCopied(true);
      setTimeout(() => setLeadReportCopied(false), 2000);
    } catch {
      setVoiceNoteError('Gagal menyalin ke clipboard.');
    }
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSource =
      formSourceSelect === 'LAINNYA' ? formSourceCustom.trim() : formSourceSelect;
    const resolvedUnit =
      formUnitSelect === 'LAINNYA' ? formUnitCustom.trim() : formUnitSelect;
    const resolvedPayment =
      formPaymentSelect === 'LAINNYA' ? formPaymentCustom.trim() : formPaymentSelect;

    if (!resolvedSource) {
      onToast('Mohon isi sumber lead pada kolom Lainnya.');
      return;
    }
    if (!resolvedUnit) {
      onToast('Mohon isi unit & cluster minat pada kolom Lainnya.');
      return;
    }
    if (!resolvedPayment) {
      onToast('Mohon isi skema pembayaran pada kolom Lainnya.');
      return;
    }

    const customBantNotes: string[] = [];
    if (formBantBSelect === 'LAINNYA' && formBantBCustomText.trim()) {
      customBantNotes.push(`Budget: ${formBantBCustomText.trim()}`);
    }
    if (formBantASelect === 'LAINNYA' && formBantACustomText.trim()) {
      customBantNotes.push(`Authority: ${formBantACustomText.trim()}`);
    }
    if (formBantNSelect === 'LAINNYA' && formBantNCustomText.trim()) {
      customBantNotes.push(`Need: ${formBantNCustomText.trim()}`);
    }
    if (formBantTSelect === 'LAINNYA' && formBantTCustomText.trim()) {
      customBantNotes.push(`Timeline: ${formBantTCustomText.trim()}`);
    }

    const enrichedNotes =
      customBantNotes.length > 0
        ? `${formNotes.trim()}\n[Keterangan BANT Tambahan: ${customBantNotes.join(' | ')}]`.trim()
        : formNotes.trim();

    setSubmitting(true);
    try {
      const activeProjectId =
        editingLead?.project_id || loadSavedProjectId() || undefined;
      const payload = {
        projectId:
          editingLead?.project_id === 'belum-ditentukan'
            ? formProjectId || undefined
            : activeProjectId,
        fullName: formName,
        phoneWa: formPhone,
        domicile: formDomicile,
        source: resolvedSource,
        contentCode: formCode,
        stage: formStage,
        unitInterest: resolvedUnit,
        paymentScheme: resolvedPayment,
        personaCode: formPersonaCode,
        personaProfile: formPersonaProfile,
        bantB: effectiveBantB,
        bantA: effectiveBantA,
        bantN: effectiveBantN,
        bantT: effectiveBantT,
        salesNotes: enrichedNotes,
        nextActionDate: formFollowUpDate || null,
        reanalyze: true,
      };

      const url = editingLead
        ? `/api/pipeline/leads/${editingLead.id}`
        : '/api/pipeline/leads';
      const method = editingLead ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: apiHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onToast(data.error || 'Gagal menyimpan lead');
        return;
      }

      const savedLead = data.lead as PipelineLeadRecord;
      resetFormFields();
      await onSaved(savedLead);
    } catch {
      onToast('Terjadi kesalahan jaringan saat menyimpan lead');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="forest-role-theme fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={editingLead ? 'Edit lead' : 'Input lead baru'}
    >
      <div className="se-sheet-up w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-[28px]">
        <section
          style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
          className="bg-white border-2 border-terracotta/40 rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-warmborder pb-3">
            <div>
              <h3 className="text-base font-extrabold text-espresso">
                {editingLead ? 'Edit & Lengkapi Data Lead' : 'Input Lead Baru (Otomatis Dianalisis AI)'}
              </h3>
              <p className="text-xs text-warmmuted">
                Isian Anda tersimpan otomatis di browser agar tidak hilang bila halaman ter-reload.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="size-10 rounded-xl bg-sandstone text-espresso flex items-center justify-center cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          <form onSubmit={handleSaveLead} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-espresso mb-1">
                  Nama Calon Pembeli *
                </label>
                <input
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Pak Andi Pratama"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-espresso mb-1">
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  required
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-espresso mb-1">
                  Domisili (Kecamatan / Kota) *
                </label>
                <input
                  required
                  value={formDomicile}
                  onChange={(e) => setFormDomicile(e.target.value)}
                  placeholder="Contoh: Jombor, Bendosari, Sukoharjo"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none"
                />
              </div>
            </div>

            {needsProjectChoice && (
              <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/60 space-y-1.5">
                <label className="block text-xs font-bold text-espresso">
                  Proyek Lead (pilih bila sudah pasti)
                </label>
                <CustomDropdown
                  ariaLabel="Pilih Proyek Lead"
                  value={formProjectId}
                  onChange={setFormProjectId}
                  triggerClassName="min-h-[44px] text-xs"
                  options={[
                    { value: '', label: 'Belum ditentukan' },
                    ...projects.map((project) => ({
                      value: project.project_id,
                      label: project.project_name,
                    })),
                  ]}
                />
                <p className="text-[11px] text-warmmuted">
                  Biarkan kosong bila proyek belum pasti. Lead tetap tersimpan di pool sampai ada kepastian proyek.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-espresso">Sumber Lead</label>
                <CustomDropdown
                  ariaLabel="Sumber Lead"
                  value={formSourceSelect}
                  onChange={setFormSourceSelect}
                  options={[
                    ...LEAD_SOURCES.map((s) => ({ value: s, label: s })),
                    { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                  ]}
                />
                {formSourceSelect === 'LAINNYA' && (
                  <input
                    required
                    value={formSourceCustom}
                    onChange={(e) => setFormSourceCustom(e.target.value)}
                    placeholder="Masukkan sumber lead..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-terracotta bg-amber-50/40 text-xs focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-espresso mb-1.5">Kode Konten / Iklan (Opsional)</label>
                <input
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="Kosongkan jika tidak ada"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-espresso">Unit &amp; Cluster Minat</label>
                <CustomDropdown
                  ariaLabel="Unit & Cluster Minat"
                  value={formUnitSelect}
                  onChange={setFormUnitSelect}
                  options={[
                    ...PLAYBOOK_UNIT_CATALOG.map((u) => ({
                      value: u.label,
                      label: `${u.label} - Rp${(u.priceCashIdr / 1000000).toFixed(0)} Jt`,
                    })),
                    { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                  ]}
                />
                {formUnitSelect === 'LAINNYA' && (
                  <input
                    required
                    value={formUnitCustom}
                    onChange={(e) => setFormUnitCustom(e.target.value)}
                    placeholder="Masukkan unit / cluster minat..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-terracotta bg-amber-50/40 text-xs focus:outline-none"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-espresso">Skema Pembayaran</label>
                <CustomDropdown
                  ariaLabel="Skema Pembayaran"
                  value={formPaymentSelect}
                  onChange={setFormPaymentSelect}
                  options={[
                    ...PAYMENT_SCHEMES.map((p) => ({ value: p.code, label: p.label })),
                    { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                  ]}
                />
                {formPaymentSelect === 'LAINNYA' && (
                  <input
                    required
                    value={formPaymentCustom}
                    onChange={(e) => setFormPaymentCustom(e.target.value)}
                    placeholder="Masukkan skema pembayaran..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-terracotta bg-amber-50/40 text-xs focus:outline-none"
                  />
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-sandstone/50 border border-warmborder space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-espresso">
                  Kualifikasi Skor BANT (0–3 per dimensi, Total 0–12 · Playbook §5.2)
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-warmborder text-xs font-extrabold text-terracotta">
                  Total: {previewBant.total}/12 · Grade {previewBant.grade} ({previewBant.statusLabel})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="space-y-1.5">
                  <label className="block font-bold text-espresso">B — Budget (0–3)</label>
                  <CustomDropdown
                    ariaLabel="B - Budget (0-3)"
                    value={formBantBSelect}
                    onChange={setFormBantBSelect}
                    triggerClassName="min-h-[42px]"
                    options={[
                      { value: '0', label: '0: Belum tahu / < Rp500 jt' },
                      { value: '1', label: '1: Rp500-649 jt / Gaji < Rp15 jt' },
                      { value: '2', label: '2: Sesuai unit, DP belum siap penuh' },
                      { value: '3', label: '3: Dana/DP siap, gaji memenuhi KPR' },
                      { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                    ]}
                  />
                  {formBantBSelect === 'LAINNYA' && (
                    <div className="p-2.5 rounded-xl bg-white border border-terracotta space-y-1.5">
                      <input
                        required
                        value={formBantBCustomText}
                        onChange={(e) => setFormBantBCustomText(e.target.value)}
                        placeholder="Tuliskan kondisi budget pembeli..."
                        className="w-full min-h-[36px] px-2.5 rounded-lg border border-warmborder text-xs"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-warmmuted">Skor Budget (0–3):</span>
                        <CustomDropdown
                          ariaLabel="Skor Budget (0-3)"
                          value={String(formBantBCustomScore)}
                          onChange={(val) => setFormBantBCustomScore(Number(val))}
                          variant="compact"
                          className="w-28"
                          triggerClassName="min-h-[32px] text-xs"
                          options={[0, 1, 2, 3].map((n) => ({ value: String(n), label: `${n} Poin` }))}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-espresso">A — Authority (0–3)</label>
                  <CustomDropdown
                    ariaLabel="A - Authority (0-3)"
                    value={formBantASelect}
                    onChange={setFormBantASelect}
                    triggerClassName="min-h-[42px]"
                    options={[
                      { value: '0', label: '0: Tidak diketahui' },
                      { value: '1', label: '1: Pencari info (anak/kerabat)' },
                      { value: '2', label: '2: Pengambil keputusan, pasangan belum ikut' },
                      { value: '3', label: '3: Suami-istri/orang tua terlibat penuh' },
                      { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                    ]}
                  />
                  {formBantASelect === 'LAINNYA' && (
                    <div className="p-2.5 rounded-xl bg-white border border-terracotta space-y-1.5">
                      <input
                        required
                        value={formBantACustomText}
                        onChange={(e) => setFormBantACustomText(e.target.value)}
                        placeholder="Tuliskan pengambil keputusan..."
                        className="w-full min-h-[36px] px-2.5 rounded-lg border border-warmborder text-xs"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-warmmuted">Skor Authority (0–3):</span>
                        <CustomDropdown
                          ariaLabel="Skor Authority (0-3)"
                          value={String(formBantACustomScore)}
                          onChange={(val) => setFormBantACustomScore(Number(val))}
                          variant="compact"
                          className="w-28"
                          triggerClassName="min-h-[32px] text-xs"
                          options={[0, 1, 2, 3].map((n) => ({ value: String(n), label: `${n} Poin` }))}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-espresso">N — Need (0–3)</label>
                  <CustomDropdown
                    ariaLabel="N - Need (0-3)"
                    value={formBantNSelect}
                    onChange={setFormBantNSelect}
                    triggerClassName="min-h-[42px]"
                    options={[
                      { value: '0', label: '0: Belum jelas' },
                      { value: '1', label: '1: Baru lihat-lihat' },
                      { value: '2', label: '2: Kebutuhan kamar/lokasi jelas' },
                      { value: '3', label: '3: Spesifik & cocok nomor unit tertentu' },
                      { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                    ]}
                  />
                  {formBantNSelect === 'LAINNYA' && (
                    <div className="p-2.5 rounded-xl bg-white border border-terracotta space-y-1.5">
                      <input
                        required
                        value={formBantNCustomText}
                        onChange={(e) => setFormBantNCustomText(e.target.value)}
                        placeholder="Tuliskan kebutuhan spesifik pembeli..."
                        className="w-full min-h-[36px] px-2.5 rounded-lg border border-warmborder text-xs"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-warmmuted">Skor Need (0–3):</span>
                        <CustomDropdown
                          ariaLabel="Skor Need (0-3)"
                          value={String(formBantNCustomScore)}
                          onChange={(val) => setFormBantNCustomScore(Number(val))}
                          variant="compact"
                          className="w-28"
                          triggerClassName="min-h-[32px] text-xs"
                          options={[0, 1, 2, 3].map((n) => ({ value: String(n), label: `${n} Poin` }))}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-espresso">T — Timeline (0–3)</label>
                  <CustomDropdown
                    ariaLabel="T - Timeline (0-3)"
                    value={formBantTSelect}
                    onChange={setFormBantTSelect}
                    triggerClassName="min-h-[42px]"
                    options={[
                      { value: '0', label: '0: > 12 bulan / tidak tahu' },
                      { value: '1', label: '1: 6-12 bulan' },
                      { value: '2', label: '2: 1-6 bulan' },
                      { value: '3', label: '3: <= 30 hari / ada pemicu mendesak' },
                      { value: 'LAINNYA', label: 'Lainnya (Isi Sendiri...)' },
                    ]}
                  />
                  {formBantTSelect === 'LAINNYA' && (
                    <div className="p-2.5 rounded-xl bg-white border border-terracotta space-y-1.5">
                      <input
                        required
                        value={formBantTCustomText}
                        onChange={(e) => setFormBantTCustomText(e.target.value)}
                        placeholder="Tuliskan target waktu beli..."
                        className="w-full min-h-[36px] px-2.5 rounded-lg border border-warmborder text-xs"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-warmmuted">Skor Timeline (0–3):</span>
                        <CustomDropdown
                          ariaLabel="Skor Timeline (0-3)"
                          value={String(formBantTCustomScore)}
                          onChange={(val) => setFormBantTCustomScore(Number(val))}
                          variant="compact"
                          className="w-28"
                          triggerClassName="min-h-[32px] text-xs"
                          options={[0, 1, 2, 3].map((n) => ({ value: String(n), label: `${n} Poin` }))}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="border border-warmborder rounded-2xl overflow-hidden">
              <div className="p-3.5 bg-sandstone/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="size-4 text-terracotta" />
                  <span className="text-xs font-extrabold text-espresso">
                    Template Persona: {formPersonaCode} ·{' '}
                    {formPersonaCode === 'LAINNYA'
                      ? formPersonaProfile.customLabel || 'Lainnya (Kustom)'
                      : PLAYBOOK_BUYER_PERSONAS[formPersonaCode]?.archetype || 'Umum'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPersonaDrawer((prev) => !prev)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-espresso text-white text-xs font-bold cursor-pointer"
                >
                  {showPersonaDrawer ? 'Tutup Detail Persona' : 'Masukkan Persona Pembeli'}
                </button>
              </div>

              {showPersonaDrawer && (
                <div className="p-4 bg-white space-y-4 border-t border-warmborder">
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-warmmuted mb-2">
                      Pilih Template Persona Pembeli:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {(Object.keys(PLAYBOOK_BUYER_PERSONAS) as PersonaCode[]).map((pKey) => {
                        const pObj = PLAYBOOK_BUYER_PERSONAS[pKey];
                        const isSel = formPersonaCode === pKey;
                        return (
                          <button
                            key={pKey}
                            type="button"
                            onClick={() => handleSelectPersonaPreset(pKey)}
                            className={`p-3 rounded-xl text-left border text-xs transition-all cursor-pointer ${
                              isSel
                                ? 'bg-amber-50 border-terracotta text-espresso font-bold'
                                : 'bg-sandstone/40 border-warmborder text-warmmuted hover:text-espresso'
                            }`}
                          >
                            <span className="font-extrabold text-terracotta">{pKey}</span> · {pObj.archetype}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {formPersonaCode === 'LAINNYA' && (
                    <div>
                      <label className="block text-xs font-bold text-espresso mb-1">
                        Nama / Kategori Persona Pembeli Kustom *
                      </label>
                      <input
                        required
                        value={formPersonaProfile.customLabel || ''}
                        onChange={(e) =>
                          setFormPersonaProfile((prev) => ({
                            ...prev,
                            customLabel: e.target.value,
                          }))
                        }
                        placeholder="Contoh: Pasangan Ekspatriat / Pengusaha Kuliner Solo Baru"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-terracotta bg-amber-50/30 text-xs focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {[
                      { key: 'profil', label: 'Profil (Usia, Pekerjaan, Penghasilan Gabungan)' },
                      { key: 'kondisiSaatIni', label: 'Kondisi Saat Ini (Status Tempat Tinggal)' },
                      { key: 'motivasi', label: 'Motivasi Utama Membeli' },
                      { key: 'kekhawatiran', label: 'Kekhawatiran / Keberatan Utama' },
                      { key: 'unitDanSkema', label: 'Unit & Skema yang Cocok' },
                      { key: 'kanal', label: 'Kanal Masuk' },
                      { key: 'keunggulanPemicu', label: 'Keunggulan Pemicu (#99 Poin)' },
                      { key: 'pendekatanClosing', label: 'Pendekatan Closing SE' },
                    ].map((dim) => (
                      <div key={dim.key}>
                        <label className="block font-bold text-espresso mb-1">{dim.label}</label>
                        <textarea
                          rows={2}
                          value={formPersonaProfile[dim.key] || ''}
                          placeholder={`Isi ${dim.label.toLowerCase()}...`}
                          onChange={(e) =>
                            setFormPersonaProfile((prev) => ({
                              ...prev,
                              [dim.key]: e.target.value,
                            }))
                          }
                          className="w-full p-2.5 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-espresso">
                  Catatan Kebutuhan, Anggaran &amp; Konteks Prospek * (Digunakan AI untuk Analisa &amp; Draf Pesan)
                </label>
                <button
                  type="button"
                  onClick={toggleNotesVoiceRecording}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    isRecordingNotes
                      ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                      : 'bg-sandstone hover:bg-warmborder text-espresso border-warmborder'
                  }`}
                >
                  {isRecordingNotes ? <MicOff className="size-3.5" /> : <Mic className="size-3.5 text-terracotta" />}
                  <span>{isRecordingNotes ? 'Hentikan Rekaman' : 'Rekam Suara ke Catatan'}</span>
                </button>
              </div>
              {voiceNoteError && (
                <p className="text-[11px] text-rose-600 font-semibold mb-1.5">{voiceNoteError}</p>
              )}
              <textarea
                required
                rows={4}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Contoh: Pasangan keluarga muda ASN & swasta (penghasilan gabungan Rp18 jt/bln), saat ini mengontrak di Sukoharjo. Mencari rumah 3 kamar tipe Gold, tertarik Nagoya B.02 Rp650 jt dengan KPR, berencana survei Sabtu pagi bersama istri."
                className="w-full min-h-[112px] resize-y p-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none leading-relaxed"
              />
            </div>

            <div className="max-w-xs">
              <label htmlFor="lead-follow-up-date" className="block text-xs font-bold text-espresso mb-1.5">
                Tanggal Follow Up
              </label>
              <input
                id="lead-follow-up-date"
                type="date"
                value={formFollowUpDate}
                onChange={(e) => setFormFollowUpDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-warmborder text-xs focus:border-terracotta focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetFormFields();
                  onClose();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-sandstone text-espresso text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLeadReportWa()}
                className="min-h-[44px] px-4 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-espresso text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {leadReportCopied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5 text-terracotta" />}
                <span>{leadReportCopied ? 'Tersalin!' : 'Salin Laporan WA'}</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 rounded-xl bg-terracotta text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Sparkles className="size-4" />
                <span>{submitting ? 'Menganalisis dengan AI...' : 'Simpan & Analisis dengan AI'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>,
    document.body
  );
});
