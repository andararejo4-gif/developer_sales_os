export type DashboardView =
  | 'dashboard'
  | 'today'
  | 'approvals'
  | 'guide'
  | 'product'
  | 'files'
  | 'settings'
  | 'pipeline'
  | 'jalur'
  | 'riset'
  | 'target'
  | 'kalender'
  | 'bank_konten'
  | 'analitik_konten'
  | 'playbook'
  | 'rute'
  | 'lapangan'
  | 'website'
  | 'crm'
  | 'komisi'
  | 'kb'
  | 'surat_cinta'
  | 'unit_park'
  | 'kinerja_se'
  | 'profile'
  | 'vault'
  | 'referral'
  | 'garansi'
  | 'kpr_bank'
  | 'control_tower'
  | 'org_users'
  | 'transaksi'
  | 'cancel_subscription'
  | 'pricelist'
  | 'kso';

export const VIEW_PATHS: Record<DashboardView, string> = {
  dashboard: '/dashboard',
  today: '/hari-ini',
  approvals: '/persetujuan',
  guide: '/panduan',
  product: '/produk-harga',
  files: '/berkas-pembayaran',
  settings: '/pengaturan',
  pipeline: '/pipeline',
  jalur: '/jalur-proyek',
  riset: '/riset-pasar',
  target: '/target-penjualan',
  kalender: '/kalender-konten',
  bank_konten: '/bank-konten',
  analitik_konten: '/analitik-konten',
  playbook: '/playbook',
  rute: '/rute-harian',
  lapangan: '/lapangan',
  website: '/website-proyek',
  crm: '/crm',
  komisi: '/komisi',
  kb: '/knowledge-base',
  surat_cinta: '/surat-cinta',
  unit_park: '/unit-park',
  kinerja_se: '/kinerja-se',
  profile: '/profil',
  vault: '/dokumen-vault',
  referral: '/program-referral',
  garansi: '/keluhan-garansi',
  kpr_bank: '/alur-kpr-bank',
  control_tower: '/control-tower',
  org_users: '/kelola-user',
  transaksi: '/transaksi',
  cancel_subscription: '/batalkan-langganan',
  pricelist: '/pricelist',
  kso: '/kso-portal',
};

const PATH_TO_VIEW: Record<string, DashboardView> = Object.entries(VIEW_PATHS).reduce(
  (acc, [view, path]) => {
    acc[path] = view as DashboardView;
    return acc;
  },
  {} as Record<string, DashboardView>
);

export function getViewFromPathname(pathname: string): DashboardView {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') return 'today';
  return PATH_TO_VIEW[normalized] ?? 'dashboard';
}

export function getPathnameForView(view: DashboardView): string {
  return VIEW_PATHS[view] ?? '/dashboard';
}

export function navigateToView(view: DashboardView, tab?: string): void {
  if (typeof window === 'undefined') return;
  const targetPath = getPathnameForView(view);
  const url = new URL(window.location.href);
  url.pathname = targetPath;
  if (view !== 'dashboard' && view !== 'today') {
    url.hash = '';
  }
  if (tab) {
    url.searchParams.set('tab', tab);
  } else {
    url.searchParams.delete('tab');
  }
  window.history.pushState({ view, tab: tab ?? null }, '', url.toString());
}

export function getQueryParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get(key);
}

export function setQueryParam(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set(key, value);
  window.history.replaceState(window.history.state, '', url.toString());
}

export function removeQueryParam(...keys: string[]): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  for (const key of keys) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', url.toString());
}

import { saveRemoteState } from '../db/remote-state';

function unwrapDoubleEncodedString(val: unknown): unknown {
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

export function loadPersistedState<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = unwrapDoubleEncodedString(JSON.parse(raw) as unknown);
    if (parsed === null || parsed === undefined) {
      return fallback;
    }
    if (Array.isArray(fallback) && !Array.isArray(parsed)) {
      return fallback;
    }
    if (
      typeof fallback === 'object' &&
      fallback !== null &&
      !Array.isArray(fallback) &&
      (typeof parsed !== 'object' || Array.isArray(parsed))
    ) {
      return fallback;
    }
    if (
      (typeof fallback === 'string' || typeof fallback === 'number' || typeof fallback === 'boolean') &&
      typeof parsed !== typeof fallback
    ) {
      return fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function savePersistedState<T>(key: string, value: T): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    /* abaikan jika storage penuh atau tidak tersedia */
  }
  if (
    key.startsWith('devos_') &&
    key !== 'devos_auth_session_v1' &&
    !key.startsWith('devos_pl_') &&
    !key.startsWith('devos_pipeline_')
  ) {
    void saveRemoteState(key, value);
  }
}
