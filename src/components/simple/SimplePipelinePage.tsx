import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRightLeft,
  CalendarCheck2,
  Check,
  Copy,
  Eye,
  FileSpreadsheet,
  MessageCircle,
  Mic,
  MicOff,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { formatLeadDisplayLabel } from '../../lib/pipeline/lead-label';
import type { UnitProperty } from '../../data';
import { PageEmptyState, PageErrorState } from '../ui/PageStateView';
import { usePageLoading } from '../ui/WorkspaceLoading';
import { CustomDropdown } from '../ui/CustomDropdown';
import { SimpleLeadWizardModal } from './SimpleLeadWizardModal';
import { LeadFollowupBadge, LeadFollowupModal } from '../pipeline/LeadFollowupPanel';
import { SeLeadFollowupExportModal } from '../pipeline/SeLeadFollowupExportModal';

interface SimpleLeadItem {
  id: string;
  full_name: string;
  phone_wa: string;
  domicile?: string;
  source?: string;
  stage: string;
  grade?: string;
  bant_total?: number;
  cluster_interest?: string;
  unit_interest?: string;
  unit_price_idr?: number;
  payment_scheme?: string;
  owner_se_email?: string;
  owner_se_name?: string;
  owner_se_code?: string;
  owner_tl_name?: string;
  owner_tl_code?: string;
  next_action?: string;
  next_action_date?: string | null;
  sales_notes?: string;
  created_at?: string;
  updated_at?: string;
  followup_count?: number;
  last_followup_at?: string | null;
  project_id?: string | null;
  project_name?: string | null;
}

interface SimplePipelinePageProps {
  role: string;
  projectName: string;
  units?: UnitProperty[];
  initialTab?: string;
  leadInputLocked?: boolean;
  onLeadInputLocked?: () => void;
  onOpenExcelImport?: () => void;
  onOpenEscalation?: () => void;
}

