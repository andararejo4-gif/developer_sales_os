export interface SpkbCompanySettings {
  companyName: string;
  companyTagline: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyWebsite: string;
  companyLogoDataUrl: string;
  projectHeaderName: string;
  projectTagline: string;
  galleryAddress: string;
  galleryPhone: string;
  galleryWebsite: string;
  galleryEmail: string;
  projectLogoDataUrl: string;
  escrowBankName: string;
  escrowAccountHolder: string;
  escrowAccountNumber: string;
  notaryName: string;
  signingCity: string;
  docPrefix: string;
  defaultBookingFeeIdr: number;
  defaultDpDeadlineDays: number;
  defaultAdminCancelPct: number;
  defaultMinBuildPct: number;
  defaultWarrantyMonths: number;
}

export type SpkbPaymentMethod = 'CASH_KERAS' | 'CASH_TEMPO' | 'KPR' | 'LAINNYA';

export type SpkbDocumentStatus = 'DRAFT' | 'MENUNGGU_PERSETUJUAN' | 'ISSUED' | 'CANCELLED';

export interface SpkbUnitLine {
  unitCode: string;
  cluster: string;
  unitType: string;
  landAreaM2: number;
  buildingAreaM2: number;
  priceIdr: number;
}

export interface SpkbInstallment {
  seq: number;
  dueDateLabel: string;
  amountIdr: number;
}

export interface SpkbDocumentPayload {
  spkbNumber: string;
  status?: SpkbDocumentStatus;
  issuedAt?: string;
  signingDateLabel: string;
  // A. Data Identitas Pemesan
  buyerName: string;
  buyerNik: string;
  buyerKtpAddress: string;
  buyerPhone: string;
  buyerJob: string;
  // B. Spesifikasi Kavling, Bangunan & Harga
  clusterName: string;
  houseType: string;
  blockUnit: string;
  landAreaM2: string;
  paymentMethod: SpkbPaymentMethod;
  tenorMonths: number;
  paymentNote: string;
  priceIdr: number;
  adendum: string;
  units?: SpkbUnitLine[];
  // C. Rincian Pembayaran
  bookingFeeIdr: number;
  bookingFeeWords: string;
  bookingFeeIncludedInDp: boolean;
  dpPercent: number;
  dpAmountIdr: number;
  dpRemainingAmountIdr: number;
  remainingAmountIdr: number;
  monthlyInstallmentIdr: number;
  installments?: SpkbInstallment[];
  dpPaidAt?: string;
  cashKerasDueDate?: string;
  // Penandatangan
  salesInHouseName: string;
  financeName: string;
}

export const SPKB_ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export const SPKB_PAYMENT_OPTIONS: Array<{
  value: SpkbPaymentMethod;
  label: string;
  hint: string;
}> = [
  { value: 'CASH_KERAS', label: 'Cash Keras', hint: 'Lunas maksimal 1 bulan kalender setelah DP dikonfirmasi' },
  { value: 'CASH_TEMPO', label: 'Cash Tempo', hint: 'Angsuran bulanan sesuai tenor yang disepakati' },
  { value: 'KPR', label: 'KPR', hint: 'Pembayaran melalui bank mitra (harga KPR)' },
  { value: 'LAINNYA', label: 'Lainnya', hint: 'Skema khusus, tuliskan keterangannya' },
];

export function spkbPaymentLabel(doc: Pick<SpkbDocumentPayload, 'paymentMethod' | 'tenorMonths' | 'paymentNote'>): string {
  if (doc.paymentMethod === 'CASH_TEMPO') return `Cash Tempo ${doc.tenorMonths || 0} Bulan`;
  if (doc.paymentMethod === 'LAINNYA') return doc.paymentNote?.trim() || 'Lainnya';
  if (doc.paymentMethod === 'CASH_KERAS') return 'Cash Keras';
  return 'KPR';
}

/**
 * Normalisasi nilai lama (CASH_TEMPO_12 / CASH_TEMPO_24) ke model baru.
 */
export function normalizeSpkbPayment(
  raw?: string,
  tenor?: number
): { method: SpkbPaymentMethod; tenorMonths: number } {
  const up = String(raw || '').toUpperCase();
  const tenorNum = Number(tenor);
  const safeTenor = Number.isFinite(tenorNum) && tenorNum > 0 ? Math.round(tenorNum) : 0;
  if (up === 'CASH_KERAS') return { method: 'CASH_KERAS', tenorMonths: 0 };
  if (up.startsWith('CASH_TEMPO')) {
    const fromCode = up.match(/(\d+)/);
    return { method: 'CASH_TEMPO', tenorMonths: safeTenor || (fromCode ? Number(fromCode[1]) : 12) };
  }
  if (up === 'KPR') return { method: 'KPR', tenorMonths: 0 };
  return { method: 'LAINNYA', tenorMonths: safeTenor };
}

