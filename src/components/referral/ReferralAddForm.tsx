import React, { memo, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import type { PartnerSchemeCustomConfig } from '../../lib/foundations/partner-scheme-config';
import { loadUnitsForProject } from '../../lib/projects/projects-data';
import type { ReferralLeadRecord } from '../ReferralProgramPage';
import { CustomDropdown } from '../ui/CustomDropdown';

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

function formatNominalId(num: number): string {
  return num.toLocaleString('id-ID');
}

interface ReferralAddFormProps {
  projectId: string;
  projectName: string;
  userRole: string;
  isExternalPartner: boolean;
  loggedInPartnerName: string;
  loggedInPartnerPhone: string;
  partnerConfig: PartnerSchemeCustomConfig;
  onClose: () => void;
  onToast: (msg: string) => void;
  onSaved: (effectivePartnerRole: 'REFERRAL_PARTNER' | 'SALES_PARTNER') => Promise<void>;
}

export const ReferralAddForm: React.FC<ReferralAddFormProps> = memo(({
  projectId,
  projectName,
  userRole,
  isExternalPartner,
  loggedInPartnerName,
  loggedInPartnerPhone,
  partnerConfig,
  onClose,
  onToast,
  onSaved,
}) => {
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

  const unitOpts = useMemo(() => {
    const projectUnits = loadUnitsForProject(projectId);
    const rawOptions = Array.from(
      new Set(projectUnits.map((u) => `${u.cluster} - ${u.namaUnit} (${u.tipeUnit})`))
    );
    return rawOptions.length > 0
      ? rawOptions.map((opt) => ({ value: opt, label: opt }))
      : [{ value: `${projectName} - Unit Utama`, label: `${projectName} - Unit Utama` }];
  }, [projectId, projectName]);

  const handleSubmit = async (e: React.FormEvent) => {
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
      onToast('Nama calon pembeli wajib diisi');
      return;
    }

    if (userRole === 'SALES_PARTNER' && (!friendPhone.trim() || !domicile.trim() || !salesNotes.trim())) {
      onToast('Nomor WhatsApp, Domisili, dan Catatan Kebutuhan wajib diisi');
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
          onToast(jsonPipeline.error || 'Gagal menyimpan lead ke Pipeline.');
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
        await onSaved(effectivePartnerRole);
        onToast(
          userRole === 'SALES_PARTNER'
            ? 'Lead mitra tersimpan, dianalisis AI, dan masuk ke Pipeline Follow-up.'
            : `Data ${effectivePartnerRole === 'SALES_PARTNER' ? 'Sales Partner' : 'Referral'} tersimpan & masuk antrean lead.`
        );
      } else {
        onToast(json.error || 'Gagal menyimpan data referral.');
      }
    } catch {
      onToast('Gagal menghubungi server.');
    } finally {
      setSubmittingLead(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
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
          <CustomDropdown
            ariaLabel="Unit & Cluster Minat"
            value={unitInterest}
            onChange={setUnitInterest}
            variant="compact"
            placeholder="Pilih Tipe / Unit..."
            triggerClassName="bg-[#F5FAF6]"
            options={[{ value: '', label: 'Pilih Tipe / Unit...' }, ...unitOpts]}
          />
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
          onClick={onClose}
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
  );
});
ReferralAddForm.displayName = 'ReferralAddForm';
