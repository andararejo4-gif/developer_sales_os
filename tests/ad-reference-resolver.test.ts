import { describe, expect, it } from 'bun:test';
import { ARCHITECT_REF_CATALOG } from '../server/video-director/ref-catalog';
import { AD_REF_METADATA, missingAdRefMetadata } from '../server/ad-ref-metadata';
import { availableAdShots, resolveAdReference, resolveAdReferences } from '../server/ad-reference-resolver';

describe('resolver referensi arsitektur iklan (ketat)', () => {
  it('memakai katalog 66 render rv2 dengan metadata jujur yang lengkap', () => {
    expect(ARCHITECT_REF_CATALOG).toHaveLength(66);
    expect(new Set(ARCHITECT_REF_CATALOG.map(ref => ref.key)).size).toBe(66);
    expect(ARCHITECT_REF_CATALOG.every(ref => ref.file === `rv2-${ref.key}.jpg`)).toBe(true);
    expect(missingAdRefMetadata()).toEqual([]);
    expect(Object.keys(AD_REF_METADATA)).toHaveLength(66);
    for (const ref of ARCHITECT_REF_CATALOG) {
      expect(AD_REF_METADATA[ref.key].light).toBe(ref.light);
    }
  });

  it('hanya memilih referensi yang isinya mendukung shot, cahaya, cluster, dan tipe', () => {
    const facade = resolveAdReference({ cluster: 'Nagoya', shotType: 'FACADE_HERO', light: 'GOLDEN_HOUR', houseType: 'PLATINUM', seed: 'pilot' });
    expect(facade.key).toBe('N09');
    expect(facade.interior).toBe(false);
    expect(facade.architecture.length).toBeGreaterThan(40);

    const garage = resolveAdReference({ cluster: 'Nagoya', shotType: 'GARAGE_ENTRY', light: 'BLUE_HOUR', houseType: 'PLATINUM', seed: 'pilot' });
    expect(['N10', 'N11', 'N12', 'N24']).toContain(garage.key);

    const street = resolveAdReference({ cluster: 'Nagoya', shotType: 'STREET_ROW', light: 'GOLDEN_HOUR', houseType: 'PLATINUM', seed: 'pilot' });
    expect(AD_REF_METADATA[street.key].scenes).toEqual(['STREET_ROW']);
    expect(AD_REF_METADATA.N20.scenes).toEqual(['STREET_ROW']);
  });

  it('menolak shot/cahaya yang tidak didukung isi referensi (bukan fallback tag longgar)', () => {
    expect(() => resolveAdReference({ cluster: 'Nagoya', shotType: 'AERIAL', light: 'GOLDEN_HOUR', houseType: 'PLATINUM', seed: 'x' })).toThrow();
    expect(() => resolveAdReference({ cluster: 'Nagoya', shotType: 'DETAIL', light: 'BRIGHT_INTERIOR', houseType: 'PLATINUM', seed: 'x' })).toThrow();
    expect(() => resolveAdReference({ cluster: 'Nagoya', shotType: 'FACADE_HERO', light: 'BRIGHT_INTERIOR', houseType: 'PLATINUM', seed: 'x' })).toThrow();
    expect(() => resolveAdReference({ cluster: 'Nagoya', shotType: 'INTERIOR_LIVING', light: 'BLUE_HOUR', houseType: 'PLATINUM', seed: 'x' })).toThrow();
    const aerial = resolveAdReference({ cluster: 'Osaka', shotType: 'AERIAL', light: 'GOLDEN_HOUR', houseType: 'PLATINUM', seed: 'x' });
    expect(['OT14', 'OT36']).toContain(aerial.key);
    const terrace = resolveAdReference({ cluster: 'Nagoya', shotType: 'TERRACE', light: 'BRIGHT_INTERIOR', houseType: 'PLATINUM', seed: 'x' });
    expect(terrace.key).toBe('I15');
  });

  it('mengecualikan tipe rumah yang berbeda dan tidak mengulang referensi antar adegan', () => {
    const diamond = resolveAdReference({ cluster: 'Nagoya', shotType: 'FACADE_HERO', light: 'BLUE_HOUR', houseType: 'DIAMOND', seed: 'x' });
    expect(['N05', 'N27']).toContain(diamond.key);
    const refs = resolveAdReferences([
      { cluster: 'Nagoya', shotType: 'INTERIOR_LIVING', light: 'BRIGHT_INTERIOR', houseType: 'PLATINUM', seed: 'a' },
      { cluster: 'Nagoya', shotType: 'INTERIOR_KITCHEN', light: 'BRIGHT_INTERIOR', houseType: 'PLATINUM', seed: 'b' },
      { cluster: 'Nagoya', shotType: 'CLUBHOUSE', light: 'GOLDEN_HOUR', houseType: 'PLATINUM', seed: 'c' },
    ]);
    expect(refs[0].file).toMatch(/^rv2-I/);
    expect(refs[1].file).toMatch(/^rv2-I/);
    expect(new Set(refs.map(ref => ref.key)).size).toBe(3);
  });

  it('menyusun menu shot tersedia per cluster tanpa kombinasi yang tidak ada', () => {
    const nagoya = availableAdShots('Nagoya', 'PLATINUM');
    expect(nagoya.some(option => option.shotType === 'AERIAL')).toBe(false);
    expect(nagoya.some(option => option.shotType === 'DETAIL')).toBe(false);
    expect(nagoya.some(option => option.shotType === 'FACADE_HERO' && option.light === 'GOLDEN_HOUR')).toBe(true);
    expect(nagoya.every(option => option.references.every(ref => ref.type === undefined || ref.type === 'PLATINUM'))).toBe(true);
    const osaka = availableAdShots('Osaka', 'PLATINUM');
    expect(osaka.some(option => option.shotType === 'AERIAL' && option.light === 'GOLDEN_HOUR')).toBe(true);
  });
});