/** Satu bulan kalender, di-clamp ke akhir bulan (31 Jan -> 28/29 Feb). */
export function addCalendarMonth(base: Date, months = 1): Date {
  const day = base.getDate();
  const target = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return target;
}

export function formatIdr(value: number | string | null | undefined): string {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return '';
  return Math.round(n).toLocaleString('id-ID');
}

/** Hanya digit dari input apa pun ("Rp 5.000.000" -> "5000000"). */
export function digitsOnly(value: string): string {
  return String(value || '').replace(/\D/g, '');
}

export function parseIdr(value: string): number {
  const digits = digitsOnly(value);
  return digits ? Number(digits) : 0;
}

/**
 * Jadwal angsuran: pembulatan ke bawah untuk angsuran pertama..n-1,
 * angsuran terakhir menyerap selisih agar total tepat.
 */
export function buildInstallmentSchedule(
  totalIdr: number,
  tenorMonths: number,
  firstDueDate?: Date
): SpkbInstallment[] {
  const tenor = Math.max(0, Math.round(Number(tenorMonths) || 0));
  const total = Math.max(0, Math.round(Number(totalIdr) || 0));
  if (!tenor || !total) return [];
  const base = Math.floor(total / tenor);
  const rows: SpkbInstallment[] = [];
  for (let i = 1; i <= tenor; i += 1) {
    const amount = i === tenor ? total - base * (tenor - 1) : base;
    const due = firstDueDate ? addCalendarMonth(firstDueDate, i - 1) : null;
    rows.push({
      seq: i,
      dueDateLabel: due
        ? due.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
        : '-',
      amountIdr: amount,
    });
  }
  return rows;
}

export function buildDefaultSpkbSettings(
  tenantId: string,
  companyName?: string,
  projectName?: string
): SpkbCompanySettings {
  const isAndara = !tenantId || tenantId === 'andara_rejo_makmur';
  if (isAndara) {
    return {
      companyName: 'PT. ANDARA REJO MAKMUR',
      companyTagline: 'Building Construction & Property',
      companyAddress:
        'Jl. dr. Soeradji Tirtonegoro No. Bendogantungan, Sumberejo Klaten Selatan, Klaten, Jawa Tengah 57424',
      companyPhone: '(0272) 3392916',
      companyEmail: 'pt.andararejomakmur@gmail.com',
      companyWebsite: 'www.andaraindonesia.com',
      companyLogoDataUrl: '',
      projectHeaderName: 'THE PARK TOWNHOUSE',
      projectTagline: 'Japandi Living – Timeless Elegance',
      galleryAddress:
        'Jl. Jend. Sudirman No.190, Gadingan, Jombor, Kec. Bendosari, Kabupaten Sukoharjo, Jawa Tengah 57521',
      galleryPhone: '08174983251',
      galleryWebsite: 'https://theparktownhouse.com/',
      galleryEmail: 'andaraproperty99@gmail.com',
      projectLogoDataUrl: '',
      escrowBankName: 'BRI',
      escrowAccountHolder: 'PT ANDARA REJO MAKMUR',
      escrowAccountNumber: '0035-01-002783-56-0',
      notaryName: 'Andhy Fauzy Barasa, S.H., M.Kn.',
      signingCity: 'Sukoharjo',
      docPrefix: 'SPKB/TPT',
      defaultBookingFeeIdr: 5000000,
      defaultDpDeadlineDays: 14,
      defaultAdminCancelPct: 25,
      defaultMinBuildPct: 50,
      defaultWarrantyMonths: 6,
    };
  }

  return {
    companyName: (companyName || 'PT DEVELOPER PROPERTI').toUpperCase(),
    companyTagline: 'Property Development & Real Estate',
    companyAddress: '',
    companyPhone: '',
    companyEmail: '',
    companyWebsite: '',
    companyLogoDataUrl: '',
    projectHeaderName: (projectName || 'NAMA PROYEK').toUpperCase(),
    projectTagline: '',
    galleryAddress: '',
    galleryPhone: '',
    galleryWebsite: '',
    galleryEmail: '',
    projectLogoDataUrl: '',
    escrowBankName: '',
    escrowAccountHolder: (companyName || '').toUpperCase(),
    escrowAccountNumber: '',
    notaryName: '',
    signingCity: '',
    docPrefix: 'SPKB',
    defaultBookingFeeIdr: 5000000,
    defaultDpDeadlineDays: 14,
    defaultAdminCancelPct: 25,
    defaultMinBuildPct: 50,
    defaultWarrantyMonths: 6,
  };
}

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Booking fee bagian dari DP: sisa DP yang masih harus dibayar = DP - booking fee. */
export function dpRemainingAfterBooking(
  dpAmountIdr: number,
  bookingFeeIdr: number,
  bookingFeeIncludedInDp: boolean
): number {
  if (!bookingFeeIncludedInDp) return Math.max(0, Math.round(dpAmountIdr));
  return Math.max(0, Math.round(dpAmountIdr) - Math.max(0, Math.round(bookingFeeIdr)));
}

