// ============================================================================
// PROJECT KNOWLEDGE RESOLVER — Isolasi Knowledge AI, Unit Catalog & Rekening per Proyek
// Menggantikan ketergantungan tunggal pada PLAYBOOK_AI_KNOWLEDGE_CONTEXT (The Park)
// sehingga setiap proyek dalam satu tenant maupun lintas tenant 100% terisolasi.
// ============================================================================
import { sql } from './db';
import { getCentralAiKnowledge } from './truth-engine';
import {
  PLAYBOOK_AI_KNOWLEDGE_CONTEXT,
  PLAYBOOK_UNIT_CATALOG,
} from '../src/lib/kb/playbook-v1-2-knowledge';

export interface ProjectUnitItem {
  code: string;
  label: string;
  cluster: string;
  unitType: string;
  lt: number;
  lb: number;
  priceCashIdr: number;
  priceCt12Idr: number;
  priceCt24Idr: number;
  priceKprIdr: number;
  status: string;
}

export interface VerifiedBankInfo {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface ProjectAiContext {
  tenantId: string;
  tenantName: string;
  projectId: string;
  projectName: string;
  projectLocation: string;
  city: string;
  province: string;
  segment: string;
  facilities: string;
  isDefaultThePark: boolean;
  units: ProjectUnitItem[];
  allUnitsCount: number;
  availableUnitsCount: number;
  knowledgeMarkdown: string;
  pricelistText: string;
  pricelistFilePath: string | null;
  pricelistFileName: string | null;
  officialMoneyMillions: Set<number>;
  verifiedBanks: VerifiedBankInfo[];
  sourceSummary: string[];
}

export interface ProjectDetectionResult {
  projectId: string;
  projectName: string;
  ambiguous: boolean;
  candidateProjects: Array<{ projectId: string; projectName: string; location: string }>;
}

const CACHE_TTL_MS = 60_000;
const contextCache = new Map<string, { expiresAt: number; value: ProjectAiContext }>();

export function invalidateProjectAiContextCache(tenantId?: string, projectId?: string) {
  if (!tenantId) {
    contextCache.clear();
    return;
  }
  const prefix = projectId ? `${tenantId}::${projectId}` : `${tenantId}::`;
  for (const key of contextCache.keys()) {
    if (key === prefix || key.startsWith(prefix)) contextCache.delete(key);
  }
}

export function isTheParkProject(tenantId: string, projectId: string): boolean {
  return (
    tenantId === 'andara_rejo_makmur' &&
    (projectId === 'the-park-sukoharjo' || projectId === 'proj-the-park-01')
  );
}

function rupiahShort(idr: number): string {
  if (!Number.isFinite(idr) || idr <= 0) return 'Hubungi SE';
  return idr >= 1e9
    ? `Rp${String(Math.round(idr / 1e6) / 1e3).replace('.', ',')} M`
    : `Rp${Math.round(idr / 1e6)} jt`;
}

function extractMoneyMillions(raw: string): number[] {
  const text = String(raw || '').replace(/(\d)\s*m(?:²|2\b)/gi, '$1 meter');
  const out: number[] = [];
  const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));
  const re = /(\d+(?:[.,]\d+)*)(?:\s*(?:-|–|sampai|s\.?d\.?|hingga)\s*(?:Rp\s*)?(\d+(?:[.,]\d+)*))?\s*(juta|jt|miliar|milyar|M)\b/gi;
  for (const m of text.matchAll(re)) {
    const mult = /^m/i.test(m[3]) ? 1000 : 1;
    for (const g of [m[1], m[2]]) {
      if (g) {
        const val = Math.round(num(g) * mult * 1000) / 1000;
        if (Number.isFinite(val) && val > 0) out.push(val);
      }
    }
  }
  for (const m of text.matchAll(/Rp\s?(\d{1,3}(?:\.\d{3}){2,})/g)) {
    const val = Number(m[1].replace(/\./g, '')) / 1_000_000;
    if (Number.isFinite(val) && val > 0) out.push(val);
  }
  return out;
}

