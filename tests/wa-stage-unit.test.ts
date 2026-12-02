import { describe, expect, it } from 'bun:test';
import { checkDraft, unitCodesIn, type TurnContext } from '../server/wa-turn-engine';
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
