// ============================================================================
// IMAGE PROVIDER ABSTRACTION — DEVELOPER SALES OS
// Default: Hermes / Google Flow VNC
// Optional: OpenRouter GPT Image Sunburst (openai/gpt-image-2.6-sunburst) via IMAGE_GENERATION_PROVIDER=openrouter
// Fallback OpenRouter: openai/gpt-image-2.5-sunburst
// ============================================================================

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  DEFAULT_PROJECT_ID,
  normalizeProjectId,
  resolveProjectFilePath,
} from './project-visual-kit';

const execFileAsync = promisify(execFile);

export type ImageProviderMode = 'openrouter' | 'hermes';
export type VideoProviderMode = 'hermes' | 'disabled';
export type SunburstQualityTier = 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'auto';

export interface ImageGenerateRequest {
  prompt: string;
  aspectRatio?: string;
  quality?: SunburstQualityTier;
  reference?: string;
  projectId?: string;
  /** Tambahan referensi opsional (mis. gambar slide 1 untuk konsistensi karakter). */
  extraReferencePaths?: string[];
  modelOverride?: string;
}

export interface ImageUsageMetrics {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
}

export interface ImageGenerateResult {
  ok: boolean;
  buffer?: Buffer;
  provider: 'openrouter' | '9router';
  model: string;
  quality: SunburstQualityTier;
  aspectRatio: string;
  usedReference?: string;
  referenceBytes?: number;
  latencyMs: number;
  usage?: ImageUsageMetrics;
  rateLimited?: boolean;
  error?: string;
}

export interface ImageProviderHealth {
  ok: boolean;
  provider: ImageProviderMode;
  transport: 'openrouter-direct' | '9router-proxy' | 'hermes-vnc';
  model: string;
  fallbackModel?: string;
  hasKey: boolean;
  concurrency: number;
  dailyCapGlobal: number;
}

const VALID_ASPECT_RATIOS = new Set([
  '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9',
  'auto', '4:5', '5:4', '2:1', '1:2', '3:1', '1:3',
]);

const VALID_QUALITIES = new Set<SunburstQualityTier>([
  'auto', 'low', 'medium', 'high', 'xhigh', 'max',
]);