function summarizeStagePayload(stageKey: string, payload: any): string {
  if (!payload || typeof payload !== 'object') return '';
  if (stageKey === 'surat_cinta_99') {
    const points: string[] = [];
    const list = Array.isArray(payload.points)
      ? payload.points
      : Array.isArray(payload.items)
      ? payload.items
      : Array.isArray(payload.categories)
      ? payload.categories.flatMap((c: any) => (Array.isArray(c.points) ? c.points : Array.isArray(c.items) ? c.items : []))
      : [];
    for (const item of list) {
      const text =
        typeof item === 'string'
          ? item
          : String(item?.claim || item?.text || item?.title || item?.point || item?.deskripsi || '').trim();
      if (text && text.length > 6) points.push(text.slice(0, 160));
      if (points.length >= 18) break;
    }
    if (points.length === 0) return '';
    return `POIN KEUNGGULAN RESMI (SURAT CINTA):\n${points.map((p) => `- ${p}`).join('\n')}`;
  }
  if (stageKey === 'riset_pasar') {
    const summary = String(
      payload.executiveSummary || payload.summary || payload.positioning || payload.targetMarket || ''
    ).trim();
    const usp = Array.isArray(payload.uniqueSellingPoints)
      ? payload.uniqueSellingPoints.slice(0, 6).map((x: any) => `- ${String(x)}`).join('\n')
      : '';
    const parts = [summary ? `Ringkasan Pasar: ${summary.slice(0, 500)}` : '', usp ? `USP Pasar:\n${usp}` : ''].filter(Boolean);
    return parts.length ? `RISET PASAR PROYEK:\n${parts.join('\n')}` : '';
  }
  if (stageKey === 'playbook') {
    const summary = String(payload.summary || payload.salesAngle || payload.valueProposition || '').trim();
    return summary ? `PLAYBOOK PROYEK:\n${summary.slice(0, 500)}` : '';
  }
  return '';
}

function mapDbUnitRow(r: any, projectName: string): ProjectUnitItem {
  const code = String(r.unit_code || r.code || 'UNIT').trim();
  const cluster = String(r.cluster || r.cluster_name || projectName || 'Utama').trim();
  const unitType = String(r.unit_type || '').trim();
  const lt = Math.max(0, Number(r.lt_sqm || r.lt || 0));
  const lb = Math.max(0, Number(r.lb_sqm || r.lb || 0));
  const priceCash = Math.max(0, Number(r.price_cash || r.price_cash_keras || r.price_idr || 0));
  const priceKpr = Math.max(0, Number(r.price_kpr || 0)) || priceCash;
  const priceCt12 = Math.max(0, Number(r.price_ct12 || 0)) || (priceCash > 0 ? Math.round(priceCash * 1.04) : 0);
  const priceCt24 = Math.max(0, Number(r.price_ct24 || 0)) || (priceCash > 0 ? Math.round(priceCash * 1.08) : 0);
  const specLabel = unitType || (lb > 0 && lt > 0 ? `Tipe ${lb}/${lt}` : lb > 0 ? `Tipe ${lb}` : '');
  const label = `${cluster} ${code}${specLabel ? ` (${specLabel})` : ''}`.trim();
  return {
    code,
    label,
    cluster,
    unitType,
    lt,
    lb,
    priceCashIdr: priceCash,
    priceCt12Idr: priceCt12,
    priceCt24Idr: priceCt24,
    priceKprIdr: priceKpr,
    status: String(r.status || 'available').toLowerCase(),
  };
}

export function formatDynamicPricelist(units: ProjectUnitItem[], projectName: string): string {
  if (units.length === 0) {
    return `Belum ada daftar unit/harga tercatat di database untuk ${projectName}. Minta SE kirim pricelist resmi terbaru tanpa mengarang angka.`;
  }
  const byCluster = new Map<string, ProjectUnitItem[]>();
  for (const u of units) {
    const key = u.cluster || projectName;
    byCluster.set(key, [...(byCluster.get(key) || []), u]);
  }
  const sections: string[] = [];
  for (const [cluster, list] of byCluster.entries()) {
    const rows = list
      .slice(0, 18)
      .map((u) => {
        const spec = u.lt > 0 && u.lb > 0 ? ` (LT ${u.lt}/LB ${u.lb})` : u.unitType ? ` (${u.unitType})` : '';
        const cashStr = u.priceCashIdr > 0 ? `Cash ${rupiahShort(u.priceCashIdr)}` : '';
        const kprStr = u.priceKprIdr > 0 && u.priceKprIdr !== u.priceCashIdr ? `KPR ${rupiahShort(u.priceKprIdr)}` : '';
        const priceStr = [cashStr, kprStr].filter(Boolean).join(' · ') || 'Harga sesuai pricelist resmi';
        return `• ${u.code}${spec}: ${priceStr}`;
      })
      .join('\n');
    sections.push(`${cluster.toUpperCase()}:\n${rows}`);
  }
  return sections.join('\n\n');
}

