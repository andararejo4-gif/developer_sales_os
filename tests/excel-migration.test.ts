import { describe, expect, it } from 'bun:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  detectTargetTypeFromSheet,
  normalizeDateIso,
  normalizePhoneLocal,
  parseIdrNumber,
  runStructuredExcelExtractor,
  suggestColumnMapping,
} from '../server/excel-migration';

describe('Excel Migration Helpers & Structured Extractor', () => {
  it('parses Indonesian IDR formats and shorthand', () => {
    expect(parseIdrNumber('Rp 450.000.000')).toBe(450000000);
    expect(parseIdrNumber('450jt')).toBe(450000000);
    expect(parseIdrNumber('5.000.000')).toBe(5000000);
  });

  it('normalizes Indonesian phone numbers & dates', () => {
    expect(normalizePhoneLocal('0857-1200-6320')).toBe('6285712006320');
    expect(normalizePhoneLocal('85712006320')).toBe('6285712006320');
    expect(normalizeDateIso('19/12/2026')).toBe('2026-12-19');
    expect(normalizeDateIso('2026-12-19')).toBe('2026-12-19');
  });

  it('auto-detects sheet target type and maps arbitrary column headers', () => {
    const unitHeaders = ['Kavling', 'Cluster', 'Tipe', 'Luas Tanah', 'Harga Cash Keras', 'Status'];
    expect(detectTargetTypeFromSheet(unitHeaders, 'Stok', 'auto')).toBe('units');
    const unitMap = suggestColumnMapping(unitHeaders, 'units');
    expect(unitMap.unit_code).toBe('Kavling');
    expect(unitMap.price_cash).toBe('Harga Cash Keras');
    expect(unitMap.lt_sqm).toBe('Luas Tanah');

    const leadHeaders = ['Nama Konsumen', 'No WA', 'Domisili', 'Tahap', 'Sales PIC'];
    expect(detectTargetTypeFromSheet(leadHeaders, 'Rekap', 'auto')).toBe('leads');
    const leadMap = suggestColumnMapping(leadHeaders, 'leads');
    expect(leadMap.full_name).toBe('Nama Konsumen');
    expect(leadMap.phone_wa).toBe('No WA');
    expect(leadMap.owner_se_name).toBe('Sales PIC');
  });

  it('extracts CSV with title banner rows via doc-extractor.py --structured', async () => {
    const tmpFile = path.join(os.tmpdir(), `dsos-mig-test-${Date.now()}.csv`);
    await fs.writeFile(
      tmpFile,
      [
        'LAPORAN PENJUALAN PT CONTOH',
        'Periode Desember 2026',
        'Blok,Cluster,Luas Tanah,Harga Cash,Status',
        'A-01,Melati,72,450000000,Tersedia',
        'A-02,Melati,84,520000000,Booking',
      ].join('\n'),
      'utf8'
    );
    try {
      const res = await runStructuredExcelExtractor(tmpFile);
      expect(res.ok).toBe(true);
      expect(res.sheets?.length).toBe(1);
      expect(res.sheets?.[0].headers).toEqual(['Blok', 'Cluster', 'Luas Tanah', 'Harga Cash', 'Status']);
      expect(res.sheets?.[0].totalRows).toBe(2);
      expect(res.sheets?.[0].rows[0]['Blok']).toBe('A-01');
    } finally {
      await fs.unlink(tmpFile).catch(() => {});
    }
  });
});
