/**
 * Format seragam nama lead pada Pipeline dan seluruh layar Tampilan Sederhana.
 * Standar Brief: "nama lead (SE 001 Nefa - TL 001 Nefa)"
 */

export interface LeadLabelInput {
  full_name?: string | null;
  owner_se_name?: string | null;
  owner_se_code?: string | null;
  owner_tl_name?: string | null;
  owner_tl_code?: string | null;
}

function firstName(full?: string | null): string {
  const clean = String(full || '').trim();
  if (!clean) return '';
  return clean.split(/\s+/)[0] || clean;
}

function formatStaffTag(prefix: 'SE' | 'TL', code?: string | null, name?: string | null): string {
  const cleanCode = String(code || '').trim();
  const shortName = firstName(name);
  if (cleanCode && shortName) {
    const normalizedCode = cleanCode.toUpperCase().startsWith(prefix)
      ? cleanCode
      : `${prefix} ${cleanCode}`;
    if (normalizedCode.toLowerCase().includes(shortName.toLowerCase())) {
      return normalizedCode;
    }
    return `${normalizedCode} ${shortName}`;
  }
  if (cleanCode) return cleanCode;
  if (shortName) return `${prefix} ${shortName}`;
  return `${prefix} -`;
}

export function formatLeadDisplayLabel(lead: LeadLabelInput): string {
  const leadName = String(lead.full_name || '').trim() || 'Prospek Tanpa Nama';
  const seTag = formatStaffTag('SE', lead.owner_se_code, lead.owner_se_name);
  const tlTag = formatStaffTag('TL', lead.owner_tl_code, lead.owner_tl_name);
  return `${leadName} (${seTag} - ${tlTag})`;
}
