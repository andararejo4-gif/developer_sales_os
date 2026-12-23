import React, { useCallback, useEffect, useState } from 'react';
import { Settings2, ShieldAlert, UserPlus } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

export const BankSettingsAndSummaryPanel: React.FC<{
  bankRole: string;
  onRefreshApps: () => Promise<void>;
}> = ({ bankRole, onRefreshApps }) => {
  const isBankAdmin = bankRole === 'BANK_ADMIN';
  const [settings, setSettings] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [blockedTenants, setBlockedTenants] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [showAdminTab, setShowAdminTab] = useState(false);

  // Form states
  const [areasText, setAreasText] = useState('');
  const [stagesText, setStagesText] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPass, setStaffPass] = useState('');
  const [blockTenantId, setBlockTenantId] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const authHeaders = () => {
    const token = loadAuthSession()?.token || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadSettings = useCallback(async () => {
    const res = await fetch('/api/bank-portal/settings', { headers: authHeaders() });
    const json = await res.json();
    if (res.ok && json.ok) {
      setSettings(json.settings);
      setSummary(json.summary);
      setBlockedTenants(Array.isArray(json.blockedTenants) ? json.blockedTenants : []);
      setAreasText(Array.isArray(json.settings?.service_areas) ? json.settings.service_areas.join(', ') : '');
      setStagesText(Array.isArray(json.settings?.bank_stages) ? json.settings.bank_stages.join(', ') : '');
    }
    if (isBankAdmin) {
      const sRes = await fetch('/api/bank-portal/staff', { headers: authHeaders() });
      const sJson = await sRes.json();
      if (sRes.ok && sJson.ok) setStaff(Array.isArray(sJson.staff) ? sJson.staff : []);
    }
  }, [isBankAdmin]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const toggleAccepting = async () => {
    if (!settings) return;
    const res = await fetch('/api/bank-portal/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ isAcceptingSubmissions: !settings.is_accepting_submissions }),
    });
    if (res.ok) {
      setMsg('Status penerimaan pengajuan diperbarui.');
      await loadSettings();
    }
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/bank-portal/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({
        serviceAreas: areasText.split(',').map((s) => s.trim()).filter(Boolean),
        bankStages: stagesText.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      setMsg('Pengaturan wilayah & tahap KPR bank disimpan.');
      await loadSettings();
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/bank-portal/staff', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ name: staffName, email: staffEmail, password: staffPass }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setMsg(json.error || 'Gagal menambah staf bank.');
      return;
    }
    setStaffName('');
    setStaffEmail('');
    setStaffPass('');
    setMsg('Staf bank (BANK_STAFF) berhasil ditambahkan.');
    await loadSettings();
  };

  const handleBlockTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/bank-portal/blocks', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ tenantId: blockTenantId, reason: blockReason }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setMsg(json.error || 'Gagal memblokir tenant.');
      return;
    }
    setBlockTenantId('');
    setBlockReason('');
    setMsg('Tenant diblokir dan dicatat ke audit log.');
    await loadSettings();
    await onRefreshApps();
  };

  return (
    <div className="space-y-4">
      {/* Ringkasan Bank */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-warmborder rounded-2xl p-3.5 shadow-2xs">
            <div className="text-[10px] font-bold uppercase text-warmmuted">Dokumen Menunggu Review</div>
            <div className="text-xl font-extrabold text-terracotta mt-1">{summary.docsPendingReview}</div>
          </div>
          <div className="bg-white border border-warmborder rounded-2xl p-3.5 shadow-2xs">
            <div className="text-[10px] font-bold uppercase text-warmmuted">Total Pengajuan Masuk</div>
            <div className="text-xl font-extrabold text-espresso mt-1">{summary.totalApplications}</div>
          </div>
          <div className="bg-white border border-warmborder rounded-2xl p-3.5 shadow-2xs">
            <div className="text-[10px] font-bold uppercase text-warmmuted">Rata-rata Waktu Proses</div>
            <div className="text-xl font-extrabold text-espresso mt-1">{summary.avgProcessHours} jam</div>
          </div>
          <div className="bg-white border border-warmborder rounded-2xl p-3.5 shadow-2xs flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase text-warmmuted">Penerimaan Pengajuan</div>
              <div className="text-xs font-extrabold text-espresso mt-1">
                {settings?.is_accepting_submissions ? 'Menerima' : 'Tutup'}
              </div>
            </div>
            {isBankAdmin && (
              <button
                type="button"
                onClick={() => setShowAdminTab((v) => !v)}
                className="px-2.5 py-1.5 rounded-xl border border-warmborder text-xs font-bold hover:bg-sandstone cursor-pointer inline-flex items-center gap-1"
              >
                <Settings2 className="size-3.5" />
                <span>{showAdminTab ? 'Tutup' : 'Pengaturan'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
          {msg}
        </div>
      )}

      {/* Pengaturan Khusus BANK_ADMIN */}
      {isBankAdmin && showAdminTab && (
        <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warmborder pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-espresso">Pengaturan Bank &amp; Tim (BANK_ADMIN)</h3>
              <p className="text-xs text-warmmuted">Atur penerimaan pengajuan, wilayah, tahap KPR, staf (maks 3), dan blokir tenant.</p>
            </div>
            <button
              type="button"
              onClick={() => void toggleAccepting()}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                settings?.is_accepting_submissions ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-800'
              }`}
            >
              {settings?.is_accepting_submissions ? 'Status: Menerima Pengajuan' : 'Status: Tutup Pengajuan'}
            </button>
          </div>

          <form onSubmit={saveConfig} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-espresso mb-1">Wilayah Layanan (pisahkan koma)</label>
              <input
                value={areasText}
                onChange={(e) => setAreasText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-warmborder"
              />
            </div>
            <div>
              <label className="block font-bold text-espresso mb-1">Tahap KPR Bank (pisahkan koma)</label>
              <input
                value={stagesText}
                onChange={(e) => setStagesText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-warmborder"
              />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="px-4 py-2 rounded-xl bg-espresso text-white font-bold cursor-pointer">
                Simpan Pengaturan Bank
              </button>
            </div>
          </form>

          {/* Kelola BANK_STAFF (maks 3) */}
          <div className="pt-3 border-t border-warmborder space-y-3 text-xs">
            <div className="font-extrabold text-espresso flex items-center gap-1.5">
              <UserPlus className="size-4 text-terracotta" />
              <span>Akun Staf Bank (Maksimal 3 BANK_STAFF Aktif)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {staff.map((st) => (
                <div key={st.id} className="p-2.5 rounded-xl bg-sandstone border border-warmborder flex justify-between">
                  <div>
                    <div className="font-bold">{st.name || st.user_email}</div>
                    <div className="text-[11px] text-warmmuted">{st.user_email}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-warmborder h-fit">
                    {st.role}
                  </span>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Nama Staf" className="px-3 py-2 rounded-xl border border-warmborder" />
              <input type="email" required value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Email Staf" className="px-3 py-2 rounded-xl border border-warmborder" />
              <input type="password" required value={staffPass} onChange={(e) => setStaffPass(e.target.value)} placeholder="Kata Sandi" className="px-3 py-2 rounded-xl border border-warmborder" />
              <button type="submit" className="px-3 py-2 rounded-xl bg-terracotta text-white font-bold cursor-pointer">
                Tambah BANK_STAFF
              </button>
            </form>
          </div>

          {/* Blokir Tenant */}
          <div className="pt-3 border-t border-warmborder space-y-2.5 text-xs">
            <div className="font-extrabold text-rose-800 flex items-center gap-1.5">
              <ShieldAlert className="size-4" />
              <span>Blokir Tenant (Developer) yang Menyalahgunakan</span>
            </div>
            {blockedTenants.map((bt) => (
              <div key={bt.id} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                <span>
                  <strong>{bt.company_name || bt.tenant_id}</strong>: {bt.reason}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/bank-portal/blocks?tenantId=${encodeURIComponent(bt.tenant_id)}`, {
                      method: 'DELETE',
                      headers: authHeaders(),
                    });
                    await loadSettings();
                  }}
                  className="text-[11px] font-bold text-espresso underline cursor-pointer"
                >
                  Buka Blokir
                </button>
              </div>
            ))}
            <form onSubmit={handleBlockTenant} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input required value={blockTenantId} onChange={(e) => setBlockTenantId(e.target.value)} placeholder="Tenant ID (mis. andara_rejo_makmur)" className="px-3 py-2 rounded-xl border border-warmborder" />
              <input required value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="Alasan pemblokiran" className="px-3 py-2 rounded-xl border border-warmborder" />
              <button type="submit" className="px-3 py-2 rounded-xl bg-rose-700 text-white font-bold cursor-pointer">
                Blokir Tenant
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
