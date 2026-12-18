import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Landmark, ShieldAlert, Wrench } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

export const PlatformBankControlCard: React.FC = () => {
  const [banks, setBanks] = useState<any[]>([]);
  const [overview, setOverview] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const authHeaders = () => {
    const token = loadAuthSession()?.token || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadAll = useCallback(async () => {
    try {
      const [bRes, oRes] = await Promise.all([
        fetch('/api/platform/banks', { headers: authHeaders() }),
        fetch('/api/platform/kpr-overview', { headers: authHeaders() }),
      ]);
      const [bJson, oJson] = await Promise.all([bRes.json(), oRes.json()]);
      if (bRes.ok && bJson.ok) setBanks(Array.isArray(bJson.banks) ? bJson.banks : []);
      if (oRes.ok && oJson.ok) setOverview(oJson);
    } catch {
      /* abaikan error jaringan sementara */
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const verifyBank = async (bankId: string, status: 'VERIFIED' | 'SUSPENDED') => {
    setMsg(null);
    const res = await fetch('/api/platform/banks/verify', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ bankId, status }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setMsg(`Status bank diperbarui menjadi ${status}.`);
      await loadAll();
    }
  };

  const overwriteTemp = async (app: any) => {
    const nextStage = window.prompt(
      'Masukkan Tahap KPR sementara (khusus selama belum ada bank aktif):',
      app.bank_stage || 'Verifikasi Dokumen'
    );
    if (!nextStage || !nextStage.trim()) return;
    const res = await fetch('/api/platform/kpr-overwrite', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        applicationId: app.id,
        bankStage: nextStage.trim(),
        status: app.status === 'MENUNGGU_PERSETUJUAN_PEMBELI' ? 'DALAM_REVIEW_BANK' : app.status,
        note: 'Overwrite sementara oleh Superadmin TI',
      }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setMsg(`Pengajuan ${app.unit_code} di-overwrite sementara ke tahap "${nextStage.trim()}".`);
      await loadAll();
    }
  };

  return (
    <div className="rounded-2xl border border-warmborder bg-white p-4 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Landmark className="size-4 text-terracotta" />
        <div>
          <h4 className="text-xs font-extrabold text-espresso uppercase tracking-wider">
            Admin Platform: Verifikasi Bank, Pemblokiran, &amp; Overwrite Sementara
          </h4>
          <p className="text-[11px] text-warmmuted">
            Metrik agregat pengajuan lintas tenant (tanpa membuka dokumen pribadi pembeli).
          </p>
        </div>
      </div>

      {msg && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          {msg}
        </div>
      )}

      {/* Verifikasi Bank */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase text-warmmuted">Direktori &amp; Onboarding Bank</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {banks.map((b) => (
            <div key={b.id} className="p-3 rounded-xl border border-warmborder bg-sandstone/20 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-espresso">{b.name}</div>
                <div className="text-[11px] text-warmmuted">
                  {b.bank_type.replace(/_/g, ' ')} &middot; Status: <strong>{(b.verification_status || '').replace(/_/g, ' ')}</strong>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {b.verification_status !== 'VERIFIED' && (
                  <button
                    type="button"
                    onClick={() => void verifyBank(b.id, 'VERIFIED')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="size-3" />
                    <span>Verifikasi</span>
                  </button>
                )}
                {b.verification_status !== 'SUSPENDED' && (
                  <button
                    type="button"
                    onClick={() => void verifyBank(b.id, 'SUSPENDED')}
                    className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                  >
                    Tangguhkan
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pemblokiran Tenant oleh Bank */}
      {overview?.tenantBlocks && overview.tenantBlocks.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase text-rose-700 flex items-center gap-1">
            <ShieldAlert className="size-3.5" />
            <span>Tinjauan Pemblokiran Tenant oleh Bank</span>
          </div>
          {overview.tenantBlocks.map((blk: any) => (
            <div key={blk.id} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs">
              <strong>{blk.bank_name}</strong> memblokir <strong>{blk.developer_name || blk.tenant_id}</strong>: {blk.reason}
            </div>
          ))}
        </div>
      )}

      {/* Ringkasan Agregat & Overwrite Sementara */}
      {overview?.recentApplications && overview.recentApplications.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase text-warmmuted">
            Pengajuan KPR Lintas Tenant (Tanpa Dokumen Pribadi) &amp; Overwrite Sementara
          </div>
          <div className="space-y-1.5">
            {overview.recentApplications.slice(0, 8).map((app: any) => (
              <div key={app.id} className="p-2.5 rounded-xl border border-warmborder bg-sandstone/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <strong>{app.developer_name || app.tenant_id}</strong> &rarr; {app.bank_name} ({app.unit_code})
                  <div className="text-[11px] text-warmmuted">
                    Tahap: <strong>{(app.bank_stage || '').replace(/_/g, ' ')}</strong> &middot; Status: {(app.status || '').replace(/_/g, ' ')}
                    {app.overwritten_by && <span className="text-amber-700"> (Overwrite: {app.overwritten_by})</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void overwriteTemp(app)}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Wrench className="size-3" />
                  <span>Overwrite Sementara</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
