import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Printer,
  Save,
  Settings2,
  CheckCircle2,
  FileText,
  Eye,
  AlertTriangle,
  Send,
  Ban,
  Search,
} from 'lucide-react';
import { loadAuthSession } from '../../lib/auth/dummy-accounts';
import {
  addCalendarMonth,
  buildDefaultSpkbSettings,
  buildInstallmentSchedule,
  buildSpkbAttachmentHtml,
  buildSpkbPrintHtml,
  dpRemainingAfterBooking,
  formatIdr,
  normalizeSpkbPayment,
  SPKB_PAYMENT_OPTIONS,
  spkbPaymentLabel,
  type SpkbCompanySettings,
  type SpkbDocumentPayload,
  type SpkbDocumentStatus,
  type SpkbPaymentMethod,
  type SpkbPaymentRow,
} from '../../lib/spkb/spkb-types';
import { SpkbTemplateSettingsModal } from './SpkbTemplateSettingsModal';
import { IdrInput } from './IdrInput';

export interface SpkbLeadInput {
  id: string;
  nama: string;
  noWa: string;
  unitMinat?: string;
  hargaUnit?: number;
  skemaBayar?: string;
  ownerSeName?: string;
}

interface SpkbDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: SpkbLeadInput | null;
  projectId: string;
  projectName: string;
  userRole?: string;
  userName?: string;
}

interface SpkbUnitOption {
  unitCode: string;
  cluster: string;
  unitType: string;
  landAreaM2: number;
  buildingAreaM2: number;
  priceCashIdr: number;
  priceKprIdr: number;
  status: string;
}

