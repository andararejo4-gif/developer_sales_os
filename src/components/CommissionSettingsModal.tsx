// ============================================================================
// COMMISSION SETTINGS MODAL - DEVELOPER SALES OS
// Configurable Commission Sharing Rules for Owner & Sales Manager (Multi-Tenant)
// ============================================================================

import { useEffect, useState } from 'react';
import { Percent, Plus, Trash2, X } from 'lucide-react';
import {
  DEFAULT_PAYMENT_COMMISSION_RULES,
  getCommissionStructure,
  updateCommissionStructure,
} from '../lib/crm/crm-store';
import { loadAuthSession } from '../lib/auth/dummy-accounts';
import { loadPersistedState, savePersistedState } from '../lib/navigation/router';
import type { CommissionStructure, PaymentCommissionRule } from '../lib/crm/types';

interface CommissionSettingsModalProps {
  variant?: 'modal' | 'page';
  projectId?: string;
  projectName?: string;
  onClose?: () => void;
  onSaved?: (structure: CommissionStructure) => void;
}

const formatPctId = (val: number): string => {
  const rounded = Number.isFinite(val) ? Math.round(val * 100) / 100 : 0;
  return String(rounded).replace('.', ',');
};

const parsePctInput = (raw: string, max = 100): number => {
  const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = normalized.split('.');
  const clean = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : normalized;
  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(max, Math.round(num * 100) / 100);
};

function DecimalPercentInput({
  value,
  max = 100,
  onChange,
  className = '',
}: {
  value: number;
  max?: number;
  onChange: (next: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string>(() => formatPctId(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatPctId(value));
    }
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={focused ? draft : formatPctId(value)}
      onFocus={() => {
        setFocused(true);
        setDraft(formatPctId(value));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^[0-9.,]*$/.test(raw)) return;
        setDraft(raw);
        if (raw !== '' && !raw.endsWith(',') && !raw.endsWith('.')) {
          onChange(parsePctInput(raw, max));
        } else if (raw === '') {
          onChange(0);
        }
      }}
      onBlur={() => {
        const parsed = parsePctInput(draft, max);
        onChange(parsed);
        setDraft(formatPctId(parsed));
        setFocused(false);
      }}
      className={className}
    />
  );
}

const getHeaders = (): Record<string, string> => {
  const session = loadAuthSession();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  return headers;
};