const STAGE_META: { code: string; label: string; badgeClass: string }[] = [
  { code: 'NEW', label: 'Lead Baru', badgeClass: 'bg-sky-100 text-sky-900 border-sky-300' },
  { code: 'CONTACTED', label: 'Sudah Dihubungi', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' },
  { code: 'QUALIFIED', label: 'Minat Serius', badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300' },
  { code: 'VISIT_SCHEDULED', label: 'Jadwal Survei', badgeClass: 'bg-orange-100 text-orange-900 border-orange-300' },
  { code: 'VISITED', label: 'Sudah Survei', badgeClass: 'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-900 dark:text-teal-100 dark:border-teal-700' },
  { code: 'BOOKING', label: 'Booking Fee', badgeClass: 'bg-lime-100 text-olive border-lime-400' },
  { code: 'DP_KPR_PROCESS', label: 'Proses DP / KPR', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-400' },
  { code: 'PPJB_AKAD', label: 'PPJB / Akad', badgeClass: 'bg-emerald-200 text-emerald-950 border-emerald-500' },
  { code: 'CLOSED_WON', label: 'Terjual (Closing)', badgeClass: 'bg-olive text-white border-olive' },
  { code: 'LOST', label: 'Batal / Tidak Jadi', badgeClass: 'bg-stone-200 text-stone-800 border-stone-400' },
];

const LEAD_SOURCES = ['Instagram', 'TikTok', 'Facebook', 'WhatsApp', 'Referral', 'Kunjungan Lokasi', 'Lainnya'];
const PAYMENT_SCHEMES = ['KPR', 'Cash Keras', 'Cicilan 12 Bulan', 'Cicilan 24 Bulan', 'Cicilan Bertahap', 'Belum Menentukan'];

function resolveUnitPriceByScheme(unit: UnitProperty | undefined, scheme: string): number {
  if (!unit) return 0;
  const s = String(scheme || '').toLowerCase();
  if (s.includes('24')) return unit.hargaCash24 || unit.hargaCash12 || unit.hargaCashKeras || 0;
  if (s.includes('12') || s.includes('cicilan')) return unit.hargaCash12 || unit.hargaCashKeras || 0;
  if (s.includes('6')) return unit.hargaCash6 || unit.hargaCashKeras || 0;
  return unit.hargaCashKeras || 0;
}

function findMatchingUnit(units: UnitProperty[], unitInterest?: string, clusterInterest?: string): UnitProperty | undefined {
  const target = String(unitInterest || '').trim().toLowerCase();
  if (!target) return undefined;
  return units.find((u) => {
    const combined = `${u.cluster} ${u.namaUnit}`.trim().toLowerCase();
    if (combined === target || u.namaUnit.toLowerCase() === target) return true;
    if (clusterInterest && u.cluster.toLowerCase() === clusterInterest.toLowerCase() && target.includes(u.namaUnit.toLowerCase())) {
      return true;
    }
    return false;
  });
}

function getStageMeta(code: string) {
  return STAGE_META.find((s) => s.code === code) || {
    code,
    label: code || 'Baru',
    badgeClass: 'bg-sandstone text-espresso border-warmborder',
  };
}

function normalizeWaPhone(phone: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function formatRupiah(num?: number): string {
  if (!num || !Number.isFinite(Number(num)) || Number(num) <= 0) return '-';
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(num));
}

function formatDateTimeId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const SimplePipelinePage: React.FC<SimplePipelinePageProps> = ({
  role,
  projectName,
  units = [],
  initialTab,
  leadInputLocked = false,
  onLeadInputLocked,
  onOpenExcelImport,
  onOpenEscalation,
}) => {
  const [activeTab, setActiveTab] = useState<'pipeline' | 'followup'>(
    initialTab === 'followup' ? 'followup' : 'pipeline'
  );
  const [leads, setLeads] = useState<SimpleLeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [visibleLeadCount, setVisibleLeadCount] = useState(20);
  const [stageFilter, setStageFilter] = useState<string>(initialTab === 'BOOKING' ? 'BOOKING' : 'ALL');
  const [seFilter, setSeFilter] = useState<string>('ALL');
  const [showAddModal, setShowAddModal] = useState(initialTab === 'new' && !leadInputLocked);
  const [movingLead, setMovingLead] = useState<SimpleLeadItem | null>(null);
  const [detailLead, setDetailLead] = useState<SimpleLeadItem | null>(null);
  const [editingLead, setEditingLead] = useState<SimpleLeadItem | null>(null);
  const [editDraft, setEditDraft] = useState({
    projectId: '',
    fullName: '',
    phoneWa: '',
    domicile: '',
    source: '',
    selectedUnitId: '',
    clusterInterest: '',
    unitInterest: '',
    unitPriceIdr: 0,
    paymentScheme: '',
    nextActionDate: '',
    salesNotes: '',
  });
  const [confirmDeleteLead, setConfirmDeleteLead] = useState<SimpleLeadItem | null>(null);
  const [projects, setProjects] = useState<Array<{ project_id: string; project_name: string }>>([]);
  const [followupLead, setFollowupLead] = useState<SimpleLeadItem | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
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
          setEditDraft((prev) => ({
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

  const copyLeadWaReport = async (payload: {
    fullName: string;
    phoneWa: string;
    domicile: string;
    source: string;
    unitInterest: string;
    paymentScheme: string;
    nextActionDate?: string;
    salesNotes: string;
    grade?: string;
    bantTotal?: number;
  }) => {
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
      `Nama Lead: ${payload.fullName || '-'}`,
      `No. WA: ${payload.phoneWa || '-'}`,
      `Domisili: ${payload.domicile || '-'}`,
      `Asal / Sumber: ${payload.source || '-'}`,
      `Unit Minat: ${payload.unitInterest || '-'}`,
      `Skema Bayar: ${payload.paymentScheme || '-'}`,
      payload.bantTotal !== undefined ? `Skor BANT: ${payload.bantTotal}/12${payload.grade ? ` (Grade ${payload.grade})` : ''}` : null,
      payload.nextActionDate ? `Rencana Tindak Lanjut: ${payload.nextActionDate}` : null,
      `Catatan / Hasil Kontak:\n${payload.salesNotes.trim() || '-'}`,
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

  const normalizedRole = String(role || '').toUpperCase();
  const isSeOnly = normalizedRole === 'SE';
  const canFollowup = isSeOnly || normalizedRole === 'SM';
  const isTeamRole = ['TL', 'SM', 'SALES_MANAGER', 'ADMIN', 'DIREKSI', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(
    normalizedRole
  );

  usePageLoading(loading, 'Memuat data prospek…', !!error);
  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const query = isSeOnly ? '?mineOnly=1' : '';
      const res = await fetch(`/api/pipeline/leads${query}`, {
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat data Pipeline.');
      const raw: SimpleLeadItem[] = Array.isArray(json.leads) ? json.leads : [];
      const myEmail = String(session?.email || '').toLowerCase();
      // Isolasi ganda di sisi klien khusus SE agar tidak pernah menampilkan lead milik SE lain
      const scoped = isSeOnly && myEmail
        ? raw.filter((l) => String(l.owner_se_email || '').toLowerCase() === myEmail)
        : raw;
      setLeads(scoped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }, [isSeOnly]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    const session = loadAuthSession();
    let cancelled = false;
    fetch('/api/tenant/projects', {
      credentials: 'include',
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !Array.isArray(json?.projects)) return;
        setProjects(
          json.projects.filter(
            (p: { project_id?: string }) => p.project_id && p.project_id !== 'belum-ditentukan'
          )
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initialTab === 'new' && !leadInputLocked) setShowAddModal(true);
    if (initialTab === 'followup') setActiveTab('followup');
    if (initialTab === 'BOOKING') {
      setActiveTab('pipeline');
      setStageFilter('BOOKING');
    }
  }, [initialTab, leadInputLocked]);

  useEffect(() => {
    if (leadInputLocked && showAddModal) setShowAddModal(false);
  }, [leadInputLocked, showAddModal]);

  useEffect(() => {
    if (!movingLead && !detailLead && !editingLead && !confirmDeleteLead) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMovingLead(null);
        setDetailLead(null);
        setEditingLead(null);
        setConfirmDeleteLead(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [movingLead, detailLead, editingLead, confirmDeleteLead]);

  const openEditModal = (lead: SimpleLeadItem) => {
    setDetailLead(null);
    setEditingLead(lead);
    const matched = findMatchingUnit(units, lead.unit_interest, lead.cluster_interest);
    const scheme = lead.payment_scheme || PAYMENT_SCHEMES[0];
    setEditDraft({
      projectId: '',
      fullName: lead.full_name || '',
      phoneWa: lead.phone_wa || '',
      domicile: lead.domicile || '',
      source: lead.source || LEAD_SOURCES[0],
      selectedUnitId: matched?.id || '',
      clusterInterest: matched ? matched.cluster : lead.cluster_interest || projectName,
      unitInterest: matched ? `${matched.cluster} ${matched.namaUnit}` : lead.unit_interest || '',
      unitPriceIdr: matched ? resolveUnitPriceByScheme(matched, scheme) : Number(lead.unit_price_idr || 0),
      paymentScheme: scheme,
      nextActionDate: lead.next_action_date ? String(lead.next_action_date).slice(0, 10) : '',
      salesNotes: lead.sales_notes || '',
    });
  };

  const handleSelectEditUnit = (unitId: string) => {
    const chosen = units.find((u) => u.id === unitId);
    if (!chosen) {
      setEditDraft((p) => ({
        ...p,
        selectedUnitId: '',
        unitInterest: '',
        unitPriceIdr: 0,
      }));
      return;
    }
    setEditDraft((p) => ({
      ...p,
      selectedUnitId: chosen.id,
      clusterInterest: chosen.cluster,
      unitInterest: `${chosen.cluster} ${chosen.namaUnit}`,
      unitPriceIdr: resolveUnitPriceByScheme(chosen, p.paymentScheme),
    }));
  };

  const handleChangeEditScheme = (scheme: string) => {
    const chosen = units.find((u) => u.id === editDraft.selectedUnitId);
    setEditDraft((p) => ({
      ...p,
      paymentScheme: scheme,
      unitPriceIdr: chosen ? resolveUnitPriceByScheme(chosen, scheme) : p.unitPriceIdr,
    }));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    if (!editDraft.fullName.trim()) {
      setError('Nama prospek wajib diisi.');
      return;
    }
    setUpdatingId(editingLead.id);
    setError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch(`/api/pipeline/leads/${encodeURIComponent(editingLead.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId:
            editingLead.project_id === 'belum-ditentukan'
              ? editDraft.projectId || undefined
              : undefined,
          fullName: editDraft.fullName.trim(),
          phoneWa: editDraft.phoneWa.trim(),
          domicile: editDraft.domicile.trim(),
          source: editDraft.source,
          clusterInterest: editDraft.clusterInterest.trim(),
          unitInterest: editDraft.unitInterest.trim(),
          unitPriceIdr: Number(editDraft.unitPriceIdr || 0),
          paymentScheme: editDraft.paymentScheme,
          nextActionDate: editDraft.nextActionDate || null,
          salesNotes: editDraft.salesNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal menyimpan perubahan lead.');
      setLeads((prev) =>
        prev.map((item) =>
          item.id === editingLead.id
            ? {
                ...item,
                full_name: editDraft.fullName.trim(),
                phone_wa: editDraft.phoneWa.trim(),
                domicile: editDraft.domicile.trim(),
                source: editDraft.source,
                cluster_interest: editDraft.clusterInterest.trim(),
                unit_interest: editDraft.unitInterest.trim(),
                unit_price_idr: Number(editDraft.unitPriceIdr || 0),
                payment_scheme: editDraft.paymentScheme,
                next_action_date: editDraft.nextActionDate || null,
                sales_notes: editDraft.salesNotes.trim(),
                project_id: editDraft.projectId || item.project_id,
                project_name:
                  projects.find((p) => p.project_id === editDraft.projectId)?.project_name ||
                  item.project_name,
                updated_at: new Date().toISOString(),
              }
            : item
        )
      );
      setEditingLead(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui lead.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteLead = async (lead: SimpleLeadItem) => {
    setUpdatingId(lead.id);
    setError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch(`/api/pipeline/leads/${encodeURIComponent(lead.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal menghapus lead.');
      setLeads((prev) => prev.filter((item) => item.id !== lead.id));
      setConfirmDeleteLead(null);
      setDetailLead(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus lead.');
    } finally {
      setUpdatingId(null);
    }
  };

  const seOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of leads) {
      const email = String(l.owner_se_email || '').toLowerCase();
      if (email && !map.has(email)) {
        map.set(email, l.owner_se_name || email);
      }
    }
    return Array.from(map.entries());
  }, [leads]);

  useEffect(() => {
    setVisibleLeadCount(20);
  }, [activeTab, deferredSearch, stageFilter, seFilter]);

  const filteredLeads = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (stageFilter !== 'ALL' && l.stage !== stageFilter) return false;
      if (seFilter !== 'ALL' && String(l.owner_se_email || '').toLowerCase() !== seFilter) return false;
      if (!q) return true;
      const label = formatLeadDisplayLabel(l).toLowerCase();
      return label.includes(q) || String(l.phone_wa || '').toLowerCase().includes(q);
    });
  }, [leads, deferredSearch, stageFilter, seFilter]);

  const visibleLeads = useMemo(
    () => filteredLeads.slice(0, visibleLeadCount),
    [filteredLeads, visibleLeadCount]
  );

  const handleChangeStage = async (lead: SimpleLeadItem, nextStage: string) => {
    setUpdatingId(lead.id);
    try {
      const session = loadAuthSession();
      const res = await fetch(`/api/pipeline/leads/${encodeURIComponent(lead.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({ stage: nextStage }),
      });
      if (!res.ok) throw new Error('Gagal mengubah tahap lead.');
      setLeads((prev) => prev.map((item) => (item.id === lead.id ? { ...item, stage: nextStage } : item)));
      if (detailLead?.id === lead.id) {
        setDetailLead((prev) => (prev ? { ...prev, stage: nextStage } : null));
      }
      setMovingLead(null);
    } catch {
      setError('Gagal mengubah status lead. Coba ulangi.');
    } finally {
      setUpdatingId(null);
    }
  };

  const openFollowup = (lead: SimpleLeadItem) => {
    setFollowupLead(lead);
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowIso = tomorrowDate.toISOString().slice(0, 10);

  const followupGroups = useMemo(() => {
    const active = filteredLeads.filter((l) => !['CLOSED_WON', 'LOST'].includes(l.stage));
    const dueOrOverdue = active.filter((l) => l.next_action_date && String(l.next_action_date).slice(0, 10) <= todayIso);
    const tomorrow = active.filter((l) => l.next_action_date && String(l.next_action_date).slice(0, 10) === tomorrowIso);
    const upcoming = active.filter((l) => l.next_action_date && String(l.next_action_date).slice(0, 10) > tomorrowIso);
    const unscheduled = active.filter((l) => !l.next_action_date);
    return { dueOrOverdue, tomorrow, upcoming, unscheduled };
  }, [filteredLeads, todayIso, tomorrowIso]);

  return (
    <div className="simple-pipeline space-y-5 pb-8">
      <header className="se-clay-card simple-pipeline-surface rounded-[28px] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-terracotta">
              {isTeamRole ? 'Pipeline Tim' : 'Pipeline & Tindak Lanjut'}
            </p>
            <h1 className="text-2xl font-extrabold text-espresso mt-0.5">
              Daftar Prospek ({filteredLeads.length})
            </h1>
          </div>
          <div className="flex flex-wrap items-stretch gap-2 sm:justify-end">
            {onOpenEscalation && ['SE', 'TL', 'SM', 'ADMIN', 'IT'].includes(role) && (
              <button
                type="button"
                onClick={onOpenEscalation}
                className="flex-1 sm:flex-none min-h-[48px] px-3 rounded-2xl border border-amber-300 bg-amber-50 text-amber-800 text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert className="size-4" aria-hidden="true" />
                <span>Eskalasi</span>
              </button>
            )}
            {onOpenExcelImport && ['SM', 'ADMIN', 'IT', 'DIREKSI'].includes(role) && (
              <button
                type="button"
                onClick={onOpenExcelImport}
                className="flex-1 sm:flex-none min-h-[48px] px-3 rounded-2xl border border-emerald-300 bg-emerald-50 text-[#0B3D2E] dark:text-emerald-200 text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                <span>Impor Excel</span>
              </button>
            )}
            {canFollowup && (
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="flex-1 sm:flex-none min-h-[48px] px-3 rounded-2xl border-2 border-emerald-700 bg-emerald-50 text-emerald-900 text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:bg-emerald-100"
              >
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                <span>Export Laporan</span>
              </button>
            )}
            <button
              type="button"
              aria-disabled={leadInputLocked ? 'true' : undefined}
              title={leadInputLocked ? 'Pilih SM terlebih dahulu' : undefined}
              onClick={() => {
                if (leadInputLocked) {
                  onLeadInputLocked?.();
                  return;
                }
                setShowAddModal(true);
              }}
              className={`flex-1 sm:flex-none min-h-[48px] px-3 rounded-2xl text-sm whitespace-nowrap font-extrabold inline-flex items-center justify-center gap-2 ${
                leadInputLocked
                  ? 'bg-stone-300 text-stone-500 cursor-not-allowed'
                  : 'se-clay-cta text-white hover:opacity-95'
              }`}
            >
              <Plus className="size-5" aria-hidden="true" />
              <span>Tambah Lead</span>
            </button>
          </div>
        </div>

        <div role="tablist" aria-label="Mode tampilan Pipeline" className="simple-pipeline-tabs grid grid-cols-2 gap-1.5 rounded-[20px] p-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pipeline'}
            onClick={() => setActiveTab('pipeline')}
            className={`min-h-[48px] px-2 rounded-xl border-2 text-sm font-extrabold ${
              activeTab === 'pipeline'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
            }`}
          >
            Pipeline ({filteredLeads.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'followup'}
            onClick={() => setActiveTab('followup')}
            className={`min-h-[48px] px-2 rounded-xl border-2 text-sm font-extrabold inline-flex items-center justify-center gap-2 ${
              activeTab === 'followup'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
            }`}
          >
            <CalendarCheck2 className="size-5 shrink-0" aria-hidden="true" />
            <span>Checklist ({followupGroups.dueOrOverdue.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-1">
            <Search className="size-5 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari nama lead atau nomor WA"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama lead / WA..."
              className="w-full min-h-[48px] pl-11 pr-4 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
            />
          </div>
          <CustomDropdown
            ariaLabel="Filter tahap pipeline"
            value={stageFilter}
            onChange={(val) => setStageFilter(val)}
            className="min-w-[165px]"
            triggerClassName="min-h-[48px] text-sm"
            options={[
              { value: 'ALL', label: 'Semua Tahap' },
              ...STAGE_META.map((s) => ({ value: s.code, label: s.label })),
            ]}
          />
          {isTeamRole && seOptions.length > 0 && (
            <CustomDropdown
              ariaLabel="Filter anggota SE"
              value={seFilter}
              onChange={(val) => setSeFilter(val)}
              className="min-w-[165px]"
              triggerClassName="min-h-[48px] text-sm"
              options={[
                { value: 'ALL', label: 'Semua Sales (SE)' },
                ...seOptions.map(([email, name]) => ({ value: email, label: name })),
              ]}
            />
          )}
        </div>
      </header>

      {error && <PageErrorState message={error} onRetry={() => void loadLeads()} />}

      {loading && leads.length === 0 ? (
        <div className="page-placeholder" aria-hidden="true" />
      ) : filteredLeads.length === 0 ? (
        <PageEmptyState
          title="Belum ada lead yang cocok"
          description="Tambahkan lead baru pertama Anda dengan 2 langkah singkat, atau ubah filter pencarian di atas."
          actionLabel="Input Lead Baru"
          onAction={() => {
            if (leadInputLocked) {
              onLeadInputLocked?.();
              return;
            }
            setShowAddModal(true);
          }}
        />
      ) : activeTab === 'pipeline' ? (
        <div className="space-y-3">
          {visibleLeads.map((lead) => {
            const stageInfo = getStageMeta(lead.stage);
            const waNumber = normalizeWaPhone(lead.phone_wa);
            return (
              <article
                key={lead.id}
                className="se-clay-card simple-pipeline-surface rounded-[26px] p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex items-start justify-between gap-2.5 min-w-0">
                    <h2 className="text-lg font-extrabold text-espresso leading-snug break-words min-w-0">
                      {formatLeadDisplayLabel(lead)}
                    </h2>
                    <span
                      className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-sm font-extrabold shrink-0 whitespace-nowrap ${stageInfo.badgeClass}`}
                    >
                      {stageInfo.label}
                    </span>
                  </div>
                  <p className="text-sm text-warmmuted leading-relaxed">
                    WA: {lead.phone_wa || '-'}
                    {lead.next_action_date ? ` · Jadwal: ${String(lead.next_action_date).slice(0, 10)}` : ''}
                  </p>
                  {canFollowup && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <LeadFollowupBadge count={lead.followup_count} nextActionDate={lead.next_action_date} />
                    </div>
                  )}
                </div>

                <div className="simple-pipeline-actions grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {canFollowup && (
                    <button
                      type="button"
                      onClick={() => openFollowup(lead)}
                      className="min-h-[48px] px-3 rounded-xl bg-espresso text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-95"
                    >
                      <CalendarCheck2 className="size-4 shrink-0" aria-hidden="true" />
                      <span>Follow-up</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDetailLead(lead)}
                    className="min-h-[48px] px-3 rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-800 text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-amber-100/70"
                  >
                    <Eye className="size-4 shrink-0" aria-hidden="true" />
                    <span>Detail</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === lead.id}
                    onClick={() => setMovingLead(lead)}
                    className="min-h-[48px] px-3 rounded-xl bg-espresso text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-95"
                  >
                    <ArrowRightLeft className="size-4 shrink-0" aria-hidden="true" />
                    <span>Pindah Tahap</span>
                  </button>
                  <a
                    href={waNumber ? `https://wa.me/${waNumber}` : '#'}
                    target="_blank"
                    rel="noreferrer"
                    className={`min-h-[48px] px-3 rounded-xl border-2 border-lime-700/40 bg-lime-50 text-olive text-sm font-extrabold inline-flex items-center justify-center gap-1.5 ${
                      !waNumber ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span>Chat WA</span>
                  </a>
                  <a
                    href={lead.phone_wa ? `tel:${lead.phone_wa}` : '#'}
                    className={`min-h-[48px] px-3 rounded-xl border-2 border-warmborder bg-white text-espresso text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-sandstone ${
                      !lead.phone_wa ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    <Phone className="size-4 shrink-0" aria-hidden="true" />
                    <span>Telepon</span>
                  </a>
                </div>
              </article>
            );
          })}
          {filteredLeads.length > visibleLeadCount && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warmborder bg-white px-4 py-3 text-xs">
              <span className="text-warmmuted font-medium">
                Menampilkan <strong className="text-espresso">{visibleLeads.length}</strong> dari{' '}
                <strong className="text-espresso">{filteredLeads.length}</strong> prospek
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLeadCount((prev) => prev + 20)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-espresso text-white font-bold cursor-pointer hover:opacity-90"
                >
                  Muat 20 lagi (sisa {filteredLeads.length - visibleLeads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLeadCount(filteredLeads.length)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-sandstone text-espresso border border-warmborder font-bold cursor-pointer hover:bg-warmborder"
                >
                  Tampilkan Semua
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {[
            { title: 'Jatuh Tempo Hari Ini / Terlewat', items: followupGroups.dueOrOverdue, urgent: true },
            { title: 'Jadwal Besok', items: followupGroups.tomorrow, urgent: false },
            { title: 'Akan Datang', items: followupGroups.upcoming, urgent: false },
            { title: 'Belum Ada Tanggal Rencana', items: followupGroups.unscheduled, urgent: false },
          ].map((group) => (
            <section key={group.title} className="se-clay-card simple-pipeline-surface rounded-[26px] p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${group.urgent ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  <CalendarCheck2 className="size-5" aria-hidden="true" />
                </span>
                <h2 className={`min-w-0 flex-1 text-base font-extrabold leading-snug ${group.urgent ? 'text-rose-800' : 'text-espresso'}`}>
                  {group.title}
                </h2>
                <span className="grid min-w-8 h-8 place-items-center rounded-full bg-white/75 px-2 text-sm font-extrabold text-espresso dark:bg-white/10" aria-label={`${group.items.length} prospek`}>
                  {group.items.length}
                </span>
              </div>
              {group.items.length === 0 ? (
                <p className="text-sm text-warmmuted">Tidak ada daftar di kelompok ini.</p>
              ) : (
                <ul className="space-y-2.5">
                  {group.items.map((lead) => (
                    <li key={lead.id} className="se-clay-tile rounded-[20px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-espresso">{formatLeadDisplayLabel(lead)}</p>
                        <p className="text-sm text-warmmuted mt-1 leading-snug">
                          {lead.next_action_date ? `Rencana: ${String(lead.next_action_date).slice(0, 10)}` : 'Belum dijadwalkan'}
                        </p>
                        <span className={`inline-flex mt-2 rounded-full border px-2.5 py-1 text-xs font-bold ${getStageMeta(lead.stage).badgeClass}`}>
                          {getStageMeta(lead.stage).label}
                        </span>
                        {canFollowup && (
                          <div className="mt-2">
                            <LeadFollowupBadge count={lead.followup_count} nextActionDate={lead.next_action_date} />
                          </div>
                        )}
                      </div>
                      <div className="simple-pipeline-actions grid grid-cols-2 sm:flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDetailLead(lead)}
                          className="min-h-[44px] px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-sm font-bold hover:bg-sandstone"
                        >
                          Detail
                        </button>
                        {canFollowup ? (
                          <button
                            type="button"
                            onClick={() => openFollowup(lead)}
                            className="min-h-[44px] px-4 rounded-xl se-clay-cta text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-95"
                          >
                            <CalendarCheck2 className="size-4" aria-hidden="true" />
                            <span>Follow-up</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDetailLead(lead)}
                            className="min-h-[44px] px-4 rounded-xl se-clay-cta text-white text-sm font-extrabold"
                          >
                            Buka
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {/* MODAL DETAIL LEAD (Data Real & Lengkap + Aksi Edit & Hapus) */}
      {detailLead && createPortal(
        <div className="forest-role-theme">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="simple-lead-detail-title"
          className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center"
          onClick={() => setDetailLead(null)}
        >
          <div
            className="w-full max-w-lg se-clay-card rounded-[28px] max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-lg border text-xs font-extrabold ${
                    getStageMeta(detailLead.stage).badgeClass
                  }`}
                >
                  {getStageMeta(detailLead.stage).label}
                </span>
                <h3 id="simple-lead-detail-title" className="text-xl font-extrabold text-espresso mt-2 leading-snug">
                  {formatLeadDisplayLabel(detailLead)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLead(null)}
                aria-label="Tutup detail lead"
                className="size-11 rounded-xl border-2 border-warmborder grid place-items-center text-espresso shrink-0"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Nomor WhatsApp</dt>
                <dd className="text-base font-extrabold text-espresso mt-0.5">{detailLead.phone_wa || '-'}</dd>
              </div>
              <div className="rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Sumber Lead</dt>
                <dd className="text-base font-extrabold text-espresso mt-0.5">{detailLead.source || '-'}</dd>
              </div>
              <div className="rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Minat Proyek / Unit</dt>
                <dd className="text-base font-extrabold text-espresso mt-0.5">
                  {[detailLead.cluster_interest, detailLead.unit_interest].filter(Boolean).join(' · ') || '-'}
                </dd>
              </div>
              <div className="rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Cara Bayar & Harga</dt>
                <dd className="text-base font-extrabold text-espresso mt-0.5">
                          {(detailLead.payment_scheme || '-').replace(/_/g, ' ')}
                  {detailLead.unit_price_idr ? ` (${formatRupiah(detailLead.unit_price_idr)})` : ''}
                </dd>
              </div>
              <div className="rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Jadwal Tindak Lanjut</dt>
                <dd className="text-base font-extrabold text-espresso mt-0.5">
                  {detailLead.next_action_date ? String(detailLead.next_action_date).slice(0, 10) : 'Belum dijadwalkan'}
                </dd>
                {canFollowup && (
                  <div className="mt-2">
                    <LeadFollowupBadge count={detailLead.followup_count} nextActionDate={detailLead.next_action_date} />
                  </div>
                )}
              </div>
              <div className="rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Domisili & Grade</dt>
                <dd className="text-base font-extrabold text-espresso mt-0.5">
                  {detailLead.domicile || '-'} {detailLead.grade ? `· Grade ${detailLead.grade}` : ''}
                </dd>
              </div>
              <div className="sm:col-span-2 rounded-xl bg-sandstone/60 p-3.5">
                <dt className="font-bold text-warmmuted">Catatan Sales</dt>
                <dd className="text-base text-espresso mt-1 whitespace-pre-wrap">
                  {detailLead.sales_notes || 'Belum ada catatan tambahan.'}
                </dd>
              </div>
              <div className="sm:col-span-2 text-xs text-warmmuted flex flex-wrap justify-between gap-2 pt-1">
                <span>Dibuat: {formatDateTimeId(detailLead.created_at)}</span>
                <span>Diperbarui: {formatDateTimeId(detailLead.updated_at)}</span>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {canFollowup && (
                <button
                  type="button"
                  onClick={() => openFollowup(detailLead)}
                  className="col-span-2 min-h-[50px] px-4 rounded-xl bg-espresso text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95"
                >
                  <CalendarCheck2 className="size-4" aria-hidden="true" />
                  <span>Follow-up</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditModal(detailLead)}
                className="min-h-[50px] px-4 rounded-xl se-clay-cta text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95"
              >
                <Pencil className="size-4" aria-hidden="true" />
                <span>Edit Lead</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailLead;
                  setDetailLead(null);
                  setMovingLead(target);
                }}
                className="min-h-[50px] px-4 rounded-xl bg-espresso text-white text-base font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95"
              >
                <ArrowRightLeft className="size-4" aria-hidden="true" />
                <span>Pindah Tahap</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyLeadWaReport({
                    fullName: detailLead.full_name,
                    phoneWa: detailLead.phone_wa,
                    domicile: detailLead.domicile || '-',
                    source: detailLead.source || '-',
                    unitInterest: detailLead.unit_interest || detailLead.cluster_interest || '-',
                    paymentScheme: detailLead.payment_scheme || '-',
                    nextActionDate: detailLead.next_action_date ? String(detailLead.next_action_date).slice(0, 10) : '',
                    salesNotes: detailLead.sales_notes || '',
                    grade: detailLead.grade,
                    bantTotal: detailLead.bant_total,
                  })
                }
                className="col-span-2 min-h-[46px] px-4 rounded-xl border-2 border-warmborder bg-sandstone hover:bg-warmborder text-espresso text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {waReportCopied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4 text-terracotta" />}
                <span>{waReportCopied ? 'Laporan WA Tersalin!' : 'Salin Laporan WA (Call Report)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteLead(detailLead)}
                className="col-span-2 min-h-[48px] px-4 rounded-xl border-2 border-rose-300 bg-rose-50 text-rose-800 text-base font-extrabold inline-flex items-center justify-center gap-2 hover:bg-rose-100"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Hapus Lead Ini</span>
              </button>
            </div>
          </div>
        </div>
        </div>, document.body
      )}

      {followupLead && (
        <LeadFollowupModal
          leadId={followupLead.id}
          leadName={formatLeadDisplayLabel(followupLead)}
          open={Boolean(followupLead)}
          onClose={() => setFollowupLead(null)}
          onSaved={() => {
            void loadLeads();
          }}
        />
      )}
      {canFollowup && (
        <SeLeadFollowupExportModal open={exportOpen} onClose={() => setExportOpen(false)} teamScope={!isSeOnly} />
      )}

      {/* MODAL EDIT LEAD */}
      {editingLead && createPortal(
        <div className="forest-role-theme">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit data lead"
          className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center"
          onClick={() => setEditingLead(null)}
        >
          <form
            onSubmit={handleSaveEdit}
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
                onClick={() => setEditingLead(null)}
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
                  value={editDraft.fullName}
                  onChange={(e) => setEditDraft((p) => ({ ...p, fullName: e.target.value }))}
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
                    value={editDraft.phoneWa}
                    onChange={(e) => setEditDraft((p) => ({ ...p, phoneWa: e.target.value }))}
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
                    value={editDraft.domicile}
                    onChange={(e) => setEditDraft((p) => ({ ...p, domicile: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                  />
                </div>
              </div>
              {editingLead.project_id === 'belum-ditentukan' && (
                <div>
                  <label className="block text-sm font-bold text-espresso mb-1">
                    Proyek Lead (pilih bila sudah pasti)
                  </label>
                  <CustomDropdown
                    ariaLabel="Pilih Proyek Lead"
                    value={editDraft.projectId}
                    onChange={(val) => setEditDraft((p) => ({ ...p, projectId: val }))}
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
                  <label className="block text-sm font-bold text-espresso mb-1">
                    Sumber Lead
                  </label>
                  <CustomDropdown
                    ariaLabel="Sumber Lead"
                    value={editDraft.source}
                    onChange={(val) => setEditDraft((p) => ({ ...p, source: val }))}
                    triggerClassName="min-h-[48px] text-sm"
                    options={LEAD_SOURCES.map((s) => ({ value: s, label: s }))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-espresso mb-1">
                    Cara Bayar
                  </label>
                  <CustomDropdown
                    ariaLabel="Cara Bayar"
                    value={editDraft.paymentScheme}
                    onChange={(val) => handleChangeEditScheme(val)}
                    triggerClassName="min-h-[48px] text-sm"
                    options={PAYMENT_SCHEMES.map((s) => ({ value: s, label: s }))}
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
                    value={editDraft.selectedUnitId}
                    onChange={(val) => handleSelectEditUnit(val)}
                    triggerClassName="min-h-[48px] text-sm"
                    options={[
                      {
                        value: '',
                        label:
                          editDraft.unitInterest && !editDraft.selectedUnitId
                            ? `Tersimpan: ${editDraft.unitInterest}`
                            : 'Pilih unit produk...',
                      },
                      ...units.map((u) => ({
                        value: u.id,
                        label: `${u.cluster} ${u.namaUnit} (${u.tipeUnit})`,
                        sublabel: `${formatRupiah(resolveUnitPriceByScheme(u, editDraft.paymentScheme))} · ${u.status}`,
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
                    value={editDraft.nextActionDate}
                    onChange={(e) => setEditDraft((p) => ({ ...p, nextActionDate: e.target.value }))}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base text-espresso"
                  />
                </div>
              </div>
              {editDraft.unitPriceIdr > 0 && (
                <div className="rounded-xl bg-amber-50 border border-terracotta/40 px-4 py-3 flex items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-espresso">
                    Harga Otomatis ({editDraft.unitInterest || 'Unit terpilih'} · {editDraft.paymentScheme})
                  </span>
                  <span className="text-base font-extrabold text-terracotta tabular-nums">
                    {formatRupiah(editDraft.unitPriceIdr)}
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
                  value={editDraft.salesNotes}
                  onChange={(e) => setEditDraft((p) => ({ ...p, salesNotes: e.target.value }))}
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
                  setEditingLead(null);
                }}
                className="min-h-[52px] px-5 rounded-2xl border-2 border-warmborder bg-white text-espresso text-base font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() =>
                  void copyLeadWaReport({
                    ...editDraft,
                    grade: editingLead.grade,
                    bantTotal: editingLead.bant_total,
                  })
                }
                className="min-h-[52px] px-4 rounded-2xl border-2 border-warmborder bg-sandstone hover:bg-warmborder text-espresso text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {waReportCopied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4 text-terracotta" />}
                <span>{waReportCopied ? 'Tersalin!' : 'Salin Laporan WA'}</span>
              </button>
              <button
                type="submit"
                disabled={updatingId === editingLead.id}
                className="flex-1 min-h-[52px] px-5 rounded-2xl se-clay-cta text-white text-base font-extrabold hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                {updatingId === editingLead.id ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
        </div>, document.body
      )}

      {/* MODAL KONFIRMASI HAPUS LEAD */}
      {confirmDeleteLead && createPortal(
        <div className="forest-role-theme">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus lead"
          className="fixed inset-0 z-50 bg-black/70 p-4 grid place-items-center"
          onClick={() => setConfirmDeleteLead(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border-2 border-rose-300 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-extrabold text-rose-900">Hapus Lead Ini?</h3>
            <p className="text-base text-espresso leading-relaxed">
              Data <strong>{formatLeadDisplayLabel(confirmDeleteLead)}</strong> akan dihapus permanen dari Pipeline Anda dan tidak bisa dikembalikan.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteLead(null)}
                className="flex-1 min-h-[50px] px-4 rounded-xl border-2 border-warmborder bg-white text-espresso text-base font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={updatingId === confirmDeleteLead.id}
                onClick={() => void handleDeleteLead(confirmDeleteLead)}
                className="flex-1 min-h-[50px] px-4 rounded-xl bg-rose-700 text-white text-base font-extrabold hover:bg-rose-800 disabled:opacity-50"
              >
                {updatingId === confirmDeleteLead.id ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
        </div>, document.body
      )}

      {/* MODAL PINDAH TAHAP */}
      {movingLead && createPortal(
        <div className="forest-role-theme">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pilih tahap baru untuk lead"
          className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex items-end sm:items-center justify-center"
          onClick={() => setMovingLead(null)}
        >
          <div
            className="w-full max-w-md se-clay-card rounded-[28px] max-h-[85dvh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-terracotta">Pindah Tahap Pipeline</p>
                <h3 className="text-lg font-extrabold text-espresso mt-0.5 truncate">
                  {formatLeadDisplayLabel(movingLead)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMovingLead(null)}
                aria-label="Tutup pilihan tahap"
                className="size-11 rounded-xl border-2 border-warmborder grid place-items-center text-espresso shrink-0"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              {STAGE_META.map((s) => {
                const isCurrent = movingLead.stage === s.code;
                return (
                  <button
                    key={s.code}
                    type="button"
                    disabled={updatingId === movingLead.id}
                    onClick={() => void handleChangeStage(movingLead, s.code)}
                    className={`w-full min-h-[50px] px-4 rounded-xl border-2 text-left text-base font-extrabold flex items-center justify-between ${
                      isCurrent
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-warmborder bg-white text-espresso hover:bg-sandstone'
                    }`}
                  >
                    <span>{s.label}</span>
                    {isCurrent && <span className="text-xs font-extrabold uppercase">Tahap Saat Ini</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        </div>, document.body
      )}

      <SimpleLeadWizardModal
        isOpen={showAddModal && !leadInputLocked}
        projectName={projectName}
        units={units}
        onClose={() => setShowAddModal(false)}
        onCreated={() => void loadLeads()}
      />
    </div>
  );
};