function getAuthHeaders(): HeadersInit {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

const normAlnum = (raw?: string) => String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const looseKey = (raw?: string) => normAlnum(raw).replace(/(\d+)/g, (m) => String(Number(m)));

function matchLeadUnit(units: SpkbUnitOption[], hint?: string): SpkbUnitOption | null {
  const target = looseKey(hint);
  if (!target) return null;
  return (
    units.find((u) => {
      const code = looseKey(u.unitCode);
      return code.length > 1 && target.includes(code);
    }) || null
  );
}

function computeMoney(
  priceIdr: number,
  dpPercent: number,
  tenorMonths: number,
  isTempo: boolean,
  bookingFeeIdr: number,
  bookingFeeIncludedInDp: boolean
) {
  const pct = Math.max(0, Math.min(100, Number(dpPercent) || 0));
  const dpAmountIdr = Math.round((priceIdr * pct) / 100);
  const remainingAmountIdr = Math.max(0, priceIdr - dpAmountIdr);
  const tenor = Math.max(0, Math.round(Number(tenorMonths) || 0));
  const monthlyInstallmentIdr = isTempo && tenor > 0 ? Math.floor(remainingAmountIdr / tenor) : 0;
  const dpRemainingAmountIdr = dpRemainingAfterBooking(dpAmountIdr, bookingFeeIdr, bookingFeeIncludedInDp);
  return { dpAmountIdr, dpRemainingAmountIdr, remainingAmountIdr, monthlyInstallmentIdr };
}

function emptyDoc(lead: SpkbLeadInput | null): SpkbDocumentPayload {
  const now = new Date();
  const payment = normalizeSpkbPayment(lead?.skemaBayar);
  return {
    spkbNumber: '',
    status: 'DRAFT',
    signingDateLabel: now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    buyerName: lead?.nama || '',
    buyerNik: '',
    buyerKtpAddress: '',
    buyerPhone: lead?.noWa || '',
    buyerJob: '',
    clusterName: '',
    houseType: '',
    blockUnit: lead?.unitMinat || '',
    landAreaM2: '',
    paymentMethod: payment.method,
    tenorMonths: payment.method === 'CASH_TEMPO' ? payment.tenorMonths || 12 : 0,
    paymentNote: '',
    priceIdr: 0,
    adendum: '',
    units: [],
    bookingFeeIdr: 5000000,
    bookingFeeWords: 'Lima Juta Rupiah',
    bookingFeeIncludedInDp: true,
    dpPercent: payment.method === 'KPR' ? 30 : 40,
    dpAmountIdr: 0,
    dpRemainingAmountIdr: 0,
    remainingAmountIdr: 0,
    monthlyInstallmentIdr: 0,
    salesInHouseName: lead?.ownerSeName || '',
    financeName: '',
  };
}

export const SpkbDocumentModal: React.FC<SpkbDocumentModalProps> = ({
  isOpen,
  onClose,
  lead,
  projectId,
  projectName,
  userRole,
  userName,
}) => {
  const session = loadAuthSession();
  const role = String(userRole || session?.role || '');
  const canEditTemplate = ['ADMIN', 'DIREKSI', 'IT', 'SM', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role);
  const canCancel = canEditTemplate;

  const [tab, setTab] = useState<'form' | 'preview'>('form');
  const [showTemplateSettings, setShowTemplateSettings] = useState(false);
  const [settings, setSettings] = useState<SpkbCompanySettings>(() =>
    buildDefaultSpkbSettings(session?.tenantId || '', undefined, projectName)
  );
  const [doc, setDoc] = useState<SpkbDocumentPayload>(() => emptyDoc(lead));
  const [docStatus, setDocStatus] = useState<SpkbDocumentStatus>('DRAFT');
  const [units, setUnits] = useState<SpkbUnitOption[]>([]);
  const [selectedUnitCodes, setSelectedUnitCodes] = useState<string[]>([]);
  const [unitQuery, setUnitQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approverEmail, setApproverEmail] = useState('');
  const [paymentRows, setPaymentRows] = useState<Array<SpkbPaymentRow & { stageKey: string; source: string }>>([]);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);

  const locked = docStatus === 'ISSUED' || docStatus === 'CANCELLED' || docStatus === 'MENUNGGU_PERSETUJUAN';
  const emailLower = String(session?.email || '').toLowerCase();
  const canApprove =
    docStatus === 'MENUNGGU_PERSETUJUAN' &&
    (emailLower === approverEmail.toLowerCase() || ['IT', 'SUPERADMIN', 'SUPERADMIN_IT'].includes(role));
  const canManagePayments = docStatus === 'ISSUED' && (doc.paymentMethod === 'CASH_KERAS' || doc.paymentMethod === 'CASH_TEMPO');

  useEffect(() => {
    if (!isOpen || !lead) return;
    let active = true;
    setLoading(true);
    setError(null);
    setNotice(null);
    setTab('form');
    setUnitQuery('');

    Promise.all([
      fetch('/api/spkb/settings', { credentials: 'include', headers: getAuthHeaders() }).then((r) => r.json()),
      fetch(`/api/spkb/documents?leadId=${encodeURIComponent(lead.id)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      }).then((r) => r.json()),
      fetch(`/api/spkb/units?projectId=${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      }).then((r) => r.json()),
    ])
      .then(([settingsJson, docJson, unitsJson]) => {
        if (!active) return;
        const baseSettings = buildDefaultSpkbSettings(
          String(settingsJson?.tenantId || session?.tenantId || ''),
          settingsJson?.companyName || undefined,
          projectName
        );
        const mergedSettings: SpkbCompanySettings = { ...baseSettings, ...(settingsJson?.settings || {}) };
        if (!mergedSettings.escrowAccountNumber && settingsJson?.primaryBank?.account_number) {
          mergedSettings.escrowBankName = String(settingsJson.primaryBank.bank_name || '');
          mergedSettings.escrowAccountHolder = String(settingsJson.primaryBank.account_holder || '');
          mergedSettings.escrowAccountNumber = String(settingsJson.primaryBank.account_number || '');
        }
        setSettings(mergedSettings);

        const unitOptions: SpkbUnitOption[] = Array.isArray(unitsJson?.units) ? unitsJson.units : [];
        setUnits(unitOptions);

        const existing = docJson?.document;
        if (existing?.payload) {
          const payload = existing.payload as SpkbDocumentPayload;
          const payment = normalizeSpkbPayment(payload.paymentMethod, payload.tenorMonths);
          const snapshot =
            Array.isArray(payload.units) && payload.units.length
              ? payload.units
              : Array.isArray(existing.units_snapshot)
                ? existing.units_snapshot
                : [];
          setDoc({
            ...emptyDoc(lead),
            ...payload,
            paymentMethod: payment.method,
            tenorMonths: payment.tenorMonths,
            bookingFeeIncludedInDp: payload.bookingFeeIncludedInDp !== false,
            dpRemainingAmountIdr: dpRemainingAfterBooking(
              Number(payload.dpAmountIdr || 0),
              Number(payload.bookingFeeIdr || 0),
              payload.bookingFeeIncludedInDp !== false
            ),
            units: snapshot,
          });
          setDocStatus((existing.status as SpkbDocumentStatus) || 'DRAFT');
          setApproverEmail(String(existing.sales_in_house_email || ''));
          setPaymentRows([]);
          setPaymentOpen(false);
          setSelectedUnitCodes(snapshot.map((u: any) => String(u.unitCode)));
        } else {
          const seed = emptyDoc(lead);
          const matched = matchLeadUnit(unitOptions, lead.unitMinat);
          const booking = mergedSettings.defaultBookingFeeIdr || 5000000;
          const money = computeMoney(
            matched ? (seed.paymentMethod === 'KPR' ? matched.priceKprIdr : matched.priceCashIdr) : 0,
            seed.dpPercent,
            seed.tenorMonths,
            seed.paymentMethod === 'CASH_TEMPO',
            booking,
            seed.bookingFeeIncludedInDp
          );
          setDoc({
            ...seed,
            buyerName: lead.nama || '',
            buyerPhone: lead.noWa || '',
            salesInHouseName: lead.ownerSeName || userName || '',
            bookingFeeIdr: booking,
            bookingFeeWords: booking === 5000000 ? 'Lima Juta Rupiah' : '',
            clusterName: matched?.cluster || '',
            houseType: matched?.unitType || '',
            blockUnit: matched?.unitCode || lead.unitMinat || '',
            landAreaM2: matched ? String(matched.landAreaM2) : '',
            priceIdr: matched ? (seed.paymentMethod === 'KPR' ? matched.priceKprIdr : matched.priceCashIdr) : 0,
            units: matched
              ? [
                  {
                    unitCode: matched.unitCode,
                    cluster: matched.cluster,
                    unitType: matched.unitType,
                    landAreaM2: matched.landAreaM2,
                    buildingAreaM2: matched.buildingAreaM2,
                    priceIdr: seed.paymentMethod === 'KPR' ? matched.priceKprIdr : matched.priceCashIdr,
                  },
                ]
              : [],
            dpAmountIdr: money.dpAmountIdr,
            dpRemainingAmountIdr: money.dpRemainingAmountIdr,
            remainingAmountIdr: money.remainingAmountIdr,
            monthlyInstallmentIdr: money.monthlyInstallmentIdr,
          });
          setDocStatus('DRAFT');
          setApproverEmail('');
          setPaymentRows([]);
          setPaymentOpen(false);
          setSelectedUnitCodes(matched ? [matched.unitCode] : []);
        }
      })
      .catch(() => {
        if (active) setError('Gagal memuat data SPKB, master unit, atau pengaturan kop.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, lead?.id, projectName, projectId]);

  const commit = (patch: Partial<SpkbDocumentPayload>) => {
    setDoc((prev) => {
      const next = { ...prev, ...patch };
      const price = Math.max(0, Math.round(Number(next.priceIdr) || 0));
      const pct = Math.max(0, Math.min(100, Number(next.dpPercent) || 0));
      // DP bisa diisi persen atau nominal; yang terakhir diubah jadi acuan.
      let dpAmountIdr: number;
      if (patch.dpAmountIdr !== undefined) {
        dpAmountIdr = Math.max(0, Math.round(Number(patch.dpAmountIdr) || 0));
      } else if (patch.dpPercent !== undefined || patch.priceIdr !== undefined) {
        dpAmountIdr = Math.round((price * pct) / 100);
      } else {
        dpAmountIdr = Math.max(0, Math.round(Number(prev.dpAmountIdr) || 0));
      }
      const dpPercent = price > 0 ? Number(((dpAmountIdr / price) * 100).toFixed(2)) : 0;
      const remainingAmountIdr = Math.max(0, price - dpAmountIdr);
      const tenor = Math.max(0, Math.round(Number(next.tenorMonths) || 0));
      const monthlyInstallmentIdr =
        next.paymentMethod === 'CASH_TEMPO' && tenor > 0 ? Math.floor(remainingAmountIdr / tenor) : 0;
      return {
        ...next,
        priceIdr: price,
        dpAmountIdr,
        dpPercent,
        dpRemainingAmountIdr: dpRemainingAfterBooking(
          dpAmountIdr,
          next.bookingFeeIdr,
          next.bookingFeeIncludedInDp
        ),
        remainingAmountIdr,
        monthlyInstallmentIdr,
      };
    });
  };

  const selectedUnits = useMemo(
    () => units.filter((u) => selectedUnitCodes.includes(u.unitCode)),
    [units, selectedUnitCodes]
  );

  const toggleUnit = (unit: SpkbUnitOption) => {
    if (locked) return;
    const isOn = selectedUnitCodes.includes(unit.unitCode);
    const nextCodes = isOn
      ? selectedUnitCodes.filter((c) => c !== unit.unitCode)
      : [...selectedUnitCodes, unit.unitCode];
    const nextUnits = units.filter((u) => nextCodes.includes(u.unitCode));
    const price = nextUnits.reduce(
      (sum, u) => sum + (doc.paymentMethod === 'KPR' ? u.priceKprIdr : u.priceCashIdr),
      0
    );
    setSelectedUnitCodes(nextCodes);
    commit({
      priceIdr: price,
      clusterName: nextUnits[0]?.cluster || '',
      houseType: nextUnits[0]?.unitType || '',
      blockUnit: nextUnits.map((u) => u.unitCode).join(' & '),
      landAreaM2: nextUnits.length ? String(nextUnits.reduce((s, u) => s + u.landAreaM2, 0)) : '',
      units: nextUnits.map((u) => ({
        unitCode: u.unitCode,
        cluster: u.cluster,
        unitType: u.unitType,
        landAreaM2: u.landAreaM2,
        buildingAreaM2: u.buildingAreaM2,
        priceIdr: doc.paymentMethod === 'KPR' ? u.priceKprIdr : u.priceCashIdr,
      })),
    });
  };

  const changePaymentMethod = (method: SpkbPaymentMethod) => {
    const price = selectedUnits.reduce(
      (sum, u) => sum + (method === 'KPR' ? u.priceKprIdr : u.priceCashIdr),
      0
    );
    commit({
      paymentMethod: method,
      priceIdr: locked ? doc.priceIdr : price || doc.priceIdr,
      tenorMonths: method === 'CASH_TEMPO' ? doc.tenorMonths || 12 : 0,
      units: selectedUnits.map((u) => ({
        unitCode: u.unitCode,
        cluster: u.cluster,
        unitType: u.unitType,
        landAreaM2: u.landAreaM2,
        buildingAreaM2: u.buildingAreaM2,
        priceIdr: method === 'KPR' ? u.priceKprIdr : u.priceCashIdr,
      })),
    });
  };

  const cashKerasDueLabel = useMemo(() => {
    if (doc.paymentMethod !== 'CASH_KERAS' || !doc.dpPaidAt) return '';
    const base = new Date(`${doc.dpPaidAt}T00:00:00`);
    if (Number.isNaN(base.getTime())) return '';
    return addCalendarMonth(base, 1).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [doc.paymentMethod, doc.dpPaidAt]);

  const schedule = useMemo(() => {
    if (doc.paymentMethod !== 'CASH_TEMPO') return [];
    if (locked && Array.isArray(doc.installments) && doc.installments.length) return doc.installments;
    return buildInstallmentSchedule(doc.remainingAmountIdr, doc.tenorMonths, addCalendarMonth(new Date(), 1));
  }, [doc.paymentMethod, doc.remainingAmountIdr, doc.tenorMonths, doc.installments, locked]);

  const validationIssues = useMemo(() => {
    const list: Array<{ code: string; message: string }> = [];
    if (!doc.buyerName.trim()) list.push({ code: 'buyer', message: 'Nama pemesan wajib diisi.' });
    if (!selectedUnitCodes.length && !locked) {
      list.push({ code: 'unit', message: 'Pilih minimal satu unit dari master harga.' });
    }
    if (doc.paymentMethod === 'CASH_TEMPO' && (!doc.tenorMonths || doc.tenorMonths < 1)) {
      list.push({ code: 'tenor', message: 'Tenor Cash Tempo wajib diisi minimal 1 bulan.' });
    }
    if (doc.paymentMethod === 'LAINNYA' && !doc.paymentNote.trim()) {
      list.push({ code: 'note', message: 'Keterangan metode "Lainnya" wajib diisi.' });
    }
    if (doc.bookingFeeIncludedInDp && doc.bookingFeeIdr > doc.dpAmountIdr) {
      list.push({
        code: 'booking',
        message: 'Booking fee lebih besar dari nominal DP, tidak bisa dianggap termasuk DP.',
      });
    }
    return list;
  }, [doc, selectedUnitCodes, locked]);

  if (!isOpen || !lead) return null;

  const buildPayload = (): SpkbDocumentPayload => ({
    ...doc,
    cashKerasDueDate: cashKerasDueLabel || undefined,
    installments: doc.paymentMethod === 'CASH_TEMPO' ? schedule : [],
    units: selectedUnits.map((u) => ({
      unitCode: u.unitCode,
      cluster: u.cluster,
      unitType: u.unitType,
      landAreaM2: u.landAreaM2,
      buildingAreaM2: u.buildingAreaM2,
      priceIdr: doc.paymentMethod === 'KPR' ? u.priceKprIdr : u.priceCashIdr,
    })),
    status: docStatus,
  });

  const postSpkb = async (path: string, payload: SpkbDocumentPayload) => {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        leadId: lead.id,
        projectId,
        unitCodes: selectedUnitCodes,
        tenorMonths: doc.tenorMonths,
        payload,
      }),
    });
    const json = await res.json().catch(() => ({}));
    return { res, json };
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    if (!doc.buyerName.trim()) {
      setError('Nama pemesan wajib diisi sebelum menyimpan draft.');
      return false;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { res, json } = await postSpkb('/api/spkb/documents', buildPayload());
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menyimpan draft SPKB.');
        return false;
      }
      setDocStatus('DRAFT');
      setNotice('Draft SPKB tersimpan. Nomor surat baru diberikan saat SPKB diterbitkan.');
      return true;
    } catch {
      setError('Gagal terhubung ke server.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (): Promise<boolean> => {
    if (validationIssues.length) {
      setError(validationIssues[0].message);
      return false;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { res, json } = await postSpkb('/api/spkb/documents/submit', buildPayload());
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal mengajukan SPKB.');
        return false;
      }
      const saved = json.document;
      setDocStatus('MENUNGGU_PERSETUJUAN');
      setApproverEmail(String(json.approverEmail || saved?.sales_in_house_email || ''));
      setNotice(
        `SPKB diajukan. Menunggu persetujuan Sales In-House${json.approverEmail ? ` (${json.approverEmail})` : ''}.`
      );
      return true;
    } catch {
      setError('Gagal terhubung ke server.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (): Promise<boolean> => {
    if (validationIssues.length) {
      setError(validationIssues[0].message);
      return false;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { res, json } = await postSpkb('/api/spkb/documents/approve', buildPayload());
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menyetujui SPKB.');
        return false;
      }
      const saved = json.document;
      if (saved?.payload) {
        setDoc({ ...(saved.payload as SpkbDocumentPayload) });
      }
      setDocStatus('ISSUED');
      setNotice(`SPKB terbit: ${saved?.spkb_number || ''}. Nomor tidak berubah setelah diterbitkan.`);
      return true;
    } catch {
      setError('Gagal terhubung ke server.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    const reason = window.prompt('Alasan penolakan SPKB (wajib, tercatat di audit):');
    if (!reason || !reason.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/spkb/documents/reject', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ leadId: lead.id, reason: reason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menolak SPKB.');
        return;
      }
      setDocStatus('DRAFT');
      setNotice('SPKB ditolak dan dikembalikan ke Draft untuk diperbaiki.');
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    const reason = window.prompt('Alasan pembatalan SPKB (wajib, tercatat di audit):');
    if (!reason || !reason.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/spkb/documents/cancel', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({ leadId: lead.id, reason: reason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal membatalkan SPKB.');
        return;
      }
      setDocStatus('CANCELLED');
      setNotice('SPKB dibatalkan. Nomor tidak dipakai ulang.');
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  const loadPayments = async () => {
    setPaymentBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/spkb/documents/payments?leadId=${encodeURIComponent(lead.id)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal memuat status pembayaran.');
        return;
      }
      setPaymentRows(Array.isArray(json.rows) ? json.rows : []);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setPaymentBusy(false);
    }
  };

  const togglePayment = (idx: number) => {
    setPaymentRows((prev) => prev.map((row, i) => (i === idx ? { ...row, paid: !row.paid } : row)));
  };

  const setPaymentDate = (idx: number, value: string) => {
    setPaymentRows((prev) => prev.map((row, i) => (i === idx ? { ...row, paidAt: value } : row)));
  };

  const savePayments = async () => {
    setPaymentBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/spkb/documents/payments', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId: lead.id,
          marks: paymentRows.map((row) => ({
            stageKey: row.stageKey,
            paid: row.paid,
            paidAt: row.paid ? row.paidAt || null : null,
            amountIdr: row.amountIdr,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Gagal menyimpan status pembayaran.');
        return;
      }
      setNotice('Status pembayaran lampiran tersimpan.');
      await loadPayments();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setPaymentBusy(false);
    }
  };

  const printAttachment = () => {
    const payload = buildPayload();
    const html = buildSpkbAttachmentHtml(
      settings,
      payload,
      paymentRows.map((row) => ({
        label: row.label,
        dueDateLabel: row.dueDateLabel,
        amountIdr: row.amountIdr,
        paid: row.paid,
        paidAt: row.paidAt,
      }))
    );
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      setError('Popup diblokir browser. Izinkan popup untuk mencetak lampiran.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 350);
  };

  const openPrint = (payload: SpkbDocumentPayload) => {
    const html = buildSpkbPrintHtml(settings, payload);
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      setError('Popup diblokir browser. Izinkan popup untuk mencetak SPKB.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 350);
  };

  const handlePrint = () => openPrint(buildPayload());

  const statusBadge =
    docStatus === 'ISSUED'
      ? 'bg-olive/15 text-olive border-olive/30'
      : docStatus === 'CANCELLED'
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-amber-50 text-amber-700 border-amber-200';
  const statusLabel = docStatus === 'MENUNGGU_PERSETUJUAN' ? 'MENUNGGU PERSETUJUAN' : docStatus;
  const canPrint = docStatus === 'ISSUED' || docStatus === 'CANCELLED';

  const filteredUnits = units.filter((u) => {
    const q = unitQuery.trim().toLowerCase();
    if (!q) return true;
    return `${u.unitCode} ${u.cluster} ${u.unitType}`.toLowerCase().includes(q);
  });

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-espresso/70 backdrop-blur-xs">
        <div className="w-full max-w-4xl bg-white border border-warmborder rounded-3xl shadow-2xl overflow-hidden max-h-[93vh] flex flex-col">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-warmborder bg-sandstone/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-terracotta/10 text-terracotta flex items-center justify-center">
                <FileText className="size-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-espresso flex flex-wrap items-center gap-2">
                  Surat Pemesanan Kavling &amp; Bangunan (SPKB)
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge}`}>
                    {statusLabel}
                  </span>
                </h2>
                <p className="text-[11px] text-warmmuted">
                  Pemesan: <strong>{lead.nama}</strong> &middot; {projectName}
                  {docStatus === 'ISSUED' && doc.spkbNumber ? ` · No. ${doc.spkbNumber}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canEditTemplate && !locked && (
                <button
                  type="button"
                  onClick={() => setShowTemplateSettings(true)}
                  className="h-8 px-3 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings2 className="size-3.5 text-terracotta" />
                  <span>Atur Kop &amp; Logo</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-warmmuted hover:text-espresso hover:bg-white cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Tab Bar */}
          <div className="px-5 pt-3 border-b border-warmborder flex items-center gap-2 bg-white text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('form')}
              className={`px-3 py-2 border-b-2 cursor-pointer flex items-center gap-1.5 ${
                tab === 'form' ? 'border-terracotta text-terracotta' : 'border-transparent text-warmmuted hover:text-espresso'
              }`}
            >
              <FileText className="size-3.5" /> 1. Lengkapi Data SPKB
            </button>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`px-3 py-2 border-b-2 cursor-pointer flex items-center gap-1.5 ${
                tab === 'preview' ? 'border-terracotta text-terracotta' : 'border-transparent text-warmmuted hover:text-espresso'
              }`}
            >
              <Eye className="size-3.5" /> 2. Pratinjau Dokumen
            </button>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto flex-1 text-xs space-y-4">
            {loading && <div className="text-warmmuted font-semibold">Memuat dokumen SPKB &amp; master unit...</div>}
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {error}
              </div>
            )}
            {notice && (
              <div className="p-3 rounded-xl bg-olive/10 border border-olive/30 text-olive font-semibold flex items-center gap-2">
                <CheckCircle2 className="size-4" /> {notice}
              </div>
            )}

            {tab === 'form' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-sandstone/30 border border-warmborder">
                  <div>
                    <label className="font-bold text-espresso block mb-1">Nomor SPKB</label>
                    <input
                      type="text"
                      readOnly
                      value={doc.spkbNumber || ''}
                      placeholder="Otomatis saat SPKB diterbitkan"
                      className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/50 font-mono font-bold text-warmmuted"
                    />
                    <p className="mt-1 text-[10px] text-warmmuted">
                      Format: SPKB/(proyek-cluster-unit)/(bulan Romawi)/(tahun)/(urut 3 digit). Draft tidak menghabiskan nomor.
                    </p>
                  </div>
                  <div>
                    <label className="font-bold text-espresso block mb-1">Tanggal Tanda Tangan</label>
                    <input
                      type="text"
                      disabled={locked}
                      value={doc.signingDateLabel}
                      onChange={(e) => commit({ signingDateLabel: e.target.value })}
                      className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white disabled:bg-sandstone/60"
                    />
                  </div>
                </div>

                {/* A. Data Identitas Pemesan */}
                <div className="p-4 rounded-2xl border border-warmborder space-y-3">
                  <h3 className="font-extrabold text-espresso uppercase tracking-wider">A. Data Identitas Pemesan</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nama Lengkap *</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.buyerName}
                        onChange={(e) => commit({ buyerName: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nomor KTP (NIK)</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.buyerNik}
                        onChange={(e) => commit({ buyerNik: e.target.value })}
                        placeholder="16 digit NIK"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder font-mono disabled:bg-sandstone/60"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-bold text-espresso block mb-1">Alamat KTP</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.buyerKtpAddress}
                        onChange={(e) => commit({ buyerKtpAddress: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">No. Telepon / WA</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.buyerPhone}
                        onChange={(e) => commit({ buyerPhone: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Pekerjaan / Instansi</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.buyerJob}
                        onChange={(e) => commit({ buyerJob: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                  </div>
                </div>

                {/* B. Spesifikasi & Harga */}
                <div className="p-4 rounded-2xl border border-warmborder space-y-3">
                  <h3 className="font-extrabold text-espresso uppercase tracking-wider">
                    B. Spesifikasi Kavling, Bangunan &amp; Harga
                  </h3>

                  <div className="rounded-xl border border-warmborder bg-sandstone/20 p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-bold text-espresso">Unit dari master harga</span>
                      <span className="text-[10px] text-warmmuted">
                        Harga mengikuti master, tidak bisa diketik manual
                      </span>
                    </div>
                    <div className="relative mb-2">
                      <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-warmmuted" />
                      <input
                        type="text"
                        value={unitQuery}
                        onChange={(e) => setUnitQuery(e.target.value)}
                        placeholder="Cari unit, cluster, atau tipe..."
                        className="w-full h-8 pl-8 pr-3 rounded-lg border border-warmborder bg-white"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-warmborder/60 rounded-lg bg-white border border-warmborder">
                      {filteredUnits.length === 0 && (
                        <div className="p-3 text-warmmuted">
                          Master unit belum tersedia untuk proyek ini. Lengkapi master harga unit dulu.
                        </div>
                      )}
                      {filteredUnits.map((unit) => {
                        const checked = selectedUnitCodes.includes(unit.unitCode);
                        const price = doc.paymentMethod === 'KPR' ? unit.priceKprIdr : unit.priceCashIdr;
                        return (
                          <label
                            key={unit.unitCode}
                            className={`flex items-center gap-2 px-3 py-1.5 cursor-pointer ${
                              checked ? 'bg-terracotta/5' : 'hover:bg-sandstone/40'
                            } ${locked ? 'opacity-70 cursor-not-allowed' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={locked}
                              onChange={() => toggleUnit(unit)}
                              className="accent-terracotta"
                            />
                            <span className="font-semibold text-espresso w-28 shrink-0">{unit.unitCode}</span>
                            <span className="text-warmmuted flex-1 truncate">
                              {unit.cluster} · {unit.unitType} · LT {unit.landAreaM2}
                            </span>
                            <span className="font-bold tabular-nums">Rp {formatIdr(price)}</span>
                          </label>
                        );
                      })}
                    </div>
                    {selectedUnitCodes.length > 0 && (
                      <p className="mt-2 text-[10px] font-semibold text-olive">
                        Terpilih: {selectedUnitCodes.join(', ')} · Total Rp {formatIdr(doc.priceIdr)}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="font-bold text-espresso block mb-1">Pilihan Cluster</label>
                      <input
                        type="text"
                        readOnly
                        value={doc.clusterName}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/50"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Tipe Rumah</label>
                      <input
                        type="text"
                        readOnly
                        value={doc.houseType}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/50"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Blok / No. Kavling</label>
                      <input
                        type="text"
                        readOnly
                        value={doc.blockUnit}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/50"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Luas Tanah (m²)</label>
                      <input
                        type="text"
                        readOnly
                        value={doc.landAreaM2}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder bg-sandstone/50"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Metode Pembayaran</label>
                      <select
                        disabled={locked}
                        value={doc.paymentMethod}
                        onChange={(e) => changePaymentMethod(e.target.value as SpkbPaymentMethod)}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder bg-white font-semibold disabled:bg-sandstone/60"
                      >
                        {SPKB_PAYMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] text-warmmuted">
                        {SPKB_PAYMENT_OPTIONS.find((o) => o.value === doc.paymentMethod)?.hint}
                      </p>
                    </div>
                    {doc.paymentMethod === 'CASH_TEMPO' && (
                      <div>
                        <label className="font-bold text-espresso block mb-1">Tenor (bulan)</label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          disabled={locked}
                          value={doc.tenorMonths || ''}
                          onChange={(e) => commit({ tenorMonths: Number(e.target.value || 0) })}
                          className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                        />
                        <p className="mt-1 text-[10px] text-warmmuted">Bebas: 6, 12, 24, atau kesepakatan lain.</p>
                      </div>
                    )}
                    {doc.paymentMethod === 'LAINNYA' && (
                      <div className="sm:col-span-2">
                        <label className="font-bold text-espresso block mb-1">Keterangan Metode</label>
                        <input
                          type="text"
                          disabled={locked}
                          value={doc.paymentNote}
                          onChange={(e) => commit({ paymentNote: e.target.value })}
                          placeholder="Mis. tukar tambah / skema khusus proyek"
                          className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                        />
                      </div>
                    )}
                    <div>
                      <label className="font-bold text-espresso block mb-1">Harga Unit (Rp)</label>
                      <IdrInput value={doc.priceIdr} onChange={() => undefined} disabled />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-bold text-espresso block mb-1">Adendum</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.adendum}
                        onChange={(e) => commit({ adendum: e.target.value })}
                        placeholder="Opsional (mis. bonus AC / catatan khusus)"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                  </div>
                </div>

                {/* C. Rincian Pembayaran */}
                <div className="p-4 rounded-2xl border border-warmborder space-y-3">
                  <h3 className="font-extrabold text-espresso uppercase tracking-wider">
                    C. Rincian Pembayaran &amp; Penandatangan
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="font-bold text-espresso block mb-1">Booking Fee (Rp)</label>
                      <IdrInput
                        value={doc.bookingFeeIdr}
                        disabled={locked}
                        onChange={(value) => commit({ bookingFeeIdr: value })}
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Terbilang Booking Fee</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.bookingFeeWords}
                        onChange={(e) => commit({ bookingFeeWords: e.target.value })}
                        placeholder="Lima Juta Rupiah"
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                    <label className="flex items-end gap-2 pb-1.5 text-[11px] font-semibold text-espresso">
                      <input
                        type="checkbox"
                        disabled={locked}
                        checked={doc.bookingFeeIncludedInDp}
                        onChange={(e) => commit({ bookingFeeIncludedInDp: e.target.checked })}
                        className="accent-terracotta"
                      />
                      Booking fee termasuk dalam DP
                    </label>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Down Payment (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        disabled={locked}
                        value={doc.dpPercent || ''}
                        onChange={(e) => commit({ dpPercent: Number(e.target.value || 0) })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nominal DP (Rp)</label>
                      <IdrInput
                        value={doc.dpAmountIdr}
                        disabled={locked}
                        onChange={(value) => commit({ dpAmountIdr: value })}
                      />
                    </div>
                    {doc.bookingFeeIncludedInDp && (
                      <div>
                        <label className="font-bold text-espresso block mb-1">Sisa DP setelah Booking Fee</label>
                        <IdrInput value={doc.dpRemainingAmountIdr} onChange={() => undefined} disabled />
                      </div>
                    )}
                    <div>
                      <label className="font-bold text-espresso block mb-1">Sisa Pelunasan (Rp)</label>
                      <IdrInput value={doc.remainingAmountIdr} onChange={() => undefined} disabled />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Angsuran / Bulan (Rp)</label>
                      <IdrInput value={doc.monthlyInstallmentIdr} onChange={() => undefined} disabled />
                    </div>
                    {doc.paymentMethod === 'CASH_KERAS' && (
                      <>
                        <div>
                          <label className="font-bold text-espresso block mb-1">Tanggal DP Dikonfirmasi</label>
                          <input
                            type="date"
                            disabled={locked}
                            value={doc.dpPaidAt || ''}
                            onChange={(e) => commit({ dpPaidAt: e.target.value })}
                            className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="font-bold text-espresso block mb-1">Batas Pelunasan Cash Keras</label>
                          <div className="h-9 px-3 rounded-xl border border-warmborder bg-sandstone/50 flex items-center font-semibold">
                            {cashKerasDueLabel || 'Belum diketahui — pelunasan maksimal 1 bulan kalender setelah DP dikonfirmasi'}
                          </div>
                        </div>
                      </>
                    )}
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nama Sales In-House</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.salesInHouseName}
                        onChange={(e) => commit({ salesInHouseName: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-espresso block mb-1">Nama Finance</label>
                      <input
                        type="text"
                        disabled={locked}
                        value={doc.financeName}
                        onChange={(e) => commit({ financeName: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-warmborder disabled:bg-sandstone/60"
                      />
                    </div>
                  </div>

                  {doc.paymentMethod === 'CASH_TEMPO' && schedule.length > 0 && (
                    <div className="rounded-xl border border-warmborder overflow-hidden">
                      <div className="px-3 py-2 bg-sandstone/40 font-bold text-espresso">
                        Rencana Angsuran ({schedule.length} termin)
                      </div>
                      <div className="max-h-40 overflow-y-auto">
                        <table className="w-full text-[11px]">
                          <tbody>
                            {schedule.map((row) => (
                              <tr key={row.seq} className="border-t border-warmborder/60">
                                <td className="px-3 py-1.5 w-10 text-warmmuted">{row.seq}</td>
                                <td className="px-3 py-1.5">{row.dueDateLabel}</td>
                                <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                                  Rp {formatIdr(row.amountIdr)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="px-3 py-1.5 text-[10px] text-warmmuted bg-sandstone/20">
                        Rencana jadwal, bukan bukti pembayaran. Lunas hanya setelah dana diterima &amp; dikonfirmasi.
                      </div>
                    </div>
                  )}

                  {doc.paymentMethod === 'CASH_TEMPO' && (
                    <p className="text-[11px] font-semibold text-espresso">
                      Label metode: {spkbPaymentLabel(doc)}
                    </p>
                  )}
                </div>

                {validationIssues.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertTriangle className="size-3.5" /> Perlu dilengkapi sebelum SPKB diterbitkan
                    </div>
                    <ul className="list-disc pl-5">
                      {validationIssues.map((issue) => (
                        <li key={issue.code}>{issue.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="border border-warmborder rounded-2xl overflow-hidden bg-stone-100 h-[56vh]">
                <iframe
                  title="Pratinjau SPKB"
                  srcDoc={buildSpkbPrintHtml(settings, buildPayload())}
                  className="w-full h-full bg-white"
                />
              </div>
            )}

            {canManagePayments && paymentOpen && (
              <div className="border border-warmborder rounded-2xl p-3.5 space-y-3 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-espresso">Lampiran Pembayaran</div>
                    <div className="text-[11px] text-warmmuted">
                      Perbarui status per tahap. Cetak hanya lampiran; SPKB utama tidak berubah.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadPayments()}
                    disabled={paymentBusy}
                    className="h-8 px-3 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Muat Ulang
                  </button>
                </div>
                {paymentBusy && <div className="text-[11px] text-warmmuted font-semibold">Memuat status pembayaran...</div>}
                <div className="space-y-1.5">
                  {paymentRows.map((row, idx) => (
                    <div
                      key={row.stageKey}
                      className="flex flex-wrap items-center gap-2 p-2 rounded-xl border border-warmborder bg-sandstone/20"
                    >
                      <label className="flex items-center gap-2 flex-1 min-w-[170px] cursor-pointer">
                        <input type="checkbox" checked={row.paid} onChange={() => togglePayment(idx)} className="size-3.5 accent-[#7a5c2e]" />
                        <span className="font-bold text-espresso">{row.label}</span>
                      </label>
                      <span className="text-[11px] text-warmmuted min-w-[120px]">{row.dueDateLabel}</span>
                      <span className="font-bold text-espresso">{formatIdr(row.amountIdr)}</span>
                      <input
                        type="date"
                        value={(row.paidAt || '').slice(0, 10)}
                        onChange={(e) => setPaymentDate(idx, e.target.value)}
                        disabled={!row.paid}
                        className="h-8 px-2 rounded-lg border border-warmborder bg-white text-[11px] disabled:opacity-50"
                      />
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          row.source === 'MANUAL'
                            ? 'bg-olive/10 text-olive'
                            : row.source === 'AUTO'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-stone-100 text-warmmuted'
                        }`}
                      >
                        {row.source}
                      </span>
                    </div>
                  ))}
                  {!paymentRows.length && !paymentBusy && (
                    <div className="text-[11px] text-warmmuted">Belum ada tahap pembayaran.</div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void savePayments()}
                    disabled={paymentBusy || !paymentRows.length}
                    className="h-8 px-3 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="size-3.5" />
                    <span>Simpan Status</span>
                  </button>
                  <button
                    type="button"
                    onClick={printAttachment}
                    disabled={!paymentRows.length}
                    className="h-8 px-3 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="size-3.5" />
                    <span>Cetak Lampiran</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-warmborder bg-sandstone/40 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-warmmuted">
              Kop Surat: <strong>{settings.companyName}</strong>
              {settings.escrowAccountNumber
                ? ` · Escrow ${settings.escrowBankName} ${settings.escrowAccountNumber}`
                : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-xs font-bold text-espresso cursor-pointer"
              >
                Tutup
              </button>
              {!locked && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveDraft()}
                  className="h-9 px-4 rounded-xl bg-espresso hover:bg-espresso/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="size-3.5" />
                  <span>{saving ? 'Memproses...' : 'Simpan Draft'}</span>
                </button>
              )}
              {(docStatus === 'DRAFT' || docStatus === 'CANCELLED') && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit()}
                  className="h-9 px-4 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="size-3.5" />
                  <span>{saving ? 'Memproses...' : 'Ajukan Persetujuan'}</span>
                </button>
              )}
              {docStatus === 'MENUNGGU_PERSETUJUAN' && canApprove && (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleApprove()}
                    className="h-9 px-4 rounded-xl bg-olive hover:bg-olive/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>{saving ? 'Memproses...' : 'Setujui & Terbitkan'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleReject()}
                    className="h-9 px-3 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Ban className="size-3.5" />
                    <span>Tolak</span>
                  </button>
                </>
              )}
              {docStatus === 'MENUNGGU_PERSETUJUAN' && !canApprove && (
                <span className="text-[11px] text-amber-700 font-semibold">
                  Menunggu persetujuan Sales In-House{approverEmail ? ` (${approverEmail})` : ''}.
                </span>
              )}
              {canManagePayments && (
                <button
                  type="button"
                  onClick={() => {
                    if (!paymentOpen) void loadPayments();
                    setPaymentOpen((v) => !v);
                  }}
                  className="h-9 px-3 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  <span>{paymentOpen ? 'Tutup Lampiran' : 'Lampiran Pembayaran'}</span>
                </button>
              )}
              {docStatus === 'ISSUED' && canCancel && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleCancel()}
                  className="h-9 px-3 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Ban className="size-3.5" />
                  <span>Batalkan</span>
                </button>
              )}
              {canPrint && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handlePrint}
                  className="h-9 px-4 rounded-xl bg-white border border-warmborder hover:bg-sandstone text-espresso text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Printer className="size-3.5" />
                  <span>Cetak / PDF</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <SpkbTemplateSettingsModal
        isOpen={showTemplateSettings}
        onClose={() => setShowTemplateSettings(false)}
        projectName={projectName}
        onSaved={(updated) => {
          setSettings(updated);
          setNotice('Kop surat & logo SPKB diperbarui.');
        }}
      />
    </>
  );
};