export function CommissionSettingsModal({
  variant = 'modal',
  projectId,
  projectName,
  onClose,
  onSaved,
}: CommissionSettingsModalProps) {
  const effectiveProjectId = projectId || '_default';
  const draftKey = `devos_commission_draft_${effectiveProjectId}`;
  const currentRole = String(loadAuthSession()?.role || '').toUpperCase();
  const canEditCommission = ['SM', 'SALES_MANAGER', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(currentRole);

  const [comm, setComm] = useState<CommissionStructure>(() => {
    const initial = loadPersistedState<CommissionStructure>(draftKey, getCommissionStructure());
    return {
      ...initial,
      paymentRules:
        initial.paymentRules && initial.paymentRules.length > 0
          ? initial.paymentRules
          : DEFAULT_PAYMENT_COMMISSION_RULES.map((r) => ({ ...r })),
    };
  });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // Komisi mitra eksternal (sumber: partner_scheme_configs via /api/partner-config)
  const [partnerRates, setPartnerRates] = useState<{ referral: number; salesPartner: number }>({
    referral: 1,
    salesPartner: 1.5,
  });
  const [partnerBaseConfig, setPartnerBaseConfig] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/commission-rules?projectId=${encodeURIComponent(effectiveProjectId)}`,
          { credentials: 'include', headers: getHeaders() }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json.ok && json.rule) {
          const next: CommissionStructure = {
            companySharePercent: Number(json.rule.companySharePercent ?? 60),
            smSharePercent: Number(json.rule.smSharePercent ?? 10),
            tlSharePercent: Number(json.rule.tlSharePercent ?? 10),
            seSharePercent: Number(json.rule.seSharePercent ?? 15),
            affiliatorSharePercent: Number(json.rule.affiliatorSharePercent ?? 5),
            paymentRules:
              Array.isArray(json.rule.paymentRules) && json.rule.paymentRules.length > 0
                ? json.rule.paymentRules
                : DEFAULT_PAYMENT_COMMISSION_RULES.map((r) => ({ ...r })),
          };
          setComm(next);
          updateCommissionStructure(next);
        }
      } catch {
        // Fallback ke state lokal
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [effectiveProjectId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/partner-config?projectId=${encodeURIComponent(effectiveProjectId)}`,
          { credentials: 'include', headers: getHeaders() }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled || !json.ok) return;
        // Abaikan config rusak (JSON string berlapis / peta karakter {"0":..}) agar tidak ditulis balik.
        let cfg: any = json.config;
        for (let i = 0; i < 3 && typeof cfg === 'string'; i++) {
          try {
            cfg = JSON.parse(cfg);
          } catch {
            cfg = null;
            break;
          }
        }
        const isPlainCfg =
          cfg && typeof cfg === 'object' && !Array.isArray(cfg) && !Object.keys(cfg).some((k) => /^\d+$/.test(k));
        if (!isPlainCfg) return;
        setPartnerBaseConfig(cfg);
        setPartnerRates({
          referral: Number(cfg?.referralPartner?.defaultAmount ?? 1),
          salesPartner: Number(cfg?.salesPartner?.commissionPercent ?? 1.5),
        });
      } catch {
        // Fallback ke default 1% & 1,5%
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [effectiveProjectId]);

  useEffect(() => {
    savePersistedState(draftKey, comm);
  }, [draftKey, comm]);

  const paymentRules = comm.paymentRules || [];

  const updatePaymentRule = (idx: number, patch: Partial<PaymentCommissionRule>) => {
    setComm((prev) => ({
      ...prev,
      paymentRules: (prev.paymentRules || []).map((r, i) => (i === idx ? { ...r, ...patch } : r)),
    }));
  };

  const addPaymentRule = () => {
    setComm((prev) => ({
      ...prev,
      paymentRules: [
        ...(prev.paymentRules || []),
        {
          id: `metode_${Date.now()}`,
          label: 'Skema Pembayaran Baru',
          sePercent: 2,
          smPercent: 0,
          tlPercent: 0,
          affiliatorPercent: 0,
        },
      ],
    }));
  };

  const removePaymentRule = (idx: number) => {
    setComm((prev) => ({
      ...prev,
      paymentRules: (prev.paymentRules || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch('/api/commission-rules', {
        method: 'PUT',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({
          projectId: effectiveProjectId,
          ...comm,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setToast(json.error || 'Gagal menyimpan aturan komisi ke server.');
        setSaving(false);
        return;
      }
      const saved = updateCommissionStructure(comm);
      if (onSaved) onSaved(saved);
      // Simpan komisi mitra eksternal ke sumber yang sama dengan panel Referral.
      const partnerConfigPayload = {
        ...(partnerBaseConfig || {}),
        projectId: effectiveProjectId,
        projectName: projectName || partnerBaseConfig?.projectName || effectiveProjectId,
        updatedAt: new Date().toISOString(),
        referralPartner: {
          ...(partnerBaseConfig?.referralPartner || {}),
          feeType: partnerBaseConfig?.referralPartner?.feeType || 'PERCENTAGE',
          defaultAmount: partnerRates.referral,
        },
        salesPartner: {
          ...(partnerBaseConfig?.salesPartner || {}),
          commissionPercent: partnerRates.salesPartner,
        },
      };
      const partnerRes = await fetch('/api/partner-config', {
        method: 'PUT',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ projectId: effectiveProjectId, config: partnerConfigPayload }),
      });
      const partnerJson = await partnerRes.json().catch(() => ({}));
      if (!partnerRes.ok || !partnerJson.ok) {
        setToast(partnerJson.error || 'Aturan internal tersimpan, tetapi komisi mitra gagal disimpan.');
        setSaving(false);
        return;
      }
      setToast(
        partnerJson.pendingApproval
          ? 'Aturan internal tersimpan. Komisi mitra menunggu persetujuan SM/Admin.'
          : 'Aturan komisi & komisi mitra berhasil disimpan.'
      );
      if (variant === 'modal' && onClose) {
        setTimeout(() => onClose(), 800);
      }
    } catch {
      const saved = updateCommissionStructure(comm);
      if (onSaved) onSaved(saved);
      setToast('Tersimpan lokal (offline).');
    } finally {
      setSaving(false);
    }
  };

  const outerClass =
    variant === 'page'
      ? 'w-full max-w-3xl'
      : 'fixed inset-0 z-60 bg-espresso/70 backdrop-blur-sm flex items-center justify-center p-4';
  const cardClass =
    variant === 'page'
      ? 'bg-white rounded-2xl p-5 sm:p-6 border border-warmborder w-full shadow-xs space-y-5'
      : 'bg-white rounded-3xl p-6 border border-warmborder max-w-2xl w-full shadow-2xl space-y-5 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto';

  return (
    <div className={outerClass}>
      <div className={cardClass}>
        <div className="flex items-center justify-between border-b border-warmborder pb-3">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-terracotta text-white flex items-center justify-center shrink-0">
              <Percent className="size-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-espresso">Aturan Komisi Penjualan</h3>
              <p className="text-[11px] text-warmmuted">
                Dikelola oleh Owner &amp; Sales Manager{projectName ? ` · ${projectName}` : ''} · Mendukung koma/desimal
              </p>
            </div>
          </div>
          {variant === 'modal' && onClose && (
            <button onClick={onClose} className="text-warmmuted hover:text-espresso p-1.5">
              <X className="size-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-5 text-xs">
          {/* Bagian 1: Tarif Komisi per Cara Pembayaran (Multi-Tenant Policy) */}
          <div className="space-y-2.5 p-3.5 rounded-2xl border border-warmborder bg-sandstone/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-extrabold text-espresso text-xs">
                  Tarif Komisi per Cara Pembayaran (%)
                </h4>
                <p className="text-[11px] text-warmmuted">
                  Contoh: Cash Keras SE 2,5%, Cicilan 12/24 Tahap &amp; KPR SE 2% (bisa disesuaikan tiap developer)
                </p>
              </div>
              <button
                type="button"
                onClick={addPaymentRule}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-warmborder bg-white hover:bg-sandstone/40 text-espresso font-semibold cursor-pointer"
              >
                <Plus className="size-3.5 text-terracotta" />
                <span>Tambah Cara Bayar</span>
              </button>
            </div>

            <div className="space-y-2">
              {paymentRules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="p-2.5 rounded-xl bg-white border border-warmborder grid grid-cols-2 sm:grid-cols-12 gap-2 items-end"
                >
                  <div className="col-span-2 sm:col-span-4">
                    <label className="text-[10px] font-semibold text-warmmuted block mb-1">
                      Cara Pembayaran
                    </label>
                    <input
                      type="text"
                      value={rule.label}
                      onChange={(e) => updatePaymentRule(idx, { label: e.target.value })}
                      className="w-full h-8 px-2.5 rounded-lg border border-warmborder text-espresso font-bold bg-sandstone/20"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-warmmuted block mb-1">
                      SE (%)
                    </label>
                    <DecimalPercentInput
                      value={rule.sePercent}
                      onChange={(val) => updatePaymentRule(idx, { sePercent: val })}
                      className="w-full h-8 px-2 rounded-lg border border-warmborder text-espresso font-bold text-right"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-warmmuted block mb-1">
                      SM (%)
                    </label>
                    <DecimalPercentInput
                      value={rule.smPercent}
                      onChange={(val) => updatePaymentRule(idx, { smPercent: val })}
                      className="w-full h-8 px-2 rounded-lg border border-warmborder text-espresso font-semibold text-right"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-semibold text-warmmuted block mb-1">
                      TL (%)
                    </label>
                    <DecimalPercentInput
                      value={rule.tlPercent}
                      onChange={(val) => updatePaymentRule(idx, { tlPercent: val })}
                      className="w-full h-8 px-2 rounded-lg border border-warmborder text-espresso font-semibold text-right"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2 flex items-end gap-1">
                    <div className="flex-1">
                      <label className="text-[10px] font-semibold text-warmmuted block mb-1">
                        Affiliator (%)
                      </label>
                      <DecimalPercentInput
                        value={rule.affiliatorPercent}
                        onChange={(val) => updatePaymentRule(idx, { affiliatorPercent: val })}
                        className="w-full h-8 px-2 rounded-lg border border-warmborder text-espresso font-semibold text-right"
                      />
                    </div>
                    {paymentRules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePaymentRule(idx)}
                        title="Hapus cara pembayaran"
                        className="h-8 w-8 shrink-0 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bagian 2: Komisi Mitra Eksternal (SP & Referral) */}
          <div className="space-y-3 p-3.5 rounded-2xl border border-warmborder bg-sandstone/20">
            <div>
              <h4 className="font-extrabold text-espresso text-xs">Komisi Mitra Eksternal (%) — Di Luar Pagu 3,5%</h4>
              <p className="text-[11px] text-warmmuted">
                Dipisahkan dari pagu internal. Jika Mitra/SP membawa &amp; menemani lead sampai closing mendapat tarif Sales Partner (1,5%) dan sisanya dari porsi SE dialokasikan ke SE di atasnya; Referral mendapat 1%.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-semibold text-warmmuted block mb-1">Mitra / Sales Partner — Closing (%)</label>
                <DecimalPercentInput
                  value={partnerRates.salesPartner}
                  max={100}
                  onChange={(val) => setPartnerRates((prev) => ({ ...prev, salesPartner: val }))}
                  className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso font-bold text-right"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-warmmuted block mb-1">Referral — Kirim Lead (%)</label>
                <DecimalPercentInput
                  value={partnerRates.referral}
                  max={100}
                  onChange={(val) => setPartnerRates((prev) => ({ ...prev, referral: val }))}
                  className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso font-bold text-right"
                />
              </div>
            </div>
          </div>

          {!canEditCommission && (
            <p className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
              Mode lihat saja. Perubahan aturan komisi hanya dapat dilakukan oleh Sales Manager (SM), Superadmin Platform, atau Superadmin IT.
            </p>
          )}

          {toast && <p className="text-xs font-bold text-terracotta text-center">{toast}</p>}

          <div className="pt-2 flex justify-end gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-sandstone font-semibold text-espresso"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !canEditCommission}
              className="px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-white shadow-sm cursor-pointer"
            >
              {!canEditCommission
                ? 'Khusus SM / Superadmin'
                : saving
                ? 'Menyimpan...'
                : 'Simpan Aturan Komisi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
