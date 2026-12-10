export const PROJECT_STAGE_KEYS = [
  'input',
  'surat_cinta_99',
  'riset_pasar',
  'target_penjualan',
  'kalender_konten',
  'playbook',
  'rute_harian',
  'website_landing',
] as const;

export type ProjectStageKey = (typeof PROJECT_STAGE_KEYS)[number];
export type ProjectStageStatus = 'LOCKED' | 'READY' | 'IN_PROGRESS' | 'COMPLETED';

export const PROJECT_STAGE_WRITE_ROLES = ['SM', 'ADMIN', 'DIREKSI'] as const;
export const PROJECT_STAGE_PAYLOAD_MAX_BYTES = 5 * 1024 * 1024;

const STAGE_KEY_SET = new Set<string>(PROJECT_STAGE_KEYS);
const STAGE_STATUS_SET = new Set<string>(['LOCKED', 'READY', 'IN_PROGRESS', 'COMPLETED']);

export function canWriteProjectStage(role: unknown): boolean {
  return (PROJECT_STAGE_WRITE_ROLES as readonly string[]).includes(String(role || '').trim().toUpperCase());
}

export function normalizeProjectStageKey(value: unknown): ProjectStageKey | null {
  const clean = String(value || '').trim().toLowerCase();
  return STAGE_KEY_SET.has(clean) ? (clean as ProjectStageKey) : null;
}

export function normalizeProjectStageStatus(value: unknown): ProjectStageStatus | null {
  const clean = String(value || '').trim().toUpperCase();
  return STAGE_STATUS_SET.has(clean) ? (clean as ProjectStageStatus) : null;
}

export function normalizeProjectStagePayload(
  value: unknown,
):
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; error: string } {
  if (value === undefined || value === null) {
    return { ok: true, payload: {} };
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'payload harus berupa objek JSON.' };
  }
  let serialized = '';
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { ok: false, error: 'payload tidak bisa diserialisasi.' };
  }
  if (Buffer.byteLength(serialized, 'utf8') > PROJECT_STAGE_PAYLOAD_MAX_BYTES) {
    return { ok: false, error: 'payload melebihi batas 5 MB.' };
  }
  return { ok: true, payload: value as Record<string, unknown> };
}
