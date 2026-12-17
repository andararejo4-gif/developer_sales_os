import { describe, expect, test } from 'bun:test';
import {
  DEFAULT_BANK_STAGES,
  MAX_BANK_STAFF_PER_BANK,
} from '../server/bank-portal';

describe('Fase 5: Tahap KPR Bank, Batas Staf, & Tata Kelola Platform', () => {
  test('DEFAULT_BANK_STAGES memuat 6 tahap standar KPR yang dapat dikonfigurasi per bank', () => {
    expect(DEFAULT_BANK_STAGES).toEqual([
      'Verifikasi Dokumen',
      'Analisis Kredit',
      'Survei',
      'Keputusan / SP3K',
      'Akad',
      'Pencairan',
    ]);
  });

  test('MAX_BANK_STAFF_PER_BANK dibatasi maksimal 3 akun sesuai keputusan', () => {
    expect(MAX_BANK_STAFF_PER_BANK).toBe(3);
  });
});
