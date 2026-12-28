const AUTH_STORAGE_KEY = 'devos_auth_session_v1';
export const REMOTE_STATE_HYDRATED_EVENT = 'devos:remote-state-hydrated';
let remoteWriteBlockedUntil = 0;

function isTransientLocalDraftKey(key: string): boolean {
  return key.startsWith('devos_pl_') || key.startsWith('devos_pipeline_');
}

function getAuthToken(): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string };
    return typeof parsed?.token === 'string' && parsed.token.trim() ? parsed.token.trim() : null;
  } catch {
    return null;
  }
}

export async function fetchRemoteState<T>(
  key: string,
  projectId = '__global__'
): Promise<T | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  const token = getAuthToken();
  if (!token) return null;
  try {
    const params = new URLSearchParams({ key, projectId });
    const res = await fetch(`/api/state?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; payload?: T | null };
    if (!data?.ok || data.payload === undefined || data.payload === null) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function saveRemoteState<T>(
  key: string,
  payload: T,
  projectId = '__global__'
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  if (isTransientLocalDraftKey(key)) return false;
  if (Date.now() < remoteWriteBlockedUntil) return false;
  const token = getAuthToken();
  if (!token) return false;
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ key, projectId, payload }),
    });
    if (res.status === 401 || res.status === 403) {
      remoteWriteBlockedUntil = Date.now() + 60_000;
      return false;
    }
    return res.ok;
  } catch {
    return false;
  }
}

function unwrapRemoteValue(val: unknown): unknown {
  let cur = val;
  for (let i = 0; i < 20; i++) {
    if (typeof cur !== 'string') break;
    const trimmed = cur.trim();
    if (!(trimmed.startsWith('"') && trimmed.endsWith('"'))) break;
    try {
      const next = JSON.parse(trimmed);
      if (typeof next === 'string') {
        cur = next;
        continue;
      }
      return next;
    } catch {
      break;
    }
  }
  return cur;
}

export async function hydrateAllRemoteState(
  projectId = '__global__'
): Promise<Record<string, unknown>> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return {};
  const token = getAuthToken();
  if (!token) return {};
  try {
    const params = new URLSearchParams({ projectId });
    const res = await fetch(`/api/state?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as { ok?: boolean; items?: Record<string, unknown> };
    if (!data?.ok || !data.items || typeof data.items !== 'object') return {};

    if (window.localStorage) {
      // 1. Hydrate from PostgreSQL DB -> localStorage cache
      for (const [k, rawV] of Object.entries(data.items)) {
        if (!k || k === AUTH_STORAGE_KEY || k === 'devos_theme' || k === 'devos_active_project_id_v1' || rawV === undefined) continue;
        const v = unwrapRemoteValue(rawV);
        try {
          window.localStorage.setItem(k, typeof v === 'string' && k.startsWith('devos_hook_cooldown_') ? v : JSON.stringify(v));
        } catch {
          /* abaikan quota */
        }
      }

      // 2. Backfill any existing devos_* browser localStorage keys that are not yet in PostgreSQL DB
      for (let i = 0; i < window.localStorage.length; i++) {
        if (Date.now() < remoteWriteBlockedUntil) break;
        const localKey = window.localStorage.key(i);
        if (
          !localKey ||
          !localKey.startsWith('devos_') ||
          localKey === AUTH_STORAGE_KEY ||
          localKey === 'devos_theme' ||
          localKey === 'devos_active_project_id_v1' ||
          localKey === 'devos_registration_draft_v1' ||
          isTransientLocalDraftKey(localKey) ||
          Object.prototype.hasOwnProperty.call(data.items, localKey)
        ) {
          continue;
        }
        try {
          const rawVal = window.localStorage.getItem(localKey);
          if (rawVal === null) continue;
          let parsedVal: unknown = rawVal;
          try {
            parsedVal = JSON.parse(rawVal);
          } catch {
            parsedVal = rawVal;
          }
          const ok = await saveRemoteState(localKey, parsedVal, projectId);
          if (!ok && Date.now() < remoteWriteBlockedUntil) break;
        } catch {
          /* abaikan */
        }
      }
    }
    window.dispatchEvent(new CustomEvent(REMOTE_STATE_HYDRATED_EVENT, { detail: data.items }));
    return data.items;
  } catch {
    return {};
  }
}
