import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Plus, Trash2, CheckCircle2, Calendar, Briefcase, Shield, Info, X } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { MODULE_DETAIL_GUIDES, TAB_DETAIL_GUIDES } from '../../lib/operations/module-guides';
import { M02StrategyPanel } from './M02StrategyPanel';
import { R2ContentSalesKitPanel, type R2ContentModuleKey } from './R2ContentSalesKitPanel';
import { R2CrmFieldPanel, type R2CrmFieldModuleKey } from './R2CrmFieldPanel';
import { R3AdsCoachingPanel, type R3AdsModuleKey } from './R3AdsCoachingPanel';
import { R3CreativeOpsPanel, type R3CreativeOpsModuleKey } from './R3CreativeOpsPanel';
import { R4AutomationPanel, type R4AutomationModuleKey } from './R4AutomationPanel';
import { Final15FeaturesPanel } from './Final15FeaturesPanel';
import { FINAL_15_META, type Final15FeatureId } from '../../lib/operations/final-15-features-engine';

interface CoupledModulesPanelProps {
  role: string;
  projectId: string;
}

type TabKey = 'RISET_MATERI' | 'QUOTE_DISKON' | 'IKLAN_QA' | 'R4_OTOMASI' | 'FINANCE_ENTERPRISE' | 'HOLD_LEGAL' | 'COBROKE_DISPUTE' | 'EVENT_B2B' | 'SERTIFIKASI_AUDIT';

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

const MODULE_OPTIONS: Record<TabKey, Array<{ key: string; label: string }>> = {
  RISET_MATERI: [
    { key: 'F10_COMPETITOR_WATCH', label: 'Kompetitor Watch' },
    { key: 'F08_STP_POSITIONING', label: 'STP & Positioning' },
    { key: 'F09_SWOT_ACTION', label: 'SWOT & Action Plan' },
    { key: 'F16_OBJECTION_KIT', label: 'Objection Kit' },
    { key: 'F17_UNIT_MATCH', label: 'Unit Match' },
    { key: 'F22_CONTENT_APPROVAL', label: 'Approval Konten' },
    { key: 'F23_CONTENT_ATTRIBUTION', label: 'Atribusi Konten' },
    { key: 'F24_ASSET_RIGHTS', label: 'Masa Berlaku Aset' },
    { key: 'F26_VIDEO_TEMPLATE', label: 'Video Template' },
    { key: 'F28_VOICEOVER', label: 'Voiceover' },
    { key: 'F29_BRAND_QA', label: 'Brand QA' },
    { key: 'F34_LOCAL_SEO', label: 'Local SEO' },
    { key: 'F35_CRO_EXPERIMENT', label: 'CRO Experiment' },
  ],
  QUOTE_DISKON: [
    { key: 'F37_ACQUISITION_PLAN', label: 'Akuisisi & Budget' },
    { key: 'F44_DEDUP_MERGE', label: 'Dedup & Merge' },
    { key: 'F45_BANT_QUALIFICATION', label: 'BANT Lead' },
    { key: 'F46_ROUND_ROBIN_RULE', label: 'Aturan Round-Robin' },
    { key: 'F70_DISCOUNT_APPROVAL', label: 'Diskon & Margin' },
  ],
  IKLAN_QA: [
    { key: 'F38_AD_LAUNCHER', label: 'Ad Launcher' },
    { key: 'F39_BID_OPTIMIZER', label: 'Bid & Pacing' },
    { key: 'F40_SEARCH_DEMAND', label: 'Search Demand' },
    { key: 'F41_RETARGETING_SUPPRESSION', label: 'Retargeting' },
    { key: 'F53_QA_COACHING', label: 'QA Coaching' },
  ],
  R4_OTOMASI: [
    { key: 'F30_BULK_CREATIVE', label: 'Bulk Creative' },
    { key: 'F36_MULTI_WEB', label: 'Multi-Web' },
    { key: 'F42_PORTFOLIO_BUDGET', label: 'Portofolio Budget' },
    { key: 'F54_VOICE_QUALIFIER', label: 'Voice Qualifier' },
    { key: 'F60_LIFECYCLE_REACTIVATION', label: 'Reaktivasi' },
  ],
  FINANCE_ENTERPRISE: [
    { key: 'F72_PORTFOLIO_INVENTORY', label: 'Inventory' },
    { key: 'F77_PAYMENT_RECON', label: 'Payment Recon' },
    { key: 'F78_CLOSING_RESCUE', label: 'Closing Rescue' },
    { key: 'F84_PARTNER_PERF', label: 'Partner Perf' },
    { key: 'F87_INCREMENTALITY', label: 'Incrementality' },
    { key: 'F88_REVENUE_FORECAST', label: 'Forecast' },
    { key: 'F89_BAST_DLP_REFERRAL', label: 'BAST/DLP' },
    { key: 'F94_ERP_CONNECTORS', label: 'ERP Sync' },
    { key: 'F95_AGENT_EVAL', label: 'Agent Eval' },
    { key: 'F96_ENTERPRISE_SSO', label: 'SSO/BYOK' },
  ],
  HOLD_LEGAL: [
    { key: 'F71_BOOKING_HOLD', label: 'Booking Hold Unit' },
    { key: 'F73_KPR_CHECKLIST', label: 'Checklist KPR' },
    { key: 'F76_LEGAL_MILESTONE', label: 'Legal PPJB/AJB/SHM' },
  ],
  COBROKE_DISPUTE: [{ key: 'F81_COMMISSION_DISPUTE', label: 'Sengketa Komisi' }],
  EVENT_B2B: [
    { key: 'F58_REMINDER_RESCHEDULE', label: 'Reminder & No-Show' },
    { key: 'F59_VIRTUAL_TOUR', label: 'Virtual Tour' },
    { key: 'F82_B2B_INSTITUTION', label: 'Target Instansi B2B' },
    { key: 'F83_OPEN_HOUSE_EVENT', label: 'Acara Open House' },
  ],
  SERTIFIKASI_AUDIT: [
    { key: 'F63_FIELD_EVIDENCE', label: 'Check-in Lapangan' },
    { key: 'F65_SE_CERTIFICATION', label: 'Sertifikasi Produk SE' },
  ],
};

