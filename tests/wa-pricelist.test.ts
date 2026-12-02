import { describe, expect, it } from 'bun:test';
import { checkDraft, clusterPriceLines, pricelistFallback, pricelistPlanFor, type ChatTurn, type TurnContext } from '../server/wa-turn-engine';

const turns = (rows: Array<[ChatTurn['from'], string]>): ChatTurn[] =>
  rows.map(([from, text], i) => ({ from, text, at: new Date(Date.UTC(2026, 11, 2, 2, i)).toISOString() }));
const ASK = 'Ada 3 cluster:\n• Nagoya ...\n• Osaka ...\n• Tokyo ...\nMau saya kirimkan pricelist cluster yang mana?';

describe('permintaan price list (keputusan user 2026-12-02)', () => {
  it('cluster disebut -> price list cluster itu saja', () => {
    expect(pricelistPlanFor(turns([['customer', 'bisa kasih price list cluster Nagoya?']]))).toEqual({ kind: 'CLUSTER', cluster: 'Nagoya' });
    expect(pricelistPlanFor(turns([['customer', 'harga nagoya berapa?']]))).toEqual({ kind: 'CLUSTER', cluster: 'Nagoya' });
    expect(pricelistPlanFor(turns([['customer', 'saya tertarik nagoya'], ['sales', 'Untuk berapa orang?'], ['customer', 'kirim pricelist nya ya']]))).toEqual({ kind: 'CLUSTER', cluster: 'Nagoya' });
  });
  it('ambigu -> tanya cluster dulu', () => expect(pricelistPlanFor(turns([['customer', 'minta pricelist nya dong']]))).toEqual({ kind: 'ASK_CLUSTER' }));
  it('minta semua / ngotot -> lengkap + lampiran', () => {
    expect(pricelistPlanFor(turns([['customer', 'kasih price list semua cluster']]))).toEqual({ kind: 'FULL' });
    expect(pricelistPlanFor(turns([['customer', 'minta pricelist'], ['sales', ASK], ['customer', 'pricelist aja dulu']]))).toEqual({ kind: 'FULL' });
  });
  it('memilih cluster setelah ditawari -> cluster itu', () =>
    expect(pricelistPlanFor(turns([['customer', 'minta pricelist'], ['sales', ASK], ['customer', 'tokyo aja']]))).toEqual({ kind: 'CLUSTER', cluster: 'Tokyo' }));
  it('harga satu unit bukan price list', () => expect(pricelistPlanFor(turns([['customer', 'harga tokyo B.03 berapa?']]))).toBeNull());
  it('baris price list Nagoya menggabungkan unit sama & tanpa cluster lain', () => {
    const lines = clusterPriceLines('Nagoya');
    expect(lines[0]).toBe('• B.02/B.03/B.04 (LT 63/LB 75): cash Rp698 jt · KPR Rp733 jt');
    expect(lines.join(' ')).not.toMatch(/Osaka|Tokyo/);
  });
  it('cadangan lengkap menyebut lampiran, bukan "cek dulu"', () =>
    expect(pricelistFallback({ kind: 'FULL' }, new Date('2026-12-02T03:00:00Z'))).toContain('lampirkan'));
  it('menolak klaim jumlah kamar tipe 95', () => {
    const ctx: TurnContext = { turns: turns([['customer', 'x']]), salutation: 'Bapak/Ibu', seName: 'Raka', stage: 'NEW', persona: 'LAINNYA', unitInterest: '', paymentScheme: '' };
    expect(checkDraft('A.05 (LT 88/LB 95) — 3 KT: cash Rp860 jt', 'JELASKAN', 'LAINNYA', ctx).join()).toContain('tipe 95');
  });
});

describe('ruang bernapas teks WA (keputusan user 2026-12-02)', () => {
  it('daftar di baris sendiri, baris kosong di sekitar daftar, pertanyaan penutup terpisah', async () => {
    const { formatForWa } = await import('../server/wa-turn-engine');
    expect(formatForWa('Ini pricelist Nagoya: • B.02 (LT 63/LB 75): cash Rp698 jt • A.05: cash Rp860 jt Harga belum termasuk PPN. Rumahnya untuk berapa orang?')).toBe(
      'Ini pricelist Nagoya:\n\n• B.02 (LT 63/LB 75): cash Rp698 jt\n• A.05: cash Rp860 jt\n\nHarga belum termasuk PPN.\n\nRumahnya untuk berapa orang?'
    );
  });
  it('tidak memecah singkatan "Jl."', async () => {
    const { formatForWa } = await import('../server/wa-turn-engine');
    expect(formatForWa('Lokasinya di Jl. Jenderal Sudirman.')).toBe('Lokasinya di Jl. Jenderal Sudirman.');
  });
});