function rp(val: number): string {
  return `Rp ${formatIdr(val) || '.........................'}`;
}

export function buildSpkbPrintHtml(
  settings: SpkbCompanySettings,
  doc: SpkbDocumentPayload
): string {
  const companyLogoHtml = settings.companyLogoDataUrl
    ? `<img src="${esc(settings.companyLogoDataUrl)}" alt="Logo PT" style="max-height:58px;max-width:74px;object-fit:contain;" />`
    : `<div style="width:52px;height:52px;border:1.5px solid #9a742e;border-radius:6px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;color:#7c5820;background:#fdf6e7;">LOGO PT</div>`;

  const projectLogoHtml = settings.projectLogoDataUrl
    ? `<img src="${esc(settings.projectLogoDataUrl)}" alt="Logo Proyek" style="max-height:48px;max-width:64px;object-fit:contain;" />`
    : `<div style="width:46px;height:46px;border:1px solid #d1d5db;border-radius:6px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:9px;color:#6b7280;background:#f9fafb;">PROYEK</div>`;

  const companyKopHtml = `
    <div style="display:flex;align-items:center;gap:14px;border-bottom:2px solid #111827;padding-bottom:8px;margin-bottom:14px;">
      <div style="flex-shrink:0;">${companyLogoHtml}</div>
      <div style="flex:1;text-align:center;">
        <div style="font-size:18pt;font-weight:800;letter-spacing:0.4px;color:#111827;line-height:1.15;">${esc(settings.companyName || 'NAMA PERUSAHAAN DEVELOPER')}</div>
        ${settings.companyTagline ? `<div style="font-size:9.5pt;font-weight:600;color:#374151;margin-top:2px;">${esc(settings.companyTagline)}</div>` : ''}
        <div style="font-size:8pt;color:#374151;margin-top:3px;line-height:1.3;">
          ${esc(settings.companyAddress || 'Alamat kantor perusahaan')}${settings.companyPhone ? ` &nbsp;Telp. ${esc(settings.companyPhone)}` : ''}
          ${settings.companyEmail || settings.companyWebsite ? `<br/>${settings.companyEmail ? `Email : ${esc(settings.companyEmail)}` : ''} ${settings.companyWebsite ? `Website : <span style="color:#1d4ed8;text-decoration:underline;">${esc(settings.companyWebsite)}</span>` : ''}` : ''}
        </div>
      </div>
    </div>
  `;

  const projectKopHtml = `
    <div style="display:flex;align-items:center;gap:12px;border-bottom:1.5px solid #9ca3af;padding-bottom:6px;margin-bottom:10px;">
      <div style="flex-shrink:0;">${projectLogoHtml}</div>
      <div style="flex:1;text-align:center;">
        <div style="font-size:11.5pt;font-weight:800;color:#111827;">${esc(settings.projectHeaderName || 'NAMA PROYEK')}</div>
        ${settings.projectTagline ? `<div style="font-size:8.5pt;color:#374151;">${esc(settings.projectTagline)}</div>` : ''}
        <div style="font-size:7.6pt;color:#4b5563;margin-top:2px;line-height:1.3;">
          ${settings.galleryAddress ? `Marketing Galery : ${esc(settings.galleryAddress)}` : ''} ${settings.galleryPhone ? `Telp : ${esc(settings.galleryPhone)}` : ''}
          ${settings.galleryWebsite || settings.galleryEmail ? `<br/>${settings.galleryWebsite ? `website : <span style="color:#1d4ed8;text-decoration:underline;">${esc(settings.galleryWebsite)}</span>` : ''} ${settings.galleryEmail ? `Email : ${esc(settings.galleryEmail)}` : ''}` : ''}
        </div>
      </div>
    </div>
  `;

  const chk = (active: boolean) =>
    `<span style="display:inline-block;width:11px;height:11px;border:1.3px solid #111827;text-align:center;line-height:10px;font-size:9px;font-weight:800;margin-right:6px;vertical-align:middle;">${active ? '✓' : ''}</span>`;

  const escrowLine =
    settings.escrowBankName || settings.escrowAccountNumber
      ? `ESCROW ACCOUNT ${esc(settings.escrowAccountHolder || settings.companyName)}: Bank: ${esc(settings.escrowBankName || '-')} an ${esc(settings.escrowAccountHolder || settings.companyName)} | No. Rekening: ${esc(settings.escrowAccountNumber || '-')}.`
      : `ESCROW ACCOUNT ${esc(settings.companyName)} sesuai rekening resmi perusahaan.`;

  const bookingDisplay =
    doc.bookingFeeIdr > 0
      ? `Rp ${formatIdr(doc.bookingFeeIdr)}${doc.bookingFeeWords ? ` (${esc(doc.bookingFeeWords)})` : ''}`
      : 'Rp .......................';

  const isTempo = doc.paymentMethod === 'CASH_TEMPO';
  const isCashKeras = doc.paymentMethod === 'CASH_KERAS';
  const units = Array.isArray(doc.units) ? doc.units : [];
  const installments = Array.isArray(doc.installments) ? doc.installments : [];
  const dpRemaining = dpRemainingAfterBooking(doc.dpAmountIdr, doc.bookingFeeIdr, doc.bookingFeeIncludedInDp);
  const dpLabel = doc.dpPercent > 0 ? `${doc.dpPercent}%` : '.....%';

  const unitsTableHtml =
    units.length > 1
      ? `
    <table style="width:100%;border-collapse:collapse;margin:4px 0 8px 0;font-size:9.4pt;">
      <thead>
        <tr style="background:#f3f4f6;">
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:left;">Unit</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:left;">Tipe</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">Harga (Rp)</th>
        </tr>
      </thead>
      <tbody>
        ${units
          .map(
            (u) => `<tr>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">${esc(u.unitCode)}</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">${esc(u.unitType || '-')}</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">${formatIdr(u.priceIdr)}</td>
        </tr>`
          )
          .join('')}
        <tr>
          <td colspan="2" style="border:1px solid #d1d5db;padding:3px 6px;font-weight:700;">Total</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;font-weight:700;">${formatIdr(doc.priceIdr)}</td>
        </tr>
      </tbody>
    </table>`
      : '';

  const cashKerasClause = isCashKeras
    ? doc.cashKerasDueDate
      ? `Sisa pelunasan Cash Keras wajib dilunasi paling lambat <strong>${esc(doc.cashKerasDueDate)}</strong> (satu bulan kalender setelah pembayaran DP dikonfirmasi).`
      : `Sisa pelunasan Cash Keras wajib dilunasi paling lambat <strong>satu bulan kalender setelah pembayaran DP dikonfirmasi</strong>. Tanggal jatuh tempo belum diketahui sampai pembayaran DP dicatat dan diverifikasi.`
    : '';

  const draftWatermark =
    doc.status === 'DRAFT'
      ? `<div style="position:fixed;top:38%;left:0;right:0;text-align:center;font-size:88pt;font-weight:800;color:rgba(220,38,38,0.10);transform:rotate(-24deg);pointer-events:none;">DRAFT</div>`
      : '';

  const schedulePage =
    isTempo && installments.length
      ? `
  <div class="page">
    ${projectKopHtml}
    <div style="text-align:center;margin:10px 0 12px 0;">
      <div style="font-size:11pt;font-weight:800;text-decoration:underline;">LAMPIRAN JADWAL ANGSURAN</div>
      <div style="font-size:9.5pt;margin-top:2px;">${esc(doc.spkbNumber || '-')}</div>
    </div>
    <p style="font-size:9.4pt;text-align:justify;margin:0 0 8px 0;">
      Jadwal berikut adalah <strong>rencana angsuran</strong> untuk tenor ${doc.tenorMonths} bulan. Jadwal bukan bukti pembayaran;
      pembayaran dianggap sah setelah dana diterima pada rekening resmi dan dikonfirmasi oleh Finance.
    </p>
    <table style="width:100%;border-collapse:collapse;font-size:9.4pt;">
      <thead>
        <tr style="background:#f3f4f6;">
          <th style="border:1px solid #d1d5db;padding:3px 6px;">No</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:left;">Jatuh Tempo</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">Nominal (Rp)</th>
        </tr>
      </thead>
      <tbody>
        ${installments
          .map(
            (row) => `<tr>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;">${row.seq}</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">${esc(row.dueDateLabel)}</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">${formatIdr(row.amountIdr)}</td>
        </tr>`
          )
          .join('')}
        <tr>
          <td colspan="2" style="border:1px solid #d1d5db;padding:3px 6px;font-weight:700;">Total angsuran</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;font-weight:700;">${formatIdr(
            installments.reduce((sum, r) => sum + r.amountIdr, 0)
          )}</td>
        </tr>
      </tbody>
    </table>
    <div style="margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:24px;text-align:center;font-size:9.6pt;">
      <div>
        <div>Pemesan,</div>
        <div style="height:64px;"></div>
        <div>(${doc.buyerName ? ` ${esc(doc.buyerName)} ` : '.......................................'})</div>
      </div>
      <div>
        <div>${esc(settings.companyName)}</div>
        <div style="margin-top:4px;">Finance</div>
        <div style="height:44px;"></div>
        <div>(${doc.financeName ? ` ${esc(doc.financeName)} ` : '.......................................'})</div>
      </div>
    </div>
  </div>`
      : '';

  const cashKerasPage = isCashKeras
    ? `
  <div class="page">
    ${projectKopHtml}
    <div style="text-align:center;margin:10px 0 12px 0;">
      <div style="font-size:11pt;font-weight:800;text-decoration:underline;">LAMPIRAN SKEMA PEMBAYARAN CASH KERAS</div>
      <div style="font-size:9.5pt;margin-top:2px;">${esc(doc.spkbNumber || '-')}</div>
    </div>
    <p style="font-size:9.4pt;text-align:justify;margin:0 0 8px 0;">
      Pelunasan Cash Keras wajib dilakukan paling lambat <strong>satu bulan kalender setelah pembayaran DP dikonfirmasi</strong>${doc.cashKerasDueDate ? ` (jatuh tempo <strong>${esc(doc.cashKerasDueDate)}</strong>)` : ''}. Pembayaran dianggap sah setelah dana diterima pada rekening resmi dan dikonfirmasi oleh Finance.
    </p>
    <table style="width:100%;border-collapse:collapse;font-size:9.4pt;">
      <thead>
        <tr style="background:#f3f4f6;">
          <th style="border:1px solid #d1d5db;padding:3px 6px;">No</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:left;">Tahapan</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:left;">Jadwal / Jatuh Tempo</th>
          <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">Nominal (Rp)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;">1</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">Tanda Jadi (Booking Fee)</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">Saat pemesanan</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">${formatIdr(doc.bookingFeeIdr)}</td>
        </tr>
        <tr>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;">2</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">Down Payment (DP)</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">Paling lambat H+${settings.defaultDpDeadlineDays || 14} setelah Booking Fee</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">${formatIdr(doc.dpAmountIdr)}</td>
        </tr>
        <tr>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;">3</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;font-weight:700;">Pelunasan Cash Keras</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;">${doc.cashKerasDueDate ? esc(doc.cashKerasDueDate) : 'Maksimal 1 bulan kalender setelah DP dikonfirmasi'}</td>
          <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;font-weight:700;">${formatIdr(doc.remainingAmountIdr)}</td>
        </tr>
      </tbody>
    </table>
    <div style="font-size:9.4pt;margin-top:6px;"><strong>Harga unit (total):</strong> ${formatIdr(doc.priceIdr)}</div>
    ${doc.bookingFeeIncludedInDp && doc.bookingFeeIdr > 0
      ? `<div style="font-size:9.2pt;color:#4b5563;margin-top:4px;">Tanda Jadi merupakan bagian dari DP; sisa DP yang dibayarkan ${formatIdr(dpRemaining)}.</div>`
      : ''}
    <div style="margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:24px;text-align:center;font-size:9.6pt;">
      <div>
        <div>Pemesan,</div>
        <div style="height:64px;"></div>
        <div>(${doc.buyerName ? ` ${esc(doc.buyerName)} ` : '.......................................'})</div>
      </div>
      <div>
        <div>${esc(settings.companyName)}</div>
        <div style="margin-top:4px;">Finance</div>
        <div style="height:44px;"></div>
        <div>(${doc.financeName ? ` ${esc(doc.financeName)} ` : '.......................................'})</div>
      </div>
    </div>
  </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${esc(doc.spkbNumber || 'SPKB')}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm 17mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 10pt; line-height: 1.42; margin: 0; background: #fff; }
    .page { page-break-after: always; min-height: 262mm; position: relative; }
    .page:last-child { page-break-after: auto; }
    table.kv { width: 100%; border-collapse: collapse; margin: 4px 0 10px 0; }
    table.kv td { padding: 2px 4px; vertical-align: top; font-size: 9.8pt; }
    table.kv td.lbl { width: 34%; }
    table.kv td.sep { width: 3%; text-align: center; }
    table.kv td.val { width: 63%; font-weight: 600; }
    .sec-h { font-weight: 800; font-size: 10pt; margin: 10px 0 4px 0; }
    ol.terms { padding-left: 18px; margin: 6px 0 12px 0; }
    ol.terms li { margin-bottom: 4px; text-align: justify; font-size: 9.6pt; }
  </style>
</head>
<body>
  ${draftWatermark}
  <!-- HALAMAN 1 -->
  <div class="page">
    ${companyKopHtml}

    <div style="text-align:center;margin:10px 0 14px 0;">
      <div style="font-size:11.5pt;font-weight:800;text-decoration:underline;">SURAT PEMESANAN KAVLING dan BANGUNAN (SPKB)</div>
      <div style="font-size:10pt;margin-top:3px;font-weight:600;">${esc(doc.spkbNumber || 'Nomor otomatis diberikan saat SPKB diterbitkan')}</div>
    </div>

    <div class="sec-h">A. DATA IDENTITAS PEMESAN</div>
    <table class="kv">
      <tr><td class="lbl">Nama Lengkap</td><td class="sep">:</td><td class="val">${esc(doc.buyerName)}</td></tr>
      <tr><td class="lbl">Nomor KTP (NIK)</td><td class="sep">:</td><td class="val">${esc(doc.buyerNik)}</td></tr>
      <tr><td class="lbl">Alamat KTP</td><td class="sep">:</td><td class="val">${esc(doc.buyerKtpAddress)}</td></tr>
      <tr><td class="lbl">No. Telepon / WA</td><td class="sep">:</td><td class="val">${esc(doc.buyerPhone)}</td></tr>
      <tr><td class="lbl">Pekerjaan / Instansi</td><td class="sep">:</td><td class="val">${esc(doc.buyerJob)}</td></tr>
    </table>

    <div class="sec-h">B. SPESIFIKASI KAVLING, Bangunan &amp; HARGA</div>
    <table class="kv">
      <tr><td class="lbl">Pilihan Cluster</td><td class="sep">:</td><td class="val">${esc(doc.clusterName)}</td></tr>
      <tr><td class="lbl">Tipe Rumah</td><td class="sep">:</td><td class="val">${esc(doc.houseType)}</td></tr>
      <tr><td class="lbl">Blok / No. Kavling</td><td class="sep">:</td><td class="val">${esc(doc.blockUnit)}</td></tr>
      <tr><td class="lbl">Luas Tanah (m²)</td><td class="sep">:</td><td class="val">${doc.landAreaM2 ? `${esc(doc.landAreaM2)} M²` : '............ M²'}</td></tr>
      <tr>
        <td class="lbl" style="font-weight:700;">Metode Pembayaran</td>
        <td class="sep">:</td>
        <td class="val">
          <div style="margin-bottom:2px;">${chk(doc.paymentMethod === 'CASH_KERAS')}Cash Keras</div>
          <div style="margin-bottom:2px;">${chk(doc.paymentMethod === 'CASH_TEMPO')}Cash Tempo${doc.paymentMethod === 'CASH_TEMPO' ? ` ${doc.tenorMonths || 0} bulan` : ''}</div>
          <div style="margin-bottom:2px;">${chk(doc.paymentMethod === 'KPR')}KPR</div>
          <div>${chk(doc.paymentMethod === 'LAINNYA')}Lainnya${doc.paymentMethod === 'LAINNYA' && doc.paymentNote ? ` — ${esc(doc.paymentNote)}` : ''}</div>
        </td>
      </tr>
      <tr><td class="lbl" style="font-weight:700;">Harga</td><td class="sep">:</td><td class="val">${rp(doc.priceIdr)}</td></tr>
      <tr><td class="lbl">Adendum</td><td class="sep">:</td><td class="val">${esc(doc.adendum || '-')}</td></tr>
    </table>
    ${unitsTableHtml}

    <div class="sec-h">C. RINCIAN PEMBAYARAN</div>
    <table class="kv">
      <tr><td class="lbl" style="font-weight:700;">Tanda Jadi (Booking Fee)</td><td class="sep">:</td><td class="val">${bookingDisplay}${doc.bookingFeeIncludedInDp ? ' <em>(termasuk dalam DP)</em>' : ' <em>(terpisah dari DP)</em>'}</td></tr>
      <tr><td class="lbl" style="font-weight:700;">Down Payment ${dpLabel}</td><td class="sep">:</td><td class="val">${rp(doc.dpAmountIdr)}<span style="font-weight:400;"> (total kewajiban DP)</span></td></tr>
      ${doc.bookingFeeIncludedInDp && doc.bookingFeeIdr > 0
        ? `<tr><td class="lbl">Sisa DP setelah Booking Fee</td><td class="sep">:</td><td class="val">${rp(dpRemaining)}</td></tr>`
        : ''}
      <tr><td class="lbl" style="font-weight:700;">Sisa pelunasan</td><td class="sep">:</td><td class="val">${rp(doc.remainingAmountIdr)}</td></tr>
      <tr><td class="lbl" style="font-weight:700;">Angsuran setiap Bulannya</td><td class="sep">:</td><td class="val">${isTempo ? rp(doc.monthlyInstallmentIdr) : '-'}</td></tr>
    </table>

    <p style="font-size:9.6pt;margin:10px 0;text-align:justify;">
      <strong>Pembayaran sah HANYA jika ditransfer ke ${esc(escrowLine)}</strong>
    </p>
    <p style="font-size:9.6pt;margin:8px 0;text-align:justify;">
      <strong>SPKB ini merupakan dokumen pemesanan yang mengikat harga dan unit. Status pembayaran mengikuti bukti transfer yang diterima dan dikonfirmasi Finance, bukan hanya penerbitan surat ini.</strong>
    </p>
    <p style="font-size:9.6pt;margin:8px 0;text-align:justify;">
      <strong>SPKB ini dapat digunakan sebagai dokumen pendukung dan bukti administrasi atas transaksi tersebut serta memiliki kekuatan pembuktian sepanjang tidak terdapat ketentuan lain yang disepakati secara tertulis oleh para pihak.</strong>
    </p>
  </div>

  <!-- HALAMAN 2 -->
  <div class="page">
    ${projectKopHtml}
    ${companyKopHtml}

    <div class="sec-h" style="margin-top:8px;">D. SYARAT &amp; KETENTUAN</div>
    <ol class="terms">
      <li>Dana Booking Fee sebesar ${bookingDisplay} merupakan tanda keseriusan pemesanan unit kavling yang mengikat harga dan blok kavling pilihan.</li>
      <li>DP ${dpLabel} sebesar ${rp(doc.dpAmountIdr)} dibayarkan paling lambat H+${settings.defaultDpDeadlineDays || 14} setelah Booking Fee dibayarkan.${doc.bookingFeeIncludedInDp && doc.bookingFeeIdr > 0 ? ` Booking Fee ${bookingDisplay} merupakan bagian dari DP tersebut, sehingga sisa DP yang dibayarkan ${rp(dpRemaining)}.` : ''}</li>
      ${cashKerasClause ? `<li>${cashKerasClause}</li>` : ''}
      <li>Pembayaran Angsuran selambat-lambatnya 30 hari (1 Bulan) kalender setelah tanggal SPKB ini ditandatangani.${isTempo ? ` Tenor angsuran ${doc.tenorMonths || 0} bulan sesuai lampiran jadwal.` : ''}</li>
      <li>Ketentuan keterlambatan pembayaran angsuran: 3x SP (Surat Pengingat), lewat surat resmi, whatsapp, maupun email.</li>
      <li>Satu bulan SP1, bulan kedua SP2, bulan ketiga SP3, jika tidak ada respon 3x berturut-turut atas Surat Pengingat maka pembayaran yang sudah masuk akan hangus.</li>
      <li>Apabila Pemesan gagal Pembayaran DP pada batas waktu yang ditentukan tanpa pemberitahuan atau kesepakatan tertulis, maka pemesanan dianggap BATAL secara sepihak dan Booking Fee dinyatakan HANGUS.</li>
      <li>Apabila ada pembatalan dari pihak konsumen dan sudah masuk dalam tahapan pembayaran Down Payment, maka akan dikenakan biaya administrasi senilai ${settings.defaultAdminCancelPct || 25}% dari Uang yang sudah masuk.</li>
      <li>Pengembalian Uang setelah unit terjual kembali.</li>
      <li>Pembatalan sepihak oleh Pemesan atas inisiatif sendiri sebelum masa pelunasan juga akan mengakibatkan Booking Fee hangus (tidak dapat dikembalikan).</li>
      <li>Segala bentuk pajak pembeli (BPHTB, PPN 11%) dan Biaya Notaris/Balik Nama ditanggung oleh Konsumen.</li>
      <li>Penandatanganan Akta Perjanjian Pengikatan Jual Beli (PPJB) Notaris Setelah Pembayaran DP.</li>
      <li>Pembangunan Rumah Setelah Dana Masuk ${settings.defaultMinBuildPct || 50}% dari Harga Unit.</li>
      <li>Garansi Bangunan Rumah ${settings.defaultWarrantyMonths || 6} bulan setelah serah terima Unit Rumah.</li>
    </ol>

    <div style="font-size:9.8pt;margin-top:10px;">Dengan ini Menyatakan :</div>
    <ol class="terms" style="margin-top:4px;">
      <li>Penandatanganan PPJB Notaris dan AJB dilakukan di kantor Notaris/PPAT ${esc(settings.notaryName || '.............................................')}.</li>
      <li>Harga <strong>${rp(doc.priceIdr)}</strong> sudah termasuk Tanah dan Bangunan Type <strong>${esc(doc.houseType || '........')}</strong>.</li>
      <li><strong>Harga yang tercantum diatas, diluar pajak pembeli.*</strong></li>
    </ol>
  </div>

  <!-- HALAMAN 3 -->
  <div class="page">
    ${projectKopHtml}

    <div style="text-align:right;margin:28px 0 18px 0;font-size:10pt;">
      ${esc(settings.signingCity || 'Kota')}, ${esc(doc.signingDateLabel || '............................. 2026')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;text-align:center;font-size:10pt;margin-top:12px;">
      <div>
        <div>Pemesan,</div>
        <div style="height:82px;"></div>
        <div>(${doc.buyerName ? ` ${esc(doc.buyerName)} ` : '.......................................'})</div>
      </div>
      <div>
        <div>${esc(settings.companyName)}</div>
        <div style="margin-top:4px;">Sales In-House</div>
        <div style="height:64px;"></div>
        <div>(${doc.salesInHouseName ? ` ${esc(doc.salesInHouseName)} ` : '.......................................'})</div>
      </div>
      <div>
        <div>${esc(settings.companyName)}</div>
        <div style="margin-top:4px;">Finance</div>
        <div style="height:64px;"></div>
        <div>(${doc.financeName ? ` ${esc(doc.financeName)} ` : '.......................................'})</div>
      </div>
    </div>
  </div>
  ${schedulePage}
  ${cashKerasPage}
</body>
</html>`;
}

