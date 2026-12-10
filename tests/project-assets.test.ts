import { describe, expect, it } from 'bun:test';
import {
  isAllowedProjectDocFilename,
  normalizeClusterCoords,
  normalizeProjectDocType,
  projectDocStorageFileName,
  sanitizeUploadFilename,
} from '../server/project-assets';

describe('project document helpers', () => {
  it('normalizes document types', () => {
    expect(normalizeProjectDocType('BROSUR')).toBe('brosur');
    expect(normalizeProjectDocType(' pricelist ')).toBe('pricelist');
    expect(normalizeProjectDocType('lainnya')).toBeNull();
  });

  it('rejects extensions that do not belong to the document type', () => {
    expect(isAllowedProjectDocFilename('brosur', 'katalog.pdf')).toBe(true);
    expect(isAllowedProjectDocFilename('brosur', 'harga.xlsx')).toBe(false);
    expect(isAllowedProjectDocFilename('pricelist', 'harga.xlsx')).toBe(true);
  });

  it('sanitizes names and builds a fixed storage name', () => {
    expect(sanitizeUploadFilename('..\\folder\\brosur "final".pdf')).toBe('brosur final.pdf');
    expect(projectDocStorageFileName('brosur', 'Brosur Final.PDF')).toBe('brosur.pdf');
  });
});

describe('normalizeClusterCoords', () => {
  it('returns at least one primary point', () => {
    const result = normalizeClusterCoords([
      { id: 'a', namaCluster: 'Gerbang', koordinat: '-7.67415, 110.84432' },
      { id: 'b', namaCluster: 'Cluster 2', koordinat: '-7.675, 110.845' },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.coords).toHaveLength(2);
    expect(result.coords.filter((loc) => loc.isPrimary)).toHaveLength(1);
    expect(result.coords[0].koordinat).toBe('-7.674150, 110.844320');
  });

  it('keeps exactly one primary when multiple are flagged', () => {
    const result = normalizeClusterCoords([
      { namaCluster: 'A', koordinat: '-7.1, 110.1' },
      { namaCluster: 'B', koordinat: '-7.2, 110.2', isPrimary: true },
      { namaCluster: 'C', koordinat: '-7.3, 110.3', isPrimary: true },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.coords[1].isPrimary).toBe(true);
    expect(result.coords[2].isPrimary).toBe(false);
  });

  it('rejects invalid coordinates and empty lists', () => {
    expect(normalizeClusterCoords([]).ok).toBe(false);
    expect(normalizeClusterCoords([{ namaCluster: 'X', koordinat: 'bukan koordinat' }]).ok).toBe(false);
    expect(normalizeClusterCoords([{ namaCluster: '', koordinat: '-7, 110' }]).ok).toBe(false);
  });
});
