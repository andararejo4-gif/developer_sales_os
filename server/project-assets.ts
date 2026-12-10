import path from 'node:path';

export type ProjectDocType = 'brosur' | 'pricelist';

export const PROJECT_DOC_MAX_BYTES = 15 * 1024 * 1024;

const DOC_EXTENSIONS: Record<ProjectDocType, Set<string>> = {
  brosur: new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']),
  pricelist: new Set(['.xlsx', '.xls', '.csv', '.pdf']),
};

const EXT_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.csv': 'text/csv',
};

export function normalizeProjectDocType(value: unknown): ProjectDocType | null {
  const clean = String(value || '').trim().toLowerCase();
  return clean === 'brosur' || clean === 'pricelist' ? clean : null;
}

export function sanitizeUploadFilename(value: unknown): string {
  const normalized = String(value || '').replace(/\\/g, '/');
  const base = path
    .basename(normalized)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/["';]/g, '')
    .trim()
    .slice(0, 200);
  return base || 'berkas';
}

export function projectDocExtension(docType: ProjectDocType, filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return DOC_EXTENSIONS[docType].has(ext) ? ext : '';
}

export function isAllowedProjectDocFilename(docType: ProjectDocType, filename: string): boolean {
  return projectDocExtension(docType, filename) !== '';
}

export function projectDocStorageFileName(docType: ProjectDocType, filename: string): string {
  const ext = projectDocExtension(docType, filename) || '.bin';
  return `${docType}${ext}`;
}

export function resolveProjectDocMime(filename: string, provided?: unknown): string {
  const byExt = EXT_MIME[path.extname(filename).toLowerCase()];
  if (byExt) return byExt;
  const raw = String(provided || '').trim().toLowerCase();
  if (raw === 'application/pdf' || raw.startsWith('image/') || raw === 'text/csv') return raw;
  return 'application/octet-stream';
}

export interface NormalizedClusterCoord {
  id: string;
  namaCluster: string;
  koordinat: string;
  keterangan?: string;
  isPrimary: boolean;
}

export function normalizeClusterCoords(
  input: unknown,
):
  | { ok: true; coords: NormalizedClusterCoord[] }
  | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: 'Minimal 1 titik koordinat cluster wajib diisi.' };
  }
  if (input.length > 50) {
    return { ok: false, error: 'Maksimal 50 titik koordinat per proyek.' };
  }

  const coords: NormalizedClusterCoord[] = [];
  for (let i = 0; i < input.length; i++) {
    const raw = input[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: `Titik koordinat #${i + 1} tidak valid.` };
    }
    const namaCluster = String(raw.namaCluster || '').trim().slice(0, 120);
    if (!namaCluster) {
      return { ok: false, error: `Nama cluster titik #${i + 1} wajib diisi.` };
    }
    const rawCoord = String(raw.koordinat || '').trim();
    const parts = rawCoord.split(',').map((part) => part.trim());
    const lat = Number(parts[0]);
    const lng = Number(parts[1]);
    if (parts.length !== 2 || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return {
        ok: false,
        error: `Format koordinat titik #${i + 1} tidak valid. Gunakan "Lat, Lng".`,
      };
    }
    const idRaw = String(raw.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const keterangan = String(raw.keterangan || '').trim().slice(0, 240);
    coords.push({
      id: idRaw || `loc-${i + 1}`,
      namaCluster,
      koordinat: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      ...(keterangan ? { keterangan } : {}),
      isPrimary: raw.isPrimary === true,
    });
  }

  const primaryIndex = coords.findIndex((loc) => loc.isPrimary);
  coords.forEach((loc, idx) => {
    loc.isPrimary = idx === (primaryIndex >= 0 ? primaryIndex : 0);
  });

  return { ok: true, coords };
}
