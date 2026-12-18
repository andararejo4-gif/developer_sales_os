// Pemilih 66 render arsitektur asli The Park (rv2-*.jpg) untuk iklan video.
// Katalog dibaca dari modul director yang sudah ada; modul ini tidak mengubah
// jalur kalender konten maupun Flow lama. Pemilihan ketat: hanya referensi yang
// isi gambarnya benar-benar mendukung jenis shot dan cahaya yang diminta.
import type { Cluster, HouseType } from './video-director/bible';
import type { FrameId, LightId } from './video-director/cinematography';
import { ARCHITECT_REF_CATALOG, type ArchitectRef } from './video-director/ref-catalog';
import { adRefMeta, type AdRefScale } from './ad-ref-metadata';

export const AD_SHOT_TYPES = [
  'STREET_ROW',
  'FACADE_HERO',
  'GARAGE_ENTRY',
  'GATE',
  'AERIAL',
  'INTERIOR_LIVING',
  'INTERIOR_BEDROOM',
  'INTERIOR_KITCHEN',
  'DETAIL',
  'TERRACE',
  'CLUBHOUSE',
] as const satisfies readonly FrameId[];
export type AdShotType = (typeof AD_SHOT_TYPES)[number];

export const AD_LIGHTS = [
  'GOLDEN_HOUR',
  'BLUE_HOUR',
  'SOFT_MORNING',
  'BRIGHT_INTERIOR',
  'WARM_EVENING',
  'NIGHT_AMBIENT',
  'RAIN_OVERCAST',
] as const satisfies readonly LightId[];
export type AdLight = (typeof AD_LIGHTS)[number];

export const AD_MOTIONS = ['push_in', 'zoom_out', 'pan_left', 'pan_right', 'drift_up'] as const;
export type AdMotion = (typeof AD_MOTIONS)[number];

export const AD_CLUSTERS = ['Nagoya', 'Osaka', 'Tokyo'] as const satisfies readonly Cluster[];
export const AD_HOUSE_TYPES = ['GOLD', 'PLATINUM', 'DIAMOND'] as const satisfies readonly HouseType[];

export interface AdReference {
  key: string;
  file: string;
  cluster: ArchitectRef['cluster'];
  light: LightId;
  portrait: boolean;
  type?: HouseType;
  desc: string;
  scale: AdRefScale;
  zone: string;
  interior: boolean;
  /** Blok fidelitas arsitektur untuk prompt Flow. */
  architecture: string;
}

export interface AdReferenceRequest {
  cluster: Cluster;
  shotType: AdShotType;
  light: AdLight;
  houseType: HouseType;
  seed: string;
  usedKeys?: Iterable<string>;
}

export interface AdShotReferenceOption {
  key: string;
  file: string;
  portrait: boolean;
  type?: HouseType;
  /** Isi gambar yang sebenarnya (EN) agar planner menulis aksi yang sesuai. */
  subject: string;
}

export interface AdShotOption {
  shotType: AdShotType;
  light: AdLight;
  references: AdShotReferenceOption[];
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function clusterRank(ref: ArchitectRef, cluster: Cluster): number {
  if (ref.cluster === cluster || ref.cluster === 'ANY') return 0;
  if (ref.cluster === 'OsakaTokyo' && cluster !== 'Nagoya') return 1;
  if (cluster !== 'Nagoya' && ref.cluster !== 'Nagoya') return 3;
  return Infinity;
}

function toReference(ref: ArchitectRef): AdReference {
  const meta = adRefMeta(ref.key);
  if (!meta) throw new Error(`Metadata referensi ${ref.key} belum tersedia.`);
  return {
    key: ref.key,
    file: ref.file,
    cluster: ref.cluster,
    light: ref.light,
    portrait: ref.portrait,
    ...(ref.type ? { type: ref.type } : {}),
    desc: ref.desc,
    scale: meta.scale,
    zone: meta.zone,
    interior: meta.interior,
    architecture: meta.architecture,
  };
}

/** Pilih satu render rv2 yang isinya benar-benar mendukung shot + cahaya + cluster + tipe. */
export function resolveAdReference(request: AdReferenceRequest): AdReference {
  const used = new Set(request.usedKeys || []);
  const score = (ref: ArchitectRef, index: number): number => {
    const meta = adRefMeta(ref.key);
    if (!meta || !meta.scenes.includes(request.shotType)) return Infinity;
    const rank = clusterRank(ref, request.cluster);
    if (!Number.isFinite(rank)) return Infinity;
    if (meta.interior) {
      if (request.light !== 'BRIGHT_INTERIOR') return Infinity;
    } else if (meta.light !== request.light) {
      return Infinity;
    }
    if (ref.type && ref.type !== request.houseType) return Infinity;
    return (
      rank * 4 +
      (ref.type ? 0 : 3) +
      (ref.portrait ? 0 : 1) +
      (used.has(ref.key) ? 6 : 0) +
      (hash(`${request.seed}:${index}:${ref.key}`) % 100) / 120
    );
  };
  const ranked = ARCHITECT_REF_CATALOG.map((ref, index) => ({ ref, score: score(ref, index) }))
    .filter(item => Number.isFinite(item.score))
    .sort((a, b) => a.score - b.score || a.ref.key.localeCompare(b.ref.key));
  if (!ranked.length) {
    throw new Error(
      `Tidak ada referensi arsitektur untuk ${request.cluster} ${request.shotType} dengan cahaya ${request.light} (tipe ${request.houseType}).`
    );
  }
  return toReference(ranked[0].ref);
}

/** Pilih referensi unik untuk seluruh adegan dalam satu iklan. */
export function resolveAdReferences(
  requests: Omit<AdReferenceRequest, 'usedKeys'>[]
): AdReference[] {
  const used = new Set<string>();
  return requests.map(request => {
    const picked = resolveAdReference({ ...request, usedKeys: used });
    used.add(picked.key);
    return picked;
  });
}

/** Menu shot + cahaya + referensi yang tersedia untuk cluster & tipe tertentu. */
export function availableAdShots(cluster: Cluster, houseType?: HouseType): AdShotOption[] {
  const grouped = new Map<string, AdShotOption>();
  for (const ref of ARCHITECT_REF_CATALOG) {
    const meta = adRefMeta(ref.key);
    if (!meta) continue;
    if (!Number.isFinite(clusterRank(ref, cluster))) continue;
    if (houseType && ref.type && ref.type !== houseType) continue;
    for (const shotType of meta.scenes) {
      const key = `${shotType}|${meta.light}`;
      let option = grouped.get(key);
      if (!option) {
        option = { shotType, light: meta.light, references: [] };
        grouped.set(key, option);
      }
      option.references.push({
        key: ref.key,
        file: ref.file,
        portrait: ref.portrait,
        ...(ref.type ? { type: ref.type } : {}),
        subject: ref.desc,
      });
    }
  }
  const lightOrder = new Map(AD_LIGHTS.map((light, index) => [light, index]));
  const shotOrder = new Map(AD_SHOT_TYPES.map((shot, index) => [shot, index]));
  return [...grouped.values()].sort(
    (a, b) =>
      (shotOrder.get(a.shotType) ?? 99) - (shotOrder.get(b.shotType) ?? 99) ||
      (lightOrder.get(a.light) ?? 99) - (lightOrder.get(b.light) ?? 99)
  );
}
