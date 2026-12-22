// ============================================================================
// PROJECT VISUAL KIT — Isolasi Aset Visual, Logo, Brand Kit, & DNA Arsitektur
// per project_id untuk Kalender Konten & Engine Poster.
// ============================================================================

import fs from 'node:fs/promises';
import path from 'node:path';
import { sql } from './db';
import {
  buildDynamicCampaignBundlesForProject,
  COHERENT_CAMPAIGN_BUNDLES,
  type CoherentCampaignBundle,
} from './verified-campaign-facts';
import type { LoveLetterPointRef } from './content-calendar-v2';

export const DEFAULT_PROJECT_ID = 'the-park-sukoharjo';

export type ProjectSceneZone =
  | 'FASAD_UTAMA'
  | 'JALAN_CLUSTER'
  | 'INTERIOR_LIVING'
  | 'INTERIOR_KITCHEN_BEDROOM'
  | 'TAMAN_COURTYARD'
  | 'GERBANG_FASILITAS';

export const ALL_PROJECT_SCENE_ZONES: ProjectSceneZone[] = [
  'FASAD_UTAMA',
  'JALAN_CLUSTER',
  'INTERIOR_LIVING',
  'INTERIOR_KITCHEN_BEDROOM',
  'TAMAN_COURTYARD',
  'GERBANG_FASILITAS',
];

export const PROJECT_SCENE_ZONE_LABELS: Record<ProjectSceneZone, string> = {
  FASAD_UTAMA: 'Fasad Utama (Wajib)',
  JALAN_CLUSTER: 'Jalan Cluster',
  INTERIOR_LIVING: 'Interior Ruang Tamu',
  INTERIOR_KITCHEN_BEDROOM: 'Interior Dapur / Kamar',
  TAMAN_COURTYARD: 'Taman / Courtyard',
  GERBANG_FASILITAS: 'Gerbang & Fasilitas',
};

export interface ProjectReferenceAsset {
  id: string;
  projectId: string;
  sceneZone: ProjectSceneZone;
  fileName: string;
  filePath: string;
  publicUrl: string;
  extractedVisualDna: string;
  orientation: 'portrait' | 'landscape';
}

export interface ProjectBrandKit {
  projectId: string;
  brandName: string;
  tagline: string;
  logoUrl: string;
  logoFilePath: string;
  primaryHex: string;
  accentHex: string;
  whatsappNumber: string;
  whatsappName: string;
  instagramHandle: string;
  galleryAddress: string;
  priceSegment: 'PREMIUM' | 'MENENGAH' | 'SUBSIDI';
}

export interface ProjectVisualContext {
  projectId: string;
  isDefaultThePark: boolean;
  brandKit: ProjectBrandKit;
  assetsByZone: Partial<Record<ProjectSceneZone, ProjectReferenceAsset[]>>;
  availableZones: ProjectSceneZone[];
  dynamicBundles: CoherentCampaignBundle[];
  loveLetterPoints: LoveLetterPointRef[];
}

export interface ProjectBrandKitInput {
  brandName?: string;
  tagline?: string;
  logoUrl?: string;
  logoFilePath?: string;
  primaryHex?: string;
  accentHex?: string;
  whatsappNumber?: string;
  whatsappName?: string;
  instagramHandle?: string;
  galleryAddress?: string;
  priceSegment?: 'PREMIUM' | 'MENENGAH' | 'SUBSIDI';
}

/** Normalisasi alias proyek lama ke project_id kanonik. */
export function normalizeProjectId(raw: unknown): string {
  const clean = String(raw ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!clean || clean === 'proj-the-park-01' || clean === 'the-park' || clean === 'thepark') {
    return DEFAULT_PROJECT_ID;
  }
  return clean.slice(0, 64);
}

export function isDefaultProjectId(raw: unknown): boolean {
  return normalizeProjectId(raw) === DEFAULT_PROJECT_ID;
}