export interface SpkbPaymentRow {
  label: string;
  dueDateLabel: string;
  amountIdr: number;
  paid: boolean;
  paidAt?: string | null;
}

export function buildSpkbAttachmentHtml(
  settings: SpkbCompanySettings,
  doc: SpkbDocumentPayload,
  rows: SpkbPaymentRow[]
): string {
  const isTempo = doc.paymentMethod === 'CASH_TEMPO';
  const title = isTempo ? 'LAMPIRAN JADWAL ANGSURAN' : 'LAMPIRAN SKEMA PEMBAYARAN CASH KERAS';
  const total = rows.reduce((sum, r) => sum + Number(r.amountIdr || 0), 0);
  const paidTotal = rows.reduce((sum, r) => sum + (r.paid ? Number(r.amountIdr || 0) : 0), 0);
  const printedAt = new Date().toLocaleString('id-ID');
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)} ${esc(doc.spkbNumber || '')}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm 17mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 10pt; line-height: 1.42; margin: 0; background: #fff; }
  </style>
</head>
<body>
  <div style="display:flex;align-items:center;gap:14px;border-bottom:2px solid #111827;padding-bottom:8px;margin-bottom:14px;">
    <div style="flex:1;">
      <div style="font-size:15pt;font-weight:800;color:#111827;">${esc(settings.companyName || 'NAMA PERUSAHAAN DEVELOPER')}</div>
      <div style="font-size:8pt;color:#374151;margin-top:3px;">${esc(settings.companyAddress || '')}${settings.companyPhone ? ` &nbsp;Telp. ${esc(settings.companyPhone)}` : ''}</div>
    </div>
  </div>
  <div style="text-align:center;margin:10px 0 12px 0;">
    <div style="font-size:11pt;font-weight:800;text-decoration:underline;">${esc(title)}</div>
    <div style="font-size:9.5pt;margin-top:2px;">${esc(doc.spkbNumber || '-')} &nbsp;|&nbsp; ${esc(doc.buyerName || '-')}</div>
  </div>
  <p style="font-size:9.4pt;text-align:justify;margin:0 0 8px 0;">
    Status pembayaran pada lampiran ini diperbarui per <strong>${esc(printedAt)}</strong>. Pembayaran dianggap sah setelah dana diterima pada rekening resmi dan dikonfirmasi oleh Finance.
  </p>
  <table style="width:100%;border-collapse:collapse;font-size:9.4pt;">
    <thead>
      <tr style="background:#f3f4f6;">
        <th style="border:1px solid #d1d5db;padding:3px 6px;">No</th>
        <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:left;">Tahapan / Jatuh Tempo</th>
        <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">Nominal (Rp)</th>
        <th style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;">Status</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (row, idx) => `<tr>
        <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #d1d5db;padding:3px 6px;"><strong>${esc(row.label)}</strong><br/><span style="color:#4b5563;">${esc(row.dueDateLabel)}</span></td>
        <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;">${formatIdr(row.amountIdr)}</td>
        <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;font-weight:700;color:${row.paid ? '#166534' : '#9a3412'};">${row.paid ? `LUNAS${row.paidAt ? `<br/><span style="font-weight:400;font-size:8.4pt;">${esc(row.paidAt)}</span>` : ''}` : 'BELUM'}</td>
      </tr>`
        )
        .join('')}
      <tr>
        <td colspan="2" style="border:1px solid #d1d5db;padding:3px 6px;font-weight:700;">Total</td>
        <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:right;font-weight:700;">${formatIdr(total)}</td>
        <td style="border:1px solid #d1d5db;padding:3px 6px;text-align:center;font-weight:700;">${formatIdr(paidTotal)}</td>
      </tr>
    </tbody>
  </table>
  <div style="margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:24px;text-align:center;font-size:9.6pt;">
    <div>
      <div>Pemesan,</div>
      <div style="height:64px;"></div>
      <div>(${doc.buyerName ? ` ${esc(doc.buyerName)} ` : '.......................................'})</div>
    </div>
    <div>
      <div>${esc(settings.companyName)}</div>
      <div style="margin-top:4px;">Finance</div>
      <div style="height:44px;"></div>
      <div>(${doc.financeName ? ` ${esc(doc.financeName)} ` : '.......................................'})</div>
    </div>
  </div>
</body>
</html>`;
}
