import { describe, expect, test } from 'bun:test';
import { buildSeRealtimeNotifications } from '../src/components/se/SeNotificationCenter';
import { buildRoleGreetingAndNotifications } from '../src/components/RoleNotificationCenter';
import { choosePopup, needsWelcome, REMINDER_IDLE_MS } from '../src/components/ReminderPopups';

describe('pengingat tugas SE dan TL', () => {
  const morningWib = Date.parse('2026-12-19T01:55:00Z');
  const extra = { leadsTodayValidCount: 8, waConnectionStatus: 'CONNECTED', totpEnabled: true };

  test('status belum tersedia tidak menghasilkan tugas palsu', () => {
    expect(buildSeRealtimeNotifications(undefined, morningWib, extra)).toEqual([]);
  });

  test('absen, lead mendesak, dan H-5 muncul sesuai status dan waktu WIB', () => {
    const ids = buildSeRealtimeNotifications({ checkedIn: false, urgentLeadsCount: 2, slotsUploadedToday: 0 }, morningWib, extra).map((item) => item.id);
    expect(ids).toContain('must-checkin');
    expect(ids).toContain('urgent-leads');
    expect(ids).toContain('h5-slot1');
    const resolved = buildSeRealtimeNotifications({ checkedIn: true, urgentLeadsCount: 0, slotsUploadedToday: 1 }, morningWib, extra).map((item) => item.id);
    expect(resolved).not.toContain('must-checkin');
    expect(resolved).not.toContain('urgent-leads');
    expect(resolved).not.toContain('h5-slot1');
  });

  test('TL melihat peringatan SLA dan anggota yang belum melapor', () => {
    const summary = { seTeamPerformance: [{ laporanHariIni: 'belum_kirim' }], liveSlaLeads: [{ statusSla: 'warning' }] };
    const ids = buildRoleGreetingAndNotifications('TL', summary, [], true).notifications.map((item) => item.id);
    expect(ids).toContain('tl-unsubmitted-se');
    expect(ids).toContain('tl-sla-radar');
  });
});

describe('frekuensi pop-up otomatis', () => {
  const now = Date.parse('2026-12-19T01:00:00Z');
  const pending = {
    day: '2026-12-19',
    counts: { 'must-checkin': 1, 'urgent-leads': 2 },
    leadIds: ['a', 'b'],
  };

  test('login dan kembali setelah 30 menit, tanpa mengulang saat refresh', () => {
    expect(needsWelcome(undefined, now)).toBe(true);
    expect(needsWelcome(undefined, now, true)).toBe(false);
    expect(needsWelcome(now - REMINDER_IDLE_MS + 1, now)).toBe(false);
    expect(needsWelcome(now - REMINDER_IDLE_MS, now)).toBe(true);
    expect(choosePopup(undefined, pending, true, 'dashboard', now)).toBe('must-checkin');
    expect(choosePopup(pending, pending, false, 'dashboard', now)).toBeNull();
    expect(choosePopup(undefined, pending, false, 'dashboard', now)).toBeNull();
  });

  test('lead baru tetap muncul walau belum absen, pengurutan dan penurunan jumlah diabaikan', () => {
    const decide = (count: number, leadIds: string[], view = 'dashboard') => choosePopup(
      pending, { ...pending, counts: { ...pending.counts, 'urgent-leads': count }, leadIds }, false, view, now
    );
    expect(decide(2, ['b', 'a'])).toBeNull();
    expect(decide(1, ['c'])).toBeNull();
    expect(decide(2, ['a', 'c'])).toBe('urgent-leads');
    expect(decide(3, ['a', 'b'])).toBe('urgent-leads');
    expect(decide(3, ['a', 'b'], 'pipeline')).toBeNull();
  });

  test('H-5 sekali per slot WIB dan penundaan hanya untuk tugas yang dipilih', () => {
    const deferred = { ...pending, snooze: { id: 'must-checkin', until: now + REMINDER_IDLE_MS } };
    const due = { ...pending, counts: { 'h5-slot1': 1, ...pending.counts } };
    expect(choosePopup(deferred, pending, false, 'dashboard', now)).toBeNull();
    expect(choosePopup(deferred, due, false, 'dashboard', now)).toBe('h5-slot1');
    expect(choosePopup(due, due, false, 'dashboard', now)).toBeNull();
    expect(choosePopup(deferred, pending, false, 'dashboard', deferred.snooze.until)).toBe('must-checkin');
    expect(choosePopup(due, { ...due, day: '2026-12-20' }, false, 'dashboard', now)).toBe('h5-slot1');
  });

  test('TL menerima pengingat ketika jumlah SLA bertambah', () => {
    const summary = { liveSlaLeads: [{ statusSla: 'warning' }, { statusSla: 'warning' }] };
    const item = buildRoleGreetingAndNotifications('TL', summary, [], true).notifications.find(n => n.id === 'tl-sla-radar')!;
    const before = { ...pending, counts: { [item.id]: 1 } };
    const after = { ...before, counts: { [item.id]: item.urgentCount! } };
    expect(choosePopup(before, after, false, 'dashboard', now)).toBe(item.id);
    expect(choosePopup(after, after, false, 'dashboard', now)).toBeNull();
  });
});
