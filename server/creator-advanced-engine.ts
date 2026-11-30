import crypto from 'node:crypto';
import { sql } from './db';

/**
 * F107: Live Co-pilot waktu-nyata untuk Host Live & SE (berbasis data unit & harga proyek).
 */
export async function generateLiveCopilotCue(params: {
  tenantId: string;
  projectId: string;
  viewerQuestion: string;
  unitCode?: string;
}): Promise<{
  cueTitle: string;
  spokenScript: string;
  ctaShortlinkHint: string;
  groundedUnitsCount: number;
}> {
  const units = await sql`
    SELECT unit_code, cluster, unit_type, lt_sqm, lb_sqm, price_cash, price_kpr, status
    FROM sales_os.project_units
    WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId} AND status <> 'sold'
    ORDER BY price_cash ASC
    LIMIT 10
  `;
  const q = params.viewerQuestion.trim();
  const qLower = q.toLowerCase();
  const targetUnit =
    (params.unitCode
      ? units.find((u: any) => String(u.unit_code).toLowerCase() === params.unitCode!.toLowerCase())
      : units.find((u: any) => qLower.includes(String(u.unit_code).toLowerCase()) || qLower.includes(String(u.cluster).toLowerCase()))) ||
    units[0];

  if (!targetUnit) {
    return {
      cueTitle: 'Respon Umum Live Host (F107)',
      spokenScript:
        'Terima kasih pertanyaannya Kak! Untuk info unit tersedia, simulasi cicilan KPR terbaru, dan jadwal survei lokasi, langsung klik link di keranjang / bio kami ya.',
      ctaShortlinkHint: '/c/<kode-host>',
      groundedUnitsCount: 0,
    };
  }

  const priceCash = Number(targetUnit.price_cash || 0).toLocaleString('id-ID');
  const priceKpr = Number(targetUnit.price_kpr || 0).toLocaleString('id-ID');
  const isPriceOrKpr = /harga|cicil|dp|kpr|cash|berapa|angsuran/.test(qLower);

  const spokenScript = isPriceOrKpr
    ? `Kak, untuk unit ${targetUnit.unit_code} (Cluster ${targetUnit.cluster}, LT ${targetUnit.lt_sqm}m² / LB ${targetUnit.lb_sqm}m²) harga cash mulai Rp ${priceCash} dan KPR mulai Rp ${priceKpr}. Booking fee Rp 5 juta langsung mengunci unit lewat rekening resmi PT.`
    : `Untuk pertanyaan "${q.slice(0, 80)}", unit ${targetUnit.unit_code} di Cluster ${targetUnit.cluster} statusnya saat ini ${String(targetUnit.status).toUpperCase()} dengan luas tanah ${targetUnit.lt_sqm}m² dan bangunan ${targetUnit.lb_sqm}m². Klik link bio untuk jadwalkan survei hari ini ya Kak!`;

  return {
    cueTitle: `Cue Live · ${targetUnit.unit_code} (${targetUnit.cluster})`,
    spokenScript,
    ctaShortlinkHint: `/site/${params.projectId}?k=HOST`,
    groundedUnitsCount: units.length,
  };
}

/**
 * F118: Originality & Similarity Guard untuk pengajuan karya kreator (anti duplikat/re-upload).
 */
export async function checkCreatorOriginality(params: {
  tenantId: string;
  projectId: string;
  contentUrl: string;
  captionOrTitle?: string;
}): Promise<{
  isOriginal: boolean;
  similarityScore: number;
  duplicateOf?: string;
  reason: string;
}> {
  const normalizedUrl = params.contentUrl.trim().replace(/\/+$/, '').split('?')[0].toLowerCase();
  const existing = await sql`
    SELECT content_code, creator_code, content_url
    FROM sales_os.creator_content_metrics
    WHERE tenant_id = ${params.tenantId} AND project_id = ${params.projectId}
    ORDER BY created_at DESC
    LIMIT 200
  `;

  for (const row of existing) {
    const existingNorm = String(row.content_url || '').trim().replace(/\/+$/, '').split('?')[0].toLowerCase();
    if (existingNorm && existingNorm === normalizedUrl) {
      return {
        isOriginal: false,
        similarityScore: 100,
        duplicateOf: String(row.content_code),
        reason: `URL karya identik sudah pernah diajukan oleh ${row.creator_code} (${row.content_code}).`,
      };
    }
  }

  const contentHash = crypto
    .createHash('sha256')
    .update(`${normalizedUrl}|${(params.captionOrTitle || '').trim().toLowerCase()}`)
    .digest('hex')
    .slice(0, 12);

  return {
    isOriginal: true,
    similarityScore: 0,
    reason: `Karya lolos Originality Guard (F118 · fingerprint ${contentHash}).`,
  };
}
