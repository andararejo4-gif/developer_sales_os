import { describe, expect, it } from 'bun:test';
import { parseBudgetIdr, recommendUnits, recommendationFallback } from '../server/unit-recommender';
import { computeChatScore } from '../server/chat-score';

const now = new Date('2026-12-02T02:43:00Z');
const t = (from: 'customer' | 'sales', text: string, at = now.toISOString()) => ({ from, text, at });

describe('pemilih unit rekomendasi', () => {
  it('membaca budget dari chat (bukan luas m²)', () => {
    expect(parseBudgetIdr('budget saya di angka 4 miliar')).toBe(4e9);
    expect(parseBudgetIdr('sekitar 900 juta')).toBe(9e8);
    expect(parseBudgetIdr('LB 95 m2')).toBeNull();
  });
  it('budget lega -> unit terbaik utama + 1 alternatif, opsi 2 unit hanya sepintas', () => {
    const r = recommendUnits({ budgetIdr: 4e9, scheme: 'CASH' });
    expect(r.situation).toBe('BUDGET_LEGA');
    expect(`${r.primary.cluster} ${r.primary.code}`).toBe('Osaka A.09');
    expect(r.alternative?.code).toBe('B.07');
    expect(r.twoUnits?.total).toBeLessThanOrEqual(4e9);
    const text = recommendationFallback(r, 4e9);
    expect(text.indexOf('Osaka A.09')).toBeLessThan(text.indexOf('2 unit'));
  });
  it('budget tidak cukup 2 unit -> tanpa opsi 2 unit', () => expect(recommendUnits({ budgetIdr: 9e8, scheme: 'CASH' }).twoUnits).toBeUndefined());
  it('budget pas -> unit dalam budget dengan ruang terbesar', () => {
    const r = recommendUnits({ budgetIdr: 9e8, scheme: 'CASH', cluster: 'Nagoya' });
    expect(r.primary.price).toBeLessThanOrEqual(9e8);
    expect(r.primary.cluster).toBe('Nagoya');
  });
  it('budget di bawah harga mulai -> unit terdekat + DP KPR 30%, tanpa alternatif', () => {
    const r = recommendUnits({ budgetIdr: 6e8, scheme: 'KPR' });
    expect(r.situation).toBe('DI_BAWAH_HARGA_MULAI');
    expect(r.alternative).toBeNull();
    expect(r.kprDpIdr).toBe(Math.round(733e6 * 0.3));
  });
  it('butuh 4 kamar -> hanya tipe 110', () => expect(recommendUnits({ bedrooms: 4 }).primary.reasons[0]).toContain('LB 110'));
});

describe('Skor Chat (kesiapan beli) terpisah dari Skor Lead', () => {
  it('Abi: budget 4 M cash + minta rekomendasi = Panas', () => {
    const s = computeChatScore({
      turns: [t('customer', 'saya mau nanya cluster Nagoya bisa kasih price list nya?', '2026-12-02T01:16:00Z'), t('sales', 'pricelist ...'), t('customer', 'budget saya di angka 4 miliar jadi bisa cash keras bisa kasih rekomendasi?')],
      stage: 'CONTACTED',
      now,
    });
    expect(s.band).toBe('PANAS');
    expect(s.bant.b).toBe(3);
  });
  it('menolak = Dingin', () => expect(computeChatScore({ turns: [t('customer', 'maaf sudah beli di tempat lain')], stage: 'QUALIFIED', intent: 'TOLAK', now }).band).toBe('DINGIN'));
  it('siap booking bersama istri = Siap closing', () =>
    expect(
      computeChatScore({ turns: [t('customer', 'saya sama istri sudah sepakat ambil unit B.03 tokyo cash keras bulan ini'), t('customer', 'transfer booking fee kemana?')], stage: 'VISITED', now }).band
    ).toBe('SIAP_CLOSING'));
  it('hanya menyapa = Dingin', () => expect(computeChatScore({ turns: [t('customer', 'halo')], stage: 'NEW', now }).score).toBeLessThan(25));
});
