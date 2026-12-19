import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  Clock,
  CheckCircle2,
  Building2,
  Search,
  Filter,
  Plus,
  Shield,
  Edit3,
  FileText,
  Download,
  AlertTriangle,
  UserCheck,
  ClipboardCheck,
  ExternalLink,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../lib/auth/dummy-accounts';
import { getQueryParam, removeQueryParam } from '../lib/navigation/router';
import { CustomDropdown } from './ui/CustomDropdown';

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

type ClaimType = 'GARANSI' | 'PERBAIKAN_BERBAYAR';

export interface ComplaintTicket {
  id: string;
  ticketNo: string;
  unitId?: string | null;
  unitBlock: string;
  residentName: string;
  residentPhone: string;
  category: 'KEBOCORAN_ATAP' | 'RETAK_DINDING' | 'KELISTRIKAN' | 'PIPA_AIR' | 'PINTU_JENDELA' | 'KERAMIK';
  description: string;
  reportedAt: string;
  reportedAtIso: string;
  dlpExpiryDate: string;
  slaTargetHours: number;
  status: 'TIKET_BARU' | 'SURVEI_TEKNISI' | 'DALAM_PERBAIKAN' | 'SELESAI_BAST';
  technicianAssigned?: string;
  leadId?: string | null;
  claimType: ClaimType;
  warrantyStatus?: 'AKTIF' | 'HABIS' | 'BELUM_DIKETAHUI';
  warrantyExpiresAt?: string | null;
  vaultDocTypes?: string[];
  closedAt?: string | null;
  closedBy?: string | null;
  resolutionNote?: string | null;
  eligibilityEligible?: boolean;
  eligibilityPaymentMethod?: string | null;
  akadVerified?: boolean;
  paymentToDeveloperVerified?: boolean;
  handoverVerified?: boolean;
  eligibilityVerifiedBy?: string | null;
  eligibilityVerifiedAt?: string | null;
  eligibilityNotes?: string | null;
}

interface UnitOption {
  id: string;
  unitCode: string;
  cluster: string;
  status: string;
}

interface LeadOption {
  id: string;
  full_name: string;
  unit_interest?: string;
  phone_wa?: string;
}

interface VaultDoc {
  id: string;
  docType: string;
  fileName: string;
  status: string;
  fileDataUrl?: string | null;
  mimeType?: string | null;
  warrantyExpiresAt?: string | null;
}

interface CustomerComplaintsPageProps {
  projectName?: string;
  projectId?: string;
  userRole?: string;
  onNavigate?: (view: 'vault' | 'pipeline', tab?: string) => void;
}

const VERIFIER_ROLES = ['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'];
const CLAIM_LABELS: Record<ClaimType, string> = {
  GARANSI: 'Klaim Garansi',
  PERBAIKAN_BERBAYAR: 'Perbaikan Berbayar',
};

function normalizeText(value: string): string {
  return String(value || '').toLowerCase().replace(/\s+/g, '');
}

