import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  renderThreeIconDataUrl,
  resolveThreeIconKind,
} from '../se/ThreeMenuIcons3D';

interface GlassySidebarNavHostProps {
  collapsed: boolean;
  activeKey: string;
  locked?: boolean;
  children: ReactNode;
}

interface PillRect {
  top: number;
  height: number;
  left: number;
  width: number;
  visible: boolean;
}

interface TooltipState {
  label: string;
  top: number;
  left: number;
  visible: boolean;
}

const EMPTY_PILL: PillRect = { top: 0, height: 42, left: 0, width: 44, visible: false };

function extractButtonLabel(btn: HTMLButtonElement): string {
  const explicit =
    btn.getAttribute('data-tooltip') ||
    btn.getAttribute('aria-label') ||
    btn.getAttribute('title');
  if (explicit && explicit.trim()) return explicit.trim();
  const text = (btn.textContent || '').replace(/\s+/g, ' ').trim();
  return text;
}

function findActiveButton(container: HTMLElement): HTMLButtonElement | null {
  const ariaCurrent = container.querySelector<HTMLButtonElement>('button[aria-current="page"]');
  if (ariaCurrent) return ariaCurrent;
  const amberActive = container.querySelector<HTMLButtonElement>(
    'button.bg-amber-50, button[data-active="true"]'
  );
  if (amberActive) return amberActive;
  return null;
}

function getOffsetTopWithin(el: HTMLElement, ancestor: HTMLElement): number {
  let top = 0;
  let curr: HTMLElement | null = el;
  while (curr && curr !== ancestor) {
    top += curr.offsetTop;
    curr = curr.offsetParent as HTMLElement | null;
  }
  return top;
}

function isButtonHiddenInAccordion(btn: HTMLButtonElement): boolean {
  const accordion = btn.closest('.glassy-accordion') as HTMLElement | null;
  if (!accordion) return false;
  if (accordion.getAttribute('data-open') !== 'true') return true;
  return accordion.getBoundingClientRect().height < 8;
}

function measureButtonRelative(
  btn: HTMLButtonElement,
  host: HTMLElement,
  collapsed: boolean
): PillRect {
  const height = Math.max(36, btn.offsetHeight);
  if (!height) return { ...EMPTY_PILL, visible: false };
  const top = getOffsetTopWithin(btn, host);
  if (collapsed) {
    const size = Math.min(44, height);
    return {
      top: top + (height - size) / 2,
      height: size,
      left: 16,
      width: size,
      visible: true,
    };
  }
  const hostRect = host.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  const left = hostRect.width > 0 ? Math.max(12, Math.round(btnRect.left - hostRect.left)) : 16;
  return {
    top,
    height,
    left,
    width: Math.max(44, btn.offsetWidth),
    visible: true,
  };
}