export const DEFAULT_BRAND_KIT: ProjectBrandKit = {
  projectId: DEFAULT_PROJECT_ID,
  brandName: 'THE PARK TOWNHOUSE',
  tagline: 'Modern Living, Better Future.',
  logoUrl: '/brand/logo-the-park.png',
  logoFilePath: 'public/brand/logo-the-park.png',
  primaryHex: '#0B3B2E',
  accentHex: '#D4AF37',
  whatsappNumber: '0882-0073-92379',
  whatsappName: 'Mr. Andara',
  instagramHandle: '@theparktownhouse',
  galleryAddress: 'Jl. Veteran, Jetis, Sukoharjo — Simpang 4 Carikan',
  priceSegment: 'PREMIUM',
};

const BRAND_PUBLIC_ROOT = path.resolve(process.cwd(), 'public', 'brand');

/**
 * Path absolut file logo/aset proyek yang WAJIB berada di dalam `public/brand/`.
 * Menolak path absolut di luar direktori brand dan traversal `../` (SEC-001).
 */
export function resolveProjectFilePath(relOrAbsPath: string): string {
  const raw = String(relOrAbsPath || '').trim();
  if (!raw) return '';
  const resolved = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(process.cwd(), raw);
  const rootWithSep = BRAND_PUBLIC_ROOT.endsWith(path.sep) ? BRAND_PUBLIC_ROOT : BRAND_PUBLIC_ROOT + path.sep;
  if (resolved !== BRAND_PUBLIC_ROOT && !resolved.startsWith(rootWithSep)) {
    return '';
  }
  return resolved;
}

/** Verifikasi bahwa projectId dimiliki oleh tenantId pada projects_registry (SEC-005). */
export async function isProjectOwnedByTenant(tenantId: string, projectIdRaw: string): Promise<boolean> {
  const projectId = normalizeProjectId(projectIdRaw);
  const cleanTenant = String(tenantId || '').trim();
  if (!cleanTenant || !projectId) return false;
  if (projectId === DEFAULT_PROJECT_ID && cleanTenant === 'andara_rejo_makmur') return true;
  const rows = await sql`
    SELECT 1 FROM sales_os.projects_registry
    WHERE tenant_id = ${cleanTenant} AND project_id = ${projectId}
    LIMIT 1
  `;
  return rows.length > 0;
}

function fallbackBrandKitForProject(projectId: string, registryRow?: Record<string, any>): ProjectBrandKit {
  const rawName = String(registryRow?.project_name || '').trim();
  const brandName = rawName || projectId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    projectId,
    brandName,
    tagline: '',
    logoUrl: '',
    logoFilePath: '',
    primaryHex: '#0B3B2E',
    accentHex: '#D4AF37',
    whatsappNumber: '',
    whatsappName: '',
    instagramHandle: '',
    galleryAddress: String(registryRow?.location_label || '').trim(),
    priceSegment: 'PREMIUM',
  };
}

function rowToBrandKit(row: Record<string, any>): ProjectBrandKit {
  const segment = String(row.price_segment || 'PREMIUM').toUpperCase();
  return {
    projectId: String(row.project_id),
    brandName: String(row.brand_name || ''),
    tagline: String(row.tagline || ''),
    logoUrl: String(row.logo_url || ''),
    logoFilePath: String(row.logo_file_path || ''),
    primaryHex: String(row.primary_hex || '#0B3B2E'),
    accentHex: String(row.accent_hex || '#D4AF37'),
    whatsappNumber: String(row.whatsapp_number || ''),
    whatsappName: String(row.whatsapp_name || ''),
    instagramHandle: String(row.instagram_handle || ''),
    galleryAddress: String(row.gallery_address || ''),
    priceSegment: segment === 'MENENGAH' || segment === 'SUBSIDI' ? segment : 'PREMIUM',
  };
}

function rowToAsset(row: Record<string, any>): ProjectReferenceAsset {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    sceneZone: String(row.scene_zone) as ProjectSceneZone,
    fileName: String(row.file_name),
    filePath: String(row.file_path),
    publicUrl: String(row.public_url),
    extractedVisualDna: String(row.extracted_visual_dna || ''),
    orientation: String(row.orientation) === 'landscape' ? 'landscape' : 'portrait',
  };
}

