import { describe, expect, test } from 'bun:test';
import { isValidPipelineDate } from '../server/pipeline-date';

describe('tanggal tindak lanjut Pipeline', () => {
  test('menerima tanggal kalender valid termasuk tahun kabisat', () => {
    expect(isValidPipelineDate('2028-02-29')).toBe(true);
    expect(isValidPipelineDate('2026-12-23')).toBe(true);
  });

  test('menolak format dan tanggal yang tidak valid', () => {
    for (const value of ['2026-02-29', '2026-04-31', '0000-01-01', '2026-1-01', '2026-01-01T00:00:00Z', '']) {
      expect(isValidPipelineDate(value)).toBe(false);
    }
  });
});
