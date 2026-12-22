import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import { SpkbTemplateSettingsModal } from '../spkb/SpkbTemplateSettingsModal';
import { BookingPaymentSchedulePanel } from './BookingPaymentSchedulePanel';

export interface PaymentInvoiceRecord {
  id?: string;
  tenant_id?: string;
  project_id?: string;
  invoice_no: string;
  provider?: string;
  invoice_type: 'PLAN_SUBSCRIPTION' | 'AIC_TOPUP' | 'BOOKING_FEE' | 'SEAT_ADDON' | string;
  reference_code: string;
  description: string;
  subtotal_idr?: number | string | null;
  tax_ppn_idr?: number | string | null;
  amount_idr: number | string;
  buyer_npwp?: string | null;
  due_at?: string | null;
  company_name?: string | null;
  aic_amount?: number | string;
  unit_code?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'REFUNDED' | string;
  checkout_url?: string;
  paid_at?: string | null;
  lead_id?: string | null;
  payment_method?: string | null;
  bank_account_id?: string | null;
  bank_snapshot?: {
    bankName?: string;
    accountNumber?: string;
    accountHolder?: string;
    branch?: string;
  } | null;
  payment_proof_mime?: string | null;
  payment_proof_uploaded_at?: string | null;
  payment_proof_uploaded_by?: string | null;
  has_payment_proof?: boolean;
  confirmed_at?: string | null;
  confirmed_by?: string | null;
  reject_reason?: string | null;
  created_by?: string;
  created_at?: string;
}

interface PlanOption {
  code: 'gold' | 'platinum' | 'diamond';
  label: string;
  priceIdr: number;
  initialAic: number;
  tagline: string;
}

const DEFAULT_PLANS: PlanOption[] = [
  {
    code: 'gold',
    label: 'Gold',
    priceIdr: 4_900_000,
    initialAic: 2500,
    tagline: '63 fitur inti · 1 proyek · 5 pengguna sales · 2.500 AIC / 3 bulan',
  },
  {
    code: 'platinum',
    label: 'Platinum',
    priceIdr: 9_900_000,
    initialAic: 5000,
    tagline: '88 fitur + Virtual TL · 3 proyek · 20 pengguna · 5.000 AIC / 3 bulan',
  },
  {
    code: 'diamond',
    label: 'Diamond',
    priceIdr: 19_900_000,
    initialAic: 12000,
    tagline: '100 fitur Enterprise + Voice AI · 5+ proyek · 12.000 AIC / 3 bulan',
  },
];

