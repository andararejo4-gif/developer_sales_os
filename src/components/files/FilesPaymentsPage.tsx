import { lazy, useCallback, useEffect, useState } from 'react';
import { MessageCircle, RefreshCw } from 'lucide-react';
import type { DashboardView } from '../../lib/navigation/router';

const SecureDocumentVaultPage = lazy(() =>
  import('../SecureDocumentVaultPage').then((m) => ({ default: m.SecureDocumentVaultPage }))
);
const BankSubmissionWorkflowPage = lazy(() =>
  import('../BankSubmissionWorkflowPage').then((m) => ({ default: m.BankSubmissionWorkflowPage }))
);
const TransactionsInvoicesPage = lazy(() =>
  import('../billing/TransactionsInvoicesPage').then((m) => ({ default: m.TransactionsInvoicesPage }))
);

interface FilesPaymentsPageProps {
  role: string;
  projectId: string;
  projectName: string;
  initialTab?: string;
  onOpenView: (view: DashboardView, tab?: string) => void;
}

type TabId = 'booking' | 'berkas' | 'bank' | 'pembayaran';

const TABS: { id: TabId; label: string }[] = [
  { id: 'booking', label: 'Booking' },
  { id: 'berkas', label: 'Berkas Pembeli' },
  { id: 'bank', label: 'Pengajuan Bank' },
  { id: 'pembayaran', label: 'Tagihan' },
];

const BOOKING_STAGE_LABEL: Record<string, string> = {
  BOOKING: 'Booking',
  DP_KPR_PROCESS: 'DP & KPR',
  PPJB_AKAD: 'Akad',
};

interface BookingRow {
  id: string;
  full_name: string;
  phone_wa: string;
  unit_interest: string;
  payment_scheme: string;
  stage: string;
  owner_se_name: string;
}

export function FilesPaymentsPage({
  role,
  projectId,
  projectName,
  initialTab,
  onOpenView,
}: FilesPaymentsPageProps) {
  const [tab, setTab] = useState<TabId>(() => (TABS.some((t) => t.id === initialTab) ? (initialTab as TabId) : 'booking'));
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTab && TABS.some((t) => t.id === initialTab)) setTab(initialTab as TabId);
  }, [initialTab]);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/pipeline/leads');
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Gagal memuat');
      const rows: BookingRow[] = (Array.isArray(json.leads) ? json.leads : [])
        .filter((lead: any) => ['BOOKING', 'DP_KPR_PROCESS', 'PPJB_AKAD'].includes(String(lead.stage)))
        .map((lead: any) => ({
          id: String(lead.id),
          full_name: String(lead.full_name || '-'),
          phone_wa: String(lead.phone_wa || ''),
          unit_interest: String(lead.unit_interest || '-'),
          payment_scheme: String(lead.payment_scheme || '-'),
          stage: String(lead.stage || 'BOOKING'),
          owner_se_name: String(lead.owner_se_name || lead.owner_se_email || '-'),
        }));
      setBookings(rows);
    } catch {
      setError('Daftar booking belum bisa dimuat.');
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'booking' && bookings.length === 0) {
      void loadBookings();
    }
  }, [tab, bookings.length, loadBookings]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
        <h2 className="text-lg font-extrabold text-espresso">Berkas &amp; Pembayaran</h2>
        <p className="text-xs text-warmmuted mt-1">
          Booking, berkas pembeli, pengajuan bank, dan tagihan untuk {projectName}.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-espresso text-white border-espresso'
                : 'bg-white text-warmmuted border-warmborder hover:text-espresso'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'booking' && (
        <div className="bg-white border border-warmborder rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-warmborder flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-espresso">{bookings.length} booking berjalan</p>
              <p className="text-[11px] text-warmmuted mt-0.5">Alur: Booking → DP &amp; KPR → Akad.</p>
            </div>
            <button
              type="button"
              onClick={() => void loadBookings()}
              className="h-9 px-3.5 rounded-xl border border-warmborder bg-white text-espresso text-xs font-semibold flex items-center gap-2 hover:bg-sandstone cursor-pointer shrink-0"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
            </button>
          </div>

          {error && <p className="px-4 py-3 text-xs font-semibold text-rose-700 bg-rose-50">{error}</p>}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-sandstone/60 text-warmmuted">
                <tr>
                  <th className="text-left font-semibold px-4 py-2.5">Pembeli</th>
                  <th className="text-left font-semibold px-4 py-2.5">Unit</th>
                  <th className="text-left font-semibold px-4 py-2.5">Skema</th>
                  <th className="text-left font-semibold px-4 py-2.5">Tahap</th>
                  <th className="text-left font-semibold px-4 py-2.5">Sales</th>
                  <th className="text-right font-semibold px-4 py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warmborder">
                {bookings.map((row) => (
                  <tr key={row.id} className="hover:bg-sandstone/40">
                    <td className="px-4 py-2.5 font-bold text-espresso">{row.full_name}</td>
                    <td className="px-4 py-2.5 text-warmmuted">{row.unit_interest}</td>
                    <td className="px-4 py-2.5 text-warmmuted">{(row.payment_scheme || '').replace(/_/g, ' ')}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-amber-50 text-amber-700 border-amber-200">
                        {BOOKING_STAGE_LABEL[row.stage] || row.stage}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-warmmuted">{row.owner_se_name}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {row.phone_wa && (
                          <a
                            href={`https://wa.me/${row.phone_wa.replace(/[^\d]/g, '').replace(/^0/, '62')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-sandstone"
                          >
                            <MessageCircle className="size-3" /> WA
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenView('pipeline')}
                          className="h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso text-[11px] font-semibold hover:bg-sandstone cursor-pointer"
                        >
                          Detail lead
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {bookings.length === 0 && !loading && !error && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-warmmuted">
                      Belum ada booking berjalan. Booking baru muncul setelah lead membayar tanda jadi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'berkas' && (
        <SecureDocumentVaultPage projectName={projectName} projectId={projectId} userRole={role} />
      )}

      {tab === 'bank' && (
        <BankSubmissionWorkflowPage projectName={projectName} projectId={projectId} userRole={role} />
      )}

      {tab === 'pembayaran' && (
        <TransactionsInvoicesPage projectId={projectId} projectName={projectName} userRole={role} />
      )}
    </div>
  );
}
