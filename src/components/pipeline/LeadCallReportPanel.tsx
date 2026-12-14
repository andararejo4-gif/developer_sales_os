import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Mic,
  MicOff,
  PhoneCall,
  Save,
  Sparkles,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

export interface LeadCallReportFields {
  reportDate: string;
  leadIdentity: string;
  domicile: string;
  leadOrigin: string;
  leadIncomingTime: string;
  seResponseTime: string;
  fastestReplyNote: string;
  interactionContext: 'Perkenalan' | 'WhatsApp' | 'Survei Lapangan' | 'Lainnya';
  initialResult: string;
  leadStatus: string;
  paymentOption: string;
  obstacle: string;
  followUpPlan: string;
  rawTranscript: string;
  updatedAt?: string;
}

export interface CallReportLeadSource {
  id: string;
  full_name: string;
  phone_wa: string;
  domicile: string;
  source: string;
  lead_origin?: 'MANUAL' | 'WA_BAILEYS';
  validity_status: 'VALID' | 'PERLU_DILENGKAPI' | 'TIDAK_VALID';
  payment_scheme: string;
  stage: string;
  sales_notes: string;
  next_action: string;
  response_time_seconds?: number | null;
  created_at: string;
  updated_at?: string;
  call_report?: Partial<LeadCallReportFields> | null;
}

const CONTEXT_OPTIONS: Array<LeadCallReportFields['interactionContext']> = [
  'Perkenalan',
  'WhatsApp',
  'Survei Lapangan',
  'Lainnya',
];

function getAuthHeaders(): Record<string, string> {
  const session = loadAuthSession();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  return headers;
}

function formatWibDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return safe.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatWibTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return safe.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDuration(sec?: number | null): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec < 0) return '';
  if (sec < 60) return `${Math.round(sec)} detik`;
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins} menit`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} jam ${rem} menit` : `${hrs} jam`;
}

function parseCallReportObject(raw: unknown): Partial<LeadCallReportFields> {
  let curr: unknown = raw;
  for (let i = 0; i < 2 && typeof curr === 'string'; i++) {
    try {
      curr = JSON.parse(curr);
    } catch {
      return {};
    }
  }
  return curr && typeof curr === 'object' && !Array.isArray(curr)
    ? (curr as Partial<LeadCallReportFields>)
    : {};
}

function buildInitialReport(lead: CallReportLeadSource): LeadCallReportFields {
  const saved = parseCallReportObject(lead.call_report);
  const hasRealName = Boolean(lead.full_name && !/^tanpa nama$/i.test(lead.full_name.trim()));
  const defaultIdentity = hasRealName
    ? `${lead.full_name.trim()}${lead.phone_wa ? ` (${lead.phone_wa})` : ''}`
    : lead.phone_wa || '';
  const defaultOrigin =
    lead.lead_origin === 'WA_BAILEYS' ? 'WhatsApp Masuk' : lead.source || '';

  return {
    reportDate: String(saved.reportDate || formatWibDate(lead.created_at)),
    leadIdentity: String(saved.leadIdentity || defaultIdentity),
    domicile: String(saved.domicile || lead.domicile || ''),
    leadOrigin: String(saved.leadOrigin || defaultOrigin),
    leadIncomingTime: String(saved.leadIncomingTime || formatWibTime(lead.created_at)),
    seResponseTime: String(saved.seResponseTime || ''),
    fastestReplyNote: String(saved.fastestReplyNote || formatDuration(lead.response_time_seconds)),
    interactionContext: (['Perkenalan', 'WhatsApp', 'Survei Lapangan', 'Lainnya'].includes(
      String(saved.interactionContext || '')
    )
      ? saved.interactionContext
      : lead.lead_origin === 'WA_BAILEYS'
      ? 'WhatsApp'
      : 'Perkenalan') as LeadCallReportFields['interactionContext'],
    initialResult: String(saved.initialResult || lead.sales_notes || ''),
    leadStatus: String(saved.leadStatus || ''),
    paymentOption: String(saved.paymentOption || lead.payment_scheme || ''),
    obstacle: String(saved.obstacle || ''),
    followUpPlan: String(saved.followUpPlan || lead.next_action || ''),
    rawTranscript: String(saved.rawTranscript || ''),
    updatedAt: saved.updatedAt ? String(saved.updatedAt) : undefined,
  };
}