export const CustomerComplaintsPage: React.FC<CustomerComplaintsPageProps> = ({
  projectName = 'The Park Townhouse Sukoharjo',
  projectId = 'the-park-sukoharjo',
  userRole = '',
  onNavigate,
}) => {
  const isVerifier = VERIFIER_ROLES.includes(userRole);

  const [tickets, setTickets] = useState<ComplaintTicket[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterUnitId, setFilterUnitId] = useState('');
  const [filterLeadId, setFilterLeadId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [queryApplied, setQueryApplied] = useState(false);

  const [, setUnitQuery] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [residentName, setResidentName] = useState('');
  const [residentPhone, setResidentPhone] = useState('');
  const [category, setCategory] = useState<ComplaintTicket['category']>('KEBOCORAN_ATAP');
  const [claimType, setClaimType] = useState<ClaimType>('GARANSI');
  const [description, setDescription] = useState('');
  const [linkedLeadId, setLinkedLeadId] = useState('');
  const [vaultCheck, setVaultCheck] = useState<any | null>(null);
  const [checkingVault, setCheckingVault] = useState(false);
  const [eligibility, setEligibility] = useState<any | null>(null);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [showVerifyForm, setShowVerifyForm] = useState(false);
  const [verifyMethod, setVerifyMethod] = useState<'CASH_KERAS' | 'CASH_TEMPO' | 'KPR' | 'LAINNYA'>('CASH_KERAS');
  const [verifyAkad, setVerifyAkad] = useState(false);
  const [verifyPaid, setVerifyPaid] = useState(false);
  const [verifyHandover, setVerifyHandover] = useState(false);
  const [verifyEligible, setVerifyEligible] = useState(false);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [verifySubmitting, setVerifySubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLeadId, setEditLeadId] = useState('');
  const [editUnitQuery, setEditUnitQuery] = useState('');
  const [editUnitId, setEditUnitId] = useState('');
  const [editResidentName, setEditResidentName] = useState('');
  const [editResidentPhone, setEditResidentPhone] = useState('');
  const [editCategory, setEditCategory] = useState<ComplaintTicket['category']>('KEBOCORAN_ATAP');
  const [editClaimType, setEditClaimType] = useState<ClaimType>('GARANSI');
  const [editDescription, setEditDescription] = useState('');
  const [editTechnician, setEditTechnician] = useState('');
  const [editStatus, setEditStatus] = useState<ComplaintTicket['status']>('TIKET_BARU');

  const [closingId, setClosingId] = useState<string | null>(null);
  const [closeNote, setCloseNote] = useState('');
  const [closeSubmitting, setCloseSubmitting] = useState(false);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailDocs, setDetailDocs] = useState<Record<string, VaultDoc[]>>({});
  const [detailLoading, setDetailLoading] = useState<string | null>(null);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) || null,
    [units, selectedUnitId]
  );

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const findUnitByText = useCallback(
    (text: string): UnitOption | null => {
      const norm = normalizeText(text);
      if (!norm) return null;
      return (
        units.find((u) => normalizeText(u.unitCode) === norm) ||
        units.find((u) => norm.includes(normalizeText(u.unitCode))) ||
        units.find((u) => norm.includes(normalizeText(`${u.cluster}${u.unitCode}`))) ||
        null
      );
    },
    [units]
  );

  const loadTickets = useCallback(async () => {
    const params = new URLSearchParams({ projectId });
    if (filterUnitId) params.set('unitId', filterUnitId);
    if (filterLeadId) params.set('leadId', filterLeadId);
    try {
      const res = await fetch(`/api/complaints?${params.toString()}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        if (res.status !== 403) showToastMsg(json.error || 'Gagal memuat tiket keluhan.');
        setTickets([]);
        return;
      }
      const rows = Array.isArray(json.tickets) ? json.tickets : [];
      setTickets(
        rows.map((r: any) => ({
          id: String(r.id),
          ticketNo: String(r.ticket_no),
          unitId: r.unit_id ? String(r.unit_id) : null,
          unitBlock: String(r.unit_block),
          residentName: String(r.resident_name),
          residentPhone: String(r.resident_phone || ''),
          category: (r.category || 'KEBOCORAN_ATAP') as ComplaintTicket['category'],
          description: String(r.description),
          reportedAt: r.reported_at ? new Date(r.reported_at).toLocaleString('id-ID') : '-',
          reportedAtIso: r.reported_at ? String(r.reported_at) : '',
          dlpExpiryDate: String(r.dlp_expiry_date || 'Masa DLP Aktif'),
          slaTargetHours: Number(r.sla_target_hours || 24),
          status: (r.status || 'TIKET_BARU') as ComplaintTicket['status'],
          technicianAssigned: r.technician_assigned ? String(r.technician_assigned) : undefined,
          leadId: r.lead_id ? String(r.lead_id) : null,
          claimType: r.claim_type === 'PERBAIKAN_BERBAYAR' ? 'PERBAIKAN_BERBAYAR' : 'GARANSI',
          warrantyStatus: (r.warranty_status || 'BELUM_DIKETAHUI') as ComplaintTicket['warrantyStatus'],
          warrantyExpiresAt: r.warranty_expires_at ? String(r.warranty_expires_at).slice(0, 10) : null,
          vaultDocTypes: Array.isArray(r.vault_doc_types) ? r.vault_doc_types.map(String) : [],
          closedAt: r.closed_at ? String(r.closed_at) : null,
          closedBy: r.closed_by ? String(r.closed_by) : null,
          resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
          eligibilityEligible: r.eligibility_eligible === true,
          eligibilityPaymentMethod: r.eligibility_payment_method ? String(r.eligibility_payment_method) : null,
          akadVerified: r.akad_verified === true,
          paymentToDeveloperVerified: r.payment_to_developer_verified === true,
          handoverVerified: r.handover_verified === true,
          eligibilityVerifiedBy: r.eligibility_verified_by ? String(r.eligibility_verified_by) : null,
          eligibilityVerifiedAt: r.eligibility_verified_at ? String(r.eligibility_verified_at) : null,
          eligibilityNotes: r.eligibility_notes ? String(r.eligibility_notes) : null,
        }))
      );
    } catch {
      showToastMsg('Gagal terhubung ke server.');
    }
  }, [projectId, filterUnitId, filterLeadId]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/units?projectId=${encodeURIComponent(projectId)}`, {
          credentials: 'include',
          headers: getAuthHeaders(),
        });
        if (!res.ok) return;
        const json = await res.json();
        const rows = Array.isArray(json.data) ? json.data : [];
        setUnits(
          rows.map((u: any) => ({
            id: String(u.id),
            unitCode: String(u.unit_code || ''),
            cluster: String(u.cluster || ''),
            status: String(u.status || ''),
          }))
        );
      } catch {
        showToastMsg('Gagal memuat daftar unit proyek.');
      }
    })();
  }, [projectId]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/pipeline/leads', { credentials: 'include', headers: getAuthHeaders() });
        if (!res.ok) return;
        const json = await res.json();
        const rows = Array.isArray(json.leads) ? json.leads : [];
        setLeads(
          rows.map((l: any) => ({
            id: String(l.id),
            full_name: String(l.full_name || ''),
            unit_interest: l.unit_interest ? String(l.unit_interest) : '',
            phone_wa: l.phone_wa ? String(l.phone_wa) : '',
          }))
        );
      } catch {
        showToastMsg('Daftar konsumen belum bisa dimuat.');
      }
    })();
  }, []);

  const handleLinkLead = useCallback(
    (leadId: string) => {
      setLinkedLeadId(leadId);
      setEligibility(null);
      setEligibilityError(null);
      setShowVerifyForm(false);
      const lead = leads.find((l) => l.id === leadId);
      if (!lead) return;
      if (!residentName && lead.full_name) setResidentName(lead.full_name);
      if (!residentPhone && lead.phone_wa) setResidentPhone(lead.phone_wa);
      if (lead.unit_interest) {
        const match = findUnitByText(lead.unit_interest);
        if (match) {
          setSelectedUnitId(match.id);
          setUnitQuery(match.unitCode);
        }
      }
    },
    [leads, residentName, residentPhone, findUnitByText]
  );

  useEffect(() => {
    if (queryApplied) return;
    const qLead = getQueryParam('leadId') || '';
    const qUnit = getQueryParam('unit') || '';
    if (!qLead && !qUnit) {
      setQueryApplied(true);
      return;
    }
    if (qLead && leads.length === 0) return;
    if (qUnit && units.length === 0) return;
    if (qLead) {
      handleLinkLead(qLead);
      setFilterLeadId(qLead);
      if (getQueryParam('buat') === '1') setShowAddForm(true);
    }
    if (qUnit) {
      const match = findUnitByText(qUnit);
      if (match) {
        setSelectedUnitId(match.id);
        setUnitQuery(match.unitCode);
      }
    }
    removeQueryParam('leadId', 'unit', 'buat');
    setQueryApplied(true);
  }, [queryApplied, leads, units, handleLinkLead, findUnitByText]);

  useEffect(() => {
    if (!linkedLeadId) {
      setEligibility(null);
      setVaultCheck(null);
      setEligibilityError(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setCheckingVault(true);
      setEligibilityLoading(Boolean(selectedUnitId));
      try {
        const vaultParams = new URLSearchParams({ leadId: linkedLeadId });
        if (selectedUnit) vaultParams.set('unit', selectedUnit.unitCode);
        const vaultRes = await fetch(`/api/vault/eligibility?${vaultParams.toString()}`, {
          credentials: 'include',
          headers: getAuthHeaders(),
        });
        const vaultJson = await vaultRes.json().catch(() => ({}));
        if (!cancelled) setVaultCheck(vaultRes.ok && vaultJson.ok ? vaultJson : null);

        if (!selectedUnitId) {
          if (!cancelled) {
            setEligibility(null);
            setEligibilityLoading(false);
          }
          return;
        }
        const eligRes = await fetch(
          `/api/after-sales/eligibility?leadId=${encodeURIComponent(linkedLeadId)}&unitId=${encodeURIComponent(selectedUnitId)}`,
          { credentials: 'include', headers: getAuthHeaders() }
        );
        const eligJson = await eligRes.json().catch(() => ({}));
        if (cancelled) return;
        if (eligRes.ok && eligJson.ok) {
          setEligibility(eligJson.eligibility || null);
          setEligibilityError(null);
        } else {
          setEligibility(null);
          setEligibilityError(eligJson.error || 'Kelayakan belum bisa diperiksa.');
        }
      } catch {
        if (!cancelled) {
          setEligibility(null);
          setEligibilityError('Kelayakan belum bisa diperiksa.');
        }
      } finally {
        if (!cancelled) {
          setCheckingVault(false);
          setEligibilityLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [linkedLeadId, selectedUnitId, selectedUnit]);

  useEffect(() => {
    if (!showVerifyForm || !eligibility) return;
    setVerifyMethod(
      (['CASH_KERAS', 'CASH_TEMPO', 'KPR', 'LAINNYA'].includes(String(eligibility.payment_method || ''))
        ? eligibility.payment_method
        : 'CASH_KERAS') as typeof verifyMethod
    );
    setVerifyAkad(eligibility.akad_verified === true);
    setVerifyPaid(eligibility.payment_to_developer_verified === true);
    setVerifyHandover(eligibility.handover_verified === true);
    setVerifyEligible(eligibility.eligible === true);
    setVerifyNotes(String(eligibility.notes || ''));
  }, [showVerifyForm, eligibility]);

  const handleUnitQueryChange = (value: string) => {
    setUnitQuery(value);
    const match = units.find((u) => normalizeText(u.unitCode) === normalizeText(value));
    setSelectedUnitId(match ? match.id : '');
  };

  const handleEditUnitQueryChange = (value: string) => {
    setEditUnitQuery(value);
    const match = units.find((u) => normalizeText(u.unitCode) === normalizeText(value));
    setEditUnitId(match ? match.id : '');
  };

  const buildTicketBody = () => ({
    projectId,
    leadId: linkedLeadId,
    unitId: selectedUnitId,
    residentName: residentName.trim(),
    residentPhone: residentPhone.trim(),
    category,
    claimType,
    description: description.trim(),
  });

  const resetForm = () => {
    setUnitQuery('');
    setSelectedUnitId('');
    setResidentName('');
    setResidentPhone('');
    setDescription('');
    setLinkedLeadId('');
    setClaimType('GARANSI');
    setVaultCheck(null);
    setEligibility(null);
    setEligibilityError(null);
    setShowVerifyForm(false);
  };

  const handleAddTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedLeadId) {
      showToastMsg('Pilih konsumen (lead) terlebih dahulu.');
      return;
    }
    if (!selectedUnitId) {
      showToastMsg('Pilih unit dari daftar unit proyek.');
      return;
    }
    if (!description.trim()) {
      showToastMsg('Deskripsi keluhan wajib diisi.');
      return;
    }
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify(buildTicketBody()),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        await loadTickets();
        resetForm();
        setShowAddForm(false);
        showToastMsg(`Tiket ${json.ticket?.ticket_no || ''} berhasil dibuat.`);
      } else {
        showToastMsg(json.error || 'Gagal menyimpan tiket keluhan.');
      }
    } catch {
      showToastMsg('Gagal terhubung ke server.');
    }
  };

  const handleVerifyEligibility = async () => {
    if (!linkedLeadId || !selectedUnitId) return;
    if (!verifyEligible) {
      showToastMsg('Centang pernyataan layak setelah memeriksa fakta transaksi.');
      return;
    }
    setVerifySubmitting(true);
    try {
      const res = await fetch('/api/after-sales/eligibility', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          leadId: linkedLeadId,
          unitId: selectedUnitId,
          paymentMethod: verifyMethod,
          akadVerified: verifyAkad,
          paymentToDeveloperVerified: verifyPaid,
          handoverVerified: verifyHandover,
          eligible: verifyEligible,
          notes: verifyNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setEligibility(json.eligibility || null);
        setEligibilityError(null);
        setShowVerifyForm(false);
        showToastMsg('Verifikasi kelayakan tersimpan.');
      } else {
        showToastMsg(json.error || 'Gagal menyimpan verifikasi kelayakan.');
      }
    } catch {
      showToastMsg('Gagal terhubung ke server.');
    } finally {
      setVerifySubmitting(false);
    }
  };

  const handleUpdateStatus = async (ticketId: string, nextStatus: ComplaintTicket['status']) => {
    try {
      const res = await fetch('/api/complaints', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id: ticketId, status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        await loadTickets();
        showToastMsg('Status tiket diperbarui.');
      } else {
        showToastMsg(json.error || 'Gagal memperbarui status tiket.');
      }
    } catch {
      showToastMsg('Gagal memperbarui status tiket.');
    }
  };

  const handleCloseTicket = async (ticketId: string) => {
    if (!closeNote.trim()) {
      showToastMsg('Catatan penyelesaian wajib diisi.');
      return;
    }
    setCloseSubmitting(true);
    try {
      const res = await fetch('/api/complaints', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id: ticketId, close: true, resolutionNote: closeNote.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setClosingId(null);
        setCloseNote('');
        await loadTickets();
        showToastMsg('Tiket ditutup dengan catatan penyelesaian.');
      } else {
        showToastMsg(json.error || 'Gagal menutup tiket.');
      }
    } catch {
      showToastMsg('Gagal menghubungi server.');
    } finally {
      setCloseSubmitting(false);
    }
  };

  const startEditTicket = (t: ComplaintTicket) => {
    setDetailId(null);
    setClosingId(null);
    setEditingId(t.id);
    setEditLeadId(t.leadId || '');
    setEditUnitQuery(t.unitBlock);
    setEditUnitId(t.unitId || '');
    setEditResidentName(t.residentName);
    setEditResidentPhone(t.residentPhone);
    setEditCategory(t.category);
    setEditClaimType(t.claimType);
    setEditDescription(t.description);
    setEditTechnician(t.technicianAssigned || '');
    setEditStatus(t.status);
  };

  const handleSaveEditTicket = async (id: string) => {
    if (!editResidentName.trim() || !editDescription.trim()) {
      showToastMsg('Nama penghuni dan deskripsi wajib diisi.');
      return;
    }
    try {
      const res = await fetch('/api/complaints', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id,
          leadId: editLeadId || undefined,
          unitId: editUnitId || undefined,
          residentName: editResidentName.trim(),
          residentPhone: editResidentPhone.trim(),
          category: editCategory,
          claimType: editClaimType,
          description: editDescription.trim(),
          technicianAssigned: editTechnician.trim(),
          status: editStatus,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setEditingId(null);
        await loadTickets();
        showToastMsg('Tiket keluhan berhasil diperbarui.');
      } else {
        showToastMsg(json.error || 'Gagal memperbarui tiket.');
      }
    } catch {
      showToastMsg('Gagal menghubungi server.');
    }
  };

  const toggleDetail = async (t: ComplaintTicket) => {
    if (detailId === t.id) {
      setDetailId(null);
      return;
    }
    setEditingId(null);
    setClosingId(null);
    setDetailId(t.id);
    if (!t.leadId || detailDocs[t.id]) return;
    setDetailLoading(t.id);
    try {
      const params = new URLSearchParams({ projectId });
      params.set('leadId', t.leadId);
      if (t.unitBlock) params.set('unit', t.unitBlock);
      const res = await fetch(`/api/vault/documents?${params.toString()}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      const rows = res.ok && json.ok && Array.isArray(json.documents) ? json.documents : [];
      setDetailDocs((prev) => ({
        ...prev,
        [t.id]: rows.map((d: any) => ({
          id: String(d.id),
          docType: String(d.doc_type || ''),
          fileName: String(d.file_name || ''),
          status: String(d.status || ''),
          fileDataUrl: d.file_data_url ? String(d.file_data_url) : null,
          mimeType: d.mime_type ? String(d.mime_type) : null,
          warrantyExpiresAt: d.warranty_expires_at ? String(d.warranty_expires_at).slice(0, 10) : null,
        })),
      }));
    } catch {
      showToastMsg('Gagal memuat dokumen tiket.');
    } finally {
      setDetailLoading(null);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    const term = searchTerm.toLowerCase();
    const matchSearch =
      t.ticketNo.toLowerCase().includes(term) ||
      t.unitBlock.toLowerCase().includes(term) ||
      t.residentName.toLowerCase().includes(term) ||
      t.description.toLowerCase().includes(term);
    const matchCategory = filterCategory === 'ALL' || t.category === filterCategory;
    const matchStatus = filterStatus === 'ALL' || t.status === filterStatus;
    return matchSearch && matchCategory && matchStatus;
  });

  const activeCount = tickets.filter((t) => !t.closedAt && t.status !== 'SELESAI_BAST').length;
  const inProgressCount = tickets.filter((t) => !t.closedAt && t.status === 'DALAM_PERBAIKAN').length;
  const completedCount = tickets.filter((t) => Boolean(t.closedAt) || t.status === 'SELESAI_BAST').length;
  const overdueCount = tickets.filter((t) => {
    if (t.closedAt || t.status === 'SELESAI_BAST') return false;
    const reported = new Date(t.reportedAtIso).getTime();
    return Number.isFinite(reported) && reported + t.slaTargetHours * 3600 * 1000 < Date.now();
  }).length;

  const filterLeadName = leads.find((l) => l.id === filterLeadId)?.full_name || '';
  const canCreate = Boolean(linkedLeadId && selectedUnitId && eligibility?.eligible);

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      <div className="bg-white border border-warmborder rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="size-10 sm:size-11 rounded-xl bg-sandstone border border-warmborder text-espresso flex items-center justify-center shrink-0">
              <Wrench className="size-5 text-terracotta" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-espresso">Keluhan &amp; Garansi</h1>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sandstone text-espresso/80 border border-warmborder flex items-center gap-1 shrink-0">
                  <Shield className="size-3.5 text-olive" /> After-Sales
                </span>
              </div>
              <p className="text-xs text-warmmuted mt-0.5">
                {projectName} &middot; Tiket terhubung konsumen, unit, dan dokumen Vault
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAddForm(!showAddForm);
              if (!showAddForm) {
                setEditingId(null);
                setDetailId(null);
                setClosingId(null);
              }
            }}
            className="h-9 px-3.5 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="size-3.5 shrink-0" />
            <span>{showAddForm ? 'Tutup Form' : 'Buat Tiket Keluhan'}</span>
          </button>
        </div>
        <div className="pt-3 border-t border-warmborder/60 text-xs text-warmmuted flex items-start gap-2">
          <Clock className="size-4 text-terracotta shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Tiket baru hanya dapat dibuat setelah Admin/SM memverifikasi kelayakan after-sales: akad, pembayaran ke developer, dan serah terima/BAST dicatat terpisah. Masa garansi mengikuti dokumen; bila belum ada tanggal, statusnya belum diketahui.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Tiket Aktif</span>
          <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
            {activeCount} <span className="text-xs font-normal text-warmmuted">Tiket</span>
          </span>
        </div>
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Dalam Perbaikan</span>
          <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
            {inProgressCount} <span className="text-xs font-normal text-terracotta font-medium">Unit</span>
          </span>
        </div>
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Ditutup / Selesai</span>
          <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
            {completedCount} <span className="text-xs font-normal text-olive font-medium">Tiket</span>
          </span>
        </div>
        <div className="bg-white border border-warmborder rounded-xl p-4">
          <span className="text-[11px] text-warmmuted block">Lewat SLA</span>
          <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
            {overdueCount} <span className="text-xs font-normal text-rose-600 font-medium">Tiket</span>
          </span>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddTicket}
          className="bg-white border-2 border-terracotta/30 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 animate-in fade-in duration-200"
        >
          <div className="flex items-center justify-between pb-3 border-b border-warmborder">
            <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
              <Wrench className="size-4 text-terracotta" /> Form Tiket After-Sales
            </h3>
            <span className="text-xs text-warmmuted">Wajib konsumen + unit terdaftar</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-espresso block mb-1">Konsumen (lead)</label>
              <CustomDropdown
                ariaLabel="Konsumen (lead)"
                value={linkedLeadId}
                onChange={handleLinkLead}
                placeholder="Pilih konsumen dari pipeline"
                triggerClassName="bg-[#F5FAF6]"
                options={[
                  { value: '', label: 'Pilih konsumen dari pipeline' },
                  ...leads.map((lead) => ({
                    value: lead.id,
                    label: `${lead.full_name}${lead.unit_interest ? ` · ${lead.unit_interest}` : ''}`,
                  })),
                ]}
              />
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">Unit proyek</label>
              <CustomDropdown
                ariaLabel="Pilih unit proyek"
                value={selectedUnit?.unitCode || ''}
                onChange={handleUnitQueryChange}
                placeholder="Pilih kode unit proyek..."
                triggerClassName="bg-[#F5FAF6]"
                options={[
                  { value: '', label: 'Pilih unit proyek...' },
                  ...units.map((u) => ({
                    value: u.unitCode,
                    label: u.cluster ? `${u.cluster} · ${u.unitCode}` : u.unitCode,
                    sublabel: u.status,
                  })),
                ]}
              />
              {selectedUnit ? (
                <p className="text-[11px] text-warmmuted mt-1">{selectedUnit.cluster || 'Unit'} · {selectedUnit.status}</p>
              ) : (
                <p className="text-[11px] text-rose-600 mt-1">Pilih unit dari daftar proyek.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="bg-sandstone/60 border border-warmborder rounded-xl px-3 py-2 space-y-1">
              <span className="font-bold text-espresso block">Dokumen Vault &amp; garansi</span>
              {!linkedLeadId ? (
                <p className="text-[11px] text-warmmuted">Belum ditautkan — status garansi belum diketahui.</p>
              ) : checkingVault ? (
                <p className="text-[11px] text-warmmuted">Memeriksa dokumen...</p>
              ) : vaultCheck ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {['SPKB', 'PPJB', 'AJB', 'BAST'].map((type) => {
                    const present = Array.isArray(vaultCheck.presentTypes) && vaultCheck.presentTypes.includes(type);
                    return (
                      <span
                        key={type}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${present ? 'bg-olive/10 text-olive' : 'bg-white text-warmmuted border border-warmborder'}`}
                      >
                        {type} {present ? '✓' : 'belum ada'}
                      </span>
                    );
                  })}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${vaultCheck.warrantyStatus === 'AKTIF' ? 'bg-olive/10 text-olive' : vaultCheck.warrantyStatus === 'HABIS' ? 'bg-rose-50 text-rose-700' : 'bg-white text-warmmuted border border-warmborder'}`}
                  >
                    Garansi:{' '}
                    {vaultCheck.warrantyStatus === 'BELUM_DIKETAHUI'
                      ? 'Belum diketahui'
                      : `${vaultCheck.warrantyStatus}${vaultCheck.warrantyExpiresAt ? ` s/d ${vaultCheck.warrantyExpiresAt}` : ''}`}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-warmmuted">Tidak ada data Vault untuk konsumen ini.</p>
              )}
            </div>

            <div className="border border-warmborder rounded-xl px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-espresso block">Kelayakan after-sales</span>
                {isVerifier && linkedLeadId && selectedUnitId && (
                  <button
                    type="button"
                    onClick={() => setShowVerifyForm((v) => !v)}
                    className="px-2 py-0.5 rounded-lg bg-white border border-warmborder text-[10px] font-bold text-espresso hover:bg-sandstone cursor-pointer"
                  >
                    {showVerifyForm ? 'Tutup' : eligibility?.eligible ? 'Perbarui' : 'Verifikasi'}
                  </button>
                )}
              </div>
              {!linkedLeadId || !selectedUnitId ? (
                <p className="text-[11px] text-warmmuted">Pilih konsumen dan unit untuk memeriksa kelayakan.</p>
              ) : eligibilityLoading ? (
                <p className="text-[11px] text-warmmuted">Memeriksa kelayakan...</p>
              ) : eligibilityError ? (
                <p className="text-[11px] text-rose-600">{eligibilityError}</p>
              ) : eligibility?.eligible ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-olive/10 text-olive">Layak after-sales</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white text-espresso border border-warmborder">
                            {(eligibility.payment_method || '-').replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-warmmuted">
                    {eligibility.akad_verified ? 'akad ✓ ' : ''}
                    {eligibility.payment_to_developer_verified ? 'bayar ✓ ' : ''}
                    {eligibility.handover_verified ? 'serah terima ✓' : ''}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-rose-600">
                  Belum terverifikasi layak. Admin/SM perlu memverifikasi akad, pembayaran ke developer, dan serah terima/BAST.
                </p>
              )}
            </div>
          </div>

          {showVerifyForm && isVerifier && linkedLeadId && selectedUnitId && (
            <div className="border border-amber-200 bg-amber-50/60 rounded-xl p-3 space-y-3 text-xs">
              <div className="font-bold text-espresso flex items-center gap-1.5">
                <ClipboardCheck className="size-4 text-terracotta" /> Verifikasi Kelayakan (Admin/SM)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-espresso block mb-1">Metode pembayaran</label>
                  <CustomDropdown
                    ariaLabel="Metode pembayaran"
                    value={verifyMethod}
                    onChange={(val) => setVerifyMethod(val as typeof verifyMethod)}
                    variant="compact"
                    options={[
                      { value: 'CASH_KERAS', label: 'Cash Keras' },
                      { value: 'CASH_TEMPO', label: 'Cash Tempo' },
                      { value: 'KPR', label: 'KPR' },
                      { value: 'LAINNYA', label: 'Lainnya' },
                    ]}
                  />
                </div>
                <div className="flex flex-col justify-center gap-1">
                  <label className="inline-flex items-center gap-2 font-semibold text-espresso">
                    <input type="checkbox" checked={verifyAkad} onChange={(e) => setVerifyAkad(e.target.checked)} /> Akad/perjanjian sudah terjadi
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold text-espresso">
                    <input type="checkbox" checked={verifyPaid} onChange={(e) => setVerifyPaid(e.target.checked)} /> Pembayaran ke developer terkonfirmasi
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold text-espresso">
                    <input type="checkbox" checked={verifyHandover} onChange={(e) => setVerifyHandover(e.target.checked)} /> Serah terima/BAST unit
                  </label>
                </div>
              </div>
              <input
                type="text"
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
                placeholder="Catatan verifikasi (opsional)"
                className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
              />
              <label className="inline-flex items-center gap-2 font-bold text-espresso">
                <input type="checkbox" checked={verifyEligible} onChange={(e) => setVerifyEligible(e.target.checked)} /> Saya nyatakan transaksi ini layak after-sales
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowVerifyForm(false)}
                  className="h-8 px-3 rounded-lg border border-warmborder bg-white text-espresso font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void handleVerifyEligibility()}
                  disabled={verifySubmitting}
                  className="h-8 px-4 rounded-lg bg-espresso text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {verifySubmitting ? 'Menyimpan...' : 'Simpan Verifikasi'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="font-bold text-espresso block mb-1">Nama Pemilik / Penghuni</label>
              <input
                type="text"
                value={residentName}
                onChange={(e) => setResidentName(e.target.value)}
                placeholder="Terisi otomatis dari lead"
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso focus:outline-none focus:ring-1 focus:ring-terracotta font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">No. WhatsApp Penghuni</label>
              <input
                type="text"
                value={residentPhone}
                onChange={(e) => setResidentPhone(e.target.value)}
                placeholder="Terisi otomatis dari lead"
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso focus:outline-none focus:ring-1 focus:ring-terracotta font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">Jenis Klaim</label>
              <CustomDropdown
                ariaLabel="Jenis Klaim"
                value={claimType}
                onChange={(val) => setClaimType(val as ClaimType)}
                triggerClassName="bg-[#F5FAF6]"
                options={[
                  { value: 'GARANSI', label: 'Klaim Garansi' },
                  { value: 'PERBAIKAN_BERBAYAR', label: 'Perbaikan Berbayar' },
                ]}
              />
            </div>
            <div>
              <label className="font-bold text-espresso block mb-1">Kategori Kerusakan</label>
              <CustomDropdown
                ariaLabel="Kategori Kerusakan"
                value={category}
                onChange={(val) => setCategory(val as ComplaintTicket['category'])}
                triggerClassName="bg-[#F5FAF6]"
                options={[
                  { value: 'KEBOCORAN_ATAP', label: 'Kebocoran Genteng / Plafon' },
                  { value: 'RETAK_DINDING', label: 'Retak Rambut Dinding' },
                  { value: 'KELISTRIKAN', label: 'Kelistrikan / Saklar / MCB' },
                  { value: 'PIPA_AIR', label: 'Pipa Air / Sanitair / Kran' },
                  { value: 'PINTU_JENDELA', label: 'Pintu / Jendela Aluminium' },
                  { value: 'KERAMIK', label: 'Keramik Kopong / Nat Terkelupas' },
                ]}
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="font-bold text-espresso block mb-1">Deskripsi Detail Keluhan</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Titik lokasi kerusakan dan kondisinya..."
              className="w-full h-10 px-3 rounded-xl border border-warmborder bg-sandstone text-espresso focus:outline-none focus:ring-1 focus:ring-terracotta font-medium"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-warmborder">
            <p className="text-[11px] text-warmmuted">
              {canCreate ? 'Siap dibuat: kelayakan terverifikasi.' : 'Tombol aktif setelah kelayakan terverifikasi.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  resetForm();
                }}
                className="px-4 py-2 rounded-xl border border-warmborder text-xs font-bold text-espresso hover:bg-sandstone cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!canCreate}
                className="px-5 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Simpan Tiket
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white border border-warmborder rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex-1">
          <Search className="size-4 text-warmmuted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nomor tiket, unit, nama pemilik, atau deskripsi..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-warmborder bg-sandstone text-xs text-espresso focus:outline-none focus:ring-1 focus:ring-terracotta font-medium"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-warmmuted font-bold">
            <Filter className="size-3.5" /> Filter:
          </div>
          <CustomDropdown
            ariaLabel="Filter Unit"
            value={filterUnitId}
            onChange={setFilterUnitId}
            variant="compact"
            className="min-w-[140px]"
            triggerClassName="bg-[#F5FAF6]"
            options={[
              { value: '', label: 'Semua Unit' },
              ...units.map((u) => ({
                value: u.id,
                label: u.cluster ? `${u.cluster} · ${u.unitCode}` : u.unitCode,
              })),
            ]}
          />
          <CustomDropdown
            ariaLabel="Filter Kategori"
            value={filterCategory}
            onChange={setFilterCategory}
            variant="compact"
            className="min-w-[155px]"
            triggerClassName="bg-[#F5FAF6]"
            options={[
              { value: 'ALL', label: 'Semua Kategori' },
              { value: 'KEBOCORAN_ATAP', label: 'Kebocoran Plafon' },
              { value: 'RETAK_DINDING', label: 'Retak Dinding' },
              { value: 'KELISTRIKAN', label: 'Kelistrikan' },
              { value: 'PIPA_AIR', label: 'Pipa Air' },
              { value: 'PINTU_JENDELA', label: 'Pintu & Jendela' },
              { value: 'KERAMIK', label: 'Keramik' },
            ]}
          />
          <CustomDropdown
            ariaLabel="Filter Status"
            value={filterStatus}
            onChange={setFilterStatus}
            variant="compact"
            className="min-w-[145px]"
            triggerClassName="bg-[#F5FAF6]"
            options={[
              { value: 'ALL', label: 'Semua Status' },
              { value: 'TIKET_BARU', label: 'Tiket Baru' },
              { value: 'SURVEI_TEKNISI', label: 'Survei Teknisi' },
              { value: 'DALAM_PERBAIKAN', label: 'Dalam Perbaikan' },
              { value: 'SELESAI_BAST', label: 'Selesai & BAST' },
            ]}
          />
        </div>
      </div>

      {filterLeadId && (
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-sandstone border border-warmborder font-bold text-espresso">
            Tiket konsumen: {filterLeadName || filterLeadId}
          </span>
          <button
            type="button"
            onClick={() => setFilterLeadId('')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-warmborder font-bold text-warmmuted hover:text-espresso cursor-pointer"
          >
            <X className="size-3" /> Hapus filter
          </button>
        </div>
      )}

      <div className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-sandstone/70 border-b border-warmborder text-[11px] font-black uppercase tracking-wider text-warmmuted">
              <tr>
                <th className="py-3 px-4">Nomor Tiket &amp; Unit</th>
                <th className="py-3 px-4">Deskripsi &amp; Pelapor</th>
                <th className="py-3 px-4">Garansi &amp; Kelayakan</th>
                <th className="py-3 px-4">Status &amp; SLA</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warmborder">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-warmmuted">
                    Tidak ada tiket keluhan yang cocok.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((t) => (
                  <React.Fragment key={t.id}>
                    <tr className="hover:bg-sandstone/30 transition-colors align-top">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-extrabold text-terracotta text-xs">{t.ticketNo}</div>
                        <div className="text-xs font-bold text-espresso flex items-center gap-1 mt-1">
                          <Building2 className="size-3.5 text-espresso" /> {t.unitBlock}
                        </div>
                        <div className="text-[10px] text-warmmuted mt-0.5">{t.reportedAt}</div>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${t.claimType === 'GARANSI' ? 'bg-olive/10 text-olive border-olive/20' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                          {CLAIM_LABELS[t.claimType]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-espresso leading-snug max-w-[280px]">{t.description}</div>
                        <div className="text-[11px] text-warmmuted mt-1">
                          Pelapor: <strong>{t.residentName}</strong>{t.residentPhone ? ` (${t.residentPhone})` : ''}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-sandstone border border-warmborder text-[10px] font-bold text-espresso/80">
                            {t.category.replace(/_/g, ' ')}
                          </span>
                          {!t.leadId && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                              <AlertTriangle className="size-3" /> Perlu tautkan konsumen
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.warrantyStatus === 'AKTIF'
                              ? 'bg-olive/10 text-olive'
                              : t.warrantyStatus === 'HABIS'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-sandstone text-warmmuted border border-warmborder'
                          }`}
                        >
                          {t.warrantyStatus === 'AKTIF'
                            ? `Garansi aktif${t.warrantyExpiresAt ? ` s/d ${t.warrantyExpiresAt}` : ''}`
                            : t.warrantyStatus === 'HABIS'
                              ? `Garansi habis${t.warrantyExpiresAt ? ` (${t.warrantyExpiresAt})` : ''}`
                              : 'Garansi: belum diketahui'}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {t.eligibilityEligible ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-olive/10 text-[10px] font-bold text-olive">
                              <UserCheck className="size-3" /> Layak ({t.eligibilityPaymentMethod || '-'})
                            </span>
                          ) : t.leadId ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-[10px] font-bold text-rose-700">
                              <AlertTriangle className="size-3" /> Tanpa verifikasi kelayakan
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-warmmuted mt-1">
                          Teknisi: <strong className="text-espresso">{t.technicianAssigned || 'Belum ditugaskan'}</strong>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            t.closedAt || t.status === 'SELESAI_BAST'
                              ? 'bg-olive/10 text-olive border-olive/30'
                              : t.status === 'DALAM_PERBAIKAN'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {t.closedAt && <CheckCircle2 className="size-3" />}
                          {t.closedAt ? 'DITUTUP' : t.status.replace(/_/g, ' ')}
                        </span>
                        <div className="text-[10px] text-warmmuted flex items-center gap-1 mt-1">
                          <Clock className="size-3" /> SLA {t.slaTargetHours} jam
                        </div>
                        {t.closedAt && (
                          <div className="text-[10px] text-warmmuted mt-1 max-w-[180px]">
                            {t.closedBy ? `oleh ${t.closedBy}` : 'ditutup'}{t.resolutionNote ? `: ${t.resolutionNote}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                          {!t.closedAt && t.status === 'TIKET_BARU' && (
                            <button type="button" onClick={() => handleUpdateStatus(t.id, 'SURVEI_TEKNISI')} className="px-2.5 py-1 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold text-xs cursor-pointer">Survei</button>
                          )}
                          {!t.closedAt && t.status === 'SURVEI_TEKNISI' && (
                            <button type="button" onClick={() => handleUpdateStatus(t.id, 'DALAM_PERBAIKAN')} className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs cursor-pointer">Mulai Kerjakan</button>
                          )}
                          {!t.closedAt && t.status === 'DALAM_PERBAIKAN' && (
                            <button
                              type="button"
                              onClick={() => {
                                setClosingId(closingId === t.id ? null : t.id);
                                setCloseNote('');
                                setEditingId(null);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-olive text-white font-bold text-xs hover:bg-olive/90 cursor-pointer shadow-2xs"
                            >
                              Tutup Tiket
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void toggleDetail(t)}
                            className="p-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso cursor-pointer"
                            title="Detail & dokumen"
                          >
                            <FileText className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => (editingId === t.id ? setEditingId(null) : startEditTicket(t))}
                            className="p-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso cursor-pointer"
                            title="Edit tiket"
                          >
                            <Edit3 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {closingId === t.id && (
                      <tr className="bg-olive/5">
                        <td colSpan={5} className="p-4">
                          <div className="space-y-2 text-xs">
                            <label className="font-bold text-espresso block">Catatan penyelesaian (wajib)</label>
                            <textarea
                              value={closeNote}
                              onChange={(e) => setCloseNote(e.target.value)}
                              rows={2}
                              placeholder="Contoh: kebocoran diperbaiki, BAST pemeliharaan ditandatangani 12 Des 2026."
                              className="w-full px-3 py-2 rounded-lg border border-warmborder bg-white text-espresso"
                            />
                            <div className="flex justify-end gap-2">
                              <button type="button" onClick={() => setClosingId(null)} className="h-8 px-3 rounded-lg border border-warmborder bg-white text-espresso font-bold cursor-pointer">Batal</button>
                              <button
                                type="button"
                                onClick={() => void handleCloseTicket(t.id)}
                                disabled={closeSubmitting}
                                className="h-8 px-4 rounded-lg bg-olive text-white font-bold cursor-pointer disabled:opacity-60"
                              >
                                {closeSubmitting ? 'Menutup...' : 'Simpan & Tutup'}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}

                    {detailId === t.id && (
                      <tr className="bg-sandstone/40">
                        <td colSpan={5} className="p-4">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-2">
                              <div className="font-bold text-espresso">Ringkasan tiket</div>
                              <div className="text-[11px] text-warmmuted space-y-1">
                                <p>Konsumen: <strong className="text-espresso">{t.residentName}</strong>{t.residentPhone ? ` · ${t.residentPhone}` : ''}</p>
                                <p>Unit: <strong className="text-espresso">{t.unitBlock}</strong>{t.unitId ? ` · ${t.unitId.slice(0, 8)}` : ''}</p>
                                <p>Jenis klaim: <strong className="text-espresso">{CLAIM_LABELS[t.claimType]}</strong></p>
                                <p>Garansi: <strong className="text-espresso">{t.warrantyStatus === 'BELUM_DIKETAHUI' ? 'Belum diketahui' : `${t.warrantyStatus}${t.warrantyExpiresAt ? ` s/d ${t.warrantyExpiresAt}` : ''}`}</strong></p>
                              </div>
                              <div className="border border-warmborder rounded-lg bg-white p-2 text-[11px]">
                                <div className="font-bold text-espresso mb-1">Kelayakan after-sales</div>
                                {t.eligibilityEligible ? (
                                  <div className="space-y-0.5 text-warmmuted">
                                    <p>Status: <strong className="text-olive">Layak</strong> ({t.eligibilityPaymentMethod || '-'})</p>
                                    <p>Akad: {t.akadVerified ? 'terverifikasi' : 'belum'} · Bayar: {t.paymentToDeveloperVerified ? 'terverifikasi' : 'belum'} · Serah terima: {t.handoverVerified ? 'terverifikasi' : 'belum'}</p>
                                    <p>Verifikator: <strong className="text-espresso">{t.eligibilityVerifiedBy || '-'}</strong>{t.eligibilityVerifiedAt ? ` · ${new Date(t.eligibilityVerifiedAt).toLocaleString('id-ID')}` : ''}</p>
                                    {t.eligibilityNotes ? <p>Catatan: {t.eligibilityNotes}</p> : null}
                                  </div>
                                ) : (
                                  <p className="text-rose-700">Belum ada verifikasi kelayakan untuk tiket ini.</p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => onNavigate?.('vault')}
                                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-warmborder text-espresso font-bold cursor-pointer hover:bg-sandstone"
                              >
                                <ExternalLink className="size-3.5" /> Buka Berkas Pembeli
                              </button>
                            </div>
                            <div className="space-y-2">
                              <div className="font-bold text-espresso">Dokumen Vault terkait</div>
                              {detailLoading === t.id ? (
                                <p className="text-[11px] text-warmmuted">Memuat dokumen...</p>
                              ) : !t.leadId ? (
                                <p className="text-[11px] text-rose-700">Tiket ini belum tertaut ke konsumen, jadi dokumen belum bisa ditampilkan.</p>
                              ) : (detailDocs[t.id] || []).length === 0 ? (
                                <p className="text-[11px] text-warmmuted">Belum ada dokumen Vault untuk konsumen/unit ini.</p>
                              ) : (
                                <div className="divide-y divide-warmborder border border-warmborder rounded-lg bg-white overflow-hidden">
                                  {(detailDocs[t.id] || []).map((d) => (
                                    <div key={d.id} className="px-3 py-2 flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-bold text-espresso text-[11px]">{d.docType} · {d.fileName}</div>
                                        <div className="text-[10px] text-warmmuted">
                                          {d.status}{d.warrantyExpiresAt ? ` · garansi s/d ${d.warrantyExpiresAt}` : ''}
                                        </div>
                                      </div>
                                      {d.fileDataUrl ? (
                                        <div className="flex items-center gap-1 shrink-0">
                                          <a href={d.fileDataUrl} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso" title="Lihat dokumen">
                                            <ExternalLink className="size-3.5" />
                                          </a>
                                          <a href={d.fileDataUrl} download={d.fileName} className="p-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso" title="Unduh dokumen">
                                            <Download className="size-3.5" />
                                          </a>
                                        </div>
                                      ) : (
                                        <span className="text-[10px] text-warmmuted">file lama</span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}

                    {editingId === t.id && (
                      <tr className="bg-sandstone/40">
                        <td colSpan={5} className="p-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                              <label className="font-bold text-espresso block mb-1">Konsumen (lead)</label>
                              <CustomDropdown
                                ariaLabel="Edit Konsumen (lead)"
                                value={editLeadId}
                                onChange={setEditLeadId}
                                variant="compact"
                                options={[
                                  { value: '', label: 'Tanpa tautan konsumen' },
                                  ...leads.map((lead) => ({ value: lead.id, label: lead.full_name })),
                                ]}
                              />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">Unit</label>
                              <CustomDropdown
                                ariaLabel="Edit Unit"
                                value={editUnitQuery}
                                onChange={handleEditUnitQueryChange}
                                variant="compact"
                                placeholder="Pilih unit..."
                                options={[
                                  { value: '', label: 'Pilih unit...' },
                                  ...units.map((u) => ({
                                    value: u.unitCode,
                                    label: u.cluster ? `${u.cluster} · ${u.unitCode}` : u.unitCode,
                                  })),
                                ]}
                              />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">Nama Penghuni</label>
                              <input type="text" value={editResidentName} onChange={(e) => setEditResidentName(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso" />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">WA Penghuni</label>
                              <input type="text" value={editResidentPhone} onChange={(e) => setEditResidentPhone(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso" />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">Teknisi</label>
                              <input type="text" value={editTechnician} onChange={(e) => setEditTechnician(e.target.value)} placeholder="Nama teknisi..." className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso" />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">Kategori</label>
                              <CustomDropdown
                                ariaLabel="Edit Kategori"
                                value={editCategory}
                                onChange={(val) => setEditCategory(val as ComplaintTicket['category'])}
                                variant="compact"
                                options={[
                                  { value: 'KEBOCORAN_ATAP', label: 'Kebocoran Genteng / Plafon' },
                                  { value: 'RETAK_DINDING', label: 'Retak Rambut Dinding' },
                                  { value: 'KELISTRIKAN', label: 'Kelistrikan / Saklar / MCB' },
                                  { value: 'PIPA_AIR', label: 'Pipa Air / Sanitair / Kran' },
                                  { value: 'PINTU_JENDELA', label: 'Pintu / Jendela Aluminium' },
                                  { value: 'KERAMIK', label: 'Keramik Kopong / Nat Terkelupas' },
                                ]}
                              />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">Jenis Klaim</label>
                              <CustomDropdown
                                ariaLabel="Edit Jenis Klaim"
                                value={editClaimType}
                                onChange={(val) => setEditClaimType(val as ClaimType)}
                                variant="compact"
                                options={[
                                  { value: 'GARANSI', label: 'Klaim Garansi' },
                                  { value: 'PERBAIKAN_BERBAYAR', label: 'Perbaikan Berbayar' },
                                ]}
                              />
                            </div>
                            <div>
                              <label className="font-bold text-espresso block mb-1">Status</label>
                              <CustomDropdown
                                ariaLabel="Edit Status"
                                value={editStatus}
                                onChange={(val) => setEditStatus(val as ComplaintTicket['status'])}
                                variant="compact"
                                options={[
                                  { value: 'TIKET_BARU', label: 'Tiket Baru' },
                                  { value: 'SURVEI_TEKNISI', label: 'Survei Teknisi' },
                                  { value: 'DALAM_PERBAIKAN', label: 'Dalam Perbaikan' },
                                  { value: 'SELESAI_BAST', label: 'Selesai & BAST' },
                                ]}
                              />
                            </div>
                            <div className="sm:col-span-2 lg:col-span-4">
                              <label className="font-bold text-espresso block mb-1">Deskripsi Keluhan</label>
                              <input type="text" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-warmborder bg-white text-espresso" />
                            </div>
                            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-1">
                              <button type="button" onClick={() => setEditingId(null)} className="h-8 px-3 rounded-lg border border-warmborder bg-white text-espresso font-bold cursor-pointer">Batal</button>
                              <button type="button" onClick={() => void handleSaveEditTicket(t.id)} className="h-8 px-4 rounded-lg bg-olive text-white font-bold cursor-pointer">Simpan Perubahan</button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-espresso text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg border border-white/10 animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
