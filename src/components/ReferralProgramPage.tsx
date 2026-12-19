import React, { useCallback, useEffect, useState } from 'react';
import {
  Share2,
  Copy,
  Users,
  CheckCircle2,
  Plus,
  Search,
  Building2,
  Calendar,
  Check,
  Settings2,
  Sliders,
  ShieldCheck,
  Clock,
  Briefcase,
  Edit3,
  Trash2,
  ReceiptText,
} from 'lucide-react';
import { buildShortTrackLink, maskLeadPiiForPartner } from '../lib/creator/creator-desk-store';
import { loadAuthSession, saveAuthSession } from '../lib/auth/dummy-accounts';
import {
  DEFAULT_PARTNER_CONFIG,
  type PartnerSchemeCustomConfig,
} from '../lib/foundations/partner-scheme-config';
import { loadUnitsForProject, saveSelectedProjectId } from '../lib/projects/projects-data';
import { PartnerWalletSection } from './creator/PartnerWalletSection';
import { CustomDropdown } from './ui/CustomDropdown';

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

export interface ReferralLeadRecord {
  id: string;
  advocateName: string;
  advocatePhone: string;
  advocateType: 'KONSUMEN_PEMILIK' | 'AGENT_EXTERNAL' | 'KARYAWAN';
  referredFriendName: string;
  referredFriendPhone: string;
  unitInterest: string;
  status: 'TERDAFTAR' | 'SURVEI_LOKASI' | 'BOOKING' | 'AKAD_SELESAI' | 'BATAL';
  rewardAmount: number;
  rewardStatus: 'PENDING_AKAD' | 'SIAP_CAIR' | 'SUDAH_DITRANSFER';
  registeredAt: string;
  partnerRole?: 'REFERRAL_PARTNER' | 'SALES_PARTNER';
  leadResponseMinutes?: number;
  slaBreach?: boolean;
  pipelineStage?: string;
  bantTotal?: number;
  grade?: string;
  fromPipeline?: boolean;
}

interface ReferralProgramPageProps {
  projectName?: string;
  projectId?: string;
  userRole?: string;
  userName?: string;
  userPhone?: string;
  userEmail?: string;
  onOpenPricelist?: () => void;
  onSelectProject?: (projectId: string, tenantId?: string) => void;
}

function buildPartnerReferralCode(email: string, name: string, role?: string): string {
  const cleanEmail = email.trim().toLowerCase();
  const seed = cleanEmail || name.trim().toLowerCase() || role || 'mitra';
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hashHex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  const baseSource = (name || cleanEmail.split('@')[0] || 'MITRA')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const prefix = (baseSource || 'MITRA').slice(0, 6);
  const suffix =
    role === 'REFERRAL_PARTNER'
      ? 'RP'
      : role === 'SALES_PARTNER'
      ? 'SP'
      : role === 'SE'
      ? 'SE'
      : 'MT';
  return `${prefix}-${hashHex}-${suffix}`;
}

const formatNominalId = (val: number): string =>
  Number.isFinite(val) ? Math.max(0, Math.round(val)).toLocaleString('id-ID') : '0';

const parseNominalId = (raw: string): number => {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
};