export const LeadCallReportPanel: React.FC<{
  lead: CallReportLeadSource;
  onSaved?: (updatedLead: any) => void;
}> = ({ lead, onSaved }) => {
  const [expanded, setExpanded] = useState(false);
  const [report, setReport] = useState<LeadCallReportFields>(() => buildInitialReport(lead));
  const [recording, setRecording] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    setReport(buildInitialReport(lead));
  }, [lead.id, lead.updated_at]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const missingFields = useMemo(() => {
    const missing: string[] = [];
    const hasName = Boolean(lead.full_name && !/^tanpa nama$/i.test(lead.full_name.trim()));
    if (!hasName && !report.leadIdentity.trim()) missing.push('Nama / No. HP Lead');
    if (!report.domicile.trim()) missing.push('Domisili Lead');
    if (lead.validity_status !== 'VALID') missing.push('Kelengkapan Lead Valid');
    if (!report.leadOrigin.trim()) missing.push('Asal Lead');
    if (!report.leadIncomingTime.trim()) missing.push('Jam Lead Masuk');
    if (!report.seResponseTime.trim()) missing.push('Jam SE Merespons');
    if (!report.initialResult.trim()) missing.push('Deskripsi & Hasil Awal');
    return missing;
  }, [lead.full_name, lead.validity_status, report]);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const toggleVoiceRecording = () => {
    setNotice(null);
    if (recording) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setRecording(false);
      return;
    }

    if (!speechSupported) {
      setNotice({
        type: 'err',
        text: 'Browser ini belum mendukung rekam suara otomatis. Silakan ketik atau tempel cerita Anda di kolom di bawah.',
      });
      return;
    }

    const SpeechCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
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
        setReport((prev) => ({
          ...prev,
          rawTranscript: `${prev.rawTranscript ? `${prev.rawTranscript.trim()} ` : ''}${appended.trim()}`,
        }));
      }
    };

    recognition.onerror = () => {
      setRecording(false);
      setNotice({
        type: 'err',
        text: 'Mikrofon tidak dapat diakses. Pastikan izin mikrofon aktif atau ketik langsung cerita Anda.',
      });
    };

    recognition.onend = () => {
      setRecording(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setRecording(true);
    } catch {
      setRecording(false);
      setNotice({ type: 'err', text: 'Gagal memulai rekaman mikrofon.' });
    }
  };

  const handleAiSummarize = async () => {
    const text = report.rawTranscript.trim();
    if (text.length < 3) {
      setNotice({
        type: 'err',
        text: 'Rekam suara atau ketik cerita singkat terlebih dahulu sebelum dirangkum AI.',
      });
      return;
    }
    setSummarizing(true);
    setNotice(null);
    try {
      const res = await fetch('/api/pipeline/leads/call-report/ai-summarize', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId: lead.id,
          transcript: text,
          interactionContext: report.interactionContext,
          existingReport: report,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.callReport) {
        setReport((prev) => ({
          ...prev,
          ...json.callReport,
          rawTranscript: text,
        }));
        setNotice({
          type: 'ok',
          text: 'Cerita berhasil dirangkum dan dipetakan ke kolom Call Report. Periksa lalu klik Simpan.',
        });
      } else {
        setNotice({ type: 'err', text: json.error || 'Gagal merangkum Call Report.' });
      }
    } catch {
      setNotice({ type: 'err', text: 'Gagal menghubungi server AI.' });
    } finally {
      setSummarizing(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/pipeline/leads/call-report', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId: lead.id,
          callReport: report,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        const savedReport = json.callReport || { ...report, updatedAt: new Date().toISOString() };
        setReport((prev) => ({ ...prev, ...savedReport }));
        if (onSaved) {
          onSaved({ ...(json.lead || {}), id: lead.id, call_report: savedReport });
        }
        setNotice({ type: 'ok', text: 'Call Report lead berhasil disimpan.' });
      } else {
        setNotice({ type: 'err', text: json.error || 'Gagal menyimpan Call Report.' });
      }
    } catch {
      setNotice({ type: 'err', text: 'Gagal menghubungi server saat menyimpan.' });
    } finally {
      setSaving(false);
    }
  };

  const formatWaText = (): string => {
    const lines = [
      `*CALL REPORT LEAD*`,
      `• Hari/Tgl: ${report.reportDate || '-'}`,
      `• Lead: ${report.leadIdentity || lead.full_name || lead.phone_wa || '-'}`,
      `• Asal Lead: ${report.leadOrigin || '-'}`,
      `• Jam Masuk: ${report.leadIncomingTime || '-'} WIB`,
      `• Jam Respons SE: ${report.seResponseTime || '-'} WIB${
        report.fastestReplyNote ? ` (Balasan tercepat: ${report.fastestReplyNote})` : ''
      }`,
      `• Konteks: ${report.interactionContext}`,
      `• Hasil Awal: ${report.initialResult || '-'}`,
      report.leadStatus ? `• Status: ${report.leadStatus}` : '',
      report.paymentOption ? `• Skema Bayar: ${report.paymentOption}` : '',
      report.obstacle ? `• Kendala: ${report.obstacle}` : '',
      report.followUpPlan ? `• Tindak Lanjut: ${report.followUpPlan}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleCopyWa = async () => {
    const text = formatWaText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice({ type: 'err', text: 'Gagal menyalin ke clipboard.' });
    }
  };

  const updateField = <K extends keyof LeadCallReportFields>(key: K, value: LeadCallReportFields[K]) => {
    setReport((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="rounded-xl border border-warmborder bg-sandstone/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-sandstone/70 transition-colors cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <PhoneCall className="size-3.5 text-terracotta shrink-0" />
          <span className="font-extrabold text-espresso">Call Report Lead (Evaluasi &amp; Respons SE)</span>
          {missingFields.length > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
              <AlertCircle className="size-3" />
              <span>{missingFields.length} Kolom Penting Kosong</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
              <Check className="size-3" />
              <span>Lengkap</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-warmmuted">
          {report.updatedAt && <span>Tersimpan</span>}
          {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </div>
      </button>

      {expanded && (
        <div className="p-3.5 border-t border-warmborder bg-white space-y-3.5 text-xs">
          {missingFields.length > 0 && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2 text-[11px]">
              <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Perlu dilengkapi (*):</span>{' '}
                <span>{missingFields.join(', ')}.</span>
              </div>
            </div>
          )}

          {notice && (
            <div
              className={`p-2.5 rounded-xl border text-[11px] font-semibold ${
                notice.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Mekanisme Rekam Suara & Ringkas AI */}
          <div className="p-3 rounded-xl bg-sandstone/50 border border-warmborder space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-espresso">Rekam Cerita Alami &amp; Ringkas AI</span>
              <div className="flex flex-wrap gap-1">
                {CONTEXT_OPTIONS.map((ctx) => (
                  <button
                    key={ctx}
                    type="button"
                    onClick={() => updateField('interactionContext', ctx)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      report.interactionContext === ctx
                        ? 'bg-terracotta text-white border-terracotta'
                        : 'bg-white text-warmmuted border-warmborder hover:text-espresso'
                    }`}
                  >
                    {ctx}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={report.rawTranscript}
              onChange={(e) => updateField('rawTranscript', e.target.value)}
              placeholder="Tekan Rekam Suara lalu ceritakan hasil kontak/survei secara alami, atau ketik langsung di sini..."
              className="w-full rounded-lg border border-warmborder bg-white px-3 py-2 text-xs text-espresso placeholder:text-warmmuted focus:outline-none focus:ring-2 focus:ring-terracotta/40"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceRecording}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  recording
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-sandstone hover:bg-warmborder border border-warmborder text-espresso'
                }`}
              >
                {recording ? <MicOff className="size-3.5" /> : <Mic className="size-3.5 text-terracotta" />}
                <span>{recording ? 'Hentikan Rekaman' : 'Rekam Cerita (Suara)'}</span>
              </button>

              <button
                type="button"
                disabled={summarizing}
                onClick={() => void handleAiSummarize()}
                className="px-3 py-1.5 rounded-lg bg-terracotta hover:bg-terracotta/90 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="size-3.5" />
                <span>{summarizing ? 'Merangkum...' : 'Rangkum AI ke Kolom'}</span>
              </button>
            </div>
          </div>

          {/* 1. Identitas & Asal Lead */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">Hari &amp; Tanggal</label>
              <input
                type="text"
                value={report.reportDate}
                onChange={(e) => updateField('reportDate', e.target.value)}
                className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Nama Lead / No. HP {!report.leadIdentity.trim() && <span className="text-rose-500 font-extrabold">*</span>}
              </label>
              <input
                type="text"
                value={report.leadIdentity}
                onChange={(e) => updateField('leadIdentity', e.target.value)}
                placeholder="Nama atau No. WA"
                className={`w-full rounded-lg border bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso ${
                  !report.leadIdentity.trim() ? 'border-rose-400/80' : 'border-warmborder'
                }`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Asal Lead {!report.leadOrigin.trim() && <span className="text-rose-500 font-extrabold">*</span>}
              </label>
              <input
                type="text"
                value={report.leadOrigin}
                onChange={(e) => updateField('leadOrigin', e.target.value)}
                placeholder="Medsos / WhatsApp / Kanvasing"
                className={`w-full rounded-lg border bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso ${
                  !report.leadOrigin.trim() ? 'border-rose-400/80' : 'border-warmborder'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Domisili Lead {!report.domicile.trim() && <span className="text-rose-500 font-extrabold">*</span>}
              </label>
              <input
                type="text"
                value={report.domicile}
                onChange={(e) => updateField('domicile', e.target.value)}
                placeholder="Kota / Kecamatan domisili lead"
                className={`w-full rounded-lg border bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso ${
                  !report.domicile.trim() ? 'border-rose-400/80' : 'border-warmborder'
                }`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Status Kelengkapan Lead Valid{' '}
                {lead.validity_status !== 'VALID' && <span className="text-rose-500 font-extrabold">*</span>}
              </label>
              <div
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold flex items-center justify-between ${
                  lead.validity_status === 'VALID'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-rose-400/80 bg-rose-50 text-rose-800'
                }`}
              >
                <span>
                  {lead.validity_status === 'VALID'
                    ? 'VALID (Lengkap)'
                    : 'PERLU DILENGKAPI (Edit Lead / Isi Domisili & Kebutuhan)'}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Waktu & Respons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Jam Lead Masuk (WIB) {!report.leadIncomingTime.trim() && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="text"
                value={report.leadIncomingTime}
                onChange={(e) => updateField('leadIncomingTime', e.target.value)}
                placeholder="09:15"
                className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Jam SE Merespons (WIB) {!report.seResponseTime.trim() && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="text"
                value={report.seResponseTime}
                onChange={(e) => updateField('seResponseTime', e.target.value)}
                placeholder="09:20"
                className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">Balasan Tercepat</label>
              <input
                type="text"
                value={report.fastestReplyNote}
                onChange={(e) => updateField('fastestReplyNote', e.target.value)}
                placeholder="Misal: 5 menit"
                className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
              />
            </div>
          </div>

          {/* 3. Informasi & Status Lanjutan */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-bold text-warmmuted mb-1">
                Deskripsi &amp; Hasil Awal Lead {!report.initialResult.trim() && <span className="text-rose-600">*</span>}
              </label>
              <textarea
                rows={4}
                value={report.initialResult}
                onChange={(e) => updateField('initialResult', e.target.value)}
                placeholder="Ringkasan kebutuhan, minat unit, dan respons awal prospek..."
                className="w-full min-h-[84px] md:min-h-[126px] resize-y rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-2 text-xs text-espresso leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-warmmuted mb-1">Status Lanjutan (Opsional)</label>
                <input
                  type="text"
                  value={report.leadStatus}
                  onChange={(e) => updateField('leadStatus', e.target.value)}
                  placeholder="Misal: Siap Survei / Pertimbangan"
                  className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-warmmuted mb-1">Opsi Skema Pembayaran (Opsional)</label>
                <input
                  type="text"
                  value={report.paymentOption}
                  onChange={(e) => updateField('paymentOption', e.target.value)}
                  placeholder="Misal: KPR / Cash Tempo 12x"
                  className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-warmmuted mb-1">Kendala (Opsional)</label>
                <input
                  type="text"
                  value={report.obstacle}
                  onChange={(e) => updateField('obstacle', e.target.value)}
                  placeholder="Kosongkan jika tidak ada kendala"
                  className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-warmmuted mb-1">Rencana Tindak Lanjut (Opsional)</label>
                <input
                  type="text"
                  value={report.followUpPlan}
                  onChange={(e) => updateField('followUpPlan', e.target.value)}
                  placeholder="Misal: Kirim simulasi KPR & ajak survei Sabtu"
                  className="w-full rounded-lg border border-warmborder bg-sandstone/30 px-2.5 py-1.5 text-xs text-espresso"
                />
              </div>
            </div>
          </div>

          {/* Aksi Simpan & Salin WA */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-warmborder">
            <button
              type="button"
              onClick={() => void handleCopyWa()}
              className="px-3.5 py-2 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              <span>{copied ? 'Tersalin!' : 'Salin Format WA'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="size-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Call Report'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
