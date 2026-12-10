import { describe, expect, test } from 'bun:test';
import {
  canWriteProjectStage,
  normalizeProjectStageKey,
  normalizeProjectStagePayload,
  normalizeProjectStageStatus,
} from '../server/project-stages';

describe('project stage helpers', () => {
  test('only SM, ADMIN, DIREKSI can write', () => {
    expect(canWriteProjectStage('SM')).toBe(true);
    expect(canWriteProjectStage('ADMIN')).toBe(true);
    expect(canWriteProjectStage('DIREKSI')).toBe(true);
    expect(canWriteProjectStage('SE')).toBe(false);
    expect(canWriteProjectStage('IT')).toBe(false);
    expect(canWriteProjectStage('SUPERADMIN')).toBe(false);
  });

  test('normalizes stage key', () => {
    expect(normalizeProjectStageKey('Surat_Cinta_99')).toBe('surat_cinta_99');
    expect(normalizeProjectStageKey('unknown')).toBeNull();
  });

  test('normalizes status', () => {
    expect(normalizeProjectStageStatus('completed')).toBe('COMPLETED');
    expect(normalizeProjectStageStatus('DONE')).toBeNull();
  });

  test('payload must be an object within limit', () => {
    expect(normalizeProjectStagePayload({ a: 1 })).toEqual({ ok: true, payload: { a: 1 } });
    expect(normalizeProjectStagePayload(undefined)).toEqual({ ok: true, payload: {} });
    expect(normalizeProjectStagePayload([]).ok).toBe(false);
    expect(normalizeProjectStagePayload('x').ok).toBe(false);
    expect(normalizeProjectStagePayload({ big: 'x'.repeat(5 * 1024 * 1024 + 1) }).ok).toBe(false);
  });
});
