import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';

// Lazy code and its data can overlap. Keep the same SVG mounted across both.
const tasks = new Map<symbol, string>();
const listeners = new Set<() => void>();
let busy = true;
let showTimer: number | undefined;
let slowTimer: number | undefined;
let closeTimer: number | undefined;
let hideTimer: number | undefined;
let settleTimer: number | undefined;
let showAt = 0;
let failed = false;

function setBusy(value: boolean) {
  busy = value;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function AfterPageLoad({ children }: { children: ReactNode }) {
  const pending = useSyncExternalStore(subscribe, () => busy, () => true);
  return pending ? null : children;
}

function elements() {
  const layer = document.getElementById('workspace-loader')!;
  return {
    layer,
    root: document.getElementById('root')!,
    label: document.getElementById('workspace-message')!,
    button: layer.querySelector('button')!,
  };
}

function show() {
  if (!tasks.size) return;
  const { layer, label, root, button } = elements();
  if (layer.hidden) layer.dataset.shownAt = String(performance.now());
  layer.hidden = false;
  root.inert = true;
  slowTimer = window.setTimeout(() => {
    button.hidden = false;
    if (root.querySelector('.workspace-placeholder')) {
      label.textContent = 'Halaman masih dimuat. Periksa koneksi Anda.';
      button.textContent = 'Coba lagi';
      button.onclick = () => window.location.reload();
      return;
    }
    label.textContent = 'Masih memuat data. Anda bisa kembali ke halaman sambil menunggu.';
    button.textContent = 'Kembali ke halaman';
    button.onclick = () => {
      tasks.clear();
      root.removeAttribute('aria-busy');
      layer.hidden = true;
      root.inert = false;
      setBusy(false);
    };
  }, 5000);
}

// Allow the next page to register its own request when Suspense unmounts.
function scheduleSettle() {
  if (!tasks.size && settleTimer === undefined) settleTimer = window.setTimeout(settle, 0);
}

function settle() {
  settleTimer = undefined;
  if (tasks.size) return;
  const { layer, label, root, button } = elements();
  window.clearTimeout(showTimer);
  window.clearTimeout(slowTimer);
  button.hidden = true;
  const close = () => {
    root.inert = false;
    layer.setAttribute('data-fade', '');
    hideTimer = window.setTimeout(() => {
      layer.hidden = true;
      setBusy(false);
    }, 160);
  };
  if (layer.hidden) {
    root.inert = false;
    setBusy(false);
  } else if (failed) {
    close();
  } else {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const shownAt = Number(layer.dataset.shownAt || performance.now());
    const remaining = reducedMotion ? 0 : Math.max(0, 900 - (performance.now() - shownAt));
    closeTimer = window.setTimeout(() => {
      if (tasks.size) return;
      layer.setAttribute('data-done', '');
      label.textContent = 'Siap';
      closeTimer = window.setTimeout(close, reducedMotion ? 0 : 180);
    }, remaining);
  }
}

export function beginPageLoad(message: string) {
  if (typeof document === 'undefined' || !document.getElementById('workspace-loader')) return () => {};
  const key = Symbol();
  const { layer, label, root, button } = elements();
  if (!tasks.size) {
    if (settleTimer === undefined || !showAt) {
      showAt = layer.hasAttribute('data-boot') ? 250 : performance.now() + 250;
    }
    failed = false;
    window.clearTimeout(settleTimer);
    settleTimer = undefined;
    window.clearTimeout(showTimer);
    window.clearTimeout(slowTimer);
    window.clearTimeout(closeTimer);
    window.clearTimeout(hideTimer);
    button.hidden = true;
    layer.removeAttribute('data-fade');
    layer.removeAttribute('data-done');
    setBusy(true);
    root.setAttribute('aria-busy', 'true');
  }
  tasks.set(key, message);
  if (tasks.size === 1) {
    if (layer.hidden) showTimer = window.setTimeout(show, Math.max(0, showAt - performance.now()));
    else show();
  }
  label.textContent = message;
  return (success = true) => {
    if (!tasks.delete(key)) return;
    failed ||= !success;
    if (tasks.size) label.textContent = Array.from(tasks.values()).at(-1)!;
    else {
      root.removeAttribute('aria-busy');
      scheduleSettle();
    }
  };
}

export function usePageLoading(loading: boolean, message: string, error = false) {
  const finish = useRef<((success: boolean) => void) | undefined>(undefined);
  useLayoutEffect(() => {
    if (loading) finish.current ??= beginPageLoad(message);
    else {
      finish.current?.(!error);
      finish.current = undefined;
    }
  }, [loading, message, error]);
  useLayoutEffect(() => () => {
    finish.current?.(false);
    finish.current = undefined;
  }, []);
}

export function LoadingHandoff() {
  useLayoutEffect(() => {
    if (!document.getElementById('workspace-loader')) return;
    const { layer, button } = elements();
    if (layer.hasAttribute('data-boot')) showAt = 250;
    layer.removeAttribute('data-boot');
    button.hidden = true;
    scheduleSettle();
  }, []);
  return null;
}

export function PageFallback({ message = 'Menyiapkan halaman…', full = false }) {
  usePageLoading(true, message);
  return <div className={full ? 'workspace-placeholder' : 'page-placeholder'} aria-hidden="true" />;
}
