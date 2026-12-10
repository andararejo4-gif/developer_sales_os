export type UxMode = 'simple' | 'advanced';

export interface UxPrefs {
  mode: UxMode;
  setup: Record<string, boolean>;
}

const STORAGE_KEY = 'devos_ux_prefs';

export const DEFAULT_UX_PREFS: UxPrefs = { mode: 'simple', setup: {} };

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalize(raw: unknown): UxPrefs {
  const src = isPlainObject(raw) ? raw : {};
  const setup = isPlainObject(src.setup) ? src.setup : {};
  return {
    mode: src.mode === 'advanced' ? 'advanced' : 'simple',
    setup,
  };
}

export function loadUxPrefs(): UxPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UX_PREFS };
    return normalize(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_UX_PREFS };
  }
}

export async function fetchUxPrefs(): Promise<UxPrefs | null> {
  try {
    const res = await fetch('/api/ux-progress');
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.ok || !isPlainObject(json.progress)) return null;
    return normalize(json.progress);
  } catch {
    return null;
  }
}

export function saveUxPrefsLocally(prefs: UxPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* abaikan storage penuh */
  }
}

export async function persistUxPrefs(prefs: UxPrefs): Promise<boolean> {
  saveUxPrefsLocally(prefs);
  try {
    const res = await fetch('/api/ux-progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prefs),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export const SETUP_STEPS = [
  { id: 'project', title: 'Data proyek', hint: 'Nama proyek, lokasi, dan jumlah unit.' },
  { id: 'units', title: 'Daftar unit', hint: 'Import CSV, salin template A.01..A.n, atau input manual.' },
  { id: 'pricing', title: 'Harga & skema bayar', hint: 'Tunai, tempo 12/24 bulan, KPR, plus komisi mitra.' },
  { id: 'team', title: 'Tim & mitra', hint: 'Undang Sales Manager/Sales dan atur imbalan mitra.' },
  { id: 'publish', title: 'Publikasikan', hint: 'Alamat website, pratinjau, dan aktifkan feed unit.' },
] as const;

export type SetupStepId = (typeof SETUP_STEPS)[number]['id'];

export function countDoneSteps(setup: Record<string, boolean>): number {
  return SETUP_STEPS.filter((step) => setup[step.id]).length;
}
