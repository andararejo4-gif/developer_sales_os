import { describe, expect, it } from 'bun:test';
import { applyGreeting, checkDraft, planNextMove, shouldGreet, unitCodesIn, type TurnContext } from '../server/wa-turn-engine';
import { nextPipelineStage } from '../server/wa-baileys';

const ctx = (customer: string): TurnContext => ({
  turns: [{ from: 'customer', text: customer, at: new Date().toISOString() }],
  salutation: 'Bapak/Ibu Jae',
  seName: 'Raka',
  stage: 'APPOINTMENT',
  persona: 'LAINNYA',
  unitInterest: '',
  paymentScheme: '',
});

describe('kode unit dari ucapan customer', () => {
  it('menormalkan "unit B 1", "B.01", "blok a-3"', () => {
    expect(unitCodesIn('saya ambil unit B 1 cluster tokyo')).toEqual(['B.01']);
    expect(unitCodesIn('Tokyo B.01 ya')).toEqual(['B.01']);
    expect(unitCodesIn('blok a-3 masih ada?')).toEqual(['A.03']);
    expect(unitCodesIn('tipe 3 kamar 2 lantai')).toEqual([]);
  });
});

describe('tahap pipeline maju otomatis, tidak pernah mundur', () => {
  const next = (current: string, intent: string, customerText: string, bantTotal = 3) =>
    nextPipelineStage({ current, intent, customerText, bantTotal });
  it('balasan pertama customer: NEW -> CONTACTED', () => expect(next('NEW', 'SAPAAN', 'halo')).toBe('CONTACTED'));
  it('minta survei: -> APPOINTMENT walau BANT rendah', () => expect(next('CONTACTED', 'JADWAL', 'bisa survey sabtu?')).toBe('APPOINTMENT'));
  it('BANT >= 7: -> QUALIFIED', () => expect(next('CONTACTED', 'MENJAWAB_SALES', 'KPR aja', 8)).toBe('QUALIFIED'));
  it('bukti transfer booking: -> BOOKING', () => expect(next('APPOINTMENT', 'TRANSAKSI', 'Berikut bukti transfernya')).toBe('BOOKING'));
  it('bukti pelunasan setelah booking: -> DP_KPR_PROCESS', () =>
    expect(next('BOOKING', 'TRANSAKSI', 'Berikut bukti pelunasan ya pak')).toBe('DP_KPR_PROCESS'));
  it('tidak mundur dari tahap lanjut', () => expect(next('PPJB_AKAD', 'JADWAL', 'survey sabtu')).toBe('PPJB_AKAD'));
  it('CLOSED_LOST tidak disentuh', () => expect(next('CLOSED_LOST', 'JADWAL', 'survey sabtu')).toBe('CLOSED_LOST'));
});

describe('pemeriksa draf menolak klaim tindakan yang belum tentu terjadi', () => {
  it('menolak "sudah saya konfirmasi" dan estimasi jam', () => {
    expect(checkDraft('Baik, sudah saya konfirmasi ke tim ya.', 'SINGKAT', 'LAINNYA', ctx('ok')).join()).toContain('mengaku');
    expect(checkDraft('Estimasi jamnya saya kabari nanti.', 'SINGKAT', 'LAINNYA', ctx('sabtu bisa?')).join()).toContain('mengaku');
  });
  it('menolak "booking fee sudah saya terima, unit aman"', () => {
    expect(checkDraft('Booking fee sudah saya terima, unit aman dipegang.', 'JAWAB', 'LAINNYA', ctx('bukti transfer')).join()).toContain('dana masuk');
  });
  it('membolehkan "saya cek dulu ketersediaannya"', () => {
    expect(checkDraft('Baik Bapak/Ibu Jae, Sabtu jam 4 sore saya cek dulu ketersediaannya ya.', 'SINGKAT', 'LAINNYA', ctx('jam 4 sore bu?'))).toEqual([]);
  });
});

describe('aturan salam (keputusan user 2026-12-02)', () => {
  const now = new Date('2026-12-02T01:30:00Z'); // 08:30 WIB
  const turn = (from: 'customer' | 'sales', hoursAgo: number) => ({ from, text: 'x', at: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString() });
  const c = { ...ctx('x'), salutation: 'Bapak/Ibu Abi' };
  it('salam hanya di pesan pertama atau setelah diam >= 6 jam', () => {
    expect(shouldGreet([turn('customer', 0)], now)).toBe(true);
    expect(shouldGreet([turn('customer', 10), turn('sales', 9), turn('customer', 0)], now)).toBe(true);
    expect(shouldGreet([turn('customer', 2), turn('sales', 1), turn('customer', 0)], now)).toBe(false);
  });
  it('mengganti "Halo" dengan "Selamat pagi" dan tidak memanggil nama di tengah percakapan', () => {
    expect(applyGreeting('Halo Bapak/Ibu Abi, ini daftarnya.', true, c, now)).toBe('Selamat pagi Bapak/Ibu Abi, ini daftarnya.');
    expect(applyGreeting('Baik Bapak/Ibu Abi, jam berapa Bapak/Ibu Abi bisa datang?', false, c, now)).toBe('Baik, jam berapa Bapak/Ibu bisa datang?');
  });
  it('menolak label periode harga & frasa klise', () => {
    const issues = checkDraft('Price list November mulai Rp698 jt tergantung tipe dan luasnya.', 'JAWAB', 'LAINNYA', ctx('x')).join();
    expect(issues).toContain('periode harga');
    expect(issues).toContain('klise');
  });
});

describe('langkah maju menuju closing dipilih kode', () => {
  const reading = (intent: string, extra: Record<string, unknown> = {}) =>
    ({ intent, confidence: 0.9, pending: '', ask: '', explained: [], persona: 'LAINNYA', personaSignals: [], buyingSignals: [], known: { kebutuhan: '', budget: '', skema: '', waktu: '', domisili: '', pengambil_keputusan: '' }, ...extra }) as any;
  it('minta price list tanpa info -> gali kebutuhan', () => expect(planNextMove(reading('MINTA_DAFTAR'), ctx('x')).move).toBe('GALI_INFO'));
  it('nego -> serahkan ke SM', () => expect(planNextMove(reading('NEGO'), ctx('x')).move).toBe('SERAHKAN_NEGO'));
  it('sinyal minta survei saat CONTACTED -> ajak survei', () =>
    expect(planNextMove(reading('TANYA_SPESIFIK', { buyingSignals: ['MINTA_SURVEI'] }), { ...ctx('x'), stage: 'CONTACTED' }).move).toBe('AJAK_SURVEI'));
  it('sudah survei + sinyal beli -> trial close', () =>
    expect(planNextMove(reading('TANYA_SPESIFIK', { buyingSignals: ['TANYA_DP'] }), { ...ctx('x'), stage: 'VISITED' }).move).toBe('TRIAL_CLOSE'));
});