export function getImageProviderConfig() {
  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const routerKey = (process.env.AI_ROUTER_API_KEY || process.env.OPENAI_API_KEY || '').trim();
  const routerRoot = (process.env.AI_ROUTER_URL || process.env.OPENAI_BASE_URL || 'https://9router.giivepro.com/v1')
    .replace(/\/+$/, '')
    .replace(/\/v1$/, '');
  const rawMode = String(process.env.IMAGE_GENERATION_PROVIDER || '').trim().toLowerCase();
  // Default Flow/Hermes. OpenRouter hanya aktif jika IMAGE_GENERATION_PROVIDER=openrouter.
  const provider: ImageProviderMode = rawMode === 'openrouter' ? 'openrouter' : 'hermes';
  const rawVideoMode = String(process.env.VIDEO_GENERATION_PROVIDER || 'hermes').trim().toLowerCase();
  const videoProvider: VideoProviderMode = rawVideoMode === 'disabled' ? 'disabled' : 'hermes';
  const primaryModel = (process.env.OPENROUTER_IMAGE_MODEL || 'openai/gpt-image-2.6-sunburst').trim();
  const fallbackModel = (process.env.OPENROUTER_IMAGE_FALLBACK_MODEL || 'openai/gpt-image-2.5-sunburst').trim();
  const viaRouter =
    ['1', 'true', 'yes'].includes(String(process.env.OPENROUTER_IMAGE_VIA_ROUTER || '').trim().toLowerCase()) ||
    (!openrouterKey && Boolean(routerKey));
  const concurrency = Math.max(1, Math.min(6, Number(process.env.IMAGE_WORKER_CONCURRENCY || 2) || 2));
  const dailyCapGlobal = Math.max(0, Number(process.env.IMAGE_DAILY_CAP_GLOBAL ?? 120) || 0);
  const dailyCapPerTenant = Math.max(0, Number(process.env.IMAGE_DAILY_CAP_PER_TENANT ?? 60) || 0);
  const qcMaxRetries = Math.max(0, Math.min(2, Number(process.env.IMAGE_QC_MAX_RETRIES ?? 1)));
  const rawOverrideQ = String(process.env.OPENROUTER_IMAGE_QUALITY_OVERRIDE || '').trim().toLowerCase() as SunburstQualityTier;
  const qualityOverride = VALID_QUALITIES.has(rawOverrideQ) ? rawOverrideQ : undefined;
  const refPackDir = path.resolve(
    process.cwd(),
    (process.env.PROJECT_REF_PACK_DIR || path.join('public', 'brand', 'ref-pack-v2', 'rv2')).trim()
  );
  const pythonBin = (process.env.POSTER_PYTHON || process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3')).trim();

  return {
    provider,
    videoProvider,
    openrouterKey,
    routerKey,
    routerRoot,
    viaRouter,
    primaryModel,
    fallbackModel,
    concurrency,
    dailyCapGlobal,
    dailyCapPerTenant,
    qcMaxRetries,
    qualityOverride,
    refPackDir,
    pythonBin,
  };
}

export function getOpenRouterImageHealth(): ImageProviderHealth {
  const cfg = getImageProviderConfig();
  const hasDirect = Boolean(cfg.openrouterKey);
  const hasKey = hasDirect || (cfg.viaRouter && Boolean(cfg.routerKey));
  return {
    ok: cfg.provider === 'openrouter' && hasKey,
    provider: cfg.provider,
    transport: cfg.provider === 'hermes' ? 'hermes-vnc' : hasDirect ? 'openrouter-direct' : '9router-proxy',
    model: cfg.primaryModel,
    fallbackModel: cfg.fallbackModel || undefined,
    hasKey,
    concurrency: cfg.concurrency,
    dailyCapGlobal: cfg.dailyCapGlobal,
  };
}

/**
 * Tier kualitas profesional:
 * - Poster utama / Special Campaign / BOFU / Cover / Closing CTA -> "high" (ketajaman teks 3D & wajah maksimal)
 * - Slide edukasi isi -> "medium" (hemat biaya output token dengan keterbacaan tetap tajam di 1080x1350)
 */
export function selectQualityTier(meta?: Record<string, any> | null): SunburstQualityTier {
  const cfg = getImageProviderConfig();
  if (cfg.qualityOverride) return cfg.qualityOverride;
  if (!meta) return 'high';
  const layout = String(meta.layout || '').toLowerCase();
  const isSpecial = Boolean(meta.specialStyle) || String(meta.engine || '').toUpperCase().includes('SPECIAL');
  if (
    isSpecial ||
    meta.isMandatoryClosingCta ||
    ['bofu_hero', 'closing_cta', 'cover_human', 'banner', 'cover', 'closing'].includes(layout)
  ) {
    return 'high';
  }
  return 'medium';
}

export function normalizeAspectRatio(raw?: string): string {
  const clean = String(raw || '4:5').trim();
  if (VALID_ASPECT_RATIOS.has(clean)) return clean;
  if (clean === 'portrait') return '4:5';
  if (clean === 'square') return '1:1';
  if (clean === 'landscape') return '16:9';
  return '4:5';
}

/**
 * Mengadaptasi prompt buatan sistem (special-poster-engine / poster-archetype-ai / poster-planner)
 * agar selaras 100% dengan OpenRouter GPT Image Sunburst tanpa mengubah logika bisnis atau copy.
 */
export function adaptPromptForSunburst(
  rawPrompt: string,
  opts: { hasReference: boolean; referenceCount?: number }
): string {
  let prompt = String(rawPrompt || '')
    .replace(/\bNano\s*Banana\s*(3|Pro|2)?\b/gi, 'high-precision editorial photography')
    .replace(/\bRecraft(\s*v[\d.]+)?\b/gi, 'photorealistic graphic design')
    .replace(/\s+/g, ' ')
    .trim();

  const prefixes: string[] = [];
  if (opts.hasReference) {
    const refLabel = (opts.referenceCount || 1) > 1 ? 'the attached input reference images' : 'input reference image 1';
    prefixes.push(
      `INPUT REFERENCE FIDELITY (MANDATORY): Use ${refLabel} strictly as the ground-truth architectural & visual reference. Preserve exact building geometry, roof slope/pitch, window layout, wall colors, materials, and environment without inventing generic structures. Blend editorial typography, graphic overlays, and foreground subjects seamlessly onto the scene.`
    );
  }
  if (!/top\s*1[4-8]%/i.test(prompt) && /reserved for the official logo|LOGO SAFE ZONE/i.test(prompt)) {
    prefixes.push(
      'TOP LOGO SAFE ZONE (MANDATORY): Keep the top 16% of the canvas height completely clean and empty (zero text, zero letters, zero faces) so the official brand logo composites cleanly above the headline without touching any letter.'
    );
  }
  if (!/exact Indonesian spelling|zero typos/i.test(prompt)) {
    prompt += ' Render every quoted Indonesian text string cleanly with crisp contrast and exact spelling, zero typos, zero watermarks.';
  }
  return prefixes.length > 0 ? `${prefixes.join(' ')} ${prompt}` : prompt;
}

async function fileExists(p: string): Promise<boolean> {
  if (!p) return false;
  try {
    const st = await fs.stat(p);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}

/**
 * ReferenceImageResolver: mencari file foto referensi lokal secara aman (anti path-traversal).
 * Prioritas:
 * 1) Path proyek eksplisit di dalam public/brand/ (dari ProjectVisualKit)
 * 2) Folder refs proyek multi-tenant: public/brand/projects/<projectId>/refs/<basename>
 * 3) Ref-pack default arsitektur: PROJECT_REF_PACK_DIR (public/brand/ref-pack-v2/rv2/<basename>)
 * 4) Folder public/brand/<basename>
 */
export async function resolveImageReferencePath(
  reference?: string,
  projectIdRaw: string = DEFAULT_PROJECT_ID
): Promise<string | null> {
  const ref = String(reference || '').trim();
  if (!ref) return null;

  const cfg = getImageProviderConfig();
  const projectId = normalizeProjectId(projectIdRaw);
  const baseName = path.basename(ref);
  if (!baseName || baseName === '.' || baseName === '..' || !/\.(jpe?g|png|webp)$/i.test(baseName)) {
    return null;
  }

  const candidates: string[] = [];

  // 1) Jika ref adalah relative/absolute path yang berada di dalam public/brand/
  if (ref.includes('/') || ref.includes('\\')) {
    const safeBrand = resolveProjectFilePath(ref);
    if (safeBrand) candidates.push(safeBrand);
  }

  // 2) Proyek multi-tenant (public/brand/projects/<projectId>/refs/<baseName>)
  if (projectId !== DEFAULT_PROJECT_ID) {
    const projRef = resolveProjectFilePath(path.join('public', 'brand', 'projects', projectId, 'refs', baseName));
    if (projRef) candidates.push(projRef);
    const projDirect = resolveProjectFilePath(path.join('public', 'brand', 'projects', projectId, baseName));
    if (projDirect) candidates.push(projDirect);
  }

  // 3) Pack rv2 utama (PROJECT_REF_PACK_DIR / public/brand/ref-pack-v2/rv2)
  candidates.push(path.join(cfg.refPackDir, baseName));

  // 4) Root public/brand/
  const brandDirect = resolveProjectFilePath(path.join('public', 'brand', baseName));
  if (brandDirect) candidates.push(brandDirect);

  for (const candidate of candidates) {
    if (await fileExists(candidate)) return candidate;
  }
  return null;
}

/**
 * Resize gambar referensi (maks sisi 1024px, JPEG quality 85) untuk menghemat input token
 * OpenRouter Sunburst sekaligus menjaga detail fasad/atap tetap tajam.
 */
export async function prepareReferenceDataUrl(
  filePath: string,
  maxSide: number = 1024
): Promise<{ dataUrl: string; bytes: number }> {
  const cfg = getImageProviderConfig();
  const raw = await fs.readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const fallbackMime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  // Jika sudah kecil (<180KB) dan JPEG, kirim langsung tanpa spawn Python
  if (raw.length <= 180_000 && (ext === '.jpg' || ext === '.jpeg')) {
    return { dataUrl: `data:image/jpeg;base64,${raw.toString('base64')}`, bytes: raw.length };
  }

  try {
    const pyScript = [
      'import sys, io, base64',
      'from PIL import Image',
      'im = Image.open(sys.argv[1]).convert("RGB")',
      'm = int(sys.argv[2])',
      'if max(im.size) > m: im.thumbnail((m, m), Image.Resampling.LANCZOS)',
      'buf = io.BytesIO()',
      'im.save(buf, format="JPEG", quality=85, optimize=True)',
      'sys.stdout.write(base64.b64encode(buf.getvalue()).decode("ascii"))',
    ].join('\n');
    const { stdout } = await execFileAsync(cfg.pythonBin, ['-c', pyScript, filePath, String(maxSide)], {
      timeout: 15_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    const b64 = stdout.trim();
    if (b64.length > 100) {
      return {
        dataUrl: `data:image/jpeg;base64,${b64}`,
        bytes: Math.floor((b64.length * 3) / 4),
      };
    }
  } catch {
    // Fallback ke buffer asli bila Pillow tidak tersedia
  }

  return { dataUrl: `data:${fallbackMime};base64,${raw.toString('base64')}`, bytes: raw.length };
}

async function extractImageBuffer(json: any): Promise<Buffer | undefined> {
  // Format 1: OpenRouter / OpenAI Images API { data: [{ b64_json | url }] }
  const item = Array.isArray(json?.data) ? json.data[0] : undefined;
  if (item?.b64_json) {
    return Buffer.from(String(item.b64_json), 'base64');
  }
  const candidateUrl =
    typeof item?.url === 'string'
      ? item.url
      : typeof json?.choices?.[0]?.message?.images?.[0]?.image_url?.url === 'string'
      ? json.choices[0].message.images[0].image_url.url
      : undefined;

  if (candidateUrl) {
    const dataUriMatch = candidateUrl.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/);
    if (dataUriMatch) {
      return Buffer.from(dataUriMatch[1], 'base64');
    }
    const dl = await fetch(candidateUrl, { signal: AbortSignal.timeout(45_000) });
    if (dl.ok) return Buffer.from(await dl.arrayBuffer());
  }
  return undefined;
}

function extractUsageMetrics(json: any): ImageUsageMetrics | undefined {
  const u = json?.usage;
  if (!u || typeof u !== 'object') return undefined;
  const inputTokens = Number(u.input_tokens ?? u.prompt_tokens ?? 0) || undefined;
  const outputTokens = Number(u.output_tokens ?? u.completion_tokens ?? 0) || undefined;
  const totalTokens = Number(u.total_tokens ?? ((inputTokens || 0) + (outputTokens || 0))) || undefined;
  // Estimasi tarif Sunburst: ~$8/1M input tokens + ~$30/1M output tokens (fallback bila server tidak kirim cost)
  const reportedCost = Number(u.cost ?? u.total_cost ?? 0);
  const estimatedCostUsd =
    reportedCost > 0
      ? Number(reportedCost.toFixed(5))
      : inputTokens || outputTokens
      ? Number((((inputTokens || 0) * 8 + (outputTokens || 0) * 30) / 1_000_000).toFixed(5))
      : undefined;
  return { inputTokens, outputTokens, totalTokens, estimatedCostUsd };
}

async function callSingleImageEndpoint(params: {
  endpoint: string;
  apiKey: string;
  model: string;
  prompt: string;
  aspectRatio: string;
  quality: SunburstQualityTier;
  inputReferences: Array<{ type: 'image_url'; image_url: { url: string } }>;
  isDirectOpenRouter: boolean;
}): Promise<{
  ok: boolean;
  buffer?: Buffer;
  usage?: ImageUsageMetrics;
  status?: number;
  rateLimited?: boolean;
  error?: string;
}> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${params.apiKey}`,
    'Content-Type': 'application/json',
  };
  if (params.isDirectOpenRouter) {
    headers['HTTP-Referer'] = 'https://developerproperti.giivepro.com';
    headers['X-Title'] = 'Developer Sales OS';
  }

  const body: Record<string, unknown> = {
    model: params.model,
    prompt: params.prompt,
    aspect_ratio: params.aspectRatio,
    quality: params.quality,
    output_format: 'png',
    n: 1,
    response_format: 'b64_json',
  };
  if (params.inputReferences.length > 0) {
    body.input_references = params.inputReferences;
  }

  try {
    const res = await fetch(params.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(150_000),
    });
    if (!res.ok) {
      const errText = (await res.text().catch(() => '')).slice(0, 320);
      return {
        ok: false,
        status: res.status,
        rateLimited: res.status === 429,
        error: `${params.isDirectOpenRouter ? 'OpenRouter' : '9router'} (${res.status}) [${params.model}]: ${errText || res.statusText}`,
      };
    }
    const json = await res.json();
    const buffer = await extractImageBuffer(json);
    if (!buffer || buffer.length < 1000) {
      return {
        ok: false,
        status: res.status,
        error: `${params.isDirectOpenRouter ? 'OpenRouter' : '9router'} [${params.model}] tidak mengembalikan data gambar valid`,
      };
    }
    return {
      ok: true,
      buffer,
      usage: extractUsageMetrics(json),
      status: res.status,
    };
  } catch (err) {
    return {
      ok: false,
      error: `${params.isDirectOpenRouter ? 'OpenRouter' : '9router'} [${params.model}]: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

/**
 * Generate gambar utama menggunakan OpenRouter GPT Image Sunburst (dengan dukungan input_references
 * otomatis, resize hemat token, fallback 2.6-sunburst -> 2.5-sunburst, dan observability cost).
 */
export async function generateImageViaOpenRouterSunburst(
  req: ImageGenerateRequest
): Promise<ImageGenerateResult> {
  const startedAt = Date.now();
  const cfg = getImageProviderConfig();
  const aspectRatio = normalizeAspectRatio(req.aspectRatio);
  const quality = req.quality || cfg.qualityOverride || 'high';
  const primaryModel = (req.modelOverride || cfg.primaryModel).trim();
  const modelsToTry = Array.from(
    new Set([primaryModel, cfg.fallbackModel].filter(Boolean))
  );

  // 1) Resolve & siapkan input_references bila diminta
  const refPaths: string[] = [];
  let usedReference: string | undefined;
  if (req.reference) {
    const resolved = await resolveImageReferencePath(req.reference, req.projectId);
    if (resolved) {
      refPaths.push(resolved);
      usedReference = path.basename(resolved);
    } else {
      console.warn(`[image-provider] Referensi "${req.reference}" (project=${req.projectId || DEFAULT_PROJECT_ID}) tidak ditemukan di disk; lanjut tanpa gambar referensi.`);
    }
  }
  if (Array.isArray(req.extraReferencePaths)) {
    for (const p of req.extraReferencePaths) {
      if (p && (await fileExists(p)) && !refPaths.includes(p)) {
        refPaths.push(p);
      }
    }
  }

  const inputReferences: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
  let referenceBytes = 0;
  for (const p of refPaths.slice(0, 4)) {
    const prepared = await prepareReferenceDataUrl(p, 1024);
    inputReferences.push({ type: 'image_url', image_url: { url: prepared.dataUrl } });
    referenceBytes += prepared.bytes;
  }

  const adaptedPrompt = adaptPromptForSunburst(req.prompt, {
    hasReference: inputReferences.length > 0,
    referenceCount: inputReferences.length,
  });

  // 2) Tentukan transport: Direct OpenRouter (utama) vs 9router proxy (bila tidak ada OPENROUTER_API_KEY langsung)
  const useDirect = Boolean(cfg.openrouterKey) && !['1', 'true', 'yes'].includes(String(process.env.OPENROUTER_IMAGE_VIA_ROUTER || '').trim().toLowerCase());
  const endpoint = useDirect
    ? 'https://openrouter.ai/api/v1/images'
    : `${cfg.routerRoot}/v1/images/generations`;
  const apiKey = useDirect ? cfg.openrouterKey : cfg.routerKey;
  const providerLabel: 'openrouter' | '9router' = useDirect ? 'openrouter' : '9router';

  if (!apiKey) {
    return {
      ok: false,
      provider: providerLabel,
      model: primaryModel,
      quality,
      aspectRatio,
      usedReference,
      referenceBytes: referenceBytes || undefined,
      latencyMs: Date.now() - startedAt,
      error: 'OPENROUTER_API_KEY belum dikonfigurasi di .env',
    };
  }

  const errors: string[] = [];
  let rateLimited = false;

  for (const slug of modelsToTry) {
    const effectiveModel = useDirect
      ? slug.replace(/^openrouter\//i, '')
      : slug.startsWith('openrouter/')
      ? slug
      : `openrouter/${slug}`;

    const attempt = await callSingleImageEndpoint({
      endpoint,
      apiKey,
      model: effectiveModel,
      prompt: adaptedPrompt,
      aspectRatio,
      quality,
      inputReferences,
      isDirectOpenRouter: useDirect,
    });

    if (attempt.ok && attempt.buffer) {
      return {
        ok: true,
        buffer: attempt.buffer,
        provider: providerLabel,
        model: effectiveModel,
        quality,
        aspectRatio,
        usedReference,
        referenceBytes: referenceBytes || undefined,
        latencyMs: Date.now() - startedAt,
        usage: attempt.usage,
      };
    }

    if (attempt.rateLimited) rateLimited = true;
    errors.push(attempt.error || 'Unknown error');
    console.warn(`[image-provider] Percobaan ${effectiveModel} gagal: ${attempt.error}`);
  }

  return {
    ok: false,
    provider: providerLabel,
    model: primaryModel,
    quality,
    aspectRatio,
    usedReference,
    referenceBytes: referenceBytes || undefined,
    latencyMs: Date.now() - startedAt,
    rateLimited,
    error: errors.join(' | '),
  };
}
