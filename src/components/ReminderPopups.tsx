import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SeGuidedTourModal, type SeQuickStatusData } from './se/SeGuidedTour';
import { buildSeRealtimeNotifications, type SeNotifTarget } from './se/SeNotificationCenter';
import type { RoleNotificationItem } from './RoleNotificationCenter';

export const REMINDER_IDLE_MS = 30 * 60_000;

interface Snapshot {
  day: string;
  counts: Record<string, number>;
  leadIds: string[];
  snooze?: { id: string; until: number };
}

interface History {
  login: string;
  lastActive: number;
  projects: Record<string, Snapshot>;
}

// Store only identifiers and counters, never the lead previews or session token.
const fallback = new Map<string, History>();
function readHistory(key: string): History | undefined {
  try {
    const value = localStorage.getItem(key);
    if (value) return JSON.parse(value);
  } catch { /* Private browsing may restrict storage. */ }
  return fallback.get(key);
}

function saveHistory(key: string, history: History) {
  fallback.set(key, history);
  try { localStorage.setItem(key, JSON.stringify(history)); } catch { /* In-memory only. */ }
}

// A session that predates this feature has no history yet. A reload is not a login.
export function needsWelcome(lastActive: number | undefined, now: number, reloadingSession = false) {
  return lastActive === undefined ? !reloadingSession : now - lastActive >= REMINDER_IDLE_MS;
}

export function choosePopup(previous: Snapshot | undefined, current: Snapshot, welcome: boolean, view: string, now: number) {
  const { counts, day, leadIds } = current;
  const snooze = previous?.day === day ? previous.snooze : undefined;
  for (const id of Object.keys(counts)) {
    if ((id === 'must-checkin' || id === 'must-checkout') && view === 'lapangan') continue;
    if (id === 'urgent-leads' && view === 'pipeline') continue;
    const due = snooze?.id === id;
    if (due && snooze.until > now) continue;
    const daily = id.startsWith('h5-') || id.startsWith('must-');
    const increased = previous && counts[id] > (previous.counts[id] ?? 0);
    const newLead = id === 'urgent-leads' && previous && counts[id] === previous.counts[id]
      && leadIds.some(lead => !previous.leadIds.includes(lead));
    if (welcome || due || increased || newLead || (daily && previous && previous.day !== day)) return id;
  }
  return welcome ? 'greeting' : null;
}

interface Props {
  account: string;
  login: string;
  project: string;
  view: string;
  quickStatus?: SeQuickStatusData;
  roleItems?: RoleNotificationItem[];
  onNavigate: (target: SeNotifTarget) => void;
  children: (dismiss: () => void) => ReactNode;
}

export function ReminderPopups({ account, login, project, view, quickStatus, roleItems, onNavigate, children }: Props) {
  const key = 'devos_reminders_v1_' + account;
  const [active, setActive] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const entering = useRef(true);
  const items = buildSeRealtimeNotifications(quickStatus, now);
  const counts: Record<string, number> = {};
  for (const item of items) {
    if (item.isH5Trigger || item.id.startsWith('must-')) counts[item.id] = 1;
  }
  if (quickStatus?.urgentLeadsCount) counts['urgent-leads'] = quickStatus.urgentLeadsCount;
  for (const item of roleItems ?? []) {
    if (item.urgentCount) counts[item.id] = item.urgentCount;
  }
  const snapshot: Snapshot = {
    day: new Date(now + 7 * 3600_000).toISOString().slice(0, 10),
    counts,
    leadIds: quickStatus?.urgentLeadPreviews?.map(lead => lead.id).sort() ?? [],
  };
  const signature = JSON.stringify(snapshot);

  useEffect(() => {
    let lastInput = 0;
    const activity = (event: Event) => {
      if (document.hidden || (event.type !== 'visibilitychange' && Date.now() - lastInput < 10_000)) return;
      lastInput = Date.now();
      const history = readHistory(key);
      if (history?.login === login && lastInput - history.lastActive < REMINDER_IDLE_MS) {
        saveHistory(key, { ...history, lastActive: lastInput });
      } else {
        entering.current = true;
      }
      setNow(lastInput);
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'focus', 'visibilitychange'];
    for (const event of events) window.addEventListener(event, activity, { passive: true, capture: true });
    const clock = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 30_000);
    return () => {
      for (const event of events) window.removeEventListener(event, activity, true);
      window.clearInterval(clock);
    };
  }, [key, login]);

  useEffect(() => {
    if (document.hidden) return;
    const stored = readHistory(key);
    const history = stored?.login === login ? stored : undefined;
    const previous = history?.projects[project];
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const reloadingSession = !stored && navigation?.type === 'reload' && Date.parse(login) < performance.timeOrigin;
    const welcome = entering.current && needsWelcome(history?.lastActive, now, reloadingSession);
    if (active && active !== 'greeting' && !counts[active]) {
      setActive(null);
      return;
    }
    if (active && !welcome) return;
    // First visit to another project establishes its baseline without repeating the greeting.
    const next = choosePopup(previous, snapshot, welcome, view, now);
    const updated = { ...snapshot };
    if (previous?.day === snapshot.day && previous.snooze && counts[previous.snooze.id] && previous.snooze.until > now) {
      updated.snooze = previous.snooze;
    }
    if (entering.current || next || JSON.stringify(previous) !== JSON.stringify(updated)) {
      saveHistory(key, {
        login,
        lastActive: entering.current ? now : history?.lastActive ?? now,
        projects: { ...history?.projects, [project]: updated },
      });
    }
    entering.current = false;
    if (next) setActive(next);
  }, [key, login, project, view, now, signature, active]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const state = { open: Boolean(active), ready: Boolean(quickStatus) };
    (window as unknown as { __dsosSePopupState?: typeof state }).__dsosSePopupState = state;
    window.dispatchEvent(new CustomEvent('dsos:se-popup-state', { detail: state }));
  }, [active, quickStatus]);

  useEffect(() => {
    return () => {
      if (typeof window === 'undefined') return;
      const state = { open: false, ready: true };
      (window as unknown as { __dsosSePopupState?: typeof state }).__dsosSePopupState = state;
      window.dispatchEvent(new CustomEvent('dsos:se-popup-state', { detail: state }));
    };
  }, []);

  const dismiss = () => {
    setActive(null);
  };
  const snooze = () => {
    const history = readHistory(key);
    if (active && history?.login === login && history.projects[project]) {
      history.projects[project].snooze = { id: active, until: Date.now() + REMINDER_IDLE_MS };
      saveHistory(key, history);
    }
    dismiss();
  };
  if (!active) return null;
  if (!quickStatus || active === 'greeting') return children(dismiss);
  const navigate = (target: SeNotifTarget) => { dismiss(); onNavigate(target); };
  return (
    <SeGuidedTourModal
      activeView={view}
      quickStatus={quickStatus}
      reminderId={active}
      h5Reminder={items.find(item => item.id === active && (item.isH5Trigger || item.id === 'must-checkout'))}
      onDismiss={dismiss}
      onNavigateH5={navigate}
      onSnooze={snooze}
      onGoToFieldOps={() => navigate('lapangan')}
      onGoToUrgentPipeline={() => navigate('pipeline')}
    />
  );
}
