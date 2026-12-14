import { loadAuthSession } from '../auth/dummy-accounts';

const inMemoryStageCache = new Map<string, ProjectStageState>();

export type ProjectStageKey =
  | 'input'
  | 'surat_cinta_99'
  | 'riset_pasar'
  | 'target_penjualan'
  | 'kalender_konten'
  | 'playbook'
  | 'rute_harian'
  | 'website_landing';

export type ProjectStageStatus = 'LOCKED' | 'READY' | 'IN_PROGRESS' | 'COMPLETED';

export interface ProjectStageState {
  stageKey: ProjectStageKey;
  status: ProjectStageStatus;
  version: number;
  payload: Record<string, unknown>;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export const PROJECT_STAGE_WRITE_ROLES = ['SM', 'ADMIN', 'DIREKSI'] as const;

export function canManageProjectStages(role?: string | null): boolean {
  return (PROJECT_STAGE_WRITE_ROLES as readonly string[]).includes(String(role || '').trim().toUpperCase());
}

function authHeaders(): Record<string, string> {
  const session = loadAuthSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
  };
}

function cacheKey(projectId: string, stageKey: ProjectStageKey): string {
  return `devos_stage_state_${projectId}_${stageKey}`;
}

function normalizeState(raw: any): ProjectStageState | null {
  const stageKey = String(raw?.stageKey || raw?.stage_key || '').trim();
  if (!stageKey) return null;
  let payload: Record<string, unknown> = {};
  if (raw?.payload && typeof raw.payload === 'object') {
    payload = raw.payload;
  } else if (typeof raw?.payload === 'string' && raw.payload.trim().startsWith('{')) {
    try {
      const p = JSON.parse(raw.payload);
      if (p && typeof p === 'object') payload = p;
    } catch {
      payload = {};
    }
  }
  return {
    stageKey: stageKey as ProjectStageKey,
    status: (String(raw?.status || 'READY').toUpperCase() as ProjectStageStatus) || 'READY',
    version: Number(raw?.version || 1),
    payload,
    updatedBy: raw?.updatedBy ?? raw?.updated_by ?? null,
    updatedAt: raw?.updatedAt ?? raw?.updated_at ?? null,
  };
}

export function getCachedProjectStageState(
  projectId: string,
  stageKey: ProjectStageKey,
): ProjectStageState | null {
  return inMemoryStageCache.get(cacheKey(projectId, stageKey)) ?? null;
}

export async function fetchProjectStageStates(
  projectId: string,
): Promise<ProjectStageState[] | null> {
  try {
    const res = await fetch(
      `/api/tenant/projects/pipeline-stages?projectId=${encodeURIComponent(projectId)}`,
      { credentials: 'include', headers: authHeaders() },
    );
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.ok || !Array.isArray(json.stages)) return null;
    const states = json.stages
      .map(normalizeState)
      .filter((state: ProjectStageState | null): state is ProjectStageState => Boolean(state));
    for (const state of states) {
      inMemoryStageCache.set(cacheKey(projectId, state.stageKey), state);
    }
    return states;
  } catch {
    return null;
  }
}

export async function saveProjectStageState(
  projectId: string,
  stageKey: ProjectStageKey,
  options: {
    status?: ProjectStageStatus;
    payload?: Record<string, unknown>;
    bumpVersion?: boolean;
  } = {},
): Promise<ProjectStageState | null> {
  try {
    const res = await fetch('/api/tenant/projects/pipeline-stages', {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify({
        projectId,
        stageKey,
        status: options.status,
        payload: options.payload,
        bumpVersion: options.bumpVersion === true,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) return null;
    const state = normalizeState(json.stage);
    if (state) inMemoryStageCache.set(cacheKey(projectId, state.stageKey), state);
    return state;
  } catch {
    return null;
  }
}

export type GeneratableStageKey =
  | 'surat_cinta_99'
  | 'riset_pasar'
  | 'kalender_konten'
  | 'playbook'
  | 'rute_harian';

export async function generateProjectIntelligenceStages(
  projectId: string,
  stages: GeneratableStageKey[] = [
    'surat_cinta_99',
    'riset_pasar',
    'kalender_konten',
    'playbook',
    'rute_harian',
  ],
): Promise<{
  ok: boolean;
  poisCount?: number;
  extractedChars?: number;
  suratCinta?: { points: unknown[]; claims: Record<string, unknown>; version: number } | null;
  risetPasar?: { report: unknown; version: number } | null;
  kalenderKonten?: { calendar: unknown; version: number } | null;
  playbook?: { byRole: unknown; version: number } | null;
  ruteHarian?: { routes: unknown; version: number } | null;
  error?: string;
}> {
  try {
    const res = await fetch('/api/tenant/projects/generate-stages', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify({ projectId, stages }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error || 'Gagal generate output tahap proyek.' };
    }
    const nowIso = new Date().toISOString();
    if (json.suratCinta) {
      inMemoryStageCache.set(cacheKey(projectId, 'surat_cinta_99'), {
        stageKey: 'surat_cinta_99',
        status: 'COMPLETED',
        version: Number(json.suratCinta.version || 1),
        payload: { points: json.suratCinta.points, claims: json.suratCinta.claims },
        updatedBy: null,
        updatedAt: nowIso,
      });
    }
    if (json.risetPasar?.report) {
      inMemoryStageCache.set(cacheKey(projectId, 'riset_pasar'), {
        stageKey: 'riset_pasar',
        status: 'COMPLETED',
        version: Number(json.risetPasar.version || 1),
        payload: { report: json.risetPasar.report },
        updatedBy: null,
        updatedAt: nowIso,
      });
    }
    if (json.kalenderKonten?.calendar) {
      inMemoryStageCache.set(cacheKey(projectId, 'kalender_konten'), {
        stageKey: 'kalender_konten',
        status: 'COMPLETED',
        version: Number(json.kalenderKonten.version || 1),
        payload: { calendar: json.kalenderKonten.calendar },
        updatedBy: null,
        updatedAt: nowIso,
      });
    }
    if (json.playbook?.byRole) {
      inMemoryStageCache.set(cacheKey(projectId, 'playbook'), {
        stageKey: 'playbook',
        status: 'COMPLETED',
        version: Number(json.playbook.version || 1),
        payload: { byRole: json.playbook.byRole },
        updatedBy: null,
        updatedAt: nowIso,
      });
    }
    if (json.ruteHarian?.routes) {
      inMemoryStageCache.set(cacheKey(projectId, 'rute_harian'), {
        stageKey: 'rute_harian',
        status: 'COMPLETED',
        version: Number(json.ruteHarian.version || 1),
        payload: { routes: json.ruteHarian.routes },
        updatedBy: null,
        updatedAt: nowIso,
      });
    }
    return json;
  } catch {
    return { ok: false, error: 'Gagal menghubungi server generator.' };
  }
}