export function buildOfficialMoneySet(units: ProjectUnitItem[], knowledgeText: string): Set<number> {
  const money = new Set<number>([5, ...extractMoneyMillions(knowledgeText)]);
  for (const u of units) {
    for (const p of [u.priceCashIdr, u.priceCt12Idr, u.priceCt24Idr, u.priceKprIdr]) {
      if (p <= 0) continue;
      money.add(Math.round((p / 1e6) * 1000) / 1000);
      for (const ratio of [0.1, 0.2, 0.3, 0.4, 0.6, 0.7]) {
        const part = p * ratio;
        money.add(Math.round((part / 1e6) * 100) / 100);
        if (part > 5e6) money.add(Math.round(((part - 5e6) / 1e6) * 100) / 100);
      }
    }
    if (u.priceCt12Idr > u.priceCashIdr && u.priceCashIdr > 0) {
      money.add(Math.round(((u.priceCt12Idr - u.priceCashIdr) / 1e6) * 100) / 100);
    }
    if (u.priceKprIdr > u.priceCashIdr && u.priceCashIdr > 0) {
      money.add(Math.round(((u.priceKprIdr - u.priceCashIdr) / 1e6) * 100) / 100);
    }
    if (u.priceCt12Idr > 0) money.add(Math.round(((u.priceCt12Idr * 0.6) / 12 / 1e6) * 100) / 100);
    if (u.priceCt24Idr > 0) money.add(Math.round(((u.priceCt24Idr * 0.6) / 24 / 1e6) * 100) / 100);
  }
  return money;
}

/**
 * Resolve knowledge lengkap & terisolasi untuk (tenantId, projectId).
 * Proyek non-The Park 100% steril dari katalog/narasi The Park Sukoharjo.
 */
