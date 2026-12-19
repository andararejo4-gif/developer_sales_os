import { describe, expect, test } from 'bun:test';
import { buildSeRealtimeNotifications } from '../src/components/se/SeNotificationCenter';
import { buildRoleGreetingAndNotifications } from '../src/components/RoleNotificationCenter';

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
