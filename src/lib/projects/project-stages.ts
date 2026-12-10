import { loadAuthSession } from '../auth/dummy-accounts';
import { loadPersistedState, savePersistedState } from '../navigation/router';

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
  return {
    stageKey: stageKey as ProjectStageKey,
    status: (String(raw?.status || 'READY').toUpperCase() as ProjectStageStatus) || 'READY',
    version: Number(raw?.version || 1),
    payload: raw?.payload && typeof raw.payload === 'object' ? raw.payload : {},
    updatedBy: raw?.updatedBy ?? raw?.updated_by ?? null,
    updatedAt: raw?.updatedAt ?? raw?.updated_at ?? null,
  };
}

export function getCachedProjectStageState(
  projectId: string,
  stageKey: ProjectStageKey,
): ProjectStageState | null {
  return loadPersistedState<ProjectStageState | null>(cacheKey(projectId, stageKey), null);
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
      savePersistedState(cacheKey(projectId, state.stageKey), state);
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
    if (state) savePersistedState(cacheKey(projectId, state.stageKey), state);
    return state;
  } catch {
    return null;
  }
}

export async function generateProjectIntelligenceStages(
  projectId: string,
  stages: Array<'surat_cinta_99' | 'riset_pasar'> = ['surat_cinta_99', 'riset_pasar'],
): Promise<{
  ok: boolean;
  poisCount?: number;
  extractedChars?: number;
  suratCinta?: { points: unknown[]; claims: Record<string, unknown>; version: number } | null;
  risetPasar?: { report: unknown; version: number } | null;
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
      return { ok: false, error: json?.error || 'Gagal generate Surat Cinta & Riset Pasar.' };
    }
    if (json.suratCinta) {
      savePersistedState(`devos_loveletter_points_${projectId}`, json.suratCinta.points);
      savePersistedState(`devos_claim_ledger_${projectId}`, json.suratCinta.claims);
      savePersistedState(cacheKey(projectId, 'surat_cinta_99'), {
        stageKey: 'surat_cinta_99',
        status: 'COMPLETED',
        version: Number(json.suratCinta.version || 1),
        payload: { points: json.suratCinta.points, claims: json.suratCinta.claims },
        updatedBy: null,
        updatedAt: new Date().toISOString(),
      });
    }
    if (json.risetPasar?.report) {
      savePersistedState(`devos_market_research_${projectId}`, json.risetPasar.report);
      savePersistedState(cacheKey(projectId, 'riset_pasar'), {
        stageKey: 'riset_pasar',
        status: 'COMPLETED',
        version: Number(json.risetPasar.version || 1),
        payload: { report: json.risetPasar.report },
        updatedBy: null,
        updatedAt: new Date().toISOString(),
      });
    }
    return json;
  } catch {
    return { ok: false, error: 'Gagal menghubungi server generator.' };
  }
}