export async function resolveProjectAiContext(
  tenantIdRaw: string,
  projectIdRaw?: string | null,
  opts?: {
    bypassCache?: boolean;
    fallbackProjectName?: string;
    fallbackProjectLocation?: string;
    fallbackTenantName?: string;
  }
): Promise<ProjectAiContext> {
  const rawTenantId = String(tenantIdRaw || '').trim();
  const rawProjectId = String(projectIdRaw || '').trim();

  // SEC-030: Jangan diam-diam default ke 'andara_rejo_makmur' bila tenantId kosong
  if (!rawTenantId) {
    const isolatedProjectId = rawProjectId || 'unknown';
    const isolatedProjectName = String(opts?.fallbackProjectName || '').trim() || isolatedProjectId;
    const isolatedLocation = String(opts?.fallbackProjectLocation || '').trim() || 'Lokasi proyek';
    const isolatedTenantName = String(opts?.fallbackTenantName || '').trim() || 'Developer Resmi';
    const knowledgeMarkdown = [
      `PROFIL PROYEK AKTIF (TERISOLASI — TENANT TIDAK TERDEFINISI):`,
      `- Nama Proyek: ${isolatedProjectName}`,
      `- Developer: ${isolatedTenantName}`,
      `- Lokasi: ${isolatedLocation}`,
    ].join('\n');
    return {
      tenantId: '',
      tenantName: isolatedTenantName,
      projectId: isolatedProjectId,
      projectName: isolatedProjectName,
      projectLocation: isolatedLocation,
      city: '',
      province: '',
      segment: '',
      facilities: '',
      isDefaultThePark: false,
      units: [],
      allUnitsCount: 0,
      availableUnitsCount: 0,
      knowledgeMarkdown,
      pricelistText: formatDynamicPricelist([], isolatedProjectName),
      pricelistFilePath: null,
      pricelistFileName: null,
      officialMoneyMillions: buildOfficialMoneySet([], knowledgeMarkdown),
      verifiedBanks: [],
      sourceSummary: [],
    };
  }

  const tenantId = rawTenantId;
  let projectId = rawProjectId;

  // Bila projectId kosong, cari proyek default milik tenant tersebut (bukan asal hardcode The Park untuk tenant lain!)
  if (!projectId) {
    const defaultProjRows = await sql`
      SELECT project_id
      FROM sales_os.projects_registry
      WHERE tenant_id = ${tenantId}
      ORDER BY
        CASE WHEN project_id = 'the-park-sukoharjo' THEN 0 ELSE 1 END,
        created_at ASC
      LIMIT 1
    `.catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat proyek default:', err instanceof Error ? err.message : String(err));
      return [];
    });
    projectId = defaultProjRows[0]?.project_id
      ? String(defaultProjRows[0].project_id)
      : tenantId === 'andara_rejo_makmur'
      ? 'the-park-sukoharjo'
      : 'default';
  }

  const cacheKey = `${tenantId}::${projectId}`;
  const cached = contextCache.get(cacheKey);
  if (!opts?.bypassCache && cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const [projRows, unitRows, stageRows, docRows, bankRows, centralKb] = await Promise.all([
    sql`
      SELECT p.project_id, p.project_name,
             COALESCE(NULLIF(p.location_label, ''), p.city, '') AS location_label,
             COALESCE(p.city, '') AS city,
             COALESCE(p.province, '') AS province,
             COALESCE(p.facilities, '') AS facilities,
             COALESCE(NULLIF(p.developer_name, ''), t.company_name, '') AS company_name
      FROM sales_os.projects_registry p
      LEFT JOIN sales_os.tenants t ON t.tenant_id = p.tenant_id
      WHERE p.tenant_id = ${tenantId} AND p.project_id = ${projectId}
      LIMIT 1
    `.catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat projects_registry:', err instanceof Error ? err.message : String(err));
      return [];
    }),
    sql`
      SELECT unit_code, unit_type, cluster, lt_sqm, lb_sqm, price_cash, price_kpr, status
      FROM sales_os.project_units
      WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
      ORDER BY price_cash ASC NULLS LAST, unit_code ASC
    `.catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat project_units:', err instanceof Error ? err.message : String(err));
      return [];
    }),
    sql`
      SELECT stage_key, payload
      FROM sales_os.project_stage_outputs
      WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
        AND stage_key IN ('surat_cinta_99', 'riset_pasar', 'playbook')
    `.catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat project_stage_outputs:', err instanceof Error ? err.message : String(err));
      return [];
    }),
    sql`
      SELECT doc_type, filename, storage_path
      FROM sales_os.project_documents
      WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
      ORDER BY created_at DESC
    `.catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat project_documents:', err instanceof Error ? err.message : String(err));
      return [];
    }),
    sql`
      SELECT bank_name, account_number, account_holder
      FROM sales_os.company_bank_accounts
      WHERE tenant_id = ${tenantId} AND is_active = true
      ORDER BY is_primary DESC, created_at ASC
    `.catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat company_bank_accounts:', err instanceof Error ? err.message : String(err));
      return [];
    }),
    getCentralAiKnowledge(tenantId, projectId).catch((err) => {
      console.warn('[project-knowledge-resolver] Gagal memuat ai_central_knowledge:', err instanceof Error ? err.message : String(err));
      return null;
    }),
  ]);

  const proj = projRows[0] || null;
  const isDefaultThePark = isTheParkProject(tenantId, projectId);
  const projectName =
    String(proj?.project_name || '').trim() ||
    String(opts?.fallbackProjectName || '').trim() ||
    (isDefaultThePark ? 'The Park Townhouse Sukoharjo' : projectId);
  const city = String(proj?.city || '').trim() || (isDefaultThePark ? 'Sukoharjo' : '');
  const province = String(proj?.province || '').trim() || (isDefaultThePark ? 'Jawa Tengah' : '');
  const projectLocation =
    String(proj?.location_label || '').trim() ||
    [city, province].filter(Boolean).join(', ') ||
    String(opts?.fallbackProjectLocation || '').trim() ||
    (isDefaultThePark ? 'Jombor, Bendosari, Sukoharjo' : 'Lokasi proyek');
  const tenantName =
    String(proj?.company_name || '').trim() ||
    String(opts?.fallbackTenantName || '').trim() ||
    (tenantId === 'andara_rejo_makmur' ? 'PT Andara Rejo Makmur' : 'Developer Resmi');
  const segment = '';
  const facilities = String(proj?.facilities || '').trim();

  const mappedDbUnits = (unitRows as any[]).map((r) => mapDbUnitRow(r, projectName));
  const availableDbUnits = mappedDbUnits.filter(
    (u) => !['sold', 'terjual', 'booked'].includes(u.status)
  );

  // Gunakan katalog statis Playbook v1.2 HANYA jika benar-benar The Park & tabel DB kosong
  let activeUnits: ProjectUnitItem[] = availableDbUnits.length > 0 ? availableDbUnits : mappedDbUnits;
  if (activeUnits.length === 0 && isDefaultThePark) {
    activeUnits = PLAYBOOK_UNIT_CATALOG.map((u) => ({
      code: u.label.split(' ')[1] || u.label,
      label: u.label,
      cluster: u.cluster,
      unitType: `Tipe ${u.lb}`,
      lt: u.lt,
      lb: u.lb,
      priceCashIdr: u.priceCashIdr,
      priceCt12Idr: u.priceCt12Idr,
      priceCt24Idr: u.priceCt24Idr,
      priceKprIdr: u.priceKprIdr,
      status: 'available',
    }));
  }

  const verifiedBanks: VerifiedBankInfo[] = (bankRows as any[]).map((b) => ({
    bankName: String(b.bank_name || ''),
    accountNumber: String(b.account_number || ''),
    accountHolder: String(b.account_holder || ''),
  }));

  const pricelistDoc = (docRows as any[]).find((d) =>
    /pricelist|harga|brosur/i.test(`${d.doc_type || ''} ${d.filename || ''}`)
  );

  const sourceSummary: string[] = [];
  const knowledgeSections: string[] = [];

  knowledgeSections.push(
    [
      `PROFIL PROYEK AKTIF (SUMBER TUNGGAL — DILARANG CAMPUR DENGAN PROYEK LAIN):`,
      `- Nama Proyek: ${projectName}`,
      `- Developer: ${tenantName}`,
      `- Lokasi: ${projectLocation}`,
      segment ? `- Segmen / Tipe: ${segment}` : '',
      facilities ? `- Fasilitas Resmi: ${facilities}` : '',
      `- Jumlah Unit Tercatat: ${mappedDbUnits.length || activeUnits.length} unit (${availableDbUnits.length || activeUnits.length} tersedia)`,
    ]
      .filter(Boolean)
      .join('\n')
  );
  if (proj) sourceSummary.push('projects_registry');

  const pricelistText = formatDynamicPricelist(activeUnits, projectName);
  if (activeUnits.length > 0) {
    knowledgeSections.push(`DAFTAR UNIT & HARGA RESMI ${projectName.toUpperCase()}:\n${pricelistText}`);
    sourceSummary.push(mappedDbUnits.length > 0 ? `project_units(${mappedDbUnits.length})` : 'playbook_catalog');
  }

  for (const row of stageRows as any[]) {
    const sec = summarizeStagePayload(String(row.stage_key || ''), row.payload);
    if (sec) {
      knowledgeSections.push(sec);
      sourceSummary.push(String(row.stage_key));
    }
  }

  if (centralKb?.masterMarkdown?.trim()) {
    knowledgeSections.push(
      `[MASTER KNOWLEDGE AI TERPUSAT - ${projectName} (v${centralKb.version})]:\n${centralKb.masterMarkdown.trim().slice(0, 5000)}`
    );
    sourceSummary.push(`ai_central_knowledge(v${centralKb.version})`);
  } else if (isDefaultThePark) {
    knowledgeSections.push(PLAYBOOK_AI_KNOWLEDGE_CONTEXT);
    sourceSummary.push('playbook_v1_2_default');
  }

  const knowledgeMarkdown = knowledgeSections.join('\n\n');
  const officialMoneyMillions = buildOfficialMoneySet(activeUnits, knowledgeMarkdown);

  const result: ProjectAiContext = {
    tenantId,
    tenantName,
    projectId,
    projectName,
    projectLocation,
    city,
    province,
    segment,
    facilities,
    isDefaultThePark,
    units: activeUnits,
    allUnitsCount: mappedDbUnits.length || activeUnits.length,
    availableUnitsCount: availableDbUnits.length || activeUnits.length,
    knowledgeMarkdown,
    pricelistText,
    pricelistFilePath: pricelistDoc?.storage_path ? String(pricelistDoc.storage_path) : null,
    pricelistFileName: pricelistDoc?.filename ? String(pricelistDoc.filename) : null,
    officialMoneyMillions,
    verifiedBanks,
    sourceSummary,
  };

  contextCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, value: result });
  return result;
}

