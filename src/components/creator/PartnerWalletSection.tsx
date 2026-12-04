import React, { useCallback, useEffect, useState } from 'react';
import { Wallet, ArrowDownToLine, CheckCircle2, Clock } from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';

interface PartnerWalletSectionProps {
  projectId: string;
  userName?: string;
  earnedLabel: string;
  totalEarnedIdr: number;
  canApprove?: boolean;
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

export const PartnerWalletSection: React.FC<PartnerWalletSectionProps> = ({
  projectId,
  userName,
  earnedLabel,
  totalEarnedIdr,
  canApprove = false,
}) => {
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [amountIdr, setAmountIdr] = useState('');
  const [bankName, setBankName] = useState('BCA');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState(userName || '');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadWithdrawals = useCallback(async () => {
    try {
      const res = await fetch(`/api/partner-withdrawals?projectId=${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.ok && Array.isArray(json.withdrawals)) {
        setWithdrawals(json.withdrawals);
      }
    } catch {
      /* ignore */
    }
  }, [projectId]);

  useEffect(() => {
    void loadWithdrawals();
  }, [loadWithdrawals]);

  const totalCommitted = withdrawals
    .filter((w) => w.status !== 'DITOLAK')
    .reduce((sum, w) => sum + Number(w.amount_idr || 0), 0);
  const totalTransferred = withdrawals
    .filter((w) => w.status === 'DITRANSFER')
    .reduce((sum, w) => sum + Number(w.amount_idr || 0), 0);
  const availableBalance = Math.max(0, totalEarnedIdr - totalCommitted);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.floor(Number(amountIdr.replace(/\D/g, '')) || 0);
    if (numericAmount < 1000) {
      setMessage('Minimal penarikan Rp 1.000.');
      return;
    }
    if (numericAmount > availableBalance) {
      setMessage('Nominal melebihi saldo tersedia.');
      return;
    }
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/partner-withdrawals', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          amountIdr: numericAmount,
          bankName,
          accountNumber,
          accountHolder,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setAmountIdr('');
        setAccountNumber('');
        setShowForm(false);
        setMessage('Pengajuan penarikan saldo berhasil dikirim.');
        await loadWithdrawals();
      } else {
        setMessage(json.error || 'Gagal mengajukan penarikan.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkTransferred = async (id: string) => {
    const res = await fetch('/api/partner-withdrawals', {
      method: 'PATCH',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({ id, status: 'DITRANSFER' }),
    });
    if (res.ok) {
      await loadWithdrawals();
    }
  };

  return (
    <section className="bg-white border border-warmborder rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-warmborder">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-espresso flex items-center gap-2">
            <Wallet className="size-4 text-terracotta" /> Saldo &amp; Penarikan Dana
          </h2>
          <p className="text-xs text-warmmuted mt-0.5">{earnedLabel}</p>
        </div>
        {!canApprove && (
          <button
            type="button"
            onClick={() => {
              setShowForm(!showForm);
              if (!amountIdr && availableBalance > 0) setAmountIdr(String(availableBalance));
            }}
            className="h-9 px-4 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowDownToLine className="size-3.5" />
            <span>{showForm ? 'Tutup Form' : 'Tarik Saldo'}</span>
          </button>
        )}
      </div>

      {message && (
        <div className="px-3.5 py-2 rounded-xl bg-sandstone border border-warmborder text-xs font-semibold text-espresso">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-xl bg-lime-50/70 border border-lime-200">
          <p className="text-[11px] font-bold uppercase text-olive">Saldo Tersedia</p>
          <p className="text-xl font-extrabold text-espresso mt-1">
            Rp {availableBalance.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-sandstone/50 border border-warmborder">
          <p className="text-[11px] font-bold uppercase text-warmmuted">Total Komisi / Insentif</p>
          <p className="text-xl font-extrabold text-espresso mt-1">
            Rp {totalEarnedIdr.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-sandstone/50 border border-warmborder">
          <p className="text-[11px] font-bold uppercase text-warmmuted">Sudah Ditransfer</p>
          <p className="text-xl font-extrabold text-terracotta mt-1">
            Rp {totalTransferred.toLocaleString('id-ID')}
          </p>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleWithdraw} className="p-4 rounded-xl bg-sandstone/40 border border-warmborder grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="font-semibold text-espresso block mb-1">Nominal Penarikan (Rp)</label>
            <input
              type="text"
              inputMode="numeric"
              value={amountIdr}
              onChange={(e) => setAmountIdr(e.target.value)}
              placeholder="Contoh: 50000"
              required
              className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
            />
          </div>
          <div>
            <label className="font-semibold text-espresso block mb-1">Bank / E-Wallet</label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
            >
              <option value="BCA">BCA</option>
              <option value="BRI">BRI</option>
              <option value="Mandiri">Mandiri</option>
              <option value="BSI">BSI</option>
              <option value="GoPay">GoPay</option>
              <option value="OVO">OVO</option>
              <option value="DANA">DANA</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-espresso block mb-1">No. Rekening / E-Wallet</label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Contoh: 0158829100"
              required
              className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
            />
          </div>
          <div>
            <label className="font-semibold text-espresso block mb-1">Atas Nama</label>
            <input
              type="text"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="Nama pemilik rekening"
              required
              className="w-full h-9 px-3 rounded-lg border border-warmborder bg-white text-espresso"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Mengirim...' : 'Kirim Pengajuan Penarikan'}
            </button>
          </div>
        </form>
      )}

      {withdrawals.length > 0 && (
        <div className="divide-y divide-warmborder border border-warmborder rounded-xl overflow-hidden text-xs">
          {withdrawals.map((w) => (
            <div key={w.id} className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white">
              <div>
                <span className="font-bold text-espresso">
                  Rp {Number(w.amount_idr || 0).toLocaleString('id-ID')}
                </span>
                <span className="text-warmmuted ml-2">
                  → {w.bank_name} {w.account_number} a.n {w.account_holder}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {w.status === 'DITRANSFER' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lime-100 text-olive font-bold text-[11px]">
                    <CheckCircle2 className="size-3" /> Sudah Ditransfer
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px]">
                    <Clock className="size-3" /> {w.status}
                  </span>
                )}
                {canApprove && w.status === 'MENUNGGU' && (
                  <button
                    type="button"
                    onClick={() => handleMarkTransferred(w.id)}
                    className="px-2.5 py-1 rounded-lg bg-olive text-white font-bold text-[11px] cursor-pointer"
                  >
                    Tandai Transfer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
