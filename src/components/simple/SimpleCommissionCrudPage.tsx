import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Percent, Plus, Save, Trash2 } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { PageEmptyState, PageErrorState, PageLoadingState } from '../ui/PageStateView';

interface PaymentCommissionRow {
  id: string;
  label: string;
  sePercent: number;
  tlPercent: number;
  smPercent: number;
  affiliatorPercent: number;
}

interface SimpleCommissionCrudPageProps {
  projectId: string;
  projectName: string;
  role: string;
}

export const SimpleCommissionCrudPage: React.FC<SimpleCommissionCrudPageProps> = ({
  projectId,
  projectName,
  role,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [capPercent, setCapPercent] = useState<number>(3.5);
  const [shares, setShares] = useState({
    companySharePercent: 60,
    smSharePercent: 10,
    tlSharePercent: 10,
    seSharePercent: 15,
    affiliatorSharePercent: 5,
  });
  const [partnerRates, setPartnerRates] = useState<{ salesPartner: number; referral: number }>({
    salesPartner: 1.5,
    referral: 1,
  });
  const [partnerBaseConfig, setPartnerBaseConfig] = useState<Record<string, unknown> | null>(null);
  const [rows, setRows] = useState<PaymentCommissionRow[]>([]);

  const isSuperAdmin = ['SUPERADMIN', 'SUPERADMIN_IT'].includes(
    String(role || '').toUpperCase()
  );
  const canManage = ['SM', 'SALES_MANAGER', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(
    String(role || '').toUpperCase()
  );

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = loadAuthSession();
      const res = await fetch(`/api/commission-rules?projectId=${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat aturan komisi.');
      if (json.rule) {
        setCapPercent(Number(json.rule.companyCommissionCapPercent || 3.5));
        setShares({
          companySharePercent: Number(json.rule.companySharePercent ?? 60),
          smSharePercent: Number(json.rule.smSharePercent ?? 10),
          tlSharePercent: Number(json.rule.tlSharePercent ?? 10),
          seSharePercent: Number(json.rule.seSharePercent ?? 15),
          affiliatorSharePercent: Number(json.rule.affiliatorSharePercent ?? 5),
        });
        setRows(
          Array.isArray(json.rule.paymentRules) && json.rule.paymentRules.length > 0
            ? json.rule.paymentRules
            : [
                { id: 'cash_keras', label: 'Cash Keras', sePercent: 2.5, tlPercent: 0.5, smPercent: 0.5, affiliatorPercent: 0 },
                { id: 'kpr', label: 'KPR', sePercent: 2, tlPercent: 0.5, smPercent: 0.5, affiliatorPercent: 0 },
              ]
        );
      }
      const partnerRes = await fetch(`/api/partner-config?projectId=${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      }).catch(() => null);
      if (partnerRes?.ok) {
        const partnerJson = await partnerRes.json().catch(() => null);
        const cfg = partnerJson?.config;
        if (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) {
          setPartnerBaseConfig(cfg as Record<string, unknown>);
          setPartnerRates({
            salesPartner: Number((cfg as Record<string, any>)?.salesPartner?.commissionPercent ?? 1.5),
            referral: Number((cfg as Record<string, any>)?.referralPartner?.defaultAmount ?? 1),
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `skema_${Date.now()}`,
        label: 'Skema Baru',
        sePercent: 2,
        tlPercent: 0.5,
        smPercent: 0.5,
        affiliatorPercent: 0,
      },
    ]);
  };

  const handleDeleteRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUpdateField = (
    id: string,
    field: keyof PaymentCommissionRow,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        if (field === 'label') return { ...r, label: value };
        const parsed = Number(value.replace(',', '.'));
        return { ...r, [field]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0 };
      })
    );
  };

  const handleSave = async () => {
    setError(null);
    setNotice(null);
    // Komisi Mitra & Referral dikelola di card terpisah (/api/partner-config) agar tidak menabrak pagu internal 3,5%.
    const sanitizedRows = rows.map((r) => ({ ...r, affiliatorPercent: 0 }));
    for (const r of sanitizedRows) {
      const sum = Math.round((r.sePercent + r.tlPercent + r.smPercent) * 100) / 100;
      if (sum > capPercent + 0.001) {
        setError(
          `Total komisi internal pada "${r.label}" (${sum}%) melebihi pagu komisi perusahaan ${capPercent}%. Kurangi terlebih dahulu.`
        );
        return;
      }
    }
    setSaving(true);
    try {
      const session = loadAuthSession();
      const res = await fetch('/api/commission-rules', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({
          projectId,
          ...shares,
          companyCommissionCapPercent: capPercent,
          paymentRules: sanitizedRows,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal menyimpan komisi.');
      if (isSuperAdmin) {
        const baseCfg = (partnerBaseConfig || {}) as Record<string, any>;
        const partnerPayload = {
          ...baseCfg,
          projectId,
          projectName,
          updatedAt: new Date().toISOString(),
          referralPartner: {
            ...(baseCfg.referralPartner || {}),
            feeType: baseCfg.referralPartner?.feeType || 'PERCENTAGE',
            defaultAmount: partnerRates.referral,
          },
          salesPartner: {
            ...(baseCfg.salesPartner || {}),
            commissionPercent: partnerRates.salesPartner,
          },
        };
        const pRes = await fetch('/api/partner-config', {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
          },
          body: JSON.stringify({ projectId, config: partnerPayload }),
        });
        const pJson = await pRes.json().catch(() => ({}));
        if (!pRes.ok || !pJson?.ok) {
          throw new Error(pJson?.error || 'Skema internal tersimpan, tetapi komisi mitra gagal disimpan.');
        }
      }
      setNotice('Aturan komisi berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan komisi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <PageLoadingState message="Memuat pengaturan komisi proyek..." />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-8">
      <header className="bg-white border-2 border-warmborder rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-terracotta">Pengelolaan Komisi (CRUD)</p>
          <h1 className="text-2xl font-extrabold text-espresso mt-0.5">{projectName}</h1>
          <p className="text-base text-warmmuted mt-1">
            Pagu maksimal komisi perusahaan: <strong className="text-terracotta">{String(capPercent).replace('.', ',')}%</strong> per transaksi.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={handleAddRow}
            className="min-h-[50px] px-4 rounded-xl border-2 border-espresso bg-white text-espresso text-base font-extrabold inline-flex items-center justify-center gap-2 hover:bg-sandstone shrink-0"
          >
            <Plus className="size-5" aria-hidden="true" />
            <span>Tambah Skema</span>
          </button>
        )}
      </header>

      {error && <PageErrorState title="Periksa angka komisi" message={error} />}
      {notice && (
        <div role="status" className="rounded-2xl border-2 border-lime-700/40 bg-lime-50 p-4 flex items-center gap-2.5 text-olive font-extrabold text-base">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {rows.length === 0 ? (
        <PageEmptyState
          title="Belum ada skema komisi"
          description="Tambahkan skema komisi per cara pembayaran (Cash Keras, Cicilan, KPR) dalam batas pagu 3,5%."
          actionLabel={canManage ? 'Tambah Skema Komisi' : undefined}
          onAction={canManage ? handleAddRow : undefined}
        />
      ) : (
        <div className="space-y-4">
          {rows.map((r) => {
            const totalRow = Math.round((r.sePercent + r.tlPercent + r.smPercent) * 100) / 100;
            const overCap = totalRow > capPercent + 0.001;
            const seRemainForLeadPartner = Math.max(
              0,
              Math.round((r.sePercent - partnerRates.salesPartner) * 100) / 100
            );
            return (
              <section key={r.id} className="bg-white border-2 border-warmborder rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <label htmlFor={`comm-label-${r.id}`} className="block text-sm font-bold text-warmmuted mb-1">
                      Nama Skema Pembayaran
                    </label>
                    <input
                      id={`comm-label-${r.id}`}
                      type="text"
                      disabled={!canManage}
                      value={r.label}
                      onChange={(e) => handleUpdateField(r.id, 'label', e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-warmborder bg-white text-base font-extrabold text-espresso"
                    />
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(r.id)}
                      aria-label={`Hapus skema ${r.label}`}
                      className="mt-6 size-12 rounded-xl border-2 border-rose-300 bg-rose-50 text-rose-700 grid place-items-center hover:bg-rose-100 shrink-0"
                    >
                      <Trash2 className="size-5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'sePercent' as const, title: 'SE (%)' },
                    { key: 'tlPercent' as const, title: 'TL (%)' },
                    { key: 'smPercent' as const, title: 'SM (%)' },
                  ].map((f) => (
                    <div key={f.key}>
                      <label htmlFor={`comm-${r.id}-${f.key}`} className="block text-sm font-bold text-espresso mb-1">
                        {f.title}
                      </label>
                      <input
                        id={`comm-${r.id}-${f.key}`}
                        type="number"
                        step="0.1"
                        min="0"
                        max={capPercent}
                        disabled={!canManage}
                        value={r[f.key]}
                        onChange={(e) => handleUpdateField(r.id, f.key, e.target.value)}
                        className="w-full min-h-[48px] px-3 rounded-xl border-2 border-warmborder bg-white text-base font-bold text-espresso tabular-nums"
                      />
                    </div>
                  ))}
                </div>

                <div
                  className={`rounded-xl px-4 py-2.5 flex items-center justify-between text-sm font-extrabold ${
                    overCap ? 'bg-rose-100 text-rose-800' : 'bg-sandstone text-espresso'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Percent className="size-4" aria-hidden="true" />
                    Total Komisi Internal Skema Ini
                  </span>
                  <span className="tabular-nums">
                    {String(totalRow).replace('.', ',')}% / {String(capPercent).replace('.', ',')}%
                  </span>
                </div>
                <p className="text-xs text-warmmuted">
                  Jika closing dibawa &amp; ditemani Mitra/SP: Mitra{' '}
                  <strong className="text-espresso">{String(partnerRates.salesPartner).replace('.', ',')}%</strong>
                  {' · '}Sisa untuk SE di atasnya{' '}
                  <strong className="text-espresso">{String(seRemainForLeadPartner).replace('.', ',')}%</strong>
                  {' '}(dari porsi SE {String(r.sePercent).replace('.', ',')}%).
                </p>
              </section>
            );
          })}
        </div>
      )}

      {/* Card Khusus: Komisi Mitra / Sales Partner & Referral (Di Luar Pagu 3,5%) */}
      <section className="bg-white border-2 border-terracotta/40 rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-terracotta">
            Card Khusus · Di Luar Pagu Internal {String(capPercent).replace('.', ',')}%
          </p>
          <h2 className="text-lg font-extrabold text-espresso mt-0.5">
            Komisi Mitra (Sales Partner) &amp; Referral (%)
          </h2>
          <p className="text-xs text-warmmuted mt-1">
            Dipisahkan dari pagu 3,5% agar tidak bentrok dengan skema internal. Jika Mitra/SP membawa &amp; menemani lead sampai closing, Mitra mendapat tarif Mitra dan sisanya dari porsi SE dialokasikan untuk SE di atasnya; jika hanya kirim lead (Referral), mendapat tarif Referral (1%).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="partner-sp-rate" className="block text-sm font-bold text-espresso mb-1">
              Mitra / SP (Menemani s.d. Closing) (%)
            </label>
            <input
              id="partner-sp-rate"
              type="number"
              step="0.1"
              min="0"
              max="100"
              disabled={!isSuperAdmin}
              value={partnerRates.salesPartner}
              onChange={(e) => {
                const parsed = Number(e.target.value.replace(',', '.'));
                setPartnerRates((prev) => ({
                  ...prev,
                  salesPartner: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                }));
              }}
              className="w-full min-h-[48px] px-3 rounded-xl border-2 border-warmborder bg-white text-base font-bold text-espresso tabular-nums disabled:opacity-75"
            />
          </div>
          <div>
            <label htmlFor="partner-ref-rate" className="block text-sm font-bold text-espresso mb-1">
              Referral (Kirim Lead Saja) (%)
            </label>
            <input
              id="partner-ref-rate"
              type="number"
              step="0.1"
              min="0"
              max="100"
              disabled={!isSuperAdmin}
              value={partnerRates.referral}
              onChange={(e) => {
                const parsed = Number(e.target.value.replace(',', '.'));
                setPartnerRates((prev) => ({
                  ...prev,
                  referral: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                }));
              }}
              className="w-full min-h-[48px] px-3 rounded-xl border-2 border-warmborder bg-white text-base font-bold text-espresso tabular-nums disabled:opacity-75"
            />
          </div>
        </div>

        {!isSuperAdmin && (
          <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            Perubahan tarif Mitra &amp; Referral dikelola oleh Superadmin Platform / IT. Anda tetap dapat mengubah komisi SE, TL, dan SM per skema di atas.
          </p>
        )}
      </section>

      {canManage && rows.length > 0 && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="w-full min-h-[56px] px-6 rounded-2xl bg-terracotta text-white text-lg font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
        >
          <Save className="size-5" aria-hidden="true" />
          <span>{saving ? 'Menyimpan Perubahan...' : 'Simpan Pengaturan Komisi'}</span>
        </button>
      )}
    </div>
  );
};