export async function getProjectBrandKit(projectIdRaw: string): Promise<ProjectBrandKit> {
  const projectId = normalizeProjectId(projectIdRaw);
  try {
    const rows = await sql`
      SELECT * FROM sales_os.project_brand_kits
      WHERE project_id = ${projectId}
      LIMIT 1
    `;
    if (rows.length > 0) return rowToBrandKit(rows[0] as Record<string, any>);
  } catch {
    /* tabel mungkin belum termigrasi di lingkungan lama */
  }

  if (projectId === DEFAULT_PROJECT_ID) return { ...DEFAULT_BRAND_KIT };

  try {
    const reg = await sql`
      SELECT project_name, location_label
      FROM sales_os.projects_registry
      WHERE project_id = ${projectId}
      ORDER BY created_at ASC
      LIMIT 1
    `;
    return fallbackBrandKitForProject(projectId, reg[0] as Record<string, any> | undefined);
  } catch {
    return fallbackBrandKitForProject(projectId);
  }
}

function sanitizeHex(value: unknown, fallback: string): string {
  const clean = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

export async function upsertProjectBrandKit(
  projectIdRaw: string,
  input: ProjectBrandKitInput
): Promise<ProjectBrandKit> {
  const projectId = normalizeProjectId(projectIdRaw);
  const current = await getProjectBrandKit(projectId);
  const brandName = String(input.brandName ?? current.brandName ?? '').trim().slice(0, 120);
  const segmentRaw = String(input.priceSegment ?? current.priceSegment ?? 'PREMIUM').toUpperCase();
  const priceSegment = segmentRaw === 'MENENGAH' || segmentRaw === 'SUBSIDI' ? segmentRaw : 'PREMIUM';
  const saved = await sql`
    INSERT INTO sales_os.project_brand_kits (
      project_id, brand_name, tagline, logo_url, logo_file_path,
      primary_hex, accent_hex, whatsapp_number, whatsapp_name,
      instagram_handle, gallery_address, price_segment, updated_at
    ) VALUES (
      ${projectId},
      ${brandName || fallbackBrandKitForProject(projectId).brandName},
      ${String(input.tagline ?? current.tagline ?? '').trim().slice(0, 180)},
      ${String(input.logoUrl ?? current.logoUrl ?? '').trim().slice(0, 500)},
      ${String(input.logoFilePath ?? current.logoFilePath ?? '').trim().slice(0, 500)},
      ${sanitizeHex(input.primaryHex ?? current.primaryHex, '#0B3B2E')},
      ${sanitizeHex(input.accentHex ?? current.accentHex, '#D4AF37')},
      ${String(input.whatsappNumber ?? current.whatsappNumber ?? '').trim().slice(0, 40)},
      ${String(input.whatsappName ?? current.whatsappName ?? '').trim().slice(0, 80)},
      ${String(input.instagramHandle ?? current.instagramHandle ?? '').trim().slice(0, 80)},
      ${String(input.galleryAddress ?? current.galleryAddress ?? '').trim().slice(0, 240)},
      ${priceSegment},
      NOW()
    )
    ON CONFLICT (project_id) DO UPDATE SET
      brand_name = EXCLUDED.brand_name,
      tagline = EXCLUDED.tagline,
      logo_url = EXCLUDED.logo_url,
      logo_file_path = EXCLUDED.logo_file_path,
      primary_hex = EXCLUDED.primary_hex,
      accent_hex = EXCLUDED.accent_hex,
      whatsapp_number = EXCLUDED.whatsapp_number,
      whatsapp_name = EXCLUDED.whatsapp_name,
      instagram_handle = EXCLUDED.instagram_handle,
      gallery_address = EXCLUDED.gallery_address,
      price_segment = EXCLUDED.price_segment,
      updated_at = NOW()
    RETURNING *
  `;
  return rowToBrandKit(saved[0] as Record<string, any>);
}

export async function listProjectReferenceAssets(projectIdRaw: string): Promise<ProjectReferenceAsset[]> {
  const projectId = normalizeProjectId(projectIdRaw);
  try {
    const rows = await sql`
      SELECT * FROM sales_os.project_reference_assets
      WHERE project_id = ${projectId} AND is_active = TRUE
      ORDER BY created_at ASC
    `;
    return rows.map((r) => rowToAsset(r as Record<string, any>));
  } catch {
    return [];
  }
}

export async function addProjectReferenceAsset(input: {
  projectId: string;
  sceneZone: ProjectSceneZone;
  fileName: string;
  filePath: string;
  publicUrl: string;
  extractedVisualDna?: string;
  orientation?: 'portrait' | 'landscape';
}): Promise<ProjectReferenceAsset> {
  const projectId = normalizeProjectId(input.projectId);
  const saved = await sql`
    INSERT INTO sales_os.project_reference_assets (
      project_id, scene_zone, file_name, file_path, public_url,
      extracted_visual_dna, orientation, is_active, created_at
    ) VALUES (
      ${projectId},
      ${input.sceneZone},
      ${input.fileName},
      ${input.filePath},
      ${input.publicUrl},
      ${String(input.extractedVisualDna || '').slice(0, 4000)},
      ${input.orientation === 'landscape' ? 'landscape' : 'portrait'},
      TRUE,
      NOW()
    )
    RETURNING *
  `;
  return rowToAsset(saved[0] as Record<string, any>);
}

export async function updateProjectReferenceAssetDna(
  projectIdRaw: string,
  assetId: string,
  extractedVisualDna: string
): Promise<ProjectReferenceAsset | null> {
  const projectId = normalizeProjectId(projectIdRaw);
  const rows = await sql`
    UPDATE sales_os.project_reference_assets
    SET extracted_visual_dna = ${String(extractedVisualDna || '').slice(0, 4000)}
    WHERE project_id = ${projectId} AND id::text = ${String(assetId)}
    RETURNING *
  `;
  return rows[0] ? rowToAsset(rows[0] as Record<string, any>) : null;
}

export async function deleteProjectReferenceAsset(
  projectIdRaw: string,
  assetId: string
): Promise<{ filePath: string } | null> {
  const projectId = normalizeProjectId(projectIdRaw);
  const rows = await sql`
    DELETE FROM sales_os.project_reference_assets
    WHERE project_id = ${projectId} AND id::text = ${String(assetId)}
    RETURNING file_path
  `;
  if (!rows[0]) return null;
  return { filePath: String(rows[0].file_path || '') };
}

export async function getProjectReferenceAssetById(
  projectIdRaw: string,
  assetId: string
): Promise<ProjectReferenceAsset | null> {
  const projectId = normalizeProjectId(projectIdRaw);
  try {
    const rows = await sql`
      SELECT * FROM sales_os.project_reference_assets
      WHERE project_id = ${projectId} AND id::text = ${String(assetId)}
      LIMIT 1
    `;
    return rows[0] ? rowToAsset(rows[0] as Record<string, any>) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Auto-Vision DNA Extractor — dipanggil 1x saat upload (hemat token).
// ---------------------------------------------------------------------------

function extractJsonObject(text: string): Record<string, any> | null {
  const clean = String(text || '').trim();
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : clean;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, any>;
  } catch {
    return null;
  }
}

/**
 * Mengekstrak ciri arsitektur objektif dari foto referensi via Vision LLM (9router).
 * Gagal-aman: bila AI tidak tersedia / gagal, kembalikan string kosong agar upload tetap sukses.
 */
export async function extractVisualDnaFromImage(filePath: string): Promise<string> {
  try {
    const apiKey = String(process.env.AI_ROUTER_API_KEY || '').trim();
    if (!apiKey) return '';
    const apiUrl = String(process.env.AI_ROUTER_URL || 'https://9router.giivepro.com/v1')
      .replace(/\/+$/, '')
      .replace(/\/chat\/completions$/, '');
    const model = String(process.env.AI_ROUTER_MODEL || 'andararejomakmurjosjis').trim();
    const buffer = await fs.readFile(filePath);
    if (!buffer || buffer.length === 0) return '';
    const ext = path.extname(filePath).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const prompt =
      'Analisis foto referensi properti ini secara objektif untuk panduan render AI. ' +
      'Balas HANYA JSON valid tanpa markdown dengan kunci: ' +
      '{"floors":"jumlah lantai","roofForm":"bentuk atap","roofMaterialColor":"material & warna atap","wallColorMaterial":"warna & material dinding","accentMaterials":"material aksen","windowStyle":"gaya jendela","carport":"bentuk carport","landscape":"elemen lanskap/taman","signatureElements":"ciri khas arsitektur paling menonjol","cameraAngle":"sudut kamera","orientation":"portrait atau landscape"}. ' +
      'Gunakan bahasa Inggris singkat, faktual, tanpa menyebut nama proyek.';
    const res = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${buffer.toString('base64')}` } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) return '';
    const data = (await res.json()) as any;
    const raw = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!raw) return '';
    const parsed = extractJsonObject(raw);
    if (!parsed) return raw.slice(0, 1200);
    const compact: Record<string, string> = {};
    for (const key of [
      'floors',
      'roofForm',
      'roofMaterialColor',
      'wallColorMaterial',
      'accentMaterials',
      'windowStyle',
      'carport',
      'landscape',
      'signatureElements',
      'cameraAngle',
      'orientation',
    ]) {
      const val = String(parsed[key] ?? '').trim();
      if (val) compact[key] = val.slice(0, 180);
    }
    return Object.keys(compact).length > 0 ? JSON.stringify(compact) : '';
  } catch {
    return '';
  }
}

/** Ubah DNA (JSON terstruktur atau teks bebas) menjadi 1 kalimat panduan prompt. */
export function visualDnaToPromptFragment(dnaRaw: string): string {
  const dna = String(dnaRaw || '').trim();
  if (!dna) return '';
  const parsed = extractJsonObject(dna);
  if (parsed) {
    const order: Array<[string, string]> = [
      ['floors', 'floors'],
      ['roofForm', 'roof form'],
      ['roofMaterialColor', 'roof material/color'],
      ['wallColorMaterial', 'wall color/material'],
      ['accentMaterials', 'accent materials'],
      ['windowStyle', 'window style'],
      ['carport', 'carport'],
      ['landscape', 'landscaping'],
      ['signatureElements', 'signature elements'],
      ['cameraAngle', 'camera angle'],
    ];
    const parts: string[] = [];
    for (const [key, label] of order) {
      const val = String(parsed[key] ?? '').trim();
      if (val) parts.push(`${label}: ${val}`);
    }
    return parts.join('; ');
  }
  return dna.replace(/\s+/g, ' ').slice(0, 600);
}

// ---------------------------------------------------------------------------
// Resolve konteks lengkap proyek (Brand Kit + Aset + Dynamic Fact Bank).
// ---------------------------------------------------------------------------

function parseLoveLetterPoints(raw: unknown): LoveLetterPointRef[] {
  let arr: unknown = raw;
  if (typeof raw === 'string') {
    try {
      arr = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (arr && !Array.isArray(arr) && typeof arr === 'object') {
    const obj = arr as Record<string, unknown>;
    arr = obj.points || obj.loveLetterPoints || obj.items || [];
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const title = String(o.title || o.name || o.point || '').trim();
      const copy = String(o.copy || o.description || o.detail || '').trim();
      if (!title && !copy) return null;
      return {
        id: Number(o.id || idx + 1) || idx + 1,
        category: String(o.category || o.pillar || 'Keunggulan').trim(),
        title: title || copy.slice(0, 80),
        copy: copy || title,
      } as LoveLetterPointRef;
    })
    .filter(Boolean) as LoveLetterPointRef[];
}

export async function resolveProjectVisualContext(
  projectIdRaw: string,
  tenantIdRaw?: string | null
): Promise<ProjectVisualContext> {
  const projectId = normalizeProjectId(projectIdRaw);
  const tenantId = String(tenantIdRaw || '').trim();
  const isDefaultThePark =
    projectId === DEFAULT_PROJECT_ID && (!tenantId || tenantId === 'andara_rejo_makmur');
  const brandKit = await getProjectBrandKit(projectId);
  const assets = await listProjectReferenceAssets(projectId);

  const assetsByZone: Partial<Record<ProjectSceneZone, ProjectReferenceAsset[]>> = {};
  for (const asset of assets) {
    if (!ALL_PROJECT_SCENE_ZONES.includes(asset.sceneZone)) continue;
    if (!assetsByZone[asset.sceneZone]) assetsByZone[asset.sceneZone] = [];
    assetsByZone[asset.sceneZone]!.push(asset);
  }
  const availableZones = ALL_PROJECT_SCENE_ZONES.filter(
    (z) => (assetsByZone[z]?.length || 0) > 0
  );

  const parkPoints: LoveLetterPointRef[] = THE_PARK_99_POINTS.map((p) => ({
    id: p.id,
    category: p.category,
    title: p.title,
    copy: p.narrative,
  }));

  if (isDefaultThePark) {
    return {
      projectId,
      isDefaultThePark: true,
      brandKit,
      assetsByZone,
      availableZones,
      dynamicBundles: COHERENT_CAMPAIGN_BUNDLES,
      loveLetterPoints: parkPoints,
    };
  }

  let loveLetterPoints: LoveLetterPointRef[] = [];
  let minPriceIdr: number | null = null;
  let availableUnits: number | null = null;
  let unitTypeSummary = '';

  try {
    const regRows = tenantId
      ? await sql`
          SELECT love_letter_points
          FROM sales_os.projects_registry
          WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
          ORDER BY created_at ASC
          LIMIT 1
        `
      : await sql`
          SELECT love_letter_points
          FROM sales_os.projects_registry
          WHERE project_id = ${projectId}
          ORDER BY created_at ASC
          LIMIT 1
        `;
    loveLetterPoints = parseLoveLetterPoints(regRows[0]?.love_letter_points);
  } catch {
    /* ignore */
  }

  if (loveLetterPoints.length === 0) {
    try {
      const stageRows = tenantId
        ? await sql`
            SELECT payload
            FROM sales_os.project_stage_outputs
            WHERE tenant_id = ${tenantId} AND project_id = ${projectId} AND stage_key = 'surat_cinta_99'
            ORDER BY updated_at DESC
            LIMIT 1
          `
        : await sql`
            SELECT payload
            FROM sales_os.project_stage_outputs
            WHERE project_id = ${projectId} AND stage_key = 'surat_cinta_99'
            ORDER BY updated_at DESC
            LIMIT 1
          `;
      const payload = stageRows[0]?.payload as Record<string, unknown> | undefined;
      loveLetterPoints = parseLoveLetterPoints(
        payload?.points || payload?.loveLetterPoints || payload?.items || payload
      );
    } catch {
      /* ignore */
    }
  }

  try {
    const unitRows = tenantId
      ? await sql`
          SELECT
            MIN(COALESCE(NULLIF(price_cash, 0), NULLIF(price_kpr, 0)))::bigint AS min_price,
            COUNT(*) FILTER (WHERE status = 'available')::int AS available_count,
            STRING_AGG(DISTINCT NULLIF(TRIM(unit_type), ''), ' / ') AS unit_types
          FROM sales_os.project_units
          WHERE tenant_id = ${tenantId} AND project_id = ${projectId}
        `
      : await sql`
          SELECT
            MIN(COALESCE(NULLIF(price_cash, 0), NULLIF(price_kpr, 0)))::bigint AS min_price,
            COUNT(*) FILTER (WHERE status = 'available')::int AS available_count,
            STRING_AGG(DISTINCT NULLIF(TRIM(unit_type), ''), ' / ') AS unit_types
          FROM sales_os.project_units
          WHERE project_id = ${projectId}
        `;
    const row = unitRows[0] as Record<string, any> | undefined;
    if (row?.min_price && Number(row.min_price) > 0) minPriceIdr = Number(row.min_price);
    if (row?.available_count !== undefined) availableUnits = Number(row.available_count || 0);
    unitTypeSummary = String(row?.unit_types || '').trim();
  } catch {
    /* ignore */
  }

  const dynamicBundles = buildDynamicCampaignBundlesForProject({
    projectId,
    brandName: brandKit.brandName,
    tagline: brandKit.tagline,
    priceSegment: brandKit.priceSegment,
    loveLetterPoints,
    minPriceIdr,
    unitTypeSummary,
    availableUnits,
  });

  return {
    projectId,
    isDefaultThePark: false,
    brandKit,
    assetsByZone,
    availableZones,
    dynamicBundles,
    loveLetterPoints,
  };
}