export function GlassySidebarNavHost({
  collapsed,
  activeKey,
  locked = false,
  children,
}: GlassySidebarNavHostProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const hoveredBtnRef = useRef<HTMLButtonElement | null>(null);
  const transitioningRef = useRef<boolean>(false);
  const [activePill, setActivePill] = useState<PillRect>(EMPTY_PILL);
  const [hoverPill, setHoverPill] = useState<PillRect>(EMPTY_PILL);
  const [tooltip, setTooltip] = useState<TooltipState>({
    label: '',
    top: 0,
    left: 0,
    visible: false,
  });

  const syncActivePill = useCallback(() => {
    const host = hostRef.current;
    if (!host) return;

    const buttons = host.querySelectorAll<HTMLButtonElement>('nav button');
    buttons.forEach((btn, idx) => {
      btn.style.setProperty('--glassy-i', String(Math.min(idx, 8)));
    });

    const activeBtn = findActiveButton(host);
    if (!activeBtn || isButtonHiddenInAccordion(activeBtn)) {
      setActivePill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const next = measureButtonRelative(activeBtn, host, collapsed);
    setActivePill((prev) =>
      prev.top === next.top &&
      prev.height === next.height &&
      prev.left === next.left &&
      prev.width === next.width &&
      prev.visible === next.visible
        ? prev
        : next
    );
  }, [collapsed]);

  useLayoutEffect(() => {
    // Pause ResizeObserver churn during the 300ms width transition for silky 60fps
    transitioningRef.current = true;
    setHoverPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    syncActivePill();
    const t = window.setTimeout(() => {
      transitioningRef.current = false;
      syncActivePill();
    }, 320);
    return () => {
      window.clearTimeout(t);
    };
  }, [syncActivePill, activeKey, collapsed]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let rafId = 0;
    const scheduleSync = () => {
      if (transitioningRef.current || rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncActivePill();
      });
    };
    const ro = new ResizeObserver(scheduleSync);
    ro.observe(host);
    const mo = new MutationObserver(scheduleSync);
    mo.observe(host, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'aria-current', 'aria-expanded', 'data-open'],
      childList: true,
    });
    const onTransitionEnd = () => scheduleSync();
    host.addEventListener('transitionend', onTransitionEnd);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      host.removeEventListener('transitionend', onTransitionEnd);
    };
  }, [syncActivePill]);

  // Upgrade legacy Advanced-Mode sidebar buttons (renderSidebarNav) with cached Three.js 3D icons via CSS variable
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;

    const applyThreeIcons = () => {
      const isDark = document.documentElement.classList.contains('dark');
      const variant = isDark ? 'dark' : 'light';
      const delay = document.documentElement.dataset.themeTransitioning === '1' ? 660 : 0;
      const run = () => {
        if (cancelled) return;
        const buttons = host.querySelectorAll<HTMLButtonElement>('nav button');
        buttons.forEach((btn) => {
          // Skip buttons that already render <ThreeMenuIcon3D /> directly (SimpleSidebarNav)
          if (btn.querySelector('.three-icon-3d') || btn.querySelector('.glassy-icon-wrap')) {
            if (btn.hasAttribute('data-three-icon')) {
              btn.removeAttribute('data-three-icon');
              btn.style.removeProperty('--three-icon-url');
            }
            return;
          }
          const firstChild = btn.firstElementChild;
          if (!firstChild || firstChild.tagName.toLowerCase() !== 'svg') return;
          const label = extractButtonLabel(btn);
          const kind = resolveThreeIconKind(label);
          void renderThreeIconDataUrl(kind, variant).then((url) => {
            if (cancelled || !url || !host.contains(btn)) return;
            btn.style.setProperty('--three-icon-url', `url("${url}")`);
            btn.setAttribute('data-three-icon', 'true');
          });
        });
      };
      if (delay > 0) {
        window.setTimeout(run, delay);
      } else {
        run();
      }
    };

    applyThreeIcons();
    const themeObserver = new MutationObserver(applyThreeIcons);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    const navObserver = new MutationObserver(applyThreeIcons);
    navObserver.observe(host, { childList: true, subtree: true });

    return () => {
      cancelled = true;
      themeObserver.disconnect();
      navObserver.disconnect();
    };
  }, [activeKey]);

  useEffect(() => {
    if (!collapsed) {
      setTooltip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    }
  }, [collapsed]);

  const showButtonFeedback = useCallback(
    (btn: HTMLButtonElement | null) => {
      const host = hostRef.current;
      if (!host || !btn) {
        hoveredBtnRef.current = null;
        setHoverPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        setTooltip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      hoveredBtnRef.current = btn;
      setHoverPill(measureButtonRelative(btn, host, collapsed));

      if (collapsed) {
        const label = extractButtonLabel(btn);
        if (label) {
          const rect = btn.getBoundingClientRect();
          setTooltip({
            label,
            top: rect.top + rect.height / 2,
            left: rect.right + 16,
            visible: true,
          });
        }
      } else {
        setTooltip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }
    },
    [collapsed]
  );

  const handlePointerOver = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest('nav button') as HTMLButtonElement | null;
    if (target) {
      if (hoveredBtnRef.current !== target) {
        showButtonFeedback(target);
      }
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest('nav button') as HTMLButtonElement | null;
    if (target) showButtonFeedback(target);
  };

  const handleLeave = () => {
    showButtonFeedback(null);
  };

  const handleScroll = () => {
    setTooltip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  };

  return (
    <div
      ref={hostRef}
      data-lenis-prevent
      tabIndex={0}
      onMouseOver={handlePointerOver}
      onMouseLeave={handleLeave}
      onFocus={handleFocus}
      onBlur={handleLeave}
      onScroll={handleScroll}
      className={`glassy-nav-scroll relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar py-3 px-4 focus:outline-none overscroll-contain ${
        locked ? 'opacity-40 saturate-0' : ''
      }`}
    >
      {/* Gliding Hover Frosted-Glass Pill */}
      <div
        aria-hidden="true"
        className="glassy-hover-pill"
        data-visible={hoverPill.visible ? 'true' : 'false'}
        data-collapsed={collapsed ? 'true' : 'false'}
        style={{
          transform: `translate3d(${hoverPill.left}px, ${hoverPill.top}px, 0)`,
          width: `${hoverPill.width}px`,
          height: `${hoverPill.height}px`,
        }}
      />

      {/* Gliding Active Clay+Glass Luminous Pill */}
      <div
        aria-hidden="true"
        className="glassy-active-pill"
        data-visible={activePill.visible ? 'true' : 'false'}
        data-collapsed={collapsed ? 'true' : 'false'}
        style={{
          transform: `translate3d(${activePill.left}px, ${activePill.top}px, 0)`,
          width: `${activePill.width}px`,
          height: `${activePill.height}px`,
        }}
      />

      <div className="relative z-10">{children}</div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            aria-hidden={!tooltip.visible}
            className="glassy-portal-tooltip"
            data-visible={tooltip.visible ? 'true' : 'false'}
            style={{
              top: `${tooltip.top}px`,
              left: `${tooltip.left}px`,
            }}
          >
            {tooltip.label}
          </div>,
          document.body
        )}
    </div>
  );
}
