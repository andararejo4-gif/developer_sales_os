import React, { useEffect, useState } from 'react';
import { Loader2, Send, ShieldAlert, X } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface LeadOption {
  id: string;
  full_name: string;
  phone_wa?: string;
  unit_interest?: string;
  stage?: string;
  project_id?: string;
}

interface EscalationRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  units?: Array<{ id: string; namaUnit: string; cluster?: string }>;
  onSubmitted?: (created: any) => void;
}

const ESCALATION_TYPES = [
  'Diskon Khusus',
  'Refund Booking',
  'Skema Pembayaran Khusus',
  'Keringanan DP / Tenor',
];

export const EscalationRequestModal: React.FC<EscalationRequestModalProps> = ({
  isOpen,
  onClose,
  projectId,
  projectName,
  units = [],
  onSubmitted,
}) => {
  const [jenis, setJenis] = useState<string>('Diskon Khusus');
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [pembeli, setPembeli] = useState<string>('');
  const [unit, setUnit] = useState<string>('');
  const [nilai, setNilai] = useState<string>('');
  const [alasan, setAlasan] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const loadLeads = async () => {
      setLoadingLeads(true);
      try {
        const token = loadAuthSession()?.token;
        const res = await fetch('/api/pipeline/leads', {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.ok && Array.isArray(json.leads)) {
          const list = (json.leads as LeadOption[]).filter(
            (l) => !l.project_id || l.project_id === projectId
          );
          setLeads(list);
        }
      } catch {
        /* fallback input manual jika offline */
      } finally {
        if (!cancelled) setLoadingLeads(false);
      }
    };
    void loadLeads();
    return () => {
      cancelled = true;
    };
  }, [isOpen, projectId]);

  if (!isOpen) return null;

  const handleSelectLead = (val: string) => {
    setSelectedLeadId(val);
    if (!val || val === '__manual__') {
      if (val === '__manual__') setPembeli('');
      return;
    }
    const picked = leads.find((l) => l.id === val);
    if (picked) {
      setPembeli(picked.full_name || '');
      if (picked.unit_interest && picked.unit_interest !== '-') {
        setUnit(picked.unit_interest);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pembeli.trim() || !unit.trim() || !nilai.trim()) {
      setErrorMsg('Nama pembeli/lead, unit/kavling, dan nilai pengajuan wajib diisi.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const token = loadAuthSession()?.token;
      const res = await fetch('/api/escalations', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          projectId,
          proyek: projectName,
          jenis,
          pembeli: pembeli.trim(),
          unit: unit.trim(),
          nilai: nilai.trim(),
          rekomendasiAi: alasan.trim() || 'Pengajuan manual oleh tim operasional untuk evaluasi Direksi.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Gagal mengirim pengajuan eskalasi.');
        return;
      }
      onSubmitted?.(data.escalation);
      setSelectedLeadId('');
      setPembeli('');
      setUnit('');
      setNilai('');
      setAlasan('');
      onClose();
    } catch {
      setErrorMsg('Koneksi ke server gagal saat mengirim eskalasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-warmborder shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-warmborder">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-amber-100 text-amber-800 grid place-items-center shrink-0">
              <ShieldAlert className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-espresso">
                Ajukan Eskalasi Diskon / Refund
              </h3>
              <p className="text-[11px] text-warmmuted">
                {projectName} · Diteruskan ke Meja Persetujuan Direksi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="size-3.5" />
            <span>Tutup</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-3 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold text-espresso mb-1">Jenis Eskalasi</label>
            <select
              value={jenis}
              onChange={(e) => setJenis(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-warmborder bg-white text-xs font-semibold text-espresso"
            >
              {ESCALATION_TYPES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-espresso mb-1">
                Pilih Pembeli / Lead * {loadingLeads && <span className="text-warmmuted font-normal">(memuat...)</span>}
              </label>
              <select
                value={selectedLeadId}
                onChange={(e) => handleSelectLead(e.target.value)}
                required={selectedLeadId !== '__manual__'}
                className="w-full h-10 px-3 rounded-xl border border-warmborder bg-white text-xs font-semibold text-espresso"
              >
                <option value="">-- Pilih Lead ({leads.length}) --</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name}
                    {l.unit_interest && l.unit_interest !== '-' ? ` · ${l.unit_interest}` : ''}
                    {l.phone_wa ? ` (${l.phone_wa})` : ''}
                  </option>
                ))}
                <option value="__manual__">+ Ketik Nama Manual</option>
              </select>
              {selectedLeadId === '__manual__' && (
                <input
                  type="text"
                  required
                  value={pembeli}
                  onChange={(e) => setPembeli(e.target.value)}
                  placeholder="Ketik nama pembeli..."
                  className="mt-2 w-full h-10 px-3 rounded-xl border border-warmborder text-xs"
                />
              )}
            </div>
            <div>
              <label className="block font-bold text-espresso mb-1">Unit / Kavling *</label>
              <input
                type="text"
                required
                list="escalation-unit-options"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Contoh: Nagoya A.02"
                className="w-full h-10 px-3 rounded-xl border border-warmborder text-xs"
              />
              {units.length > 0 && (
                <datalist id="escalation-unit-options">
                  {units.map((u) => (
                    <option key={u.id} value={u.namaUnit}>
                      {u.cluster ? `${u.namaUnit} (${u.cluster})` : u.namaUnit}
                    </option>
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div>
            <label className="block font-bold text-espresso mb-1">
              Nilai Diskon / Refund / Keringanan *
            </label>
            <input
              type="text"
              required
              value={nilai}
              onChange={(e) => setNilai(e.target.value)}
              placeholder="Contoh: Rp 15.000.000 atau Diskon 5%"
              className="w-full h-10 px-3 rounded-xl border border-warmborder text-xs"
            />
          </div>

          <div>
            <label className="block font-bold text-espresso mb-1">
              Alasan &amp; Catatan Pendukung
            </label>
            <textarea
              rows={2}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Contoh: Pembeli siap cash keras minggu ini jika mendapat potongan biaya akad..."
              className="w-full p-2.5 rounded-xl border border-warmborder text-xs"
            />
          </div>

          <div className="pt-3 border-t border-warmborder flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-9 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder font-semibold text-espresso cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 h-9 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
              <span>Kirim ke Direksi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