function formatIdr(value: number | string): string {
  return `Rp ${Math.round(Number(value || 0)).toLocaleString('id-ID')}`;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isPlanInvoice(inv: PaymentInvoiceRecord): boolean {
  return inv.invoice_type === 'PLAN_SUBSCRIPTION' || String(inv.reference_code || '').startsWith('PLAN-');
}

function getInvoiceTypeLabel(inv: PaymentInvoiceRecord): string {
  if (isPlanInvoice(inv)) return 'Paket Developer';
  if (inv.invoice_type === 'BOOKING_FEE') {
    const ref = String(inv.reference_code || '').toUpperCase();
    if (ref.startsWith('DP_')) return 'Uang Muka (DP)';
    if (ref.startsWith('TERMIN_')) return 'Termin / Angsuran';
    if (ref.startsWith('PELUNASAN_')) return 'Pelunasan / KPR';
    return 'Booking Fee Unit';
  }
  return 'Top-up Saldo AIC';
}

function isBankTransferUnitInvoice(inv: PaymentInvoiceRecord): boolean {
  return (
    inv.invoice_type === 'BOOKING_FEE' &&
    (String(inv.provider || '') === 'BANK_TRANSFER' || String(inv.payment_method || '') === 'BANK_TRANSFER')
  );
}

interface LeadOption {
  id: string;
  full_name: string;
  phone_wa?: string;
  unit_interest?: string;
  project_id?: string;
  stage?: string;
}

const LEAD_PAYMENT_KINDS = [
  { code: 'BOOKING_UNIT', label: 'Booking Fee Unit' },
  { code: 'DP_UNIT', label: 'Uang Muka (DP)' },
  { code: 'TERMIN_UNIT', label: 'Termin / Angsuran Tunai' },
  { code: 'PELUNASAN_UNIT', label: 'Pelunasan / Pencairan KPR' },
] as const;

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

export function sanitizeCsvCell(val: unknown): string {
  const raw = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportInvoicesCsv(invoices: PaymentInvoiceRecord[], filename = 'rekap-invoice-pajak.csv'): void {
  if (typeof window === 'undefined' || invoices.length === 0) return;
  const headers = [
    'No Invoice',
    'Tanggal',
    'Vendor / Customer',
    'Jenis',
    'Referensi',
    'Keterangan',
    'NPWP Pembeli',
    'Subtotal DPP (IDR)',
    'PPN 11% (IDR)',
    'Total (IDR)',
    'Status',
  ];
  const rows = invoices.map((inv) => {
    const total = Number(inv.amount_idr || 0);
    const ppn = Number(inv.tax_ppn_idr || 0);
    const dpp = Number(inv.subtotal_idr ?? total - ppn);
    return [
      inv.invoice_no,
      inv.paid_at || inv.created_at || '',
      inv.company_name || inv.customer_name || inv.tenant_id || '-',
      getInvoiceTypeLabel(inv),
      inv.reference_code,
      inv.description,
      inv.buyer_npwp || '-',
      dpp,
      ppn,
      total,
      inv.status,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });
  const csv = [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const UnitPaymentPanel: React.FC<{
  invoice: PaymentInvoiceRecord;
  canConfirm: boolean;
  onUpdated: (inv: PaymentInvoiceRecord) => void;
}> = ({ invoice, canConfirm, onUpdated }) => {
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const bank = invoice.bank_snapshot || {};

  useEffect(() => {
    let active = true;
    setProofUrl(null);
    if (invoice.has_payment_proof) {
      fetch(`/api/payments/proof?invoiceNo=${encodeURIComponent(invoice.invoice_no)}`, { headers: getAuthHeaders() })
        .then((res) => res.json())
        .then((json) => {
          if (active && json.ok && json.dataUrl) setProofUrl(String(json.dataUrl));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [invoice.invoice_no, invoice.has_payment_proof]);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'err', text: 'Ukuran bukti maksimal 5 MB.' });
      return;
    }
    setProofBusy(true);
    setMessage(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read-failed'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/payments/proof', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ invoiceNo: invoice.invoice_no, fileDataUrl: dataUrl }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.invoice) {
        onUpdated(json.invoice);
        setMessage({ type: 'ok', text: 'Bukti transfer terunggah. Menunggu konfirmasi SM/Admin.' });
      } else {
        setMessage({ type: 'err', text: json.error || 'Gagal mengunggah bukti transfer.' });
      }
    } catch {
      setMessage({ type: 'err', text: 'Gagal membaca atau mengunggah file bukti.' });
    } finally {
      setProofBusy(false);
    }
  };

  const handleConfirm = async (action: 'CONFIRM' | 'REJECT') => {
    let reason = '';
    if (action === 'REJECT') {
      reason = (window.prompt('Alasan penolakan bukti transfer:') || '').trim();
      if (!reason) return;
    } else if (
      !window.confirm(
        `Konfirmasi invoice ${invoice.invoice_no} sebagai LUNAS? Pastikan dana sudah masuk ke rekening resmi proyek.`
      )
    ) {
      return;
    }
    setConfirmBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/payments/confirm', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ invoiceNo: invoice.invoice_no, action, reason }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.invoice) {
        onUpdated(json.invoice);
        setMessage({
          type: 'ok',
          text:
            action === 'CONFIRM'
              ? 'Pembayaran dikonfirmasi LUNAS.'
              : 'Bukti ditolak. Minta pembeli mengunggah bukti baru.',
        });
      } else {
        setMessage({ type: 'err', text: json.error || 'Gagal memproses konfirmasi pembayaran.' });
      }
    } catch {
      setMessage({ type: 'err', text: 'Gagal menghubungi server pembayaran.' });
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-terracotta/40 bg-amber-50/60 p-4 space-y-2 text-[11px]">
      <div className="flex items-center gap-1.5 font-bold text-espresso">
        <Landmark className="size-3.5 text-terracotta" />
        <span>Transfer ke Rekening Resmi Proyek</span>
      </div>
      <div className="font-mono text-sm font-bold text-espresso">
        {bank.bankName || '-'} · {bank.accountNumber || '-'}
      </div>
      <div className="text-stone-700">
        a.n. <strong>{bank.accountHolder || '-'}</strong>
        {bank.branch ? ` · ${bank.branch}` : ''}
      </div>
      <div className="text-stone-700">
        Nominal: <strong>{formatIdr(invoice.amount_idr)}</strong> (transfer tepat sampai digit terakhir, cantumkan No.
        Invoice di berita transfer).
      </div>

      {invoice.reject_reason && (
        <div className="flex items-start gap-1.5 rounded-lg bg-rose-50 border border-rose-200 p-2 text-rose-800">
          <AlertTriangle className="size-3.5 mt-0.5 shrink-0" />
          <span>
            Bukti sebelumnya ditolak: {invoice.reject_reason}. Silakan unggah bukti baru.
          </span>
        </div>
      )}

      {proofUrl ? (
        <div className="space-y-1">
          <div className="font-bold text-espresso">Bukti transfer terunggah</div>
          {String(invoice.payment_proof_mime || '').startsWith('image/') ? (
            <img src={proofUrl} alt="Bukti transfer" className="max-h-56 rounded-lg border border-warmborder" />
          ) : (
            <a
              href={proofUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-terracotta underline"
            >
              <FileText className="size-3.5" /> Buka bukti PDF
            </a>
          )}
          <div className="text-stone-600">
            Diunggah {formatDateTime(invoice.payment_proof_uploaded_at)} oleh{' '}
            {invoice.payment_proof_uploaded_by || '-'}
          </div>
        </div>
      ) : invoice.has_payment_proof ? (
        <div className="text-stone-600">Memuat bukti transfer...</div>
      ) : (
        <div className="text-stone-600">Belum ada bukti transfer.</div>
      )}

      {invoice.status === 'PENDING' && (
        <div className="flex flex-wrap items-center gap-2 no-print pt-1">
          <label className="px-3 py-1.5 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="size-3.5" />
            <span>
              {proofBusy
                ? 'Mengunggah...'
                : invoice.has_payment_proof
                ? 'Ganti Bukti Transfer'
                : 'Unggah Bukti Transfer'}
            </span>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              disabled={proofBusy}
              onChange={(e) => void handleFile(e.target.files?.[0] || null)}
            />
          </label>
          {canConfirm && invoice.has_payment_proof && (
            <>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void handleConfirm('CONFIRM')}
                className="px-3 py-1.5 rounded-lg bg-olive hover:bg-olive/90 text-white font-bold cursor-pointer disabled:opacity-60"
              >
                {confirmBusy ? 'Memproses...' : 'Konfirmasi Lunas'}
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void handleConfirm('REJECT')}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 font-bold cursor-pointer disabled:opacity-60"
              >
                Tolak Bukti
              </button>
            </>
          )}
        </div>
      )}

      {canConfirm && invoice.status === 'PENDING' && !invoice.has_payment_proof && (
        <div className="text-[10px] text-stone-500">
          Tombol Konfirmasi Lunas aktif setelah bukti transfer diunggah.
        </div>
      )}
      {invoice.confirmed_at && invoice.status === 'PAID' && (
        <div className="text-emerald-700 font-semibold">
          Dikonfirmasi {formatDateTime(invoice.confirmed_at)} oleh {invoice.confirmed_by || '-'}
        </div>
      )}
      {message && (
        <div
          className={`rounded-lg px-2 py-1.5 font-semibold ${
            message.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {message.text}
        </div>
      )}
    </div>
  );
};

export const InvoiceDetailModal: React.FC<{
  invoice: PaymentInvoiceRecord | null;
  companyName?: string;
  canConfirm?: boolean;
  onInvoiceUpdated?: (inv: PaymentInvoiceRecord) => void;
  onClose: () => void;
}> = ({ invoice, companyName = 'Developer Sales OS', canConfirm = false, onInvoiceUpdated, onClose }) => {
  if (!invoice) return null;

  const isPaid = invoice.status === 'PAID';
  const isBookingFee = invoice.invoice_type === 'BOOKING_FEE';
  const issuerName = isBookingFee ? (invoice.company_name || companyName) : 'PT Andara Rejo Makmur';
  const issuerSubtitle = isBookingFee ? 'Official Developer Receipt' : 'Developer Sales OS Platform';
  const billToName = invoice.customer_name || (isBookingFee ? 'Pembeli Unit' : companyName);
  const billToOrg = isBookingFee
    ? (invoice.unit_code ? `Unit ${invoice.unit_code}` : 'Konsumen Proyek')
    : (invoice.company_name || companyName);
  const aicAmount = Number(invoice.aic_amount || 0);
  const totalIdr = Number(invoice.amount_idr || 0);
  const ppnIdr = Number(invoice.tax_ppn_idr || 0);
  const subtotalIdr = Number(invoice.subtotal_idr ?? totalIdr - ppnIdr);
  const receiptNo = String(invoice.reference_code || invoice.invoice_no);
  const paidDateLabel = formatDateTime(invoice.paid_at || invoice.created_at);
  const paymentMethodLabel = isBankTransferUnitInvoice(invoice)
    ? 'Transfer Bank (Rekening Resmi Proyek)'
    : String(invoice.provider || '').includes('MIDTRANS')
    ? 'Midtrans Snap (QRIS / VA)'
    : 'Payment Gateway (Midtrans)';

  return (
    <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white text-stone-900 border border-stone-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
        {/* Toolbar non-cetak */}
        <div className="no-print px-6 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
          <span className="text-xs font-bold text-stone-600">Pratinjau Dokumen Resmi (1 Halaman A4)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="size-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup invoice"
              className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Lembar Receipt/Invoice Bersih Ala Stripe / Cline */}
        <div id="printable-invoice-sheet" className="bg-white text-stone-900 p-8 sm:p-10 space-y-7 text-xs">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-stone-900">
                {isPaid ? 'Receipt' : 'Invoice'}
              </h2>
              <div className="mt-4 space-y-1 text-[11px]">
                <div className="flex gap-4">
                  <span className="w-28 text-stone-500">Invoice number</span>
                  <span className="font-mono font-semibold text-stone-900">{invoice.invoice_no}</span>
                </div>
                <div className="flex gap-4">
                  <span className="w-28 text-stone-500">Reference code</span>
                  <span className="font-mono font-semibold text-stone-900">{receiptNo}</span>
                </div>
                <div className="flex gap-4">
                  <span className="w-28 text-stone-500">{isPaid ? 'Date paid' : 'Due date'}</span>
                  <span className="font-medium text-stone-900">
                    {isPaid ? paidDateLabel : formatDateTime(invoice.due_at || invoice.created_at)}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-stone-400">Developer Sales OS</p>
              <span
                className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {invoice.status}
              </span>
            </div>
          </div>

          {/* Issuer & Bill To */}
          <div className="grid grid-cols-2 gap-8 text-[11px] leading-relaxed">
            <div>
              <p className="font-bold text-stone-900 mb-1">{issuerName}</p>
              <p className="text-stone-600">{issuerSubtitle}</p>
              <p className="text-stone-600">Indonesia</p>
              {!isBookingFee && <p className="text-stone-600">support@andararejomakmur.co.id</p>}
            </div>
            <div>
              <p className="font-bold text-stone-900 mb-1">Bill to</p>
              <p className="font-semibold text-stone-900">{billToName}</p>
              <p className="text-stone-600">{billToOrg}</p>
              {invoice.buyer_npwp && <p className="text-stone-600 font-mono">NPWP: {invoice.buyer_npwp}</p>}
              <p className="text-stone-600">{invoice.customer_phone || invoice.created_by || '-'}</p>
            </div>
          </div>

          {/* Headline Nominal */}
          <div className="pt-1">
            <p className="text-lg font-bold text-stone-900">
              {formatIdr(totalIdr)} {isPaid ? `paid on ${paidDateLabel}` : `due by ${formatDateTime(invoice.due_at || invoice.created_at)}`}
            </p>
          </div>

          {isBankTransferUnitInvoice(invoice) && (
            <UnitPaymentPanel
              invoice={invoice}
              canConfirm={canConfirm}
              onUpdated={onInvoiceUpdated || (() => {})}
            />
          )}

          {/* Tabel Itemized */}
          <div>
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="py-2 font-medium">Description</th>
                  <th className="py-2 font-medium text-right w-14">Qty</th>
                  <th className="py-2 font-medium text-right w-28">Unit price</th>
                  <th className="py-2 font-medium text-right w-28">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                <tr>
                  <td className="py-3 text-stone-900">
                    <div className="font-medium">{invoice.description || getInvoiceTypeLabel(invoice)}</div>
                    {aicAmount > 0 && (
                      <div className="text-[10px] text-stone-500 mt-0.5">
                        Termasuk kuota {aicAmount.toLocaleString('id-ID')} AIC
                      </div>
                    )}
                  </td>
                  <td className="py-3 text-right tabular-nums text-stone-700">1</td>
                  <td className="py-3 text-right tabular-nums text-stone-700">{formatIdr(subtotalIdr)}</td>
                  <td className="py-3 text-right tabular-nums font-medium text-stone-900">{formatIdr(subtotalIdr)}</td>
                </tr>
                {ppnIdr > 0 && (
                  <tr>
                    <td className="py-3 text-stone-900 font-medium">PPN 11% (Pajak Pertambahan Nilai)</td>
                    <td className="py-3 text-right tabular-nums text-stone-700">1</td>
                    <td className="py-3 text-right tabular-nums text-stone-700">{formatIdr(ppnIdr)}</td>
                    <td className="py-3 text-right tabular-nums font-medium text-stone-900">{formatIdr(ppnIdr)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Ringkasan Subtotal / Total */}
            <div className="mt-3 flex justify-end">
              <div className="w-64 space-y-1.5 text-[11px] border-t border-stone-200 pt-2.5">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatIdr(subtotalIdr)}</span>
                </div>
                {ppnIdr > 0 && (
                  <div className="flex justify-between text-stone-600">
                    <span>PPN 11%</span>
                    <span className="tabular-nums">{formatIdr(ppnIdr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-800 border-t border-stone-100 pt-1.5">
                  <span>Total</span>
                  <span className="tabular-nums font-semibold">{formatIdr(totalIdr)}</span>
                </div>
                <div className="flex justify-between text-stone-900 font-bold border-t border-stone-200 pt-1.5">
                  <span>{isPaid ? 'Amount paid' : 'Amount due'}</span>
                  <span className="tabular-nums">{formatIdr(totalIdr)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment History */}
          <div className="pt-2 space-y-2">
            <h3 className="text-sm font-bold text-stone-900">Payment history</h3>
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="py-2 font-medium">Payment method</th>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium text-right">Amount paid</th>
                  <th className="py-2 font-medium text-right">Receipt number</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-stone-100">
                  <td className="py-2.5 text-stone-800">{paymentMethodLabel}</td>
                  <td className="py-2.5 text-stone-600">{paidDateLabel}</td>
                  <td className="py-2.5 text-right tabular-nums text-stone-900">
                    {isPaid ? formatIdr(totalIdr) : 'Rp 0'}
                  </td>
                  <td className="py-2.5 text-right font-mono text-stone-700">{receiptNo}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="pt-6 border-t border-stone-200 flex items-center justify-between text-[10px] text-stone-400">
            <span>Dokumen sah diterbitkan oleh {issuerName} · Developer Sales OS</span>
            <span>Page 1 of 1</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface TransactionsInvoicesPageProps {
  projectId: string;
  projectName: string;
  userRole: string;
  onOpenCancelSubscription?: () => void;
  onOpenExcelImport?: () => void;
  onOpenEscalation?: () => void;
}

export const TransactionsInvoicesPage: React.FC<TransactionsInvoicesPageProps> = ({
  projectId,
  projectName,
  userRole,
  onOpenCancelSubscription,
  onOpenExcelImport,
  onOpenEscalation,
}) => {
  const [activeTab, setActiveTab] = useState<'lead' | 'schedule' | 'service'>('lead');
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [leadCustomerName, setLeadCustomerName] = useState('');
  const [leadCustomerPhone, setLeadCustomerPhone] = useState('');
  const [leadUnitCode, setLeadUnitCode] = useState('');
  const [leadPaymentKind, setLeadPaymentKind] = useState<'BOOKING_UNIT' | 'DP_UNIT' | 'TERMIN_UNIT' | 'PELUNASAN_UNIT'>('BOOKING_UNIT');
  const [leadAmountIdr, setLeadAmountIdr] = useState('5000000');
  const [leadDescription, setLeadDescription] = useState('');
  const [submittingLeadPayment, setSubmittingLeadPayment] = useState(false);
  const [showSpkbTemplateModal, setShowSpkbTemplateModal] = useState(false);
  const [submittingPlan, setSubmittingPlan] = useState<string | null>(null);
  const [submittingAic, setSubmittingAic] = useState<string | null>(null);
  const [savingNpwp, setSavingNpwp] = useState(false);
  const [settlingNo, setSettlingNo] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState('Developer Sales OS');
  const [activePlanCode, setActivePlanCode] = useState<string>('platinum');
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(null);
  const [daysRemaining, setDaysRemaining] = useState<number>(90);
  const [renewalReminder, setRenewalReminder] = useState<'CRITICAL_H1' | 'WARNING_H7' | 'NONE'>('NONE');
  const [isTrial, setIsTrial] = useState<boolean>(false);
  const [autoRenew, setAutoRenew] = useState<boolean>(true);
  const [cancelRequestedAt, setCancelRequestedAt] = useState<string | null>(null);
  const [taxNpwp, setTaxNpwp] = useState('');
  const [usage, setUsage] = useState<{
    currentUsers: number;
    maxUsers: number;
    baseMaxUsers?: number;
    extraSeats?: number;
    currentProjects: number;
    maxProjects: number;
  } | null>(null);
  const [seatAddon, setSeatAddon] = useState<{
    pricePer3MonthsIdr: number;
    proratedPricePerSeatIdr: number;
    daysRemaining: number;
    extraSeats: number;
    baseMaxUsers: number;
    maxExtraAllowed: number;
  }>({
    pricePer3MonthsIdr: 234_000,
    proratedPricePerSeatIdr: 234_000,
    daysRemaining: 90,
    extraSeats: 0,
    baseMaxUsers: 20,
    maxExtraAllowed: 20,
  });
  const [seatAddCount, setSeatAddCount] = useState<number>(1);
  const [submittingSeats, setSubmittingSeats] = useState(false);
  const [customDomain, setCustomDomain] = useState('');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandPrimaryColor, setBrandPrimaryColor] = useState('#B45309');
  const [savingBranding, setSavingBranding] = useState(false);
  const [aicPackages, setAicPackages] = useState<Array<{ code: string; label: string; aicAmount: number; priceIdr: number }>>([
    { code: 'AIC-1000', label: '1.000 AIC', aicAmount: 1000, priceIdr: 250_000 },
    { code: 'AIC-5000', label: '5.000 AIC', aicAmount: 5000, priceIdr: 1_000_000 },
    { code: 'AIC-12000', label: '12.000 AIC', aicAmount: 12000, priceIdr: 2_000_000 },
  ]);
  const [invoices, setInvoices] = useState<PaymentInvoiceRecord[]>([]);
  const [filterType, setFilterType] = useState<'ALL' | 'PLAN' | 'AIC'>('ALL');
  const [selectedInvoice, setSelectedInvoice] = useState<PaymentInvoiceRecord | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: 'PLAN'; plan: PlanOption; isCurrent: boolean }
    | { kind: 'AIC'; pkg: { code: string; label: string; aicAmount: number; priceIdr: number } }
    | { kind: 'SEAT_ADDON'; seatCount: number; unitPriceIdr: number; daysRemaining: number }
    | null
  >(null);
  const [billingCycleMode, setBillingCycleMode] = useState<'ONE_TIME' | 'AUTO_DEBIT_3M'>('ONE_TIME');
  const [autoDebitChannel, setAutoDebitChannel] = useState<'credit_card' | 'gopay'>('credit_card');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canBuyPlan = ['ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(userRole);
  const canManageLeadPayments = ['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT', 'SE'].includes(userRole);
  const canSettleLeadPayments = ['SM', 'ADMIN', 'DIREKSI', 'IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(userRole);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/summary', { headers: getAuthHeaders() });
      const json = await res.json();
      if (res.ok && json.ok) {
        setCompanyName(String(json.tenant?.companyName || 'Developer Sales OS'));
        setActivePlanCode(String(json.tenant?.planCode || 'platinum').toLowerCase());
        setPlanExpiresAt(json.tenant?.planExpiresAt || null);
        setDaysRemaining(Number(json.tenant?.daysRemaining ?? 90));
        setRenewalReminder((json.tenant?.renewalReminderLevel || 'NONE') as 'CRITICAL_H1' | 'WARNING_H7' | 'NONE');
        setIsTrial(Boolean(json.tenant?.isTrial));
        setAutoRenew(json.tenant?.autoRenew !== false);
        setCancelRequestedAt(json.tenant?.cancelRequestedAt || null);
        setTaxNpwp(String(json.tenant?.taxNpwp || ''));
        if (json.usage) setUsage(json.usage);
        if (json.seatAddon) {
          setSeatAddon(json.seatAddon);
          const remainingCap = Math.max(0, Number(json.seatAddon.maxExtraAllowed || 0) - Number(json.seatAddon.extraSeats || 0));
          if (remainingCap > 0) {
            setSeatAddCount((prev) => Math.max(1, Math.min(remainingCap, prev)));
          }
        }
        if (json.branding) {
          setCustomDomain(String(json.branding.customDomain || ''));
          setBrandLogoUrl(String(json.branding.brandLogoUrl || ''));
          setBrandPrimaryColor(String(json.branding.brandPrimaryColor || '#B45309'));
        }
        if (Array.isArray(json.aicPackages)) setAicPackages(json.aicPackages);
        setInvoices(Array.isArray(json.invoices) ? json.invoices : []);
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal memuat riwayat transaksi.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server transaksi.' });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSaveNpwp = async () => {
    setSavingNpwp(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing/tax-profile', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ taxNpwp }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setFeedback({ type: 'ok', text: 'NPWP perusahaan disimpan untuk faktur PPN 11% berikutnya.' });
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal menyimpan NPWP.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server.' });
    } finally {
      setSavingNpwp(false);
    }
  };

  const handleSaveBranding = async () => {
    setSavingBranding(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/tenant/projects/branding', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          projectId,
          customDomain,
          brandLogoUrl,
          brandPrimaryColor,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setFeedback({ type: 'ok', text: 'Pengaturan White-Label & Custom Domain berhasil disimpan.' });
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal menyimpan branding proyek.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server.' });
    } finally {
      setSavingBranding(false);
    }
  };

  const handleTopupAic = async (packageCode: string) => {
    setSubmittingAic(packageCode);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing/topup-aic', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ packageCode, projectId }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.invoice) {
        setInvoices((prev) => [json.invoice, ...prev.filter((i) => i.invoice_no !== json.invoice.invoice_no)]);
        setSelectedInvoice(json.invoice);
        if (String(json.invoice.checkout_url || '').startsWith('http')) {
          window.open(String(json.invoice.checkout_url), '_blank', 'noopener,noreferrer');
        }
        setFeedback({
          type: 'ok',
          text: `Invoice ${json.invoice.invoice_no} diterbitkan (PENDING). Status otomatis PAID setelah Midtrans menerima pembayaran.`,
        });
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal memproses top-up AIC.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server billing.' });
    } finally {
      setSubmittingAic(null);
    }
  };

  const fetchLeads = useCallback(async () => {
    setLoadingLeads(true);
    try {
      const res = await fetch('/api/pipeline/leads', { headers: getAuthHeaders() });
      const json = await res.json();
      if (res.ok && json.ok && Array.isArray(json.leads)) {
        const list = (json.leads as LeadOption[]).filter(
          (l) => !l.project_id || l.project_id === projectId
        );
        setLeads(list);
      }
    } catch {
      // Abaikan jika endpoint lead tidak tersedia
    } finally {
      setLoadingLeads(false);
    }
  }, [projectId]);

  useEffect(() => {
    void fetchSummary();
    void fetchLeads();
  }, [fetchSummary, fetchLeads]);

  const handleSelectLead = (leadId: string) => {
    setSelectedLeadId(leadId);
    const found = leads.find((l) => String(l.id) === leadId);
    if (!found) return;
    setLeadCustomerName(found.full_name || '');
    setLeadCustomerPhone(found.phone_wa || '');
    if (found.unit_interest) setLeadUnitCode(found.unit_interest);
  };

  const handleCreateLeadPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(leadAmountIdr);
    if (!leadCustomerName.trim()) {
      setFeedback({ type: 'err', text: 'Nama pembeli / lead wajib diisi.' });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum < 1000) {
      setFeedback({ type: 'err', text: 'Nominal pembayaran minimal Rp 1.000.' });
      return;
    }
    const kindMeta = LEAD_PAYMENT_KINDS.find((k) => k.code === leadPaymentKind) || LEAD_PAYMENT_KINDS[0];
    const autoDesc = `${kindMeta.label}${leadUnitCode.trim() ? ` · Unit ${leadUnitCode.trim()}` : ''} · ${leadCustomerName.trim()}`;

    setSubmittingLeadPayment(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/payments/invoices', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          invoiceType: 'BOOKING_FEE',
          projectId,
          leadId: selectedLeadId || undefined,
          referenceCode: leadPaymentKind,
          description: leadDescription.trim() || autoDesc,
          amountIdr: amountNum,
          unitCode: leadUnitCode.trim() || undefined,
          customerName: leadCustomerName.trim(),
          customerPhone: leadCustomerPhone.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.invoice) {
        setInvoices((prev) => [json.invoice, ...prev.filter((i) => i.invoice_no !== json.invoice.invoice_no)]);
        setSelectedInvoice(json.invoice);
        if (String(json.invoice.checkout_url || '').startsWith('http')) {
          window.open(String(json.invoice.checkout_url), '_blank', 'noopener,noreferrer');
        }
        setLeadDescription('');
        setFeedback({
          type: 'ok',
          text: `Invoice ${json.invoice.invoice_no} diterbitkan (PENDING). Pembeli transfer ke rekening resmi proyek, unggah bukti, lalu SM/Admin mengonfirmasi lunas.`,
        });
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal membuat invoice pembayaran lead.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server pembayaran.' });
    } finally {
      setSubmittingLeadPayment(false);
    }
  };

  const handleInvoiceUpdated = (inv: PaymentInvoiceRecord) => {
    setInvoices((prev) => prev.map((row) => (row.invoice_no === inv.invoice_no ? inv : row)));
    setSelectedInvoice(inv);
  };

  const handleSubscribePlan = async (planCode: 'gold' | 'platinum' | 'diamond') => {
    setSubmittingPlan(planCode);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing/subscribe-plan', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          planCode,
          projectId,
          paymentMethod: billingCycleMode === 'AUTO_DEBIT_3M' ? `MIDTRANS_RECURRING_${autoDebitChannel.toUpperCase()}` : 'MIDTRANS_SNAP',
          billingCycleMode,
          autoDebitChannel: billingCycleMode === 'AUTO_DEBIT_3M' ? autoDebitChannel : undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.invoice) {
        setInvoices((prev) => [json.invoice, ...prev.filter((i) => i.invoice_no !== json.invoice.invoice_no)]);
        setSelectedInvoice(json.invoice);
        if (String(json.invoice.checkout_url || '').startsWith('http')) {
          window.open(String(json.invoice.checkout_url), '_blank', 'noopener,noreferrer');
        }
        setFeedback({
          type: 'ok',
          text: `Invoice ${json.invoice.invoice_no} diterbitkan (PENDING · batas bayar 24 jam). Paket & kuota aktif otomatis setelah Midtrans menerima pembayaran.`,
        });
        void fetchSummary();
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal memproses pembelian paket.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server billing.' });
    } finally {
      setSubmittingPlan(null);
    }
  };

  const handleAddSeats = async (seatCount: number) => {
    setSubmittingSeats(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing/add-seats', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ seatCount, projectId }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.invoice) {
        setInvoices((prev) => [json.invoice, ...prev.filter((i) => i.invoice_no !== json.invoice.invoice_no)]);
        setSelectedInvoice(json.invoice);
        if (String(json.invoice.checkout_url || '').startsWith('http')) {
          window.open(String(json.invoice.checkout_url), '_blank', 'noopener,noreferrer');
        }
        setFeedback({
          type: 'ok',
          text: `Invoice ${json.invoice.invoice_no} untuk +${seatCount} kursi diterbitkan. Kuota user bertambah otomatis setelah lunas.`,
        });
        void fetchSummary();
      } else {
        setFeedback({ type: 'err', text: json.error || 'Gagal membuat invoice tambah kursi.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server billing.' });
    } finally {
      setSubmittingSeats(false);
    }
  };

  const handleCheckMidtransStatus = async (invoiceNo: string) => {
    setSettlingNo(invoiceNo);
    setFeedback(null);
    try {
      const res = await fetch('/api/payments/check-status', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ invoiceNo }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        if (json.invoice) {
          setInvoices((prev) => prev.map((inv) => (inv.invoice_no === invoiceNo ? json.invoice : inv)));
          setSelectedInvoice(json.invoice);
        }
        setFeedback({
          type: 'ok',
          text:
            json.invoice?.status === 'PAID'
              ? `Pembayaran Midtrans untuk ${invoiceNo} diterima (PAID). Paket & kuota diperbarui.`
              : `Status Midtrans ${invoiceNo}: ${json.midtransStatus || json.invoice?.status || 'PENDING'}.`,
        });
        void fetchSummary();
      } else {
        setFeedback({ type: 'err', text: json.error || 'Belum ada pembayaran masuk di Midtrans untuk invoice ini.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menghubungi server pembayaran.' });
    } finally {
      setSettlingNo(null);
    }
  };

  const leadInvoices = useMemo(
    () => invoices.filter((inv) => inv.invoice_type === 'BOOKING_FEE'),
    [invoices]
  );
  const serviceInvoices = useMemo(
    () => invoices.filter((inv) => inv.invoice_type !== 'BOOKING_FEE'),
    [invoices]
  );

  const filteredServiceInvoices = useMemo(() => {
    return serviceInvoices.filter((inv) => {
      if (filterType === 'PLAN') return isPlanInvoice(inv);
      if (filterType === 'AIC') return inv.invoice_type === 'AIC_TOPUP' && !isPlanInvoice(inv);
      return true;
    });
  }, [serviceInvoices, filterType]);

  const leadPaidInvoices = useMemo(() => leadInvoices.filter((i) => i.status === 'PAID'), [leadInvoices]);
  const leadPendingInvoices = useMemo(() => leadInvoices.filter((i) => i.status === 'PENDING'), [leadInvoices]);
  const leadTotalPaidIdr = useMemo(
    () => leadPaidInvoices.reduce((sum, i) => sum + Number(i.amount_idr || 0), 0),
    [leadPaidInvoices]
  );
  const leadTotalPendingIdr = useMemo(
    () => leadPendingInvoices.reduce((sum, i) => sum + Number(i.amount_idr || 0), 0),
    [leadPendingInvoices]
  );

  const servicePaidInvoices = useMemo(() => serviceInvoices.filter((i) => i.status === 'PAID'), [serviceInvoices]);
  const serviceTotalPaidIdr = useMemo(
    () => servicePaidInvoices.reduce((sum, i) => sum + Number(i.amount_idr || 0), 0),
    [servicePaidInvoices]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-terracotta text-[11px] font-bold">
            <CreditCard className="size-3.5" />
            <span>Transaksi &amp; Invoice Developer · {userRole}</span>
          </div>
          <h2 className="text-xl font-extrabold text-espresso mt-1.5">
            Riwayat Transaksi, Pembelian Paket &amp; Invoice
          </h2>
          <p className="text-xs text-warmmuted mt-0.5">
            {companyName} · Proyek aktif: <strong className="text-espresso">{projectName}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {onOpenEscalation && ['ADMIN', 'KEUANGAN', 'SM', 'IT'].includes(userRole) && (
            <button
              type="button"
              onClick={onOpenEscalation}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 dark:border-amber-700/70 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert className="size-3.5" />
              <span>Ajukan Eskalasi</span>
            </button>
          )}
          {onOpenExcelImport && ['ADMIN', 'KEUANGAN', 'IT', 'SM', 'DIREKSI'].includes(userRole) && (
            <button
              type="button"
              onClick={onOpenExcelImport}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 dark:border-emerald-700/70 text-xs font-bold text-[#0B3D2E] dark:text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="size-3.5" />
              <span>Impor Excel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSpkbTemplateModal(true)}
            className="px-3.5 py-2 rounded-xl bg-terracotta/10 hover:bg-terracotta/20 border border-terracotta/30 text-xs font-bold text-terracotta flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="size-3.5" />
            <span>Kop &amp; Logo SPKB</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchSummary()}
            className="px-3.5 py-2 rounded-xl bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {renewalReminder !== 'NONE' && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            renewalReminder === 'CRITICAL_H1'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div>
            <p>
              {daysRemaining <= 0
                ? 'Masa aktif paket Anda telah berakhir. Segera perpanjang paket di bawah agar operasional tim tidak terblokir.'
                : `Pengingat Perpanjangan: Paket ${isTrial ? 'Free Trial ' : ''}tersisa ${daysRemaining} hari lagi.`}
            </p>
            <p className="text-[11px] font-medium mt-0.5 opacity-90">
              Promo Bulan Ini: Perpanjang atau upgrade sekarang — sisa masa aktif dikonversi prorata + langsung dapat bonus kuota AIC paket baru!
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-current/20 text-[11px] font-extrabold shrink-0">
            Hemat Prorata + Bonus AIC
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Tab Switcher Transaksi: Pembayaran Lead & Booking vs Pembayaran Paket & Fitur Layanan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-warmborder shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('lead')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'lead'
                ? 'bg-espresso text-white'
                : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <Users className="size-3.5" />
            <span>Pembayaran Lead &amp; Booking</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'schedule'
                ? 'bg-espresso text-white'
                : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <Clock className="size-3.5" />
            <span>Jadwal &amp; Validasi Pembayaran</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('service')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'service'
                ? 'bg-espresso text-white'
                : 'text-warmmuted hover:text-espresso'
            }`}
          >
            <Layers className="size-3.5" />
            <span>Pembayaran Paket &amp; Fitur Layanan</span>
          </button>
        </div>
      </div>

      {activeTab === 'lead' && (
        <div className="space-y-6">
          {/* Ringkasan Pembayaran Lead & Konsumen */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Transaksi Lead</p>
              <p className="text-2xl font-extrabold text-espresso mt-1">{leadInvoices.length} Invoice</p>
              <p className="text-[11px] text-olive font-semibold mt-1">
                {leadPaidInvoices.length} berstatus PAID · Booking, DP, Termin &amp; KPR
              </p>
            </div>
            <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Pembayaran Lead Lunas</p>
              <p className="text-2xl font-extrabold text-terracotta mt-1">{formatIdr(leadTotalPaidIdr)}</p>
              <p className="text-[11px] text-warmmuted mt-1">Uang masuk dari pembeli unit proyek</p>
            </div>
            <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Menunggu Pembayaran</p>
              <p className="text-2xl font-extrabold text-espresso mt-1">{leadPendingInvoices.length} Invoice</p>
              <p className="text-[11px] text-amber-700 font-semibold mt-1">
                {formatIdr(leadTotalPendingIdr)} berstatus PENDING
              </p>
            </div>
          </div>

          {/* Form Catat / Buat Invoice Pembayaran Lead */}
          {canManageLeadPayments && (
            <section className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-espresso flex items-center gap-1.5">
                  <CreditCard className="size-4 text-terracotta" />
                  <span>Buat Invoice Pembayaran Lead / Konsumen</span>
                </h3>
                <p className="text-xs text-warmmuted mt-0.5">
                  Pilih prospek dari pipeline atau isi manual data pembeli untuk menerbitkan invoice Booking Fee, DP,
                  Termin, atau Pelunasan. Invoice unit memakai rekening resmi proyek (transfer bank, tanpa Midtrans); bukti
                  transfer dikonfirmasi SM/Admin.
                </p>
              </div>

              <form onSubmit={(e) => void handleCreateLeadPayment(e)} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="md:col-span-2">
                  <label className="block font-bold text-espresso mb-1">Pilih Lead dari Pipeline (Opsional)</label>
                  <select
                    value={selectedLeadId}
                    onChange={(e) => handleSelectLead(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso"
                  >
                    <option value="">
                      {loadingLeads ? 'Memuat daftar lead...' : `-- Pilih Lead (${leads.length} prospek proyek ini) --`}
                    </option>
                    {leads.map((lead) => (
                      <option key={lead.id} value={String(lead.id)}>
                        {lead.full_name}
                        {lead.unit_interest ? ` · Unit ${lead.unit_interest}` : ''}
                        {lead.phone_wa ? ` (${lead.phone_wa})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-espresso mb-1">Jenis Pembayaran</label>
                  <select
                    value={leadPaymentKind}
                    onChange={(e) =>
                      setLeadPaymentKind(
                        e.target.value as 'BOOKING_UNIT' | 'DP_UNIT' | 'TERMIN_UNIT' | 'PELUNASAN_UNIT'
                      )
                    }
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso"
                  >
                    {LEAD_PAYMENT_KINDS.map((k) => (
                      <option key={k.code} value={k.code}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-espresso mb-1">Nama Pembeli / Lead *</label>
                  <input
                    type="text"
                    required
                    value={leadCustomerName}
                    onChange={(e) => setLeadCustomerName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso"
                  />
                </div>

                <div>
                  <label className="block font-bold text-espresso mb-1">No. WhatsApp / Telepon</label>
                  <input
                    type="text"
                    value={leadCustomerPhone}
                    onChange={(e) => setLeadCustomerPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-espresso mb-1">Kode Unit / Kavling</label>
                  <input
                    type="text"
                    value={leadUnitCode}
                    onChange={(e) => setLeadUnitCode(e.target.value)}
                    placeholder="Contoh: A.01"
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-espresso mb-1">Nominal Pembayaran (IDR) *</label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={leadAmountIdr}
                    onChange={(e) => setLeadAmountIdr(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso font-mono font-bold"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {[2_500_000, 5_000_000, 10_000_000, 25_000_000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setLeadAmountIdr(String(preset))}
                        className="px-2 py-0.5 rounded-md bg-sandstone hover:bg-warmborder text-[10px] font-bold text-espresso cursor-pointer"
                      >
                        {formatIdr(preset)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-espresso mb-1">Keterangan Tambahan (Opsional)</label>
                  <input
                    type="text"
                    value={leadDescription}
                    onChange={(e) => setLeadDescription(e.target.value)}
                    placeholder="Contoh: Booking Fee Unit A.01 Tahap 1"
                    className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso"
                  />
                </div>

                <div className="md:col-span-3 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={submittingLeadPayment}
                    className="px-4 h-9 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {submittingLeadPayment ? 'Menerbitkan Invoice...' : 'Terbitkan Invoice Pembayaran Lead'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Tabel Riwayat Pembayaran Lead */}
          <section className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
            <div className="p-5 border-b border-warmborder flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-espresso">Daftar Invoice &amp; Bukti Pembayaran Lead</h3>
                <p className="text-xs text-warmmuted mt-0.5">
                  Pembayaran Booking Fee, DP, Termin, dan Pelunasan Unit oleh pembeli.
                </p>
              </div>
              <button
                type="button"
                disabled={leadInvoices.length === 0}
                onClick={() => exportInvoicesCsv(leadInvoices, `rekap-pembayaran-lead-${projectId}.csv`)}
                className="px-3 py-1.5 rounded-xl bg-olive hover:bg-olive/90 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 self-start md:self-auto"
              >
                <Download className="size-3.5" />
                <span>Export CSV Lead</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                    <th className="py-3 px-4">No. Invoice</th>
                    <th className="py-3 px-4">Jenis</th>
                    <th className="py-3 px-4">Pembeli &amp; Keterangan</th>
                    <th className="py-3 px-4">Nominal</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warmborder">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-warmmuted">
                        Memuat riwayat pembayaran lead...
                      </td>
                    </tr>
                  ) : leadInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-warmmuted">
                        Belum ada invoice pembayaran lead tercatat.
                      </td>
                    </tr>
                  ) : (
                    leadInvoices.map((inv) => (
                      <tr key={inv.invoice_no} className="hover:bg-sandstone/30">
                        <td className="py-3 px-4 font-mono font-bold text-espresso">{inv.invoice_no}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-sandstone text-espresso font-semibold text-[11px]">
                            {getInvoiceTypeLabel(inv)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-espresso">
                          <div className="font-semibold">
                            {inv.customer_name || 'Pembeli Unit'}
                            {inv.unit_code ? ` · Unit ${inv.unit_code}` : ''}
                          </div>
                          <div className="text-[11px] text-warmmuted">{inv.description || inv.reference_code}</div>
                        </td>
                        <td className="py-3 px-4 font-bold text-espresso">{formatIdr(inv.amount_idr)}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              inv.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : inv.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {inv.status === 'PAID' ? <CheckCircle2 className="size-3" /> : <Clock className="size-3" />}
                            {inv.status}
                          </span>
                          {inv.has_payment_proof && (
                            <div className="text-[10px] text-olive font-semibold mt-0.5">Bukti terunggah</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-warmmuted">{formatDateTime(inv.paid_at || inv.created_at)}</td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {inv.status === 'PENDING' &&
                            String(inv.provider || '').includes('MIDTRANS') &&
                            String(inv.checkout_url || '').startsWith('http') && (
                              <a
                                href={String(inv.checkout_url)}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-sandstone hover:bg-warmborder border border-warmborder text-espresso font-bold inline-flex items-center gap-1"
                              >
                                Bayar Midtrans (legacy)
                              </a>
                            )}
                          {inv.status === 'PENDING' && canSettleLeadPayments && isBankTransferUnitInvoice(inv) && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoice(inv)}
                              className="px-2.5 py-1.5 rounded-lg bg-olive hover:bg-olive/90 text-white font-bold cursor-pointer"
                            >
                              Bukti &amp; Konfirmasi
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className="px-2.5 py-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="size-3" />
                            <span>Lihat Invoice</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'schedule' && (
        <BookingPaymentSchedulePanel projectId={projectId} userRole={userRole} />
      )}

      {activeTab === 'service' && (
        <div className="space-y-6">
          {!canBuyPlan && (
            <div className="p-3.5 rounded-xl border border-warmborder bg-sandstone/50 text-xs text-espresso font-medium">
              Anda masuk sebagai <strong>{userRole}</strong>. Pembelian atau perpanjangan paket layanan &amp; top-up AIC dilakukan oleh <strong>Admin</strong> atau <strong>Direksi</strong>; Anda tetap dapat memantau status paket aktif dan riwayat invoice layanan di bawah.
            </div>
          )}

          {/* Ringkasan Paket & Tagihan */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Paket Developer Aktif</p>
              <p className="text-2xl font-extrabold text-espresso mt-1 uppercase">{activePlanCode}</p>
              <p className="text-[11px] text-olive font-semibold mt-1 flex items-center gap-1">
                <ShieldCheck className="size-3.5" />
                <span>
                  {daysRemaining > 0 ? `${daysRemaining} hari tersisa` : 'Masa aktif habis'}
                  {planExpiresAt
                    ? ` · s.d. ${new Date(planExpiresAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}`
                    : ' · Terisolasi per Tenant'}
                </span>
              </p>
            </div>
            <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Invoice Layanan</p>
              <p className="text-2xl font-extrabold text-espresso mt-1">{serviceInvoices.length} Invoice</p>
              <p className="text-[11px] text-warmmuted mt-1">{servicePaidInvoices.length} transaksi berstatus PAID</p>
            </div>
            <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-warmmuted uppercase font-bold tracking-wider">Total Belanja Layanan Lunas</p>
              <p className="text-2xl font-extrabold text-terracotta mt-1">{formatIdr(serviceTotalPaidIdr)}</p>
              <p className="text-[11px] text-warmmuted mt-1">Paket Langganan &amp; Top-up Saldo AIC</p>
            </div>
          </div>

      {/* Beli / Upgrade Paket Developer */}
      {canBuyPlan && (
        <section className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-espresso flex items-center gap-1.5">
                <Sparkles className="size-4 text-terracotta" />
                <span>Beli atau Upgrade Paket Developer (Langsung Terbit Invoice)</span>
              </h3>
              <p className="text-xs text-warmmuted mt-0.5">
                Setelah pembelian diproses, invoice resmi langsung diterbitkan dan kuota AIC otomatis ditambahkan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {DEFAULT_PLANS.map((plan) => {
              const isCurrent = activePlanCode === plan.code;
              const isBusy = submittingPlan === plan.code;
              return (
                <div
                  key={plan.code}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                    isCurrent ? 'border-olive bg-olive/5' : 'border-warmborder bg-sandstone/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-espresso">Paket {plan.label}</span>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-olive text-white text-[10px] font-bold">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-xl font-extrabold text-terracotta mt-1.5">{formatIdr(plan.priceIdr)}</p>
                    <p className="text-[11px] text-warmmuted mt-1">{plan.tagline}</p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setPendingConfirm({ kind: 'PLAN', plan, isCurrent })}
                    className={`w-full h-9 rounded-xl text-xs font-bold cursor-pointer transition-colors disabled:opacity-60 ${
                      isCurrent
                        ? 'bg-espresso hover:bg-espresso/90 text-white'
                        : 'bg-terracotta hover:bg-terracotta/90 text-white'
                    }`}
                  >
                    {isBusy
                      ? 'Menerbitkan Invoice...'
                      : isCurrent
                      ? `Perpanjang Paket ${plan.label}`
                      : `Beli Paket ${plan.label}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Top-up Saldo AIC & Pengaturan NPWP B2B */}
      {canBuyPlan && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-3">
            <div>
              <h3 className="text-sm font-bold text-espresso">Top-up Saldo AIC Mandiri (+ PPN 11%)</h3>
              <p className="text-xs text-warmmuted mt-0.5">
                Tambah kuota AI Credits kapan saja; invoice resmi terbit otomatis dan saldo langsung bertambah.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {aicPackages.map((pkg) => (
                <div key={pkg.code} className="rounded-xl border border-warmborder bg-sandstone/30 p-3.5 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-espresso">{pkg.label}</p>
                    <p className="text-base font-extrabold text-terracotta mt-1">{formatIdr(pkg.priceIdr)}</p>
                    <p className="text-[10px] text-warmmuted">+ PPN 11% ({formatIdr(Math.round(pkg.priceIdr * 0.11))})</p>
                  </div>
                  <button
                    type="button"
                    disabled={submittingAic === pkg.code}
                    onClick={() => setPendingConfirm({ kind: 'AIC', pkg })}
                    className="w-full h-8 rounded-lg bg-espresso hover:bg-espresso/90 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {submittingAic === pkg.code ? 'Memproses...' : `Beli ${pkg.label}`}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-espresso">Profil Pajak / NPWP Pembeli</h3>
              <p className="text-xs text-warmmuted mt-0.5">
                Dicantumkan pada setiap invoice B2B &amp; faktur PPN 11%.
              </p>
              <input
                type="text"
                value={taxNpwp}
                onChange={(e) => setTaxNpwp(e.target.value)}
                placeholder="Contoh: 01.234.567.8-901.000"
                className="mt-3 w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso font-mono"
              />
            </div>
            <button
              type="button"
              disabled={savingNpwp}
              onClick={() => void handleSaveNpwp()}
              className="w-full h-9 rounded-xl bg-olive hover:bg-olive/90 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {savingNpwp ? 'Menyimpan...' : 'Simpan NPWP Perusahaan'}
            </button>
          </div>
        </section>
      )}

      {/* Metering Kuota Paket & White-Label Branding */}
      {canBuyPlan && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-espresso">Pemakaian Kuota Paket ({activePlanCode.toUpperCase()})</h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between font-semibold text-espresso mb-1">
                  <span>Pengguna Aktif</span>
                  <span>
                    {usage ? `${usage.currentUsers} / ${usage.maxUsers >= 9999 ? 'Unlimited' : usage.maxUsers}` : '-'}
                    {usage && usage.extraSeats && usage.extraSeats > 0 && usage.maxUsers < 9999
                      ? ` (${usage.baseMaxUsers} + ${usage.extraSeats} add-on)`
                      : ''}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                  <div
                    className="h-full bg-terracotta rounded-full"
                    style={{
                      width: `${
                        usage && usage.maxUsers < 9999
                          ? Math.min(100, Math.round((usage.currentUsers / Math.max(1, usage.maxUsers)) * 100))
                          : 15
                      }%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-semibold text-espresso mb-1">
                  <span>Proyek Terdaftar</span>
                  <span>
                    {usage ? `${usage.currentProjects} / ${usage.maxProjects >= 999 ? 'Unlimited' : usage.maxProjects}` : '-'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-sandstone overflow-hidden">
                  <div
                    className="h-full bg-olive rounded-full"
                    style={{
                      width: `${
                        usage && usage.maxProjects < 999
                          ? Math.min(100, Math.round((usage.currentProjects / Math.max(1, usage.maxProjects)) * 100))
                          : 15
                      }%`,
                    }}
                  />
                </div>
              </div>

              {seatAddon.maxExtraAllowed > 0 && (
                <div className="pt-3 mt-1 border-t border-warmborder space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-espresso">Tambah Kursi User (Add-on Prorata)</p>
                      <p className="text-[11px] text-warmmuted">
                        {formatIdr(seatAddon.pricePer3MonthsIdr)}/kursi/3 bln · Prorata sisa {seatAddon.daysRemaining} hari:{' '}
                        <strong className="text-espresso">{formatIdr(seatAddon.proratedPricePerSeatIdr)}/kursi</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={seatAddCount <= 1 || submittingSeats}
                        onClick={() => setSeatAddCount((c) => Math.max(1, c - 1))}
                        className="w-7 h-7 rounded-lg border border-warmborder bg-sandstone/40 text-espresso font-bold cursor-pointer disabled:opacity-40"
                      >
                        -
                      </button>
                      <span className="w-9 text-center font-bold text-espresso tabular-nums">+{seatAddCount}</span>
                      <button
                        type="button"
                        disabled={
                          seatAddon.extraSeats + seatAddCount >= seatAddon.maxExtraAllowed || submittingSeats
                        }
                        onClick={() =>
                          setSeatAddCount((c) =>
                            Math.min(Math.max(1, seatAddon.maxExtraAllowed - seatAddon.extraSeats), c + 1)
                          )
                        }
                        className="w-7 h-7 rounded-lg border border-warmborder bg-sandstone/40 text-espresso font-bold cursor-pointer disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-warmmuted">
                      Sisa slot add-on: {Math.max(0, seatAddon.maxExtraAllowed - seatAddon.extraSeats)} dari +{seatAddon.maxExtraAllowed} kursi
                    </span>
                    <button
                      type="button"
                      disabled={submittingSeats || seatAddon.extraSeats >= seatAddon.maxExtraAllowed}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'SEAT_ADDON',
                          seatCount: seatAddCount,
                          unitPriceIdr: seatAddon.proratedPricePerSeatIdr,
                          daysRemaining: seatAddon.daysRemaining,
                        })
                      }
                      className="h-8 px-3.5 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {submittingSeats
                        ? 'Memproses...'
                        : seatAddon.extraSeats >= seatAddon.maxExtraAllowed
                        ? 'Batas Add-on Penuh (Upgrade Paket)'
                        : `Beli +${seatAddCount} Kursi (${formatIdr(seatAddCount * seatAddon.proratedPricePerSeatIdr)})`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-espresso">White-Label Website &amp; Custom Domain</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="properti.namavendor.com"
                className="sm:col-span-2 h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso font-mono"
              />
              <input
                type="text"
                value={brandPrimaryColor}
                onChange={(e) => setBrandPrimaryColor(e.target.value)}
                placeholder="#B45309"
                className="h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso font-mono"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={brandLogoUrl}
                onChange={(e) => setBrandLogoUrl(e.target.value)}
                placeholder="https://.../logo-vendor.png"
                className="flex-1 h-9 px-3 rounded-xl border border-warmborder bg-sandstone/40 text-xs text-espresso"
              />
              <button
                type="button"
                disabled={savingBranding}
                onClick={() => void handleSaveBranding()}
                className="px-4 h-9 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingBranding ? 'Menyimpan...' : 'Simpan Branding'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Tabel Riwayat Invoice Layanan */}
      <section className="bg-white border border-warmborder rounded-2xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-warmborder flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-espresso">Daftar Invoice Paket &amp; Fitur Layanan</h3>
            <p className="text-xs text-warmmuted mt-0.5">
              Klik "Lihat Invoice" untuk melihat rincian resmi atau mencetak PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={filteredServiceInvoices.length === 0}
              onClick={() => exportInvoicesCsv(filteredServiceInvoices, `rekap-layanan-${projectId}.csv`)}
              className="px-3 py-1.5 rounded-xl bg-olive hover:bg-olive/90 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Download className="size-3.5" />
              <span>Export CSV Pajak</span>
            </button>
            {(
              [
                { id: 'ALL', label: 'Semua Layanan' },
                { id: 'PLAN', label: 'Paket Developer' },
                { id: 'AIC', label: 'Top-up AIC' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  filterType === tab.id
                    ? 'bg-espresso text-white'
                    : 'bg-sandstone text-warmmuted hover:text-espresso'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-sandstone/70 border-b border-warmborder text-[11px] font-bold uppercase tracking-wider text-warmmuted">
                <th className="py-3 px-4">No. Invoice</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Keterangan</th>
                <th className="py-3 px-4">Nominal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warmborder">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-warmmuted">
                    Memuat riwayat transaksi &amp; invoice...
                  </td>
                </tr>
              ) : filteredServiceInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-warmmuted">
                    Belum ada transaksi layanan pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredServiceInvoices.map((inv) => (
                  <tr key={inv.invoice_no} className="hover:bg-sandstone/30">
                    <td className="py-3 px-4 font-mono font-bold text-espresso">{inv.invoice_no}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-sandstone text-espresso font-semibold text-[11px]">
                        {getInvoiceTypeLabel(inv)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-espresso">
                      <div className="font-semibold">{inv.description || inv.reference_code}</div>
                      {Number(inv.aic_amount || 0) > 0 && (
                        <div className="text-[11px] text-olive font-semibold">
                          +{Number(inv.aic_amount).toLocaleString('id-ID')} AIC
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-espresso">{formatIdr(inv.amount_idr)}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inv.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {inv.status === 'PAID' ? <CheckCircle2 className="size-3" /> : <Clock className="size-3" />}
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-warmmuted">{formatDateTime(inv.paid_at || inv.created_at)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {inv.status === 'PENDING' && String(inv.checkout_url || '').startsWith('http') && (
                        <a
                          href={String(inv.checkout_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-terracotta hover:bg-terracotta/90 text-white font-bold inline-flex items-center gap-1"
                        >
                          Bayar Midtrans
                        </a>
                      )}
                      {inv.status === 'PENDING' && canBuyPlan && (
                        <button
                          type="button"
                          disabled={settlingNo === inv.invoice_no}
                          onClick={() => void handleCheckMidtransStatus(inv.invoice_no)}
                          className="px-2.5 py-1.5 rounded-lg bg-sandstone hover:bg-warmborder border border-warmborder text-espresso font-bold cursor-pointer disabled:opacity-60"
                        >
                          {settlingNo === inv.invoice_no ? 'Mengecek...' : 'Cek Status Midtrans'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-2.5 py-1.5 rounded-lg bg-sandstone hover:bg-warmborder text-espresso font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="size-3" />
                        <span>Lihat Invoice</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {canBuyPlan && onOpenCancelSubscription && (
        <section className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-espresso">
              {autoRenew ? 'Pembatalan Langganan Paket SaaS' : 'Status Pembatalan Langganan'}
            </h3>
            <p className="text-xs text-warmmuted">
              {autoRenew
                ? 'Ingin menghentikan perpanjangan paket Developer Sales OS? Anda dapat mengajukan pembatalan dan mengisi alasan pada halaman khusus.'
                : `Pembatalan telah diajukan${cancelRequestedAt ? ` (${formatDateTime(cancelRequestedAt)})` : ''}. Akses tetap berjalan sampai akhir masa aktif.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCancelSubscription}
            className="px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-600 shrink-0 cursor-pointer"
          >
            {autoRenew ? 'Batalkan Langganan' : 'Lihat Detail Pembatalan'}
          </button>
        </section>
      )}
        </div>
      )}

      {pendingConfirm && (() => {
        const subtotal =
          pendingConfirm.kind === 'PLAN'
            ? pendingConfirm.plan.priceIdr
            : pendingConfirm.kind === 'SEAT_ADDON'
            ? pendingConfirm.seatCount * pendingConfirm.unitPriceIdr
            : pendingConfirm.pkg.priceIdr;
        const ppn = Math.round(subtotal * 0.11);
        const total = subtotal + ppn;
        const aicBonus =
          pendingConfirm.kind === 'PLAN'
            ? pendingConfirm.plan.initialAic
            : pendingConfirm.kind === 'AIC'
            ? pendingConfirm.pkg.aicAmount
            : 0;
        const title =
          pendingConfirm.kind === 'PLAN'
            ? pendingConfirm.isCurrent
              ? `Konfirmasi Perpanjangan Paket ${pendingConfirm.plan.label}`
              : `Konfirmasi Pembelian Paket ${pendingConfirm.plan.label}`
            : pendingConfirm.kind === 'SEAT_ADDON'
            ? `Konfirmasi Tambah +${pendingConfirm.seatCount} Kursi User`
            : `Konfirmasi Top-up ${pendingConfirm.pkg.label}`;

        return (
          <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-warmborder rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-terracotta">Persetujuan Transaksi</p>
                  <h3 className="text-base font-extrabold text-espresso mt-0.5">{title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  aria-label="Batal konfirmasi"
                  className="p-1.5 rounded-lg hover:bg-sandstone text-warmmuted cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="rounded-xl bg-sandstone/50 border border-warmborder p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-warmmuted">Tenant / Perusahaan</span>
                  <span className="font-bold text-espresso">{companyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-warmmuted">
                    {pendingConfirm.kind === 'SEAT_ADDON' ? 'Masa Berlaku Prorata' : 'Kuota AIC Didapat'}
                  </span>
                  <span className="font-bold text-olive">
                    {pendingConfirm.kind === 'SEAT_ADDON'
                      ? `${pendingConfirm.daysRemaining} hari (sinkron paket)`
                      : `+${aicBonus.toLocaleString('id-ID')} AIC`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-warmborder pt-2">
                  <span className="text-warmmuted">Subtotal</span>
                  <span className="tabular-nums text-espresso">{formatIdr(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-warmmuted">PPN 11%</span>
                  <span className="tabular-nums text-espresso">{formatIdr(ppn)}</span>
                </div>
                <div className="flex justify-between border-t border-warmborder pt-2 text-sm font-extrabold">
                  <span className="text-espresso">Total Tagihan</span>
                  <span className="tabular-nums text-terracotta">{formatIdr(total)}</span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <label className="block font-bold text-espresso">Cara Bayar &amp; Skema Langganan</label>
                {pendingConfirm.kind === 'PLAN' ? (
                  <div className="space-y-2">
                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                        billingCycleMode === 'ONE_TIME'
                          ? 'border-terracotta bg-amber-50/70'
                          : 'border-warmborder hover:bg-sandstone/40'
                      }`}
                    >
                      <input
                        type="radio"
                        name="billingCycleMode"
                        checked={billingCycleMode === 'ONE_TIME'}
                        onChange={() => setBillingCycleMode('ONE_TIME')}
                        className="mt-0.5 accent-terracotta"
                      />
                      <div>
                        <div className="font-bold text-espresso">Bayar Manual per 3 Bulan (Midtrans Snap)</div>
                        <div className="text-[11px] text-warmmuted mt-0.5">
                          QRIS, Virtual Account, atau E-Wallet. Batas pembayaran 24 jam, aktif otomatis setelah lunas.
                        </div>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                        billingCycleMode === 'AUTO_DEBIT_3M'
                          ? 'border-terracotta bg-amber-50/70'
                          : 'border-warmborder hover:bg-sandstone/40'
                      }`}
                    >
                      <input
                        type="radio"
                        name="billingCycleMode"
                        checked={billingCycleMode === 'AUTO_DEBIT_3M'}
                        onChange={() => setBillingCycleMode('AUTO_DEBIT_3M')}
                        className="mt-0.5 accent-terracotta"
                      />
                      <div className="w-full">
                        <div className="font-bold text-espresso">Auto-Debit Otomatis per 3 Bulan (Midtrans Recurring)</div>
                        <div className="text-[11px] text-warmmuted mt-0.5">
                          Penagihan otomatis setiap 3 bulan tanpa perlu transfer manual. Berlaku untuk Kartu Kredit atau GoPay.
                        </div>
                        {billingCycleMode === 'AUTO_DEBIT_3M' && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setAutoDebitChannel('credit_card')}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                autoDebitChannel === 'credit_card'
                                  ? 'border-terracotta bg-terracotta text-white'
                                  : 'border-warmborder bg-white text-espresso'
                              }`}
                            >
                              Kartu Kredit (Visa/Mastercard)
                            </button>
                            <button
                              type="button"
                              onClick={() => setAutoDebitChannel('gopay')}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                autoDebitChannel === 'gopay'
                                  ? 'border-terracotta bg-terracotta text-white'
                                  : 'border-warmborder bg-white text-espresso'
                              }`}
                            >
                              GoPay Auto-Debit
                            </button>
                          </div>
                        )}
                      </div>
                    </label>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-terracotta bg-amber-50/70 text-espresso">
                    <div className="font-bold">Midtrans Snap (QRIS / Virtual Account / E-Wallet)</div>
                    <div className="text-[11px] text-warmmuted mt-0.5">
                      Invoice diterbitkan berstatus <strong>PENDING</strong> dengan batas pembayaran 24 jam. Kuota aktif otomatis (<strong>PAID</strong>) setelah Midtrans menerima pembayaran.
                    </div>
                  </div>
                )}
                {pendingConfirm.kind === 'PLAN' && !pendingConfirm.isCurrent && daysRemaining > 0 && (
                  <p className="text-[11px] text-olive font-semibold">
                    Sisa {daysRemaining} hari paket {activePlanCode.toUpperCase()} akan dikonversi prorata ke paket {pendingConfirm.plan.label}.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2 rounded-xl border border-warmborder bg-sandstone hover:bg-warmborder text-xs font-bold text-espresso cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingConfirm;
                    setPendingConfirm(null);
                    if (target.kind === 'PLAN') {
                      void handleSubscribePlan(target.plan.code);
                    } else if (target.kind === 'SEAT_ADDON') {
                      void handleAddSeats(target.seatCount);
                    } else {
                      void handleTopupAic(target.pkg.code);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-terracotta hover:bg-terracotta/90 text-xs font-bold text-white cursor-pointer"
                >
                  Lanjutkan ke Midtrans
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <InvoiceDetailModal
        invoice={selectedInvoice}
        companyName={companyName}
        canConfirm={canSettleLeadPayments}
        onInvoiceUpdated={handleInvoiceUpdated}
        onClose={() => setSelectedInvoice(null)}
      />

      <SpkbTemplateSettingsModal
        isOpen={showSpkbTemplateModal}
        onClose={() => setShowSpkbTemplateModal(false)}
        projectName={projectName}
        onSaved={() => setFeedback({ type: 'ok', text: 'Kop surat & logo SPKB berhasil disimpan.' })}
      />
    </div>
  );
};
