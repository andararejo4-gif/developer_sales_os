import { escapeHtml } from '../security/html-escape';

export type LeadFollowupExportItem = {
  id: string;
  responseText: string;
  nextPlan: string;
  nextFollowupDate: string;
  createdAt: string;
  seName?: string;
  seEmail?: string;
};

export type LeadFollowupExportLead = {
  id: string;
  fullName: string;
  phoneWa: string;
  domicile: string;
  source: string;
  contentCode: string;
  stage: string;
  validityStatus: string;
  grade: string;
  bantTotal: number;
  clusterInterest: string;
  unitInterest: string;
  paymentScheme: string;
  salesNotes: string;
  nextAction: string;
  nextActionDate: string;
  ownerSeEmail?: string;
  ownerSeName?: string;
  followups: LeadFollowupExportItem[];
};

export type LeadFollowupExportParams = {
  seName: string;
  seEmail: string;
  period: string;
  dateLabel: string;
  leads: LeadFollowupExportLead[];
  teamScope?: boolean;
  seScopeLabel?: string;
};

function formatWhen(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
}

function periodLabel(period: string): string {
  if (period === 'weekly') return 'Mingguan';
  if (period === 'monthly') return 'Bulanan';
  return 'Harian';
}

function leadRowsHtml(params: LeadFollowupExportParams): string {
  return params.leads
    .map((lead, idx) => {
      const followupHtml =
        lead.followups.length === 0
          ? '<div style="color:#64748b;">Tidak ada follow-up pada periode ini.</div>'
          : lead.followups
              .map(
                (item, fuIdx) =>
                  `<div style="margin:4px 0;"><strong>${fuIdx + 1}.</strong> ${escapeHtml(formatWhen(item.createdAt))}${item.seName || item.seEmail ? ` · ${escapeHtml(item.seName || item.seEmail || '')}` : ''}<br/>Hasil: ${escapeHtml(item.responseText)}<br/>Rencana: ${escapeHtml(item.nextPlan)}<br/>Follow-up berikutnya: ${escapeHtml(item.nextFollowupDate || '-')}</div>`
              )
              .join('');
      const ownerLine = lead.ownerSeName || lead.ownerSeEmail
        ? `<br/>SE: ${escapeHtml(lead.ownerSeName || lead.ownerSeEmail || '-')}`
        : '';
      return `
      <tr>
        <td style="border:1px solid #d1d5db;padding:6px;text-align:center;vertical-align:top;">${idx + 1}</td>
        <td style="border:1px solid #d1d5db;padding:6px;vertical-align:top;">
          <strong>${escapeHtml(lead.fullName)}</strong><br/>
          WA: ${escapeHtml(lead.phoneWa || '-')}<br/>
          Domisili: ${escapeHtml(lead.domicile || '-')}<br/>
          Sumber: ${escapeHtml(lead.source || '-')}${lead.contentCode ? ` · ${escapeHtml(lead.contentCode)}` : ''}${ownerLine}
        </td>
        <td style="border:1px solid #d1d5db;padding:6px;vertical-align:top;">
          ${escapeHtml(lead.stage)} · ${escapeHtml(lead.validityStatus)}<br/>
          BANT ${lead.bantTotal}/12 · Grade ${escapeHtml(lead.grade || '-')}<br/>
          ${escapeHtml([lead.clusterInterest, lead.unitInterest].filter(Boolean).join(' · ') || '-')}<br/>
          ${escapeHtml(lead.paymentScheme || '-')}
        </td>
        <td style="border:1px solid #d1d5db;padding:6px;vertical-align:top;">
          ${escapeHtml(lead.nextAction || '-')}<br/>
          Tanggal berikutnya: ${escapeHtml(lead.nextActionDate || '-')}
        </td>
        <td style="border:1px solid #d1d5db;padding:6px;vertical-align:top;">${followupHtml}</td>
      </tr>`;
    })
    .join('');
}

export function exportLeadFollowupExcel(params: LeadFollowupExportParams): void {
  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" /></head>
<body>
  <h2 style="font-family:Arial,sans-serif;margin-bottom:4px;">${params.teamScope ? 'LAPORAN FOLLOW-UP LEAD TIM SALES' : 'LAPORAN FOLLOW-UP LEAD SALES EXECUTIVE'}</h2>
  <p style="font-family:Arial,sans-serif;font-size:12px;margin:2px 0;"><strong>${params.teamScope ? 'Sales Manager' : 'Sales Executive'}:</strong> ${escapeHtml(params.seName)} (${escapeHtml(params.seEmail)})</p>
  <p style="font-family:Arial,sans-serif;font-size:12px;margin:2px 0;"><strong>Periode:</strong> ${escapeHtml(periodLabel(params.period))} · ${escapeHtml(params.dateLabel)}</p>
  ${params.seScopeLabel ? `<p style="font-family:Arial,sans-serif;font-size:12px;margin:2px 0 12px;"><strong>Cakupan SE:</strong> ${escapeHtml(params.seScopeLabel)}</p>` : '<p style="margin:0 0 12px;"></p>'}
  <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;width:100%;">
    <thead>
      <tr style="background:#2C1E16;color:#FFFFFF;">
        <th style="border:1px solid #2C1E16;padding:8px;">No</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Lead</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Status</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Rencana Berikutnya</th>
        <th style="border:1px solid #2C1E16;padding:8px;">Hasil Follow-up Periode</th>
      </tr>
    </thead>
    <tbody>${leadRowsHtml(params)}</tbody>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan-followup-lead-${params.period}-${params.dateLabel.replace(/\s+/g, '-')}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLeadFollowupPdf(params: LeadFollowupExportParams): void {
  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Follow-up Lead - ${escapeHtml(params.seName)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1E293B; font-size: 10pt; }
    h1 { font-size: 16pt; margin: 0 0 6px; }
    p { margin: 2px 0 8px; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; text-align: left; }
    th { background: #112236; color: #fff; }
  </style>
</head>
<body>
  <h1>${params.teamScope ? 'Laporan Follow-up Lead Tim Sales' : 'Laporan Follow-up Lead Sales Executive'}</h1>
  <p><strong>${params.teamScope ? 'Sales Manager' : 'Sales Executive'}:</strong> ${escapeHtml(params.seName)} (${escapeHtml(params.seEmail)})</p>
  <p><strong>Periode:</strong> ${escapeHtml(periodLabel(params.period))} · ${escapeHtml(params.dateLabel)}</p>
  ${params.seScopeLabel ? `<p><strong>Cakupan SE:</strong> ${escapeHtml(params.seScopeLabel)}</p>` : ''}
  <table>
    <thead>
      <tr>
        <th>No</th>
        <th>Lead</th>
        <th>Status</th>
        <th>Rencana Berikutnya</th>
        <th>Hasil Follow-up Periode</th>
      </tr>
    </thead>
    <tbody>${leadRowsHtml(params)}</tbody>
  </table>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1100,height=760');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(html);
  win.document.close();
}