export const ReferralProgramPage: React.FC<ReferralProgramPageProps> = ({
  projectName = 'The Park Townhouse Sukoharjo',
  projectId = 'the-park-sukoharjo',
  userRole,
  userName,
  userPhone,
  userEmail,
  onOpenPricelist,
  onSelectProject,
}) => {
  const authSession = loadAuthSession();
  const loggedInPartnerName = (userName || authSession?.name || '').trim();
  const loggedInPartnerEmail = (userEmail || authSession?.email || '').trim().toLowerCase();
  const loggedInPartnerPhone = (userPhone || (authSession as any)?.phone || (authSession as any)?.noWa || '').trim();
  const [referrals, setReferrals] = useState<ReferralLeadRecord[]>([]);

  // Kustomisasi Skema Mitra (DB PostgreSQL)
  const [partnerConfig, setPartnerConfig] = useState<PartnerSchemeCustomConfig>({
    ...DEFAULT_PARTNER_CONFIG,
    projectId,
    projectName,
  });

  const isExternalPartner = userRole === 'REFERRAL_PARTNER' || userRole === 'SALES_PARTNER';
  const [totalLinkClicks, setTotalLinkClicks] = useState(0);
  const [rosterPartners, setRosterPartners] = useState<Array<{
    email: string;
    name: string;
    role: string;
    phone?: string | null;
    supervisor_se_email?: string | null;
    supervisor_se_name?: string | null;
    total_leads: number;
    active_leads: number;
    closed_leads: number;
    total_reward_idr: number;
  }>>([]);
  const [rosterSupervisors, setRosterSupervisors] = useState<Array<{
    email: string;
    name: string;
    phone?: string | null;
    team_code?: string | null;
    tenant_id?: string | null;
  }>>([]);
  const [rosterTenantId, setRosterTenantId] = useState<string>('');
  const [rosterScope, setRosterScope] = useState<'ALL' | 'MINE'>('ALL');
  const [assignedSupervisor, setAssignedSupervisor] = useState<{
    supervisor_se_email?: string | null;
    supervisor_se_name?: string | null;
    supervisor_se_phone?: string | null;
  } | null>(null);
  const [seTeamCode, setSeTeamCode] = useState<string>('');
  const [seCodeInput, setSeCodeInput] = useState<string>('');
  const [linkingSeCode, setLinkingSeCode] = useState(false);
  const [marketplaceTenants, setMarketplaceTenants] = useState<Array<{
    tenant_id: string;
    company_name: string;
    status: string;
    projects: Array<{ project_id: string; project_name: string; unit_count: number }>;
    supervisors: Array<{ email: string; name: string; team_code?: string | null }>;
  }>>([]);
  const [currentTenantId, setCurrentTenantId] = useState<string>('');
  const [switchingTenantId, setSwitchingTenantId] = useState<string | null>(null);
  const [allSmartLinks, setAllSmartLinks] = useState<Array<{
    project_id?: string;
    short_code?: string;
    creator_code?: string;
    click_count?: number;
  }>>([]);
  const [copiedProjectKey, setCopiedProjectKey] = useState<string | null>(null);

  const partnerSlug = buildPartnerReferralCode(loggedInPartnerEmail, loggedInPartnerName, userRole);

  const loadReferralData = useCallback(async () => {
    try {
      const headers = getAuthHeaders();
      const [refRes, cfgRes, linkRes, rosterRes, marketRes] = await Promise.all([
        fetch(`/api/referrals?projectId=${encodeURIComponent(projectId)}`, {
          credentials: 'include',
          headers,
        }),
        fetch(`/api/partner-config?projectId=${encodeURIComponent(projectId)}`, {
          credentials: 'include',
          headers,
        }),
        fetch(`/api/smart-links?projectId=${encodeURIComponent(projectId)}`, {
          credentials: 'include',
          headers,
        }),
        fetch('/api/partners/roster', {
          credentials: 'include',
          headers,
        }),
        isExternalPartner
          ? fetch('/api/partners/marketplace-tenants', {
              credentials: 'include',
              headers,
            })
          : Promise.resolve(null),
      ]);
      if (refRes.ok) {
        const rJson = await refRes.json();
        const rows = Array.isArray(rJson.referrals) ? rJson.referrals : [];
        const mappedRows = rows.map((r: any) => ({
            id: String(r.id),
            advocateName: String(r.advocate_name),
            advocatePhone: String(r.advocate_phone || ''),
            advocateType: (r.advocate_type || 'KONSUMEN_PEMILIK') as ReferralLeadRecord['advocateType'],
            referredFriendName: String(r.referred_friend_name),
            referredFriendPhone: String(r.referred_friend_phone || ''),
            unitInterest: String(r.unit_interest || ''),
            status: (r.status || 'TERDAFTAR') as ReferralLeadRecord['status'],
            rewardAmount: Number(r.reward_amount || 0),
            rewardStatus: (r.reward_status || 'PENDING_AKAD') as ReferralLeadRecord['rewardStatus'],
            registeredAt: r.registered_at ? String(r.registered_at).slice(0, 10) : '-',
            partnerRole: (r.partner_role || 'REFERRAL_PARTNER') as 'REFERRAL_PARTNER' | 'SALES_PARTNER',
            leadResponseMinutes:
              r.effective_response_minutes !== null && r.effective_response_minutes !== undefined
                ? Number(r.effective_response_minutes)
                : r.lead_response_minutes !== null && r.lead_response_minutes !== undefined
                  ? Number(r.lead_response_minutes)
                  : undefined,
            slaBreach: Boolean(r.effective_sla_breach ?? r.sla_breach),
            pipelineStage: r.pipeline_stage ? String(r.pipeline_stage) : undefined,
            bantTotal: r.bant_total !== null && r.bant_total !== undefined ? Number(r.bant_total) : undefined,
            grade: r.grade ? String(r.grade) : undefined,
            fromPipeline: Boolean(r.from_pipeline),
          }));
        setReferrals(mappedRows);
        if (!isExternalPartner) {
          const hasRef = mappedRows.some((r: any) => r.partnerRole !== 'SALES_PARTNER');
          const hasSp = mappedRows.some((r: any) => r.partnerRole === 'SALES_PARTNER');
          setActivePartnerTab((prev) => {
            if (prev === 'REFERRAL_PARTNER' && !hasRef && hasSp) return 'SALES_PARTNER';
            if (prev === 'SALES_PARTNER' && !hasSp && hasRef) return 'REFERRAL_PARTNER';
            return prev;
          });
        }
      }
      if (cfgRes.ok) {
        const cJson = await cfgRes.json();
        // Abaikan config rusak (JSON string berlapis / peta karakter {"0":..}) agar tidak ditulis balik.
        let parsedCfg: any = cJson.config;
        for (let i = 0; i < 3 && typeof parsedCfg === 'string'; i++) {
          try {
            parsedCfg = JSON.parse(parsedCfg);
          } catch {
            parsedCfg = null;
            break;
          }
        }
        const isPlainCfg =
          parsedCfg &&
          typeof parsedCfg === 'object' &&
          !Array.isArray(parsedCfg) &&
          !Object.keys(parsedCfg).some((k) => /^\d+$/.test(k));
        if (isPlainCfg) {
          setPartnerConfig({ ...DEFAULT_PARTNER_CONFIG, ...parsedCfg, projectId, projectName });
        }
        setPendingSchemeApprovals(Array.isArray(cJson.pending) ? cJson.pending : []);
      }
      if (linkRes.ok) {
        const lJson = await linkRes.json();
        const links = Array.isArray(lJson.links) ? lJson.links : [];
        const matched = links.filter((l: any) => String(l.creator_code || '').toUpperCase() === partnerSlug);
        setAllSmartLinks(matched);
        const activeMatched = matched.filter((l: any) => String(l.project_id || '') === projectId);
        const sumClicks = activeMatched.reduce((acc: number, l: any) => acc + Number(l.click_count || 0), 0);
        setTotalLinkClicks(sumClicks);
        if (activeMatched[0]?.short_code) {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://developerproperti.giivepro.com';
          setShortCodeUrl(buildShortTrackLink(origin, String(activeMatched[0].short_code)));
        } else {
          setShortCodeUrl(null);
        }
      }
      if (rosterRes.ok) {
        const roJson = await rosterRes.json();
        setRosterPartners(Array.isArray(roJson.partners) ? roJson.partners : []);
        setRosterSupervisors(Array.isArray(roJson.supervisors) ? roJson.supervisors : []);
        setAssignedSupervisor(roJson.supervisor || null);
        if (roJson.tenantId) setRosterTenantId(String(roJson.tenantId));
        if (roJson.seTeamCode) setSeTeamCode(String(roJson.seTeamCode));
      }
      if (marketRes && marketRes.ok) {
        const mJson = await marketRes.json();
        setMarketplaceTenants(Array.isArray(mJson.tenants) ? mJson.tenants : []);
        if (mJson.currentTenantId) setCurrentTenantId(String(mJson.currentTenantId));
      }
    } catch {
      /* abaikan error jaringan sementara */
    }
  }, [projectId, projectName, partnerSlug]);

  useEffect(() => {
    loadReferralData();
  }, [loadReferralData]);

  const [activePartnerTab, setActivePartnerTab] = useState<'REFERRAL_PARTNER' | 'SALES_PARTNER'>(() => {
    if (userRole === 'SALES_PARTNER') return 'SALES_PARTNER';
    return 'REFERRAL_PARTNER';
  });
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [pendingSchemeApprovals, setPendingSchemeApprovals] = useState<Array<{
    id: string;
    requested_by: string;
    created_at: string;
    payload_json?: { config?: { referralPartner?: { defaultAmount?: number }; salesPartner?: { commissionPercent?: number } } };
  }>>([]);
  const canApproveScheme = ['ADMIN', 'DIREKSI', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(String(userRole || ''));
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Form states
  const [advocateName, setAdvocateName] = useState(() => loggedInPartnerName);
  const [advocatePhone, setAdvocatePhone] = useState(() => loggedInPartnerPhone);
  const [advocateType, setAdvocateType] = useState<ReferralLeadRecord['advocateType']>(() =>
    userRole === 'SALES_PARTNER' ? 'AGENT_EXTERNAL' : 'KONSUMEN_PEMILIK'
  );
  const [partnerRoleInput, setPartnerRoleInput] = useState<'REFERRAL_PARTNER' | 'SALES_PARTNER'>(() =>
    userRole === 'SALES_PARTNER' ? 'SALES_PARTNER' : 'REFERRAL_PARTNER'
  );
  const [friendName, setFriendName] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [unitInterest, setUnitInterest] = useState('');
  const [domicile, setDomicile] = useState('');
  const [leadSource, setLeadSource] = useState('Manual');
  const [contentCode, setContentCode] = useState('');
  const [paymentScheme, setPaymentScheme] = useState('KPR');
  const [bantB, setBantB] = useState(2);
  const [bantA, setBantA] = useState(2);
  const [bantN, setBantN] = useState(2);
  const [bantT, setBantT] = useState(1);
  const [salesNotes, setSalesNotes] = useState('');
  const [submittingLead, setSubmittingLead] = useState(false);

  // Edit inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAdvocateName, setEditAdvocateName] = useState('');
  const [editAdvocatePhone, setEditAdvocatePhone] = useState('');
  const [editFriendName, setEditFriendName] = useState('');
  const [editFriendPhone, setEditFriendPhone] = useState('');
  const [editUnitInterest, setEditUnitInterest] = useState('');
  const [editStatus, setEditStatus] = useState<ReferralLeadRecord['status']>('TERDAFTAR');
  const [editRewardAmount, setEditRewardAmount] = useState(5000000);
  const [editRewardStatus, setEditRewardStatus] = useState<ReferralLeadRecord['rewardStatus']>('PENDING_AKAD');

  const [shortCodeUrl, setShortCodeUrl] = useState<string | null>(null);
  const [creatingShortLink, setCreatingShortLink] = useState(false);
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://developerproperti.giivepro.com';

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleDecideScheme = async (approvalId: string, action: 'approve' | 'reject') => {
    const res = await fetch(`/api/approvals/${action}`, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({ approvalId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      showToastMsg(json.error || 'Gagal memproses persetujuan skema');
      return;
    }
    showToastMsg(action === 'approve' ? 'Skema mitra disetujui & diterapkan' : 'Pengajuan skema ditolak');
    await loadReferralData();
  };

  const ensureProjectTrackingUrl = async (targetProjId: string): Promise<string> => {
    const existing = allSmartLinks.find(
      (l) => String(l.project_id || '') === targetProjId && String(l.creator_code || '').toUpperCase() === partnerSlug
    );
    if (existing?.short_code) {
      return buildShortTrackLink(currentOrigin, String(existing.short_code));
    }
    const targetUrl = `${currentOrigin}/p/${encodeURIComponent(targetProjId)}?k=${encodeURIComponent(partnerSlug)}&p=keluarga`;
    const cleanProjSlug = targetProjId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12).toLowerCase();
    const deterministicShort = `${partnerSlug.toLowerCase()}-${cleanProjSlug}`;
    setCreatingShortLink(true);
    try {
      const res = await fetch('/api/smart-links', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId: targetProjId,
          partnerRole: userRole === 'SALES_PARTNER' ? 'SALES_PARTNER' : 'REFERRAL_PARTNER',
          creatorCode: partnerSlug,
          shortCode: deterministicShort,
          personaCode: 'keluarga',
          targetUrl,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.link?.short_code) {
        const shortUrl = buildShortTrackLink(currentOrigin, String(json.link.short_code));
        setAllSmartLinks((prev) => [json.link, ...prev.filter((x) => x.short_code !== json.link.short_code)]);
        if (targetProjId === projectId) setShortCodeUrl(shortUrl);
        return shortUrl;
      }
    } catch {
      /* fallback ke targetUrl */
    } finally {
      setCreatingShortLink(false);
    }
    return targetUrl;
  };

  const ensureTrackingUrl = async (): Promise<string> => {
    if (shortCodeUrl) return shortCodeUrl;
    return ensureProjectTrackingUrl(projectId);
  };

  const handleCopyProjectLink = async (targetProjId: string, targetProjName: string) => {
    const urlToCopy = await ensureProjectTrackingUrl(targetProjId);
    navigator.clipboard?.writeText(urlToCopy);
    setCopiedProjectKey(targetProjId);
    setTimeout(() => setCopiedProjectKey(null), 2000);
    showToastMsg(`Link referral ${targetProjName} (${partnerSlug}) disalin`);
  };

  const handleShareProjectWa = async (targetProjId: string, targetProjName: string) => {
    const urlToShare = await ensureProjectTrackingUrl(targetProjId);
    const text = encodeURIComponent(
      `Halo! Dapatkan info eksklusif & penawaran perdana unit di ${targetProjName} melalui tautan resmi ini: ${urlToShare}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleCopyLink = async () => {
    const urlToCopy = await ensureTrackingUrl();
    navigator.clipboard?.writeText(urlToCopy);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
    showToastMsg('Tautan referral pelacakan disalin');
  };

  const handleShareWa = async () => {
    const urlToShare = await ensureTrackingUrl();
    const text = encodeURIComponent(
      `Halo! Dapatkan info eksklusif & penawaran perdana unit di ${projectName} melalui tautan resmi ini: ${urlToShare}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleAddReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveAdvocateName = isExternalPartner ? (loggedInPartnerName || advocateName.trim()) : advocateName.trim();
    const effectiveAdvocatePhone = isExternalPartner ? (loggedInPartnerPhone || advocatePhone.trim()) : advocatePhone.trim();
    const effectivePartnerRole = isExternalPartner
      ? (userRole === 'SALES_PARTNER' ? 'SALES_PARTNER' : 'REFERRAL_PARTNER')
      : partnerRoleInput;
    const effectiveAdvocateType = isExternalPartner
      ? (userRole === 'SALES_PARTNER' ? 'AGENT_EXTERNAL' : 'KONSUMEN_PEMILIK')
      : advocateType;

    if (!effectiveAdvocateName || !friendName.trim()) {
      showToastMsg('Nama calon pembeli wajib diisi');
      return;
    }

    if (userRole === 'SALES_PARTNER' && (!friendPhone.trim() || !domicile.trim() || !salesNotes.trim())) {
      showToastMsg('Nomor WhatsApp, Domisili, dan Catatan Kebutuhan wajib diisi');
      return;
    }

    const projectUnits = loadUnitsForProject(projectId);
    const matchedUnit = projectUnits.find(
      (u) => `${u.cluster} — ${u.namaUnit} (${u.tipeUnit})` === unitInterest.trim()
    );
    const baseUnitPrice = Number(matchedUnit?.hargaCashKeras || 500000000);
    const referralPercent =
      partnerConfig.referralPartner.feeType === 'PERCENTAGE'
        ? partnerConfig.referralPartner.defaultAmount
        : partnerConfig.salesPartner.commissionPercent;
    const rewardCalculated =
      effectivePartnerRole === 'SALES_PARTNER'
        ? Math.round(baseUnitPrice * (partnerConfig.salesPartner.commissionPercent / 100))
        : partnerConfig.referralPartner.feeType === 'PERCENTAGE'
          ? Math.round(baseUnitPrice * (referralPercent / 100))
          : partnerConfig.referralPartner.defaultAmount;

    setSubmittingLead(true);
    try {
      if (userRole === 'SALES_PARTNER') {
        const resPipeline = await fetch('/api/pipeline/leads', {
          method: 'POST',
          credentials: 'include',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            fullName: friendName.trim(),
            phoneWa: friendPhone.trim(),
            domicile: domicile.trim(),
            source: leadSource,
            contentCode: contentCode.trim(),
            stage: 'LEAD_BARU',
            unitInterest: unitInterest.trim() || projectName,
            paymentScheme,
            bantB,
            bantA,
            bantN,
            bantT,
            salesNotes: salesNotes.trim(),
            reanalyze: true,
          }),
        });
        const jsonPipeline = await resPipeline.json();
        if (!resPipeline.ok || !jsonPipeline.ok) {
          showToastMsg(jsonPipeline.error || 'Gagal menyimpan lead ke Pipeline.');
          return;
        }
      }

      const res = await fetch('/api/referrals', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          advocateName: effectiveAdvocateName,
          advocatePhone: effectiveAdvocatePhone,
          advocateType: effectiveAdvocateType,
          partnerRole: effectivePartnerRole,
          referredFriendName: friendName.trim(),
          referredFriendPhone: friendPhone.trim(),
          unitInterest: unitInterest.trim() || projectName,
          rewardAmount: rewardCalculated,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        await loadReferralData();
        if (!isExternalPartner) {
          setActivePartnerTab(effectivePartnerRole);
          setAdvocateName('');
          setAdvocatePhone('');
        }
        setFriendName('');
        setFriendPhone('');
        setUnitInterest('');
        setDomicile('');
        setLeadSource('Manual');
        setContentCode('');
        setPaymentScheme('KPR');
        setBantB(2);
        setBantA(2);
        setBantN(2);
        setBantT(1);
        setSalesNotes('');
        setShowAddForm(false);
        showToastMsg(
          userRole === 'SALES_PARTNER'
            ? 'Lead mitra tersimpan, dianalisis AI, dan masuk ke Pipeline Follow-up.'
            : `Data ${effectivePartnerRole === 'SALES_PARTNER' ? 'Sales Partner' : 'Referral'} tersimpan & masuk antrean lead.`
        );
      } else {
        showToastMsg(json.error || 'Gagal menyimpan data referral.');
      }
    } catch {
      showToastMsg('Gagal menghubungi server.');
    } finally {
      setSubmittingLead(false);
    }
  };

  const startEditReferral = (item: ReferralLeadRecord) => {
    setEditingId(item.id);
    setEditAdvocateName(item.advocateName);
    setEditAdvocatePhone(item.advocatePhone);
    setEditFriendName(item.referredFriendName);
    setEditFriendPhone(item.referredFriendPhone);
    setEditUnitInterest(item.unitInterest);
    setEditStatus(item.status);
    setEditRewardAmount(item.rewardAmount);
    setEditRewardStatus(item.rewardStatus);
  };

  const handleSaveEditReferral = async (id: string) => {
    if (!editAdvocateName.trim() || !editFriendName.trim()) {
      showToastMsg('Nama pengirim dan nama calon pembeli wajib diisi.');
      return;
    }
    try {
      const res = await fetch('/api/referrals', {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id,
          advocateName: editAdvocateName.trim(),
          advocatePhone: editAdvocatePhone.trim(),
          referredFriendName: editFriendName.trim(),
          referredFriendPhone: editFriendPhone.trim(),
          unitInterest: editUnitInterest.trim(),
          status: editStatus,
          rewardAmount: editRewardAmount,
          rewardStatus: editRewardStatus,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        await loadReferralData();
        setEditingId(null);
        showToastMsg('Data referral berhasil diperbarui.');
      } else {
        showToastMsg(json.error || 'Gagal memperbarui referral.');
      }
    } catch {
      showToastMsg('Gagal menghubungi server.');
    }
  };

  const handleDeleteReferral = async (item: ReferralLeadRecord) => {
    if (!window.confirm(`Hapus data referral "${item.referredFriendName}" dari ${item.advocateName}?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/referrals?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setReferrals((prev) => prev.filter((r) => r.id !== item.id));
        showToastMsg(`Referral ${item.referredFriendName} dihapus.`);
      } else {
        showToastMsg(json.error || 'Gagal menghapus referral.');
      }
    } catch {
      showToastMsg('Gagal menghubungi server.');
    }
  };

  const filteredReferrals = referrals.filter((item) => {
    const matchSearch =
      item.advocateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.referredFriendName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.unitInterest.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = filterStatus === 'ALL' || item.status === filterStatus;
    const matchTab =
      activePartnerTab === 'SALES_PARTNER'
        ? item.partnerRole === 'SALES_PARTNER'
        : item.partnerRole !== 'SALES_PARTNER';
    return matchSearch && matchStatus && matchTab;
  });

  const totalRewardsDisbursed = referrals
    .filter((r) => r.rewardStatus === 'SUDAH_DITRANSFER')
    .reduce((acc, curr) => acc + curr.rewardAmount, 0);

  const readyToDisburseCount = referrals.filter((r) => r.rewardStatus === 'SIAP_CAIR').length;
  const closedCount = referrals.filter((r) => r.status === 'AKAD_SELESAI').length;

  const referralPartnerCount = referrals.filter((r) => r.partnerRole !== 'SALES_PARTNER').length;
  const salesPartnerCount = referrals.filter((r) => r.partnerRole === 'SALES_PARTNER').length;

  return (
    <div className="space-y-6 pb-20 md:pb-8 text-sm">
      {/* Quiet Chrome Header */}
      <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="size-11 sm:size-12 rounded-xl bg-sandstone border border-warmborder text-espresso flex items-center justify-center shrink-0">
              <Share2 className="size-5 text-terracotta" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-espresso">
                  Program Mitra &amp; Rekanan Penjualan
                </h1>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-sandstone text-espresso/85 border border-warmborder">
                  Referral: {partnerConfig.referralPartner.feeType === 'PERCENTAGE' ? `${partnerConfig.referralPartner.defaultAmount}%` : `Rp ${(partnerConfig.referralPartner.defaultAmount / 1000000).toFixed(1)}Jt`} &middot; Sales Partner: {partnerConfig.salesPartner.commissionPercent}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-warmmuted mt-0.5">
                {projectName} &middot; Referral Partner &amp; Sales Partner Eksternal
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {['SUPERADMIN', 'SUPERADMIN_IT'].includes(String(userRole || '')) && (
              <button
                type="button"
                onClick={() => setShowConfigModal(true)}
                className="h-10 px-3.5 rounded-lg border border-warmborder bg-white hover:bg-sandstone text-espresso text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer flex-1 sm:flex-initial"
              >
                <Settings2 className="size-4 text-terracotta shrink-0" />
                <span>Kustomisasi Skema</span>
              </button>
            )}
            {userRole !== 'SE' && (
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="h-10 px-4 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Plus className="size-4 shrink-0" />
                <span>{showAddForm ? 'Tutup Form' : 'Input Lead Mitra'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Dual Tab Navigator: Hanya Referral Partner & Sales Partner */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-warmborder/60">
          <div className="flex items-center gap-1.5 p-1 bg-sandstone/60 border border-warmborder rounded-xl overflow-x-auto no-scrollbar max-w-full w-full lg:w-auto">
            {(!isExternalPartner || userRole === 'REFERRAL_PARTNER') && (
              <button
                type="button"
                onClick={() => setActivePartnerTab('REFERRAL_PARTNER')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activePartnerTab === 'REFERRAL_PARTNER'
                    ? 'bg-white text-espresso shadow-xs'
                    : 'text-warmmuted hover:text-espresso'
                }`}
              >
                <Share2 className="size-3.5 text-terracotta shrink-0" />
                <span>Referral Partner</span>
                {referralPartnerCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-sandstone text-espresso">
                    {referralPartnerCount}
                  </span>
                )}
              </button>
            )}
            {(!isExternalPartner || userRole === 'SALES_PARTNER') && (
              <button
                type="button"
                onClick={() => setActivePartnerTab('SALES_PARTNER')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activePartnerTab === 'SALES_PARTNER'
                    ? 'bg-white text-espresso shadow-xs'
                    : 'text-warmmuted hover:text-espresso'
                }`}
              >
                <Briefcase className="size-3.5 text-olive shrink-0" />
                <span>Sales Partner</span>
                {salesPartnerCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-sandstone text-espresso">
                    {salesPartnerCount}
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-warmmuted">
            {isExternalPartner && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full bg-sandstone border border-warmborder text-espresso text-xs font-medium">
                  SE Pembina:{' '}
                  <strong>{assignedSupervisor?.supervisor_se_name || 'Belum ditautkan'}</strong>
                </span>
                {assignedSupervisor?.supervisor_se_email && (
                  <button
                    type="button"
                    disabled={linkingSeCode}
                    onClick={async () => {
                      const ok = window.confirm(
                        `Peringatan: Anda akan memutus tautan dengan SE Pembina ${assignedSupervisor.supervisor_se_name || assignedSupervisor.supervisor_se_email}.\n\nLead yang sudah terlanjur masuk sebelumnya akan TETAP ditangani oleh SE lama. Lanjutkan?`
                      );
                      if (!ok) return;
                      setLinkingSeCode(true);
                      try {
                        const res = await fetch('/api/partners/unlink-se', {
                          method: 'POST',
                          credentials: 'include',
                          headers: getAuthHeaders(),
                          body: JSON.stringify({}),
                        });
                        const json = await res.json();
                        if (res.ok && json.ok) {
                          showToastMsg(json.message || 'Tautan SE Pembina berhasil dilepas.');
                          await loadReferralData();
                        } else {
                          showToastMsg(json.error || 'Gagal melepas tautan SE.');
                        }
                      } finally {
                        setLinkingSeCode(false);
                      }
                    }}
                    className="h-7 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Lepas SE
                  </button>
                )}
                <input
                  type="text"
                  value={seCodeInput}
                  onChange={(e) => setSeCodeInput(e.target.value.toUpperCase())}
                  placeholder="Kode SE (mis. SE-A1B2C3)"
                  className="h-7 w-36 px-2 rounded-lg border border-warmborder bg-white text-xs text-espresso focus:outline-none focus:border-terracotta"
                />
                <button
                  type="button"
                  disabled={linkingSeCode || !seCodeInput.trim()}
                  onClick={async () => {
                    setLinkingSeCode(true);
                    try {
                      const res = await fetch('/api/partners/link-se-code', {
                        method: 'POST',
                        credentials: 'include',
                        headers: getAuthHeaders(),
                        body: JSON.stringify({ seCode: seCodeInput.trim() }),
                      });
                      const json = await res.json();
                      if (res.ok && json.ok) {
                        setSeCodeInput('');
                        showToastMsg(`Berhasil tertaut ke SE Pembina: ${json.supervisor?.supervisor_se_name}`);
                        await loadReferralData();
                      } else {
                        showToastMsg(json.error || 'Kode SE tidak valid.');
                      }
                    } finally {
                      setLinkingSeCode(false);
                    }
                  }}
                  className="h-7 px-2.5 rounded-lg bg-espresso text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {linkingSeCode ? '...' : 'Tautkan SE'}
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-olive shrink-0" />
              <span>Anti-Konflik: Inhouse Protected ({partnerConfig.antiConflictGuard.inhouseProtectionWindowDays} hari)</span>
            </div>
          </div>
        </div>

        {/* Calm Link Bar (Proyek Aktif) */}
        <div className="pt-3 border-t border-warmborder/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
            <span className="text-warmmuted text-xs sm:text-sm shrink-0 font-medium">
              Kode Referral Anda: <strong className="font-mono text-espresso">{partnerSlug}</strong>
            </span>
            <span className="text-warmmuted text-xs shrink-0">
              &middot; Proyek aktif: <strong className="text-espresso">{projectName}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-olive/10 text-olive border border-olive/25 text-xs font-semibold tabular-nums shrink-0">
              {totalLinkClicks} Klik Tercatat
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              disabled={creatingShortLink}
              onClick={() => void handleCopyLink()}
              className="h-9 px-4 rounded-lg bg-espresso hover:bg-espresso/90 text-white font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 flex-1 sm:flex-initial"
            >
              {isCopied ? <Check className="size-4 text-olive shrink-0" /> : <Copy className="size-4 shrink-0" />}
              <span>{creatingShortLink ? 'Menyiapkan...' : isCopied ? 'Link Tersalin' : 'Salin Link Proyek Aktif'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShareWa()}
              className="h-9 px-3.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors flex-1 sm:flex-initial"
            >
              <span>Bagikan via WhatsApp</span>
            </button>
            {onOpenPricelist && (
              <button
                type="button"
                onClick={onOpenPricelist}
                className="h-9 px-3.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-terracotta border border-amber-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors flex-1 sm:flex-initial"
              >
                <ReceiptText className="size-4 shrink-0" />
                <span>Pricelist Proyek</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Daftar Developer / Tenant & List Proyek Tersedia (tanpa dropdown, link referral per proyek) */}
      {isExternalPartner && marketplaceTenants.length > 0 && (
        <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-espresso flex items-center gap-2">
                <Building2 className="size-4 text-terracotta shrink-0" />
                <span>Daftar Developer &amp; Link Referral per Proyek</span>
              </h2>
              <p className="text-xs text-warmmuted">
                Setiap proyek memiliki link referral sendiri atas kode akun Anda (<strong className="font-mono text-espresso">{partnerSlug}</strong>). Pilih proyek untuk menyesuaikan <strong>Brosur &amp; Materi Promo</strong>, <strong>Pricelist Proyek</strong>, serta <strong>99 Keunggulan Unit</strong>.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-sandstone border border-warmborder text-xs font-semibold text-espresso">
              {marketplaceTenants.length} Developer Aktif
            </span>
          </div>
          <div className="space-y-4">
            {marketplaceTenants.map((t) => {
              const isCurrent = t.tenant_id === currentTenantId;
              const projects = Array.isArray(t.projects) ? t.projects : [];
              const supervisors = Array.isArray(t.supervisors) ? t.supervisors : [];
              return (
                <div
                  key={t.tenant_id}
                  className={`p-3.5 rounded-xl border flex flex-col gap-2.5 ${
                    isCurrent
                      ? 'border-terracotta/40 bg-terracotta/5'
                      : 'border-warmborder bg-sandstone/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-espresso truncate">{t.company_name}</div>
                      <div className="text-[11px] font-mono text-warmmuted truncate">{t.tenant_id}</div>
                    </div>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-md bg-olive/15 text-olive border border-olive/30 text-[10px] font-semibold shrink-0">
                        Developer Aktif
                      </span>
                    )}
                  </div>
                  {supervisors.length > 0 && (
                    <div className="text-[11px] text-warmmuted truncate">
                      SE Pembina: <strong className="text-espresso">{supervisors.map((s) => s.name).join(', ')}</strong>
                    </div>
                  )}
                  <div className="space-y-2 pt-2 border-t border-warmborder/50">
                    <span className="text-[11px] font-semibold text-warmmuted block">
                      Daftar Proyek ({projects.length})
                    </span>
                    {projects.length === 0 ? (
                      <div className="text-[11px] text-warmmuted italic">Belum ada proyek terdaftar</div>
                    ) : (
                      <div className="space-y-2">
                        {projects.map((pr) => {
                          const isProjActive = isCurrent && pr.project_id === projectId;
                          const projLinks = allSmartLinks.filter(
                            (l) =>
                              String(l.project_id || '') === pr.project_id &&
                              String(l.creator_code || '').toUpperCase() === partnerSlug
                          );
                          const projClicks = projLinks.reduce((acc, l) => acc + Number(l.click_count || 0), 0);
                          const isProjCopied = copiedProjectKey === pr.project_id;
                          return (
                            <div
                              key={pr.project_id}
                              className={`p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                isProjActive
                                  ? 'bg-white border-olive/40 shadow-2xs'
                                  : 'bg-white/80 border-warmborder'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-espresso truncate">{pr.project_name}</span>
                                  <span className="text-[10px] text-warmmuted">({pr.unit_count} unit)</span>
                                  {isProjActive && (
                                    <span className="px-1.5 py-0.5 rounded bg-olive/15 text-olive text-[10px] font-bold">
                                      Aktif
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-warmmuted mt-0.5 flex items-center gap-2 flex-wrap">
                                  <span>Kode: <strong className="font-mono text-espresso">{partnerSlug}</strong></span>
                                  <span>&middot;</span>
                                  <span className="font-semibold text-olive">{projClicks} Klik</span>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={creatingShortLink}
                                  onClick={() => void handleCopyProjectLink(pr.project_id, pr.project_name)}
                                  className="h-7 px-2.5 rounded-md bg-espresso hover:bg-espresso/90 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  {isProjCopied ? <Check className="size-3 text-lime-300" /> : <Copy className="size-3" />}
                                  <span>{isProjCopied ? 'Tersalin' : 'Salin Link'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleShareProjectWa(pr.project_id, pr.project_name)}
                                  className="h-7 px-2 rounded-md bg-sandstone hover:bg-warmborder text-espresso text-[11px] font-semibold cursor-pointer"
                                >
                                  WA
                                </button>
                                {isProjActive && onOpenPricelist && (
                                  <button
                                    type="button"
                                    onClick={onOpenPricelist}
                                    className="h-7 px-2.5 rounded-md bg-amber-50 hover:bg-amber-100 text-terracotta border border-amber-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                                  >
                                    <ReceiptText className="size-3" />
                                    <span>Pricelist</span>
                                  </button>
                                )}
                                {!isProjActive && (
                                  <button
                                    type="button"
                                    disabled={switchingTenantId === `${t.tenant_id}:${pr.project_id}`}
                                    onClick={async () => {
                                      setSwitchingTenantId(`${t.tenant_id}:${pr.project_id}`);
                                      try {
                                        const res = await fetch('/api/partners/switch-tenant', {
                                          method: 'POST',
                                          credentials: 'include',
                                          headers: getAuthHeaders(),
                                          body: JSON.stringify({
                                            targetTenantId: t.tenant_id,
                                            targetProjectId: pr.project_id,
                                            supervisorSeEmail: supervisors[0]?.email || '',
                                          }),
                                        });
                                        const json = await res.json();
                                        if (res.ok && json.ok) {
                                          const nextProjId = String(json.projectId || pr.project_id);
                                          const nextTenant = String(json.tenantId || t.tenant_id);
                                          saveSelectedProjectId(nextProjId);
                                          const curSession = loadAuthSession();
                                          if (curSession) {
                                            saveAuthSession({
                                              ...curSession,
                                              tenantId: nextTenant,
                                              projectId: nextProjId,
                                            });
                                          }
                                          if (nextTenant === currentTenantId && onSelectProject) {
                                            onSelectProject(nextProjId, nextTenant);
                                            showToastMsg(`Proyek aktif diubah ke ${pr.project_name} (${json.companyName}).`);
                                          } else {
                                            showToastMsg(`Proyek aktif diubah ke ${pr.project_name} (${json.companyName}). Memuat ulang...`);
                                            setTimeout(() => window.location.reload(), 500);
                                          }
                                        } else {
                                          showToastMsg(json.error || 'Gagal memilih proyek.');
                                        }
                                      } finally {
                                        setSwitchingTenantId(null);
                                      }
                                    }}
                                    className="h-7 px-2.5 rounded-md bg-terracotta hover:bg-terracotta/90 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    {switchingTenantId === `${t.tenant_id}:${pr.project_id}` ? '...' : 'Pilih Proyek'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Daftar Mitra di Bawah Pengawasan SE / Internal */}
      {!isExternalPartner && (rosterPartners.length > 0 || userRole === 'SE') && (
        <div className="bg-white border border-warmborder rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-espresso">
                {userRole === 'SE' ? 'Mitra di Bawah Pengawasan Anda (SP & Referral)' : 'Daftar Mitra & Pemetaan SE Pembina'}
              </h2>
              <p className="text-xs text-warmmuted">
                Lead yang diinput mitra otomatis masuk ke Pipeline SE pembina dan statusnya tersinkronisasi balik.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {rosterTenantId && (
                <span className="px-2.5 py-1 rounded-full bg-sandstone/70 border border-warmborder text-xs font-medium text-warmmuted">
                  Tenant: <strong className="text-espresso">{rosterTenantId}</strong>
                </span>
              )}
              {userRole === 'SE' && seTeamCode && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(seTeamCode);
                      showToastMsg(`Kode SE ${seTeamCode} disalin — bagikan ke SP / Referral baru Anda.`);
                    } catch {
                      showToastMsg(`Kode SE Anda: ${seTeamCode}`);
                    }
                  }}
                  className="px-2.5 py-1 rounded-full bg-terracotta/10 border border-terracotta/25 text-xs font-semibold text-terracotta flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="size-3" />
                  <span>Kode SE Anda: <strong>{seTeamCode}</strong></span>
                </button>
              )}
              <span className="px-2.5 py-1 rounded-full bg-sandstone border border-warmborder text-xs font-semibold text-espresso">
                {rosterPartners.length} Mitra Aktif
              </span>
            </div>
          </div>

          {/* Daftar SE Aktif di Tenant */}
          {rosterSupervisors.length > 0 && (
            <div className="p-3 rounded-xl bg-sandstone/40 border border-warmborder space-y-2">
              <div className="text-xs font-semibold text-espresso flex items-center justify-between gap-2">
                <span>Daftar SE di Tenant ({rosterTenantId || 'Aktif'})</span>
                <span className="text-[11px] font-normal text-warmmuted">{rosterSupervisors.length} SE Terdaftar</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {rosterSupervisors.map((se) => {
                  const countUnderSe = rosterPartners.filter(
                    (p) => String(p.supervisor_se_email || '').toLowerCase() === se.email.toLowerCase()
                  ).length;
                  return (
                    <div
                      key={se.email}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-warmborder text-xs flex items-center gap-2"
                    >
                      <span className="font-semibold text-espresso">{se.name}</span>
                      {se.team_code && (
                        <span className="px-1.5 py-0.5 rounded bg-sandstone text-[10px] font-mono text-espresso/85">
                          {se.team_code}
                        </span>
                      )}
                      <span className="text-[11px] text-warmmuted">({countUnderSe} mitra)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {userRole === 'SE' && rosterPartners.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setRosterScope('ALL')}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  rosterScope === 'ALL'
                    ? 'bg-espresso text-white border-espresso'
                    : 'bg-white text-espresso border-warmborder hover:bg-sandstone'
                }`}
              >
                Semua SP &amp; Referral ({rosterPartners.length})
              </button>
              <button
                type="button"
                onClick={() => setRosterScope('MINE')}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  rosterScope === 'MINE'
                    ? 'bg-espresso text-white border-espresso'
                    : 'bg-white text-espresso border-warmborder hover:bg-sandstone'
                }`}
              >
                Mitra Saya ({rosterPartners.filter((p) => String(p.supervisor_se_email || '').toLowerCase() === String(authSession?.email || '').toLowerCase()).length})
              </button>
            </div>
          )}

          {rosterPartners.length === 0 ? (
            <div className="text-xs text-warmmuted bg-sandstone/40 border border-warmborder rounded-xl p-3">
              Belum ada SP atau Referral yang terdaftar di tenant ini. Bagikan <strong>Kode SE ({seTeamCode || '-'})</strong> ke mitra baru Anda agar mereka otomatis masuk ke pengawasan Anda.
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {rosterPartners
              .filter((p) => {
                if (userRole !== 'SE' || rosterScope === 'ALL') return true;
                return String(p.supervisor_se_email || '').toLowerCase() === String(authSession?.email || '').toLowerCase();
              })
              .map((p) => (
              <div key={p.email} className="p-3 rounded-xl border border-warmborder bg-sandstone/30 flex flex-col justify-between gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-espresso truncate">{p.name}</div>
                    <div className="text-[11px] text-warmmuted truncate">{p.email}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 border ${
                    p.role === 'SALES_PARTNER'
                      ? 'bg-olive/10 text-olive border-olive/25'
                      : 'bg-terracotta/10 text-terracotta border-terracotta/25'
                  }`}>
                    {p.role === 'SALES_PARTNER' ? 'Sales Partner' : 'Referral'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-espresso/85 pt-1 border-t border-warmborder/50">
                  <span>Prospek: <strong>{p.total_leads}</strong> (Aktif: {p.active_leads})</span>
                  <span>Akad: <strong>{p.closed_leads}</strong></span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-warmmuted truncate">
                    SE Pembina: <strong className="text-espresso">{p.supervisor_se_name || 'Belum ditautkan'}</strong>
                  </span>
                  {rosterSupervisors.length > 0 && userRole !== 'SE' ? (
                    <CustomDropdown
                      ariaLabel={`Pilih SE pembina untuk ${p.name}`}
                      value={p.supervisor_se_email || ''}
                      onChange={async (nextSe) => {
                        if (!nextSe) return;
                        const res = await fetch('/api/partners/assign-se', {
                          method: 'POST',
                          credentials: 'include',
                          headers: getAuthHeaders(),
                          body: JSON.stringify({ partnerEmail: p.email, supervisorSeEmail: nextSe }),
                        });
                        if (res.ok) {
                          showToastMsg(`SE pembina untuk ${p.name} diperbarui.`);
                          await loadReferralData();
                        }
                      }}
                      variant="compact"
                      placeholder="Pilih SE..."
                      className="min-w-[140px]"
                      triggerClassName="min-h-[34px] text-[11px]"
                      options={[
                        { value: '', label: 'Pilih SE...' },
                        ...rosterSupervisors.map((se) => ({ value: se.email, label: se.name })),
                      ]}
                    />
                  ) : userRole === 'SE' ? (
                    String(p.supervisor_se_email || '').toLowerCase() === String(authSession?.email || '').toLowerCase() ? (
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-olive/10 text-olive border border-olive/25 text-[10px] font-semibold">
                          Di Bawah Anda
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = window.confirm(
                              `Peringatan: Anda akan melepas mitra ${p.name} dari pengawasan Anda.\n\nLead aktif milik mitra ini akan dibawa kembali oleh mitra dan tidak lagi tampil di Pipeline Anda. Lanjutkan?`
                            );
                            if (!ok) return;
                            const res = await fetch('/api/partners/unlink-se', {
                              method: 'POST',
                              credentials: 'include',
                              headers: getAuthHeaders(),
                              body: JSON.stringify({ partnerEmail: p.email }),
                            });
                            const json = await res.json();
                            if (res.ok && json.ok) {
                              showToastMsg(json.message || `${p.name} dilepas dari pengawasan Anda.`);
                              await loadReferralData();
                            } else {
                              showToastMsg(json.error || 'Gagal melepas mitra.');
                            }
                          }}
                          className="px-2 py-0.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-semibold cursor-pointer"
                        >
                          Lepas Mitra
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await fetch('/api/partners/assign-se', {
                            method: 'POST',
                            credentials: 'include',
                            headers: getAuthHeaders(),
                            body: JSON.stringify({ partnerEmail: p.email }),
                          });
                          if (res.ok) {
                            showToastMsg(`${p.name} ditautkan ke pengawasan Anda.`);
                            await loadReferralData();
                          }
                        }}
                        className="px-2 py-1 rounded-md bg-terracotta text-white text-[10px] font-semibold cursor-pointer"
                      >
                        Pilih &amp; Tautkan
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* Stat Cards (disembunyikan jika semua bernilai 0) */}
      {(referrals.length > 0 || closedCount > 0 || readyToDisburseCount > 0 || totalRewardsDisbursed > 0) && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {referrals.length > 0 && (
            <div className="bg-white border border-warmborder rounded-xl p-4">
              <span className="text-xs text-warmmuted block">Total Advokat &amp; Referral</span>
              <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
                {referrals.length} <span className="text-xs font-normal text-warmmuted">Prospek</span>
              </span>
            </div>
          )}
          {closedCount > 0 && (
            <div className="bg-white border border-warmborder rounded-xl p-4">
              <span className="text-xs text-warmmuted block">Closing / Akad Selesai</span>
              <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
                {closedCount} <span className="text-xs font-normal text-olive font-medium">Unit</span>
              </span>
            </div>
          )}
          {readyToDisburseCount > 0 && (
            <div className="bg-white border border-warmborder rounded-xl p-4">
              <span className="text-xs text-warmmuted block">Reward Siap Dicairkan</span>
              <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
                {readyToDisburseCount} <span className="text-xs font-normal text-terracotta font-medium">Penerima</span>
              </span>
            </div>
          )}
          {totalRewardsDisbursed > 0 && (
            <div className="bg-white border border-warmborder rounded-xl p-4">
              <span className="text-xs text-warmmuted block">Total Reward Disalurkan</span>
              <span className="text-xl font-bold text-espresso mt-1 block tabular-nums">
                Rp {(totalRewardsDisbursed / 1000000).toFixed(0)} <span className="text-xs font-normal text-warmmuted">Juta</span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Form Input Referral Inline */}
      {showAddForm && (
        <form
          onSubmit={handleAddReferral}
          className="bg-white border border-warmborder rounded-xl p-5 space-y-4 animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between pb-3 border-b border-warmborder">
            <h3 className="text-xs font-bold uppercase tracking-wider text-espresso flex items-center gap-2">
              <Users className="size-3.5 text-terracotta" /> Pendaftaran Referral Baru
            </h3>
            <span className="text-[11px] text-warmmuted">Klaim komisi tercatat otomatis</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
            {isExternalPartner ? (
              <div className="sm:col-span-2 lg:col-span-4 p-3 rounded-lg bg-sandstone/70 border border-warmborder flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-warmmuted">Pengirim Otomatis: </span>
                  <strong className="text-espresso">{loggedInPartnerName || 'Akun Mitra'}</strong>
                  {loggedInPartnerPhone ? <span className="text-warmmuted"> ({loggedInPartnerPhone})</span> : null}
                </div>
                <span className="font-bold text-terracotta">
                  {userRole === 'SALES_PARTNER'
                    ? `Sales Partner / Agen (${partnerConfig.salesPartner.commissionPercent}%)`
                    : partnerConfig.referralPartner.feeType === 'PERCENTAGE'
                      ? `Referral Partner (${partnerConfig.referralPartner.defaultAmount}%)`
                      : `Referral Partner (Rp ${formatNominalId(partnerConfig.referralPartner.defaultAmount)})`}
                </span>
              </div>
            ) : (
              <>
                <div>
                  <label className="font-semibold text-espresso block mb-1">Model Kemitraan</label>
                  <CustomDropdown
                    ariaLabel="Model Kemitraan"
                    value={partnerRoleInput}
                    onChange={(val) => setPartnerRoleInput(val as 'REFERRAL_PARTNER' | 'SALES_PARTNER')}
                    variant="compact"
                    triggerClassName="bg-[#F5FAF6]"
                    options={[
                      {
                        value: 'REFERRAL_PARTNER',
                        label: `Referral Partner (${partnerConfig.referralPartner.feeType === 'PERCENTAGE' ? `${partnerConfig.referralPartner.defaultAmount}%` : `Rp ${(partnerConfig.referralPartner.defaultAmount / 1000000).toFixed(1)}Jt`})`,
                      },
                      {
                        value: 'SALES_PARTNER',
                        label: `Sales Partner / Agen (${partnerConfig.salesPartner.commissionPercent}%)`,
                      },
                    ]}
                  />
                </div>
                <div>
                  <label className="font-semibold text-espresso block mb-1">Nama Pengirim (Mitra)</label>
                  <input
                    type="text"
                    value={advocateName}
                    onChange={(e) => setAdvocateName(e.target.value)}
                    placeholder="Contoh: Ibu Anita Wijaya"
                    className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold text-espresso block mb-1">WhatsApp Pengirim</label>
                  <input
                    type="text"
                    value={advocatePhone}
                    onChange={(e) => setAdvocatePhone(e.target.value)}
                    placeholder="Contoh: 0812-9876-5432"
                    className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                  />
                </div>
                <div>
                  <label className="font-semibold text-espresso block mb-1">Kategori Rekanan</label>
                  <CustomDropdown
                    ariaLabel="Kategori Rekanan"
                    value={advocateType}
                    onChange={(val) => setAdvocateType(val as ReferralLeadRecord['advocateType'])}
                    variant="compact"
                    triggerClassName="bg-[#F5FAF6]"
                    options={[
                      { value: 'KONSUMEN_PEMILIK', label: 'Konsumen Pemilik Unit' },
                      { value: 'AGENT_EXTERNAL', label: 'Agen Properti Eksternal' },
                      { value: 'KARYAWAN', label: 'Sales Executive (SE) / Karyawan' },
                    ]}
                  />
                </div>
              </>
            )}
            <div>
              <label className="font-semibold text-espresso block mb-1">
                Nama Calon Pembeli {userRole === 'SALES_PARTNER' && <span className="text-red-500">*</span>}
              </label>
              <input
                type="text"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Contoh: Pak Hendra Kusuma"
                className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                required
              />
            </div>
            <div>
              <label className="font-semibold text-espresso block mb-1">
                {userRole === 'SALES_PARTNER' ? 'Nomor WhatsApp Aktif' : 'WhatsApp Calon Pembeli'}{' '}
                {userRole === 'SALES_PARTNER' && <span className="text-red-500">*</span>}
              </label>
              <input
                type="text"
                value={friendPhone}
                onChange={(e) => setFriendPhone(e.target.value)}
                placeholder="Contoh: 081311223344"
                className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                required={userRole === 'SALES_PARTNER'}
              />
            </div>
            {userRole === 'SALES_PARTNER' && (
              <div>
                <label className="font-semibold text-espresso block mb-1">
                  Domisili (Kecamatan / Kota) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={domicile}
                  onChange={(e) => setDomicile(e.target.value)}
                  placeholder="Contoh: Jombor, Bendosari, Sukoharjo"
                  className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                  required
                />
              </div>
            )}
            {userRole === 'SALES_PARTNER' && (
              <>
                <div>
                  <label className="font-semibold text-espresso block mb-1">Sumber Lead</label>
                  <CustomDropdown
                    ariaLabel="Sumber Lead"
                    value={leadSource}
                    onChange={setLeadSource}
                    variant="compact"
                    triggerClassName="bg-[#F5FAF6]"
                    options={[
                      { value: 'Manual', label: 'Input Langsung / Kanvasing' },
                      { value: 'Iklan Meta CTWA (FB/IG)', label: 'Iklan Meta CTWA (FB/IG)' },
                      { value: 'TikTok', label: 'TikTok' },
                      { value: 'Walk-in', label: 'Walk-in' },
                      { value: 'Referral', label: 'Referral' },
                    ]}
                  />
                </div>
                <div>
                  <label className="font-semibold text-espresso block mb-1">Kode Konten / Iklan (Opsional)</label>
                  <input
                    type="text"
                    value={contentCode}
                    onChange={(e) => setContentCode(e.target.value)}
                    placeholder="Kosongkan jika tidak ada"
                    className="w-full h-9 px-3 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                  />
                </div>
              </>
            )}
            <div>
              <label className="font-semibold text-espresso block mb-1">Unit & Cluster Minat</label>
              {(() => {
                const projectUnits = loadUnitsForProject(projectId);
                const rawOptions = Array.from(
                  new Set(projectUnits.map((u) => `${u.cluster} - ${u.namaUnit} (${u.tipeUnit})`))
                );
                const unitOpts =
                  rawOptions.length > 0
                    ? rawOptions.map((opt) => ({ value: opt, label: opt }))
                    : [{ value: `${projectName} - Unit Utama`, label: `${projectName} - Unit Utama` }];
                return (
                  <CustomDropdown
                    ariaLabel="Unit & Cluster Minat"
                    value={unitInterest}
                    onChange={setUnitInterest}
                    variant="compact"
                    placeholder="Pilih Tipe / Unit..."
                    triggerClassName="bg-[#F5FAF6]"
                    options={[
                      { value: '', label: 'Pilih Tipe / Unit...' },
                      ...unitOpts,
                    ]}
                  />
                );
              })()}
            </div>
            {userRole === 'SALES_PARTNER' ? (
              <div>
                <label className="font-semibold text-espresso block mb-1">Skema Pembayaran</label>
                <CustomDropdown
                  ariaLabel="Skema Pembayaran"
                  value={paymentScheme}
                  onChange={setPaymentScheme}
                  variant="compact"
                  triggerClassName="bg-[#F5FAF6]"
                  options={[
                    { value: 'KPR', label: 'KPR Bank Partner (DP 30%)' },
                    { value: 'CASH_KERAS', label: 'Cash Keras' },
                    { value: 'CASH_TEMPO_12', label: 'Cash Tempo 12 Bulan' },
                    { value: 'CASH_TEMPO_24', label: 'Cash Tempo 24 Bulan' },
                  ]}
                />
              </div>
            ) : (
              <div className="flex items-center pt-5">
                <div className="text-[11px] text-warmmuted bg-sandstone/60 p-2 rounded-lg border border-warmborder w-full">
                  {partnerRoleInput === 'SALES_PARTNER'
                    ? `SLA Respon: <${partnerConfig.salesPartner.slaFirstResponseMinutes} mnt · Override Inhouse: ${partnerConfig.salesPartner.inhouseOverridePercent}%`
                    : partnerConfig.referralPartner.feeType === 'PERCENTAGE'
                      ? `Komisi Referral: ${partnerConfig.referralPartner.defaultAmount}% dari harga unit saat akad`
                      : `Flat Fee: Rp ${partnerConfig.referralPartner.defaultAmount.toLocaleString('id-ID')} saat akad`}
                </div>
              </div>
            )}
          </div>

          {userRole === 'SALES_PARTNER' && (
            <>
              <div className="p-3 rounded-lg border border-warmborder bg-sandstone/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-espresso">
                    Kualifikasi Skor BANT (0–3 per dimensi, Total 0–12)
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-terracotta/10 text-terracotta border border-terracotta/20">
                    Total: {bantB + bantA + bantN + bantT}/12 —{' '}
                    {bantB + bantA + bantN + bantT >= 10
                      ? 'Grade A (Hot)'
                      : bantB + bantA + bantN + bantT >= 7
                        ? 'Grade B (Warm)'
                        : 'Grade C (Nurture)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="font-medium text-espresso block mb-1">B - Budget (0-3)</label>
                    <CustomDropdown
                      ariaLabel="B - Budget (0-3)"
                      value={String(bantB)}
                      onChange={(val) => setBantB(Number(val))}
                      variant="compact"
                      options={[
                        { value: '3', label: '3: Dana / SLIK siap' },
                        { value: '2', label: '2: Sesuai unit, DP belum siap penuh' },
                        { value: '1', label: '1: Masih menjajaki' },
                        { value: '0', label: '0: Belum sesuai' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="font-medium text-espresso block mb-1">A - Authority (0-3)</label>
                    <CustomDropdown
                      ariaLabel="A - Authority (0-3)"
                      value={String(bantA)}
                      onChange={(val) => setBantA(Number(val))}
                      variant="compact"
                      options={[
                        { value: '3', label: '3: Pengambil keputusan tunggal' },
                        { value: '2', label: '2: Pengambil keputusan, pasangan' },
                        { value: '1', label: '1: Perantara / keluarga' },
                        { value: '0', label: '0: Tidak jelas' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="font-medium text-espresso block mb-1">N - Need (0-3)</label>
                    <CustomDropdown
                      ariaLabel="N - Need (0-3)"
                      value={String(bantN)}
                      onChange={(val) => setBantN(Number(val))}
                      variant="compact"
                      options={[
                        { value: '3', label: '3: Sangat mendesak / spesifik' },
                        { value: '2', label: '2: Kebutuhan kamar/lokasi jelas' },
                        { value: '1', label: '1: Masih eksplorasi' },
                        { value: '0', label: '0: Sekadar tanya' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="font-medium text-espresso block mb-1">T - Timeline (0-3)</label>
                    <CustomDropdown
                      ariaLabel="T - Timeline (0-3)"
                      value={String(bantT)}
                      onChange={(val) => setBantT(Number(val))}
                      variant="compact"
                      options={[
                        { value: '3', label: '3: Bulan ini / < 3 bulan' },
                        { value: '2', label: '2: 3-6 bulan' },
                        { value: '1', label: '1: 6-12 bulan' },
                        { value: '0', label: '0: > 1 tahun / belum ada' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div className="text-xs">
                <label className="font-semibold text-espresso block mb-1">
                  Catatan Kebutuhan, Anggaran &amp; Konteks Prospek <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={salesNotes}
                  onChange={(e) => setSalesNotes(e.target.value)}
                  placeholder="Contoh: Pasangan keluarga muda, mencari rumah 3 kamar, tertarik unit dengan KPR, berencana survei Sabtu pagi."
                  className="w-full px-3 py-2 rounded-lg border border-warmborder bg-sandstone/50 text-espresso focus:outline-none focus:border-terracotta"
                  required
                />
              </div>
            </>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-warmborder">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-8 px-3 rounded-lg border border-warmborder text-xs font-medium text-espresso hover:bg-sandstone cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingLead}
              className="h-8 px-4 rounded-lg bg-terracotta hover:bg-terracotta/90 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {submittingLead
                ? 'Menyimpan...'
                : userRole === 'SALES_PARTNER'
                  ? 'Simpan & Analisis dengan AI'
                  : 'Simpan Referral'}
            </button>
          </div>
        </form>
      )}

      {/* Toolbar Filter & Pencarian */}
      <div className="bg-white border border-warmborder rounded-xl p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex-1">
          <Search className="size-3.5 text-warmmuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari pengirim, calon pembeli, atau unit..."
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-warmborder bg-sandstone/40 text-xs text-espresso focus:outline-none focus:border-terracotta font-medium"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <CustomDropdown
            ariaLabel="Filter Status Referral"
            value={filterStatus}
            onChange={setFilterStatus}
            variant="compact"
            className="w-full md:min-w-[160px]"
            triggerClassName="bg-[#F5FAF6]"
            options={[
              { value: 'ALL', label: 'Semua Status' },
              { value: 'TERDAFTAR', label: 'Terdaftar' },
              { value: 'SURVEI_LOKASI', label: 'Survei Lokasi' },
              { value: 'BOOKING', label: 'Booking' },
              { value: 'AKAD_SELESAI', label: 'Akad Selesai' },
            ]}
          />
        </div>
      </div>

      {/* Daftar Mobile (< md) & Tabel Desktop (>= md) */}
      <div className="bg-white border border-warmborder rounded-xl overflow-hidden">
        <div className="md:hidden divide-y divide-warmborder text-xs">
          {filteredReferrals.length === 0 ? (
            <div className="py-8 px-4 text-center text-warmmuted">
              Tidak ada catatan referral yang cocok.
            </div>
          ) : (
            filteredReferrals.map((item) => {
              const shouldMaskPii = userRole === 'REFERRAL_PARTNER';
              const display = shouldMaskPii
                ? maskLeadPiiForPartner(item.referredFriendName, item.referredFriendPhone)
                : { maskedName: item.referredFriendName, maskedPhone: item.referredFriendPhone };
              return (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-espresso">{item.advocateName}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${
                            item.partnerRole === 'SALES_PARTNER'
                              ? 'bg-olive/10 text-olive border-olive/30'
                              : 'bg-sandstone text-espresso/80 border-warmborder'
                          }`}
                        >
                          {item.partnerRole === 'SALES_PARTNER' ? 'Sales Partner' : 'Referral'}
                        </span>
                      </div>
                      <p className="text-[11px] text-warmmuted mt-0.5">{item.advocatePhone}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                        item.status === 'AKAD_SELESAI'
                          ? 'bg-olive/10 text-olive'
                          : item.status === 'BOOKING'
                          ? 'bg-amber-50 text-amber-900 border border-amber-200'
                          : 'bg-sandstone text-espresso/80'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="rounded-lg bg-sandstone/40 border border-warmborder/60 p-2.5 space-y-1">
                    <div className="font-semibold text-espresso">
                      Lead: {display.maskedName} · <span className="font-normal text-warmmuted">{display.maskedPhone}</span>
                    </div>
                    <div className="text-[11px] text-espresso/80 flex items-center gap-1">
                      <Building2 className="size-3 text-warmmuted shrink-0" /> {item.unitInterest}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div>
                      <span className="font-bold text-espresso tabular-nums block">
                        Rp {item.rewardAmount.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[10px] text-warmmuted">
                        {item.rewardStatus === 'SUDAH_DITRANSFER'
                          ? 'Sudah Ditransfer'
                          : item.rewardStatus === 'SIAP_CAIR'
                          ? 'Siap Dicairkan'
                          : 'Menunggu Akad'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => (editingId === item.id ? setEditingId(null) : startEditReferral(item))}
                        className="h-8 px-2.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-medium text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="size-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReferral(item)}
                        className="h-8 px-2.5 rounded-lg bg-sandstone hover:bg-rose-100 text-warmmuted hover:text-rose-700 cursor-pointer"
                        title="Hapus Referral"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-sandstone/60 border-b border-warmborder text-[11px] font-semibold text-warmmuted">
              <tr>
                <th className="py-2.5 px-4">Pengirim Referral</th>
                <th className="py-2.5 px-4">Calon Pembeli &amp; Unit</th>
                <th className="py-2.5 px-4">Status Prospek</th>
                <th className="py-2.5 px-4">Reward Komisi</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warmborder">
              {filteredReferrals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-warmmuted">
                    Tidak ada catatan referral yang cocok.
                  </td>
                </tr>
              ) : (
                filteredReferrals.map((item) => (
                  <React.Fragment key={item.id}>
                  <tr className="hover:bg-sandstone/20 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-espresso">{item.advocateName}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${
                            item.partnerRole === 'SALES_PARTNER'
                              ? 'bg-olive/10 text-olive border-olive/30'
                              : 'bg-sandstone text-espresso/80 border-warmborder'
                          }`}
                        >
                          {item.partnerRole === 'SALES_PARTNER' ? 'Sales Partner' : 'Referral'}
                        </span>
                      </div>
                      <div className="text-[11px] text-warmmuted mt-0.5">{item.advocatePhone}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-warmmuted">
                          {item.advocateType === 'KONSUMEN_PEMILIK'
                            ? 'Pemilik Unit'
                            : item.advocateType === 'AGENT_EXTERNAL'
                            ? 'Agen Luar'
                            : 'Karyawan'}
                        </span>
                        {item.leadResponseMinutes !== undefined && (
                          <span className="text-[10px] text-olive font-medium flex items-center gap-0.5">
                            <Clock className="size-2.5" /> {item.leadResponseMinutes} mnt
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {(() => {
                        const shouldMaskPii = userRole === 'REFERRAL_PARTNER';
                        const display = shouldMaskPii
                          ? maskLeadPiiForPartner(item.referredFriendName, item.referredFriendPhone)
                          : { maskedName: item.referredFriendName, maskedPhone: item.referredFriendPhone };
                        return (
                          <>
                            <div className="font-semibold text-espresso">
                              {display.maskedName}
                              {shouldMaskPii && (
                                <span className="ml-1.5 text-[9px] font-normal text-warmmuted">(E6 Terlindungi)</span>
                              )}
                              {item.bantTotal !== undefined && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sandstone border border-warmborder text-[10px] font-semibold text-espresso">
                                  BANT {item.bantTotal}/12{item.grade ? ` · ${item.grade}` : ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-warmmuted mt-0.5">{display.maskedPhone}</div>
                          </>
                        );
                      })()}
                      <div className="text-[11px] text-espresso/80 flex items-center gap-1 mt-0.5">
                        <Building2 className="size-3 text-warmmuted" /> {item.unitInterest}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                          item.status === 'AKAD_SELESAI'
                            ? 'bg-olive/10 text-olive'
                            : item.status === 'BOOKING'
                            ? 'bg-amber-50 text-amber-900 border border-amber-200'
                            : 'bg-sandstone text-espresso/80'
                        }`}
                      >
                        {item.status === 'AKAD_SELESAI' && <CheckCircle2 className="size-3" />}
                        {item.status.replace('_', ' ')}
                      </span>
                      {item.pipelineStage && (
                        <div className="text-[10px] text-terracotta font-semibold mt-0.5">
                          Pipeline: {item.pipelineStage.replace(/_/g, ' ')}
                        </div>
                      )}
                      <div className="text-[10px] text-warmmuted flex items-center gap-1 mt-1">
                        <Calendar className="size-3" /> {item.registeredAt}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-espresso tabular-nums">
                        Rp {item.rewardAmount.toLocaleString('id-ID')}
                      </div>
                      <span
                        className={`inline-block mt-0.5 text-[11px] ${
                          item.rewardStatus === 'SUDAH_DITRANSFER'
                            ? 'text-olive font-medium'
                            : item.rewardStatus === 'SIAP_CAIR'
                            ? 'text-terracotta font-semibold'
                            : 'text-warmmuted'
                        }`}
                      >
                        {item.rewardStatus === 'SUDAH_DITRANSFER'
                          ? 'Sudah Ditransfer'
                          : item.rewardStatus === 'SIAP_CAIR'
                          ? 'Siap Dicairkan'
                          : 'Menunggu Akad'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {item.fromPipeline ? (
                        <span className="inline-flex items-center px-2 py-1 rounded bg-sandstone border border-warmborder text-[10px] font-semibold text-espresso/80">
                          Sinkron Pipeline
                        </span>
                      ) : (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {item.rewardStatus === 'SIAP_CAIR' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch('/api/referrals', {
                                method: 'PATCH',
                                credentials: 'include',
                                headers: getAuthHeaders(),
                                body: JSON.stringify({ id: item.id, rewardStatus: 'SUDAH_DITRANSFER' }),
                              });
                              if (res.ok) {
                                setReferrals((prev) =>
                                  prev.map((r) =>
                                    r.id === item.id ? { ...r, rewardStatus: 'SUDAH_DITRANSFER' as const } : r
                                  )
                                );
                                showToastMsg(`Reward untuk ${item.advocateName} dicatat cair`);
                              }
                            }}
                            className="h-7 px-2.5 rounded bg-olive hover:bg-olive/90 text-white font-medium text-xs cursor-pointer"
                          >
                            Tandai Cair
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            editingId === item.id ? setEditingId(null) : startEditReferral(item)
                          }
                          className="h-7 px-2 rounded bg-sandstone hover:bg-warmborder text-espresso font-medium text-xs flex items-center gap-1 cursor-pointer"
                          title="Edit Referral"
                        >
                          <Edit3 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReferral(item)}
                          className="h-7 px-2 rounded bg-sandstone hover:bg-rose-100 text-warmmuted hover:text-rose-700 cursor-pointer"
                          title="Hapus Referral"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                  {editingId === item.id && (
                    <tr className="bg-sandstone/40">
                      <td colSpan={5} className="p-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          <div>
                            <label className="font-semibold text-espresso block mb-1">Nama Pengirim</label>
                            <input
                              type="text"
                              value={editAdvocateName}
                              onChange={(e) => setEditAdvocateName(e.target.value)}
                              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">WA Pengirim</label>
                            <input
                              type="text"
                              value={editAdvocatePhone}
                              onChange={(e) => setEditAdvocatePhone(e.target.value)}
                              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">Calon Pembeli</label>
                            <input
                              type="text"
                              value={editFriendName}
                              onChange={(e) => setEditFriendName(e.target.value)}
                              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">WA Pembeli</label>
                            <input
                              type="text"
                              value={editFriendPhone}
                              onChange={(e) => setEditFriendPhone(e.target.value)}
                              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">Unit Minat</label>
                            <input
                              type="text"
                              value={editUnitInterest}
                              onChange={(e) => setEditUnitInterest(e.target.value)}
                              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">Status Prospek</label>
                            <CustomDropdown
                              ariaLabel="Edit Status Prospek"
                              value={editStatus}
                              onChange={(val) => setEditStatus(val as ReferralLeadRecord['status'])}
                              variant="compact"
                              options={[
                                { value: 'TERDAFTAR', label: 'Terdaftar' },
                                { value: 'SURVEI_LOKASI', label: 'Survei Lokasi' },
                                { value: 'BOOKING', label: 'Booking' },
                                { value: 'AKAD_SELESAI', label: 'Akad Selesai' },
                                { value: 'BATAL', label: 'Batal' },
                              ]}
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">Nominal Reward (Rp)</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatNominalId(editRewardAmount)}
                              onChange={(e) => setEditRewardAmount(parseNominalId(e.target.value))}
                              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso font-mono"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-espresso block mb-1">Status Reward</label>
                            <CustomDropdown
                              ariaLabel="Edit Status Reward"
                              value={editRewardStatus}
                              onChange={(val) =>
                                setEditRewardStatus(val as ReferralLeadRecord['rewardStatus'])
                              }
                              variant="compact"
                              options={[
                                { value: 'PENDING_AKAD', label: 'Menunggu Akad' },
                                { value: 'SIAP_CAIR', label: 'Siap Dicairkan' },
                                { value: 'SUDAH_DITRANSFER', label: 'Sudah Ditransfer' },
                              ]}
                            />
                          </div>
                          <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="h-8 px-3 rounded-lg border border-warmborder bg-white text-espresso font-medium cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditReferral(item.id)}
                              className="h-8 px-4 rounded-lg bg-olive text-white font-semibold cursor-pointer"
                            >
                              Simpan Perubahan
                            </button>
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

      {/* Saldo & Penarikan Dana Mitra (Rp 3.000/visit untuk Referral + 2% Komisi Akad) */}
      {(() => {
        const isSalesTab = activePartnerTab === 'SALES_PARTNER';
        const visitedReferralCount = referrals.filter(
          (r) =>
            r.partnerRole !== 'SALES_PARTNER' &&
            ['SURVEI_LOKASI', 'BOOKING', 'AKAD_SELESAI'].includes(r.status)
        ).length;
        const visitBonusIdr = isSalesTab ? 0 : visitedReferralCount * 3000;
        const readyCommissionIdr = referrals
          .filter(
            (r) =>
              (isSalesTab ? r.partnerRole === 'SALES_PARTNER' : r.partnerRole !== 'SALES_PARTNER') &&
              (r.rewardStatus === 'SIAP_CAIR' || r.rewardStatus === 'SUDAH_DITRANSFER')
          )
          .reduce((sum, r) => sum + Number(r.rewardAmount || 0), 0);
        return (
          <PartnerWalletSection
            projectId={projectId}
            userName={loggedInPartnerName}
            earnedLabel={
              isSalesTab
                ? `Komisi Sales Partner: ${partnerConfig.salesPartner.commissionPercent}% saat akad selesai`
                : `Bonus Visit: Rp 3.000 × ${visitedReferralCount} lead visit + Komisi ${partnerConfig.referralPartner.defaultAmount}% siap cair`
            }
            totalEarnedIdr={visitBonusIdr + readyCommissionIdr}
            canApprove={!isExternalPartner}
          />
        );
      })()}

      {/* Modal Kustomisasi Skema Mitra */}
      {showConfigModal && !isExternalPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white border border-warmborder rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-warmborder">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-sandstone flex items-center justify-center border border-warmborder">
                  <Sliders className="size-4.5 text-terracotta" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-espresso">
                    Kustomisasi Skema {activePartnerTab === 'SALES_PARTNER' ? 'Sales Partner' : 'Referral Partner'}
                  </h2>
                  <p className="text-[11px] text-warmmuted">
                    Atur besaran komisi, SLA, dan aturan anti-konflik inhouse per proyek
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="size-8 rounded-lg hover:bg-sandstone text-warmmuted flex items-center justify-center text-sm font-semibold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {canApproveScheme && pendingSchemeApprovals.length > 0 && (
                <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 space-y-2">
                  <span className="font-bold text-amber-900 block">
                    Menunggu persetujuan Anda ({pendingSchemeApprovals.length})
                  </span>
                  {pendingSchemeApprovals.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-2 bg-white rounded-lg border border-warmborder px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-espresso truncate">
                          Referral {row.payload_json?.config?.referralPartner?.defaultAmount ?? '-'}% · Sales Partner{' '}
                          {row.payload_json?.config?.salesPartner?.commissionPercent ?? '-'}%
                        </p>
                        <p className="text-[10px] text-warmmuted">
                          {row.requested_by} · {String(row.created_at || '').slice(0, 16).replace('T', ' ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDecideScheme(row.id, 'approve')}
                          className="h-7 px-2.5 rounded-lg bg-olive text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecideScheme(row.id, 'reject')}
                          className="h-7 px-2.5 rounded-lg border border-warmborder text-[11px] font-medium text-espresso hover:bg-sandstone cursor-pointer"
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Bagian 1: Referral Partner (Konsumen / Advokat) */}
              {activePartnerTab === 'REFERRAL_PARTNER' && (
              <div className="p-4 rounded-xl bg-sandstone/40 border border-warmborder space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-espresso flex items-center gap-1.5">
                    <Share2 className="size-3.5 text-terracotta" /> Skema 1: Referral Partner
                  </span>
                  <span className="text-[11px] text-warmmuted">Ringan, tanpa closing teknis</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium text-espresso block mb-1">
                      {partnerConfig.referralPartner.feeType === 'PERCENTAGE'
                        ? 'Komisi Referral per Akad (%)'
                        : 'Fee Tetap per Akad (Rp)'}
                    </label>
                    <input
                      type="number"
                      step={partnerConfig.referralPartner.feeType === 'PERCENTAGE' ? '0.25' : '100000'}
                      value={partnerConfig.referralPartner.defaultAmount}
                      onChange={(e) =>
                        setPartnerConfig({
                          ...partnerConfig,
                          referralPartner: {
                            ...partnerConfig.referralPartner,
                            defaultAmount: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso font-semibold font-mono"
                    />
                    <span className="text-[10px] text-warmmuted mt-0.5 block">
                      {partnerConfig.referralPartner.feeType === 'PERCENTAGE'
                        ? 'Standar persentase komisi referral: 0,5% saat akad'
                        : 'Rekomendasi blueprint: Rp 2.500.000 – Rp 5.000.000'}
                    </span>
                  </div>
                  <div>
                    <label className="font-medium text-espresso block mb-1">Ambang Auto-Approve Payout (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNominalId(partnerConfig.referralPartner.autoApprovePayoutThreshold)}
                      onChange={(e) =>
                        setPartnerConfig({
                          ...partnerConfig,
                          referralPartner: {
                            ...partnerConfig.referralPartner,
                            autoApprovePayoutThreshold: parseNominalId(e.target.value),
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso font-mono"
                    />
                    <span className="text-[10px] text-warmmuted mt-0.5 block">
                      Verifikasi fraud otomatis oleh AI Guard
                    </span>
                  </div>
                </div>
              </div>
              )}

              {/* Bagian 2: Sales Partner / Agen Eksternal */}
              {activePartnerTab === 'SALES_PARTNER' && (
              <div className="p-4 rounded-xl bg-sandstone/40 border border-warmborder space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-espresso flex items-center gap-1.5">
                    <Briefcase className="size-3.5 text-olive" /> Skema 2: Sales Partner / Agen
                  </span>
                  <span className="text-[11px] text-warmmuted">CRM mini, dampingi visit &amp; assist</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-medium text-espresso block mb-1">Komisi Partner (%)</label>
                    <input
                      type="number"
                      step={0.1}
                      value={partnerConfig.salesPartner.commissionPercent}
                      onChange={(e) =>
                        setPartnerConfig({
                          ...partnerConfig,
                          salesPartner: {
                            ...partnerConfig.salesPartner,
                            commissionPercent: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso font-semibold"
                    />
                    <span className="text-[10px] text-warmmuted mt-0.5 block">
                      Rekomendasi: 1,5% – 2,5% (Default: 1,75%)
                    </span>
                  </div>
                  <div>
                    <label className="font-medium text-espresso block mb-1">Override Inhouse (%)</label>
                    <input
                      type="number"
                      step={0.1}
                      value={partnerConfig.salesPartner.inhouseOverridePercent}
                      onChange={(e) =>
                        setPartnerConfig({
                          ...partnerConfig,
                          salesPartner: {
                            ...partnerConfig.salesPartner,
                            inhouseOverridePercent: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
                    />
                    <span className="text-[10px] text-warmmuted mt-0.5 block">
                      Insentif tim inhouse co-closing
                    </span>
                  </div>
                  <div>
                    <label className="font-medium text-espresso block mb-1">SLA Respon (Menit)</label>
                    <input
                      type="number"
                      value={partnerConfig.salesPartner.slaFirstResponseMinutes}
                      onChange={(e) =>
                        setPartnerConfig({
                          ...partnerConfig,
                          salesPartner: {
                            ...partnerConfig.salesPartner,
                            slaFirstResponseMinutes: Number(e.target.value) || 15,
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
                    />
                    <span className="text-[10px] text-warmmuted mt-0.5 block">
                      Melebihi SLA = eskalasi/takeover
                    </span>
                  </div>
                </div>

                {/* Milestone Pencairan */}
                <div className="pt-2 border-t border-warmborder/60">
                  <span className="font-medium text-espresso block mb-1.5 text-[11px]">
                    Tahapan Milestone Pencairan (%):
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2 rounded-lg bg-white border border-warmborder text-center">
                      <span className="text-[10px] text-warmmuted block">M1: Booking</span>
                      <span className="font-bold text-espresso">{partnerConfig.salesPartner.milestones.m1BookingPercent}%</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-warmborder text-center">
                      <span className="text-[10px] text-warmmuted block">M2: Akad / SP3K</span>
                      <span className="font-bold text-espresso">{partnerConfig.salesPartner.milestones.m2AkadPercent}%</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-warmborder text-center">
                      <span className="text-[10px] text-warmmuted block">M3: BAST</span>
                      <span className="font-bold text-espresso">{partnerConfig.salesPartner.milestones.m3BastPercent}%</span>
                    </div>
                  </div>
                </div>
              </div>
              )}

              {/* Bagian 3: Aturan Anti-Konflik Inhouse */}
              <div className="p-4 rounded-xl bg-sandstone/40 border border-warmborder space-y-3">
                <span className="font-bold text-espresso flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-olive" /> Aturan Anti-Konflik &amp; Proteksi Inhouse
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium text-espresso block mb-1">Protection Window Inhouse (Hari)</label>
                    <input
                      type="number"
                      value={partnerConfig.antiConflictGuard.inhouseProtectionWindowDays}
                      onChange={(e) =>
                        setPartnerConfig({
                          ...partnerConfig,
                          antiConflictGuard: {
                            ...partnerConfig.antiConflictGuard,
                            inhouseProtectionWindowDays: Number(e.target.value) || 30,
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
                    />
                    <span className="text-[10px] text-warmmuted mt-0.5 block">
                      Lead aktif inhouse tidak dapat diklaim mitra
                    </span>
                  </div>
                  <div className="flex flex-col justify-center space-y-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={partnerConfig.antiConflictGuard.autoTakeoverOnSlaBreach}
                        onChange={(e) =>
                          setPartnerConfig({
                            ...partnerConfig,
                            antiConflictGuard: {
                              ...partnerConfig.antiConflictGuard,
                              autoTakeoverOnSlaBreach: e.target.checked,
                            },
                          })
                        }
                        className="rounded border-warmborder text-terracotta focus:ring-terracotta"
                      />
                      <span className="text-espresso font-medium">Auto-takeover inhouse jika breach SLA</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={partnerConfig.antiConflictGuard.requireConsentProof}
                        onChange={(e) =>
                          setPartnerConfig({
                            ...partnerConfig,
                            antiConflictGuard: {
                              ...partnerConfig.antiConflictGuard,
                              requireConsentProof: e.target.checked,
                            },
                          })
                        }
                        className="rounded border-warmborder text-terracotta focus:ring-terracotta"
                      />
                      <span className="text-espresso font-medium">Wajib bukti consent prospek (UU PDP)</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-warmborder">
              <button
                type="button"
                onClick={async () => {
                  setPartnerConfig(DEFAULT_PARTNER_CONFIG);
                  const res = await fetch('/api/partner-config', {
                    method: 'PUT',
                    credentials: 'include',
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ projectId, config: DEFAULT_PARTNER_CONFIG }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok || !json.ok) {
                    showToastMsg(json.error || 'Gagal mereset skema mitra');
                    return;
                  }
                  showToastMsg(
                    json.pendingApproval
                      ? 'Pengajuan reset skema terkirim untuk persetujuan SM/Admin'
                      : 'Skema dikembalikan ke default blueprint'
                  );
                }}
                className="h-8 px-3 rounded-lg border border-warmborder text-xs text-warmmuted hover:text-espresso cursor-pointer"
              >
                Reset Default
              </button>
              <div className="flex items-center gap-2">
                {userRole === 'SE' && (
                  <span className="text-[10px] text-warmmuted max-w-[180px]">
                    Perubahan dari SE dikirim ke SM/Admin untuk disetujui.
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="h-8 px-3 rounded-lg border border-warmborder text-xs font-medium text-espresso hover:bg-sandstone cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={!['SUPERADMIN', 'SUPERADMIN_IT'].includes(String(userRole || ''))}
                  onClick={async () => {
                    if (!['SUPERADMIN', 'SUPERADMIN_IT'].includes(String(userRole || ''))) {
                      showToastMsg('Hanya Superadmin Platform atau Superadmin IT yang dapat mengubah skema komisi mitra.');
                      return;
                    }
                    const updated = {
                      ...partnerConfig,
                      updatedAt: new Date().toISOString(),
                    };
                    setPartnerConfig(updated);
                    const res = await fetch('/api/partner-config', {
                      method: 'PUT',
                      credentials: 'include',
                      headers: getAuthHeaders(),
                      body: JSON.stringify({ projectId, config: updated }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok || !json.ok) {
                      showToastMsg(json.error || 'Gagal menyimpan skema mitra');
                      return;
                    }
                    setShowConfigModal(false);
                    showToastMsg('Konfigurasi skema mitra berhasil disimpan ke database');
                  }}
                  className="h-8 px-4 rounded-lg bg-terracotta hover:bg-terracotta/90 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  Terapkan Skema
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Notification Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-espresso text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg border border-white/10 animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