export const CoupledModulesPanel: React.FC<CoupledModulesPanelProps> = ({ role, projectId }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('RISET_MATERI');
  const [selectedModule, setSelectedModule] = useState<string>('F10_COMPETITOR_WATCH');
  const [items, setItems] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [titleInput, setTitleInput] = useState('');
  const [refInput, setRefInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [openGuideKey, setOpenGuideKey] = useState<string | null>(null);

  // Event RSVP state (Rantai 5)
  const [rsvpName, setRsvpName] = useState('');
  const [rsvpPhone, setRsvpPhone] = useState('');

  // Co-Broke form state (Rantai 4)
  const [brokerName, setBrokerName] = useState('');
  const [brokerUnit, setBrokerUnit] = useState('Nagoya A-01');
  const [dealValue, setDealValue] = useState(650000000);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setSelectedModule(MODULE_OPTIONS[tab][0].key);
    setOpenGuideKey(null);
  };

  const loadTabData = useCallback(async () => {
    const headers = getAuthHeaders();
    try {
      const res = await fetch(
        `/api/workspace-items?projectId=${encodeURIComponent(projectId)}&moduleKey=${encodeURIComponent(selectedModule)}`,
        { credentials: 'include', headers }
      );
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.items)) setItems(json.items);
      }
      if (activeTab === 'COBROKE_DISPUTE') {
        const dRes = await fetch(`/api/cobroke/deals?projectId=${encodeURIComponent(projectId)}`, {
          credentials: 'include',
          headers,
        });
        if (dRes.ok) {
          const dJson = await dRes.json();
          if (Array.isArray(dJson.deals)) setDeals(dJson.deals);
        }
      }
      if (activeTab === 'SERTIFIKASI_AUDIT' && ['SUPERADMIN', 'SUPERADMIN_IT', 'DIREKSI', 'ADMIN', 'IT'].includes(role)) {
        const aRes = await fetch('/api/audit/events?limit=15', { credentials: 'include', headers });
        if (aRes.ok) {
          const aJson = await aRes.json();
          if (Array.isArray(aJson.events)) setAuditEvents(aJson.events);
        }
      }
    } catch {
      /* abaikan error jaringan sementara */
    }
  }, [activeTab, projectId, role, selectedModule]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) return;
    if (selectedModule === 'F81_COMMISSION_DISPUTE' && refInput.trim()) {
      const res = await fetch('/api/couplings/dispute', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          creatorOrBrokerCode: refInput.trim(),
          reason: noteInput.trim() || titleInput.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showToast(`Dispute dicatat & ${json.heldLedgerCount} entri ledger ditahan (ON_HOLD).`);
      }
    } else {
      const defaultStatus =
        selectedModule === 'F65_SE_CERTIFICATION'
          ? 'CERTIFIED'
          : selectedModule === 'F22_CONTENT_APPROVAL'
          ? 'APPROVED'
          : 'ACTIVE';
      const res = await fetch('/api/workspace-items', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          moduleKey: selectedModule,
          title: titleInput.trim(),
          status: defaultStatus,
          refId: refInput.trim() || null,
          payload: { note: noteInput.trim() },
        }),
      });
      if (res.ok) showToast('Data tersimpan ke database.');
    }
    setTitleInput('');
    setRefInput('');
    setNoteInput('');
    await loadTabData();
  };

  const handleDeleteItem = async (id: string) => {
    const res = await fetch(`/api/workspace-items?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      showToast('Item dihapus.');
      await loadTabData();
    }
  };

  const handleToggleStatus = async (item: any, nextStatus: string) => {
    const res = await fetch('/api/workspace-items', {
      method: 'PATCH',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({ id: item.id, status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Status diperbarui ke ${nextStatus}.`);
      await loadTabData();
    }
  };

  const handleCreateCobroke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brokerName.trim()) return;
    const res = await fetch('/api/cobroke/deals', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        projectId,
        unitCode: brokerUnit,
        brokerName: brokerName.trim(),
        dealValueIdr: dealValue,
      }),
    });
    if (res.ok) {
      setBrokerName('');
      showToast('Deal Co-Broke tersimpan.');
      await loadTabData();
    }
  };

  const handleQuickEventRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rsvpName.trim() || !rsvpPhone.trim()) return;
    const res = await fetch('/api/couplings/event-rsvp', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        projectId,
        eventTitle: items[0]?.title || 'Open House Proyek',
        guestName: rsvpName.trim(),
        guestPhone: rsvpPhone.trim(),
      }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setRsvpName('');
      setRsvpPhone('');
      showToast(`RSVP masuk ke Pipeline & di-assign otomatis ke ${json.assignedSe}.`);
    }
  };

  return (
    <div className="border-t border-warmborder pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-espresso flex items-center gap-1.5">
          <Layers className="size-4 text-olive" />
          <span>6 Rantai Modul Terhubung (CRUD + Sinkronisasi Lintas Fitur)</span>
        </h4>
        <div className="flex flex-wrap gap-1">
          {[
            { k: 'RISET_MATERI', label: 'Riset & Materi' },
            { k: 'QUOTE_DISKON', label: 'Round-Robin & Quote' },
            { k: 'IKLAN_QA', label: 'Iklan & QA' },
            { k: 'R4_OTOMASI', label: 'Otomasi Lanjutan' },
            { k: 'FINANCE_ENTERPRISE', label: 'Finance & Ent.' },
            { k: 'HOLD_LEGAL', label: 'Hold, KPR & Legal' },
            { k: 'COBROKE_DISPUTE', label: 'Co-Broke & Dispute' },
            { k: 'EVENT_B2B', label: 'Event & B2B' },
            { k: 'SERTIFIKASI_AUDIT', label: 'Sertifikasi SE & Audit' },
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => handleTabChange(t.k as TabKey)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                activeTab === t.k ? 'bg-espresso text-white' : 'bg-sandstone/70 text-espresso hover:bg-warmborder'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="px-3 py-2 rounded-lg bg-olive/10 border border-olive/30 text-xs font-medium text-olive">
          {toast}
        </div>
      )}

      <div className="rounded-xl border border-warmborder bg-sandstone/30 px-3.5 py-2.5 text-[11px] text-warmmuted space-y-1">
        <p className="font-semibold text-espresso">
          {TAB_DETAIL_GUIDES[activeTab]?.title || '6 Rantai Modul Terhubung'}
        </p>
        <p className="text-espresso/90">
          {TAB_DETAIL_GUIDES[activeTab]?.summary}
        </p>
        <p>
          <strong className="text-espresso">Sinkronisasi:</strong> {TAB_DETAIL_GUIDES[activeTab]?.syncRule}
        </p>
      </div>

      {/* Selector Sub-Modul & Form Tambah */}
      <div className="bg-sandstone/30 border border-warmborder rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {MODULE_OPTIONS[activeTab].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setSelectedModule(m.key);
                setOpenGuideKey(m.key);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer border ${
                selectedModule === m.key
                  ? 'bg-white border-terracotta text-terracotta'
                  : 'bg-transparent border-warmborder text-warmmuted'
              }`}
            >
              {m.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOpenGuideKey((prev) => (prev === selectedModule ? null : selectedModule))}
            className="ml-auto px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer border border-warmborder bg-white text-espresso hover:bg-sandstone/50 flex items-center gap-1"
          >
            <Info className="size-3 text-olive" />
            <span>{openGuideKey === selectedModule ? 'Tutup Penjelasan' : 'Penjelasan Modul'}</span>
          </button>
        </div>

        {openGuideKey && MODULE_DETAIL_GUIDES[openGuideKey] && (
          <div className="rounded-xl border border-olive/30 bg-white px-3.5 py-2.5 text-[11px] text-warmmuted space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-espresso flex items-center gap-1.5">
                <Info className="size-3.5 text-olive shrink-0" />
                <span>{MODULE_DETAIL_GUIDES[openGuideKey].title}</span>
              </p>
              <button
                type="button"
                onClick={() => setOpenGuideKey(null)}
                className="text-warmmuted hover:text-espresso p-0.5 cursor-pointer"
                aria-label="Tutup penjelasan modul"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <p className="text-espresso/90">{MODULE_DETAIL_GUIDES[openGuideKey].summary}</p>
            <p>
              <strong className="text-espresso">Terhubung ke:</strong> {MODULE_DETAIL_GUIDES[openGuideKey].connectedTo}
            </p>
            <p>
              <strong className="text-espresso">Cara pakai:</strong> {MODULE_DETAIL_GUIDES[openGuideKey].howToUse}
            </p>
          </div>
        )}

        {['F08_STP_POSITIONING', 'F09_SWOT_ACTION', 'F10_COMPETITOR_WATCH'].includes(selectedModule) ? (
          <M02StrategyPanel
            selectedModule={selectedModule as 'F08_STP_POSITIONING' | 'F09_SWOT_ACTION' | 'F10_COMPETITOR_WATCH'}
            role={role}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : ['F16_OBJECTION_KIT', 'F17_UNIT_MATCH', 'F22_CONTENT_APPROVAL', 'F23_CONTENT_ATTRIBUTION', 'F24_ASSET_RIGHTS', 'F26_VIDEO_TEMPLATE'].includes(selectedModule) ? (
          <R2ContentSalesKitPanel
            selectedModule={selectedModule as R2ContentModuleKey}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : ['F37_ACQUISITION_PLAN', 'F44_DEDUP_MERGE', 'F45_BANT_QUALIFICATION', 'F46_ROUND_ROBIN_RULE', 'F63_FIELD_EVIDENCE', 'F65_SE_CERTIFICATION', 'F71_BOOKING_HOLD'].includes(selectedModule) ? (
          <R2CrmFieldPanel
            selectedModule={selectedModule as R2CrmFieldModuleKey}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : ['F38_AD_LAUNCHER', 'F39_BID_OPTIMIZER', 'F40_SEARCH_DEMAND', 'F41_RETARGETING_SUPPRESSION', 'F53_QA_COACHING'].includes(selectedModule) ? (
          <R3AdsCoachingPanel
            selectedModule={selectedModule as R3AdsModuleKey}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : ['F28_VOICEOVER', 'F29_BRAND_QA', 'F34_LOCAL_SEO', 'F35_CRO_EXPERIMENT', 'F58_REMINDER_RESCHEDULE', 'F59_VIRTUAL_TOUR', 'F70_DISCOUNT_APPROVAL'].includes(selectedModule) ? (
          <R3CreativeOpsPanel
            selectedModule={selectedModule as R3CreativeOpsModuleKey}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : ['F30_BULK_CREATIVE', 'F36_MULTI_WEB', 'F42_PORTFOLIO_BUDGET', 'F54_VOICE_QUALIFIER', 'F60_LIFECYCLE_REACTIVATION'].includes(selectedModule) ? (
          <R4AutomationPanel
            selectedModule={selectedModule as R4AutomationModuleKey}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : (Object.entries(FINAL_15_META).find(([, m]) => m.moduleKey === selectedModule)) ? (
          <Final15FeaturesPanel
            featureId={Object.entries(FINAL_15_META).find(([, m]) => m.moduleKey === selectedModule)![0] as Final15FeatureId}
            projectId={projectId}
            items={items}
            onReload={loadTabData}
            onToast={showToast}
          />
        ) : (
        <>
        <form onSubmit={handleCreateItem} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs items-end">
          <label className="space-y-1">
            <span className="block text-[11px] font-semibold text-warmmuted">Judul / Nama Item</span>
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Judul / Nama item..."
              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white"
              required
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] font-semibold text-warmmuted">
              {selectedModule === 'F65_SE_CERTIFICATION'
                ? 'Email SE'
                : selectedModule === 'F81_COMMISSION_DISPUTE'
                ? 'Kode Kreator'
                : 'Kode Unit / Referensi'}
            </span>
            <input
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder={
                selectedModule === 'F65_SE_CERTIFICATION'
                  ? 'Email SE (misal raka@...)'
                  : selectedModule === 'F81_COMMISSION_DISPUTE'
                  ? 'Kode Kreator (misal AC-RN27)'
                  : 'Kode Unit / Ref (opsional)'
              }
              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] font-semibold text-warmmuted">Catatan / Detail</span>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Catatan / detail..."
              className="w-full h-8 px-2.5 rounded-lg border border-warmborder bg-white"
            />
          </label>
          <button
            type="submit"
            className="h-8 px-3 rounded-lg bg-espresso text-white font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="size-3.5" /> Simpan
          </button>
        </form>

        {/* Daftar Item */}
        <div className="space-y-1.5">
          {items.length === 0 ? (
            <p className="text-[11px] text-warmmuted">Belum ada data pada sub-modul ini.</p>
          ) : (
            items.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-warmborder text-xs"
              >
                <div>
                  <span className="font-semibold text-espresso">{item.title}</span>
                  {item.ref_id && <span className="ml-2 font-mono text-[10px] text-warmmuted">[{item.ref_id}]</span>}
                  {item.payload?.note && <span className="ml-2 text-[11px] text-warmmuted">· {item.payload.note}</span>}
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      item.status === 'NEEDS_REVIEW' || item.status === 'OPEN'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-olive/10 text-olive'
                    }`}
                  >
                    {item.status}
                  </span>
                  {item.status === 'NEEDS_REVIEW' && (
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item, 'ACTIVE')}
                      className="px-2 py-0.5 rounded bg-olive text-white text-[10px] font-semibold cursor-pointer"
                    >
                      Set Aktif
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item.id)}
                    className="p-1 text-warmmuted hover:text-rose-600 cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        </>
        )}
      </div>

      {/* Sub-panel khusus Co-Broke */}
      {activeTab === 'COBROKE_DISPUTE' && (
        <div className="border border-warmborder rounded-xl p-3.5 space-y-2 text-xs">
          <div className="font-bold text-espresso flex items-center gap-1.5">
            <Briefcase className="size-3.5 text-olive" /> Workspace Broker &amp; Co-Broke ({deals.length} deal)
          </div>
          <form onSubmit={handleCreateCobroke} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-warmmuted">Nama Broker / Kantor Agen</span>
              <input
                type="text"
                value={brokerName}
                onChange={(e) => setBrokerName(e.target.value)}
                placeholder="Nama Broker / Kantor Agen"
                className="w-full h-8 px-2.5 rounded-lg border border-warmborder"
                required
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-warmmuted">Kode Unit</span>
              <input
                type="text"
                value={brokerUnit}
                onChange={(e) => setBrokerUnit(e.target.value)}
                placeholder="Kode Unit"
                className="w-full h-8 px-2.5 rounded-lg border border-warmborder"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-warmmuted">Nilai Deal (IDR)</span>
              <input
                type="number"
                value={dealValue}
                onChange={(e) => setDealValue(Number(e.target.value) || 650000000)}
                className="w-full h-8 px-2.5 rounded-lg border border-warmborder font-mono"
              />
            </label>
            <button type="submit" className="h-8 px-3 rounded-lg bg-olive text-white font-semibold cursor-pointer">
              + Catat Deal Co-Broke
            </button>
          </form>
        </div>
      )}

      {/* Sub-panel khusus RSVP Event -> Pipeline Round-Robin */}
      {activeTab === 'EVENT_B2B' && (
        <form onSubmit={handleQuickEventRsvp} className="border border-warmborder rounded-xl p-3.5 space-y-2 text-xs">
          <div className="font-bold text-espresso flex items-center gap-1.5">
            <Calendar className="size-3.5 text-terracotta" /> Check-In / RSVP Open House → Masuk Pipeline &amp; Round-Robin
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-warmmuted">Nama Tamu / Peserta</span>
              <input
                type="text"
                value={rsvpName}
                onChange={(e) => setRsvpName(e.target.value)}
                placeholder="Nama Tamu / Peserta"
                className="w-full h-8 px-2.5 rounded-lg border border-warmborder"
                required
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-warmmuted">No. WhatsApp</span>
              <input
                type="text"
                value={rsvpPhone}
                onChange={(e) => setRsvpPhone(e.target.value)}
                placeholder="No. WhatsApp (0812...)"
                className="w-full h-8 px-2.5 rounded-lg border border-warmborder"
                required
              />
            </label>
            <button type="submit" className="h-8 px-3 rounded-lg bg-terracotta text-white font-semibold cursor-pointer">
              Check-In ke Pipeline SE
            </button>
          </div>
        </form>
      )}

      {/* Sub-panel khusus Rantai 6 (Audit Log F93) */}
      {activeTab === 'SERTIFIKASI_AUDIT' && ['SUPERADMIN', 'SUPERADMIN_IT', 'DIREKSI', 'ADMIN', 'IT'].includes(role) && (
        <div className="border border-warmborder rounded-xl p-3.5 space-y-1.5 text-xs">
          <div className="font-bold text-espresso flex items-center gap-1.5">
            <Shield className="size-3.5 text-olive" /> Jejak Audit Bisnis Terisolasi Tenant ({auditEvents.length})
          </div>
          {auditEvents.length === 0 ? (
            <p className="text-[11px] text-warmmuted">Belum ada jejak audit bisnis tercatat untuk tenant ini.</p>
          ) : auditEvents.slice(0, 4).map((ev, i) => (
            <div key={i} className="text-[11px] text-warmmuted flex items-center justify-between">
              <span className="truncate">
                <CheckCircle2 className="size-3 inline mr-1 text-olive" />
                        {(ev.action || '').replace(/_/g, ' ')} · {(ev.resource_type || '').replace(/_/g, ' ')} ({ev.actor_email})
              </span>
              <span className="font-mono text-[10px] shrink-0">{String(ev.created_at || '').slice(0, 16)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
