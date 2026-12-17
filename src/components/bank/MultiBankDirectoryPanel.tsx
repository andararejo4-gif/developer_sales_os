import React, { useCallback, useEffect, useState } from 'react';
import { Landmark, Send, Star } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface DirectoryBank {
  id: string;
  bank_code: string;
  name: string;
  bank_type: string;
  service_areas: string[];
  kpr_products: string[];
  required_doc_types: string[];
  avg_response_hours: number;
  is_accepting_submissions: boolean;
  is_favorite: boolean;
  is_blocked_for_tenant: boolean;
}

interface BookingSummary {
  id: string;
  document_number: string;
  buyer_name: string;
  unit_code: string;
  payment_method: string;
  price_snapshot_idr: number | string;
}

export const MultiBankDirectoryPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const [banks, setBanks] = useState<DirectoryBank[]>([]);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [bankFilterType, setBankFilterType] = useState<string>('');
  const [enabled, setEnabled] = useState(true);
  const [busyBankId, setBusyBankId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const authHeaders = () => {
    const token = loadAuthSession()?.token || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadData = useCallback(async () => {
    const [dRes, bRes] = await Promise.all([
      fetch(`/api/banks/directory${bankFilterType ? `?bankType=${encodeURIComponent(bankFilterType)}` : ''}`, {
        headers: authHeaders(),
      }),
      fetch(`/api/bookings?projectId=${encodeURIComponent(projectId)}`, { headers: authHeaders() }),
    ]);
    const dJson = await dRes.json();
    const bJson = await bRes.json();
    if (dRes.ok && dJson.ok) {
      setEnabled(Boolean(dJson.enabled));
      setBanks(Array.isArray(dJson.banks) ? dJson.banks : []);
    }
    if (bRes.ok && bJson.ok) {
      const kprBookings = (Array.isArray(bJson.bookings) ? bJson.bookings : []).filter((b: BookingSummary) =>
        String(b.payment_method || '').toUpperCase().includes('KPR')
      );
      setBookings(kprBookings);
      if (!selectedBookingId && kprBookings[0]) setSelectedBookingId(String(kprBookings[0].id));
    }
  }, [projectId, bankFilterType, selectedBookingId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleFavorite = async (bank: DirectoryBank) => {
    await fetch('/api/banks/favorite', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ bankId: bank.id, isFavorite: !bank.is_favorite }),
    });
    await loadData();
  };

  const submitToBank = async (bank: DirectoryBank) => {
    if (!selectedBookingId) {
      setMsg('Pilih booking metode KPR terlebih dahulu.');
      return;
    }
    setBusyBankId(bank.id);
    setMsg(null);
    try {
      const res = await fetch('/api/kpr/multi-bank/submit', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          projectId,
          bookingId: selectedBookingId,
          bankId: bank.id,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMsg(json.error || 'Gagal mengajukan ke bank.');
        return;
      }
      setMsg(`Berhasil diajukan ke ${bank.name} (${json.sharedCount} dokumen KPR siap disetujui pembeli).`);
    } finally {
      setBusyBankId(null);
    }
  };

  return (
    <div className="bg-white border border-warmborder rounded-2xl p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-espresso flex items-center gap-2">
            <Landmark className="size-4 text-terracotta" />
            <span>Direktori Bank / BPR &amp; Pengajuan Multi-Bank</span>
          </h3>
          <p className="text-xs text-warmmuted">
            Pilih bank terverifikasi mana pun untuk mengajukan KPR pemohon (mendukung paralel multi-bank).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedBookingId}
            onChange={(e) => setSelectedBookingId(e.target.value)}
            className="text-xs border border-warmborder rounded-xl px-3 py-1.5 bg-white font-semibold"
          >
            {bookings.length === 0 ? (
              <option value="">Belum ada booking KPR terbit</option>
            ) : (
              bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.buyer_name} — {b.unit_code} ({b.document_number})
                </option>
              ))
            )}
          </select>
          <select
            value={bankFilterType}
            onChange={(e) => setBankFilterType(e.target.value)}
            className="text-xs border border-warmborder rounded-xl px-3 py-1.5 bg-white font-semibold"
          >
            <option value="">Semua Jenis Bank</option>
            <option value="BANK_UMUM">Bank Umum</option>
            <option value="BANK_SYARIAH">Bank Syariah</option>
            <option value="BPR">BPR</option>
          </select>
        </div>
      </div>

      {!enabled && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
          Modul Dashboard Bank sedang dinonaktifkan oleh Superadmin TI.
        </div>
      )}

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {banks.map((b) => (
          <div key={b.id} className="p-3.5 rounded-xl border border-warmborder bg-[#FAF7F2] space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-espresso">{b.name}</div>
                <div className="text-[11px] text-warmmuted">
                  {b.bank_type.replace(/_/g, ' ')} &middot; Respons ~{b.avg_response_hours || 24} jam
                </div>
              </div>
              <button
                type="button"
                onClick={() => void toggleFavorite(b)}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  b.is_favorite ? 'bg-amber-100 border-amber-300 text-amber-700' : 'bg-white border-warmborder text-warmmuted'
                }`}
                title="Tandai Favorit"
              >
                <Star className="size-3.5" />
              </button>
            </div>
            <div className="text-[11px] text-warmmuted">
              Wilayah: {(b.service_areas || []).join(', ')}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] font-bold text-emerald-800">
                {b.is_blocked_for_tenant
                  ? 'Diblokir oleh bank'
                  : b.is_accepting_submissions
                  ? 'Menerima Pengajuan'
                  : 'Tutup Sementara'}
              </span>
              <button
                type="button"
                disabled={!enabled || !b.is_accepting_submissions || b.is_blocked_for_tenant || busyBankId === b.id || !selectedBookingId}
                onClick={() => void submitToBank(b)}
                className="px-3 py-1.5 rounded-xl bg-espresso text-white text-[11px] font-bold hover:opacity-90 disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
              >
                <Send className="size-3" />
                <span>{busyBankId === b.id ? 'Mengirim...' : 'Ajukan ke Bank'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
