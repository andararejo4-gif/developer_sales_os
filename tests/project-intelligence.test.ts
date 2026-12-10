import { describe, expect, test } from 'bun:test';
import {
  buildClaimLedgerFromPoints,
  buildDynamicMarketResearchReport,
  parseCoordString,
} from '../server/project-intelligence';

describe('server/project-intelligence', () => {
  test('parseCoordString memvalidasi koordinat lat, lng', () => {
    expect(parseCoordString('-7.722471, 110.616575')).toEqual({
      lat: -7.722471,
      lng: 110.616575,
    });
    expect(parseCoordString('tidak-valid')).toBeNull();
  });

  test('buildDynamicMarketResearchReport menghasilkan data spesifik Green Gumulan tanpa bocoran Sukoharjo', () => {
    const report = buildDynamicMarketResearchReport({
      projectId: 'green-gumulan-klaten',
      projectName: 'Green Gumulan',
      city: 'Klaten Tengah, Kab. Klaten',
      province: 'Jawa Tengah',
      segment: 'Subsidi',
      totalUnits: 7,
      facilities: 'One Gate System, Mushola',
      clusters: [
        {
          id: 'c1',
          namaCluster: 'Gerbang Utama & Marketing Gallery',
          koordinat: '-7.722471, 110.616575',
          isPrimary: true,
        },
      ],
      units: [
        { unit_code: 'A1', lb_sqm: 36, lt_sqm: 60, price_cash_keras: 166_000_000 },
        { unit_code: 'A2', lb_sqm: 36, lt_sqm: 60, price_cash_keras: 166_000_000 },
      ],
      pois: [
        { name: 'RSUD Bagas Waras Klaten', category: 'Kesehatan', distanceKm: 1.8, driveMinutes: 5 },
      ],
      version: 2,
    });

    expect(report.projectName).toBe('Green Gumulan');
    expect(report.version).toBe(2);
    expect(report.projectCoordinates).toEqual({ lat: -7.722471, lng: 110.616575 });
    expect(report.facilities[0].name).toBe('RSUD Bagas Waras Klaten');
    expect(report.marketShare.slices[0].name).toContain('Green Gumulan');
    expect(report.marketShare.slices[0].unitsAvailable).toBe(2);
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('The Park Townhouse');
    expect(serialized).not.toContain('Solo Baru Emerald');
  });

  test('buildClaimLedgerFromPoints menandai grade sesuai sourceTag', () => {
    const ledger = buildClaimLedgerFromPoints([
      {
        number: 1,
        chapter: 'Bab I',
        category: 'Lokasi',
        title: 'Dekat RSUD',
        narrative: 'Berjarak 1.8 km dari RSUD.',
        sourceTag: 'POI_OSM',
      },
    ]);
    expect(ledger[1].grade).toBe('GRADE_A');
    expect(ledger[1].evidenceRef).toContain('OpenStreetMap');
  });
});