/**
 * Deteksi proyek target untuk pesan WA masuk pada tenant yang memiliki multi-proyek.
 * Jika customer eksplisit menyebut nama proyek/lokasi/cluster, pakai proyek tersebut;
 * jika lead sudah terikat project_id, pertahankan; jika kontak baru & >1 proyek ambigu, tandai ambiguous=true.
 */
export async function detectProjectForInboundMessage(params: {
  tenantId: string;
  messageText: string;
  contentCode?: string | null;
  existingProjectId?: string | null;
}): Promise<ProjectDetectionResult> {
  const tenantId = String(params.tenantId || '').trim();
  if (!tenantId) {
    const fallbackId = String(params.existingProjectId || 'default').trim() || 'default';
    return {
      projectId: fallbackId,
      projectName: fallbackId,
      ambiguous: false,
      candidateProjects: [],
    };
  }
  const rows = await sql`
    SELECT project_id, project_name, COALESCE(NULLIF(location_label, ''), city, '') AS location
    FROM sales_os.projects_registry
    WHERE tenant_id = ${tenantId}
    ORDER BY
      CASE WHEN project_id = 'the-park-sukoharjo' THEN 0 ELSE 1 END,
      created_at ASC
  `.catch((err) => {
    console.warn('[project-knowledge-resolver] Gagal deteksi proyek inbound:', err instanceof Error ? err.message : String(err));
    return [];
  });

  const candidates = (rows as any[]).map((r) => ({
    projectId: String(r.project_id),
    projectName: String(r.project_name || r.project_id),
    location: String(r.location || ''),
  }));

  if (candidates.length === 0) {
    const fallbackId = tenantId === 'andara_rejo_makmur' ? 'the-park-sukoharjo' : 'default';
    return {
      projectId: String(params.existingProjectId || fallbackId),
      projectName: fallbackId === 'the-park-sukoharjo' ? 'The Park Townhouse Sukoharjo' : fallbackId,
      ambiguous: false,
      candidateProjects: [],
    };
  }

  if (candidates.length === 1) {
    return {
      projectId: candidates[0].projectId,
      projectName: candidates[0].projectName,
      ambiguous: false,
      candidateProjects: candidates,
    };
  }

  const haystack = `${params.messageText || ''} ${params.contentCode || ''}`.toLowerCase();
  const scored = candidates.map((c) => {
    let score = 0;
    const nameTokens = c.projectName
      .toLowerCase()
      .split(/[\s\-_/]+/)
      .filter((t) => t.length >= 4 && !['griya', 'andara', 'perumahan', 'residence', 'townhouse', 'cluster', 'proyek'].includes(t));
    if (haystack.includes(c.projectName.toLowerCase())) score += 10;
    if (haystack.includes(c.projectId.toLowerCase())) score += 8;
    for (const tok of nameTokens) {
      if (haystack.includes(tok)) score += 4;
    }
    const locTokens = c.location
      .toLowerCase()
      .split(/[\s,.\-_/]+/)
      .filter((t) => t.length >= 4 && !['jawa', 'tengah', 'kabupaten', 'kota', 'kecamatan'].includes(t));
    for (const tok of locTokens) {
      if (haystack.includes(tok)) score += 2;
    }
    // Cluster khusus The Park
    if (c.projectId === 'the-park-sukoharjo' && /\b(nagoya|osaka|tokyo|the park|duabelasan|jombor|bendosari)\b/i.test(haystack)) {
      score += 6;
    }
    return { ...c, score };
  });

  scored.sort((a, b) => b.score - a.score);
  if (scored[0].score > 0 && scored[0].score > (scored[1]?.score || 0)) {
    return {
      projectId: scored[0].projectId,
      projectName: scored[0].projectName,
      ambiguous: false,
      candidateProjects: candidates,
    };
  }

  if (params.existingProjectId) {
    const existing = candidates.find((c) => c.projectId === params.existingProjectId);
    if (existing) {
      return {
        projectId: existing.projectId,
        projectName: existing.projectName,
        ambiguous: false,
        candidateProjects: candidates,
      };
    }
  }

  return {
    projectId: candidates[0].projectId,
    projectName: candidates[0].projectName,
    ambiguous: true,
    candidateProjects: candidates,
  };
}
